# CityMETER Tourist Destination — Implementation Plan (0.2.0; tasks of 0.1.x below)

ฉบับเครื่องอ่าน: `implementation-plan.json` (schema 1.5.0) · ฐานโค้ด: CityMETER Hotel 0.7.5 (montri-th/hotel @1cdd2e3) บน citymeter-shell 0.6.6

## สถาปัตยกรรม

Static site ไม่มี build step: `index.html` + import map (cache tag เดียว) → `js/app.js` · ข้อมูล `data/tourism.json` (แถวแบบคอลัมน์ + พจนานุกรม + meta) · ขอบเขต `data/area-index.json`, `data/frames/`, `data/provinces.geojson` · อาคาร `data/building-units/` (จาก CityMETER Hotel) · MapLibre GL 5.6.2 (unpkg, SRI) · OpenFreeMap

| โมดูล | หน้าที่ |
|---|---|
| `js/model.js` | ถอดข้อมูล สามชุด (`METRICS`) ตัวกรอง ยอด ปี ลิงก์ |
| `js/area-insight.js` | ข้อค้นพบแรกต่อชุด |
| `js/profile-model.js` · `js/panel.js` | โมเดลและหน้าตาของแผง รวม “รอบ ๆ 1 กม.” (`nearbyOf`) |
| `js/charts.js` · `js/chart-model.js` | กราฟสามมุมมอง |
| `js/map-layers.js` · `js/provinces.js` · `js/pins.js` · `js/labels.js` · `js/stations.js` | แผนที่ |
| `js/scales.js` · `js/cues.js` | สี LDS `count` และ series ของประเภท |
| `js/lang.js` · `js/lang-en.js` | ภาษาอังกฤษ |
| `js/shell/` | citymeter-shell (ไบต์เดียวกันทุกเดโม) |
| `scripts/build-data.py` | สร้าง `data/tourism.json` จาก export ของชีต |

## งาน

T01–T08 และ T10 เสร็จในรุ่นนี้ · T09 (เมนูชุดข้อมูลของทุกเดโม, shell 0.6.6) เปิด pull request ครบแล้ว รอเจ้าของอนุมัติก่อน merge เพราะการ merge คือ production

## Acceptance criteria

A1–A15 ใน `implementation-plan.json` ผลตรวจอยู่ใน `VERIFICATION.md`

## Backlog

B1 หมวดของแหล่งท่องเที่ยว/กิจกรรมใน production นับมากกว่าจำนวนรายการ · B2 ชั้น Demand ของ production คู่กับ supply โดยไม่ปนหน่วย · B3 หน่วยอาคารสำหรับพื้นที่ที่ไม่มีโรงแรม · B4 สถานที่จัดงานเป็น entity แทนจุดร่วม · B5 ยืนยันเงื่อนไขการเผยแพร่ซ้ำของต้นทาง (ททท., SAC)
