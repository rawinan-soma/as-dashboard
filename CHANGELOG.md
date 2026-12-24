# Changelog

All notable changes to as-dashboard are listed here, newest first.

## Unreleased

### 2026-12-24 · [#PR65](https://github.com/rawinan-soma/as-dashboard/pull/PR65) · closes #65

**ภาษาไทย**

- ผลตรวจของผลิตผลทางการเกษตรมี layer ของตัวเองบนแผนที่แล้ว พร้อมไอคอนรวงข้าวสาลี อยู่ต่อจากตะกอนดิน และเปิดอยู่ตั้งแต่แรกเหมือน layer อื่น
- ผลิตผลทางการเกษตรคือข้าวและพืชอื่นที่คนกิน ไม่รวมปศุสัตว์และสัตว์น้ำ และระบบไม่รับข้าวเปลือก หมุดหนึ่งจุดคือจุดที่เก็บตัวอย่าง
- ผลแต่ละผลตัดสินด้วยเกณฑ์ของกลุ่มผลิตผลของตัวเอง ตามประกาศกระทรวงสาธารณสุข ฉบับที่ 414 คือ ข้าวขัดสี 0.2 mg/kg และข้าวกล้อง 0.35 mg/kg สำหรับสารหนูอนินทรีย์ และพืชอื่น 2 mg/kg สำหรับสารหนูรวม
- ผลสารหนูรวมของข้าวที่ถึงเกณฑ์แสดงเป็น "ต้องตรวจ inorganic" ไม่ใช่เกินเกณฑ์
- ประวัติของจุดบอกกลุ่มผลิตผล ชื่อผลิตผล และรูปแบบสารหนูของทุกผล และกราฟมีเส้นเกณฑ์หนึ่งเส้นต่อกลุ่มที่จุดนั้นมี
- แม่แบบนำเข้ามี sheet ใหม่สอง sheet คือ `agricultural_produce_site` และ `agricultural_produce` รวมเป็น sheet ข้อมูลสิบสี่ sheet พืชอื่นรับเฉพาะผล `total`
- ไฟล์จากแม่แบบเดิมที่มีแปด สิบ หรือสิบสอง sheet ยังนำเข้าได้ และไม่เปลี่ยนข้อมูลผลิตผลทางการเกษตร
- บันทึกการกระทำของผู้ดูแลแสดงชื่อไฟล์และชนิดข้อมูลที่ถูกแทนที่ครบทุกตัวอักษร โดยขึ้นบรรทัดใหม่เมื่อข้อความยาว
- มี migration ใหม่หนึ่งไฟล์ที่เพิ่มค่าใน enum สองตัว enum ใหม่หนึ่งตัว และคอลัมน์สองคอลัมน์ ไม่เปลี่ยนข้อมูลเดิม ผู้ดูแลเซิร์ฟเวอร์ต้องสำรองฐานข้อมูลก่อนอัปเกรดตามคู่มือ
- เอกสารผลิตภัณฑ์และเอกสารข้อกำหนดทั้งห้าฉบับ ทั้งฉบับไทยและอังกฤษ พร้อมแผนภาพ ระบุผลิตผลทางการเกษตรเป็นชนิดตัวอย่างที่เจ็ดแล้ว (OQ-59)

**English**

- Agricultural produce (ผลิตผลทางการเกษตร) results now have their own map layer with an ear of wheat icon. It comes after sediment and is on at the start, like every other layer.
- ผลิตผลทางการเกษตร is rice and other crops that people eat. It holds no livestock and no aquatic animals, and the system refuses unhusked rice. One pin is the point where the sample was collected.
- Each result is judged by the limit of its own produce group, from Ministry of Public Health announcement No. 414: 0.2 mg/kg of inorganic arsenic for polished rice, 0.35 mg/kg of inorganic arsenic for husked rice, and 2 mg/kg of total arsenic for other crops.
- A total arsenic result in rice that reaches the limit shows ต้องตรวจ inorganic, not เกินเกณฑ์.
- The history of a site gives the produce group, crop name and arsenic form of every result. The chart draws one limit line for each group the site holds.
- The import template has two new sheets, `agricultural_produce_site` and `agricultural_produce`. That makes fourteen data sheets. Other crops take `total` results only.
- Files made with the earlier eight-sheet, ten-sheet and twelve-sheet templates still import, and leave ผลิตผลทางการเกษตร data unchanged.
- The audit log now shows the whole file name and every replaced type. Long text wraps to a new line.
- One new migration adds a value to two enums, one new enum and two columns. It changes no existing data. The operator backs up the database before the upgrade, as the runbook says.
- The product document, the five specifications in Thai and English, and their diagrams now describe ผลิตผลทางการเกษตร as the seventh sample type (OQ-59).

### 2026-12-24 · [#70](https://github.com/rawinan-soma/as-dashboard/pull/70) · closes #64

**ภาษาไทย**

- ผลตรวจของน้ำดื่มมี layer ของตัวเองบนแผนที่แล้ว พร้อมไอคอนแก้วน้ำ อยู่ต่อจากระบบประปา และเปิดอยู่ตั้งแต่แรกเหมือน layer อื่น
- น้ำดื่มคือน้ำที่จัดไว้ให้ดื่มโดยเฉพาะ เช่น น้ำบรรจุขวด น้ำจากตู้หยอดเหรียญ หรือน้ำที่ผ่านเครื่องกรอง น้ำจากก๊อกประปาโดยตรงเป็นระบบประปา และน้ำที่เก็บจากแหล่งน้ำโดยตรงเป็นแหล่งน้ำ แม้มีคนดื่ม
- หมุดหนึ่งจุดคือจุดที่เก็บน้ำ ผลตั้งแต่ 0.01 mg/L ขึ้นไปเป็นเกินเกณฑ์ ตามเกณฑ์ของประกาศกระทรวงสาธารณสุข ฉบับที่ 462 ประกาศนี้ครอบคลุมน้ำในภาชนะบรรจุที่ปิดสนิท และ dashboard ใช้เกณฑ์นี้กับน้ำดื่มทั้งหมด
- แม่แบบนำเข้ามี sheet ใหม่สอง sheet คือ `drinking_water_site` และ `drinking_water` คอลัมน์เหมือนคู่ของแหล่งน้ำ รวมเป็น sheet ข้อมูลสิบสอง sheet และแม่แบบบอกว่าน้ำแบบไหนกรอกในชนิดใด
- การนำเข้าน้ำดื่มไม่แตะข้อมูลแหล่งน้ำและระบบประปา และกลับกัน แม้ใช้รหัสเดียวกัน
- ไฟล์จากแม่แบบเดิมที่มีแปดหรือสิบ sheet ยังนำเข้าได้ และไม่เปลี่ยนข้อมูลน้ำดื่ม
- มี migration ใหม่หนึ่งไฟล์ที่เพิ่มค่าใน enum สองตัว ไม่เปลี่ยนแถวเดิม ผู้ดูแลเซิร์ฟเวอร์ต้องสำรองฐานข้อมูลก่อนอัปเกรดตามคู่มือ
- เอกสารผลิตภัณฑ์และเอกสารข้อกำหนดทั้งห้าฉบับ ทั้งฉบับไทยและอังกฤษ พร้อมแผนภาพ ระบุน้ำดื่มเป็นชนิดตัวอย่างที่หกแล้ว (OQ-58)

**English**

- Drinking water (น้ำดื่ม) results now have their own map layer with a glass of water icon. It comes after ระบบประปา and is on at the start, like every other layer.
- น้ำดื่ม is water provided for drinking, such as bottled water, vending machine water or water from a filter. Water straight from a waterworks tap is ระบบประปา. Water taken straight from a source is แหล่งน้ำ, even if people drink it.
- One pin is the point where the water was collected. A result of 0.01 mg/L or more is เกินเกณฑ์. The limit comes from Ministry of Public Health announcement No. 462. That announcement covers water in sealed containers, and the dashboard uses its limit for all น้ำดื่ม.
- The import template has two new sheets, `drinking_water_site` and `drinking_water`, with the same columns as the water source pair. That makes twelve data sheets, and the template says which water goes where.
- Importing น้ำดื่ม does not touch แหล่งน้ำ or ระบบประปา data, and the reverse, even when they use the same code.
- Files made with the earlier eight-sheet and ten-sheet templates still import, and leave น้ำดื่ม data unchanged.
- One new migration adds a value to two enums. It changes no existing row. The operator backs up the database before the upgrade, as the runbook says.
- The product document, the five specifications in Thai and English, and their diagrams now describe น้ำดื่ม as the sixth sample type (OQ-58).

### 2026-12-24 · [#68](https://github.com/rawinan-soma/as-dashboard/pull/68) · closes #60

**ภาษาไทย**

- พิสูจน์แล้วว่าโครงการนำร่องอัปเกรดเป็นเวอร์ชันที่เพิ่มระบบประปาได้โดยข้อมูลไม่หาย: ทดสอบจาก image จริงที่เผยแพร่ไว้ (`sha-47e1cc9`) ตามขั้นตอนในคู่มือผู้ดูแลระบบ ด้วยข้อมูลสมมติ
- ทุกแถวในทุกตารางเหมือนเดิมหลังอัปเกรด session และรหัสผ่านเดิมยังใช้ได้ ไฟล์ต้นฉบับที่เก็บไว้ก่อนอัปเกรดดาวน์โหลดได้ตรงทุกไบต์และนำเข้าซ้ำได้ โดยข้อมูลระบบประปาไม่เปลี่ยน
- ไฟล์ขนาดสูงสุด 50,000 แถวที่มีระบบประปายังผ่านเป้าหมายเวลาเดิมทั้งใน Chromium และ Firefox: ตรวจไฟล์และนำเข้าอย่างละไม่เกิน 60 วินาที แผนที่ไม่เกิน 3 วินาที
- คู่มือผู้ดูแลระบบบอกเพิ่มว่าการย้อนกลับไปเวอร์ชันเก่าทำให้ข้อมูลที่เพิ่มหลังการสำรองหายไป และห้ามย้อนกลับโดยเขียน tag เก่าอย่างเดียว เพราะเมื่อมีการนำเข้าระบบประปาแล้ว หน้านำเข้าและหน้าบันทึกการกระทำของเวอร์ชันเก่าจะเปิดไม่ได้
- เพิ่มสคริปต์ `upgrade-check.sh` ใน verify skill สำหรับทดสอบการอัปเกรดและการย้อนกลับก่อน release ครั้งต่อไป
- โค้ดของแอปไม่เปลี่ยน

**English**

- The pilot can upgrade to the version that adds ระบบประปา without losing data. This was tested from the real published image (`sha-47e1cc9`), following the operator runbook, with made-up data.
- Every row in every table is the same after the upgrade. Earlier sessions and passwords still work. An original file stored before the upgrade downloads byte for byte and imports again, and ระบบประปา data stays as it was.
- The largest file, 50,000 rows with ระบบประปา in it, still meets the existing time targets in Chromium and Firefox: the check and the import within 60 seconds each, and the map within 3 seconds.
- The runbook now says that going back to the old version loses whatever was added after the backup. It also says not to go back by writing only the old tag: after a ระบบประปา import, the old version cannot open its Import and audit pages.
- A new script in the verify skill, `upgrade-check.sh`, tests the upgrade and the way back before the next release.
- The app's code does not change.

### 2026-12-24 · [#66](https://github.com/rawinan-soma/as-dashboard/pull/66) · closes #61

**ภาษาไทย**

- เอกสารผลิตภัณฑ์และเอกสารข้อกำหนดทั้งห้าฉบับ (PRD, SRS, TRD, App Flow, Backend Schema) ทั้งฉบับไทยและอังกฤษ ระบุระบบประปาเป็นชนิดตัวอย่างที่ห้าแล้ว: ห้า layer และ sheet ข้อมูลสิบ sheet
- เอกสารระบุว่าหนึ่งจุดคือหนึ่งระบบ น้ำดิบเป็นแหล่งน้ำ และเกณฑ์ 0.01 mg/L มาจากประกาศกรมอนามัย พ.ศ. 2569
- เอกสารบันทึกข้อเสียที่เจ้าของ repo ยอมรับ: ผลของวันเก็บที่ใหม่กว่าจากส่วนอื่นของระบบบังการเกินเกณฑ์ก่อนหน้าได้ ผลก่อนหน้ายังอยู่ในประวัติของระบบ (OQ-57, R12)
- แผนภาพ context, sitemap และขั้นตอนอ่านแผนที่ แก้ให้ตรงกัน
- `PRODUCT.md` บอกว่าไอคอนแสดงชนิดตัวอย่าง แทนรูปทรงของ marker ซึ่งเลิกใช้แล้ว
- การทำงานของระบบไม่เปลี่ยน ผู้ใช้และผู้ดูแลระบบไม่ต้องทำอะไร

**English**

- The product document and the five specifications (PRD, SRS, TRD, App Flow, Backend Schema), in Thai and English, now describe ระบบประปา as the fifth sample type: five layers and ten data sheets.
- They say that one site is one waterworks system, that raw water is แหล่งน้ำ, and that the 0.01 mg/L threshold comes from the Department of Health's 2569 announcement.
- They record a trade-off the repo owner accepts: a later result from another part of the system can hide an earlier exceedance. The earlier result stays in the system's history (OQ-57, R12).
- The context, sitemap and read-the-map diagrams match.
- `PRODUCT.md` says that an icon shows the sample type, instead of the marker shapes that are no longer used.
- The system's behaviour does not change. Users and operators have nothing to do.

### 2026-12-24 · [#63](https://github.com/rawinan-soma/as-dashboard/pull/63) · closes #59

**ภาษาไทย**

- ผลตรวจของระบบประปามี layer ของตัวเองบนแผนที่แล้ว พร้อมไอคอนก๊อกน้ำ อยู่ต่อจากแหล่งน้ำ และเปิดอยู่ตั้งแต่แรกเหมือน layer อื่น
- หมุดหนึ่งจุดคือหนึ่งระบบ ผลตั้งแต่ 0.01 mg/L ขึ้นไปเป็นเกินเกณฑ์ ตามประกาศกรมอนามัย พ.ศ. 2569 เปิดระบบหนึ่งเพื่อดูทุกผลพร้อมวันที่ได้
- แม่แบบนำเข้ามี sheet ใหม่สอง sheet คือ `water_supply_site` และ `water_supply` คอลัมน์เหมือนคู่ของแหล่งน้ำ กรอกเฉพาะน้ำที่ผ่านการผลิตแล้ว น้ำดิบให้กรอกเป็นแหล่งน้ำ
- การนำเข้าแหล่งน้ำไม่แตะข้อมูลระบบประปา และกลับกัน แม้ใช้รหัสเดียวกัน
- ไฟล์จากแม่แบบเดิมที่มีแปด sheet ยังนำเข้าได้ และไม่เปลี่ยนข้อมูลระบบประปา
- มี migration ใหม่หนึ่งไฟล์ที่เพิ่มค่าใน enum สองตัว ไม่เปลี่ยนแถวเดิม ผู้ดูแลเซิร์ฟเวอร์ต้องสำรองฐานข้อมูลก่อนอัปเกรดตามคู่มือ

**English**

- Results from waterworks (ระบบประปา) now have their own map layer with a faucet icon. It comes after แหล่งน้ำ and is on at the start, like every other layer.
- One pin is one waterworks system. A result of 0.01 mg/L or more is เกินเกณฑ์, following the Department of Health's 2569 announcement. Open a system to see every result with its date.
- The import template has two new sheets, `water_supply_site` and `water_supply`, with the same columns as the water source pair. Only treated water goes there. Raw water goes to แหล่งน้ำ.
- Importing แหล่งน้ำ does not touch ระบบประปา data, and the reverse, even when both use the same code.
- Files made with the earlier eight-sheet template still import, and leave ระบบประปา data unchanged.
- One new migration adds a value to two enums. It changes no existing row. The operator backs up the database before the upgrade, as the runbook says.

### 2026-12-24 · [#62](https://github.com/rawinan-soma/as-dashboard/pull/62) · closes #58

**ภาษาไทย**

- แผนที่โหลดข้อมูลของทุกชนิดตัวอย่างจากรายการเดียวในโค้ด แทนการเขียนชื่อทีละชนิด ชนิดที่เพิ่มใหม่จึงไม่หายไปจากแผนที่โดยไม่มีใครรู้
- มีการทดสอบที่ไม่ผ่านถ้าชนิดตัวอย่างใดหายไปจากข้อมูลแผนที่
- การทำงานของระบบไม่เปลี่ยน ผู้ใช้และผู้ดูแลระบบไม่ต้องทำอะไร

**English**

- The map now loads every sample type from one list in the code, instead of naming each type. A new type can no longer go missing from the map unnoticed.
- A test fails if any sample type is missing from the map data.
- The system's behaviour does not change. Users and operators have nothing to do.

## Pilot release (spec #23) · 2026-12-10

### Project summary · [#55](https://github.com/rawinan-soma/as-dashboard/pull/55) · closes #23

**ภาษาไทย**

- Dashboard แผนที่สารหนูพร้อมสำหรับโครงการนำร่องแล้ว: ข้อมูลทั้งหมดอยู่ในฐานข้อมูลจริง ผู้ใช้ต้องเข้าสู่ระบบ และผู้ดูแลเซิร์ฟเวอร์ติดตั้งระบบเองได้ตามคู่มือ
- ผลการนำเข้า ไฟล์ต้นฉบับ ผู้ใช้ และบันทึกการกระทำของผู้ดูแล ไม่หายเมื่อเซิร์ฟเวอร์รีสตาร์ตอีกต่อไป
- เฉพาะผู้ที่ผู้ดูแลเพิ่มไว้เท่านั้นที่เข้าสู่ระบบด้วยอีเมลและรหัสผ่านได้ ระบบตรวจทุกคำขอ และจำกัดการเดารหัสผ่าน
- ผู้ดูแลเซิร์ฟเวอร์สร้างผู้ดูแลคนแรกได้ด้วยคำสั่งเดียว ส่วนการ deploy ใช้ image ที่ CI ทดสอบผ่านแล้ว
- มีการสำรองฐานข้อมูลทุกคืน สคริปต์กู้คืน และคู่มือผู้ดูแลระบบตั้งแต่ติดตั้งจนลบข้อมูลเมื่อจบโครงการ
- หน้าจอและข้อความที่ผู้ใช้เห็นเหมือนเดิม ยกเว้นการเข้าสู่ระบบที่ใช้งานได้จริงแล้ว และป้าย "ข้อมูลสมมติ" ที่ถูกนำออก
- สิ่งที่เจ้าของ repo ต้องทำหลัง merge: เมื่อ push เข้า `main` ผ่าน CI ครั้งแรก image จะถูกเผยแพร่บน GHCR เป็นแบบส่วนตัว ต้องตั้งให้เป็น Public
- ยังไม่ได้ทดสอบจริง: tunnel ของ Cloudflare ที่ใช้ token จริง การเปิดระบบบนเซิร์ฟเวอร์จริง การติดตั้ง cron สำรองข้อมูล และว่าเปิด "Pseudo IPv4" ของ Cloudflare ไว้หรือไม่

**English**

- The arsenic map dashboard is ready for the pilot. All data lives in a real database, users must sign in, and the operator can install it by following the runbook.
- Imports, their original files, users and the admin audit log now survive a server restart.
- Only people an admin added can sign in, with email and password. Every request is checked, and password guessing is limited.
- The operator creates the first admin with one command. Deploys use an image that CI has tested.
- A nightly database backup, a restore script and an operator runbook cover everything from the first install to deleting the data at the end of the pilot.
- The screens and wording users see are unchanged, except that sign-in now really works and the "ข้อมูลสมมติ" (made-up data) badge is gone.
- For the repo owner after the merge: the first green push to `main` publishes the image on GHCR as private. Set it to Public.
- Not yet tested for real: a Cloudflare tunnel with a real token, starting the system on the real server, installing the backup cron job, and whether Cloudflare "Pseudo IPv4" is on.

### 2026-12-10 · [#54](https://github.com/rawinan-soma/as-dashboard/pull/54) · closes #51

**ภาษาไทย**

- เอกสาร SRS และ TRD ทั้งฉบับไทยและอังกฤษ ไม่ระบุ Microsoft Edge ว่าเป็นเบราว์เซอร์ที่รองรับหรือที่ใช้ทดสอบแล้ว
- เบราว์เซอร์ที่รองรับคือ Chrome และ Firefox รุ่นล่าสุด บนจอคอมพิวเตอร์กว้างอย่างน้อย 1280 px
- การทดสอบ E2E รันบน Chromium และ Firefox ตามที่ชุดทดสอบทำอยู่แล้ว
- เอกสารจึงตรงกับที่ตัดสินไว้ใน #23 และ #32 และเจ้าของ repo อนุมัติให้ตัด Edge ออก
- SRS และ TRD ขึ้นเป็นเวอร์ชัน 0.10 จำนวนข้อกำหนดและคำถามไม่เปลี่ยน
- โค้ดและการทำงานของระบบไม่เปลี่ยน ผู้ใช้และผู้ดูแลระบบไม่ต้องทำอะไร

**English**

- The SRS and TRD, in Thai and English, no longer name Microsoft Edge as a supported or tested browser.
- The supported browsers are the latest Chrome and Firefox, on a computer screen at least 1280 px wide.
- End-to-end tests run in Chromium and Firefox, as the test suite already does.
- The documents now match the decision in #23 and #32, and the repo owner approved removing Edge.
- The SRS and TRD move to version 0.10. The number of requirements and questions does not change.
- The code and the system's behaviour do not change. Users and operators have nothing to do.

### 2026-12-10 · [#53](https://github.com/rawinan-soma/as-dashboard/pull/53) · closes #43

**ภาษาไทย**

- แก้เอกสารออกแบบทางเทคนิค (TRD) ทั้งฉบับไทยและอังกฤษ: ส่วนที่อธิบายตัวจำกัดการเข้าสู่ระบบเคยบอกว่านับทุกครั้งที่พยายามเข้าสู่ระบบจาก IP หนึ่ง
- ที่ถูกต้องคือนับเฉพาะครั้งที่เข้าสู่ระบบไม่สำเร็จ ทั้งต่อบัญชีและ IP และต่อ IP ตามที่ตัดสินไว้ใน OQ-21 และตามที่ระบบทำอยู่แล้ว
- TRD และ SRS ขึ้นเป็นเวอร์ชัน 0.9 โดย SRS เปลี่ยนเพียงบรรทัดที่อ้างถึง TRD ไม่มีข้อกำหนดใดเปลี่ยน
- การทำงานของระบบไม่เปลี่ยน ผู้ใช้และผู้ดูแลระบบไม่ต้องทำอะไร

**English**

- The technical design document (TRD), in Thai and English, is corrected. Its description of the sign-in limiter said it counted every sign-in attempt from an IP.
- In fact it counts only failed sign-ins, per account and IP and per IP, as decided in OQ-21 and as the system already does.
- The TRD and SRS move to version 0.9. The SRS changes only the line that names the TRD version. No requirement changes.
- The system's behaviour does not change. Users and operators have nothing to do.

### 2026-12-10 · [#52](https://github.com/rawinan-soma/as-dashboard/pull/52) · closes #33

**ภาษาไทย**

- มีสคริปต์สำรองฐานข้อมูลทุกคืน ให้ cron ในเครื่องเซิร์ฟเวอร์รันตอน 02:00 เวลาไทย ก่อน snapshot ของเครื่องตอน 03:00
- ไฟล์สำรองเก็บใน volume ใหม่ชื่อ `dumps` ซึ่งเก็บทุกตารางรวมถึงไฟล์ต้นฉบับที่นำเข้า และเก็บไว้ 7 ไฟล์ล่าสุด (ปรับได้ด้วย `BACKUP_KEEP`)
- ไฟล์ที่เขียนไม่เสร็จจะไม่ถูกนับเป็นไฟล์สำรอง จึงไม่ได้ไฟล์ครึ่ง ๆ กลาง ๆ
- มีสคริปต์กู้คืนที่กู้ได้เฉพาะฐานข้อมูลใหม่ที่ยังว่าง ถ้าฐานข้อมูลมีตารางอยู่แล้วจะปฏิเสธ จึงเขียนทับข้อมูลจริงโดยไม่ตั้งใจไม่ได้
- มีคู่มือผู้ดูแลระบบใหม่ที่ `docs/runbook.md` ครอบคลุม: ติดตั้งครั้งแรกและ tunnel, สร้างแอดมินคนแรก, deploy และอัปเกรด (สำรองก่อนอัปเกรดและวิธีย้อนกลับ), การทดสอบกู้คืนพร้อมที่บันทึกวันที่, การตรวจประจำสัปดาห์, การตรวจทบทวน NFR-03 และ NFR-04 พร้อมตารางบันทึก, และรายการตรวจการลบข้อมูล 5 ขั้นตอนเมื่อจบโครงการนำร่อง
- ต้องทดสอบกู้คืนให้ผ่านก่อนใส่ข้อมูลจริง และทำอีกครั้งหลังการเปลี่ยนแปลงใหญ่
- ทดสอบแล้วบนเครื่องด้วยข้อมูลสมมติ: กู้คืนลงฐานข้อมูลใหม่ได้ เข้าสู่ระบบได้ แผนที่แสดงข้อมูล และไฟล์ต้นฉบับครบ
- ยังไม่ได้ทดสอบ: งาน cron จริง ขั้นตอนบน Proxmox และ tunnel ของ Cloudflare จริง ผู้ดูแลต้องทำขั้นตอนเหล่านี้เองตามคู่มือ

**English**

- A nightly database backup script is added. Cron on the server runs it at 02:00 Bangkok time, before the server's 03:00 snapshot.
- Backups go to a new `dumps` volume. Each holds every table, including the original imported files. The newest 7 are kept (change it with `BACKUP_KEEP`).
- A backup that did not finish is never left looking like a whole one.
- A restore script is added. It restores only into a new, empty database and refuses one that already has tables, so it cannot overwrite live data by mistake.
- A new operator runbook is at `docs/runbook.md`. It covers: first install and the tunnel, creating the first admin, deploying and upgrading (a backup before an upgrade, and how to roll back), the restore test with a place to record its date, the weekly check, the NFR-03 and NFR-04 review checks with a record table, and the five-step deletion checklist for the end of the pilot.
- The restore test must pass before real data goes in, and again after a major change.
- Tested locally with made-up data: a backup restored into a new database, sign-in worked, the map showed data, and the original files were all there.
- Not tested yet: the real cron job, the Proxmox steps, and a real Cloudflare tunnel. The operator does these by hand, following the runbook.

### 2026-12-10 · [#50](https://github.com/rawinan-soma/as-dashboard/pull/50) · closes #46

**ภาษาไทย**

- การเข้าสู่ระบบผิดจาก IPv6 ตอนนี้นับรวมกันทั้งเครือข่าย /64 ไม่ได้นับแยกทีละที่อยู่
- ผู้ใช้ IPv6 มักได้ที่อยู่ทั้งเครือข่าย /64 จึงเคยเปลี่ยนที่อยู่ทุกครั้งที่เดารหัสผ่านเพื่อหลบขีดจำกัดได้ ตอนนี้ทำแบบนั้นไม่ได้แล้ว
- กฎนี้ใช้กับทั้งขีดจำกัดต่อบัญชีและ IP (5 ครั้งใน 15 นาที) ขีดจำกัดต่อ IP (20 ครั้งใน 15 นาที) และคิวรอเข้าสู่ระบบต่อ IP
- IPv4 ยังนับทีละที่อยู่เหมือนเดิม รวมถึง IPv4 ที่เขียนในรูป IPv6 (`::ffff:a.b.c.d`)
- ผลข้างเคียง: ผู้ใช้หลายคนที่ใช้เครือข่าย IPv6 /64 เดียวกันจะใช้ขีดจำกัดร่วมกัน
- ขีดจำกัด ข้อความให้รอ และคำตอบเมื่อถูกปฏิเสธไม่เปลี่ยน
- ถ้าเปิด "Pseudo IPv4" ของ Cloudflare ไว้ แอปจะไม่เห็นที่อยู่ IPv6 และการเปลี่ยนนี้ไม่มีผล (ยังไม่ได้ตรวจว่าเปิดอยู่หรือไม่)
- เอกสาร SRS และ TRD ทั้งภาษาไทยและอังกฤษระบุกฎนี้แล้ว และขยับเป็นเวอร์ชัน 0.8

**English**

- Failed sign-ins from IPv6 now count together for a whole /64 network, not one address at a time.
- An IPv6 user usually holds a whole /64, so they could change address for each password guess and slip past the limits. That no longer works.
- This applies to the per-account-and-IP limit (5 in 15 minutes), the per-IP limit (20 in 15 minutes), and the per-IP sign-in queue.
- IPv4 addresses still count one by one, including IPv4 written in IPv6 form (`::ffff:a.b.c.d`).
- Side effect: several users on one IPv6 /64 network now share the limits.
- The limits, the wait messages and the refusal answer do not change.
- If Cloudflare "Pseudo IPv4" is on, the app never sees an IPv6 address and this change has no effect (whether it is on has not been checked).
- The SRS and TRD, in Thai and English, now state this rule and move to version 0.8.

### 2026-12-10 · [#49](https://github.com/rawinan-soma/as-dashboard/pull/49) · closes #45

**ภาษาไทย**

- การเข้าสู่ระบบจาก IP เดียวกันยังถูกตรวจทีละครั้งเหมือนเดิม แต่ตอนนี้มีคิวรอได้ไม่เกิน 10 ครั้ง
- ครั้งที่เกินคิว หรือรอถึงคิวนานเกิน 30 วินาที จะถูกปฏิเสธทันทีด้วยข้อความเดิม "รอ 1 นาที"
- ครั้งที่ถูกปฏิเสธแบบนี้ไม่ถูกตรวจรหัสผ่าน และไม่นับเป็นการเข้าสู่ระบบผิด
- ผลคือ การส่งคำขอเข้าสู่ระบบจำนวนมากจาก IP เดียว หรือการตรวจรหัสผ่านที่ค้าง จะไม่ทำให้คำขอค้างอยู่ในหน่วยความจำไม่รู้จบอีกต่อไป
- ผู้ใช้ทั่วไปไม่เห็นความเปลี่ยนแปลง และ IP อื่นยังเข้าสู่ระบบได้ตามปกติ
- เอกสาร SRS และ TRD ทั้งภาษาไทยและอังกฤษระบุกฎนี้แล้ว และขยับเป็นเวอร์ชัน 0.7

**English**

- Sign-ins from one IP are still checked one at a time, but now at most 10 can wait in line.
- An attempt beyond that, or one that waits more than 30 seconds for its turn, is refused at once with the usual "wait 1 minute" message.
- A refused attempt like this is not checked against the password and does not count as a failed sign-in.
- So a flood of sign-ins from one IP, or a password check that hangs, can no longer hold requests in memory without end.
- Normal users see no change, and other IPs keep signing in as usual.
- The SRS and TRD, in Thai and English, now state this rule and move to version 0.7.

### 2026-12-10 · [#48](https://github.com/rawinan-soma/as-dashboard/pull/48) · closes #44

**ภาษาไทย**

- ระบุแล้วว่า IP ที่ถูกบล็อกเพราะเข้าสู่ระบบผิด 20 ครั้งภายใน 15 นาที จะถูกบล็อกนาน 15 นาที
- ระบบทำงานแบบนี้อยู่แล้ว การใช้งานจึงไม่เปลี่ยน
- เอกสาร SRS และ TRD ทั้งภาษาไทยและอังกฤษระบุระยะเวลานี้แล้ว และขยับเป็นเวอร์ชัน 0.6
- มีการทดสอบใหม่ที่ยืนยันว่า IP นั้นกลับมาเข้าสู่ระบบได้เมื่อครบ 15 นาทีพอดี

**English**

- It is now stated that an IP blocked after 20 failed sign-ins in 15 minutes stays blocked for 15 minutes.
- The system already worked this way, so nothing changes for users.
- The SRS and TRD, in Thai and English, now give this length and move to version 0.6.
- A new test confirms that the IP can sign in again at exactly 15 minutes.

### 2026-12-09 · [#47](https://github.com/rawinan-soma/as-dashboard/pull/47) · closes #32

**ภาษาไทย**

- CI รันการทดสอบแบบครบวงจรบนแอปที่ build แล้ว ในเบราว์เซอร์ Chromium และ Firefox
- การทดสอบครอบคลุม: การเข้าสู่ระบบ, ผู้ดูข้อมูล (viewer) ถูกปฏิเสธไม่ให้เข้าหน้าผู้ดูแล, และผู้ดูแลตรวจและนำเข้าไฟล์
- ตรวจเป้าหมายด้านเวลาของรุ่นนำร่อง: แผนที่ที่มี 800 สถานที่ต้องแสดงภายใน 3 วินาที และการตรวจหรือนำเข้าไฟล์ 10 MB ขนาด 50,000 แถวต้องเสร็จภายใน 60 วินาทีต่อครั้ง
- ข้อมูลทดสอบทั้งหมดเป็นข้อมูลสมมติที่สร้างขึ้นตอนทดสอบ ไม่มีข้อมูลจริงอยู่ใน repo
- การเผยแพร่ image จาก `main` จะรอให้การทดสอบนี้ผ่านก่อน ถ้าไม่ผ่านจะไม่เผยแพร่

**English**

- CI runs end-to-end tests on the built app in Chromium and Firefox.
- The tests cover sign-in, a viewer refused the admin pages, and an admin checking and importing a file.
- They check the pilot timing targets: the map with 800 places shows within 3 seconds, and checking or importing a 10 MB, 50,000-row file each finishes within 60 seconds.
- All test data is made up and generated during the test run. No real data is in the repo.
- Publishing the image from `main` now waits for these tests. If they fail, nothing is published.

### 2026-12-09 · [#42](https://github.com/rawinan-soma/as-dashboard/pull/42) · closes #31

**ภาษาไทย**

- GitHub Actions ตรวจทุก push และทุก pull request: ตรวจโค้ด ตรวจรูปแบบ และรันการทดสอบกับ PostgreSQL 18 จริง แล้ว build image
- เมื่อ push เข้า `main` และผ่านทุกการตรวจ CI จะเผยแพร่ image นั้นที่ `ghcr.io/rawinan-soma/as-dashboard:sha-<commit 7 ตัวแรก>` โดยไม่ build ใหม่
- เซิร์ฟเวอร์ไม่ build image เองอีกต่อไป: ผู้ดูแลเซิร์ฟเวอร์เขียน tag ที่จะใช้ลงใน `compose.yaml` แล้วสั่ง `docker compose pull && docker compose up -d`
- GitHub ไม่มีกุญแจเข้าเซิร์ฟเวอร์ และไม่มีขั้นตอน deploy อัตโนมัติ
- CI ล้มถ้าชื่อ image ของ PostgreSQL ชื่อ image ของแอป หรือรุ่นหลักของ Node ไม่ตรงกันระหว่าง `compose.yaml` กับ Dockerfile
- image แรกบน GHCR เป็นแบบส่วนตัว เจ้าของ repo ต้องตั้งให้เป็น Public ครั้งเดียว ก่อนเซิร์ฟเวอร์จะ pull ได้โดยไม่ต้อง login
- ยังไม่ได้ทดสอบการเผยแพร่จริง เพราะต้องรอ push เข้า `main` ที่ผ่าน CI ครั้งแรก

**English**

- GitHub Actions checks every push and pull request: type checks, lint, and the tests against a real PostgreSQL 18, then it builds the image.
- On a push to `main` that passes every check, CI publishes that same image as `ghcr.io/rawinan-soma/as-dashboard:sha-<first 7 characters of the commit>`. It does not build it again.
- The server no longer builds the image. The operator writes the tag to run in `compose.yaml`, then runs `docker compose pull && docker compose up -d`.
- GitHub holds no key to the server, and nothing deploys automatically.
- CI fails if the PostgreSQL image, the app image name or the Node major version differ between `compose.yaml` and the Dockerfile.
- The first image on GHCR is private. The repo owner must set it to Public once, before the server can pull it without a login.
- Publishing is not tested yet. It needs the first green push to `main`.

### 2026-12-09 · [#41](https://github.com/rawinan-soma/as-dashboard/pull/41) · closes #30

**ภาษาไทย**

- มี image สำหรับใช้งานจริงและไฟล์ Compose ที่เปิดทั้งระบบได้ด้วยคำสั่งเดียว: ฐานข้อมูล PostgreSQL 18, บริการ `migrate` ที่ปรับโครงสร้างฐานข้อมูลครั้งเดียวแล้วจบ, แอป และ `cloudflared` สำหรับ tunnel
- แอปเริ่มทำงานหลังจาก `migrate` สำเร็จเท่านั้น ถ้าปรับโครงสร้างฐานข้อมูลไม่สำเร็จ แอปจะไม่เริ่ม
- แอปไม่เปิด port ออกนอกเครื่อง ทางเข้าเดียวคือ tunnel ของ Cloudflare
- ทุกบริการที่รันตลอดจะเริ่มใหม่เองถ้าหยุด มีการตรวจสุขภาพ และหมุนเวียน log ที่ 10 MB × 5 ไฟล์
- แอปอ่าน IP ของผู้ใช้จาก header ของ Cloudflare และรับไฟล์ที่อัปโหลดได้ถึง 12 MB จึงนำเข้าไฟล์ขนาดเต็ม 10 MB ได้
- image ไม่มีรหัสผ่าน กุญแจ หรือข้อมูลใด ๆ รหัสผ่านทั้งหมดอยู่ในไฟล์ `.env` บนเซิร์ฟเวอร์ และ `.env.example` บอกว่าต้องตั้งค่าอะไรบ้าง
- รหัสผ่านฐานข้อมูลต้องใช้ตัวอักษรที่ใส่ใน URL ได้ เช่นสร้างด้วย `openssl rand -hex 32`
- ทดสอบแล้วบนเครื่องของนักพัฒนาเท่านั้น ยังไม่ได้รันบนเซิร์ฟเวอร์จริง และยังไม่ได้ต่อ tunnel จริง

**English**

- A production image and a Compose project start the whole system with one command: PostgreSQL 18, a one-shot `migrate` service that updates the database structure, the app, and `cloudflared` for the tunnel.
- The app starts only after `migrate` succeeds. If the database update fails, the app does not start.
- The app publishes no port. The only way in is the Cloudflare tunnel.
- Every long-running service restarts on its own, has a health check, and rotates its logs at 10 MB × 5 files.
- The app reads the user's IP from Cloudflare's header, and accepts uploads up to 12 MB, so a full 10 MB import file fits.
- The image holds no password, key or data. Every secret lives in `.env` on the server, and `.env.example` lists what to set.
- The database passwords must be safe in a URL, for example made with `openssl rand -hex 32`.
- Tested only on the developer's machine. Not yet run on the real server or with a real tunnel.

### 2026-12-09 · [#40](https://github.com/rawinan-soma/as-dashboard/pull/40) · closes #29

**ภาษาไทย**

- ผู้ดูแลเซิร์ฟเวอร์สร้างผู้ดูแลคนแรกได้ด้วยคำสั่งเดียวที่ใส่แค่อีเมล คำสั่งนี้รันในคอนเทนเนอร์ของแอปได้
- คำสั่งเดียวกันออกลิงก์ตั้งรหัสผ่านใหม่ให้ผู้ดูแลที่มีอยู่แล้วได้ เช่นเมื่อผู้ดูแลลืมรหัสผ่าน
- คำสั่งปฏิเสธอีเมลที่ไม่ใช่ผู้ดูแลคนแรกและไม่ใช่ผู้ดูแลที่มีอยู่ จึงใช้เพิ่มผู้ใช้ หรือเลื่อนผู้ดูให้เป็นผู้ดูแลไม่ได้
- ลิงก์แสดงบนหน้าจอของผู้ดูแลเซิร์ฟเวอร์เท่านั้น ไม่ถูกเขียนลง log และไม่ถูกบันทึกในบันทึกการกระทำของผู้ดูแล
- ต้องตั้งค่า `ORIGIN` (ที่อยู่สาธารณะของแอป) เพราะคำสั่งใช้ค่านี้สร้างลิงก์

**English**

- The operator creates the first admin with one command that takes only an email. The command can run inside the app container.
- The same command issues a new password setup link for an existing admin, for example one who forgot their password.
- The command refuses an email that is neither the first admin nor an existing admin, so it cannot add a viewer or make one an admin.
- The link appears only on the operator's screen. It is not written to any log or to the admin audit log.
- `ORIGIN` (the app's public address) must be set, because the command builds the link from it.

### 2026-12-09 · [#39](https://github.com/rawinan-soma/as-dashboard/pull/39) · closes #28

**ภาษาไทย**

- จำกัดการเดารหัสผ่าน: เข้าสู่ระบบผิด 5 ครั้งใน 15 นาที ด้วยอีเมลเดียวจาก IP เดียว จะบล็อกคู่นั้น 15 นาที
- เข้าสู่ระบบผิด 20 ครั้งใน 15 นาทีจาก IP เดียว จะบล็อก IP นั้น
- นับเฉพาะครั้งที่ผิด และการบล็อกมีผลกับเครื่องที่เดาเท่านั้น คนแปลกหน้าจึงล็อกเจ้าของบัญชีจากที่อื่นไม่ได้
- ผู้ที่ถูกบล็อกเห็นข้อความเดิมที่บอกว่าต้องรออีกกี่นาที และระบบไม่ตรวจรหัสผ่านระหว่างที่ถูกบล็อก
- ข้อความถูกบล็อกไม่ทำเครื่องหมายว่าช่องอีเมลและรหัสผ่านผิดอีกต่อไป เพราะไม่ได้ผิด
- ตัวนับอยู่ในหน่วยความจำ จึงเริ่มใหม่เมื่อเซิร์ฟเวอร์รีสตาร์ต
- ในการใช้งานจริงต้องตั้ง `ADDRESS_HEADER=cf-connecting-ip` ถ้าไม่ตั้ง ทุกคนจะใช้ IP เดียวกันของ tunnel และการผิด 20 ครั้งจากใครก็ได้จะบล็อกทุกคน (ไฟล์ Compose ใน #41 ตั้งค่านี้ให้แล้ว)

**English**

- Password guessing is limited. Five failed sign-ins in 15 minutes for one email from one IP block that pair for 15 minutes.
- Twenty failed sign-ins in 15 minutes from one IP block that IP.
- Only failures count, and a block affects only the machine that guessed, so a stranger cannot lock an owner out from somewhere else.
- A blocked user sees the existing message with the minutes left to wait. The password is not checked while blocked.
- The blocked message no longer marks the email and password fields as wrong, because they are not.
- The counts live in memory, so they reset when the server restarts.
- Production must set `ADDRESS_HEADER=cf-connecting-ip`. Without it, everyone shares the tunnel's IP, and 20 failures from anyone block everyone. The Compose project in #41 sets it.

### 2026-12-09 · [#38](https://github.com/rawinan-soma/as-dashboard/pull/38) · closes #27

**ภาษาไทย**

- การเข้าสู่ระบบใช้งานได้จริงแล้ว: ผู้ได้รับอนุญาตเข้าสู่ระบบด้วยอีเมลและรหัสผ่าน และระบบตรวจ session ทุกคำขอ
- session หมดอายุเมื่อไม่มีการใช้งาน 8 ชั่วโมง หรือครบ 7 วันหลังเข้าสู่ระบบ แม้จะใช้งานอยู่ตลอด
- ผู้ที่ยังไม่ได้เข้าสู่ระบบ หรือ session หมดอายุ จะถูกส่งไปหน้าเข้าสู่ระบบ และไม่ได้รับข้อมูลใด ๆ
- เมื่อผู้ดูแลลบผู้ใช้หรือเปลี่ยนบทบาท ผลมีตั้งแต่คำขอถัดไปของผู้ใช้นั้น
- การตั้งรหัสผ่านใหม่ผ่านลิงก์ทำให้ session อื่นของผู้ใช้นั้นสิ้นสุดทั้งหมด
- อีเมลที่ไม่มีบัญชี หรือบัญชีที่ยังไม่ตั้งรหัสผ่าน ได้ข้อความปฏิเสธเดียวกันและใช้เวลาใกล้เคียงกับรหัสผ่านผิด จึงเดาไม่ได้ว่าอีเมลใดมีบัญชี
- ตัวแปรสำหรับนักพัฒนาที่ทำให้ทุกคนเป็นผู้ดูแลถูกลบออกแล้ว
- ยังไม่มีปุ่มออกจากระบบ ตามที่ตัดสินไว้

**English**

- Sign-in now really works. An authorized user signs in with email and password, and every request checks the session.
- A session ends after 8 hours without use, or 7 days after sign-in even if it is still in use.
- A visitor without a session, or with an ended one, is sent to sign-in and gets no data.
- When an admin removes a user or changes their role, it takes effect on that user's next request.
- Setting a new password through a link ends all of that user's other sessions.
- An unknown email, or an account with no password yet, gets the same refusal in about the same time as a wrong password, so nobody can learn which emails have accounts.
- The developer setting that made everyone an admin is gone.
- There is still no sign-out button, as decided.

### 2026-12-09 · [#37](https://github.com/rawinan-soma/as-dashboard/pull/37) · closes #26

**ภาษาไทย**

- ผู้ได้รับอนุญาตและลิงก์ตั้งรหัสผ่านเก็บในฐานข้อมูลแล้ว ผู้ใช้ที่เพิ่ม ลิงก์ การเปลี่ยนบทบาท และรหัสผ่าน จึงไม่หายเมื่อรีสตาร์ต
- รหัสผ่านที่ตั้งผ่านลิงก์ถูกเก็บเป็นค่า hash แบบ argon2 ไม่มีที่ใดเก็บรหัสผ่านหรือ token ในรูปที่อ่านได้
- ลิงก์ใช้ได้ครั้งเดียว และหมดอายุ 72 ชั่วโมงหลังออก ถ้ารหัสผ่านถูกปฏิเสธ (สั้นไป ใช้กันทั่วไป หรือไม่ตรงกัน) ลิงก์ยังใช้ได้
- การกระทำของผู้ดูแลแต่ละครั้งบันทึกพร้อมกับรายการในบันทึกการกระทำ ถ้าบันทึกไม่สำเร็จ การกระทำนั้นก็ไม่เกิด
- ผู้ดูแลสองคนที่ลบหรือลดบทบาทผู้ดูแลสองคนสุดท้ายพร้อมกัน จะถูกปฏิเสธหนึ่งคนเสมอ ระบบจึงมีผู้ดูแลเหลืออย่างน้อยหนึ่งคน
- การแก้ชื่อและหน่วยงานไม่ถูกบันทึกในบันทึกการกระทำ
- สิ่งที่ผู้ใช้เห็นต่างไป: เมื่อมีการออกลิงก์ใหม่ ลิงก์ที่หมดอายุของทุกคนถูกลบ หน้าผู้ใช้จึงแสดง "ไม่มีลิงก์" แทน "ลิงก์หมดอายุแล้ว" สำหรับผู้ใช้นั้น ตามที่ตัดสินไว้ใน OQ-42

**English**

- Authorized users and password setup links now live in the database, so added users, links, role changes and passwords survive a restart.
- A password set through a link is stored as an argon2 hash. No column holds a password or a token in readable form.
- A link works once and expires 72 hours after it is issued. A refused password (too short, common, or not matching) leaves the link usable.
- Each admin action is saved together with its audit log entry. If the entry cannot be saved, the action does not happen.
- When two admins remove or demote the last two admins at the same moment, one of them is always refused, so at least one admin remains.
- Editing a name and agency writes no audit entry.
- A visible change: issuing any link deletes everyone's expired links, so the users page shows "ไม่มีลิงก์" (no link) instead of "ลิงก์หมดอายุแล้ว" (link expired) for that user, as OQ-42 decided.

### 2026-12-09 · [#36](https://github.com/rawinan-soma/as-dashboard/pull/36) · closes #25

**ภาษาไทย**

- ผลการนำเข้า ไฟล์ต้นฉบับ และบันทึกการกระทำของผู้ดูแล เก็บในฐานข้อมูล PostgreSQL แล้ว จึงไม่หายเมื่อรีสตาร์ต
- การนำเข้าแทนที่เฉพาะประเภทข้อมูลที่อยู่ในไฟล์ ทั้งหมดสำเร็จพร้อมกันหรือไม่เปลี่ยนอะไรเลย แผนที่จึงไม่แสดงข้อมูลที่นำเข้าครึ่งเดียว
- การนำเข้าสองครั้งที่เริ่มพร้อมกันจะทำทีละครั้ง และสำเร็จทั้งคู่
- ดาวน์โหลดไฟล์ต้นฉบับที่นำเข้าได้ตรงทุกไบต์
- ฐานข้อมูลเองปฏิเสธการแก้ ลบ หรือล้างบันทึกการกระทำ แม้แอปจะมีข้อผิดพลาด
- ระบบที่ติดตั้งใหม่และยังไม่มีการนำเข้าแสดงแผนที่ว่างโดยไม่มีข้อผิดพลาด
- ป้ายและข้อความ "ข้อมูลสมมติ" ที่หัวหน้าจอและหน้านำเข้าถูกนำออก เพราะไม่มีข้อมูลสมมติในแอปอีกแล้ว
- นักพัฒนามีฐานข้อมูลสำหรับพัฒนาและคำสั่งโหลดข้อมูลสมมติ คำสั่งนี้ไม่ทำงานในโหมด production

**English**

- Imports, their original files and the admin audit log now live in PostgreSQL, so they survive a restart.
- An import replaces only the data types in the file. It all succeeds together or changes nothing, so the map never shows half an import.
- Two imports started at the same time run one after the other, and both succeed.
- A stored original file downloads byte for byte.
- The database itself refuses any edit, delete or wipe of the audit log, even if the app has a bug.
- A fresh install with no import shows an empty map with no error.
- The "ข้อมูลสมมติ" (made-up data) badge in the header and its wording on the import page are gone, because the app holds no built-in made-up data any more.
- Developers get a local database and a command that loads made-up data. The command refuses to run in production.

### 2026-12-09 · [#35](https://github.com/rawinan-soma/as-dashboard/pull/35) · no ticket (the repo owner's direct request)

**ภาษาไทย**

- เพิ่มเครื่องมือตรวจสำหรับนักพัฒนาและ agent สองชุด: ชุดหนึ่งเปิดแอปจริงในเบราว์เซอร์แล้วทำตามขั้นตอนของผู้ใช้ อีกชุดตรวจว่าคำขอของผู้ดูแลหลายรายการที่มาพร้อมกันได้ผลเหมือนทำทีละรายการ
- ผู้ใช้และผู้ดูแลระบบไม่เห็นความเปลี่ยนแปลง

**English**

- Two check tools are added for developers and agents. One opens the real app in a browser and walks through user journeys. The other checks that admin requests arriving together give the same result as one at a time.
- Users and operators see no change.

### 2026-12-09 · [#34](https://github.com/rawinan-soma/as-dashboard/pull/34) · closes #24

**ภาษาไทย**

- ปรับโครงสร้างภายในของที่เก็บข้อมูลบนเซิร์ฟเวอร์ เพื่อเตรียมย้ายไปใช้ฐานข้อมูล
- การเปลี่ยนแปลงของผู้ดูแลที่มาพร้อมกันจะทำทีละรายการ จึงไม่มีการเปลี่ยนแปลงใดเขียนทับอีกรายการ
- ผู้ใช้และผู้ดูแลระบบไม่เห็นความเปลี่ยนแปลง

**English**

- The server's data stores are restructured inside to prepare for the move to a database.
- Admin changes that arrive together now run one at a time, so no change overwrites another.
- Users and operators see no change.
