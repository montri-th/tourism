import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readJSON, frameFiles, sha256} from './helpers.js';
import {hasPoint, filterRows, summarize, rowValue, unitWords, METRICS, KIND_IDS, yearsOf, typesOf} from '../js/model.js';
import {distanceM} from '../js/profile-model.js';

const THAILAND = {minLon: 97.3, maxLon: 105.7, minLat: 5.6, maxLat: 20.5};

test('tourism.json decodes every row of 01_ATTRACTIONS, 02_ACTIVITIES and 03_COMMUNITIES, less the source’s own test records; ids unique', () => {
  const {raw, data} = load();
  assert.equal(data.dropped, 0);
  assert.equal(data.rows.length, raw.meta.rows);
  assert.equal(new Set(data.rows.map(r => r.id)).size, data.rows.length);
  assert.deepEqual(raw.meta.kinds.map(k => k.tab), ['01_ATTRACTIONS', '02_ACTIVITIES', '03_COMMUNITIES']);
  for (const k of raw.meta.kinds) {
    const rows = data.rows.filter(r => r.kind === k.id);
    assert.equal(rows.length, k.rows, k.id);
    assert.equal(k.rows + k.excluded.length, k.sourceRows, `${k.id}: every source row is a row or a listed exclusion`);
  }
  assert.deepEqual(raw.meta.kinds.map(k => [k.id, k.sourceRows, k.rows]), [['attraction', 8458, 8454], ['activity', 6380, 6379], ['community', 2016, 2016]]);
  assert.match(raw.meta.exportSha256, /^[a-f0-9]{64}$/);
  for (const tab of ['01_ATTRACTIONS', '02_ACTIVITIES', '03_COMMUNITIES']) assert.match(raw.meta.tabSha256[tab], /^[a-f0-9]{64}$/, tab);
  assert.equal(raw.meta.registryId, 'research.TH.tourism_supply');
  assert.match(raw.meta.readOn, /^\d{4}-\d{2}-\d{2}$/);
});

test('exclusions: only records whose own name says they are a system test, each listed with its id and reason', () => {
  const {raw, data} = load();
  assert.equal(raw.meta.excluded.length, 5);
  const ids = new Set(data.rows.map(r => r.id));
  for (const x of raw.meta.excluded) {
    assert.match(x.name, /^\s*ทดสอบ.*(API|TEST)/i, x.id);
    assert.ok(!ids.has(x.id), `${x.id} is not a row`);
    assert.match(x.reason, /test record/);
  }
  assert.deepEqual(raw.meta.excluded.map(x => x.kind).sort(), ['activity', 'attraction', 'attraction', 'attraction', 'attraction']);
});

test('12_PROVINCES reconciles: every province × account pair of the summary tab equals the rows (test records counted as the source counts them)', () => {
  const {raw} = load();
  assert.equal(raw.meta.reconciliation.tab, '12_PROVINCES');
  assert.equal(raw.meta.reconciliation.provinceKindPairs, 231);
  assert.deepEqual(raw.meta.reconciliation.differ, []);
});

test('measure contract: three accounts, one record each, never added together', () => {
  const {data} = load();
  assert.deepEqual(KIND_IDS, ['attraction', 'activity', 'community']);
  assert.deepEqual(KIND_IDS.map(k => unitWords(k).one), ['แห่ง', 'รายการ', 'ชุมชน']);
  assert.equal(unitWords('').one, 'แห่ง', 'the default account is attractions');
  for (const k of KIND_IDS) {
    const rows = filterRows(data.rows, {kind: k});
    assert.ok(rows.length > 0 && rows.every(r => r.kind === k), `${k}: a filter by account returns only that account`);
    assert.equal(summarize(rows).count, rows.length, `${k}: the total is a count of records`);
    assert.equal(METRICS[k].id, k);
  }
  assert.equal(rowValue({kind: 'activity'}), 1);
  const all = KIND_IDS.reduce((s, k) => s + filterRows(data.rows, {kind: k}).length, 0);
  assert.equal(all, data.rows.length, 'the accounts partition the rows (a page never shows their sum)');
});

test('membership: a district is a production district of the row’s own province; the methods partition the rows as the report counts them', () => {
  const {raw, data, index} = load();
  const by = {};
  for (const r of data.rows) {
    const key = `${r.kind}.${r.admin}`;
    by[key] = (by[key] || 0) + 1;
    assert.ok(raw.vocab.admin.includes(r.admin), r.id);
    if (r.area) {
      const a = index.byId.get(r.area);
      assert.ok(a, r.id);
      assert.equal(a.province, r.province, `${r.id}: district in its own province`);
      assert.ok(['point', 'near'].includes(r.admin), r.id);
    } else assert.ok(['province', 'conflict'].includes(r.admin), r.id);
  }
  for (const [k, n] of Object.entries(raw.meta.counts)) if (/^(attraction|activity|community)\.(point|near|province|conflict)$/.test(k)) assert.equal(by[k] || 0, n, k);
  assert.equal(raw.meta.conflicts.length, Object.entries(by).filter(([k]) => k.endsWith('.conflict')).reduce((s, [, n]) => s + n, 0));
  assert.equal(raw.meta.near.length, Object.entries(by).filter(([k]) => k.endsWith('.near')).reduce((s, [, n]) => s + n, 0));
  assert.ok(raw.meta.near.every(x => x.m <= 1500), 'a near row is within 1.5 km of its district outline');
  for (const c of raw.meta.conflicts) {
    const r = data.rows.find(x => x.id === c.id);
    assert.equal(r.province, c.province, `${c.id}: the source province is kept`);
    assert.equal(r.area, '', `${c.id}: no district from another province`);
    assert.notEqual(c.pointIn, c.province);
  }
});

test('points are the source’s points, inside Thailand, six decimals; every row has one', () => {
  const {data} = load();
  for (const r of data.rows) {
    assert.ok(hasPoint(r), r.id);
    assert.ok(r.longitude >= THAILAND.minLon && r.longitude <= THAILAND.maxLon && r.latitude >= THAILAND.minLat && r.latitude <= THAILAND.maxLat, r.id);
    assert.equal(Math.round(r.longitude * 1e6) / 1e6, r.longitude);
    assert.equal(Math.round(r.latitude * 1e6) / 1e6, r.latitude);
  }
});

test('groups and types: each account has its own groups (11 in all); types for attractions, community types for communities', () => {
  const {raw, data} = load();
  assert.equal(data.groups.length, 11);
  const kindOf = new Map(data.groups.map(g => [g.id, g.kind]));
  assert.ok(data.rows.every(r => kindOf.get(r.groupId) === r.kind), 'a row’s group belongs to its account');
  assert.ok(data.rows.filter(r => r.kind === 'attraction').every(r => r.typeId && data.types.some(t => t.id === r.typeId)), 'every attraction has a source type');
  assert.ok(data.rows.filter(r => r.kind !== 'attraction').every(r => !r.typeId));
  assert.equal(data.types.length, 53);
  assert.ok(data.types.every(t => t.th && t.en), 'every type has its source label and an English label');
  const communities = data.rows.filter(r => r.kind === 'community');
  assert.equal(communities.filter(r => r.ctypes.length === 0).length, raw.meta.counts['community.typeMissing'], 'a community without a source type stays without one');
  assert.equal(raw.meta.counts['community.typeMissing'], 3);
  assert.ok(data.rows.filter(r => r.kind !== 'community').every(r => r.ctypes.length === 0));
  const ct = typesOf(communities, {ctypes: data.ctypes});
  assert.equal(ct.length, 6);
  assert.ok(ct.reduce((s, t) => s + t.count, 0) >= communities.length, 'a community can carry several types');
});

test('activities: dates as the source gives them; the year counts match the report; an end before the start is kept and counted', () => {
  const {raw, data} = load();
  const acts = data.rows.filter(r => r.kind === 'activity');
  assert.ok(acts.every(r => /^\d{4}-\d{2}-\d{2}$/.test(r.start) && r.year === Number(r.start.slice(0, 4))));
  const years = Object.fromEntries(yearsOf(acts).map(y => [String(y.year), y.count]));
  assert.deepEqual(years, Object.fromEntries(Object.entries(raw.meta.activityYears).map(([y, n]) => [y, n])));
  assert.equal(acts.filter(r => r.end && r.end < r.start).length, raw.meta.checks.activityEndBeforeStart);
  assert.ok(data.rows.filter(r => r.kind !== 'activity').every(r => !r.start && r.year === null));
});

test('shared points and same-name records: the counts the page reads agree with the build report', () => {
  const {raw, data} = load();
  for (const k of KIND_IDS) {
    const rows = data.rows.filter(r => r.kind === k);
    assert.equal(rows.filter(r => r.stack > 1).length, raw.meta.checks.rowsOnSharedPoints[k], `${k}: rows on shared points`);
    const twinRows = rows.filter(r => r.twins > 1);
    assert.equal(twinRows.length, raw.meta.checks.sameNameSamePoint.groups[k] + raw.meta.checks.sameNameSamePoint.extraRows[k], `${k}: rows in same-name groups`);
  }
});

test('rail context from CityMETER Transit: straight-line distances agree with the published points; operating stations only for “near rail”', () => {
  const {raw, data} = load();
  assert.match(raw.meta.context.rail.commit, /^[0-9a-f]{40}$/);
  assert.match(raw.meta.context.rail.sha256, /^[0-9a-f]{64}$/);
  let checked = 0;
  for (const r of data.rows) {
    if (r.rail) {
      assert.ok(r.rail.station.status === 'operating' && r.rail.m <= 2000, r.id);
      if (checked++ < 500) assert.ok(Math.abs(distanceM(r.latitude, r.longitude, r.rail.station.lat, r.rail.station.lon) - r.rail.m) <= 1.5, r.id);
    }
    if (r.railNext) assert.equal(r.railNext.station.status, 'construction');
  }
  assert.ok(checked > 300);
});

test('publication hygiene: no address, phone, contact, note or private link; names and the source’s place text only', () => {
  const {raw} = load();
  const text = JSON.stringify(raw);
  assert.ok(!/(docs|drive)\.google\.com/.test(text), 'no Google document link');
  assert.ok(!/google\.[a-z.]+\/maps|goo\.gl|https?:\/\//.test(JSON.stringify(raw.texts)), 'no link inside the source’s place text');
  assert.equal(raw.meta.counts['place.linkRemoved'], 15, 'the place texts that carried a map link, counted');
  assert.ok(!/\b0\d{1,2}[- ]?\d{3}[- ]?\d{4}\b/.test(text), 'no telephone-like numbers');
  assert.ok(!/@[a-z0-9-]+\.[a-z]{2,}/i.test(text), 'no e-mail addresses');
  for (const k of ['phone', 'telephone', 'email', 'address', 'notes', 'contact', 'url']) assert.ok(!Object.keys(raw.cols).includes(k), k);
  assert.ok(raw.meta.excludedFields.length >= 3);
  assert.equal(raw.meta.limits.length, 5, 'the limits travel with the data');
});

test('boundaries: 928 districts and 77 provinces from production; per-province frames match the index; receipts bound by hash', () => {
  const {index, indexJSON, provincesGeo} = load();
  assert.equal(index.areas.length, 928);
  assert.equal(index.provinces.length, 77);
  assert.equal(provincesGeo.features.length, 77);
  assert.ok(index.areas.every(a => a.km2 > 0 && Array.isArray(a.label) && Array.isArray(a.bbox)), 'production area, label and bbox for every district');
  const files = frameFiles();
  assert.equal(files.length, 77);
  let areas = 0;
  for (const f of files) {
    const code = f.replace('.json', ''), frame = readJSON(`data/frames/${f}`), p = index.provinceById.get(code);
    assert.ok(p, code);
    assert.equal(frame.areas.features.length, p.areaTotal, `${code} districts`);
    for (const ft of frame.areas.features) assert.equal(index.byId.get(String(ft.id ?? ft.properties.id))?.province, code);
    areas += frame.areas.features.length;
  }
  assert.equal(areas, 928);
  const receipts = readJSON('data/boundary-receipts.json');
  assert.equal(Object.keys(receipts.base).length, 78, 'the country list + 77 province base-info responses');
  assert.equal(indexJSON.metadata.receipts, 78);
  for (const r of Object.values(receipts.base)) {
    assert.match(r.sha256, /^[a-f0-9]{64}$/);
    assert.match(r.url, /^https:\/\/landometer\.com\/api\/v2\/citymeter-v3\/base\/info\//);
    assert.equal(r.status, 200);
  }
  const py = v => (Array.isArray(v) ? `[${v.map(py).join(', ')}]` : v && typeof v === 'object'
    ? `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}: ${py(v[k])}`).join(', ')}}` : JSON.stringify(v));
  assert.equal(sha256(Buffer.from(py(receipts.base))), receipts.baseSha256);
  assert.equal(indexJSON.metadata.receiptsSha256, receipts.baseSha256);
});

test('search: every word, in any order, Thai or English, on the name, the place and the area', () => {
  const {data} = load();
  const wat = filterRows(data.rows, {search: 'วัดพระแก้ว'});
  assert.ok(wat.length > 0 && wat.every(r => r.haystack.includes('วัดพระแก้ว')));
  const cm = filterRows(data.rows, {kind: 'activity', search: 'chiang mai music'});
  assert.ok(cm.every(r => /chiang mai/.test(r.haystack) && /music/.test(r.haystack)));
  assert.equal(filterRows(data.rows, {search: '   '}).length, data.rows.length, 'a blank search filters nothing');
});
