/**
 * 0.2.0 Tourist Destination: data/context/ (scripts/build-context.py) and js/context.js. A published context names its
 * crossing cache (the river rule); every located record is in exactly one province file; counts never fall as the
 * radius grows; the guests model adds up to the ministry's figure; the views keep their contracts.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT, readJSON, load} from './helpers.js';
import {levelOf, quadrantOf, monthsTouched, calendarOf, aroundSection, readinessSection, areaRecord, quadrantSection,
  calendarSection, MEASURES, RADII, CAL_YEARS, pctFill} from '../js/context.js';
import {COUNT_SCALE} from '../js/scales.js';

const areas = readJSON('data/context/areas.json');
const files = readdirSync(join(ROOT, 'data/context/around')).filter(f => f.endsWith('.json')).sort();
const around = Object.fromEntries(files.map(f => [f.replace('.json', ''), readJSON(`data/context/around/${f}`)]));

test('the published context follows the river rule (no draft): it names its crossing cache and kinds', () => {
  for (const doc of [areas, ...Object.values(around)]) {
    assert.ok(doc.crossing, `${doc.province || 'areas'}: crossing (a --draft build is never published)`);
    assert.equal(doc.crossing.kinds, 'no-ferry');
    assert.match(doc.crossing.cacheSha256, /^[0-9a-f]{64}$/);
    assert.equal(doc.crossing.osm.sha256, '62b496bf2383ddd266cfcd3456cd03064db1887399f2a4c869bbf953bfd12d24');
    assert.match(doc.rule.th, /ไม่นับเรือข้ามฟาก/);
  }
});

test('areas: 928 districts and 77 provinces, a level for every measure, modelled guests add up to the ministry', () => {
  const {raw} = load();
  assert.equal(areas.schema, 'citymeter-touristdestination-areas/1');
  assert.equal(areas.inputs.tourism.sha256.length, 64);
  assert.equal(areas.inputs.hotel.commit, '0e62d2e659325f9a5b4f96c9d3f1225284deba79');
  const d = areas.districts, p = areas.provinces;
  assert.equal(d.cols.id.length, 928);
  assert.equal(p.cols.id.length, 77);
  for (const [t, n] of [[d, 928], [p, 77]]) {
    for (const m of ['dest', 'act', 'com', 'rooms', 'hotels', 'guests', 'rail']) {
      assert.equal(t.cols[m].length, n, m);
      assert.equal(t.levels[m].length, n, m);
      assert.ok(t.levels[m].every(x => x >= 0 && x <= 100), m);
    }
  }
  // destinations, activities and communities are the rows' own counts
  const kinds = raw.kinds.map(k => k.id);
  const sum = (t, m) => t.cols[m].reduce((a, b) => a + b, 0);
  assert.equal(sum(p, 'dest'), raw.cols.kind.filter(k => kinds[k] === 'attraction').length);
  assert.equal(sum(p, 'act'), raw.cols.kind.filter(k => kinds[k] === 'activity').length);
  assert.equal(sum(p, 'com'), raw.cols.kind.filter(k => kinds[k] === 'community').length);
  // the model of guests adds up to the ministry's figure in every province; the kingdom checks
  p.cols.id.forEach((code, i) => assert.ok(Math.abs(p.cols.guests[i] - p.cols.guestsMots[i]) <= 1, code));
  assert.equal(sum(p, 'guestsMots'), areas.inputs.mots.kingdom.guests);
  assert.equal(sum(p, 'visitors'), areas.inputs.mots.kingdom.visitors);
  assert.equal(sum(p, 'rooms'), areas.inputs.hotel.rooms);
  // quadrant counts add up to the attractions
  const q = areas.quadrant;
  assert.equal(q.quad.hh + q.quad.hl + q.quad.lh + q.quad.ll, q.n);
  assert.equal(q.grid.flat().reduce((a, b) => a + b, 0), q.n);
});

test('around: every located record once, counts never fall as the radius grows, levels 0–100, months of 12', () => {
  const {raw} = load();
  const seen = new Set();
  for (const [code, doc] of Object.entries(around)) {
    assert.equal(doc.schema, 'citymeter-touristdestination-around/1');
    assert.deepEqual(doc.radii, RADII);
    assert.deepEqual(doc.measures, MEASURES);
    assert.deepEqual(doc.calendar.years, CAL_YEARS);
    doc.rows.forEach((row, i) => {
      assert.ok(!seen.has(row), `row ${row} twice`);
      seen.add(row);
      assert.equal(raw.provinces[raw.cols.province[row]], code, `row ${row} in ${code}`);
      const v = doc.v[i], p = doc.p[i];
      assert.equal(v.length, 3);
      for (let m = 0; m < MEASURES.length; m++) {
        assert.ok(v[0][m] >= 0 && v[0][m] <= v[1][m] && v[1][m] <= v[2][m], `row ${row} ${MEASURES[m]} ${v.map(x => x[m])}`);
        for (const r of p) assert.ok(r[m] >= 0 && r[m] <= 100);
      }
      assert.equal(doc.cal[i].length, 12);
      assert.ok(doc.cal[i].every(x => x >= 0));
      for (const [across, dropped] of doc.x[i]) assert.ok(across >= 0 && dropped >= 0);
    });
  }
  assert.equal(seen.size, raw.cols.key.length, 'every record has a point and an entry');
});

test('levels, quadrants and the colour of a level: five bars, a zero has none, the LDS count samples', () => {
  assert.equal(levelOf(0, 5), 1);
  assert.equal(levelOf(19.9, 5), 1);
  assert.equal(levelOf(20, 5), 2);
  assert.equal(levelOf(99, 5), 5);
  assert.equal(levelOf(100, 5), 5);
  assert.equal(levelOf(80, 0), 0, 'a zero takes no level');
  assert.equal(quadrantOf(50, 49), 'hl');
  assert.equal(quadrantOf(49, 50), 'lh');
  assert.equal(pctFill(0), COUNT_SCALE.lut[0]);
  assert.equal(pctFill(100), COUNT_SCALE.lut[40]);
  assert.equal(COUNT_SCALE.lut.length, 41);
});

test('the activity calendar: every month a record touches, the full years only', () => {
  assert.deepEqual(monthsTouched('2024-12-28', '2025-01-02'), [[1, 11], [2, 0]]);
  assert.deepEqual(monthsTouched('2025-03-10', '2025-03-01'), [[2, 2]], 'an end before the start: the start alone');
  assert.deepEqual(monthsTouched('2026-02-01', '2026-02-03'), [], '2569 is outside the calendar');
  assert.deepEqual(monthsTouched('', ''), []);
  const cal = calendarOf([{kind: 'activity', start: '2023-11-14', end: '2023-11-16'}, {kind: 'activity', start: '2026-01-01', end: ''},
    {kind: 'attraction', start: '', end: ''}]);
  assert.equal(cal.records, 1);
  assert.equal(cal.outside, 1);
  assert.equal(cal.months[10], 1);
  assert.equal(cal.grid[0][10], 1);
});

test('views: readiness, quadrant, calendar and «รอบแหล่งนี้» keep their words, units and unknowns', () => {
  const rec = areaRecord(areas.districts, '5001');
  const html = readinessSection(rec, {level: 'district', peers: 928});
  assert.match(html, /ความพร้อมรับนักท่องเที่ยว/);
  assert.match(html, /ระดับเทียบ 928 เขต\/อำเภอ/);
  assert.match(html, /ผู้เข้าพักต่อปี \(ประมาณ\)/, 'the model says so');
  const points = areas.districts.cols.id.map((c, i) => ({code: c, px: areas.districts.levels.dest[i], py: areas.districts.levels.rooms[i]}));
  const q = quadrantSection(points, '5001', {name: 'อำเภอเมืองเชียงใหม่', word: 'เขต/อำเภอ', hint: ''});
  assert.match(q, /อำเภอเมืองเชียงใหม่ อยู่กลุ่ม “แหล่ง(มาก|น้อย) ห้องพัก(มาก|น้อย)” \([\d,]+ จาก 928 เขต\/อำเภอ\)/);
  assert.equal((q.match(/class="ctx-dot"/g) || []).length, 927);
  const cal = calendarSection(calendarOf(load().data.rows), {hint: ''});
  assert.match(cal, /<table class="ctx-cal">/);
  assert.equal((cal.match(/<th scope="row">/g) || []).length, CAL_YEARS.length);
  // «รอบแหล่งนี้»: lodging without a room figure is unknown, never 0; the river note when the rule moved places
  const row = {id: 'x', kind: 'attraction', index: 0};
  const entry = {v: [[1, 2, 3, 0, 2, 0, 0], [1, 2, 3, 0, 2, 0, 0], [1, 2, 3, 0, 2, 0, 0]], p: [[50, 50, 50, 10, 60, 10, 10], [50, 50, 50, 10, 60, 10, 10], [50, 50, 50, 10, 60, 10, 10]],
    x: [[0, 0], [3, 2], [3, 2]], cal: Array(12).fill(0), rv: [['แม่น้ำเจ้าพระยา', 'Chao Phraya River']], d1: new Set()};
  const a = aroundSection(row, entry, {radius: 3000, peers: 8454, quadrant: areas.quadrant});
  assert.match(a, /รอบแหล่งนี้/);
  assert.match(a, /แหล่งท่องเที่ยวอื่น/);
  assert.match(a, /ไม่ทราบ/, 'rooms unknown');
  assert.match(a, /แม่น้ำเจ้าพระยา: นับอีกฝั่ง 3 จุดผ่านสะพานหรืออุโมงค์ ไม่นับ 2 จุดที่ต้องอ้อมเกิน 3 กม\./);
  assert.match(a, /data-action="around-radius" data-value="3000" aria-pressed="true"/);
  assert.match(a, /ไม่นับเรือข้ามฟาก/);
});
