# CityMETER Tourist Destination — owner preferences

Set 2026-11-27 (release 0.1.0) on the owner request, VERBATIM except the private sheet link, which is not published: “จากที่เราทำ demo ของ CityMETER: Hotel มาแล้ว ใน https://montri-th.github.io/hotel ขอให้ทำแบบเดียวกันให้กับ CityMETER: Tourism แล้ว publish ที่ https://github.com/montri-th/tourism โดยใช้ข้อมูลจาก [the tourism research master] ใช้ point ทั้งจาก tab 01,02,03 update dataset registry sheet ด้วยนะ และพี่ช่วยสร้าง repo ใหม่ใน github (montri-th) ให้ด้วย”.

Renamed and extended 2026-12-12 (release 0.2.0) on the owner request, VERBATIM: “ปรับ
1) URL จาก tourism ไปเป็น touristdestination รวมทั้ง ส่วนอื่นๆในหน้าให้อธิบายไปในทางเดียวกัน จนถึง product statement
2) เพิ่มการอธิบาย ใน side panel ด้วย dataviz และ visual ต่างๆในลักษณะคล้ายกับ https://citymeter.pages.dev/commercialdistrict/ และ https://citymeter.pages.dev/shoppingcenter/?d=shoppingCenter ด้วยแต่เป็นในมุมของ tourist destination อย่างเหมาะสม ส่งเสริม user benefit ตาม product statement ของ tourist destination”. Until 0.1.4 this repository was montri-th/tourism and the page CityMETER Tourism; the history below keeps the names of its time.

Carried over from CityMETER · Hotel 0.7.5 (montri-th/hotel @1cdd2e3, citymeter-shell 0.6.5) where the same contract applies; Hotel's `AGENTS.md` holds the history of each rule (owner decisions 2026-11-01 to 2026-11-27). This file keeps the rules that bind this repository.

## Product

- One question (since 0.2.0, from the owner's rename to Tourist Destination; to be confirmed by the owner): “แหล่งท่องเที่ยวอยู่ตรงไหน และรอบ ๆ พร้อมรับนักท่องเที่ยวแค่ไหน” (0.1.x asked “แหล่งท่องเที่ยวกระจุกอยู่ตรงไหน และรอบ ๆ มีกิจกรรมกับชุมชนอะไร”). The page answers where (district), what is around a destination (1, 3 and 5 km under the river rule) and how ready an area is against its peers — never visitors of a destination, popularity, ratings, revenue, opening status, whether an event is still held or whether a community receives visitors.
- The production dataset code stays `tourism` (`d=tourism`, the registry's `product_dataset_id`); the data file keeps its name `data/tourism.json`. Only the demo's name, repository and URL changed in 0.2.0.
- The panel's context (0.2.0, `js/context.js`, `data/context/`, `scripts/build-context.py`, `DATA_METHOD.md` §§ 12–15): readiness tiles with five-bar levels among 928 districts or 77 provinces; destinations × rooms in four groups at level 50, the same at every level; the activity calendar of the source's full years 2566–2568; group shares with the whole country's tick; «รอบแหล่งนี้» at 1, 3 and 5 km.
- Every demo counts round a place as Commercial District does (owner 2026-11-29): straight on the place's bank, across a barrier river through the nearest crossing, ferries not counted (`scripts/crossing/` byte for byte from montri-th/commercialdistrict@be4c6f2, the OpenStreetMap file it pinned). A `--draft` straight-line context is never published (`tests/context.test.js`).
- Guests a year below a province are a model (rooms × the province's guests per recorded room, MOTS Table 17.1 2567) and the page says “ประมาณ”; a province shows the ministry's own figures. Lodging without a room figure is unknown, never 0.
- Three accounts from the three tabs the owner named (01 attractions, 02 activities, 03 communities), read one at a time (`?m=`), default attractions; each is a count of its own records (แห่ง · รายการ · ชุมชน) and they are never added together. An activity row is one dated round as the source gives it.
- A community's point is the source's reference point of its area: no building camera, no building join, no Street View for it; the map fits the ground round the point.
- District membership is decided at build time from the point and the production outlines; the province is always the source's (`DATA_METHOD.md` §3). Missing is never zero; a district without a record of the account is a measured zero of a national dataset.
- The five source records that name themselves as system tests stay out and listed (`meta.excluded`); everything else the research master holds is published as rows, duplicates included, and reported (`DATA_METHOD.md` §9).

## Design (LDS 0.9.7 and the owner's standing rules)

- LDS 0.9.7 `standalone-0.9.7-r1` (SHA-256 d3085cbc…96) governs style; the Location Intelligence profile is read and not applied to a measure (a count of records is not a capacity). The full LDS library and the profile are never distributed here; `npm run check:lds -- --lds … --li …` binds the values.
- Colour scales always use the full 41 LDS samples (owner: “Color scale ขอให้ใช้ 41 scales ตาม LDS เสมอ”); the same HEX on both themes; no star glyph; no decorative bracket or coloured left rail.
- Secondary items (credits, counters, badges, banners, floating buttons) never cover content.
- Every demo is bilingual TH/EN (`js/lang.js`, `js/lang-en.js`; names from the data's own English only); run an English harvest (`window.__citymeterI18n.missing`) over every view before a release.
- Thai area units are ไร่ / ตร.กม., never hectares.
- No caveat lines on screen: exactness comes from names, numerators, denominators and the one provenance line per panel view (dataset · source · date · boundary + “วิธีนับ”).

## Discovery and dataset group

- Every page carries `<meta name="robots" content="noindex, nofollow">` (owner 2026-11-08: no search-engine indexing of the demos, developers may still build on them); no sitemap, no robots.txt block, no canonical to landometer.com. `tests/discovery-and-group.test.js` guards this.
- The panel eyebrow `CITYMETER · LOCATION` follows the dataset registry (`R01_DATASETS.dataset_group` of `research.TH.tourism_supply`, owner_confirmed_tourism_supply_location_2026-11-27). Change it only when the registry changes.
- The registry binds `research.TH.tourism_supply` to the production code `tourism` (`product_dataset_id`, written 2026-11-27 after the owner chose “ใส่ tourism (Recommended)”), the code this page writes as `d`; its row names this site and repository (`demo_web_url`, `demo_repository_url`).

## Shared shell

- `js/shell/` is citymeter-shell (0.6.6 since this release; `js/shell/manifest.json` names the version), the same bytes in every CityMETER demo. Never edit it in one repository: change it everywhere and rebuild the manifest from the bytes (`tests/shell.test.js`, the same file everywhere). 0.6.6 adds Tourism to the dataset picker (Location, with English); everything else is 0.6.5's bytes. Every demo of the family runs 0.6.6 since 2026-11-27 (17 repositories and the hub merged together after the owner chose “Merge ทั้งชุดและเผยแพร่ (Recommended)”), so every dataset picker on citymeter.pages.dev lists Tourism.
- Since release 0.1.2 (citymeter-shell 0.6.7; owner 2026-12-02, VERBATIM: “…ช่วยนำมาสร้าง web demo ในลักษณะเดียวกับ https://citymeter.pages.dev/commercialdistrict/ พร้อม publish / ให้ drilldown บนแผนที่ จาก ขอบเขตจังหวัด ไปยังระดับ อปท/แขวง ได้”) the dataset picker lists Administrative Area (Location by the owner's answer of 2026-12-02 — the dataset registry row `research.TH.local-administrative-organizations` has no dataset_group yet — with English; montri-th/administrativearea: the 77 provinces drilled down to 7,774 local governments and Bangkok's 180 khwaeng), so the picker on this page matches the 20 demos of the hub. 0.6.7 differs from 0.6.6 only in `js/shell/datasets.js`, its manifest and `tests/shell.test.js` (Administrative Area carries the same bytes since its 0.1.0 of 2026-12-02); nothing else changes here.
- Since release 0.1.3 (citymeter-shell 0.6.8; owner 2026-12-04, VERBATIM: “ช่วยทำ web ลักษณะ รูปแบบ เดียวกับที่พี่ทำให้ Transit ที่ https://citymeter.pages.dev/transit/ แต่รอบนี้จะเป็นสำหรับ Road แทน publish ที่ https://citymeter.pages.dev/road/ …”) the dataset picker lists Road (Living, as the dataset registry groups `research.TH.road` — group review status proposed, read 2026-12-04 — with English; montri-th/road: Thailand's public roads by type, the traffic volumes the highway agencies report and who maintains them), so the picker on this page matches the 21 demos of the hub. 0.6.8 differs from 0.6.7 only in `js/shell/datasets.js`, its manifest and `tests/shell.test.js` (Road carries the same bytes since its 0.1.0 of 2026-12-04); nothing else changes here.
- Since release 0.1.4 (citymeter-shell 0.6.9; owner 2026-12-09, VERBATIM: “…ขอให้ทำแบบเดียวกันให้กับ CityMETER: Optical shops แล้ว publish ที่ https://github.com/montri-th/opticalshops และ https://citymeter.pages.dev/opticalshops …”) the dataset picker lists Optical Shops (Location, as the dataset registry groups `research.TH.optical`, read 2026-12-09, with English; montri-th/opticalshops: Thailand's optical-shop brands and their branches by neighbourhood, shopping center and province, opening on the three neighbourhoods with the most brands), so the picker on this page matches the 22 demos of the hub. 0.6.9 differs from 0.6.8 only in `js/shell/datasets.js`, its manifest and `tests/shell.test.js` (Optical Shops carries the same bytes since its 0.1.0 of 2026-12-09); nothing else changes here.
- Since release 0.2.0 (citymeter-shell 0.6.10; owner 2026-12-12, VERBATIM: “ปรับ 1) URL จาก tourism ไปเป็น touristdestination …”) the dataset picker lists this demo as Tourist Destination at `touristdestination` (Location, the same dataset registry row `research.TH.tourism_supply`, with English), in every demo of the family at once (the family sync of 2026-12-12: 20 repositories, the hub and the Pages deploy, which redirects `/tourism/` here). 0.6.10 differs from 0.6.9 only in `js/shell/datasets.js`, its manifest and `tests/shell.test.js`.
- Adding, moving or renaming a demo goes through the family sync (skill `citymeter-demo-family-sync`): the picker in every repository, the hub (montri-th/CityMETER `demos/`), the Pages deploy (montri-th/citymeter-pages-deploy) and the showcase, one owner approval for the set; merging to `main` is production.

## Release and publication

- Releases bump one cache tag `?v=YYYYMMDD-rN` on every entry in `index.html` and, through the import map, on every ES module, together with `package.json` version, `design-intent.json` and the handoff JSON `productVersion` (`tests/release.test.js`). A new module must be added to the import map.
- Never commit the research sheet or its export, private Drive/Sheet URLs, credentials, the full LDS library or the Location Intelligence profile; never put Landometer prices, contracts, proposals or pipeline in this repository. Map links inside the source's venue texts are not published.
- Local renders are not proof of a live release: run `npm run verify:live` and walk the live site (Thai and English, desktop and 393 px) before calling a release done.

## Waiting for the owner (2026-11-27)

- Confirm the G0 question above (drafted from the owner's request).
- Rights: the research master records the three production read-backs as `review_required`; the owner asked to publish. The repository is public and the page noindex; keep or withdraw is the owner's call.
- Production's category mix counts more category memberships than records; the research master carries one category per record (`DATA_METHOD.md` §2).
