import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.js';
import {buildOverview, buildAreaProfile, buildPlaceDetail, buildBuildingProfile, buildStationProfile, stationsOf, nearbyOf, listOrder, unplacedOf, NEARBY_RADIUS_M} from '../js/profile-model.js';
import {renderOverview, renderArea, renderBuilding, renderPlace, renderStation, renderFilterChips, provenance, pct, meters, dateRange} from '../js/panel.js';
import {summarizeAreaInsight, filterAreaRows} from '../js/area-insight.js';
import {summarize, productionLink, filterRows, unitWords, hasPoint, stationLink, hotelAreaLink} from '../js/model.js';
import {buildChartModel, areaMatrix, detailRanking} from '../js/chart-model.js';
import {buildBreadcrumb, renderBreadcrumb, breadcrumbText, productionHref} from '../js/breadcrumb.js';
import {CUES, CUE_PATHS, GROUP_SERIES, cueMarkup, seriesOf} from '../js/cues.js';
import {contextActions} from '../js/ask.js';

const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const KINDS = ['attraction', 'activity', 'community'];
const SUPPLY = {attraction: 'Attraction Supply', activity: 'Activity Supply', community: 'Community Supply'};
const WAT = '512d85c8-6f1f-4a18-9ebb-8778d9c5d1cb'; // วัดประยุรวงศาวาส วรวิหาร (เขตธนบุรี): two source rows at one point
const MONSTER = 'ac8f9914-6114-42d6-95a0-5c76adc390b6'; // Monster Music Festival 2026 (เขตคลองเตย), a venue of seven rows
const KUDI_KHAO = 'b5f51177-13fc-4499-26ee-1aa52bb1ee9a'; // ชุมชนกุฎีขาว (เขตธนบุรี)
const PLACE = {attraction: WAT, activity: MONSTER, community: KUDI_KHAO};

function views(kind) {
  const {data, index} = load();
  const rows = filterRows(data.rows, {kind}), ctx = {meta: data.meta, unit: unitWords(kind), index, ctypes: data.ctypes};
  const insight = summarizeAreaInsight(rows, index, {metric: kind});
  const siam = data.stations.find(s => s.name === 'สยาม');
  const place = data.rows.find(r => r.id === PLACE[kind]);
  return {
    overview: renderOverview({insight, summary: summarize(filterAreaRows(rows, new Set(insight.areaIds))), overview: buildOverview(rows, index, {groups: data.groups, ctypes: data.ctypes, metric: kind}),
      focusMode: 'auto', provinces: [], unknownProvince: 0, province: '', stations: stationsOf(rows, kind), ctx}),
    area: renderArea(buildAreaProfile(rows, '1001', index, data.groups, {metric: kind, ctypes: data.ctypes}), () => '#000', ctx),
    station: renderStation(buildStationProfile(siam, {scopeRows: rows, groups: data.groups, metric: kind}), ctx),
    place: renderPlace(buildPlaceDetail(place, {scopeRows: rows, allRows: data.rows, index, groups: data.groups}), ctx),
    building: renderBuilding(buildBuildingProfile({key: 'osm:1', kind: 'osm', rows: rows.filter(hasPoint).slice(0, 3), height: 24}, index, data.groups, {metric: kind}), ctx),
  };
}

test('every panel view ends with one provenance line — dataset · source · date · boundary, then the method — and carries no caveat or claim on screen', () => {
  for (const kind of KINDS) {
    for (const [name, html] of Object.entries(views(kind))) {
      const t = text(html), where = `${kind} ${name}`;
      for (const k of ['dataset', 'source', 'date', 'boundary']) assert.equal((html.match(new RegExp(`data-prov="${k}"`, 'g')) || []).length, 1, `${where}: ${k}`);
      assert.ok(t.includes('ชุดข้อมูล CityMETER Tourist Destination'), `${where}: dataset`);
      assert.ok(t.includes(`แหล่ง จาก CityMETER production · ${SUPPLY[kind]}`), `${where}: source`);
      assert.ok(t.includes('อ่านข้อมูล 27 พ.ย. 2569'), `${where}: date — the read of the research master`);
      assert.ok(/ขอบเขต \S/.test(t), `${where}: boundary`);
      assert.ok(html.includes('<span class="prov-part prov-method"><a href="DATA_METHOD.md"'), `${where}: the method link`);
      assert.equal((html.match(/class="hint panel-foot provenance"/g) || []).length, 1, `${where}: exactly one provenance line`);
      // The Hotel rule of 2026-11-01, kept: “ไม่มี caveats เลย” — exactness comes from names, numerators, denominators and the provenance.
      assert.ok(!/ไม่ใช่|ยังไม่ได้ตรวจ|อาจเป็นไปได้|ไม่ได้แปลว่า|ยืนยันแล้ว|ค่าประมาณ/.test(t), `${where}: no caveat on screen — ${(t.match(/.{0,40}(ไม่ใช่|ยังไม่ได้ตรวจ|ไม่ได้แปลว่า|ยืนยันแล้ว|ค่าประมาณ).{0,40}/) || [''])[0]}`);
      assert.ok(!/นักท่องเที่ยว|ผู้เยี่ยมชม|ยอดขาย|รายได้|ความนิยม|ยอดนิยม|คะแนน|ความหนาแน่น|เปิดให้บริการ/.test(t), `${where}: no visitor, sales, revenue, popularity, rating, density or opening claim`);
    }
  }
});

test('first screen (attractions): the Aha with numerator and denominator, the rail comparison with both bases, the outside finding', () => {
  const o = text(views('attraction').overview);
  assert.ok(o.includes('25% ของแหล่งท่องเที่ยวกรุงเทพมหานคร อยู่ใน 3 เขตนี้'), o.slice(0, 300));
  assert.ok(o.includes('พระนคร · ปทุมวัน · ดุสิต') && o.includes('154 จาก 626 แห่ง'), 'the share of the province’s whole count');
  assert.ok(o.includes('ใกล้รถไฟฟ้า ≤ 500 ม. 3 เขตนี้ 30% 46 จาก 154 แห่ง') && o.includes('เขตอื่น 28% 131 จาก 472 แห่ง'), 'both bases');
  assert.ok(o.includes('อันดับ 1 นอกกรุงเทพมหานคร: อำเภอเมืองเชียงใหม่ เชียงใหม่ 111 แห่ง · มากกว่าทุกเขตของกรุงเทพมหานคร'));
  assert.ok(o.includes('สถานีที่มีแหล่งท่องเที่ยวรอบ ๆ มากที่สุด') && o.includes('วัดมังกร (น้ำเงิน) 17 แห่ง'));
  assert.ok(o.includes('ประวัติศาสตร์และวัฒนธรรม 4,265') && o.includes('ศาสนสถาน (วัด/โบสถ์/มัสยิด ฯลฯ) 1,742'), 'group and type bars');
});

test('activities and communities read their own Aha in their own unit; no rail comparison where nothing is near an operating station', () => {
  const a = text(views('activity').overview);
  assert.ok(a.includes('88% ของกิจกรรมเชียงใหม่ อยู่ใน 3 อำเภอนี้') && a.includes('716 จาก 812 รายการ'));
  assert.ok(a.includes('อันดับ 1 นอกเชียงใหม่: อำเภอเมืองนครราชสีมา นครราชสีมา 199 รายการ'));
  assert.ok(!a.includes('ใกล้รถไฟฟ้า ≤ 500 ม.'), 'Chiang Mai has no operating station');
  const c = text(views('community').overview);
  assert.ok(c.includes('26% ของชุมชนเชียงใหม่ อยู่ใน 3 อำเภอนี้') && c.includes('67 จาก 259 ชุมชน'));
  assert.ok(c.includes('อันดับ 1 นอกเชียงใหม่: อำเภอรามัน ยะลา 55 ชุมชน · มากกว่าทุกอำเภอของเชียงใหม่'));
  for (const t of [a, c]) assert.ok(!/แห่ง ในโฟกัส/.test(t), 'never the attraction unit');
});

test('district and station panels: ranks, shares, straight-line context, the account’s own breakdown', () => {
  const a = text(views('attraction').area);
  assert.ok(a.includes('เขตพระนคร') && a.includes('อันดับ 3 จาก 808 ทั่วประเทศ · 1 จาก 50 ในกรุงเทพมหานคร'), a.slice(0, 240));
  assert.ok(a.includes('14% ของกรุงเทพมหานคร 90 จาก 626 แห่งของกรุงเทพมหานคร'), 'the share tile carries numerator and denominator');
  assert.ok(a.includes('22% ใกล้รถไฟฟ้า 20 จาก 90 แห่ง'));
  assert.ok(a.includes('ดูทั้งหมด 90 แห่ง'));
  assert.ok(a.includes('ที่พักในพื้นที่นี้'), 'the same district in CityMETER · Hotel');
  const s = text(views('attraction').station);
  assert.ok(s.includes('สถานีสยาม') && s.includes('10 แห่ง') && s.includes('500 ม. รอบสถานี'));
  assert.ok(s.includes('บางกอก ซี ไลฟ์ โอเชียนเวิลด์') && s.includes('· 80 ม.'), 'nearest first, straight line');
  const ac = text(views('activity').area);
  assert.ok(ac.includes('ปีที่เริ่มจัด') && ac.includes('พ.ศ. 2567'), 'activities break down by the year they start');
  const cm = text(views('community').area);
  assert.ok(cm.includes('ลักษณะชุมชน') && !cm.includes('ประเภทย่อย'), 'communities break down by community type');
  assert.ok(text(views('community').station).includes('ไม่พบชุมชนรอบสถานีนี้'), 'an empty radius says so');
});

test('one record: dates, place, nearest stations, same point, and what is around within 1 km for every account', () => {
  const {data} = load();
  const w = text(views('attraction').place);
  assert.ok(w.includes('วัดประยุรวงศาวาส วรวิหาร') && w.includes('Wat Prayurawongsawas Waraviharn'));
  assert.ok(w.includes('ชื่อนี้ที่จุดนี้ในต้นทาง 2 แห่ง'), 'the source lists the name twice at this point');
  assert.ok(w.includes('สนามไชย (น้ำเงิน) 740 ม.') && w.includes('650 ม. · กำลังสร้าง'), 'the nearest operating and construction stations');
  assert.ok(w.includes(`รอบ ๆ ${meters(NEARBY_RADIUS_M)}`) && w.includes('แหล่งท่องเที่ยวอื่น 33 แห่ง') && w.includes('กิจกรรม 6 รายการ') && w.includes('ชุมชน 12 ชุมชน'));
  const m = text(views('activity').place);
  assert.ok(m.includes('Monster Music Festival 2026') && m.includes('25–26 ก.ค. 2569'));
  assert.ok(m.includes('จัดที่จุดเดียวกัน อีก 6 รายการ'), 'a venue’s other rounds');
  const k = text(views('community').place);
  assert.ok(k.includes('กุฎีขาว') && k.includes('ชุมชนเมือง/ชานเมือง') && k.includes('ชุมชนชาติพันธุ์'));
  assert.ok(k.includes('จุดอ้างอิงของชุมชนตามต้นทาง'), 'a community’s point says what it is');
  assert.ok(!views('community').place.includes('streetview'), 'no Street View at a reference point');
  // Nearby: straight line, never the record itself, nearest first, per account.
  const wat = data.rows.find(r => r.id === WAT);
  const nb = nearbyOf(wat, data.rows);
  assert.equal(nb.radius, 1000);
  for (const kind of nb.kinds) {
    assert.ok(kind.rows.every(x => x.row.id !== wat.id && x.m <= 1000));
    for (let i = 1; i < kind.rows.length; i++) assert.ok(kind.rows[i - 1].m <= kind.rows[i].m);
  }
  assert.deepEqual(nb.kinds.map(k => k.kind), ['attraction', 'activity', 'community']);
});

test('dates read as the source gives them; an end before the start is shown as written', () => {
  assert.equal(dateRange('2026-03-06', '2026-03-08'), '6–8 มี.ค. 2569');
  assert.equal(dateRange('2023-11-24', '2023-12-03'), '24 พ.ย. – 3 ธ.ค. 2566');
  assert.equal(dateRange('2023-12-31', '2024-01-02'), '31 ธ.ค. 2566 – 2 ม.ค. 2567');
  assert.equal(dateRange('2026-06-28', ''), '28 มิ.ย. 2569');
  assert.equal(dateRange('2026-06-28', '2026-06-28'), '28 มิ.ย. 2569');
  assert.match(dateRange('2025-05-10', '2025-05-01'), /สิ้นสุด/);
});

test('missing stays missing: a point in another province keeps the source province and says so; an empty district is a measured zero', () => {
  const {data, index} = load();
  const ctx = {meta: data.meta, unit: unitWords('attraction'), index};
  const conflict = data.rows.find(r => r.admin === 'conflict');
  const t = text(renderPlace(buildPlaceDetail(conflict, {scopeRows: data.rows, allRows: data.rows, index, groups: data.groups}), ctx));
  assert.ok(t.includes('จุดอยู่นอกจังหวัดที่ต้นทางระบุ'), 'the conflict is named, the row stays in its source province');
  assert.deepEqual(unplacedOf(filterRows(data.rows, {kind: 'attraction'})), {noArea: 0, noProvince: 0, conflict: 2, total: 2});
  const empty = buildAreaProfile([], '1039', index, data.groups, {metric: 'attraction'});
  assert.equal(empty.coverageState, 'measured_zero');
  assert.ok(text(renderArea(empty, () => '#000', ctx)).includes('ไม่พบแหล่งท่องเที่ยวในเขตวัฒนา'));
});

test('charts: districts by the account, district × group (or community type) matrix, the account’s own detail ranking', () => {
  const {data, index} = load();
  const at = filterRows(data.rows, {kind: 'attraction'});
  const m = buildChartModel(at, index, data.groups, {metric: 'attraction'});
  assert.equal(m.areas.length, 20);
  assert.equal(m.totalAreas, 808);
  for (let i = 1; i < m.areas.length; i++) assert.ok(m.areas[i - 1].value >= m.areas[i].value);
  assert.equal(m.areas[0].name, 'เมืองเชียงใหม่');
  const mx = areaMatrix(m);
  assert.equal(mx.cells.length, 12 * 3, 'three attraction groups');
  for (const a of mx.areas) assert.equal(mx.cells.filter(c => c.areaId === a.id).reduce((s, c) => s + c.value, 0), a.value, 'cells add up to the district');
  const types = detailRanking(at, {metric: 'attraction'});
  assert.equal(types.kind, 'type');
  assert.equal(types.total, 53);
  assert.deepEqual([types.items[0].th, types.items[0].count], ['ศาสนสถาน (วัด/โบสถ์/มัสยิด ฯลฯ)', 1742]);
  const years = detailRanking(filterRows(data.rows, {kind: 'activity'}), {metric: 'activity'});
  assert.equal(years.kind, 'year');
  assert.deepEqual(years.items.map(y => [y.th, y.count]), [['2565', 41], ['2566', 1596], ['2567', 1879], ['2568', 1904], ['2569', 958], ['2570', 1]]);
  const co = filterRows(data.rows, {kind: 'community'});
  const ct = detailRanking(co, {metric: 'community', ctypes: data.ctypes});
  assert.deepEqual(ct.items.slice(0, 2).map(t => [t.id, t.count]), [['rural', 1398], ['ethnic', 765]]);
  const cmx = areaMatrix(buildChartModel(co, index, data.groups, {metric: 'community'}), {ctypes: data.ctypes});
  assert.equal(cmx.groups.length, 6, 'communities read by community type');
});

test('breadcrumb follows production: ประเทศไทย › จังหวัด › เขต/อำเภอ with /D/ deep links and the tourism dataset', () => {
  const {index} = load();
  const area = index.byId.get('1001');
  const crumbs = buildBreadcrumb({province: 'BKK', area});
  assert.equal(breadcrumbText(crumbs), 'ประเทศไทย › กรุงเทพมหานคร › เขตพระนคร');
  assert.equal(crumbs.at(-1).current, true);
  assert.equal(crumbs[2].href, 'https://landometer.com/v3/citymeter/BKK/D/1001?d=tourism');
  assert.equal(productionHref(crumbs), 'https://landometer.com/v3/citymeter/BKK/D/1001?d=tourism');
  assert.ok(renderBreadcrumb(crumbs).includes('aria-current="location"'));
  assert.equal(productionLink(), 'https://landometer.com/v3/citymeter?d=tourism');
  assert.equal(productionLink({province: 'CMI'}), 'https://landometer.com/v3/citymeter/CMI?d=tourism');
  assert.equal(stationLink({id: 'RAILCAT:BTS_SUKHUMVIT:E4'}), 'https://montri-th.github.io/transit/?station=RAILCAT%3ABTS_SUKHUMVIT%3AE4');
  assert.equal(hotelAreaLink({province: 'BKK', area: '1001'}), 'https://montri-th.github.io/hotel/?at=BKK%2FD%2F1001');
});

test('groups bind to LDS series by stable id with the series shape cue; no star (it would read as a rating)', () => {
  const {data} = load();
  assert.deepEqual(CUES, ['circle', 'square', 'triangle', 'diamond', 'cross', 'star', 'hexagon', 'ring', 'dash', 'plus']);
  assert.ok(!Object.values(GROUP_SERIES).includes(6));
  for (const kind of KINDS) {
    const series = data.groups.filter(g => g.kind === kind).map(g => g.series);
    assert.equal(new Set(series).size, series.length, `${kind}: one series per group inside an account`);
  }
  for (const g of data.groups) assert.equal(g.series, seriesOf(g.id));
  for (const name of CUES) assert.ok(CUE_PATHS[name].startsWith('M'));
  assert.match(cueMarkup(2), /class="cue-shape category-2".*data-cue="square".*aria-hidden="true"/);
});

test('lists: activities newest first, others by group then name — deterministic', () => {
  const {data} = load();
  for (const kind of KINDS) {
    const rows = data.rows.filter(r => r.kind === kind && r.area === '5001').sort(listOrder);
    assert.deepEqual([...rows].reverse().sort(listOrder).map(r => r.id), rows.map(r => r.id), `${kind}: deterministic`);
    if (kind === 'activity') for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].start >= rows[i].start);
  }
});

test('Google actions: public names and points only, https, the question of the view; Street View only where the point is a place', () => {
  const {data} = load();
  const wat = data.rows.find(r => r.id === WAT);
  const acts = contextActions({kind: 'place', row: wat, area: {place: 'เขตธนบุรี', province: 'กรุงเทพมหานคร'}, point: {lat: wat.latitude, lon: wat.longitude, role: 'point'}});
  assert.deepEqual(acts.map(a => a.id), ['ai', 'maps', 'streetview']);
  assert.ok(acts.every(a => a.href.startsWith('https://www.google.com/')));
  const kudi = data.rows.find(r => r.id === KUDI_KHAO);
  const ref = contextActions({kind: 'place', row: kudi, area: {place: 'เขตธนบุรี', province: 'กรุงเทพมหานคร'}, point: {lat: kudi.latitude, lon: kudi.longitude, role: 'reference'}});
  assert.ok(!ref.some(a => a.id === 'streetview'), 'no Street View at a community’s reference point');
  for (const list of [acts, ref, contextActions({kind: 'area', area: {place: 'เขตพระนคร', province: 'กรุงเทพมหานคร'}}), contextActions({kind: 'overview', province: 'เชียงใหม่'})]) {
    const ai = list.find(a => a.id === 'ai');
    assert.ok(ai, 'every view asks Google AI');
    assert.match(ai.href, /^https:\/\/www\.google\.com\/search\?q=[^&]+$/, 'a plain search, the question only');
  }
  assert.ok(![...acts, ...ref].some(a => a.href.includes(wat.id) || a.href.includes(kudi.id)), 'no internal id leaves the page');
});

test('filter chips escape user text, name the filters and offer one clear-all', () => {
  const html = renderFilterChips({search: '<b>วัด</b>', group: 'nature', type: 't11', year: '2026', province: 'CMI'},
    {group: {nature: 'ธรรมชาติ'}, type: {t11: 'น้ำตก'}, province: {CMI: 'เชียงใหม่'}});
  assert.ok(!html.includes('<b>'));
  for (const w of ['ธรรมชาติ', 'น้ำตก', 'พ.ศ. 2569', 'เชียงใหม่']) assert.ok(text(html).includes(w), w);
  assert.equal((html.match(/data-id="all"/g) || []).length, 1);
});

test('shares print whole percentages; a non-zero part never prints as 0%; the rail date travels in the provenance', () => {
  assert.equal(pct(154, 626), '25%');
  assert.equal(pct(1, 352), '<1%');
  assert.equal(pct(0, 10), '0%');
  assert.equal(pct(3, 0), '—');
  assert.deepEqual([meters(84), meters(1291), meters(2000)], ['80 ม.', '1.3 กม.', '2 กม.']);
  assert.ok(text(provenance({meta: {readOn: '2026-11-27', context: {rail: {asOf: '2026-10-31'}}}, unit: unitWords('attraction')}, 'x', {rail: true})).includes('CityMETER Transit 31 ต.ค. 2569'));
});
