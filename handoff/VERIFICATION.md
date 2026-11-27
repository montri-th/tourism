# CityMETER Tourism 0.1.1 — verification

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
