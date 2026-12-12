/**
 * Tourist Destination (0.2.0) — how ready a destination, a district and a province are, as HTML strings. Pure: no DOM
 * access, no map (owner 2026-12-12: “เพิ่มการอธิบาย ใน side panel ด้วย dataviz และ visual ต่างๆ … ในมุมของ tourist
 * destination … ส่งเสริม user benefit ตาม product statement”).
 *
 * data/context/areas.json (every district and province) and data/context/around/{PROV}.json (what is within 1, 3 and
 * 5 km of every record, under the river rule) come from scripts/build-context.py; the activity calendar and the
 * destination mix are counted here from the rows. DATA_METHOD.md §§ 12–15 hold the methods.
 *
 * Levels: the mid-rank percentile among the peers (928 districts · 77 provinces · the records of the same kind), five
 * bars (1 = 0–19 … 5 = 80–100) filled with the LDS `count` sample of the percentile (41 samples, the same HEX on both
 * themes) and outlined, so a level reads without colour. A zero takes no level; an unknown (lodging without a room
 * figure) says so and is never 0.
 */
import {LANG} from './shell/i18n.js';
import {COUNT_SCALE, inkFor} from './scales.js';

const NUMBER = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
const num = n => NUMBER.format(n);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const pic = (kind, cls = '') => `<i class="${cls ? `${cls} ` : ''}pictogram pic-${esc(kind)}" aria-hidden="true"></i>`;

export const MONTHS_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
/**
 * The calendar's years (CE): the source's full years (scripts/build-context.py CAL_YEARS). The source lists few
 * activities after June 2569 (read 27 Nov 2569), so 2569 stays out rather than read as quiet months.
 */
export const CAL_YEARS = [2023, 2024, 2025];
export const CAL_SPAN = `พ.ศ. ${CAL_YEARS[0] + 543}–${CAL_YEARS[CAL_YEARS.length - 1] + 543}`;
export const RADII = [1000, 3000, 5000];
/** The order of the measures in data/context/around (scripts/build-context.py MEASURES). */
export const MEASURES = Object.freeze(['dest', 'act', 'com', 'rooms', 'hotels', 'guests', 'rail']);
export const DEFAULT_RADIUS = 3000;
const yearLabel = y => String(LANG === 'en' ? y : y + 543);
const km = r => `${num(r / 1000)} กม.`;

/** 1–5 from a percentile; 0 when the value is zero or unknown. */
export const levelOf = (p, value = 1) => (value > 0 && Number.isFinite(p) ? Math.min(5, Math.floor(p / 20) + 1) : 0);
/** The LDS `count` sample (41) of a percentile. */
export const pctFill = p => COUNT_SCALE.lut[Math.max(0, Math.min(40, Math.round((Number(p) || 0) * 40 / 100)))];
/** The LDS `count` sample (41) of a value against the largest value shown. */
export const valueFill = (v, max) => COUNT_SCALE.lut[max > 0 ? Math.max(0, Math.min(40, Math.round((v / max) * 40))) : 0];

export function levelMeter(level, p) {
  const fill = level ? ` style="background:${pctFill(p)}"` : '';
  return `<span class="level-meter" data-level="${level}" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<i${i <= level ? ` class="on"${fill}` : ''}></i>`).join('')}</span>`;
}

/**
 * The measures of the context. `unit` is the word after the number; `model` marks a figure of a model (said in its
 * label); `mots` a figure the Ministry of Tourism and Sports publishes for a province.
 */
export const MEASURE = Object.freeze({
  dest: {th: 'แหล่งท่องเที่ยว', other: 'แหล่งท่องเที่ยวอื่น', unit: 'แห่ง', pic: 'attraction'},
  act: {th: 'กิจกรรม', other: 'กิจกรรมอื่น', unit: 'รายการ', pic: 'activity'},
  com: {th: 'ชุมชน', other: 'ชุมชนอื่น', unit: 'ชุมชน', pic: 'community'},
  rooms: {th: 'ห้องพัก', unit: 'ห้อง', pic: 'rooms'},
  guests: {th: 'ผู้เข้าพักต่อปี (ประมาณ)', unit: 'คน', pic: 'hotel', model: true},
  rail: {th: 'สถานีรถไฟฟ้า', unit: 'สถานี', pic: 'rail'},
  guestsMots: {th: 'ผู้เข้าพัก ปี 2567', unit: 'คน', pic: 'hotel', mots: true},
  visitors: {th: 'ผู้เยี่ยมเยือน ปี 2567', unit: 'คน', pic: 'meeting', mots: true},
  occ: {th: 'อัตราเข้าพัก ปี 2567', unit: '%', pic: 'rank', mots: true},
});
const KIND_MEASURE = Object.freeze({attraction: 'dest', activity: 'act', community: 'com'});

/** The quadrants of destinations × rooms (levels at 50). */
export const QUADRANTS = Object.freeze([
  {id: 'lh', th: 'แหล่งน้อย ห้องพักมาก'}, {id: 'hh', th: 'แหล่งมาก ห้องพักมาก'},
  {id: 'll', th: 'แหล่งน้อย ห้องพักน้อย'}, {id: 'hl', th: 'แหล่งมาก ห้องพักน้อย'},
]);
export const quadrantOf = (px, py) => `${px >= 50 ? 'h' : 'l'}${py >= 50 ? 'h' : 'l'}`;

/* ---------- small pieces ---------- */

const section = (kind, title, hint, body, cls = '', id = '') => `<section class="panel-section ctx-section${cls ? ` ${cls}` : ''}"${id ? ` aria-labelledby="${esc(id)}"` : ''}>
  <div class="section-heading"><h3${id ? ` id="${esc(id)}"` : ''}>${pic(kind)}${esc(title)}</h3>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>${body}</section>`;

/**
 * One tile: pictogram, number and unit, label, level meter and its percentile. value null = unknown (never 0).
 */
function tile({m, value, p, label, sub = '', star = ''}) {
  const def = MEASURE[m];
  const unknown = value == null;
  const lv = unknown ? 0 : levelOf(p, value);
  const shown = unknown ? 'ไม่ทราบ' : m === 'occ' ? value.toLocaleString('th-TH', {maximumFractionDigits: 1}) : num(value);
  const level = unknown ? '<span class="ctx-level is-none">ไม่มีตัวเลขห้อง</span>'
    : !value ? levelMeter(0, 0)
      : Number.isFinite(p) ? `${levelMeter(lv, p)}<span class="ctx-level">ระดับ ${num(Math.round(p))}</span>` : '';
  return `<div class="ctx-tile" data-m="${esc(m)}">${pic(def.pic, 'ctx-pic')}<span class="ctx-label">${esc(label || def.th)}${star}</span>
    <span class="ctx-value"><strong class="data-number">${esc(shown)}</strong>${unknown ? '' : ` <span class="ctx-unit">${esc(def.unit)}</span>`}</span>
    ${sub ? `<span class="ctx-sub">${esc(sub)}</span>` : ''}<span class="ctx-meter">${level}</span></div>`;
}

/* ---------- areas: readiness, quadrant, calendar ---------- */

/** {cols, levels} of areas.json → the record of one code: {m: [value, level]}. */
export function areaRecord(table, code) {
  const i = table?.cols?.id?.indexOf(code) ?? -1;
  if (i < 0) return null;
  const out = {};
  for (const m of Object.keys(table.cols)) if (m !== 'id') out[m] = [table.cols[m][i], table.levels[m]?.[i]];
  return out;
}

/** Readiness tiles of a district (928 peers) or a province (77 peers). */
export function readinessSection(rec, {level, peers}) {
  if (!rec) return '';
  const unknownRooms = rec.hotels[0] > 0 && !rec.hotelsRooms[0];
  const roomsSub = rec.hotels[0] ? `ที่พัก ${num(rec.hotels[0])} แห่ง` : '';
  const tiles = level === 'province'
    ? [tile({m: 'dest', value: rec.dest[0], p: rec.dest[1]}),
      tile({m: 'rooms', value: unknownRooms ? null : rec.rooms[0], p: rec.rooms[1], sub: roomsSub}),
      tile({m: 'visitors', value: rec.visitors[0], p: rec.visitors[1]}),
      tile({m: 'guestsMots', value: rec.guestsMots[0], p: rec.guestsMots[1]}),
      tile({m: 'occ', value: rec.occ[0], p: rec.occ[1]}),
      tile({m: 'rail', value: rec.rail[0], p: rec.rail[1]})]
    : [tile({m: 'dest', value: rec.dest[0], p: rec.dest[1]}),
      tile({m: 'act', value: rec.act[0], p: rec.act[1]}),
      tile({m: 'com', value: rec.com[0], p: rec.com[1]}),
      tile({m: 'rooms', value: unknownRooms ? null : rec.rooms[0], p: rec.rooms[1], sub: roomsSub}),
      tile({m: 'guests', value: unknownRooms ? null : rec.guests[0], p: rec.guests[1]}),
      tile({m: 'rail', value: rec.rail[0], p: rec.rail[1]})];
  const hint = level === 'province' ? `ระดับเทียบ ${num(peers)} จังหวัด` : `ระดับเทียบ ${num(peers)} เขต/อำเภอ`;
  return section('rank', 'ความพร้อมรับนักท่องเที่ยว', hint, `<div class="ctx-tiles">${tiles.join('')}</div>`, 'ctx-readiness');
}

/** The quadrant legend: the four groups with their counts, the subject's own group pressed. */
function quadrantKey(counts, own, word) {
  return `<ul class="ctx-quad-key">${QUADRANTS.map(q => `<li class="q-${q.id}${q.id === own ? ' is-own' : ''}"><span class="ctx-quad-name">${esc(q.th)}</span><span class="ctx-quad-count"><span class="data-number">${num(counts[q.id] || 0)}</span> ${esc(word)}</span></li>`).join('')}</ul>`;
}

const PAD = {l: 8, r: 8, t: 8, b: 8};
const W = 300, H = 220;
const sx = p => PAD.l + (p / 100) * (W - PAD.l - PAD.r);
const sy = p => H - PAD.b - (p / 100) * (H - PAD.t - PAD.b);
const frame = () => `<rect class="ctx-plot-frame" x="${PAD.l}" y="${PAD.t}" width="${W - PAD.l - PAD.r}" height="${H - PAD.t - PAD.b}"/>
  <line class="ctx-plot-mid" x1="${sx(50)}" y1="${PAD.t}" x2="${sx(50)}" y2="${H - PAD.b}"/><line class="ctx-plot-mid" x1="${PAD.l}" y1="${sy(50)}" x2="${W - PAD.r}" y2="${sy(50)}"/>`;
const axes = (x, y) => `<div class="ctx-axes"><span class="ctx-axis-y">${pic('rooms', 'hint-pic')}${esc(y)} ↑</span><span class="ctx-axis-x">${pic('attraction', 'hint-pic')}${esc(x)} →</span></div>`;

/**
 * Destinations × rooms of the peers of a district or a province (one dot each, levels), the subject marked.
 * points: [{code, px, py}] · own: code.
 */
export function quadrantSection(points, own, {name, word, hint}) {
  if (!points.length) return '';
  const counts = {};
  for (const pt of points) counts[quadrantOf(pt.px, pt.py)] = (counts[quadrantOf(pt.px, pt.py)] || 0) + 1;
  const me = points.find(pt => pt.code === own);
  const q = me ? quadrantOf(me.px, me.py) : '';
  const dots = points.filter(pt => pt !== me).map(pt => `<circle class="ctx-dot" cx="${sx(pt.px).toFixed(1)}" cy="${sy(pt.py).toFixed(1)}" r="2.4"/>`).join('');
  const mark = me ? `<circle class="ctx-dot-own-halo" cx="${sx(me.px).toFixed(1)}" cy="${sy(me.py).toFixed(1)}" r="8"/><circle class="ctx-dot-own" cx="${sx(me.px).toFixed(1)}" cy="${sy(me.py).toFixed(1)}" r="5"/>` : '';
  const name_ = QUADRANTS.find(x => x.id === q)?.th || '';
  const lead = me ? `<p class="ctx-finding">${esc(`${name} อยู่กลุ่ม “${name_}” (${num(counts[q])} จาก ${num(points.length)} ${word})`)}</p>` : '';
  return section('compare', 'แหล่งท่องเที่ยวเทียบห้องพัก', hint,
    `${lead}<figure class="ctx-plot">${axes('แหล่งท่องเที่ยว', 'ห้องพัก')}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${name_} · ${num(points.length)} ${word}`)}">${frame()}${dots}${mark}</svg></figure>${quadrantKey(counts, q, word)}`, 'ctx-quadrant');
}

/** Every calendar month an activity touches within the calendar's years: [year index, month 0–11]. */
export function monthsTouched(start, end) {
  if (!/^\d{4}-\d{2}/.test(start || '')) return [];
  let y = +start.slice(0, 4), m = +start.slice(5, 7);
  const [y1, m1] = end && /^\d{4}-\d{2}/.test(end) && end >= start ? [+end.slice(0, 4), +end.slice(5, 7)] : [y, m];
  const out = [];
  while ((y < y1 || (y === y1 && m <= m1)) && out.length < 120) {
    const yi = CAL_YEARS.indexOf(y);
    if (yi >= 0) out.push([yi, m - 1]);
    m += 1;
    if (m > 12) { y += 1; m = 1; }
  }
  return out;
}

/** The activity calendar of a set of rows: {grid [year][month], months [12], records, outside}. */
export function calendarOf(rows) {
  const grid = CAL_YEARS.map(() => Array(12).fill(0));
  const months = Array(12).fill(0);
  let records = 0, outside = 0;
  for (const r of rows) {
    if (r.kind !== 'activity') continue;
    const t = monthsTouched(r.start, r.end);
    if (!t.length) { outside += 1; continue; }
    records += 1;
    for (const [yi, mi] of t) { grid[yi][mi] += 1; months[mi] += 1; }
  }
  return {grid, months, records, outside};
}

/** The quietest and the busiest month(s) of a 12-month count. */
function extremes(months) {
  const max = Math.max(...months), min = Math.min(...months);
  return {max, min, busy: months.flatMap((v, i) => (v === max && max > 0 ? [i] : [])), quiet: months.flatMap((v, i) => (v === min ? [i] : []))};
}
const monthList = ids => ids.map(i => MONTHS_TH[i]).join(' · ');

/** Twelve bars of a month count, the quietest and the busiest named under them. */
export function monthStrip(months, {label = ''} = {}) {
  const {max, busy, quiet} = extremes(months);
  if (!max) return `<p class="hint">${esc(label)}ไม่มีกิจกรรมในข้อมูล</p>`;
  const bars = months.map((v, i) => `<li class="${busy.includes(i) ? 'is-busy' : ''}${quiet.includes(i) ? ' is-quiet' : ''}"><span class="ctx-month-value data-number">${num(v)}</span><span class="ctx-month-col" aria-hidden="true"><span class="ctx-month-bar" style="height:${v ? Math.max(6, Math.round((v / max) * 100)) : 0}%;background:${valueFill(v, max)}"></span></span><span class="ctx-month-name">${esc(MONTHS_TH[i])}</span></li>`).join('');
  return `<ol class="ctx-months" aria-label="${esc(`${label}รายการต่อเดือน`)}">${bars}</ol>
    <p class="ctx-month-note"><span class="ctx-busy">คึกสุด ${esc(monthList(busy))}</span><span class="ctx-quiet">เงียบสุด ${esc(monthList(quiet))}</span></p>`;
}

/** Month × year grid of a calendar (a table: the non-map reading), cells in the LDS `count` samples. */
export function calendarSection(cal, {hint = ''} = {}) {
  if (!cal.records) return section('date', 'กิจกรรมตลอดปี', hint, '<p class="hint">ไม่มีกิจกรรมในข้อมูลของพื้นที่นี้</p>', 'ctx-calendar');
  const max = Math.max(1, ...cal.grid.flat());
  const head = `<tr><th scope="col"><span class="sr-only">ปี</span></th>${MONTHS_TH.map(m => `<th scope="col">${esc(m)}</th>`).join('')}</tr>`;
  const body = cal.grid.map((row, yi) => `<tr><th scope="row">${esc(yearLabel(CAL_YEARS[yi]))}</th>${row.map(v => { const fill = valueFill(v, max); return `<td class="${v ? '' : 'is-zero'}" style="background:${fill};color:${inkFor(fill)}"><span class="data-number">${num(v)}</span></td>`; }).join('')}</tr>`).join('');
  return section('date', 'กิจกรรมตลอดปี', hint,
    `${monthStrip(cal.months, {label: ''})}<div class="ctx-cal-wrap"><table class="ctx-cal"><caption class="sr-only">กิจกรรมต่อเดือน แยกปี (รายการ)</caption><thead>${head}</thead><tbody>${body}</tbody></table></div>`, 'ctx-calendar');
}

/** Each group's share of a set of rows against the whole country's: [{id, count, share, national}]. */
export function sharesOf(rows, allRows, kind, groups) {
  const own = rows.filter(r => r.kind === kind), all = allRows.filter(r => r.kind === kind);
  return groups.filter(g => g.kind === kind).map(g => ({
    ...g,
    count: own.filter(r => r.groupId === g.id).length,
    share: own.length ? own.filter(r => r.groupId === g.id).length / own.length : 0,
    national: all.length ? all.filter(r => r.groupId === g.id).length / all.length : 0,
  }));
}

/* ---------- a record: «รอบแหล่งนี้» ---------- */

/** The placeholder a record's view carries until its province's around file is read. */
export const aroundShell = (row) => `<div class="ctx-around-slot" data-around-for="${esc(row.id)}" aria-live="polite"><p class="hint ctx-loading">${pic('distance', 'hint-pic')}กำลังอ่านสิ่งที่อยู่รอบ ๆ</p></div>`;

/** The entry of a row in a province's around file: {v, p, x, cal, rv} or null. */
export function aroundEntry(file, row) {
  if (!file?.rows) return null;
  if (!file.pos) file.pos = new Map(file.rows.map((r, i) => [r, i]));
  const i = file.pos.get(row.index);
  return i == null ? null : {v: file.v[i], p: file.p[i], x: file.x[i], cal: file.cal[i], rv: (file.rv[i] || []).map(k => file.rivers[k]).filter(Boolean),
    d1: new Set(file.d1?.[String(i)] || [])};
}

/**
 * «รอบแหล่งนี้»: radius switch, six tiles with levels among the records of the kind, the river note, the highlights,
 * the destination quadrant (attractions) and the activity months within the calendar radius.
 */
export function aroundSection(row, entry, {radius = DEFAULT_RADIUS, peers = 0, quadrant = null, calendarRadius = 3000} = {}) {
  if (!entry) return '';
  const ri = Math.max(0, RADII.indexOf(radius));
  const v = entry.v[ri], p = entry.p[ri];
  const own = KIND_MEASURE[row.kind];
  const at = key => [v[MEASURES.indexOf(key)], p[MEASURES.indexOf(key)]];
  const [hotels] = at('hotels');
  const [rooms, pRooms] = at('rooms');
  const unknownRooms = hotels > 0 && rooms === 0;
  const kindWord = {attraction: 'แหล่งท่องเที่ยว', activity: 'กิจกรรม', community: 'ชุมชน'}[row.kind];
  const title = {attraction: 'รอบแหล่งนี้', activity: 'รอบที่จัดกิจกรรมนี้', community: 'รอบชุมชนนี้'}[row.kind];
  const tabs = `<div class="ctx-radius" role="group" aria-label="รัศมี">${RADII.map(r => `<button type="button" class="btn quiet ctx-radius-button" data-action="around-radius" data-value="${r}" aria-pressed="${r === radius}">${esc(km(r))}</button>`).join('')}</div>`;
  const tiles = ['dest', 'act', 'com'].map(m => {
    const [val, pc] = at(m);
    return tile({m, value: val, p: pc, label: m === own ? MEASURE[m].other : MEASURE[m].th});
  }).concat([
    tile({m: 'rooms', value: unknownRooms ? null : rooms, p: pRooms, sub: hotels ? `ที่พัก ${num(hotels)} แห่ง` : ''}),
    tile({m: 'guests', value: unknownRooms ? null : at('guests')[0], p: at('guests')[1]}),
    tile({m: 'rail', value: at('rail')[0], p: at('rail')[1]}),
  ]).join('');
  const [across, dropped] = entry.x[ri] || [0, 0];
  const rivers = entry.rv.map(([th, en]) => (LANG === 'en' ? en || th : th || en)).filter(Boolean);
  const river = rivers.length && (across || dropped)
    ? `<p class="ctx-river">${pic('sea', 'hint-pic')}<span>${esc(`${rivers.slice(0, 2).join(' และ ')}${rivers.length > 2 ? ` +${num(rivers.length - 2)}` : ''}: นับอีกฝั่ง ${num(across)} จุดผ่านสะพานหรืออุโมงค์${dropped ? ` ไม่นับ ${num(dropped)} จุดที่ต้องอ้อมเกิน ${km(radius)}` : ''}`)}</span></p>` : '';
  const rule = `<p class="hint ctx-rule">${pic('distance', 'hint-pic')}<span>ระยะตรง · ข้ามแม่น้ำนับผ่านสะพานหรืออุโมงค์ ไม่นับเรือข้ามฟาก</span> <a href="DATA_METHOD.md" target="_blank" rel="noopener">วิธีนับ</a></p>`;
  const head = section('distance', title, `ระดับเทียบ ${num(peers)} ${kindWord}`, `${tabs}<div class="ctx-tiles">${tiles}</div>${river}${rule}`, 'ctx-around', `ctx-around-${row.kind}`);
  const quad = row.kind === 'attraction' && quadrant ? placeQuadrant(entry, quadrant) : '';
  const months = section('date', `กิจกรรมรอบ ${km(calendarRadius)} ตามเดือน`, CAL_SPAN,
    monthStrip(entry.cal, {label: ''}), 'ctx-calendar-near');
  return `${head}${quad}${months}`;
}
/** The destination quadrant of the whole country (binned levels), this destination marked. */
function placeQuadrant(entry, quadrant) {
  const ri = RADII.indexOf(quadrant.radius);
  if (ri < 0) return '';
  const px = entry.p[ri][MEASURES.indexOf(quadrant.x)], py = entry.p[ri][MEASURES.indexOf(quadrant.y)];
  const q = quadrantOf(px, py);
  const n = quadrant.bins, grid = quadrant.grid, max = Math.max(1, ...grid.flat());
  const cw = (W - PAD.l - PAD.r) / n, ch = (H - PAD.t - PAD.b) / n;
  const cells = grid.flatMap((row, yi) => row.map((c, xi) => (c ? `<rect class="ctx-bin" x="${(PAD.l + xi * cw).toFixed(1)}" y="${(H - PAD.b - (yi + 1) * ch).toFixed(1)}" width="${cw.toFixed(1)}" height="${ch.toFixed(1)}" style="fill:${valueFill(c, max)}"/>` : ''))).join('');
  const mark = `<circle class="ctx-dot-own-halo" cx="${sx(px).toFixed(1)}" cy="${sy(py).toFixed(1)}" r="8"/><circle class="ctx-dot-own" cx="${sx(px).toFixed(1)}" cy="${sy(py).toFixed(1)}" r="5"/>`;
  const name = QUADRANTS.find(x => x.id === q)?.th || '';
  const lead = `<p class="ctx-finding">${esc(`แหล่งนี้อยู่กลุ่ม “${name}” (${num(quadrant.quad[q] || 0)} จาก ${num(quadrant.n)} แห่ง)`)}</p>`;
  return section('compare', 'แหล่งท่องเที่ยวเทียบห้องพัก', `ใน ${km(quadrant.radius)} · ทุกแหล่ง`,
    `${lead}<figure class="ctx-plot">${axes(`แหล่งอื่นใน ${km(quadrant.radius)}`, `ห้องพักใน ${km(quadrant.radius)}`)}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${name} · ${num(quadrant.n)} แห่ง`)}">${cells}${frame()}${mark}</svg></figure>${quadrantKey(quadrant.quad, q, 'แห่ง')}`, 'ctx-quadrant');
}
