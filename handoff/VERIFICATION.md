# CityMETER Tourist Destination — verification

## 0.2.0 and 0.2.1 · 12 ธ.ค. 2569 (Tourist Destination)

Release 0.2.0 (merge `a89b500`, cache tag `?v=20261212-r1`, citymeter-shell 0.6.10) and 0.2.1 (the English announcement of
the radius switch, cache tag `?v=20261212-r2`). The repository was renamed montri-th/tourism → montri-th/touristdestination
by the owner in GitHub settings at 11:55 (the session may not change repository settings).

- **Unit tests:** `npm test` 175 pass, 0 fail (`tests/context.test.js` 6 tests: the published context names its crossing cache,
  928 districts and 77 provinces with a level for every measure, modelled guests add up to the ministry in every province,
  every record once with counts that never fall as the radius grows, the calendar's months, the views' words and unknowns).
- **River rule:** `thailand-261124.osm.pbf` read from the owner's Downloads (SHA-256 `62b496bf…12d24`, 330,871,226 bytes);
  `scripts/crossing/rivers.py` wrote the cache SHA-256 `cd1e1442…69fc`, the very cache Commercial District records
  (`data/around.json` `meta.crossing.cacheSha256`): 1,277 named ways, 42 gaps, 29 mouths, 3,264 crossings (ferries 90 not
  counted). Wat Arun at 1 km: Wat Pho across the Chao Phraya is left out (29 places dropped, 4 counted through a crossing).
- **Local walk (headless Chrome, draft and final data):** Thai and English — the country, Bangkok, Chiang Mai, Mueang Chiang
  Mai, Wat Arun, Doi Suthep, an activity, a community: `__citymeterI18n.missing` empty; the calendar table and every context
  section keep the panel's width (the family table's 820 px minimum overridden).
- **Live, citymeter.pages.dev** (deploy run 48933655221, deployment `93ec77e8`): 138 / 138 live checks passed; demo family
  check (live; pass) — touristdestination `a89b500`, shell 0.6.10, 22 demos; `_redirects` uploaded:
  `/tourism/?d=tourism&at=CMI` opened `/touristdestination/?d=tourism&at=CMI` (query kept). Chiang Mai (Thai): readiness
  tiles with the ministry's 2567 figures and levels among 77 provinces, the finding “เชียงใหม่ อยู่กลุ่ม “แหล่งมาก ห้องพักมาก”
  (32 จาก 77 จังหวัด)”, the provenance line with CityMETER Hotel and the ministry's table. Wat Arun (English): six tiles at
  3 km and at 1 km, the Chao Phraya note, the nearby list at 1 km under the rule (20 other attractions). Phone width (393 ×
  740 iframe on the same origin): a destination, a district, Bangkok in English and an activity — no context section wider
  than the panel, missing empty but for “รัศมี 1 กม.” (the radius announcement), fixed in 0.2.1.
- **GitHub Pages:** montri-th.github.io/touristdestination/ deployed `a89b500` (success, 04:55 UTC).

## 0.1.1 · 27 พ.ย. 2569

Release 0.1.1 · 27 พ.ย. 2569 (0.1.0 the same day, commit `6509d49`) · research master read 2026-11-27 (export SHA-256 `c43868f3…1411ef`) · cache tag `?v=20261127-r2` · citymeter-shell 0.6.6.

Each section says what was checked, where and with what result. Local results are not proof of the live site; §5 holds the live checks.

## 1. Unit tests on the real data — 169 pass, 0 fail

`npm test` (Node 22, `node --test tests/*.test.js`): data (13 — rows per tab, the five test records, the 231-pair reconciliation, membership, points, groups and types, dates, shared points, rail distances, publication hygiene incl. no link inside venue texts, boundaries and receipts, search), insight (7 — the three first findings, ties and spread, filters, EVID-05 states, the 41-sample ramp closed by the maximum, province frames), views (14 — one provenance line per view per account, no caveat or claim words on screen, the Aha texts, district/station/record panels, around 1 km, dates, missing stays missing, charts, breadcrumb, cues, list order, Google actions, filter chips), labels, pins, scales, release (one cache tag and import map, one product version, hygiene, the handoff schema), shell (37, citymeter-shell 0.6.6 hashes and the Location list with Tourism), and the shared map modules (camera, massing, building join and units, terrain, x-ray, MVT, MapLibre guard).

## 2. LDS parity — 124 ok, 0 failed

`node scripts/check-lds-parity.mjs --lds Landometer-Design-System-v0.9.7.md --li Location-Intelligence-Profile-for-LDS-v0.9.7.md`: base file SHA-256 `d3085cbc…96` (from the Project), profile SHA-256 `5d485604…3c` (montri-th/landometer `deployment/v0.9.7/normative/`, the same hash the Project names); the `count` LUT, anchors, scaleVersion and classes on both themes, `li.supply` (kept for parity only), foundation and map roles, data states, series 1–10 and the cue order all equal the source. The files are not in the repository.

## 3. Rendered checks (local)

Playwright with Google Chrome, the page served from the repository, MapLibre GL 5.6.2 from the npm package (the same bytes unpkg serves; the page's Subresource Integrity check passed), OpenFreeMap answered by a stub TileJSON with empty tiles (no basemap, no OSM buildings or terrain in this harness).

- Views walked in Thai and English: overview of each account; a district (เขตพระนคร; อำเภอเมืองเชียงใหม่ for activities and communities); a province (`?at=CMI`); stations (สยาม, อโศก); a record of each account (an attraction with a rail station, a source duplicate, the point in another province; an activity at a shared venue; a community on a shared reference point); the chart tray in all three views per account; the table per account; filters (group, type, year, province); an empty search.
- English harvest: `window.__citymeterI18n.missing` is empty on every view above after the fixes of this release (the tied outside finding read Thai before the pattern order was fixed; the community unit read “Community” before the group label stopped overriding page words).
- Widths and themes: 1440 × 900 Thai light and dark, English light; 393 × 740 Thai light, English light and dark. The phone dock (finding + account switch + legend) fits one row; no secondary item covers the panel or the finding.

## 4. Production (Claude in Chrome, 2026-11-27)

https://landometer.com/v3/citymeter?d=tourism opens the Tourism dataset (Demand layer first). Supply › Attraction: 8,458 attractions (“TAT-listed”), Bangkok 626, Chiang Mai 538, Chiang Rai 254 · Activity: 6,380 activities (“TAT-listed”), Chiang Mai 812 · Community: 2,016 communities (“SAC-listed”), Chiang Mai 259. These equal the research master before the five test records are left out. Production's category mixes sum to more than the records (attractions 4,277 + 2,629 + 1,668 = 8,574); the research master carries one category per record (`DATA_METHOD.md` §2).

## 5. Live

GitHub Pages from `main` / root, enabled 2026-11-27 in the repository settings (the GitHub API path for Pages is not open to this session's proxy).

- **0.1.0 (`6509d49`):** `npm run verify:live` — 256 published files and `/` equal the repository bytes (256 ok, 0 failed). Walk in Claude in Chrome (the owner's Chrome, dark theme, real basemap): the first finding as in §1; an attraction (พิพิธภัณฑ์วัดพระศรีรัตนศาสดาราม) opens the two-point building view on the CityMETER Building V4 building under its pin (“อาคารที่หมุดอยู่”, x-ray), around 1 km, terrain 13 m; an activity at Central Festival Chiang Mai opens the mall's building with its 59 rounds in local slots (“อีก 113 รายการในอาคารนี้”); a community (กุฎีขาว, English) fits the ground round its reference point with no building view and no Street View; the dataset picker lists Tourism under Location; 393 × 740 frames on the same origin (`?lean=phone`, English attractions and Thai activities) keep the finding, the account switch and the legend in one dock above the credits. One string was left Thai on an English page — the buildings credit of the map (“| อาคาร:”); 0.1.1 translates it.
- **0.1.1 (`08d2f74`):** `npm run verify:live` — 256 ok, 0 failed. The English page of the same attraction loads `?v=20261127-r2`, its map credit reads “Administrative boundaries: CityMETER | Buildings: CityMETER Building V4 | OpenFreeMap © OpenMapTiles Data from OpenStreetMap”, and `window.__citymeterI18n.missing` is empty.
- **citymeter.pages.dev (2026-11-27):** the family sync (citymeter-shell 0.6.6 in 17 demo repositories, hub montri-th/CityMETER#38, deploy montri-th/citymeter-pages-deploy#11), merged after the owner chose “Merge ทั้งชุดและเผยแพร่ (Recommended)”, was published by workflow run 45955533215: 14,512 files assembled, 120 / 120 live checks, and the live family check found 19 demos on 0.6.6 with 19 items in every menu. `/release.json` names Tourism 0.1.1 at `9007feb` (cache `20261127-r2`). In Claude in Chrome the dataset menus of Hotel (Thai, `BKK/D/1039`), Restaurants (English, `BKK/D/1007`), School (Thai, `CBI`) and Government Office (English, a 393 px frame) list Tourism under Location and open it at the same area; the English pages report `window.__citymeterI18n.missing` empty.

## 6. Not verified

- The real basemap, OSM buildings and terrain tiles in the local harness (stubbed); they are checked on the live site only.
- Safari, iOS and Android devices, screen readers.
- Whether a place is open, an event still held or a community receiving visitors (out of scope of the data).
