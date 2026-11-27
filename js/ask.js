/**
 * Contextual outbound actions: the next question a reader has at each view, answered outside the demo.
 *
 *  - ถาม Google AI — Google Search with a question written for the view: an attraction (is it open, the opening hours
 *    and fees, getting there), an activity (is it held this year, the dates and the programme), a community (what it
 *    offers visitors and how to contact it), a district or a station (what to see and do there), a building, or the
 *    country/province overview (where the sights are and what is on). Google answers at the top of the results (AI
 *    Overview) and its AI Mode tab carries the question on. Never a link straight into AI Mode (`udm=50`): Google stops
 *    one that comes from another site at “Continue with this search?” (Hotel 0.3.3, measured 2026-11-02). The answers
 *    are Google's and are never brought back into this page;
 *  - Street View — only where the view has a point (a record's point, or a station's reference point, which is not an
 *    entrance: the label says "ใกล้"); a community's reference point is not offered (it can be the middle of its area);
 *  - Google Maps — a search by name + district + province (or a kind of place + place).
 *
 * Pure: builds labels and https URLs from public names only (no user data, no internal ids). The Google names on the
 * buttons say where the answers come from (the Hotel rule of 2026-11-01: no caveat lines).
 * An English page (citymeter-shell 0.5.1) asks in English, with the English names the data gives (js/lang.js); the
 * button labels are translated by js/shell/i18n.js like the rest of the page.
 */
import {LANG, englishName} from './shell/i18n.js';

const enc = encodeURIComponent;
export const googleAskURL = q => `https://www.google.com/search?q=${enc(q)}`;
export const mapsSearchURL = q => `https://www.google.com/maps/search/?api=1&query=${enc(q)}`;
export const streetViewURL = (lat, lon) => (Number.isFinite(lat) && Number.isFinite(lon)
  ? `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)},${lon.toFixed(6)}` : '');

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const join = (...parts) => clean(parts.filter(Boolean).join(' '));
/**
 * ctx: {kind: 'place'|'building'|'area'|'station'|'overview', row?, area?: {place, province}, station?, province?,
 *       point?: {lat, lon, role}, rows?, metric?}
 * → [{id, label, href, note}] in display order (only the actions that apply).
 */
export function contextActions(ctx = {}, lang = LANG) {
  if (lang === 'en') return contextActionsEnglish(ctx);
  const out = [], place = ctx.area ? join(ctx.area.place, ctx.area.province) : '';
  const add = (id, label, href, note = '') => { if (href) out.push({id, label, href, note}); };
  const what = {attraction: 'แหล่งท่องเที่ยว', activity: 'งานและกิจกรรม', community: 'ชุมชนท่องเที่ยว'}[ctx.metric] || 'แหล่งท่องเที่ยว';
  if (ctx.kind === 'place' && ctx.row) {
    const r = ctx.row, name = clean(r.name || r.nameEn), at = place ? `(${place})` : '';
    const q = r.kind === 'activity'
      ? `${join(name, at)} ปีนี้จัดเมื่อไร จัดที่ไหน มีกิจกรรมอะไรบ้าง และต้องลงทะเบียนหรือซื้อบัตรไหม`
      : r.kind === 'community'
        ? `${join(name, at)} มีกิจกรรมหรือของดีอะไรให้นักท่องเที่ยว ติดต่อชุมชนอย่างไร และเดินทางไปอย่างไร`
        : `${join(name, at)} เปิดให้เข้าชมไหม เวลาเปิดปิดและค่าเข้าชมเท่าไร มีอะไรน่าสนใจ และเดินทางไปอย่างไร`;
    add('ai', 'ถาม Google AI', googleAskURL(q));
    add('maps', 'Google Maps', mapsSearchURL(join(name, ctx.area?.place, ctx.area?.province)));
  } else if (ctx.kind === 'building') {
    const names = [...new Set((ctx.rows || []).map(r => clean(r.name || r.nameEn)).filter(Boolean))].slice(0, 2);
    add('ai', 'ถาม Google AI', googleAskURL(`${join(names.join(' และ '), place)} อยู่ที่เดียวกันไหม และที่นี่มีอะไรให้ชมบ้าง`));
  } else if (ctx.kind === 'area' && ctx.area) {
    add('ai', 'ถาม Google AI', googleAskURL(`${what}ใน${clean(ctx.area.place)} ${clean(ctx.area.province)} มีที่ไหนน่าสนใจ ช่วงไหนมีงานเทศกาล และเดินทางอย่างไร`));
    add('maps', 'Google Maps', mapsSearchURL(`${ctx.metric === 'community' ? 'ชุมชนท่องเที่ยว' : 'สถานที่ท่องเที่ยว'} ${join(ctx.area.place, ctx.area.province)}`));
  } else if (ctx.kind === 'station' && ctx.station) {
    const s = ctx.station, line = (s.lines || []).join(' ');
    add('ai', 'ถาม Google AI', googleAskURL(`${what}ใกล้สถานี${clean(s.name)}${line ? ` (${clean(line)})` : ''} มีที่ไหนบ้าง เดินไปกี่นาที และเปิดกี่โมง`));
    add('maps', 'Google Maps', mapsSearchURL(`สถานที่ท่องเที่ยวใกล้สถานี${clean(s.name)}`));
  } else if (ctx.kind === 'overview') {
    const where = clean(ctx.province) || 'ประเทศไทย';
    add('ai', 'ถาม Google AI', googleAskURL(`${what}ใน${where}ที่น่าสนใจมีที่ไหนบ้าง และช่วงนี้มีงานเทศกาลอะไร`));
  }
  const p = ctx.point;
  if (p && p.role !== 'reference' && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
    add('streetview', p.role === 'station' ? 'Street View ใกล้สถานี' : 'Street View', streetViewURL(p.lat, p.lon));
  }
  return out;
}

/** The same actions for an English page: English questions, English names where the data has them. */
function contextActionsEnglish(ctx = {}) {
  const out = [], N = s => englishName(clean(s));
  const add = (id, label, href) => { if (href) out.push({id, label, href, note: ''}); };
  const where = ctx.area ? [N(ctx.area.place), N(ctx.area.province)].filter(Boolean).join(', ') : '';
  const what = {attraction: 'sights', activity: 'events and festivals', community: 'community tourism'}[ctx.metric] || 'sights';
  if (ctx.kind === 'place' && ctx.row) {
    const r = ctx.row, name = N(r.name || r.nameEn), at = where ? ` (${where})` : '';
    const q = r.kind === 'activity'
      ? `${name}${at}: when is it held this year, where, what is on, and does it need registration or tickets?`
      : r.kind === 'community'
        ? `${name}${at}: what does this community offer visitors, how do I contact it, and how do I get there?`
        : `${name}${at}: is it open to visitors, what are the opening hours and fees, what is there to see, and how do I get there?`;
    add('ai', 'ถาม Google AI', googleAskURL(q));
    add('maps', 'Google Maps', mapsSearchURL(join(name, N(ctx.area?.place), N(ctx.area?.province))));
  } else if (ctx.kind === 'building') {
    const names = [...new Set((ctx.rows || []).map(r => N(r.name || r.nameEn)).filter(Boolean))].slice(0, 2);
    add('ai', 'ถาม Google AI', googleAskURL(`Are ${names.join(' and ')}${where ? ` (${where})` : ''} at the same place, and what is there to see?`));
  } else if (ctx.kind === 'area' && ctx.area) {
    add('ai', 'ถาม Google AI', googleAskURL(`What ${what} are worth visiting in ${where}, when are the festivals, and how do I get there?`));
    add('maps', 'Google Maps', mapsSearchURL(`tourist attractions ${where}`));
  } else if (ctx.kind === 'station' && ctx.station) {
    const s = ctx.station, station = N(s.name);
    add('ai', 'ถาม Google AI', googleAskURL(`Which ${what} are near ${station} station, how many minutes' walk, and when are they open?`));
    add('maps', 'Google Maps', mapsSearchURL(`tourist attractions near ${station} station`));
  } else if (ctx.kind === 'overview') {
    const place = N(ctx.province) || 'Thailand';
    add('ai', 'ถาม Google AI', googleAskURL(`Which ${what} in ${place} are worth a visit, and what festivals are on now?`));
  }
  const p = ctx.point;
  if (p && p.role !== 'reference' && Number.isFinite(p.lat) && Number.isFinite(p.lon)) add('streetview', p.role === 'station' ? 'Street View ใกล้สถานี' : 'Street View', streetViewURL(p.lat, p.lon));
  return out;
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/** The action bar (icon + short label). '' when nothing applies. */
export function actionBar(ctx) {
  const list = contextActions(ctx);
  if (!list.length) return '';
  return `<div class="ask-bar" role="group" aria-label="ค้นต่อใน Google">${list.map(a => `<a class="ask-link ask-${esc(a.id)}" href="${esc(a.href)}" target="_blank" rel="noopener noreferrer"${a.note ? ` title="${esc(a.note)}"` : ''}><i class="pictogram pic-${a.id === 'ai' ? 'ai' : a.id === 'streetview' ? 'streetview' : 'maps'}" aria-hidden="true"></i><span>${esc(a.label)}</span></a>`).join('')}</div>`;
}
