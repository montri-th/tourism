/**
 * Comparison charts rendered as plain HTML — no chart vendor.
 *
 * Three views share the committed selection (scopeRows), the map's membership and the map's measure (one account):
 *  - areas (URL view key `areas`): records per เขต/อำเภอ, bars in the map's colour (the same 41-sample rank ramp over the
 *    same districts, js/scales.js#buildMetricRamp)
 *  - mix: district × group of the account (communities: × their source types), a numeric table with equal cells (its
 *    own 41-sample ramp over the cells)
 *  - types: the account's own breakdown — attraction types, activity start years (time order) or community types —
 *    one neutral bar colour (a type or a year is not a category of the map)
 * District marks emit {type:'area', id}; type marks {type:'type', id}; year marks {type:'year', id}.
 */
import {buildChartModel, areaMatrix, detailRanking} from './chart-model.js';
import {buildMetricRamp, classify, rampLegendHTML} from './scales.js';
import {cueMarkup} from './cues.js';
import {areaWord} from './areas.js';
import {provinceByCode} from './model.js';

const NUMBER = new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0});
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = n => NUMBER.format(n);
const place = a => `${areaWord(a.province)}${a.name}`;
const where = (a, national) => (national ? provinceByCode(a.province)?.th || '' : '');

function empty(element, message) {
  element.innerHTML = `<div class="chart-empty"><p>${esc(message)}</p></div>`;
}

function areas(element, model, select, selectedId, unit, national) {
  // Every district of the reading, not only the 20 drawn: the same ramp as the map's district layer.
  const ramp = buildMetricRamp(model.values, {metric: model.metric, unit: unit.one});
  const max = Math.max(1, ...model.areas.map(a => a.value));
  const rows = model.areas.map((a, i) => {
    const cls = classify(a.value, ramp);
    const pressed = a.id === selectedId;
    return `<li><button type="button" class="bar-row${pressed ? ' is-selected' : ''}" data-area="${esc(a.id)}" aria-pressed="${pressed}"
      aria-label="อันดับ ${i + 1} ${esc(place(a))} ${esc(where(a, national))}: ${num(a.value)} ${esc(unit.one)} กดเพื่อดูพื้นที่นี้">
      <span class="bar-rank data-number" aria-hidden="true">${i + 1}</span>
      <span class="bar-label">${esc(place(a))}${national ? `<small>${esc(where(a, national))}</small>` : ''}</span>
      <span class="bar-track" aria-hidden="true"><span class="bar-fill" style="width:${Math.max(2, Math.round((a.value / max) * 100))}%;background:${cls.fill}"></span></span>
      <span class="bar-value" aria-hidden="true"><b class="data-number">${num(a.value)}</b><small>${esc(unit.one)}</small></span>
    </button></li>`;
  }).join('');
  const w = national ? 'เขต/อำเภอ' : areaWord(model.areas[0]?.province);
  element.innerHTML = `<p class="chart-caption">${esc(unit.subject)}ต่อ${esc(w)} · ${num(model.areas.length)} จาก ${num(model.totalAreas)} ${esc(w)} · สีเดียวกับแผนที่</p><ol class="chart-bars">${rows}</ol>`;
  element.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => select({type: 'area', id: b.dataset.area})));
}

function matrix(element, model, select, selectedId, unit, ctypes) {
  const m = areaMatrix(model, {areaLimit: 12, ctypes});
  const ramp = buildMetricRamp(m.cells.map(c => c.value), {metric: model.metric, unit: unit.one});
  const head = m.groups.map(g => `<th scope="col" title="${esc(g.th)}"><span class="matrix-col">${g.series ? cueMarkup(g.series) : ''}<span>${esc(g.short || g.th)}</span></span></th>`).join('');
  const body = m.areas.map(a => {
    const pressed = a.id === selectedId;
    const cells = m.groups.map(g => {
      const cell = m.cells.find(c => c.areaId === a.id && c.groupId === g.id);
      const cls = classify(cell.value, ramp);
      // measured_zero: sample 0 + the theme's dataState.zero outline (EVID-05 treatment), never a blank cell.
      const style = cls.state === 'measured_zero' ? `background:${cls.fill};color:${cls.ink};box-shadow:inset 0 0 0 2px var(--data-zero-outline)` : `background:${cls.fill};color:${cls.ink}`;
      return `<td><button type="button" class="matrix-cell is-${cls.state}" data-area="${esc(a.id)}" style="${style}"
        aria-label="${esc(place(a))} × ${esc(g.th)}: ${num(cell.value)} ${esc(unit.one)} กดเพื่อดูพื้นที่นี้" title="${esc(place(a))} × ${esc(g.th)} — ${num(cell.value)} จาก ${num(cell.total)} ${esc(unit.one)}"><span class="data-number${cls.plate ? ' on-plate' : ''}">${num(cell.value)}</span></button></td>`;
    }).join('');
    return `<tr${pressed ? ' class="is-selected"' : ''}><th scope="row"><button type="button" class="matrix-row" data-area="${esc(a.id)}" aria-pressed="${pressed}">${esc(a.name)}<small class="data-number">${num(a.value)}</small></button></th>${cells}</tr>`;
  }).join('');
  const columns = `<colgroup><col class="matrix-head-col">${m.groups.map(() => '<col class="matrix-cell-col">').join('')}</colgroup>`;
  const cols = m.byTags ? 'ลักษณะชุมชน' : 'ประเภท';
  const note = m.byTags ? ' · ชุมชนหนึ่งมีได้หลายลักษณะ' : '';
  element.innerHTML = `<p class="chart-caption">${num(m.areas.length)} เขต/อำเภอที่มี${esc(unit.subject)}มากที่สุด × ${num(m.groups.length)} ${esc(cols)} · ตัวเลข = ${esc(unit.one)}${esc(note)}</p>
    <div class="matrix-scroll"><table class="matrix" style="--matrix-columns:${m.groups.length}">${columns}<thead><tr><th scope="col" class="matrix-corner">พื้นที่ · ${esc(unit.one)}</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
    <p class="chart-legend"><span class="legend-title">${esc(unit.one)}ในช่อง · สีเข้ม = มาก</span>${rampLegendHTML(ramp)}<span class="legend-step"><i class="legend-zero" aria-hidden="true"></i>0 = ไม่พบในตัวกรองนี้</span></p>`;
  element.querySelectorAll('[data-area]').forEach(b => b.addEventListener('click', () => select({type: 'area', id: b.dataset.area})));
}

/** The words of the third view per account: tab label, caption subject, unit of the list. */
export const DETAIL_VIEW = Object.freeze({
  attraction: Object.freeze({tab: 'ประเภทย่อย', caption: 'ประเภทย่อยของแหล่งท่องเที่ยว', list: 'ประเภท'}),
  activity: Object.freeze({tab: 'ปีที่จัด', caption: 'กิจกรรมตามปีที่เริ่มจัด (พ.ศ.)', list: 'ปี'}),
  community: Object.freeze({tab: 'ลักษณะชุมชน', caption: 'ลักษณะชุมชนตามต้นทาง · ชุมชนหนึ่งมีได้หลายลักษณะ', list: 'ลักษณะ'}),
});

function details(element, rows, select, selected, unit, ctypes) {
  const r = detailRanking(rows, {metric: unit.id, ctypes});
  if (!r.items.length) { empty(element, `ไม่มี${DETAIL_VIEW[unit.id]?.list || 'ประเภท'}ในตัวกรองนี้`); return; }
  const max = Math.max(1, ...r.items.map(x => x.count));
  const list = r.items.map((x, i) => {
    const pressed = x.id === selected;
    const label = r.kind === 'year' ? `พ.ศ. ${x.th}` : x.th;
    return `<li><button type="button" class="bar-row${pressed ? ' is-selected' : ''}" data-detail="${esc(x.id)}" aria-pressed="${pressed}"
      aria-label="${r.kind === 'year' ? '' : `อันดับ ${i + 1} `}${esc(label)}: ${num(x.count)} ${esc(unit.one)} กดเพื่อดูเฉพาะ${esc(label)}">
      <span class="bar-rank data-number" aria-hidden="true">${r.kind === 'year' ? '' : i + 1}</span>
      <span class="bar-label">${esc(label)}</span>
      <span class="bar-track" aria-hidden="true"><span class="bar-fill chain-fill" style="width:${Math.max(2, Math.round((x.count / max) * 100))}%"></span></span>
      <span class="bar-value" aria-hidden="true"><b class="data-number">${num(x.count)}</b><small>${esc(unit.one)}</small></span>
    </button></li>`;
  }).join('');
  const words = DETAIL_VIEW[unit.id] || DETAIL_VIEW.attraction;
  element.innerHTML = `<p class="chart-caption">${esc(words.caption)} · ${num(r.items.length)} จาก ${num(r.total)} ${esc(words.list)}</p><ol class="chart-bars">${list}</ol>`;
  element.querySelectorAll('[data-detail]').forEach(b => b.addEventListener('click', () => select({type: r.kind === 'year' ? 'year' : 'type', id: b.dataset.detail})));
}

/** Render one view into #elementId. Returns an idempotent disposer. */
export function renderInsightChart({elementId, view = 'areas', rows = [], index, groups, ctypes = [], theme, selectedAreaId = '', selectedDetail = '', unit, national = true} = {}, onSelect = () => {}) {
  const element = document.getElementById(elementId);
  if (!element) return () => {};
  const select = typeof onSelect === 'function' ? onSelect : () => {};
  element.replaceChildren();
  if (theme) element.dataset.chartTheme = theme;
  const labels = {areas: `เขต/อำเภอเรียงตาม${unit.subject}`, mix: `ประเภทของ${unit.subject}ในแต่ละเขต/อำเภอ`, types: DETAIL_VIEW[unit.id]?.caption || ''};
  element.setAttribute('aria-label', labels[view] || labels.areas);
  if (!Array.isArray(rows) || !rows.length) { empty(element, `ไม่พบ${unit.subject}ตามตัวกรอง`); return () => element.replaceChildren(); }
  try {
    if (view === 'types') details(element, rows, select, selectedDetail, unit, ctypes);
    else {
      const model = buildChartModel(rows, index, groups, {metric: unit.id});
      if (!model.areas.length) { empty(element, 'ไม่มีเขต/อำเภอในตัวกรองนี้'); return () => element.replaceChildren(); }
      if (view === 'mix') matrix(element, model, select, selectedAreaId, unit, ctypes);
      else areas(element, model, select, selectedAreaId, unit, national);
    }
  } catch (error) {
    console.error('CityMETER chart could not render:', error);
    empty(element, 'แสดงกราฟไม่ได้ · ดูในตารางแทน');
  }
  return () => element.replaceChildren();
}
