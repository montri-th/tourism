/**
 * Chart models — every chart describes scopeRows (filters before any area selection) over the same membership as
 * the map (the row's own matched district) and the same measure (the records of one account). Ranking and top-N
 * trimming happen only after every district has been summarised.
 */
import {rankAreas} from './profile-model.js';
import {rowValue, groupsOf, typesOf, yearsOf} from './model.js';

export function buildChartModel(rows, index, groups, {limit = 20, metric = 'attraction'} = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const ranking = rankAreas(list, index, {metric}).filter(a => a.value > 0);
  const unplaced = list.filter(r => !r.area);
  return {metric, areas: ranking.slice(0, limit), totalAreas: ranking.length, values: ranking.map(a => a.value), groups: groupsOf(groups, metric), totalRows: list.length,
    placedRows: list.length - unplaced.length, unplacedValue: unplaced.reduce((s, r) => s + rowValue(r, metric), 0)};
}

/**
 * District × column matrix of the measure (equal cells; zero is a measured 0 in this selection). Columns are the
 * groups of the account; communities (one group) read their source types instead — a community can carry several, so
 * a community's cells may add up to more than its district's total (the caption says so).
 */
export function areaMatrix(model, {areaLimit = 12, ctypes = []} = {}) {
  const areas = model.areas.slice(0, areaLimit);
  const byTags = model.metric === 'community';
  const columns = byTags ? ctypes.map(t => ({id: t.id, index: t.index, th: t.th, short: t.th, series: null})) : model.groups;
  const cells = areas.flatMap(a => {
    const values = new Map(columns.map(c => [c.id, 0]));
    for (const r of a.rows) {
      if (byTags) for (const t of r.ctypes) values.set(t, (values.get(t) || 0) + 1);
      else values.set(r.groupId, (values.get(r.groupId) || 0) + rowValue(r, model.metric));
    }
    return columns.map(c => ({areaId: a.id, areaName: a.name, groupId: c.id, groupName: c.th, value: values.get(c.id) || 0, total: a.value}));
  });
  return {areas, groups: columns, byTags, cells, max: Math.max(0, ...cells.map(c => c.value))};
}

/**
 * The account's own breakdown, ranked after counting every record: attraction types, activity start years (in time
 * order) or community types (a community can carry several).
 */
export function detailRanking(rows, {metric = 'attraction', ctypes = [], limit = 20} = {}) {
  const list = Array.isArray(rows) ? rows : [];
  if (metric === 'activity') {
    const years = yearsOf(list);
    return {kind: 'year', items: years.map(y => ({id: String(y.year), th: String(y.year + 543), count: y.count})), total: years.length};
  }
  const all = typesOf(list, {limit: Infinity, ctypes});
  return {kind: metric === 'community' ? 'ctype' : 'type', items: all.slice(0, limit), total: all.length};
}
