# CityMETER · Tourist Destination — data and method

How `data/tourism.json` and `data/context/` are built, what one row and one figure mean, and what the demo never claims.
Every number below is a snapshot of release 0.2.0 (the rows of 0.1.0, built 2026-11-27 from the research master read
the same day; the context of 0.2.0, built 2026-12-12); the page computes the rest from the data at run time, so these
are fixtures, not constants. Release 0.2.0 renamed the demo from Tourism to Tourist Destination (owner 2026-12-12); the
rows are unchanged, so `data/tourism.json` keeps its name and its `meta.dataset` of the 2026-11-27 build.

## วิธีนับ — อ่านตัวเลขในหน้าอย่างไร

หน้าจอไม่มีคำเตือน (กติกาเดียวกับ CityMETER Hotel: ความแม่นมาจากชื่อ ตัวตั้ง ตัวหาร และบรรทัดที่มา) ทุกหน้าจบด้วยบรรทัดที่มาและลิงก์ “วิธีนับ” มาที่นี่ ขอบเขตของตัวเลขอยู่ตรงนี้ที่เดียว

- **สามชุด อ่านทีละชุด ไม่รวมกัน:** หน่วยต่างกัน — สถานที่ รอบของงาน และชุมชน หน้าเว็บไม่มีตัวเลขใดที่บวกสามชุดเข้าด้วยกัน
- **แหล่งท่องเที่ยว (แห่ง)** = หนึ่งแถวของแท็บ `01_ATTRACTIONS` คือรายการแหล่งท่องเที่ยวตามที่ CityMETER production บันทึก (หน้า production ระบุว่าเป็นรายการของ ททท.) ไม่ได้ตรวจว่ายังเปิดให้เข้าชม ไม่ใช่สำมะโนสถานที่ท่องเที่ยว
- **กิจกรรม (รายการ)** = หนึ่งแถวของแท็บ `02_ACTIVITIES` คือหนึ่งรอบของกิจกรรมตามวันที่ในแหล่ง งานเดียวกันที่จัดสองปีจึงเป็นสองรายการ วันที่อยู่ระหว่าง พ.ศ. 2565–2570 ไม่ได้ตรวจว่ายังจัดอยู่ และไม่ใช่จำนวนผู้ร่วมงาน
- **ชุมชน (ชุมชน)** = หนึ่งแถวของแท็บ `03_COMMUNITIES` (หน้า production ระบุว่าเป็นรายการของ SAC) จุดของชุมชนคือจุดอ้างอิงของพื้นที่ตามแหล่ง หลายชุมชนใช้จุดเดียวกันได้ ไม่ใช่ตำแหน่งที่สำรวจหรือขอบเขตชุมชน และไม่ได้ตรวจว่ายังรับนักท่องเที่ยว
- **เขต/อำเภอ** = เขต/อำเภอของ CityMETER production ที่จุดของรายการตกอยู่ จังหวัดเป็นของแหล่งเสมอ (§3)
- **ระยะ** = เส้นตรงระหว่างจุด ไม่ใช่เส้นทาง เวลาเดินทาง หรือพื้นที่ให้บริการ
- **0** ในพื้นที่ = แหล่งไม่มีรายการของชุดนั้นในพื้นที่นั้น (measured zero ของชุดข้อมูลระดับประเทศ) ไม่ได้แปลว่าไม่มีสถานที่ท่องเที่ยวจริง
- **ระดับ** = ตำแหน่งเทียบกลุ่ม (เปอร์เซ็นไทล์กลางอันดับ 0–100) ในกลุ่มที่บอกไว้: 928 เขต/อำเภอ · 77 จังหวัด · ทุกรายการชนิดเดียวกัน แท่งห้าขั้น = 0–19 · 20–39 · 40–59 · 60–79 · 80–100 ค่า 0 ไม่มีระดับ (§12)
- **ห้องพัก** = ห้องที่ CityMETER Hotel บันทึก ไม่ใช่ห้องว่างต่อคืน ที่พักที่ไม่มีตัวเลขห้องทำให้ห้องเป็น “ไม่ทราบ” ไม่ใช่ 0 (§12)
- **ผู้เข้าพักต่อปี (ประมาณ)** = แบบจำลอง: ห้องของแต่ละที่พัก × ผู้เข้าพักต่อห้องของจังหวัดนั้น (กระทรวงการท่องเที่ยวและกีฬา ปี 2567) ไม่ใช่การนับคน ระดับจังหวัดแสดงตัวเลขของกระทรวงตรง ๆ (§12)
- **รอบแหล่งนี้** = สิ่งที่อยู่ใน 1, 3 และ 5 กม. ฝั่งเดียวกันวัดระยะตรง อีกฝั่งแม่น้ำวัดผ่านสะพาน อุโมงค์ สะพานคนเดิน หรือรถไฟฟ้าที่ข้ามจริง ไม่นับเรือข้ามฟาก (§13)
- **แหล่งมาก ห้องพักน้อย** = ระดับแหล่งท่องเที่ยวตั้งแต่ 50 และระดับห้องพักต่ำกว่า 50 ในกลุ่มเดียวกัน เป็นตำแหน่งเทียบกลุ่ม ไม่ใช่หลักฐานว่าความต้องการเกินห้อง (§14)
- **เดือนคึก / เงียบ** = เดือนที่ต้นทางมีรายการกิจกรรมมาก / น้อยที่สุดในปี 2566–2568 ไม่ใช่เดือนที่นักท่องเที่ยวมาก / น้อย (§15)

## 1. Sources

| What | Where | Used for |
|---|---|---|
| Tourism research master (`CityMETER Tourism Supply Thailand — Research Master`, release `2026-11-27-r1`), tabs `01_ATTRACTIONS`, `02_ACTIVITIES`, `03_COMMUNITIES`, `12_PROVINCES` | private Google Sheet of the research team, exported as .xlsx on 2026-11-27 (SHA-256 `meta.exportSha256`, one hash per tab in `meta.tabSha256`); never published | every row; the province totals reconciliation |
| The same three accounts in CityMETER production (`tourism` dataset, Supply layer: Attraction, Activity, Community Supply) | https://landometer.com/v3/citymeter?d=tourism · the sheet's `11_SOURCES` rows `CITYMETER-*-PROD` record a full read-back of all 77 provinces on 2026-11-27 (`full_source_readback_verified`) | what the rows are; the production totals (8,458 · 6,380 · 2,016) |
| District and province frames of CityMETER production | `data/area-index.json`, `data/frames/{CODE}.json`, `data/provinces.geojson`, receipts in `data/boundary-receipts.json` (the build of CityMETER · Hotel, read 2026-11-01) | membership, map, breadcrumb |
| CityMETER · Transit rail stations | montri-th/transit `data/transit.json`, release `transit-data-2026-10-31-r1`, commit and hash in `meta.context.rail` | nearest operating and construction station |
| Building sources per area | `data/building-units/` from the CityMETER · Hotel build (`meta.reusedFrom`) | which buildings the map draws |

Observed on the production page (2026-11-27): Tourism › Supply › Attraction reads 8,458 attractions and calls them
TAT-listed; Activity reads 6,380 activities (TAT-listed); Community reads 2,016 communities (SAC-listed). The province
totals of the three tabs equal production's (Bangkok 626 attractions; Chiang Mai 538 attractions, 812 activities, 259
communities), and `12_PROVINCES` reconciles with the rows for all 231 province × account pairs (`meta.reconciliation`).

## 2. One row, three accounts

- A row is one record of one account; `cols.kind` says which. The page reads one account at a time (`?m=`), default
  attractions. Every figure on screen counts records of that account (`js/model.js#METRICS`): แห่ง, รายการ, ชุมชน.
- Five source rows whose own names say they are system tests (“ทดสอบเพิ่มแหล่งท่องเที่ยวด้วย API”, “ทดสอบ TEST ลอยกระทง”)
  are left out and listed with their ids in `meta.excluded`: four attractions (one in Chiang Mai, three in Chiang Rai)
  and one activity (Khon Kaen). Production counts them; the reconciliation counts them as production does.
- Groups are the source's categories, one per row (`groups[]`, short Thai and English labels of this product, the
  source label in `source`): attractions 3 (nature 2,529 · history and culture 4,265 · recreation and special interest
  1,660), activities 7, communities 1. Attraction types: the source's 53 `type_name_th` values (`types[]`, English
  labels of this product). Community types: the source's comma list in `community_type`, six values; a community can
  carry several (`ctype` is a bit mask); 3 communities carry none (`meta.counts['community.typeMissing']`).
- Production's “category mix” panels count more category memberships than records (attractions 8,574 for 8,458 records;
  activities likewise), so a record can be in more than one category there. The research master carries one category
  per row, and the page counts each record once by that category: its group bars do not reproduce production's mix.
  Reported to the owner; not patched.
- Activities: `start` and `end` are the source's dates (ISO); the year filter is the year of `start` (CE in the address,
  พ.ศ. on screen). Two rows end before they start (§9); they are shown as written.

## 3. District membership (build time, never re-assigned on screen)

The source gives a province and a point, no district. The build places each point (`scripts/build-data.py#Locator`):

| `admin` | Rule | Rows |
|---|---|---|
| `point` | the point lies inside a production district of the province the source lists the row under | 8,448 attractions · 6,372 activities · 2,016 communities |
| `near` | the point lies outside every outline (a coast, an island, a river edge) and a district of its own province is within 1.5 km: that district | 4 attractions · 7 activities (0–13 m) |
| `conflict` | the point lies in a district of another province: the row keeps its source province and no district | 2 attractions |
| `province` | no district can be read | 0 |

The two conflicts (`meta.conflicts`): ห้วยน้ำรู (listed under Mae Hong Son, point in Chiang Mai district 5020) and
ตลาดโรงคั่ว (บ้านไร่กาแฟ) (listed under Suphan Buri, point in Phra Nakhon Si Ayutthaya district 1409). They count in
their source province and in no district; their panel says so.

## 4. Points

Every row has the source's point (six decimals). Points are what the source gives: an attraction's point, an
activity's venue point, a community's reference point. Many rows share one point:

- activities held at one venue — the points whose rows name Chang International Circuit, Buri Ram (63 rows), Central
  Festival Chiang Mai (59), Central Chiang Mai Airport (51, and 22 at a second point of the same mall) and The Mall
  Korat (27); many rows there leave the venue text empty: 897 activity rows stand on points shared by ten or more rows.
  Mueang Chiang Mai's 654 activity rounds stand on 239 points.
- communities placed on one reference point of their area — up to 44 at one point in Mueang Songkhla and 42 in Mueang
  Yala: 1,254 community rows share a point (`meta.checks.rowsOnSharedPoints`).
- the same name at the same point (and, for activities, the same start date): 55 attraction groups (74 extra rows),
  26 activity groups (27), 71 community groups (78) (`meta.checks.sameNameSamePoint`). They stay rows, as production
  lists them; the record's panel says “ชื่อนี้ที่จุดนี้ในต้นทาง N …”.

The map draws every row as one symbol; rows on one point are spread into local slots on screen only (the coordinates
never change). A community's point is a reference point: the page opens no building camera, no building join and no
Street View for it, and fits the ground round the point instead.

## 5. Context (straight lines, build time)

- **Rail (CityMETER · Transit, release `transit-data-2026-10-31-r1`):** each row carries its nearest operating station
  within 2 km (`rail`, `railM`) and its nearest station under construction within 2 km (`rail2`, `rail2M`), straight
  line from the row's point to the station's reference point. “ใกล้รถไฟฟ้า” = within 500 m of an operating station.
  Stations under construction are never a service.
- **Around (page time):** a record's panel lists the records of every account within 1 km in a straight line, the
  nearest three of each (`js/profile-model.js#nearbyOf`), leaving out the records the river rule puts beyond 1 km
  (`data/context/around/{PROV}.json` `d1`, §13); records on the very same point are listed apart.
- **Hotel:** every district panel links the same district in CityMETER · Hotel (`?at={province}/D/{district}`). Since
  0.2.0 the context reads the Hotel data at build time (§12).

## 6. What the page computes

- The first finding (`js/area-insight.js`): the province with the most records of the account; its up to three
  districts with the most, never cutting a tie and never every district holding records; their share of the province's
  whole count (numerator and denominator on screen); the share within 500 m of an operating station there against the
  rest of the province (shown only where a station is near); the district with the most outside the province.
- District and province rankings, group, type, year and community-type bars, the district × group (or community type)
  matrix, the station radius list, the table: all counts of records of one account.
- Nothing of the above is estimated, weighted, interpolated or modelled. The context (§§ 12–15) adds one model, guests
  a year, always named “ประมาณ” on screen.

## 7. Colour and categorical rules

- Choropleth: LDS 0.9.7 `count` (41-sample LUT, `js/scales.js#COUNT_SCALE`), all 41 samples by rank among the measured
  nonzero values of the view (owner standing rule: “Color scale ขอให้ใช้ 41 scales ตาม LDS เสมอ”); a district without a
  record of the account is a measured zero (sample 0 + the zero outline). The same HEX on both themes.
- The Location Intelligence profile is read but not applied to a measure: a count of records is not a capacity (its own
  text for `li.supply`: a POI count is not capacity), so the base `count` family draws every account.
- Groups bind to the LDS categorical series by stable id (`js/cues.js#GROUP_SERIES`) with the series shape cue; no
  star (it would read as a rating). The accounts are never on the map together, so a series can serve two accounts.

## 7a. Names and terrain on the map

- Names near the middle of the view: one short name per record (the province name the map already says is dropped),
  ranked by nearness to the centre only — a record carries no size, popularity or rating, and none is invented.
- An English page reads the record's English name where the source gives one (`cols.nameEn`); otherwise the Thai name.
  The source's place texts (activity venues, community areas) stay as written. Map links pasted inside a venue text are
  not published (15 rows, `meta.counts['place.linkRemoved']`; the words that introduced them go with them).
- Terrain facts (ground elevation, relief, sea within a ring, OSM tree cover) describe the ground at an attraction's or
  an activity's point, never a view; they are not shown for a community's reference point.

## 7b. Buildings per area

The map draws, per local administration (Bangkok: per khet), CityMETER Building V4 where it holds at least 1.15 × the
OpenStreetMap buildings, else OpenStreetMap; OSM buildings mapped in parts are kept; CityMETER heights are model
estimates. The units are those the CityMETER · Hotel build evaluated (every unit holding a hotel with a point; Bangkok:
every khet), reused byte for byte (`data/building-units/index.json` → `meta.reusedFrom`); any other unit draws
OpenStreetMap. A record's building is the drawn building under its point or the nearest within 150 m — a camera choice,
not a claim that the record is in it.

## 8. Not published

- The research sheet, its export and every tab other than 01–03 and 12 (`04_POINT_DETAILS`–`16_YOLK_READINESS`, the
  review and research tabs are not read). Source URLs of the rows are not in the three tabs and are not published.
- `province_uuid`; the source's coordinates as text (published rounded to six decimals); map links inside venue texts.
- No phone number, e-mail, address field or contact appears in the data (`tests/data.test.js`).

## 9. Research follow-ups (reported, not patched in `data/`)

1. Five system test records in production (§2) — production counts them in its totals.
2. Two activities end before they start: งานสืบสานตำนานเกาะกูด (Trat; 2026-01-09 → 2023-01-11) and ประเพณีการกวนกระยาสารท
   ตลาดน้ำท่าคา ประจำปี 2566 (Samut Songkhram; 2023-10-14 → 2023-01-15).
3. Two attraction points fall in another province (§3).
4. Same-name records at one point (§4), e.g. วัดหลวงขุนวิน (Mae Wang, Chiang Mai) twelve times.
5. Three communities without a community type: ผาบ่อง (Mae Hong Son), บ้านตม (Chon Buri), นาเกลือบางแก้ว (Samut Songkhram).
6. Production's category mix counts more memberships than records (§2).
7. Rights: the sheet records the three production read-backs as `review_required`; upstream terms (TAT, SAC) are for the
   owner to confirm.

## 12. Readiness of districts and provinces (`data/context/areas.json`, 0.2.0)

Built by `scripts/build-context.py` (§10). Every district of the area index (928) and every province (77):

| Measure | Unit | Source and rule |
|---|---|---|
| `dest` · `act` · `com` | แห่ง · รายการ · ชุมชน | rows of `data/tourism.json` by their district and province (§3) |
| `hotels` · `rooms` | records · rooms | `montri-th/hotel@0e62d2e` `data/hotels.json` (release 0.7.9, checked 2026-11-08, SHA-256 `0d63ba36…ec107`): every lodging record by the district and province the Hotel build gave it; rooms = the recorded rooms of the records with a room figure (30,650 of 30,729; 1,033,157 rooms). A district with lodging but no room figure shows rooms as unknown, never 0 |
| `guests` | people a year | the model of Commercial District: each lodging record's rooms × its province's guests ÷ the province's recorded rooms. The guests are the Ministry of Tourism and Sports' Table 17.1, 2567 (as of 13 Jan 2568, published by the NSO; `scripts/context/mots-t17.1-2567.tsv`, the file Commercial District pins, SHA-256 `20ef47fd…d510`), checked: every region's provinces add up to its row and the regions with Bangkok to the kingdom (162,546,880 guests; 350,957,907 visitors). The build stops unless every province's modelled guests add up to the ministry's figure |
| `guestsMots` · `visitors` · `occ` | people · people · % | provinces only: the ministry's own guests, visitors and occupancy of 2567 |
| `rail` | stations | operating stations of CityMETER · Transit (`transit-data-2026-10-31-r1`, the same pin as §5) inside the district outlines of `data/frames/` |

**Levels:** for every measure, the mid-rank percentile 100 × (below + ½ equal) ÷ n among the peers (928 districts or 77
provinces); the page draws five bars (0–19 … 80–100) filled with the LDS `count` sample of the percentile and an
outline, and gives a zero no level.

## 13. Around a record — the river rule (`data/context/around/{PROV}.json`, 0.2.0)

For every record (all 16,849 have a point; 12,755 distinct points), what lies within 1, 3 and 5 km: other destinations,
activities and communities of `data/tourism.json` (the record itself not counted), lodging records, their recorded rooms
and modelled guests (§12), operating rail stations. Each count's level is the mid-rank percentile among the records of
the same kind (8,454 attractions · 6,379 activities · 2,016 communities).

**The river rule** (owner 2026-11-29: every demo counts as Commercial District does): on the record's bank the distance
is the straight line; a place across a barrier river is measured through the nearest crossing (record → crossing →
place, each leg a straight line, chained where a river forks), never less than the straight line. Barrier rivers and
crossings are Commercial District's (`scripts/crossing/rivers.py` and `banks.py`, byte for byte from
`montri-th/commercialdistrict@be4c6f2`; Shopping Center D70): `waterway=river` ways named แม่น้ำ…, with the gaps and
river mouths that rule closes; crossings are road bridges and tunnels of every class, footbridges and metro lines —
ferries not counted (`--crossing-kinds no-ferry`). The OpenStreetMap file is the one Commercial District pinned
(Geofabrik `thailand-261124.osm.pbf`, data to 2026-11-24, SHA-256 `62b496bf…12d24`); the cache built from it stays
outside the repository. The land is drawn on a 20 m raster round each point (±10 km).

Per record and radius the file also keeps `x`: [places across a river counted through a crossing, places within the
straight radius left out because the way round is longer], and `rv` the barrier rivers in the 5 km window; `d1` lists the
rows the rule puts beyond 1 km, which the nearby list (§5) leaves out. `cal`: the activities within 3 km under the
same rule, by calendar month (§15).

## 14. Destinations against rooms (0.2.0)

Four groups at level 50 on both axes — แหล่งมาก/น้อย × ห้องพักมาก/น้อย — the same at every level: a district or a
province (its destinations' level against its rooms' level among the peers of §12) and a destination (the level of the
other destinations within 3 km against the level of the rooms within 3 km, among the 8,454 attractions; the country's
attractions drawn as a 10 × 10 grid of counts). A group is a position among the peers of this dataset, not proof of
demand or of unmet demand. Snapshot: 119 of 928 districts and 7 of 77 provinces are แหล่งมาก ห้องพักน้อย.

## 15. Activities through the year (0.2.0)

An activity touches every calendar month from its start to its end (its start alone when the end is before it). The
calendar holds 2566–2568 (2023–2025): the source lists few activities after June 2569 (Jul–Dec 2569: 13, 4, 4, 5, 6, 7
starts; read 2026-11-27), so 2569 would read as quiet months that are only months not yet listed. Snapshot: 5,403
activities touch 2566–2568; by month 413 · 549 · 576 · 741 · 453 · 449 · 445 · 455 · 416 · 475 · 663 · 768 (Jan–Dec).
The busiest and quietest months are named under the bars; a quiet month is a month with few records in the source.

## 10. Rebuild

```sh
python3 -I scripts/build-data.py --sheet <research master .xlsx> --index data/area-index.json --frames data/frames \
  --transit <montri-th/transit checkout> --read-on YYYY-MM-DD --out data/tourism.json --report data/build-report.json
```

The build stops when `12_PROVINCES` does not reconcile, when a community type or an attraction type is outside the
vocabulary (or has no English label), or when a district is not in the area index. `npm test` then checks the rows
against the report.

The context (0.2.0, §§ 12–15) — the rivers cache from the pinned OpenStreetMap file outside the repository, then the
context files:

```sh
python3 -I scripts/crossing/rivers.py --osm <thailand-261124.osm.pbf> --out <rivers.pkl outside the repository>
python3 -I scripts/build-context.py --hotel <montri-th/hotel@0e62d2e data/hotels.json> --rivers <rivers.pkl> \
  --rivers-sha256 <its SHA-256> --crossing-kinds no-ferry
```

`--draft` writes straight-line counts for a look only; `tests/context.test.js` refuses them (a published file names its
crossing cache).
