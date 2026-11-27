/**
 * Dataset vocabulary, decoding, shared filter and summary helpers.
 *
 * Rows are the three source accounts of “CityMETER Tourism Supply Thailand — Research Master” (data/tourism.json, built
 * by scripts/build-data.py from tabs 01_ATTRACTIONS, 02_ACTIVITIES and 03_COMMUNITIES — the research team's full
 * read-back of the tourism dataset of CityMETER production). Nothing here merges, moves or mutates a row.
 *
 * Three accounts, three measures (a contract, see DATA_METHOD.md §2), one at a time and never added together:
 *   attraction (default) — attraction records (“แห่ง”): a place as the source lists it
 *   activity             — activity records (“รายการ”): one dated round of an event as the source lists it
 *   community            — community records (“ชุมชน”): the point is the source's reference point
 * Each is a count of records (LDS `count`): not visitors, not capacity, not a ranking of quality.
 *
 * Area = the เขต/อำเภอ (DISTRICT) of CityMETER production the build matched for the row (row.admin: point · near ·
 * province · conflict). The province is always the one the source lists the row under.
 */
import {seriesOf} from './cues.js';

/** The three accounts, in the order of the switch; `attraction` is the default. */
export const KIND_IDS = Object.freeze(['attraction', 'activity', 'community']);
export const METRICS = Object.freeze({
  attraction: Object.freeze({id: 'attraction', one: 'แห่ง', label: 'แหล่งท่องเที่ยว', subject: 'แหล่งท่องเที่ยว', per: 'แห่ง', item: 'แหล่งท่องเที่ยว'}),
  activity: Object.freeze({id: 'activity', one: 'รายการ', label: 'กิจกรรม', subject: 'กิจกรรม', per: 'รายการ', item: 'กิจกรรม'}),
  community: Object.freeze({id: 'community', one: 'ชุมชน', label: 'ชุมชน', subject: 'ชุมชน', per: 'ชุมชน', item: 'ชุมชน'}),
});
export const DEFAULT_METRIC = 'attraction';
export const metricOf = id => METRICS[id] || METRICS[DEFAULT_METRIC];
/** Unit words for a measure. */
export const unitWords = (metric = DEFAULT_METRIC) => ({...metricOf(metric), mode: metricOf(metric).id});

/**
 * Symbol size on the map: one size for every record (the data carries no size); the symbol grows with the zoom only.
 * PIN_SCALE gives the radius (px) by zoom; the legend and the HTML pins use the same numbers.
 */
export const PIN_SCALE = Object.freeze([[6, 1.6], [8, 2.2], [10, 3.0], [12, 4.0], [14, 5.4], [16, 6.4], [18, 7.0]]);
export const PIN_MIN_RADIUS = 1.6;
export function pinK(zoom) {
  const s = PIN_SCALE;
  if (!(zoom > s[0][0])) return s[0][1];
  for (let i = 1; i < s.length; i++) if (zoom <= s[i][0]) return s[i - 1][1] + (s[i][1] - s[i - 1][1]) * (zoom - s[i - 1][0]) / (s[i][0] - s[i - 1][0]);
  return s.at(-1)[1];
}
/** Symbol radius in px at a zoom (the first argument is kept for the shared pin code: every record is one size). */
export const pinRadius = (_row, zoom) => Math.max(PIN_MIN_RADIUS, pinK(zoom));
/** The same size as a MapLibre expression: min(cap, `factor` × radius) + `add` px (zoom stays the top-level input). */
export function pinSizeExpression(factor = 1, add = 0, cap = 1e6) {
  const at = k => ['+', add, ['min', cap, ['*', factor, Math.max(PIN_MIN_RADIUS, k)]]];
  return ['interpolate', ['linear'], ['zoom'], ...PIN_SCALE.flatMap(([z, k]) => [z, at(k)])];
}
/** Size class kept for HTML pins and lists: every record is one size. */
export const pinSizeOf = () => 1;

/** The value a row adds to a measure: one record (the scope holds only the measure's own account). */
export const rowValue = () => 1;
/** The value of an aggregate ({count}) under a measure. */
export const valueOf = a => a?.count || 0;

/** Every province of the production base info, keyed by the production route code (/v3/citymeter/{code}). */
let PROVINCE_LIST = [];
export function setProvinces(list) { PROVINCE_LIST = Object.freeze((list || []).map(p => Object.freeze({code: p.id, dopa: p.code, th: p.name, en: p.nameEn}))); }
export const provinces = () => PROVINCE_LIST;
export const provinceByCode = code => PROVINCE_LIST.find(p => p.code === String(code || '').toUpperCase()) || null;
/** Accept a production code (BKK), a DOPA code (10) or an English/Thai name; returns the production code or ''. */
export const provinceCodeFrom = value => {
  const v = String(value || '').trim();
  const p = PROVINCE_LIST.find(x => x.code === v.toUpperCase() || x.dopa === v || x.en.toLowerCase() === v.toLowerCase() || x.th === v);
  return p ? p.code : '';
};

/** A usable coordinate inside Thailand's bounding box (never invented). */
export const hasPoint = r => Number.isFinite(r?.latitude) && Number.isFinite(r?.longitude) &&
  r.latitude >= 5 && r.latitude <= 21 && r.longitude >= 97 && r.longitude <= 106;

const lower = v => String(v || '').toLocaleLowerCase('th-TH');
/**
 * Source names sometimes hold HTML entities; the screen reads the character. A name can also begin with a Thai vowel
 * or tone mark typed before the keyboard was switched: a mark with no letter under it cannot be read, so it is left off
 * the screen. The data file keeps the source's spelling; correct it in the source.
 */
const plain = v => String(v || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/^[ัิ-ฺ็-๎​-‍﻿]+/, '');

/** The line under a record's name: its English name when the source gives one that differs. '' when there is none. */
export const subName = r => (r?.nameEn && r.nameEn !== r.name ? r.nameEn : '');

/** Activity years by start date (Gregorian); the label is the Thai year (พ.ศ.). */
export const yearOf = iso => (/^\d{4}-/.test(iso || '') ? Number(iso.slice(0, 4)) : null);
export const thaiYear = y => (Number.isFinite(y) ? y + 543 : '');

/**
 * Decode data/tourism.json into row objects plus dictionaries.
 * `index` is the area index (js/areas.js#buildAreaIndex): every placed district code must exist there.
 */
export function decodeDataset(json, index) {
  if (!json?.cols || !Array.isArray(json.cols.key)) throw new Error('Invalid tourism dataset');
  const c = json.cols, n = c.key.length, V = json.vocab || {};
  const kinds = (json.kinds || []).map((k, i) => ({...k, index: i}));
  const groups = (json.groups || []).map((g, i) => ({...g, index: i, series: seriesOf(g.id), short: g.th}));
  const types = (json.types || []).map((t, i) => ({id: `t${i}`, th: typeof t === 'string' ? t : t.th, en: typeof t === 'string' ? '' : t.en || '', index: i}));
  const ctypes = (json.communityTypes || []).map((t, i) => ({...t, bit: 1 << i, index: i}));
  const texts = json.texts || [];
  const stations = (json.stations || []).map((s, i) => ({...s, index: i}));
  const twins = json.twins || {}, stacks = json.stacks || {};
  const rows = [];
  let dropped = 0;
  for (let i = 0; i < n; i++) {
    const area = c.district[i] >= 0 ? json.districts[c.district[i]] : '';
    const province = c.province[i] >= 0 ? json.provinces[c.province[i]] : '';
    if (area && !index?.byId.has(area)) { dropped++; continue; }
    const kind = kinds[c.kind[i]];
    const group = groups[c.group[i]] || groups.at(-1);
    const type = c.type[i] >= 0 ? types[c.type[i]] : null;
    const ct = c.ctype[i] || 0;
    const lat = c.lat[i], lon = c.lon[i];
    const row = {
      id: c.key[i], name: plain(c.name[i]), nameEn: plain(c.nameEn[i]), index: i,
      kind: kind.id, kindIndex: kind.index,
      group: group.index, groupId: group.id, series: group.series,
      type: type ? type.th : '', typeId: type ? type.id : '',
      ctypes: ctypes.filter(t => ct & t.bit).map(t => t.id),
      area, province, admin: V.admin?.[c.admin[i]] || 'province',
      longitude: Number.isFinite(lon) ? lon : null, latitude: Number.isFinite(lat) ? lat : null,
      start: c.start[i] || '', end: c.end[i] || '', year: yearOf(c.start[i]),
      place: c.place[i] >= 0 ? texts[c.place[i]] || '' : '',
      rail: c.rail[i] >= 0 ? {station: stations[c.rail[i]], m: c.railM[i]} : null,
      railNext: c.rail2[i] >= 0 ? {station: stations[c.rail2[i]], m: c.rail2M[i]} : null,
      twins: twins[String(i)] || 0, stack: stacks[String(i)] || 0,
      importance: 0,
    };
    const a = area ? index.byId.get(area) : null;
    const p = province ? PROVINCE_LIST.find(x => x.code === province) : null;
    row.haystack = lower([row.name, row.nameEn, a?.name, a?.nameEn, p?.th, p?.en, group.th, group.en, row.type, row.place].filter(Boolean).join(' '));
    rows.push(row);
  }
  return {meta: json.meta || {}, rows, kinds, groups, types, ctypes, stations, dropped};
}

/** The groups (categories) of one account. */
export const groupsOf = (groups, kind) => groups.filter(g => g.kind === kind);

/**
 * Shared filter used by map, counters, charts, panel and table.
 * f = {kind, search, group, type, year, province}: `kind` is the measure (one account at a time); `type` is an
 * attraction type id (t…) or a community type id; `year` an activity start year.
 * Area selection and area focus are applied by the caller (row scopes, see app.js).
 */
export function filterRows(rows, f = {}) {
  // Every word of the search, anywhere in the record's names, group, type, place text or area.
  const terms = lower(f.search).trim().split(/\s+/).filter(Boolean);
  const year = f.year ? Number(f.year) : null;
  return rows.filter(r => {
    if (f.kind && r.kind !== f.kind) return false;
    if (f.group && r.groupId !== f.group) return false;
    if (f.type && r.typeId !== f.type && !r.ctypes.includes(f.type)) return false;
    if (year && r.year !== year) return false;
    if (f.province && r.province !== f.province) return false;
    return terms.every(t => r.haystack.includes(t));
  });
}

/** Totals for a selection: records, points, placement. */
export function summarize(rows) {
  let points = 0, placed = 0, provinced = 0;
  const areas = new Set(), provinces = new Set(), groups = new Set();
  for (const r of rows) {
    if (hasPoint(r)) points++;
    if (r.area) { placed++; areas.add(r.area); }
    if (r.province) { provinced++; provinces.add(r.province); }
    groups.add(r.groupId);
  }
  return {count: rows.length, points, placed, provinced, areas: areas.size, provinces: provinces.size, groups: groups.size};
}

/** Records per group of the measure's account for a selection (every group of the account listed, zero kept). */
export function mixOf(rows, groups, kind = DEFAULT_METRIC) {
  const own = groupsOf(groups, kind);
  const byGroup = own.map(g => ({id: g.id, index: g.index, series: g.series, th: g.th, short: g.short, source: g.source, count: 0}));
  const at = new Map(own.map((g, i) => [g.index, i]));
  for (const r of rows) { const i = at.get(r.group); if (i !== undefined) byGroup[i].count++; }
  return {byGroup};
}

/** Attraction types (or community types) of a selection, most records first. */
export function typesOf(rows, {limit = 8, ctypes = []} = {}) {
  const m = new Map();
  for (const r of rows) {
    if (r.type) m.set(r.typeId, {id: r.typeId, th: r.type, count: (m.get(r.typeId)?.count || 0) + 1});
    for (const t of r.ctypes) { const ct = ctypes.find(x => x.id === t); m.set(t, {id: t, th: ct?.th || t, count: (m.get(t)?.count || 0) + 1}); }
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.th.localeCompare(b.th, 'th')).slice(0, limit);
}

/** Activity records per start year (Gregorian keys, oldest first). */
export function yearsOf(rows) {
  const m = new Map();
  for (const r of rows) if (r.year) m.set(r.year, (m.get(r.year) || 0) + 1);
  return [...m].sort((a, b) => a[0] - b[0]).map(([year, count]) => ({year, count}));
}

/** Share of the measure that lies within `m` metres (straight line) of an operating rail station; rows with a point only. */
export function railShare(rows, _metric = DEFAULT_METRIC, m = 500) {
  let within = 0, base = 0, noPoint = 0;
  for (const r of rows) {
    if (!hasPoint(r)) { noPoint++; continue; }
    base++;
    if (r.rail && r.rail.m <= m) within++;
  }
  return {within, base, noPoint, share: base ? (within / base) * 100 : null};
}

export const safeURL = value => {
  try { const u = new URL(value); return u.protocol === 'https:' ? u.href : ''; }
  catch { return ''; }
};

/**
 * Production CityMETER deep links (route scheme observed in the production bundle). Production has the tourism
 * dataset (`?d=tourism`, Attraction · Activity · Community Supply), so the link opens the same area with it.
 */
export const PRODUCTION = 'https://landometer.com/v3/citymeter';
export function productionLink({province = '', area = ''} = {}) {
  if (!province) return `${PRODUCTION}?d=tourism`;
  if (area) return `${PRODUCTION}/${province}/D/${area}?d=tourism`;
  return `${PRODUCTION}/${province}?d=tourism`;
}
/** CityMETER sibling demos linked by registry id. */
export const TRANSIT_SITE = 'https://montri-th.github.io/transit/';
export const HOTEL_SITE = 'https://montri-th.github.io/hotel/';
export const stationLink = s => (s?.id ? `${TRANSIT_SITE}?station=${encodeURIComponent(s.id)}` : '');
/** The same district in CityMETER · Hotel (the shared address grammar). */
export const hotelAreaLink = ({province = '', area = ''} = {}) => (province ? `${HOTEL_SITE}?at=${encodeURIComponent(area ? `${province}/D/${area}` : province)}` : HOTEL_SITE);
