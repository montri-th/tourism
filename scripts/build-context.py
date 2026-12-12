#!/usr/bin/env python3
"""
CityMETER · Tourist Destination — what is round every record, and how ready every district and province is (0.2.0).

    python3 -I scripts/build-context.py --hotel <montri-th/hotel@0e62d2e data/hotels.json> \
        --rivers <cache of scripts/crossing/rivers.py, outside the repository>

Reads data/tourism.json (the rows, their points, districts and provinces, and the rail stations of CityMETER · Transit),
data/area-index.json and data/frames/ (the 928 districts and their outlines), the Hotel demo's data at a pinned commit
(the point and recorded rooms of every lodging record) and the Ministry of Tourism and Sports' Table 17.1 (2567) in
scripts/context/. Writes:

  data/context/areas.json           every district (928) and province (77): destinations, activities, communities,
                                    lodging (records, recorded rooms, guests a year), operating rail stations; for a
                                    province also the ministry's guests, visitors and occupancy; the level of each among
                                    its peers; the destination quadrant of the whole country
  data/context/around/{PROV}.json   every located record of the province: what is within 1, 3 and 5 km under the river
                                    rule, its level among the located records of its kind, and the activities within
                                    3 km by month

The river rule (owner 2026-11-29: every demo counts as Commercial District does): a place on the record's bank is
measured in a straight line; one across a barrier river through the nearest crossing (road bridges and tunnels of every
class, footbridges, metro lines), ferries not counted. scripts/crossing/ is montri-th/commercialdistrict@be4c6f2's, byte
for byte; the cache it reads is built from the OpenStreetMap file Commercial District pinned (outside the repository).

Rules (DATA_METHOD.md §§ 12–15):
  * Guests a year (a model, never footfall): each lodging record's recorded rooms × its province's guests (MOTS 2567)
    ÷ the province's recorded rooms (records with a room figure) — Commercial District's model, on the Hotel record's
    own province; a province's modelled guests add up to the ministry's figure.
  * Levels: the mid-rank percentile 100 × (below + ½ equal) / n among the peers (928 districts · 77 provinces · the
    located records of the same kind).
  * Activity months: a record touches every calendar month from its start to its end (its start alone when the end is
    before it); the calendar holds the source's full years 2566–2568 (2023–2025): it lists few activities after
    June 2569 (read 27 Nov 2569), so 2569 would read as quiet months that are only months not yet listed.
"""
import argparse
import hashlib
import importlib.util
import json
import math
import os
import sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import shapely
from scipy.spatial import cKDTree

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RELEASE = '0.2.0'
HOTEL_PIN = {'repo': 'montri-th/hotel', 'commit': '0e62d2e659325f9a5b4f96c9d3f1225284deba79', 'file': 'data/hotels.json',
             'release': '0.7.9', 'sha256': '0d63ba36ad5c42ac3dc8f20daa64097425956c33af14030624e7edf50ffec107'}
MOTS_FILE = os.path.join('scripts', 'context', 'mots-t17.1-2567.tsv')
MOTS_SHA256 = '20ef47fdca9e2740bc91fc645d8fa864d11ba744ad497bddc01c45912df9d510'
MOTS_ALIAS = {'ศรีสะเกษ': 'ศรีษะเกษ'}   # the table's spelling
MOTS_SOURCE = {
    'th': 'กระทรวงการท่องเที่ยวและกีฬา ตาราง 17.1 ผู้เข้าพัก อัตราการเข้าพัก และผู้เยี่ยมเยือน จำแนกตามจังหวัด พ.ศ. 2567 '
          '(ข้อมูล ณ 13 ม.ค. 2568) เผยแพร่โดยสำนักงานสถิติแห่งชาติ',
    'en': 'Ministry of Tourism and Sports, Table 17.1 guests, occupancy and visitors by province, 2024 (as of 13 Jan 2025), '
          'published by the National Statistical Office',
    'url': 'https://www.nso.go.th/nsoweb/downloadFile/stat_main_nso/FgpN/file_th', 'readOn': '2026-11-26', 'year': 2024,
}
CROSSING = {'repo': 'montri-th/commercialdistrict', 'commit': 'be4c6f2eb217cb6ebde8149e921f0344130acaee',
            'files': {'scripts/crossing/banks.py': 'c2beb193ab01c3a5c035090adbbdf6db067a70aeb71fa81fdbc5f5e6a2169f54',
                      'scripts/crossing/rivers.py': '728cc07a17226829bc235eac0314128e6f3c7bcde8406aac092f68ace0d6d0ba'}}
RADII = (1000, 3000, 5000)
# The rule in the words of a point (Commercial District's RULE speaks of a neighbourhood's edge).
RULE = {
    'th': 'ฝั่งเดียวกับจุดวัดระยะตรงจากจุด อีกฝั่งแม่น้ำวัดระยะผ่านทางข้ามที่ใกล้ที่สุด (จุด → ทางข้าม → ที่หมาย แต่ละช่วงเป็นเส้นตรง) '
          'ทางข้ามคือสะพานและอุโมงค์ถนนทุกระดับ สะพานคนเดิน และรถไฟฟ้า ไม่นับเรือข้ามฟาก ไม่ใช่เวลาเดินทาง',
    'en': 'on the record’s bank the straight line from its point; across a barrier river the distance through the nearest '
          'crossing (point → crossing → place, each leg a straight line); crossings are road bridges and tunnels of every class, '
          'footbridges and metro lines, ferries not counted; not walking or driving time',
}
CAL_R = 3000
CAL_YEARS = (2023, 2024, 2025)
MEASURES = ('dest', 'act', 'com', 'rooms', 'hotels', 'guests', 'rail')
KIND_MEASURE = {'attraction': 'dest', 'activity': 'act', 'community': 'com'}
R_EARTH = 6371008.8
BINS = 10


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def mid_pct(values):
    """100 × (below + ½ equal) / n for every value among `values`."""
    v = np.asarray(values, dtype=float)
    if not len(v):
        return np.zeros(0)
    s = np.sort(v)
    below = np.searchsorted(s, v, side='left')
    upto = np.searchsorted(s, v, side='right')
    return 100.0 * (below + 0.5 * (upto - below)) / len(v)


def xyz(lat, lon):
    la, lo = np.radians(lat), np.radians(lon)
    return np.column_stack([R_EARTH * np.cos(la) * np.cos(lo), R_EARTH * np.cos(la) * np.sin(lo), R_EARTH * np.sin(la)])


def read_mots(path):
    """Province (Thai) → (guests, occupancy %, visitors), checked as Commercial District checks it."""
    rows = [l.split('\t') for l in open(path, encoding='utf-8').read().split('\n') if l and not l.startswith('#')][1:]
    out, region, sums, totals, kingdom, bangkok = {}, None, defaultdict(lambda: [0, 0]), {}, None, None
    for th, en, g, occ, v in rows:
        g, v, occ = int(g), int(v), float(occ)
        if en == 'Whole Kingdom':
            kingdom = (g, v)
        elif en == 'Bangkok':
            bangkok = (g, v)
            out[th] = (g, occ, v)
        elif en.endswith('Region'):
            region = en
            totals[region] = (g, v)
        else:
            sums[region][0] += g
            sums[region][1] += v
            out[th] = (g, occ, v)
    for reg, (g, v) in totals.items():
        if sums[reg] != [g, v]:
            sys.exit(f'{path}: {reg} provinces add up to {sums[reg]}, its row says {[g, v]}')
    if (sum(t[0] for t in totals.values()) + bangkok[0], sum(t[1] for t in totals.values()) + bangkok[1]) != kingdom:
        sys.exit(f'{path}: the regions and Bangkok do not add up to the kingdom')
    if len(out) != 77:
        sys.exit(f'{path}: {len(out)} provinces, expected 77')
    return out, kingdom


def months_touched(start, end):
    """(year index, month 0–11) of every calendar month a dated record touches within CAL_YEARS."""
    if not start or len(start) < 7:
        return []
    y0, m0 = int(start[:4]), int(start[5:7])
    y1, m1 = (int(end[:4]), int(end[5:7])) if end and len(end) >= 7 and end >= start else (y0, m0)
    out = []
    y, m = y0, m0
    while (y, m) <= (y1, m1) and len(out) < 120:
        if y in CAL_YEARS:
            out.append((CAL_YEARS.index(y), m - 1))
        m += 1
        if m > 12:
            y, m = y + 1, 1
    return out


def load_tourism():
    d = json.load(open(os.path.join(REPO, 'data', 'tourism.json'), encoding='utf-8'))
    c = d['cols']
    n = len(c['key'])
    kinds = [k['id'] for k in d['kinds']]
    lat = np.array([x if isinstance(x, (int, float)) else np.nan for x in c['lat']], dtype=float)
    lon = np.array([x if isinstance(x, (int, float)) else np.nan for x in c['lon']], dtype=float)
    return {
        'meta': d['meta'], 'n': n, 'kind': [kinds[k] for k in c['kind']], 'lat': lat, 'lon': lon,
        'province': [d['provinces'][p] if p >= 0 else '' for p in c['province']],
        'district': [d['districts'][p] if p >= 0 else '' for p in c['district']],
        'start': c['start'], 'end': c['end'], 'stations': d['stations'],
    }


def load_hotels(path):
    if sha256_file(path) != HOTEL_PIN['sha256']:
        sys.exit(f'{path} is not {HOTEL_PIN["repo"]}@{HOTEL_PIN["commit"][:7]} {HOTEL_PIN["file"]}')
    d = json.load(open(path, encoding='utf-8'))
    c = d['cols']
    rooms = np.array([r if isinstance(r, (int, float)) and r > 0 else 0 for r in c['rooms']], dtype=float)
    lat = np.array([x if isinstance(x, (int, float)) else np.nan for x in c['lat']], dtype=float)
    lon = np.array([x if isinstance(x, (int, float)) else np.nan for x in c['lon']], dtype=float)
    return {
        'n': len(c['key']), 'rooms': rooms, 'has': rooms > 0, 'lat': lat, 'lon': lon,
        'province': [d['provinces'][p] if p >= 0 else '' for p in c['province']],
        'district': [d['districts'][p] if p >= 0 else '' for p in c['district']],
        'checkedOn': d['meta'].get('checkedOn'),
    }


def located(lat, lon):
    return np.isfinite(lat) & np.isfinite(lon) & (lat > 5) & (lat < 21) & (lon > 97) & (lon < 106)


# ---- the river rule (one process per CPU; the rivers are read once per process) ----
_RIV = None
_BANKS = None


def _init(rivers_path, kinds, expect):
    global _RIV, _BANKS
    if not rivers_path:
        return
    spec = importlib.util.spec_from_file_location('banks', os.path.join(REPO, 'scripts', 'crossing', 'banks.py'))
    _BANKS = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(_BANKS)
    _RIV, _meta = _BANKS.load(rivers_path, kinds, expect)


def _rule(job):
    """(ki, distances under the rule, across flags, river names) for one origin point and its candidates."""
    ki, lat0, lon0, tlat, tlon, straight = job
    if _RIV is None or not len(tlat):
        return ki, straight, np.zeros(len(tlat), dtype=bool), []
    kx = 111320.0 * math.cos(math.radians(lat0))

    def fwd(lo, la):
        return (np.asarray(lo, dtype=float) - lon0) * kx, (np.asarray(la, dtype=float) - lat0) * 110574.0

    origin = shapely.Point(0.0, 0.0)
    bank = _BANKS.Banks(_RIV, fwd, origin, (lon0, lat0, lon0, lat0))
    if not bank.has_river:
        return ki, straight, np.zeros(len(tlat), dtype=bool), []
    x, y = fwd(tlon, tlat)
    d, across, _via = bank.measure(x, y, straight)
    names = bank.rivers_within(origin.buffer(max(RADII))) if across.any() else []
    return ki, d, across, names


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--hotel', required=True, help='montri-th/hotel data/hotels.json at the pinned commit')
    ap.add_argument('--rivers', help='the cache of scripts/crossing/rivers.py (outside the repository)')
    ap.add_argument('--rivers-sha256', help='the SHA-256 the cache must have')
    ap.add_argument('--crossing-kinds', default='no-ferry', choices=('all', 'no-ferry'))
    ap.add_argument('--out', default=os.path.join(REPO, 'data', 'context'))
    ap.add_argument('--draft', action='store_true', help='allow a run without --rivers (straight lines; never published)')
    ap.add_argument('--jobs', type=int, default=2)
    a = ap.parse_args()
    if not a.rivers and not a.draft:
        sys.exit('--rivers is required (the river rule); --draft writes straight-line counts for a look only')
    for rel, sha in CROSSING['files'].items():
        if sha256_file(os.path.join(REPO, rel)) != sha:
            sys.exit(f'{rel} is not {CROSSING["repo"]}@{CROSSING["commit"][:7]}')
    if sha256_file(os.path.join(REPO, MOTS_FILE)) != MOTS_SHA256:
        sys.exit(f'{MOTS_FILE}: not the pinned table')

    T = load_tourism()
    H = load_hotels(a.hotel)
    mots, kingdom = read_mots(os.path.join(REPO, MOTS_FILE))
    idx = json.load(open(os.path.join(REPO, 'data', 'area-index.json'), encoding='utf-8'))
    pmeta = idx['provinces']
    pname = {p['id']: MOTS_ALIAS.get(p['name'], p['name']) for p in pmeta}
    missing = [n for n in pname.values() if n not in mots]
    if missing:
        sys.exit(f'provinces without a row in the ministry table: {missing}')
    dist_ids = idx['areas']['id']
    dist_prov = dict(zip(idx['areas']['id'], idx['areas']['province']))
    prov_ids = [p['id'] for p in pmeta]

    # ---- lodging: guests a year = rooms × the province's guests ÷ its recorded rooms
    rooms_p = defaultdict(float)
    for k in range(H['n']):
        if H['has'][k] and H['province'][k]:
            rooms_p[H['province'][k]] += H['rooms'][k]
    gpr = {p: mots[pname[p]][0] / rooms_p[p] for p in prov_ids if rooms_p.get(p)}
    no_rooms = [p for p in prov_ids if not rooms_p.get(p)]
    if no_rooms:
        sys.exit(f'provinces without recorded rooms in the Hotel data: {no_rooms}')
    H['gpr'] = np.array([gpr.get(H['province'][k], 0.0) if H['has'][k] else 0.0 for k in range(H['n'])])
    H['guests'] = H['rooms'] * H['gpr']

    # ---- rail: operating stations of CityMETER · Transit, placed in the district outlines of data/frames/
    stations = [s for s in T['stations'] if s.get('status') == 'operating']
    s_pts = shapely.points([s['lon'] for s in stations], [s['lat'] for s in stations])
    s_dist = [''] * len(stations)
    for code in prov_ids:
        fr = json.load(open(os.path.join(REPO, 'data', 'frames', f'{code}.json'), encoding='utf-8'))['areas']['features']
        geoms = [shapely.geometry.shape(f['geometry']) for f in fr]
        tree = shapely.STRtree(geoms)
        si, gi = tree.query(s_pts, predicate='within')
        for s_, g_ in zip(si, gi):
            s_dist[s_] = fr[g_]['properties']['id']

    # ---- districts and provinces
    def blank():
        return {m: 0 for m in MEASURES} | {'hotelsRooms': 0}
    D = {i: blank() for i in dist_ids}
    P = {p: blank() for p in prov_ids}
    for i in range(T['n']):
        m = KIND_MEASURE[T['kind'][i]]
        if T['district'][i] in D:
            D[T['district'][i]][m] += 1
        if T['province'][i] in P:
            P[T['province'][i]][m] += 1
    for k in range(H['n']):
        for code, bag in ((H['district'][k], D), (H['province'][k], P)):
            if code in bag:
                bag[code]['hotels'] += 1
                bag[code]['rooms'] += H['rooms'][k]
                bag[code]['guests'] += H['guests'][k]
                bag[code]['hotelsRooms'] += int(H['has'][k])
    for sd in s_dist:
        if sd in D:
            D[sd]['rail'] += 1
            P[dist_prov[sd]]['rail'] += 1
    for p in prov_ids:
        model = P[p]['guests']
        if abs(model - mots[pname[p]][0]) > 1:
            sys.exit(f'{p}: modelled guests {model:.0f} do not add up to the ministry\'s {mots[pname[p]][0]}')

    def table(bag, ids, extra=()):
        cols = {'id': list(ids)}
        for m in MEASURES + ('hotelsRooms',) + tuple(extra):
            cols[m] = [int(round(bag[i][m])) if not isinstance(bag[i][m], float) or m != 'occ' else bag[i][m] for i in ids]
        levels = {m: [int(round(x)) for x in mid_pct(cols[m])] for m in MEASURES + tuple(e for e in extra if e != 'occ')}
        if 'occ' in extra:
            levels['occ'] = [int(round(x)) for x in mid_pct(cols['occ'])]
        return {'cols': cols, 'levels': levels}

    for p in prov_ids:
        g, occ, v = mots[pname[p]]
        P[p]['visitors'], P[p]['occ'], P[p]['guestsMots'] = v, occ, g

    # ---- what is round every located record
    loc = located(T['lat'], T['lon'])
    h_loc = located(H['lat'], H['lon'])
    tk = []   # target kind: 0 dest · 1 act · 2 com · 3 lodging · 4 rail
    tlat, tlon, trooms, tguests, trow, tmonths = [], [], [], [], [], []
    for i in np.nonzero(loc)[0]:
        tk.append({'attraction': 0, 'activity': 1, 'community': 2}[T['kind'][i]])
        tlat.append(T['lat'][i]), tlon.append(T['lon'][i]), trooms.append(0.0), tguests.append(0.0), trow.append(int(i))
        tmonths.append(months_touched(T['start'][i], T['end'][i]) if T['kind'][i] == 'activity' else [])
    for k in np.nonzero(h_loc)[0]:
        tk.append(3), tlat.append(H['lat'][k]), tlon.append(H['lon'][k])
        trooms.append(H['rooms'][k]), tguests.append(H['guests'][k]), trow.append(-1), tmonths.append([])
    for s in stations:
        tk.append(4), tlat.append(s['lat']), tlon.append(s['lon']), trooms.append(0.0), tguests.append(0.0)
        trow.append(-1), tmonths.append([])
    tk, tlat, tlon = np.array(tk), np.array(tlat), np.array(tlon)
    trooms, tguests, trow = np.array(trooms), np.array(tguests), np.array(trow)
    mon = np.zeros((len(tk), 12), dtype=np.int32)
    for t, ms in enumerate(tmonths):
        for _y, mo in ms:
            mon[t, mo] += 1
    tree = cKDTree(xyz(tlat, tlon))

    # unique origin points (several records share a venue or a reference point)
    pts = {}
    for i in np.nonzero(loc)[0]:
        pts.setdefault((round(T['lat'][i], 6), round(T['lon'][i], 6)), []).append(int(i))
    keys = list(pts)
    o_xyz = xyz(np.array([k[0] for k in keys]), np.array([k[1] for k in keys]))
    near = tree.query_ball_point(o_xyz, max(RADII) * 1.0005)
    jobs = []
    for ki, (key, cand) in enumerate(zip(keys, near)):
        cand = np.array(sorted(cand), dtype=np.int64)
        chord = np.linalg.norm(xyz(tlat[cand], tlon[cand]) - o_xyz[ki], axis=1) if len(cand) else np.zeros(0)
        straight = 2 * R_EARTH * np.arcsin(np.minimum(1.0, chord / (2 * R_EARTH)))
        jobs.append((ki, key[0], key[1], tlat[cand], tlon[cand], straight))
    near = [np.array(sorted(c), dtype=np.int64) for c in near]

    river_names, river_ix = [], {}
    res = [None] * len(keys)
    expect = a.rivers_sha256
    if a.rivers and a.jobs > 1:
        with ProcessPoolExecutor(a.jobs, initializer=_init, initargs=(a.rivers, a.crossing_kinds, expect)) as ex:
            for ki, d, across, names in ex.map(_rule, jobs, chunksize=64):
                res[ki] = (d, across, names)
    else:
        _init(a.rivers, a.crossing_kinds, expect)
        for job in jobs:
            ki, d, across, names = _rule(job)
            res[ki] = (d, across, names)
    cache_meta = None
    if a.rivers:
        spec = importlib.util.spec_from_file_location('banks', os.path.join(REPO, 'scripts', 'crossing', 'banks.py'))
        bm = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(bm)
        _r, cache_meta = bm.load(a.rivers, a.crossing_kinds, expect)

    # per row: counts within each radius (the row itself not counted in its own kind), across-river tallies, months
    V = {}
    for ki, key in enumerate(keys):
        cand = near[ki]
        d, across, names = res[ki]
        straight = jobs[ki][5]
        kinds_c = tk[cand]
        per_r = []
        x_r = []
        for r in RADII:
            sel = d <= r
            kk = kinds_c[sel]
            per_r.append([int(np.sum(kk == 0)), int(np.sum(kk == 1)), int(np.sum(kk == 2)),
                          int(round(float(trooms[cand][sel].sum()))), int(np.sum(kk == 3)),
                          int(round(float(tguests[cand][sel].sum()))), int(np.sum(kk == 4))])
            x_r.append([int(np.sum(across & sel)), int(np.sum((straight <= r) & ~sel))])
        dropped1 = sorted(int(trow[t]) for t in cand[(straight <= RADII[0]) & (d > RADII[0]) & (kinds_c <= 2)])
        cal_sel = (d <= CAL_R) & (kinds_c == 1)
        cal = mon[cand[cal_sel]].sum(axis=0) if cal_sel.any() else np.zeros(12, dtype=np.int64)
        rv = []
        for th, en in names:
            k2 = (th, en)
            if k2 not in river_ix:
                river_ix[k2] = len(river_names)
                river_names.append([th, en])
            rv.append(river_ix[k2])
        for i in pts[key]:
            own = {'attraction': 0, 'activity': 1, 'community': 2}[T['kind'][i]]
            counts = [list(c) for c in per_r]
            for c in counts:
                c[own] -= 1
            mcal = cal.copy()
            if own == 1:
                for _y, mo in months_touched(T['start'][i], T['end'][i]):
                    mcal[mo] -= 1
            V[i] = {'v': counts, 'x': x_r, 'cal': [int(x) for x in mcal], 'rv': rv, 'd1': dropped1}

    # levels among the located records of the same kind
    for kind in ('attraction', 'activity', 'community'):
        rows_k = [i for i in V if T['kind'][i] == kind]
        for ri in range(len(RADII)):
            for mi in range(len(MEASURES)):
                lv = mid_pct([V[i]['v'][ri][mi] for i in rows_k])
                for i, p_ in zip(rows_k, lv):
                    V[i].setdefault('p', [[0] * len(MEASURES) for _ in RADII])[ri][mi] = int(round(p_))

    # the destination quadrant of the whole country: other destinations × rooms within 3 km, levels
    r3 = RADII.index(3000)
    att = [i for i in V if T['kind'][i] == 'attraction']
    grid = [[0] * BINS for _ in range(BINS)]
    quad = {'hh': 0, 'hl': 0, 'lh': 0, 'll': 0}
    for i in att:
        px, py = V[i]['p'][r3][0], V[i]['p'][r3][3]
        grid[min(BINS - 1, py * BINS // 100)][min(BINS - 1, px * BINS // 100)] += 1
        quad[('h' if px >= 50 else 'l') + ('h' if py >= 50 else 'l')] += 1

    os.makedirs(os.path.join(a.out, 'around'), exist_ok=True)
    readon = T['meta'].get('readOn')
    common = {
        'release': RELEASE, 'radii': list(RADII), 'measures': list(MEASURES),
        'rule': RULE if cache_meta else {'th': 'ระยะตรง (ฉบับร่าง ไม่เผยแพร่)', 'en': 'straight line (draft, not published)'},
        'crossing': ({'kinds': cache_meta['kinds'], 'osm': cache_meta['osm'], 'cacheSha256': cache_meta['cacheSha256'],
                      'counts': cache_meta['counts'], 'scripts': CROSSING} if cache_meta else None),
    }
    by_prov = defaultdict(list)
    for i in sorted(V):
        by_prov[T['province'][i] or '_'].append(i)
    written = 0
    for code, rows in sorted(by_prov.items()):
        used = sorted({r for i in rows for r in V[i]['rv']})
        remap = {r: k for k, r in enumerate(used)}
        doc = {
            'schema': 'citymeter-touristdestination-around/1', 'province': code, **common,
            'calendar': {'radius': CAL_R, 'years': list(CAL_YEARS)},
            'rivers': [river_names[r] for r in used],
            'rows': rows, 'v': [V[i]['v'] for i in rows], 'p': [V[i]['p'] for i in rows],
            'x': [V[i]['x'] for i in rows], 'cal': [V[i]['cal'] for i in rows], 'rv': [[remap[r] for r in V[i]['rv']] for i in rows],
            'd1': {str(k): V[i]['d1'] for k, i in enumerate(rows) if V[i]['d1']},
        }
        with open(os.path.join(a.out, 'around', f'{code}.json'), 'w', encoding='utf-8') as f:
            json.dump(doc, f, ensure_ascii=False, separators=(',', ':'))
            f.write('\n')
        written += 1

    pext = ('visitors', 'occ', 'guestsMots')
    areas = {
        'schema': 'citymeter-touristdestination-areas/1', **{k: common[k] for k in ('release', 'radii', 'measures')},
        'readOn': readon,
        'inputs': {
            'tourism': {'file': 'data/tourism.json', 'researchRelease': T['meta'].get('researchRelease'), 'readOn': readon,
                        'sha256': sha256_file(os.path.join(REPO, 'data', 'tourism.json'))},
            'hotel': {**HOTEL_PIN, 'checkedOn': H['checkedOn'], 'records': H['n'], 'located': int(h_loc.sum()),
                      'withRooms': int(H['has'].sum()), 'rooms': int(H['rooms'].sum())},
            'mots': {**MOTS_SOURCE, 'file': MOTS_FILE, 'sha256': MOTS_SHA256, 'kingdom': {'guests': kingdom[0], 'visitors': kingdom[1]}},
            'rail': {**T['meta'].get('context', {}).get('rail', {}), 'operating': len(stations)},
            'boundaries': 'data/frames/ (928 districts) · data/area-index.json',
        },
        'districts': table(D, dist_ids),
        'provinces': table(P, prov_ids, extra=pext),
        'quadrant': {'x': 'dest', 'y': 'rooms', 'radius': 3000, 'n': len(att), 'bins': BINS, 'grid': grid, 'quad': quad},
        'crossing': common['crossing'], 'rule': common['rule'],
    }
    with open(os.path.join(a.out, 'areas.json'), 'w', encoding='utf-8') as f:
        json.dump(areas, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print(json.dumps({'origins': len(V), 'points': len(keys), 'provinceFiles': written, 'rivers': len(river_names),
                      'quadrant': quad, 'draft': not a.rivers}, ensure_ascii=False))


if __name__ == '__main__':
    main()
