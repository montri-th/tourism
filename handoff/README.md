# CityMETER Tourist Destination — handoff (CityMETER Tourism until 0.1.4)

สำหรับนักพัฒนาที่รับงานต่อ เอกสารในโฟลเดอร์นี้มีสองรูปแบบที่ต้องตรงกัน: Markdown สำหรับคนอ่าน และ JSON (schema `handoff.schema.json` 1.5.0) สำหรับเครื่องตรวจ (`tests/release.test.js` ตรวจ schema และเลขรุ่น)

| ไฟล์ | อ่านเพื่อ |
|---|---|
| `../PRODUCT_STATEMENT.md` · `product-statement.json` | ผู้ใช้ ปัญหา คู่เทียบ กลยุทธ์ claim boundary และสมมติฐานที่ต้องทดสอบ |
| `PRODUCT_BRIEF.md` · `product-brief.json` | สัญญาของหน้าจอ: ข้อค้นพบแรก สามชุด สี บริบท รอบ ๆ 1 กม. แผง กราฟ กล้อง |
| `IMPLEMENTATION_PLAN.md` · `implementation-plan.json` | สถาปัตยกรรม โมดูล งาน acceptance criteria และ backlog |
| `VERIFICATION.md` | ผลตรวจของรุ่นนี้: tests, LDS parity, render, live attestation, live walk |
| `../DATA_METHOD.md` | ที่มาของทุกตัวเลข วิธีจับคู่เขต/อำเภอ บริบท สิ่งที่ไม่เผยแพร่ และงานวิจัยที่ต้องตามต่อ |
| `../AGENTS.md` | กติกาของเจ้าของที่ผูกกับ repository นี้ |

## ลำดับการทำงาน

1. แก้ข้อมูลในชีตวิจัยเท่านั้น แล้ว export `.xlsx` (ไม่ commit ไฟล์นี้)
2. `python3 -I scripts/build-data.py …` ตาม `DATA_METHOD.md` §10
3. `npm test` และ `npm run check:lds -- --lds <base> --li <profile>`
4. ขยับ `?v=YYYYMMDD-rN` ใน `index.html` + `package.json` + `design-intent.json` + handoff JSON
5. push `main` → GitHub Pages → `npm run handoff:manifest` → `npm run verify:live`
6. เดินเว็บจริงที่ 1440 และ 393 px ทั้งไทยและอังกฤษ ก่อนบอกว่าเสร็จ

## จุดที่ต้องระวัง

- สามชุดห้ามรวมกัน · กิจกรรมหนึ่งรายการ = หนึ่งรอบที่จัด · ระยะ = ระยะตรง · ไม่มีคำเตือนบนหน้าจอ ข้อจำกัดอยู่หลังลิงก์ “วิธีนับ” (DATA_METHOD.md)
- เขต/อำเภอของแถวมาจาก build (`row.admin`) ห้ามจับคู่ใหม่บนหน้าจอ จังหวัดเป็นของแหล่งเสมอ
- จุดของชุมชนเป็นจุดอ้างอิง: ไม่มีกล้องอาคาร ไม่ผูกอาคาร ไม่มี Street View
- `js/shell/` เป็นไบต์เดียวกันทุกเดโม แก้ที่เดียวไม่ได้ (`AGENTS.md` → Shared shell)
- MapLibre ล็อกที่ 5.6.2 พร้อม `js/shell/maplibre-guard.js` อย่าอัปเกรดโดยไม่ตรวจบั๊ก tile cover ซ้ำ
- ลำดับ layer มวลอาคาร x-ray สถานี และหมุด มีผลต่อมุมมองอาคาร อย่าสลับโดยไม่ทดสอบ
