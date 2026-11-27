import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.js';
import {summarizeAreaInsight, filterAreaRows, RAIL_M} from '../js/area-insight.js';
import {levelWords, areaLabel} from '../js/areas.js';
import {filterRows} from '../js/model.js';
import {buildAreaModel} from '../js/map-layers.js';
import {buildProvinceModel} from '../js/provinces.js';
import {COUNT_SCALE} from '../js/scales.js';

const of = (data, kind, f = {}) => filterRows(data.rows, {kind, ...f});

test('first Aha (snapshot fixture, attractions): the three เขต with the most attractions in the province holding the most', () => {
  const {data, index} = load();
  const rows = of(data, 'attraction');
  const a = summarizeAreaInsight(rows, index, {metric: 'attraction'});
  assert.equal(a.metric, 'attraction');
  assert.equal(a.home, 'BKK');
  assert.deepEqual(a.areas.map(x => [x.id, x.name, x.value]), [['1001', 'พระนคร', 90], ['1007', 'ปทุมวัน', 34], ['1002', 'ดุสิต', 30]]);
  assert.deepEqual([a.value, a.homePlacedValue, a.homeValue, Math.round(a.share)], [154, 626, 626, 25], 'the share is of the province’s whole count');
  // Rail (CityMETER · Transit): within 500 m of an operating station, straight line; both bases stated.
  assert.equal(RAIL_M, 500);
  assert.deepEqual([a.rail.focus.within, a.rail.focus.base, a.rail.focus.noPoint], [46, 154, 0]);
  assert.deepEqual([a.rail.rest.within, a.rail.rest.base, a.rail.rest.noPoint], [131, 472, 0]);
  // The district with the most attractions outside Bangkok holds more than any Bangkok district.
  assert.deepEqual([a.outside.id, a.outside.name, a.outside.province, a.outside.value], ['5001', 'เมืองเชียงใหม่', 'CMI', 111]);
  assert.ok(a.outside.value > a.areas[0].value);
  assert.equal(filterAreaRows(rows, new Set(a.areaIds)).length, a.count);
});

test('each account has its own Aha: activities and communities never borrow the attraction count', () => {
  const {data, index} = load();
  const act = summarizeAreaInsight(of(data, 'activity'), index, {metric: 'activity'});
  assert.equal(act.home, 'CMI');
  assert.deepEqual(act.areas.map(x => [x.name, x.value]), [['เมืองเชียงใหม่', 654], ['แม่ริม', 41], ['สันกำแพง', 21]]);
  assert.deepEqual([act.value, act.homeValue, Math.round(act.share)], [716, 812, 88]);
  assert.deepEqual([act.outside.name, act.outside.value], ['เมืองนครราชสีมา', 199]);
  assert.deepEqual([act.rail.focus.within, act.rail.rest.within], [0, 0], 'no operating station in Chiang Mai: the panel hides the rail line');
  const com = summarizeAreaInsight(of(data, 'community'), index, {metric: 'community'});
  assert.equal(com.home, 'CMI');
  assert.deepEqual(com.areas.map(x => [x.name, x.value]), [['เมืองเชียงใหม่', 27], ['อมก๋อย', 21], ['เชียงดาว', 19]]);
  assert.deepEqual([com.value, com.homeValue, Math.round(com.share)], [67, 259, 26]);
  assert.deepEqual([com.outside.id, com.outside.name, com.outside.province, com.outside.value], ['9506', 'รามัน', 'YLA', 55]);
  assert.ok(com.outside.value > com.areas[0].value, 'รามัน holds more communities than any district of Chiang Mai');
});

test('the focus never cuts through a tie; a province where every district holds the same value is “spread”', () => {
  const {index} = load();
  const rows = (area, n) => Array.from({length: n}, (_, i) => ({id: `t${area}-${i}`, kind: 'attraction', area, province: index.byId.get(area).province, latitude: null, longitude: null}));
  // Bangkok: 1033 (4), then 1037 and 1039 tied (2) above 1001 (1): the cut after three is above the tie.
  const tie = [...rows('1033', 4), ...rows('1037', 2), ...rows('1039', 2), ...rows('1001', 1)];
  assert.deepEqual(summarizeAreaInsight(tie, index, {metric: 'attraction'}).areas.map(a => a.id), ['1033', '1037', '1039']);
  const tie4 = [...tie, ...rows('1002', 2)];
  assert.deepEqual(summarizeAreaInsight(tie4, index, {metric: 'attraction'}).areas.map(a => a.id), ['1033'], 'three districts tied at 2: only 1033 is above them');
  const spread = [...rows('1033', 1), ...rows('1037', 1), ...rows('1039', 1), ...rows('1001', 1)];
  const s = summarizeAreaInsight(spread, index, {metric: 'attraction'});
  assert.deepEqual(s.areas, []);
  assert.deepEqual(s.spread, {areas: 4, value: 1});
});

test('the Aha follows the filters: a province, a group, nothing', () => {
  const {data, index} = load();
  const cmi = summarizeAreaInsight(of(data, 'attraction', {province: 'CMI'}), index, {metric: 'attraction'});
  assert.equal(cmi.home, 'CMI');
  assert.deepEqual(cmi.areas.map(a => a.name), ['เมืองเชียงใหม่', 'แม่ริม', 'แม่แตง']);
  assert.equal(cmi.outside, null, 'a one-province selection has no outside finding');
  const nature = summarizeAreaInsight(of(data, 'attraction', {group: 'nature'}), index, {metric: 'attraction'});
  assert.deepEqual(nature.areas.map(a => [a.name, a.value]), [['แม่แตง', 24], ['แม่ริม', 22]]);
  const none = summarizeAreaInsight([], index, {metric: 'attraction'});
  assert.deepEqual([none.areas.length, none.share, none.home], [0, 0, '']);
});

test('district model: EVID-05 — an empty district is a measured zero; the ramp is the 41-sample count scale, closed by the maximum', () => {
  const {data, index} = load();
  const expected = {attraction: [120, 1, 111, '5001'], activity: [405, 1, 654, '5001'], community: [421, 1, 55, '9506']};
  for (const [kind, [zero, min, max, top]] of Object.entries(expected)) {
    const m = buildAreaModel(of(data, kind), index, {metric: kind});
    assert.equal(m.areas.length, 928, kind);
    assert.equal(m.zeroCount, zero, `${kind}: districts without a record are measured zeros`);
    assert.equal(m.ramp.scaleId, COUNT_SCALE.scaleId);
    assert.deepEqual([m.ramp.min, m.ramp.max, m.ramp.steps], [min, max, 41], kind);
    assert.equal(m.byId.get(top).fill, COUNT_SCALE.lut[40], `${kind}: the maximum closes the ramp on sample 40`);
    assert.ok(m.areas.filter(a => a.state === 'measured_zero').every(a => a.count === 0));
    assert.ok(!m.areas.some(a => a.state === 'no_data'), 'every district is inside the coverage of a national dataset');
  }
});

test('province frames count the account per province', () => {
  const {data, provincesGeo} = load();
  for (const [kind, top, zero] of [['attraction', 'BKK', 0], ['activity', 'CMI', 0], ['community', 'CMI', 1]]) {
    const rows = of(data, kind);
    const m = buildProvinceModel(rows, provincesGeo, {metric: kind});
    assert.equal(m.provinces.length, 77);
    const by = new Map();
    for (const r of rows) by.set(r.province, (by.get(r.province) || 0) + 1);
    for (const p of m.provinces) assert.equal(p.value, by.get(p.code) || 0, `${kind} ${p.code}`);
    assert.equal(m.provinces.find(p => p.code === top).fill, COUNT_SCALE.lut[40], `${kind}: ${top} closes the province ramp`);
    assert.equal(m.zeroCount, zero, kind);
  }
  const none = buildProvinceModel([], provincesGeo, {metric: 'attraction'});
  assert.ok(none.provinces.every(p => p.state === 'measured_zero'));
});

test('level words follow the province: เขต in Bangkok, อำเภอ elsewhere', () => {
  const {index} = load();
  assert.deepEqual(levelWords('BKK'), {area: 'เขต'});
  assert.deepEqual(levelWords('PKT'), {area: 'อำเภอ'});
  assert.equal(areaLabel(index.byId.get('1039')), 'เขตวัฒนา');
  assert.equal(areaLabel(index.byId.get('8301')), 'อำเภอเมืองภูเก็ต');
});
