/**
 * Reading-panel view models. Pure: no DOM, no map.
 *
 * Every profile reads `scopeRows` (filters before any area selection, one account) so ranks and comparisons keep the
 * whole selection as reference. A row is one source record of CityMETER production as the research master reads it
 * back (01_ATTRACTIONS, 02_ACTIVITIES or 03_COMMUNITIES); the measure is records of the account the reader chose.
 * Points are the source's points and are never upgraded; district membership is the matched production code
 * (row.admin says how).
 *
 * Distances (round a record, round a station) are straight lines between points, computed here from the published
 * coordinates; they are not walking routes, travel times or catchments.
 */
import {mixOf, hasPoint, valueOf, rowValue, railShare, typesOf, yearsOf, KIND_IDS} from './model.js';
import {summarizeAreas, byMetric, levelWords} from './areas.js';

const COLLATOR = new Intl.Collator('th');
/**
 * Lists: activities newest round first (then name); other records by group, then name — the order a reader scans a
 * place list by. Stable by id last.
 */
export const listOrder = (a, b) => {
  if (a.kind === 'activity' && b.kind === 'activity') return (b.start || '').localeCompare(a.start || '') || COLLATOR.compare(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return (a.group - b.group) || COLLATOR.compare(a.name, b.name) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
};

export function distanceM(lat1, lon1, lat2, lon2) {
  const R = 6371008.8, rad = Math.PI / 180;
  const p1 = lat1 * rad, p2 = lat2 * rad, dp = (lat2 - lat1) * rad, dl = (lon2 - lon1) * rad;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Districts of a selection ranked by the measure (ties: name). */
export function rankAreas(rows, index, {province = '', metric = 'attraction'} = {}) {
  return summarizeAreas(rows, index, {province}).map(a => ({...a, value: valueOf(a, metric)})).sort(byMetric(metric));
}

/** Rows of the selection that no district holds, by reason (rows are never placed by name). */
export function unplacedOf(rows) {
  let noArea = 0, noProvince = 0, conflict = 0;
  for (const r of rows) {
    if (r.area) continue;
    if (r.admin === 'conflict') conflict++;
    else if (r.province) noArea++;
    else noProvince++;
  }
  return {noArea, noProvince, conflict, total: noArea + noProvince + conflict};
}

const sum = (rows, metric) => rows.reduce((s, r) => s + rowValue(r, metric), 0);

export function buildOverview(scopeRows, index, {province = '', groups = [], ctypes = [], metric = 'attraction'} = {}) {
  return {ranking: rankAreas(scopeRows, index, {province, metric}), unplaced: unplacedOf(scopeRows),
    mix: mixOf(scopeRows, groups, metric), types: typesOf(scopeRows, {limit: 8, ctypes}), years: metric === 'activity' ? yearsOf(scopeRows) : [],
    count: scopeRows.length, rail: railShare(scopeRows, metric)};
}

/**
 * EVID-05 state of a selection: every district is in the national scope of the source, so a district with no
 * record is a measured zero of this dataset (“0 ที่พบ”), never no_data.
 */
const selectionState = count => (count ? 'measured' : 'measured_zero');

/**
 * Stations whose 500 m straight-line radius holds the most of the measure among `rows` (each row counted at its
 * nearest operating station only, so the list never adds a row twice).
 */
export function stationsOf(rows, metric = 'attraction', m = 500, limit = 6) {
  const by = new Map();
  for (const r of rows) {
    if (!r.rail || r.rail.m > m) continue;
    const s = r.rail.station, e = by.get(s.id) || {station: s, count: 0, value: 0};
    e.count++; e.value += rowValue(r, metric); by.set(s.id, e);
  }
  return [...by.values()].sort((a, b) => b.value - a.value || COLLATOR.compare(a.station.name, b.station.name)).slice(0, limit);
}

export function buildAreaProfile(scopeRows, areaId, index, groups, {metric = 'attraction', ctypes = []} = {}) {
  const area = index.byId.get(areaId);
  if (!area) return null;
  const ranking = rankAreas(scopeRows, index, {metric});
  const inProvince = ranking.filter(a => a.province === area.province);
  const mine = scopeRows.filter(r => r.area === areaId);
  // Share of the province's whole total in the scope (placed rows and rows placed only at province level).
  const provinceRows = scopeRows.filter(r => r.province === area.province);
  const pos = ranking.findIndex(a => a.id === areaId);
  const posProvince = inProvince.findIndex(a => a.id === areaId);
  const value = sum(mine, metric), provinceValue = sum(provinceRows, metric);
  return {
    area, words: levelWords(area.province), metric, value, count: mine.length,
    km2: area.km2, coverageState: selectionState(mine.length), scopeCount: scopeRows.length,
    rank: pos >= 0 && value > 0 ? pos + 1 : null, rankOf: ranking.filter(a => a.value > 0).length,
    rankProvince: posProvince >= 0 && value > 0 ? posProvince + 1 : null, rankProvinceOf: inProvince.filter(a => a.value > 0).length,
    provinceValue, share: provinceValue ? (value / provinceValue) * 100 : null,
    points: mine.filter(hasPoint).length, ...mixOf(mine, groups, metric), types: typesOf(mine, {limit: 8, ctypes}), years: metric === 'activity' ? yearsOf(mine) : [],
    rail: railShare(mine, metric), stations: stationsOf(mine, metric),
    rows: [...mine].sort(listOrder),
  };
}

/**
 * A building the map draws, with the rows whose points fall inside it (building-join.js):
 * sel = {key, kind: 'osm', rows, height}. Not a venue: no name.
 */
export function buildBuildingProfile(sel, index, groups, {metric = 'attraction'} = {}) {
  if (!sel?.rows?.length) return null;
  const rows = [...sel.rows].sort(listOrder);
  const area = index.byId.get(rows[0].area) || null;
  const areaIds = [...new Set(rows.map(r => r.area))];
  return {key: sel.key, kind: sel.kind || 'osm', rows, count: rows.length,
    area, areaCount: areaIds.length, words: levelWords(rows[0].province), height: Number.isFinite(sel.height) ? sel.height : null,
    ...mixOf(rows, groups, metric)};
}

/** Radius (m) of “รอบ ๆ” in a record's panel: records of every account within this straight-line distance. */
export const NEARBY_RADIUS_M = 1000;
export const NEARBY_LIMIT = 3;
/** Records sharing the record's point (one venue, one reference point) listed in its panel. */
export const SAME_POINT_LIMIT = 8;

/**
 * Round a record: the records of every account (attractions, activities, communities) whose points lie within
 * `radius` in a straight line of its point, nearest first — counts per account and the nearest few. Reads every row
 * of the dataset (`allRows`), so it does not move with the filters. Rows at the very same point are counted here and
 * also listed apart (samePoint). `exclude` (0.2.0): the row indices the river rule puts beyond the radius (across a
 * barrier river with no crossing near enough; data/context/around `d1`), left out.
 */
export function nearbyOf(row, allRows, {radius = NEARBY_RADIUS_M, limit = NEARBY_LIMIT, exclude = null} = {}) {
  if (!hasPoint(row)) return null;
  const dLat = radius / 110574, dLon = radius / (111320 * Math.cos((row.latitude * Math.PI) / 180));
  const by = new Map(KIND_IDS.map(k => [k, []]));
  const samePoint = [];
  for (const r of allRows) {
    if (r === row || !hasPoint(r) || exclude?.has(r.index)) continue;
    if (Math.abs(r.latitude - row.latitude) > dLat || Math.abs(r.longitude - row.longitude) > dLon) continue;
    const m = distanceM(row.latitude, row.longitude, r.latitude, r.longitude);
    if (m > radius) continue;
    by.get(r.kind)?.push({row: r, m});
    if (r.kind === row.kind && r.latitude === row.latitude && r.longitude === row.longitude) samePoint.push(r);
  }
  const kinds = KIND_IDS.map(kind => {
    const list = by.get(kind).sort((a, b) => a.m - b.m || listOrder(a.row, b.row));
    return {kind, count: list.length, rows: list.slice(0, limit)};
  });
  return {radius, kinds, samePoint: samePoint.sort(listOrder).slice(0, SAME_POINT_LIMIT), samePointCount: samePoint.length};
}

/** A record's panel: its district, the records round it, and the other records of its account in its district. */
export function buildPlaceDetail(row, {scopeRows, allRows, index, groups, building = null, exclude = null}) {
  if (!row) return null;
  const area = row.area ? index.byId.get(row.area) || null : null;
  const sameArea = row.area ? scopeRows.filter(r => r.area === row.area && r.id !== row.id) : [];
  return {row, area, words: levelWords(row.province), group: groups[row.group], building,
    nearby: nearbyOf(row, allRows, {exclude}),
    sameArea: {count: sameArea.length}};
}

export const STATION_RADIUS_M = 500;

/**
 * A rail station of CityMETER · Transit and the records whose points lie within STATION_RADIUS_M of its reference
 * point (straight line; a record near two stations is listed at both — this view never adds stations together).
 */
export function buildStationProfile(station, {scopeRows, groups, radius = STATION_RADIUS_M, metric = 'attraction'}) {
  if (!station) return null;
  const rows = [];
  const dLat = radius / 110574, dLon = radius / (111320 * Math.cos((station.lat * Math.PI) / 180));
  for (const r of scopeRows) {
    if (!hasPoint(r) || Math.abs(r.latitude - station.lat) > dLat || Math.abs(r.longitude - station.lon) > dLon) continue;
    const m = distanceM(station.lat, station.lon, r.latitude, r.longitude);
    if (m <= radius) rows.push({row: r, m});
  }
  rows.sort((a, b) => a.m - b.m || listOrder(a.row, b.row));
  const list = rows.map(x => x.row);
  return {station, radius, metric, count: list.length, value: sum(list, metric), ...mixOf(list, groups, metric), rows: list, distance: new Map(rows.map(x => [x.row.id, x.m]))};
}
