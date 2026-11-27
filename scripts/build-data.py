#!/usr/bin/env python3
"""Build data/tourism.json from the tourism research master, the CityMETER production area index and the rail
stations of CityMETER · Transit.

Inputs (internal, never committed):
  --sheet    .xlsx export of “CityMETER Tourism Supply Thailand — Research Master” (the internal Google Sheets research
             master, registry id research.TH.tourism_supply); tabs read: 01_ATTRACTIONS, 02_ACTIVITIES, 03_COMMUNITIES
             (the three source accounts, owner 2026-11-27: “ใช้ point ทั้งจาก tab 01,02,03”) and 12_PROVINCES (the
             source's own per-province totals, read only to reconcile the counts). --csv DIR reads the same tabs from
             <tab>.csv files converted from the same export (its SHA-256 is still required and recorded).
Public inputs:
  --index    data/area-index.json, --frames data/frames/ (district outlines, display geometry)
  --transit  a checkout of montri-th/transit (data/transit.json: rail stations of CityMETER · Transit)

Output: data/tourism.json — columnar rows + dictionaries + provenance; data/build-report.json — counts and checks.

THREE ACCOUNTS, NEVER ADDED TOGETHER. The three tabs are three source accounts of CityMETER production (the tourism
dataset, landometer.com/v3/citymeter?d=tourism, read back in full by the research team on 2026-11-27):
  attraction  01_ATTRACTIONS — one row = one attraction record as the source lists it (“แห่ง”)
  activity    02_ACTIVITIES  — one row = one dated activity record (a round of an event as the source dates it, “รายการ”)
  community   03_COMMUNITIES — one row = one community record (“ชุมชน”); its point is the source's reference point
A place, a dated event and a community are different units: the page measures one account at a time and never sums
them. Nothing is merged, split or moved. Rows the source holds twice (the same name at the same point; for an activity also the
same start date) stay two rows and are counted in meta.checks for the research team.

SYSTEM TEST RECORDS. Rows the source itself marks as tests of its own API (a Thai name beginning ทดสอบ and naming API or
TEST) are not tourism supply: they are kept out of the page and listed by id in meta.excluded (5 rows in the export of
2026-11-27: four attraction rows, one activity row).

DISTRICT (ADMIN METHODS, the first that applies; membership is decided here, never on screen)
  point     the row's point lies in a production district of the row's own province (display outline)
  near      the point lies outside every outline (a beach or an islet past the simplified coast) and a district of the
            row's own province is within NEAR_M: that district
  province  province only (counted in the province, in no district colour)
  conflict  the point lies in a district of another province: the row keeps the province the source lists it under
            and no district; reported (meta.conflicts)
The province is always the one the source lists the row under (province_uuid / province_code), matched to the production
province by its UUID.

CONTEXT FROM CITYMETER · TRANSIT (straight-line distances from the row's point to a station's reference point; never a
travel time, a walking route or a catchment; computed at build time)
  rail      nearest operating rail station (status `operating` = on the operator's published roster) within RAIL_MAX_M,
            and the nearest station under construction (a project, not a service) within RAIL_MAX_M

Not copied (meta.excludedFields): the province UUID and the raw coordinate strings (the point is rounded to 6 decimals).
Every published field is a source field of the three tabs; nothing is taken from 04–16 or the hidden research tabs.
"""
import argparse, collections, csv, datetime, hashlib, json, math, os, re, sys, unicodedata

RAIL_MAX_M = 2000
NEAR_M = 1500
TABS = ['01_ATTRACTIONS', '02_ACTIVITIES', '03_COMMUNITIES', '12_PROVINCES']
KINDS = [
    # id, tab, Thai, English, unit (Thai), name field, English name field
    ('attraction', '01_ATTRACTIONS', 'แหล่งท่องเที่ยว', 'Attractions', 'แห่ง', 'attraction_name_th', 'attraction_name_en'),
    ('activity', '02_ACTIVITIES', 'กิจกรรม', 'Activities', 'รายการ', 'activity_name_th', 'activity_name_en'),
    ('community', '03_COMMUNITIES', 'ชุมชน', 'Communities', 'ชุมชน', 'title', ''),
]
# Groups per account: the source's own category (attractions: category_name_th; activities: event_type_name_th);
# communities are one group (their types are a set of tags, `ctype`). `th` is the short label for the legend and the
# filters; `source` the source's own words (shown in the panel). Series per LDS landometer-series-10-v8 (js/cues.js).
GROUPS = [
    ('nature', 'attraction', 'ธรรมชาติ', 'Nature', 'แหล่งท่องเที่ยวทางธรรมชาติ'),
    ('culture', 'attraction', 'ประวัติศาสตร์และวัฒนธรรม', 'History & culture', 'แหล่งท่องเที่ยวทางประวัติศาสตร์ และวัฒนธรรม'),
    ('recreation', 'attraction', 'นันทนาการและความสนใจพิเศษ', 'Recreation & special interest', 'แหล่งท่องเที่ยวสำหรับกิจกรรมพิเศษ นันทนาการ และความสนใจพิเศษ'),
    ('festival', 'activity', 'เทศกาล ประเพณี และศิลปวัฒนธรรม', 'Festivals, traditions & culture', 'เทศกาล งานประเพณี ความเชื่อ ศาสนา และศิลปวัฒนธรรม'),
    ('music-sport', 'activity', 'ดนตรี กีฬา และนันทนาการ', 'Music, sport & recreation', 'งานดนตรี กีฬา นันทนาการและการอนุรักษ์'),
    ('food', 'activity', 'เทศกาลอาหาร', 'Food festivals', 'เทศกาลอาหาร'),
    ('fair', 'activity', 'ผลผลิตเกษตรและหัตถกรรม', 'Farm produce & craft fairs', 'งานแสดงผลผลิตทางการเกษตรและศิลปหัตถกรรม'),
    ('commemoration', 'activity', 'เฉลิมพระเกียรติและรำลึก', 'Royal & commemorative events', 'งานเฉลิมพระเกียรติสดุดีวีรชนและเหตุการณ์สำคัญ'),
    ('policy', 'activity', 'ตามนโยบายรัฐ', 'Government programmes', 'กิจกรรมตามนโยบายรัฐบาลและกิจกรรมภายนอก'),
    ('other-activity', 'activity', 'อื่น ๆ', 'Other', 'อื่น ๆ'),
    ('community', 'community', 'ชุมชน', 'Community', ''),
]
# Community types: the source writes a comma-separated set; each known word is one bit of `ctype` (order = the source's).
COMMUNITY_TYPES = [
    ('urban', 'ชุมชนเมือง/ชานเมือง', 'Urban & suburban'),
    ('rural', 'ชุมชนชนบท', 'Rural'),
    ('ethnic', 'ชุมชนชาติพันธุ์', 'Ethnic community'),
    ('network', 'เครือข่ายชุมชน', 'Community network'),
    ('estate', 'ชุมชนหมู่บ้านจัดสรร', 'Housing estate community'),
    ('highrise', 'ชุมชนอาคารสูง', 'High-rise community'),
]
# English for the source's attraction types (vocabulary of this product, a draft like the rest of the page's English;
# the Thai label is the source's and stays the key).
TYPE_EN = {
    'กำแพงเมือง/คูเมือง': 'City wall / moat', 'งานประเพณี': 'Traditional festival site', 'จุดชมวิว': 'Viewpoint',
    'จุดผ่านแดน/ชายแดน': 'Border crossing / border area', 'ชุมชนโบราณ/โบราณสถาน/โบราณวัตถุ': 'Ancient community / historic site / artefacts',
    'ซากฟอสซิล': 'Fossil site', 'ตลาดน้ำ/ตลาดโบราณ': 'Floating market / old market', 'ถ้ำ': 'Cave', 'ทะเลสาบ/หนอง/บึง': 'Lake / pond / marsh',
    'ทุ่งดอกไม้และพืชพันธุ์': 'Flower field and plants', 'ธีมปาร์ค (Theme Park)': 'Theme park', 'น้ำตก': 'Waterfall',
    'น้ำพุร้อน/บ่อน้ำร้อน/ธารน้ำ': 'Hot spring / stream', 'ประวัติความเป็นมา': 'History (as the source labels it)',
    'พระตำหนัก/วัง/พระราชวัง': 'Royal residence / palace', 'พรุ/ป่าชายเลน/พื้นที่ชุ่มน้ำ': 'Peat swamp / mangrove / wetland',
    'พิพิธภัณฑ์': 'Museum', 'ภูเขา/ธรณีสัณฐานเฉพาะ': 'Mountain / landform', 'วนอุทยาน': 'Forest park',
    'วิถีชีวิตความเป็นอยู่ (ชุมชน)': 'Way of life (community)', 'ศาสนสถาน (วัด/โบสถ์/มัสยิด ฯลฯ)': 'Place of worship (temple, church, mosque…)',
    'ศูนย์การเรียนรู้ฯ (เกี่ยวกับกิจกรรม ผลิตภัณฑ์ และภูมิปัญญาในท้องถิ่น)': 'Learning centre (local activities, products and wisdom)',
    'ศูนย์กีฬา/สนามกีฬาสถานที่ทางการกีฬาทางบก/ทางน้ำ/ทางอากาศ': 'Sports centre / venue (land, water, air)', 'ศูนย์ประชุมฯ': 'Convention centre',
    'ศูนย์วัฒนธรรม': 'Cultural centre', 'ศูนย์วิจัย (เกษตร)/สถานีทดลอง (เกษตร)': 'Agricultural research centre / station',
    'ศูนย์ศึกษาธรรมชาติ/พิพิธภัณธ์ธรรมชาติ (พืชพันธุ์)': 'Nature study centre / natural history museum (plants)',
    'ศูนย์ศึกษาประวัติศาสตร์': 'History study centre', 'ศูนย์หัตถกรรม': 'Handicraft centre', 'สถานปฏิบัติธรรม': 'Meditation centre',
    'สวนพฤกษศาสตร์': 'Botanical garden', 'สวนรุกชาติ': 'Arboretum', 'สวนสนุก/สวนน้ำ': 'Amusement park / water park',
    'สวนสัตว์/ศูนย์ฝึกสัตว์/พิพิธภัณฑ์สัตว์': 'Zoo / animal training centre / animal museum', 'สวนสาธารณะ/สวนหย่อม': 'Public park / garden',
    'สุขภาพและความงาม': 'Health and beauty', 'หมู่บ้าน': 'Village', 'หมู่เกาะ': 'Islands',
    'ห้างสรรพสินค้า/แหล่งช้อปปิ้ง/ตลาดสด/ตลาดนัด/ถนนคนเดิน': 'Shopping: mall / market / walking street',
    'อนุสาวรีย์/อนุสรณ์สถาน': 'Monument / memorial', 'อุทยานประวัติศาสตร์': 'Historical park', 'อุทยานแห่งชาติ': 'National park',
    'อ่าว/หาดทราย/ชายทะเล': 'Bay / beach / seashore', 'เขตรักษาพันธุ์สัตว์ป่า': 'Wildlife sanctuary', 'เขตห้ามล่าสัตว์ป่า': 'Non-hunting area',
    'เขื่อน/อ่างเก็บน้ำ': 'Dam / reservoir', 'เหมือง/ประวัติศาสตร์การทำเหมือง': 'Mine / mining history', 'แม่น้ำ/ลำคลอง/แก่ง': 'River / canal / rapids',
    'แหล่งปะการังน้ำลึก/น้ำตื้น': 'Coral site (deep / shallow)', 'โครงการหลวง/โครงการพระราชดำริ': 'Royal project',
    'โรงภาพยนต์โบราณ (โรงหนังเก่า)': 'Old cinema', 'โรงละคร/โรงมหรสพ (โชว์)': 'Theatre / show venue', 'ไร่/สวนเกษตร (ฟาร์มสัตว์/ประมง)': 'Farm / orchard (livestock, fishery)',
}
# A link inside the source's place text (a map short link the organiser pasted) is not published: the page shows the
# text, and the record's own point is the location. The words that introduced the link go with it.
PLACE_LINK = re.compile(r'\s*(?:(?:พิกัด|MAP|Map|map)\s*:?\s*)?(?:https?://|www\.)\S+')


def place_text(value, counts):
    text = clean(value)
    if not text:
        return ''
    stripped = re.sub(r'\s{2,}', ' ', PLACE_LINK.sub('', text)).strip(' .,:;')
    if stripped != text:
        counts['place.linkRemoved'] += 1
    return stripped


TEST_NAME = re.compile(r'^\s*ทดสอบ.*(API|TEST)', re.I)
NO_ENGLISH = {'', '-', 'ไม่มี', 'none', 'n/a', 'na'}


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def read_tabs(sheet, csv_dir):
    out = {}
    if csv_dir:
        for t in TABS:
            with open(os.path.join(csv_dir, t + '.csv'), encoding='utf-8') as fh:
                out[t] = list(csv.DictReader(fh))
        return out
    import openpyxl  # noqa: PLC0415 — only for the xlsx path
    wb = openpyxl.load_workbook(sheet, read_only=True, data_only=True)
    for t in TABS:
        it = wb[t].iter_rows(values_only=True)
        head = [str(h or '').strip() for h in next(it)]
        rows = []
        for vals in it:
            if not any(v not in (None, '') for v in vals):
                continue
            rows.append({h: ('' if v is None else (v.isoformat()[:10] if hasattr(v, 'isoformat') else str(v))) for h, v in zip(head, vals)})
        out[t] = rows
    return out


def fnum(v):
    try:
        x = float(v)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def clean(s):
    """NFC, no zero-width marks, single spaces; the source's spelling otherwise kept."""
    s = unicodedata.normalize('NFC', str(s or '')).replace('​', '').replace('﻿', '').replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', s).strip()


def name_key(s):
    return re.sub(r'\s+', '', clean(s)).casefold()


def english(s):
    s = clean(s)
    if s.casefold() in NO_ENGLISH or re.search(r'[ก-ฺเ-๎]', s):
        return ''
    return s


def haversine(lat1, lon1, lat2, lon2):
    r = 6371008.8
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(h)))


class Grid:
    """Points bucketed in ~0.02° cells for nearest-within-radius queries."""
    def __init__(self, items, cell=0.02):
        self.cell, self.cells = cell, collections.defaultdict(list)
        for it in items:
            self.cells[(int(it['lat'] // cell), int(it['lon'] // cell))].append(it)

    def nearest(self, lat, lon, max_m):
        reach = int(math.ceil((max_m / 111320) / self.cell)) + 1
        ci, cj = int(lat // self.cell), int(lon // self.cell)
        best, best_d = None, max_m + 1e-9
        for i in range(ci - reach, ci + reach + 1):
            for j in range(cj - reach, cj + reach + 1):
                for it in self.cells.get((i, j), ()):
                    d = haversine(lat, lon, it['lat'], it['lon'])
                    if d < best_d:
                        best, best_d = it, d
        return (best, best_d) if best else (None, None)


def ring_contains(ring, x, y):
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def segment_m(lon, lat, a, b):
    """Metres from (lon, lat) to the segment a–b, in a local equirectangular frame (short distances only)."""
    kx, ky = 111320 * math.cos(math.radians(lat)), 110574
    ax, ay, bx, by = (a[0] - lon) * kx, (a[1] - lat) * ky, (b[0] - lon) * kx, (b[1] - lat) * ky
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
    return math.hypot(ax + t * dx, ay + t * dy)


class Locator:
    """District outlines of data/frames, by province; display geometry."""
    def __init__(self, frames_dir, provinces):
        self.by_province = collections.defaultdict(list)
        for code in provinces:
            frame = json.load(open(os.path.join(frames_dir, f'{code}.json'), encoding='utf-8'))
            for f in frame['areas']['features']:
                g = f['geometry']
                polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
                polys = [[[tuple(p) for p in ring] for ring in poly] for poly in polys]
                xs = [p[0] for poly in polys for p in poly[0]]
                ys = [p[1] for poly in polys for p in poly[0]]
                self.by_province[code].append((str(f['id']), polys, min(xs), min(ys), max(xs), max(ys)))

    def find(self, lon, lat, provinces):
        for code in provinces:
            for did, polys, w, s, e, n in self.by_province.get(code, ()):
                if lon < w or lon > e or lat < s or lat > n:
                    continue
                for poly in polys:
                    if ring_contains(poly[0], lon, lat) and not any(ring_contains(h, lon, lat) for h in poly[1:]):
                        return code, did
        return None, None

    def nearest(self, lon, lat, code, max_m):
        """The district of `code` whose outline is nearest the point, within max_m: (id, metres) or (None, None)."""
        pad = max_m / 100000
        best, best_m = None, max_m + 1e-9
        for did, polys, w, s, e, n in self.by_province.get(code, ()):
            if lon < w - pad or lon > e + pad or lat < s - pad or lat > n + pad:
                continue
            for poly in polys:
                for ring in poly:
                    for a, b in zip(ring, ring[1:]):
                        m = segment_m(lon, lat, a, b)
                        if m < best_m:
                            best, best_m = did, m
        return (best, best_m) if best else (None, None)


def iso_date(v):
    v = (v or '').strip()[:10]
    return v if re.fullmatch(r'\d{4}-\d{2}-\d{2}', v) else ''


def tab_sha(rows):
    h = hashlib.sha256()
    for r in rows:
        h.update(json.dumps(r, ensure_ascii=False, sort_keys=True).encode('utf-8'))
        h.update(b'\n')
    return h.hexdigest()


def repo_commit(path):
    head = open(os.path.join(path, '.git', 'HEAD')).read().strip()
    if head.startswith('ref:'):
        ref = head.split(' ', 1)[1]
        p = os.path.join(path, '.git', ref)
        if os.path.exists(p):
            return open(p).read().strip()
        packed = os.path.join(path, '.git', 'packed-refs')
        if os.path.exists(packed):
            for line in open(packed):
                if line.strip().endswith(ref):
                    return line.split()[0]
    return head


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--sheet', required=True, help='xlsx export of the research master (its SHA-256 is recorded)')
    ap.add_argument('--csv', default='', help='directory of <tab>.csv converted from the same export (faster)')
    ap.add_argument('--index', required=True)
    ap.add_argument('--frames', required=True)
    ap.add_argument('--transit', required=True)
    ap.add_argument('--read-on', required=True, help='date the export was taken (YYYY-MM-DD)')
    ap.add_argument('--out', default='data/tourism.json')
    ap.add_argument('--report', default='data/build-report.json')
    a = ap.parse_args()

    export_sha = sha256_file(a.sheet)
    tabs = read_tabs(a.sheet, a.csv)
    index = json.load(open(a.index, encoding='utf-8'))
    provinces = index['provinces']
    by_uuid = {p['uuid']: p for p in provinces}
    by_dopa = {p['code']: p for p in provinces}
    index_ids = set(index['areas']['id'])
    locator = Locator(a.frames, [p['id'] for p in provinces])

    # ---------- CityMETER · Transit ----------
    transit = json.load(open(os.path.join(a.transit, 'data', 'transit.json'), encoding='utf-8'))
    lines = {l['id']: l for l in transit['lines']}
    stations = []
    for s in transit['stations']:
        if not (isinstance(s.get('lat'), (int, float)) and isinstance(s.get('lng'), (int, float))):
            continue
        if s.get('status') not in ('operating', 'construction'):
            continue
        stations.append({'id': s['id'], 'name': s['name'], 'nameEn': s.get('nameEn') or '', 'lat': s['lat'], 'lon': s['lng'], 'status': s['status'],
                         'lines': [lines[l]['short'] or lines[l]['name'] for l in s.get('lineIds', []) if l in lines],
                         'lineIds': s.get('lineIds', [])})
    stations.sort(key=lambda s: s['id'])
    for i, s in enumerate(stations):
        s['i'] = i
    grid_op = Grid([s for s in stations if s['status'] == 'operating'])
    grid_cx = Grid([s for s in stations if s['status'] == 'construction'])

    # ---------- rows ----------
    group_index = {(g[1], g[4] or g[0]): i for i, g in enumerate(GROUPS)}
    ctype_bit = {th: 1 << i for i, (_, th, _) in enumerate(COMMUNITY_TYPES)}
    # Attraction types in a stable order (sorted), so a type's id (t<index>) does not move with the row order.
    types = sorted({clean(r['type_name_th']) for r in tabs['01_ATTRACTIONS'] if clean(r['type_name_th'])})
    type_index = {t: i for i, t in enumerate(types)}
    texts, text_index = [], {}
    prov_list, prov_index, dist_list, dist_index = [], {}, [], {}

    def intern(lst, idx, value):
        if value not in idx:
            idx[value] = len(lst)
            lst.append(value)
        return idx[value]

    cols = collections.OrderedDict((k, []) for k in (
        'key', 'kind', 'name', 'nameEn', 'group', 'type', 'ctype', 'province', 'district', 'admin', 'lat', 'lon',
        'start', 'end', 'place', 'rail', 'railM', 'rail2', 'rail2M'))
    admin_vocab = ['point', 'near', 'province', 'conflict']
    counts = collections.Counter()
    excluded, conflicts, near_rows, unknown_types = [], [], [], collections.Counter()
    source_counts = {}
    prov_counts = collections.Counter()
    seen_ids = set()
    tab_hashes = {}
    for k, (kind, tab, th, en, unit, name_f, en_f) in enumerate(KINDS):
        rows = tabs[tab]
        source_counts[kind] = len(rows)
        tab_hashes[tab] = tab_sha(rows)
        for r in rows:
            key = clean(r['citymeter_id'])
            if not key:
                sys.exit(f'{tab}: a row without citymeter_id')
            if key in seen_ids:
                sys.exit(f'{tab}: citymeter_id {key} appears twice across the three tabs')
            seen_ids.add(key)
            name = clean(r[name_f])
            p = by_uuid.get(clean(r['province_uuid']))
            if not p or p['code'] != clean(r['province_code']):
                sys.exit(f'{tab}: {key} province {r["province_uuid"]} / {r["province_code"]} is not a production province')
            # The source's own totals (12_PROVINCES) count every source row, test records included.
            prov_counts[(kind, p['id'])] += 1
            if TEST_NAME.search(name):
                excluded.append({'kind': kind, 'id': key, 'name': name, 'province': p['id'], 'reason': 'system test record of the source (its own name says so)'})
                continue
            lat, lon = fnum(r['latitude_source']), fnum(r['longitude_source'])
            if lat is None or lon is None or not (5 <= lat <= 21 and 97 <= lon <= 106):
                lat = lon = None
                counts[f'{kind}.noPoint'] += 1
            # Group and type
            if kind == 'attraction':
                gi = group_index.get((kind, clean(r['category_name_th'])))
                if gi is None:
                    sys.exit(f'{tab}: unknown category {r["category_name_th"]!r}')
                ti = type_index.get(clean(r['type_name_th']), -1)
                ct = 0
            elif kind == 'activity':
                gi = group_index.get((kind, clean(r['event_type_name_th'])))
                if gi is None:
                    sys.exit(f'{tab}: unknown event type {r["event_type_name_th"]!r}')
                ti, ct = -1, 0
            else:
                gi, ti, ct = group_index[('community', 'community')], -1, 0
                for word in [clean(x) for x in (r.get('community_type') or '').split(',') if clean(x)]:
                    if word in ctype_bit:
                        ct |= ctype_bit[word]
                    else:
                        unknown_types[word] += 1
            # District
            admin, district = 'province', ''
            if lat is not None:
                _, did = locator.find(lon, lat, [p['id']])
                if did:
                    admin, district = 'point', did
                else:
                    other, did2 = locator.find(lon, lat, [q['id'] for q in provinces if q['id'] != p['id']])
                    if did2:
                        admin = 'conflict'
                        conflicts.append({'kind': kind, 'id': key, 'name': name, 'province': p['id'], 'pointIn': other, 'pointDistrict': did2})
                    else:
                        near, m = locator.nearest(lon, lat, p['id'], NEAR_M)
                        if near:
                            admin, district = 'near', near
                            near_rows.append({'kind': kind, 'id': key, 'name': name, 'district': near, 'm': round(m)})
            if district and district not in index_ids:
                sys.exit(f'{tab}: district {district} is not in the area index')
            counts[f'{kind}.{admin}'] += 1
            # Dates and place text
            start = end = ''
            place = -1
            if kind == 'activity':
                start, end = iso_date(r.get('start_date_source')), iso_date(r.get('end_date_source'))
                text = place_text(r.get('place_detail_source'), counts)
                place = intern(texts, text_index, text) if text else -1
                if start and end and end < start:
                    counts['activity.endBeforeStart'] += 1
            elif kind == 'community':
                text = place_text(r.get('spatial_source'), counts)
                place = intern(texts, text_index, text) if text else -1
                if not clean(r.get('community_type')):
                    counts['community.typeMissing'] += 1
            # Rail
            rail = rail2 = -1
            rail_m = rail2_m = -1
            if lat is not None:
                st, d = grid_op.nearest(lat, lon, RAIL_MAX_M)
                if st:
                    rail, rail_m = st['i'], round(d)
                st, d = grid_cx.nearest(lat, lon, RAIL_MAX_M)
                if st:
                    rail2, rail2_m = st['i'], round(d)
            cols['key'].append(key)
            cols['kind'].append(k)
            cols['name'].append(name)
            cols['nameEn'].append(english(r.get(en_f, '')) if en_f else '')
            cols['group'].append(gi)
            cols['type'].append(ti)
            cols['ctype'].append(ct)
            cols['province'].append(intern(prov_list, prov_index, p['id']))
            cols['district'].append(intern(dist_list, dist_index, district) if district else -1)
            cols['admin'].append(admin_vocab.index(admin))
            cols['lat'].append(round(lat, 6) if lat is not None else None)
            cols['lon'].append(round(lon, 6) if lon is not None else None)
            cols['start'].append(start)
            cols['end'].append(end)
            cols['place'].append(place)
            cols['rail'].append(rail)
            cols['railM'].append(rail_m)
            cols['rail2'].append(rail2)
            cols['rail2M'].append(rail2_m)

    if unknown_types:
        sys.exit(f'03_COMMUNITIES: community types outside the vocabulary: {dict(unknown_types)}')
    missing_en = [t for t in types if t not in TYPE_EN]
    if missing_en:
        sys.exit(f'01_ATTRACTIONS: attraction types without an English label in TYPE_EN: {missing_en}')

    # ---------- checks: reconcile with the source's own province totals (12_PROVINCES) ----------
    field = {'attraction': 'attractions_count', 'activity': 'activities_count', 'community': 'communities_count'}
    recon = {'matched': 0, 'differ': []}
    for row in tabs['12_PROVINCES']:
        p = by_uuid.get(clean(row['province_uuid']))
        if not p:
            continue  # the national total row
        for kind, fname in field.items():
            listed = int(float(row[fname] or 0))
            found = prov_counts[(kind, p['id'])]
            if listed == found:
                recon['matched'] += 1
            else:
                recon['differ'].append({'province': p['id'], 'kind': kind, 'listed': listed, 'rows': found})
    if recon['differ']:
        sys.exit(f'12_PROVINCES does not reconcile with the rows: {recon["differ"][:5]}')

    # Same name at the same point (the source lists the record more than once) and rows sharing one point, per account.
    n = len(cols['key'])
    twin_groups = collections.defaultdict(list)
    point_groups = collections.defaultdict(list)
    for i in range(n):
        if cols['lat'][i] is None:
            continue
        point_groups[(cols['kind'][i], cols['lat'][i], cols['lon'][i])].append(i)
        # An activity repeats by round (the same event in another year at the same venue is another row): its twin
        # also shares the start date.
        twin_groups[(cols['kind'][i], name_key(cols['name'][i]), cols['lat'][i], cols['lon'][i], cols['start'][i])].append(i)
    twins = {}
    for g in twin_groups.values():
        if len(g) > 1:
            for i in g:
                twins[str(i)] = len(g)
    stacks = {}
    for g in point_groups.values():
        if len(g) > 1:
            for i in g:
                stacks[str(i)] = len(g)
    check_twins = collections.Counter()
    check_twin_rows = collections.Counter()
    for (kind, *_), g in twin_groups.items():
        if len(g) > 1:
            check_twins[KINDS[kind][0]] += 1
            check_twin_rows[KINDS[kind][0]] += len(g) - 1
    check_stacks = collections.Counter()
    for (kind, *_), g in point_groups.items():
        if len(g) > 1:
            check_stacks[KINDS[kind][0]] += len(g)

    today = a.read_on
    kinds_out = []
    for kind, tab, th, en, unit, *_ in KINDS:
        shown = sum(1 for k in cols['kind'] if KINDS[k][0] == kind)
        kinds_out.append({'id': kind, 'tab': tab, 'th': th, 'en': en, 'unit': unit, 'sourceRows': source_counts[kind], 'rows': shown,
                          'excluded': [e['id'] for e in excluded if e['kind'] == kind]})
    years = collections.Counter(s[:4] for s, k in zip(cols['start'], cols['kind']) if s and KINDS[k][0] == 'activity')
    meta = {
        'dataset': 'CityMETER Tourism',
        'datasetTh': 'แหล่งท่องเที่ยว กิจกรรม และชุมชนในประเทศไทย',
        'registryId': 'research.TH.tourism_supply',
        'registryRole': 'Location · TH',
        'sheetTitle': 'CityMETER Tourism Supply Thailand — Research Master',
        'sheetStatus': 'research_only',
        'researchRelease': '2026-11-27-r1',
        'exportSha256': export_sha,
        'tabSha256': tab_hashes,
        'readOn': today,
        'checkedOn': today,
        'builtOn': datetime.date.today().isoformat(),
        'production': {'page': 'https://landometer.com/v3/citymeter?d=tourism', 'code': 'tourism',
                       'note': 'The three tabs are the research team\'s full read-back of the tourism dataset of CityMETER production (Attraction, Activity and Community Supply), checked against the source for all 77 provinces on 2026-11-27.'},
        'rows': n,
        'kinds': kinds_out,
        'excluded': excluded,
        'counts': dict(sorted(counts.items())),
        'activityYears': dict(sorted(years.items())),
        'adminMethods': {
            'point': 'the point lies in a production district of the province the source lists the row under (display outline)',
            'near': f'the point lies outside every outline and a district of its own province is within {NEAR_M} m: that district',
            'province': 'province only',
            'conflict': 'the point lies in a district of another province: the row keeps its source province and no district',
        },
        'districts': 'CityMETER production base info (data/area-index.json) + district outlines of data/frames/{CODE}.json',
        'conflicts': conflicts,
        'near': near_rows,
        'reconciliation': {'tab': '12_PROVINCES', 'provinceKindPairs': recon['matched'], 'differ': recon['differ']},
        'context': {'rail': {'source': 'CityMETER · Transit (montri-th/transit)', 'commit': repo_commit(a.transit), 'file': 'data/transit.json',
                             'sha256': sha256_file(os.path.join(a.transit, 'data', 'transit.json')),
                             'release': (transit.get('meta') or {}).get('release', ''), 'asOf': (transit.get('meta') or {}).get('asOf', ''),
                             'rule': f'operating = on the operator roster of CityMETER · Transit; construction = a project station, not a service; straight-line distance from the row point to the station reference point, up to {RAIL_MAX_M} m'}},
        'checks': {
            'sameNameSamePoint': {'groups': dict(check_twins), 'extraRows': dict(check_twin_rows)},
            'rowsOnSharedPoints': dict(check_stacks),
            'activityEndBeforeStart': counts.get('activity.endBeforeStart', 0),
        },
        'excludedFields': ['province_uuid', 'latitude_source / longitude_source as text (published rounded to 6 decimals)', '04_POINT_DETAILS–16_YOLK_READINESS and the hidden research tabs (not read)'],
        'unit': {
            'attraction': 'one row of 01_ATTRACTIONS — an attraction record as CityMETER production lists it; not a census of places open to visitors',
            'activity': 'one row of 02_ACTIVITIES — an activity record with the dates the source gives (one round of an event); not an event that is still held',
            'community': 'one row of 03_COMMUNITIES — a community record; its point is the source reference point, not a surveyed location or a boundary',
        },
        'limits': [
            'Records are source records of CityMETER production, read back in full; whether a place is open, an event still held or a community still receives visitors is not checked here.',
            'The three accounts are different units (a place, a dated activity, a community) and are never added together.',
            'Several rows can share one point: activities held at one venue, communities placed at one reference point of their area.',
            'District membership comes from the point and the display outlines; the province is the source\'s.',
            'Distances are straight lines between reference points: not routes, travel times or catchments.',
        ],
    }
    data = {
        'meta': meta,
        'kinds': [{'id': k['id'], 'th': k['th'], 'en': k['en'], 'unit': k['unit']} for k in kinds_out],
        'groups': [{'id': g[0], 'kind': g[1], 'th': g[2], 'en': g[3], 'source': g[4]} for g in GROUPS],
        'types': [{'th': t, 'en': TYPE_EN.get(t, '')} for t in types],
        'communityTypes': [{'id': c[0], 'th': c[1], 'en': c[2]} for c in COMMUNITY_TYPES],
        'texts': texts,
        'stations': [{k: v for k, v in s.items() if k != 'i'} for s in stations],
        'provinces': prov_list,
        'districts': dist_list,
        'vocab': {'admin': admin_vocab},
        'twins': twins,
        'stacks': stacks,
        'cols': cols,
    }
    os.makedirs(os.path.dirname(a.out) or '.', exist_ok=True)
    with open(a.out, 'w', encoding='utf-8') as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(',', ':'))
    report = {
        'builtOn': meta['builtOn'], 'readOn': today, 'exportSha256': export_sha, 'rows': n,
        'kinds': kinds_out, 'counts': meta['counts'], 'excluded': excluded, 'conflicts': conflicts, 'near': near_rows,
        'reconciliation': meta['reconciliation'], 'checks': meta['checks'], 'activityYears': meta['activityYears'],
        'stations': {'operating': sum(1 for s in stations if s['status'] == 'operating'), 'construction': sum(1 for s in stations if s['status'] == 'construction')},
        'rail': {kind: sum(1 for i in range(n) if KINDS[cols['kind'][i]][0] == kind and cols['rail'][i] >= 0) for kind, *_ in KINDS},
        'districtsHolding': {kind: len({cols['district'][i] for i in range(n) if KINDS[cols['kind'][i]][0] == kind and cols['district'][i] >= 0}) for kind, *_ in KINDS},
        'output': {'file': a.out, 'bytes': os.path.getsize(a.out), 'sha256': sha256_file(a.out)},
    }
    with open(a.report, 'w', encoding='utf-8') as fh:
        json.dump(report, fh, ensure_ascii=False, indent=1)
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
