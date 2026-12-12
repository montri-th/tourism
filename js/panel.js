/**
 * Reading panel views as HTML strings. Pure: no DOM access, no map.
 *
 * Every actionable element carries data-action (+ data-id / data-value); the app binds one delegated handler.
 * Actions: select-area · select-place · select-building · select-station · select-province · filter-group ·
 * filter-type · filter-year · set-metric · back · explore-top · clear-focus · open-charts · open-table · clear-filter ·
 * leave-area.
 *
 * Copy (the Hotel rule of 2026-11-01, “เรื่องภาษา ขอที่ กระชับอ่านเข้าใจง่าย ใช้ symbol, logo, icon, charts มาช่วยทำให้
 * text กระชับ … ไม่มี caveats เลย และเป็นธรรมชาติ”): short Thai in the words of the people deciding where tourism supply
 * is — a hotel or a shop beside it, a local plan, a tour; pictograms and small bar charts carry what a sentence used to;
 * no caveat on screen. Exactness comes from the names themselves — “ตามต้นทาง”, “ระยะตรง”, a rank “จาก N”, the numerator
 * and denominator of every share (visible, or in the tile's title and accessible name) — and from one provenance line
 * per view: dataset · source · date · boundary, then “วิธีนับ” (DATA_METHOD.md, where the method and its limits
 * live). Three accounts, one at a time (js/model.js#METRICS): แหล่งท่องเที่ยว (แห่ง) · กิจกรรม (รายการ) · ชุมชน (ชุมชน);
 * never added together. Distances are straight lines (the distance pictogram; “ระยะตรง” in titles). A record's pin
 * inside a drawn building is “ในอาคารนี้”, never “ตั้งอยู่ใน”. Sources, methods and ids sit in one closed <details>.
 */
import {LANG} from './shell/i18n.js';
import {thaiSubName} from './lang.js';
import {productionLink, provinceByCode, hasPoint, stationLink, hotelAreaLink, subName, METRICS, thaiYear} from './model.js';
import {areaWord} from './areas.js';
import {cueMarkup} from './cues.js';
import {actionBar} from './ask.js';
import {aroundShell} from './context.js';

const NUMBER = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const num = n => NUMBER.format(n);
/** Whole-number share; a non-zero part never prints as 0% ("<1%"). */
export const pct = (part, whole) => (!whole ? '—' : part && Math.round((part / whole) * 100) === 0 ? '<1%' : `${NUMBER.format(Math.round((part / whole) * 100))}%`);
/** A number and its unit never split across lines in running text. */
const nw = html => `<span class="nowrap">${html}</span>`;
const safeURL = value => { try { const u = new URL(value); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
/** Straight-line distance for display: "320 ม." / "1.4 กม.". */
export const meters = m => (!Number.isFinite(m) ? '' : m < 1000 ? `${num(Math.round(m / 10) * 10)} ม.` : `${(m / 1000).toLocaleString('th-TH', {maximumFractionDigits: 1})} กม.`);
/** A decorative pictogram of the approved subset (js/navigation.js PICTOGRAM_CONTRACT); the text carries the meaning. */
const pic = (kind, cls = '') => `<i class="${cls ? `${cls} ` : ''}pictogram pic-${esc(kind)}" aria-hidden="true"></i>`;
/** The method and its limits (one link at the end of every provenance line). */
export const METHOD_URL = 'DATA_METHOD.md';

export function link(url, label, cls = 'source-link') {
  const u = safeURL(url);
  return u ? `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener">${esc(label)}</a>` : '';
}

/** The line under a record's name: its English name (Thai page) or its Thai name (English page). */
export function subLine(r, cls, tag = 'p') {
  const thai = thaiSubName(r);
  if (thai) return `<${tag} class="${cls}" lang="th" translate="no">${esc(thai)}</${tag}>`;
  const sub = LANG === 'en' ? '' : subName(r);
  return sub ? `<${tag} class="${cls}">${esc(sub)}</${tag}>` : '';
}

const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export function thaiDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso || '')) return iso || '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y + 543}`;
}
/**
 * The dates of an activity as the source gives them: "6–8 มี.ค. 2569", "28 ธ.ค. 2568 – 2 ม.ค. 2569", one day once.
 * An end date before the start date (2 rows in the export of 2026-11-27) is shown as written, both dates.
 */
export function dateRange(start, end) {
  if (!start) return '';
  if (!end || end === start) return thaiDate(start);
  if (end < start) return `${thaiDate(start)} · สิ้นสุด ${thaiDate(end)}`;
  const [ys, ms, ds] = start.split('-').map(Number), [ye, me, de] = end.split('-').map(Number);
  if (ys === ye && ms === me) return `${ds}–${de} ${MONTHS[ms - 1]} ${ys + 543}`;
  if (ys === ye) return `${ds} ${MONTHS[ms - 1]} – ${de} ${MONTHS[me - 1]} ${ys + 543}`;
  return `${thaiDate(start)} – ${thaiDate(end)}`;
}

/** Metric tile with a decorative pictogram; value may be a preformatted string. `detail` (numerator and denominator)
 *  is the tile's title and part of its accessible text. */
export function metricTile(value, label, kind = '', detail = '') {
  const shown = typeof value === 'string' ? value : num(value);
  return `<div class="metric${kind ? ` metric-${kind}` : ''}"${detail ? ` title="${esc(detail)}"` : ''}>${pic(kind || 'plain', 'metric-symbol')}<strong class="data-number">${esc(shown)}</strong><span>${esc(label)}</span>${detail ? `<span class="sr-only">${esc(detail)}</span>` : ''}</div>`;
}
export const heading = (kind, text, id = '') => `<h3${id ? ` id="${esc(id)}"` : ''}>${pic(kind)}${esc(text)}</h3>`;

const provinceName = code => provinceByCode(code)?.th || code || '';
/** "เขตพระนคร" / "อำเภอเมืองเชียงใหม่". */
const placeName = a => (a ? `${areaWord(a.province)}${a.name}` : '');
/** One word for a list of districts: เขต (all Bangkok), อำเภอ (none), else เขต/อำเภอ. */
export const words = areas => {
  const p = new Set(areas.map(a => a.province));
  return p.size === 1 ? areaWord([...p][0]) : 'เขต/อำเภอ';
};
const valueText = (v, unit) => nw(`<strong class="data-number">${num(v)}</strong> ${esc(unit.one)}`);
/** "อโศก (สุขุมวิท)" — next to the rail pictogram; "สถานีอโศก (สุขุมวิท)" in running text. */
const stationShort = s => (s ? `${s.name}${s.lines?.length ? ` (${s.lines.join(' · ')})` : ''}` : '');
const stationName = s => (s ? `สถานี${stationShort(s)}` : '');
/** The pictogram of an account. */
export const KIND_PIC = Object.freeze({attraction: 'attraction', activity: 'activity', community: 'community'});

/* ---------- vocabularies (source details only) ---------- */

/** How the row's district was matched at build time (row.admin). */
export const ADMIN_TH = Object.freeze({
  point: 'จากจุดตามต้นทาง',
  near: 'จากจุดตามต้นทาง · จุดอยู่ริมขอบ ใช้เขต/อำเภอที่ใกล้ที่สุดในจังหวัดเดียวกัน',
  province: 'ระบุได้แค่จังหวัด',
  conflict: 'จุดอยู่นอกจังหวัดที่ต้นทางระบุ · นับในจังหวัดตามต้นทาง',
});
/** What the point of a record is, per account. */
export const POINT_ROLE_TH = Object.freeze({
  attraction: 'จุดของแหล่งท่องเที่ยวตามต้นทาง',
  activity: 'จุดสถานที่จัดตามต้นทาง',
  community: 'จุดอ้างอิงของชุมชนตามต้นทาง (อาจเป็นจุดกลางของพื้นที่)',
});
/** The tab each account comes from. */
const SOURCE_TAB = Object.freeze({attraction: 'Attraction Supply', activity: 'Activity Supply', community: 'Community Supply'});

/**
 * The provenance line every view that shows numbers ends with: dataset · source · date · boundary (each part in
 * `data-prov`, its word for screen readers), then the method link. Rail and terrain sources join the source part when
 * the view shows them.
 */
export function provenance(ctx = {}, boundary = '', {rail = false, terrain = false, context = ''} = {}) {
  const meta = ctx.meta || {};
  const unit = ctx.unit || METRICS.attraction;
  const c = ctx.contextInputs || null;
  const sources = [`CityMETER production · ${SOURCE_TAB[unit.id] || 'Tourism'}`,
    rail || (context && c) ? `CityMETER Transit ${thaiDate(meta.context?.rail?.asOf || '')}`.trim() : '',
    context && c ? `CityMETER Hotel ${thaiDate(c.hotel?.checkedOn || '')}`.trim() : '',
    context && c ? 'กระทรวงการท่องเที่ยวและกีฬา ตาราง 17.1 ปี 2567' : '',
    context === 'place' && c?.osmDate ? `ทางข้ามแม่น้ำ OSM ${thaiDate(c.osmDate)}` : '',
    terrain ? `SRTM 30 ม. (2543)${ctx.osmDate ? ` · OSM ${thaiDate(ctx.osmDate)}` : ''}` : ''].filter(Boolean);
  return `<p class="hint panel-foot provenance"><span class="prov-part" data-prov="dataset">${pic('dataset')}<span class="sr-only">ชุดข้อมูล </span>CityMETER Tourist Destination</span> <span class="prov-part" data-prov="source"><span class="sr-only">แหล่ง</span>จาก ${esc(sources.join(' · '))}</span><span class="prov-part" data-prov="date">${pic('date')}<span class="sr-only">อ่านข้อมูล </span>${esc(thaiDate(meta.readOn || meta.checkedOn || ''))}</span><span class="prov-part" data-prov="boundary">${pic('area')}<span class="sr-only">ขอบเขต </span>${esc(boundary)}</span><span class="prov-part prov-method"><a href="${METHOD_URL}" target="_blank" rel="noopener">วิธีนับ</a></span></p>`;
}

/* ---------- shared fragments ---------- */

/** Bars per group of the account in the group's series colour + shape cue; value = records. */
function groupBars(byGroup, unit, national = null) {
  const list = byGroup.filter(g => g.count > 0).sort((a, b) => b.count - a.count || a.index - b.index);
  if (!list.length) return `<p class="hint">ไม่มี${esc(unit.subject)}</p>`;
  if (national) return shareBars(list, unit, national);
  const max = Math.max(1, ...list.map(g => g.count));
  return `<ul class="mix-list" aria-label="ประเภท (${esc(unit.one)})">${list.map(g => `
    <li><button type="button" class="mix-row" data-action="filter-group" data-value="${esc(g.id)}" title="ดูเฉพาะ${esc(g.th)}${g.source && g.source !== g.th ? ` · ต้นทาง: ${esc(g.source)}` : ''}"><span class="mix-label">${cueMarkup(g.series)}${esc(g.th)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill category-${g.series}" style="width:${Math.max(3, Math.round((g.count / max) * 100))}%"></span></span>
      <span class="mix-value data-number">${num(g.count)}</span></button></li>`).join('')}</ul>`;
}

/**
 * The groups of an area as shares of its records, each with the whole country's share as a tick (0.2.0): the bar is
 * the area's share, the tick the country's, the value the area's records and share. A group at least 1.5 times the
 * country's share (and 3 records or more) says so.
 */
function shareBars(list, unit, national) {
  const total = list.reduce((s, g) => s + g.count, 0);
  return `<ul class="mix-list share-list" aria-label="ประเภท เทียบทั้งประเทศ (${esc(unit.one)})">${list.map(g => {
    const share = g.count / total, nat = national[g.id] || 0;
    const lift = nat > 0 && g.count >= 3 && share >= nat * 1.5 ? `<span class="share-lift">${(share / nat).toLocaleString('th-TH', {maximumFractionDigits: 1})} เท่าของทั้งประเทศ</span>` : '';
    return `<li><button type="button" class="mix-row" data-action="filter-group" data-value="${esc(g.id)}" title="ดูเฉพาะ${esc(g.th)}"><span class="mix-label">${cueMarkup(g.series)}${esc(g.th)}</span>
      <span class="mix-track share-track" aria-hidden="true"><span class="mix-fill category-${g.series}" style="width:${Math.max(2, Math.round(share * 100))}%"></span><span class="share-tick" style="left:${Math.round(nat * 100)}%"></span></span>
      <span class="mix-value data-number">${pct(g.count, total)}<small>${num(g.count)}</small></span></button>${lift}<span class="sr-only">ทั้งประเทศ ${pct(Math.round(nat * 1000), 1000)}</span></li>`;
  }).join('')}</ul><p class="hint share-key"><span class="share-tick-key" aria-hidden="true"></span>สัดส่วนทั้งประเทศ</p>`;
}

/** Attraction or community types, most records first; each filters the map. */
function typeBars(types, unit) {
  if (!types.length) return '';
  const max = Math.max(1, ...types.map(t => t.count));
  return `<ul class="mix-list size-list" aria-label="ประเภทย่อย (${esc(unit.one)})">${types.map(t => `
    <li><button type="button" class="mix-row" data-action="filter-type" data-value="${esc(t.id)}" title="ดูเฉพาะ${esc(t.th)}"><span class="mix-label">${esc(t.th)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill size-fill" style="width:${Math.max(3, Math.round((t.count / max) * 100))}%"></span></span>
      <span class="mix-value data-number">${num(t.count)}</span></button></li>`).join('')}</ul>`;
}

/** Activity records per start year (time order); each filters the map. */
function yearBars(years) {
  if (!years.length) return '';
  const max = Math.max(1, ...years.map(y => y.count));
  return `<ul class="mix-list size-list" aria-label="กิจกรรมตามปีที่เริ่มจัด (รายการ)">${years.map(y => `
    <li><button type="button" class="mix-row" data-action="filter-year" data-value="${esc(String(y.year))}" title="ดูเฉพาะกิจกรรมที่เริ่มจัดปี ${esc(String(thaiYear(y.year)))}"><span class="mix-label">พ.ศ. ${esc(String(thaiYear(y.year)))}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill size-fill" style="width:${Math.max(3, Math.round((y.count / max) * 100))}%"></span></span>
      <span class="mix-value data-number">${num(y.count)}</span></button></li>`).join('')}</ul>`;
}

/** The breakdown section of an account: types (attractions, communities) or start years (activities). */
function detailSection(p, unit) {
  if (unit.id === 'activity') return p.years?.length ? `<section class="panel-section"><div class="section-heading">${heading('date', 'ปีที่เริ่มจัด')}<span class="hint">${esc(unit.one)}</span></div>${yearBars(p.years)}</section>` : '';
  if (!p.types?.length) return '';
  return `<section class="panel-section"><div class="section-heading">${heading('segment', unit.id === 'community' ? 'ลักษณะชุมชน' : 'ประเภทย่อย')}<span class="hint">${esc(unit.one)}</span></div>${typeBars(p.types, unit)}</section>`;
}

/** The short line under a record in a list: type or dates · where · distance. */
function rowMeta(r, {showArea = false, index = null, distance = null, groups = null} = {}) {
  const area = showArea && index && r.area ? index.byId.get(r.area) : null;
  const d = distance?.get?.(r.id);
  const what = r.kind === 'activity' ? dateRange(r.start, r.end) : r.kind === 'community' ? r.place : r.type;
  return [what, area ? placeName(area) : showArea && !r.area ? (r.province ? provinceName(r.province) : 'ไม่ระบุจังหวัด') : '',
    Number.isFinite(d) ? meters(d) : ''].filter(Boolean).join(' · ');
}

/** Records: cue (group) + name, then type or dates · where · distance. */
export function placeList(rows, opts = {}) {
  return `<ul class="outlet-list">${rows.map(r => `<li><button type="button" class="brand-row" data-action="select-place" data-id="${esc(r.id)}">${cueMarkup(r.series, {className: 'row-cue'})}<span class="row-text"><strong>${esc(r.name || r.nameEn || 'ไม่มีชื่อ')}</strong>${subLine(r, 'row-branch', 'span')}<span class="row-meta">${esc(rowMeta(r, opts))}</span></span></button></li>`).join('')}</ul>`;
}

/** "ดูทั้งหมด 193 แห่ง" under a shortened list. */
const moreButton = (count, unit) => `<p class="list-more"><button type="button" class="link-button" data-action="open-table">ดูทั้งหมด ${num(count)} ${esc(unit.one)}</button></p>`;

/** Districts ranked by the measure, bars in the map's 41-sample ramp colour (classOf). */
function areaRanking(list, classOf, unit, {title, note = '', limit = 10, showProvince = false, id = 'rank-title'} = {}) {
  const top = list.filter(a => a.value > 0).slice(0, limit);
  if (!top.length) return '';
  const max = Math.max(1, ...top.map(a => a.value));
  return `<section class="panel-section" aria-labelledby="${esc(id)}">
    <div class="section-heading">${heading('area', title, id)}<span class="hint">${esc(note)}</span></div>
    <ol class="rank-list">${top.map((a, i) => {
      const where = `${showProvince ? `${provinceName(a.province)} · ` : ''}${num(a.value)} ${unit.one}`;
      return `<li><button type="button" class="rank-row" data-action="select-area" data-id="${esc(a.id)}" aria-label="อันดับ ${i + 1} ${esc(placeName(a))} ${showProvince ? esc(provinceName(a.province)) : ''} ${num(a.value)} ${esc(unit.one)}">
        <span class="rank-index data-number" aria-hidden="true">${i + 1}</span>
        <span class="rank-name">${esc(placeName(a))}<small>${esc(where)}</small></span>
        <span class="rank-track" aria-hidden="true"><span class="rank-fill" style="width:${Math.max(3, Math.round((a.value / max) * 100))}%;background:${esc(classOf(a))}"></span></span>
        <span class="rank-value data-number" aria-hidden="true">${num(a.value)}</span></button></li>`;
    }).join('')}</ol>
  </section>`;
}

/** Stations of CityMETER · Transit whose 500 m holds the most of the measure (each row at its nearest station). */
function stationRanking(list, unit, {title, limit = 6} = {}) {
  const top = list.slice(0, limit);
  if (!top.length) return '';
  const max = Math.max(1, ...top.map(s => s.value));
  return `<section class="panel-section"><div class="section-heading">${heading('rail', title || `สถานีที่มี${unit.subject}รอบ ๆ มากที่สุด`)}<span class="hint" title="ระยะตรงจากสถานีที่เปิดแล้ว">${pic('distance', 'hint-pic')}≤ 500 ม.</span></div>
    <ol class="rank-list">${top.map((s, i) => `<li><button type="button" class="rank-row" data-action="select-station" data-id="${esc(s.station.id)}" aria-label="${esc(stationName(s.station))} ${num(s.value)} ${esc(unit.one)}">
      <span class="rank-index data-number" aria-hidden="true">${i + 1}</span>
      <span class="rank-name">${esc(stationShort(s.station))}<small>${esc(`${num(s.count)} ${unit.one}`)}</small></span>
      <span class="rank-track" aria-hidden="true"><span class="rank-fill rail-fill" style="width:${Math.max(3, Math.round((s.value / max) * 100))}%"></span></span>
      <span class="rank-value data-number" aria-hidden="true">${num(s.value)}</span></button></li>`).join('')}</ol></section>`;
}

/** "x จาก y แห่ง ห่างสถานีที่เปิดแล้วไม่เกิน 500 ม." — the title and accessible text of a rail share. */
const railDetail = (s, unit) => `${num(s.within)} จาก ${num(s.base)} ${unit.one} ห่างสถานีรถไฟฟ้าที่เปิดแล้วไม่เกิน 500 ม. (ระยะตรง)`;

/** The account switch inside the panel (the same as the legend's): one button per account, the current one pressed. */
function kindSwitch(current) {
  return `<div class="kind-switch" role="group" aria-label="อ่านข้อมูลชุดไหน">${Object.values(METRICS).map(m => `<button type="button" class="btn quiet kind-button" data-action="set-metric" data-value="${esc(m.id)}" aria-pressed="${m.id === current}">${pic(KIND_PIC[m.id])}${esc(m.label)}</button>`).join('')}</div>`;
}

/* ---------- Overview ---------- */

/** The district(s) with the most of the measure outside the leading province — every district tied at that value. */
function outsideLine(insight, home, unit, province) {
  const o = insight.outside;
  if (!o || province || o.value < 2) return '';
  const linkTo = a => `<button type="button" class="link-button" data-action="select-area" data-id="${esc(a.id)}">${esc(placeName(a))}</button> ${esc(provinceName(a.province))}`;
  const tied = o.tied || [o];
  const top = insight.areas[0];
  const lead = `${pic('rank')}อันดับ 1 นอก${esc(home)}`;
  if (tied.length === 1) {
    const more = top && o.value > top.value ? ` · มากกว่าทุก${esc(areaWord(insight.home))}ของ${esc(home)}` : '';
    return `<p class="aha-secondary">${lead}: ${linkTo(tied[0])} ${valueText(o.value, unit)}${more}</p>`;
  }
  const shown = tied.slice(0, 3), rest = tied.length - shown.length;
  return `<p class="aha-secondary">${lead} (เท่ากัน ${num(tied.length)} พื้นที่): ${shown.map(linkTo).join(' · ')}${rest ? ` +${num(rest)}` : ''} · ${valueText(o.value, unit)}</p>`;
}

/** Rail comparison of the Aha as two bars: the focus vs the rest of the province (bases in the title and for screen
 *  readers); hidden when nothing is near rail. */
function railCompare(insight, unit, count, w) {
  const f = insight.rail?.focus, r = insight.rail?.rest;
  if (!f || !r || !f.base || !r.base || !(f.within + r.within)) return '';
  const here = count === 1 ? placeName(insight.areas[0]) : `${num(count)} ${w}นี้`;
  const bar = (label, s) => `<li title="${esc(railDetail(s, unit))}"><span class="mix-label">${esc(label)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill rail-fill" style="width:${Math.max(2, Math.round((s.within / s.base) * 100))}%"></span></span>
      <span class="mix-value data-number">${pct(s.within, s.base)}</span><span class="sr-only">${esc(railDetail(s, unit))}</span></li>`;
  return `<div class="aha-rail"><p class="aha-rail-title">${pic('rail')}ใกล้รถไฟฟ้า ≤ 500 ม.</p>
    <ul class="mix-list rail-compare">${bar(here, f)}${bar(`${w}อื่น`, r)}</ul></div>`;
}

/**
 * focusMode: 'auto' (default top districts) · 'explicit' (user-chosen) · 'none' (every district).
 */
export function renderOverview({insight, summary, overview, focusMode = 'auto', classOf = () => 'var(--scale-count-3)', provinces = [], unknownProvince = 0,
  province = '', stations = [], ctx = {}}) {
  const unit = ctx.unit;
  const count = insight.areas.length;
  const w = words(insight.areas);
  const names = insight.areas.map(a => `<button type="button" class="link-button" data-action="select-area" data-id="${esc(a.id)}">${esc(a.name)}</button>`).join(' · ');
  const home = provinceName(insight.home);
  let aha;
  if (!summary.count && focusMode !== 'explicit') {
    aha = `<section class="aha" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบ</p><h2>ไม่พบ${esc(unit.subject)}ตามตัวกรองนี้</h2>
      <div class="aha-actions"><button type="button" data-action="clear-filter" data-id="all" class="btn">ล้างตัวกรอง</button></div></section>`;
  } else if (focusMode === 'explicit') {
    aha = `<section class="aha is-focused" aria-label="ข้อค้นพบ"><p class="eyebrow">โฟกัส ${num(count)} ${esc(w)}</p>
      <h2>${insight.areas.map(a => esc(a.name)).join(' · ')}</h2>
      <p class="aha-copy">${valueText(insight.value, unit)}</p>
      <div class="aha-actions"><button type="button" data-action="clear-focus" class="btn">ดูทุกพื้นที่</button><button type="button" data-action="open-charts" class="btn quiet">เปรียบเทียบพื้นที่</button></div></section>`;
  } else if (!count && insight.spread) {
    const sw = areaWord(insight.home), sp = insight.spread;
    aha = `<section class="aha" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบ</p>
      <h2><span class="aha-number data-number">${num(sp.areas)}</span><span class="aha-headline">${esc(sw)}ใน${esc(home)} มี${esc(unit.subject)}เท่ากัน ${esc(sw)}ละ ${num(sp.value)} ${esc(unit.one)}</span></h2>
      ${outsideLine(insight, home, unit, province)}
      <div class="aha-actions"><button type="button" data-action="open-charts" class="btn quiet">เปรียบเทียบพื้นที่</button></div></section>`;
  } else if (!count) {
    aha = `<section class="aha" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบ</p><h2><span class="aha-number data-number">${num(summary.count)}</span><span class="aha-headline">${esc(unit.one)} · ไม่ระบุเขต/อำเภอ</span></h2>
      <div class="aha-actions"><button type="button" data-action="open-table" class="btn">ดูรายชื่อ</button></div></section>`;
  } else {
    const toggle = focusMode === 'auto'
      ? '<button type="button" data-action="clear-focus" class="btn">ดูทุกพื้นที่</button>'
      : `<button type="button" data-action="explore-top" class="btn primary">โฟกัส ${num(count)} ${esc(w)}นี้</button>`;
    const where = count === 1 ? esc(placeName(insight.areas[0])) : ` ${nw(`${num(count)} ${esc(w)}นี้`)}`;
    const total = insight.homeValue ?? insight.homePlacedValue;
    aha = `<section class="aha${focusMode === 'auto' ? ' is-auto' : ''}" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบ</p>
      <h2><span class="aha-number data-number">${pct(insight.value, total)}</span><span class="aha-headline">ของ${esc(unit.subject)}${esc(home)} อยู่ใน${where}</span></h2>
      <p class="aha-copy">${names}<br>${nw(`<strong class="data-number">${num(insight.value)}</strong> จาก ${num(total)} ${esc(unit.one)}`)}</p>
      ${railCompare(insight, unit, count, w)}${outsideLine(insight, home, unit, province)}
      <div class="aha-actions">${toggle}<button type="button" data-action="open-charts" class="btn quiet">เปรียบเทียบพื้นที่</button></div></section>`;
  }
  const narrowed = focusMode !== 'none' && count > 0 && summary.count !== overview.count;
  const metrics = `<section class="metrics" aria-label="${narrowed ? 'ตัวเลขของพื้นที่ที่โฟกัส' : 'ตัวเลขรวมของข้อมูลที่เลือก'}">
    ${metricTile(summary.count, `${unit.one}${narrowed ? ' ในโฟกัส' : ''}`, KIND_PIC[unit.id])}
    ${metricTile(summary.areas, narrowed ? w : 'เขต/อำเภอ', 'area')}
    ${metricTile(summary.provinces, 'จังหวัด', 'province')}
  </section>`;
  const scopeText = province ? provinceName(province) : 'ประเทศไทย';
  const provinceRows = p => `<li><button type="button" class="province-row" data-action="select-province" data-id="${esc(p.code)}" aria-label="${esc(p.name)} ${num(p.value)} ${esc(unit.one)} กดเพื่อดูจังหวัด"><i class="province-swatch" style="background:${esc(p.fill)}" aria-hidden="true"></i><span class="province-name">${esc(p.name)}</span><span class="province-count data-number">${num(p.value)}<small>${esc(unit.one)}</small></span></button></li>`;
  const shown = provinces.slice(0, 8), rest = provinces.slice(8);
  const unknown = unknownProvince ? `<p class="hint">ไม่ระบุจังหวัด ${nw(`${num(unknownProvince)} ${esc(unit.one)}`)}</p>` : '';
  const provinceList = provinces.length > 1 ? `<section class="panel-section" aria-labelledby="province-title">
    <div class="section-heading">${heading('province', `จังหวัดที่มี${unit.subject}มากที่สุด`, 'province-title')}<span class="hint">${num(provinces.length)} จังหวัด</span></div>
    <ul class="province-list">${shown.map(provinceRows).join('')}</ul>
    ${rest.length ? `<details class="more-provinces"><summary>อีก ${num(rest.length)} จังหวัด</summary><ul class="province-list">${rest.map(provinceRows).join('')}</ul></details>` : ''}
    ${unknown}</section>` : '';
  const rw = province ? areaWord(province) : 'เขต/อำเภอ';
  const ranking = areaRanking(overview.ranking, classOf, unit, {title: `${rw}ที่มี${unit.subject}มากที่สุด`, note: `${num(overview.ranking.filter(a => a.value > 0).length)} ${rw}`, showProvince: !province});
  const mix = overview.count && unit.id !== 'community' ? `<section class="panel-section"><div class="section-heading">${heading('segment', 'ประเภท')}<span class="hint">${esc(province ? 'เทียบทั้งประเทศ' : unit.one)}</span></div>${groupBars(overview.mix.byGroup, unit, province ? ctx.national : null)}</section>` : '';
  const rail = stationRanking(stations, unit);
  const context = ctx.areaContext || '';
  return `${kindSwitch(unit.id)}${aha}${metrics}${context}${provinceList}${ranking}${mix}${detailSection(overview, unit)}${rail}${actionBar({kind: 'overview', province: province ? provinceName(province) : '', metric: unit.id})}${provenance(ctx, scopeText, {rail: Boolean(rail || insight.rail?.focus?.within), context: context ? 'area' : ''})}`;
}

/* ---------- Empty selections (EVID-05) ---------- */

/**
 * measured_zero: every district is in the source's national scope, so a district with no record under the filters is
 * a measured 0 of this dataset — offered with where the same filters match. Never "no data".
 */
function selectionNote(p, place, unit, ctx) {
  if (p.coverageState !== 'measured_zero') return '';
  const elsewhere = p.scopeCount > 0
    ? `<span>พบในพื้นที่อื่น <strong class="data-number">${num(p.scopeCount)}</strong> ${esc(unit.one)}</span><button type="button" class="btn quiet" data-action="leave-area">ดูพื้นที่ที่พบ</button>`
    : '';
  return `<div class="empty-note" role="note"><strong>ไม่พบ${esc(unit.subject)}ใน${esc(place)}${ctx.filtered ? 'ตามตัวกรองนี้' : ''}</strong>${elsewhere}</div>`;
}

/* ---------- District (เขต/อำเภอ) ---------- */

export function renderArea(p, classOf, ctx = {}) {
  if (!p) return '';
  const unit = ctx.unit, a = p.area, w = p.words;
  const place = `${w.area}${a.name}`, prov = provinceName(a.province);
  const rank = p.rank ? `<p class="rank-line">${pic('rank')}อันดับ ${num(p.rank)} จาก ${num(p.rankOf)} ทั่วประเทศ${p.rankProvince && p.rankProvinceOf > 1 ? ` · ${num(p.rankProvince)} จาก ${num(p.rankProvinceOf)} ใน${esc(prov)}` : ''}</p>` : '';
  const listLimit = 30;
  const share = p.count && p.provinceValue ? pct(p.value, p.provinceValue) : '—';
  const shareDetail = p.count && p.provinceValue ? `${num(p.value)} จาก ${num(p.provinceValue)} ${unit.one}ของ${prov}` : '';
  const railShare = p.rail?.base ? pct(p.rail.within, p.rail.base) : '—';
  const head = `<section class="detail-head">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <p class="eyebrow">${esc(w.area)} · <button type="button" class="link-button" data-action="select-province" data-id="${esc(a.province)}">${esc(prov)}</button></p>
      <h2>${esc(place)}</h2>${LANG === 'en' ? `<p class="subtle" lang="th" translate="no">${esc(place)}</p>` : a.nameEn ? `<p class="subtle">${esc(a.nameEn)}</p>` : ''}
      ${rank}
      ${kindSwitch(unit.id)}
      <div class="metrics compact">${metricTile(p.count, unit.one, KIND_PIC[unit.id])}${metricTile(share, `ของ${prov}`, 'province', shareDetail)}${metricTile(railShare, 'ใกล้รถไฟฟ้า', 'rail', p.rail?.base ? railDetail(p.rail, unit) : '')}</div>
      ${selectionNote(p, place, unit, ctx)}
      ${actionBar({kind: 'area', area: {place, province: prov}, metric: unit.id})}
      <div class="detail-actions">${p.count ? '<button type="button" class="btn" data-action="open-table">ดูรายชื่อ</button><button type="button" class="btn quiet" data-action="open-charts">เปรียบเทียบพื้นที่</button>' : ''}${link(productionLink({province: a.province, area: a.id}), 'ดูใน CityMETER', 'btn quiet source-link')}${link(hotelAreaLink({province: a.province, area: a.id}), 'ที่พักในพื้นที่นี้', 'btn quiet source-link')}</div>
    </section>
`;
  const boundary = `${place} ${prov}`;
  const context = ctx.areaContext || '';
  if (!p.count) return `${head}${context}${provenance(ctx, boundary, {context: context ? 'area' : ''})}`;
  const mix = unit.id !== 'community' ? `<section class="panel-section"><div class="section-heading">${heading('segment', 'ประเภท')}<span class="hint">เทียบทั้งประเทศ</span></div>${groupBars(p.byGroup, unit, ctx.national)}</section>` : '';
  return `${head}${context}    ${mix}
    ${detailSection(p, unit)}
    ${stationRanking(p.stations, unit, {title: `สถานีใกล้${unit.subject}`})}
    <section class="panel-section"><div class="section-heading">${heading(KIND_PIC[unit.id], unit.label)}<span class="hint">${unit.id === 'activity' ? 'ล่าสุดก่อน' : 'ตามประเภท'}</span></div>${placeList(p.rows.slice(0, listLimit))}
      ${p.count > listLimit ? moreButton(p.count, unit) : ''}</section>
    ${provenance(ctx, boundary, {rail: Boolean(p.rail?.within), context: context ? 'area' : ''})}`;
}

/* ---------- Station (CityMETER · Transit) ---------- */

export function renderStation(p, ctx = {}) {
  if (!p) return '';
  const unit = ctx.unit, s = p.station;
  const building = s.status !== 'operating';
  const listLimit = 40;
  const head = `<section class="detail-head station">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <div class="identity">${pic('rail', 'identity-pic')}<div>
        <p class="eyebrow">สถานีรถไฟฟ้า${s.lines?.length ? ` · ${esc(s.lines.join(' · '))}` : ''}${building ? ` · ${pic('construction')}กำลังสร้าง` : ''}</p>
        <h2>สถานี${esc(s.name)}</h2>${LANG === 'en' ? `<p class="subtle" lang="th" translate="no">สถานี${esc(s.name)}</p>` : s.nameEn ? `<p class="subtle">${esc(s.nameEn)}</p>` : ''}</div></div>
      <div class="metrics compact">${metricTile(p.count, unit.one, KIND_PIC[unit.id])}${metricTile(p.radius, 'ม. รอบสถานี', 'distance', `ระยะตรงจากจุดอ้างอิงของสถานี ${meters(p.radius)}`)}</div>
      ${actionBar({kind: 'station', station: s, point: {lat: s.lat, lon: s.lon, role: 'station'}, metric: unit.id})}
      <div class="detail-actions">${link(stationLink(s), 'ดูใน CityMETER Transit', 'btn quiet source-link')}</div>
    </section>
`;
  const boundary = `รัศมี ${meters(p.radius)} จากสถานี${s.name}`;
  if (!p.count) return `${head}<div class="empty-note" role="note"><strong>ไม่พบ${esc(unit.subject)}รอบสถานีนี้</strong></div>${provenance(ctx, boundary, {rail: true})}`;
  const mix = unit.id !== 'community' ? `<section class="panel-section"><div class="section-heading">${heading('segment', 'ประเภท')}<span class="hint">${esc(unit.one)}</span></div>${groupBars(p.byGroup, unit)}</section>` : '';
  return `${head}    ${mix}
    <section class="panel-section"><div class="section-heading">${heading(KIND_PIC[unit.id], unit.label)}<span class="hint">ใกล้ก่อน</span></div>${placeList(p.rows.slice(0, listLimit), {showArea: true, index: ctx.index, distance: p.distance})}
      ${p.count > listLimit ? moreButton(p.count, unit) : ''}</section>
    ${provenance(ctx, boundary, {rail: true})}`;
}

/* ---------- Building (display-time spatial join) ---------- */

/** Where a drawn building's outline and height come from (per อปท./เขต, js/shell/building-units.js). */
export const BUILDING_SOURCE_TH = Object.freeze({osm: 'OpenStreetMap', cm: 'CityMETER Building V4'});

export function renderBuilding(b, ctx = {}) {
  if (!b) return '';
  const unit = ctx.unit, w = b.words;
  const area = b.area ? `${w.area}${b.area.name}` : '';
  const source = BUILDING_SOURCE_TH[b.kind] || BUILDING_SOURCE_TH.osm;
  // “สูงราว”: a CityMETER height is the dataset's model estimate, an OSM height a tag or the schema's default; the
  // source is named in the title and in the provenance line.
  const height = b.height != null ? `<span title="ความสูงจาก ${esc(source)}">สูงราว ${num(Math.round(b.height))} ม.</span>` : '';
  const withPoint = b.rows.find(hasPoint);
  return `<section class="detail-head building">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <p class="eyebrow">${pic('building')} ${b.area ? `<button type="button" class="link-button" data-action="select-area" data-id="${esc(b.area.id)}">${esc(area)}</button>` : 'อาคาร'}${height ? ` · ${height}` : ''}</p>
      <h2>${esc(unit.subject)}ในอาคารนี้</h2>
      <div class="metrics compact">${metricTile(b.count, unit.one, KIND_PIC[unit.id])}</div>
      ${actionBar({kind: 'building', rows: b.rows, area: b.area ? {place: area, province: provinceName(b.area.province)} : null,
        point: withPoint ? {lat: withPoint.latitude, lon: withPoint.longitude, role: 'point'} : null, metric: unit.id})}
    </section>
    <section class="panel-section"><div class="section-heading">${heading(KIND_PIC[unit.id], unit.label)}<span class="hint">${num(b.count)}</span></div>${placeList(b.rows.slice(0, 40), {showArea: b.areaCount > 1, index: ctx.index})}
      ${b.count > 40 ? moreButton(b.count, unit) : ''}</section>
    ${provenance(ctx, `หมุดในขอบอาคาร ${source}${area ? ` · ${area}` : ''}`)}`;
}

/* ---------- One record ---------- */

/** “รอบ ๆ”: the records of every account within the radius, a count per account and the nearest few, each opening. */
function nearbySection(nb, row) {
  if (!nb) return '';
  const blocks = nb.kinds.map(k => {
    const m = METRICS[k.kind];
    const own = k.kind === row.kind;
    const label = own ? `${m.label}อื่น` : m.label;
    const list = k.rows.length ? `<ul class="outlet-list nearby-list">${k.rows.map(({row: r, m: d}) => `<li><button type="button" class="brand-row" data-action="select-place" data-id="${esc(r.id)}">${cueMarkup(r.series, {className: 'row-cue'})}<span class="row-text"><strong>${esc(r.name || r.nameEn || 'ไม่มีชื่อ')}</strong><span class="row-meta">${esc([meters(d), r.kind === 'activity' ? dateRange(r.start, r.end) : r.type].filter(Boolean).join(' · '))}</span></span></button></li>`).join('')}</ul>` : '';
    return `<div class="nearby-kind"><p class="fact-line">${pic(KIND_PIC[k.kind], 'fact-icon')}${esc(label)} ${nw(`<strong class="data-number">${num(k.count)}</strong> ${esc(m.one)}`)}</p>${list}</div>`;
  }).join('');
  return `<section class="panel-section nearby-section"><div class="section-heading">${heading('distance', `รอบ ๆ ${meters(nb.radius)}`)}<span class="hint" title="ระยะตรงจากจุดของรายการนี้ ทุกชุดข้อมูล ไม่ใช่ระยะเดินทาง">ระยะตรง</span></div>${blocks}</section>`;
}

/** Records of the same account at the very same point (one venue, one reference point). */
function samePointSection(nb, row) {
  if (!nb?.samePointCount) return '';
  const title = row.kind === 'activity' ? 'จัดที่จุดเดียวกัน' : row.kind === 'community' ? 'ชุมชนที่ใช้จุดเดียวกัน' : 'แหล่งท่องเที่ยวที่จุดเดียวกัน';
  return `<section class="panel-section"><div class="section-heading">${heading('maps', title)}<span class="hint">อีก ${num(nb.samePointCount)} ${esc(METRICS[row.kind].one)}</span></div>${placeList(nb.samePoint)}</section>`;
}

export function renderPlace(d, ctx = {}) {
  if (!d) return '';
  const r = d.row, w = d.words;
  const unit = METRICS[r.kind];
  const prov = provinceName(r.province);
  const coords = hasPoint(r) ? `${r.latitude.toFixed(6)}, ${r.longitude.toFixed(6)}` : '';
  const areaChip = d.area
    ? `<button type="button" class="fact-chip" data-action="select-area" data-id="${esc(d.area.id)}">${pic('area')}${esc(w.area)}${esc(d.area.name)} · ${esc(prov)}</button>`
    : r.province ? `<button type="button" class="fact-chip" data-action="select-province" data-id="${esc(r.province)}">${pic('province')}${esc(prov)}</button>` : '<span class="fact-chip is-quiet">ไม่ระบุจังหวัด</span>';
  const typeChip = r.type ? `<button type="button" class="fact-chip" data-action="filter-type" data-value="${esc(r.typeId)}" title="ดูเฉพาะ${esc(r.type)}">${pic('segment')}${esc(r.type)}</button>` : '';
  const ctypeChips = (r.ctypes || []).map(id => {
    const t = (ctx.ctypes || []).find(x => x.id === id);
    return t ? `<button type="button" class="fact-chip" data-action="filter-type" data-value="${esc(id)}" title="ดูเฉพาะ${esc(t.th)}">${pic('segment')}${esc(t.th)}</button>` : '';
  }).join('');
  const dateChip = r.kind === 'activity' && r.start ? `<button type="button" class="fact-chip" data-action="filter-year" data-value="${esc(String(r.year))}" title="วันที่จัดตามต้นทาง · ดูกิจกรรมที่เริ่มจัดปีเดียวกัน">${pic('date')}${esc(dateRange(r.start, r.end))}</button>` : '';
  const placeLine = r.place ? `<p class="fact-line">${pic(r.kind === 'community' ? 'area' : 'maps', 'fact-icon')}${esc(r.place)}</p>` : '';
  const railChip = r.rail ? `<button type="button" class="fact-chip" data-action="select-station" data-id="${esc(r.rail.station.id)}" title="สถานีที่เปิดแล้วที่ใกล้ที่สุด · ระยะตรง">${pic('rail')}${esc(stationShort(r.rail.station))} ${nw(esc(meters(r.rail.m)))}</button>` : '';
  const nextChip = r.railNext && (!r.rail || r.railNext.m < r.rail.m)
    ? `<span class="fact-chip" title="สถานีที่กำลังสร้างที่ใกล้ที่สุด · ระยะตรง">${pic('construction')}${esc(stationShort(r.railNext.station))} ${nw(esc(meters(r.railNext.m)))} · กำลังสร้าง</span>` : '';
  const bd = d.building;
  const buildingChip = bd?.others ? `<button type="button" class="fact-chip" data-action="select-building" data-id="${esc(bd.key)}" title="หมุดของ${esc(unit.subject)}อีก ${num(bd.others)} ${esc(unit.one)}อยู่ในอาคารนี้บนแผนที่">${pic('building')}อีก ${num(bd.others)} ${esc(unit.one)}ในอาคารนี้</button>` : '';
  const one = METRICS[r.kind]?.one || 'รายการ';
  const twinLine = r.twins > 1 ? `<p class="fact-line" title="ต้นทางมีรายการชื่อเดียวกันที่จุดเดียวกัน${r.kind === 'activity' ? ' วันเริ่มเดียวกัน' : ''} ${num(r.twins)} ${esc(one)}">${pic('dataset', 'fact-icon')}ชื่อนี้ที่จุดนี้ในต้นทาง ${nw(`${num(r.twins)} ${esc(one)}`)}</p>` : '';
  const point = coords
    ? `<span class="data-number">${esc(coords)}</span><br><span class="hint">${esc(POINT_ROLE_TH[r.kind] || '')}</span>`
    : '<span>ไม่มีพิกัด</span>';
  const group = d.group;
  const eyebrow = `${esc(unit.label)}${group && r.kind !== 'community' ? ` · ${esc(group.th)}` : ''}`;
  return `<section class="detail-head store">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <div class="identity"><span class="identity-cue">${cueMarkup(r.series)}</span><div>
        <p class="eyebrow eyebrow-cue">${eyebrow}</p>
        <h2>${esc(r.name || r.nameEn || 'ไม่มีชื่อ')}</h2>
        ${subLine(r, 'branch-name', 'p')}</div></div>
      <div class="fact-chips">${dateChip}${typeChip}${ctypeChips}${areaChip}${railChip}${nextChip}${buildingChip}${coords ? '' : '<span class="fact-chip is-quiet">ไม่มีพิกัด</span>'}</div>
      ${placeLine}${twinLine}
      ${actionBar({kind: 'place', row: r, area: d.area ? {place: `${w.area}${d.area.name}`, province: prov} : r.province ? {place: '', province: prov} : null,
        point: hasPoint(r) ? {lat: r.latitude, lon: r.longitude, role: r.kind === 'community' ? 'reference' : 'point'} : null, metric: r.kind})}
      <details class="source-details"><summary>ที่มาและพิกัด</summary>
        <dl class="facts">
          <dt>แหล่ง</dt><dd>CityMETER production · ${esc(SOURCE_TAB[r.kind])}${group?.source ? ` · ${esc(group.source)}` : ''}</dd>
          <dt>พื้นที่</dt><dd>${esc(ADMIN_TH[r.admin] || '')}</dd>
          <dt>พิกัด</dt><dd>${point}</dd>
          ${r.kind === 'activity' ? `<dt>วันที่จัด</dt><dd>${esc(dateRange(r.start, r.end) || 'ไม่ระบุในต้นทาง')}</dd>` : ''}
          <dt>รหัส</dt><dd><span class="hint data-number">${esc(r.id)}</span></dd>
        </dl>
        <p class="links">${d.area ? link(productionLink({province: r.province, area: r.area}), 'ดูพื้นที่นี้ใน CityMETER') : link(productionLink({province: r.province}), 'ดูจังหวัดนี้ใน CityMETER')}</p>
      </details>
    </section>
    ${hasPoint(r) && ctx.around !== false ? ctx.aroundHTML || aroundShell(r) : ''}
    ${samePointSection(d.nearby, r)}
    ${nearbySection(d.nearby, r)}
    ${hasPoint(r) && r.kind !== 'community' ? `<section class="panel-section terrain-section"><div class="section-heading">${heading('elevation', 'ภูมิประเทศ')}</div>
      <div class="fact-chips terrain-chips" data-terrain-for="${esc(r.id)}"><span class="hint">กำลังอ่านภูมิประเทศ</span></div></section>` : ''}
    <p class="detail-actions">${d.area ? link(hotelAreaLink({province: r.province, area: r.area}), `ที่พักใน${w.area}${d.area.name}`, 'btn quiet source-link') : ''}</p>
    ${provenance({...ctx, unit}, d.area ? `${w.area}${d.area.name} ${prov}` : prov || 'ไม่ระบุจังหวัด', {rail: Boolean(r.rail || r.railNext), terrain: hasPoint(r) && r.kind !== 'community', context: hasPoint(r) && ctx.around !== false ? 'place' : ''})}`;
}

/** Terrain chips (js/shell/terrain.js#terrainChips) as fact chips; '' when nothing is known. */
export function terrainChipsHTML(chips) {
  return chips.map(c => `<span class="fact-chip" title="${esc(c.title)}">${pic(c.kind)}${esc(c.text)}</span>`).join('');
}

/* ---------- Active filter chips ---------- */

export function renderFilterChips(values, labels) {
  const chips = [];
  const push = (key, text) => chips.push(`<li><button type="button" class="filter-chip" data-action="clear-filter" data-id="${esc(key)}" aria-label="ล้างตัวกรอง ${esc(text)}"><span>${esc(text)}</span><i aria-hidden="true">×</i></button></li>`);
  if (values.search) push('search', `ค้นหา “${values.search}”`);
  if (values.group) push('group', labels.group[values.group] || values.group);
  if (values.type) push('type', labels.type[values.type] || values.type);
  if (values.year) push('year', `พ.ศ. ${thaiYear(Number(values.year))}`);
  if (values.province) push('province', labels.province[values.province] || values.province);
  return chips.length ? `<ul class="filter-chips" aria-label="ตัวกรองที่ใช้อยู่">${chips.join('')}<li><button type="button" class="filter-chip clear-all" data-action="clear-filter" data-id="all">ล้างทั้งหมด</button></li></ul>` : '';
}
