# เอกสาร Backend Schema: Dashboard แผนที่สารหนู (Arsenic map dashboard)

| | |
|---|---|
| **เจ้าของเอกสาร** | @rawinan-soma, backend lead และผู้ตรวจทาน (OQ-37) |
| **ฐานข้อมูล** | PostgreSQL 18 ใน Compose container ของตัวเอง (#13, #16, TD-03) ชื่อ schema: ไม่มีแหล่งใดระบุ ไม่มีสิ่งใดด้านล่างที่ขึ้นกับชื่อนี้ |
| **เวอร์ชัน** | 0.5 |
| **วันที่** | 2026-12-24 |
| **สถานะ** | Draft |
| **มาจาก** | [SRS](srs.th.md) v0.13 (Draft), [TRD](trd.th.md) v0.13 (Draft) คำสั่ง `complete-document` ของเจ้าของ repo คือการอนุญาตให้เขียนต่อจาก Draft นอกจากนี้มาจาก [`GLOSSARY.md`](../../GLOSSARY.md) บน `main` ที่ 193b17b; issues [#4](https://github.com/rawinan-soma/as-dashboard/issues/4), [#5](https://github.com/rawinan-soma/as-dashboard/issues/5), [#6](https://github.com/rawinan-soma/as-dashboard/issues/6), [#7](https://github.com/rawinan-soma/as-dashboard/issues/7), [#10](https://github.com/rawinan-soma/as-dashboard/issues/10), [#11](https://github.com/rawinan-soma/as-dashboard/issues/11), [#12](https://github.com/rawinan-soma/as-dashboard/issues/12), [#13](https://github.com/rawinan-soma/as-dashboard/issues/13), [#15](https://github.com/rawinan-soma/as-dashboard/issues/15), [#16](https://github.com/rawinan-soma/as-dashboard/issues/16), [#57](https://github.com/rawinan-soma/as-dashboard/issues/57), [#64](https://github.com/rawinan-soma/as-dashboard/issues/64), [#65](https://github.com/rawinan-soma/as-dashboard/issues/65); แม่แบบนำเข้าที่ยืนยันใน #12 (`templates/make_template.py` บน branch `wayfinder/import-template`, commit 3d2f9bf); prototype การเข้าระบบบน branch `prototype/password-login` (#15) |

> **เอกสารนี้เป็นเจ้าของแบบจำลองข้อมูลทั้งหมด:** ER diagram ตาราง คอลัมน์ ความสัมพันธ์ enum การเข้าถึงระดับแถว การเก็บรักษา และ migration ความต้องการด้านความเป็นส่วนตัวและการเก็บรักษามาจาก SRS §5.3 เอกสารนี้แสดงเพียงว่าโครงสร้างข้อมูลตอบความต้องการเหล่านั้นอย่างไร

**เอกสารนี้เขียนก่อนมีโค้ด** ตอนนี้ schema อยู่ใน `src/lib/server/db/schema.ts` และ migration อยู่ใน `drizzle/` ทุกตารางและคอลัมน์ด้านล่างมาจาก FR แม่แบบนำเข้า (#12) หรือ issue ที่ปิดแล้ว และแต่ละรายการอ้างแหล่งที่มา ที่ใดที่ prototype การเข้าระบบ (#15) เป็นหลักฐาน จะเขียนว่า "ตามที่ทำใน prototype" schema ของ prototype เป็นโค้ดที่ทิ้งได้ ที่ใดที่เอกสารนี้เลือกการออกแบบเองโดยไม่มีแหล่งใดกำหนด จะเขียนว่า "เสนอในเอกสารนี้" เพื่อให้ผู้ตรวจทานหาและอนุมัติได้ทีละข้อ สิ่งที่ขาดลงทะเบียนไว้ใน SRS §6.4 เอกสารนี้ยกขึ้น OQ-37 ถึง OQ-44 เจ้าของ repo ตอบคำถามเหล่านี้แล้ว และแต่ละคำตอบอ้างเป็น (OQ-nn) ไว้ที่จุดที่ได้รับผลกระทบ

## 1. ER diagram

ข้อมูลแบ่งเป็นสองส่วนที่ไม่ขึ้นต่อกัน **ข้อมูลตัวอย่าง** คือสิ่งที่การนำเข้าแทนที่: `villages` กับ `village_screenings` ของมัน และ `sampling_sites` กับ `environmental_samples` ของมัน ทั้งสองคู่ตรงกับคู่ sheet ของแม่แบบนำเข้า (#6, #12) **การเข้าถึงและบันทึก** เก็บว่าใครเข้าระบบได้และผู้ดูแลทำอะไรไปแล้ว: `authorized_users` กับ `sessions` ของแต่ละคน และแถว `password_setup_links` ไม่เกินหนึ่งแถวต่อคน รวมถึง `imports` (การนำเข้าที่สำเร็จแต่ละครั้งพร้อมไฟล์ต้นฉบับ) และ `audit_log` สองส่วนนี้ไม่มี foreign key ร่วมกัน `imports` และ `audit_log` คัดลอกอีเมลของผู้ดูแลที่กระทำไว้ แทนที่จะชี้ไปยัง `authorized_users` การลบผู้ใช้ (FR-07) จึงไม่เปลี่ยนหรือลบบันทึกที่เพิ่มได้อย่างเดียว (NFR-10) การเก็บเพียงอีเมลไว้ในบันทึกเหล่านั้นจนจบการนำร่องเป็นที่ยอมรับ (OQ-39) หมู่บ้านกับจุดเก็บตัวอย่างไม่เชื่อมกัน เพราะไม่มีแหล่งใดเชื่อมไว้

![ER diagram](diagrams/er.png)

*ต้นฉบับ: [`diagrams/er.drawio`](diagrams/er.drawio)*

## 2. หลักการตั้งชื่อและมาตรฐาน

ยังไม่มี codebase จึงไม่มีหลักการที่ต้องทำตาม หลักการด้านล่างเสนอในเอกสารนี้ ยกเว้นที่อ้างแหล่งที่มาไว้

- **ชื่อตาราง:** `snake_case` พหูพจน์ สร้างจากชื่อในโค้ดของ glossary: `VillageScreening` → `village_screenings`, `SamplingSite` → `sampling_sites`, `EnvironmentalSample` → `environmental_samples`, `AuthorizedUser` → `authorized_users`, `PasswordSetupLink` → `password_setup_links`, `Import` → `imports` ส่วน `AuditLog` → `audit_log` คงคำนามรวมเอกพจน์ของ glossary ไว้ `villages` และ `sessions` ไม่มีคำใน glossary: `villages` ตามชื่อ sheet `village` ของแม่แบบ และ `sessions` ตาม prototype ชื่อคอลัมน์ที่มาจากแม่แบบนำเข้าใช้ชื่อเดียวกับแม่แบบทุกตัวอักษร (`village_code`, `site_code`, `screening_date`, `tested_count`, `high_count`, `sample_date`, `result`, `species`, `tissue`, `arsenic_form`, `produce_group`, `produce_name`)
- **Primary key:** ใช้รหัสของแม่แบบเองเมื่อแม่แบบมี เพราะ #6 และ #12 กำหนดให้ `village_code` และ `site_code` เป็นรหัส และการนำเข้าแทนที่ทั้งชุดอยู่แล้ว: `villages.village_code`, `sampling_sites (medium, site_code)`, `village_screenings (village_code, screening_date)` ที่อื่นใช้ `bigint generated always as identity` ซึ่งเป็นรูปแบบปัจจุบันของ `serial` ใน prototype `sessions` และ `password_setup_links` ใช้ hash ของ token เป็น key ตามที่ทำใน prototype
- **คอลัมน์มาตรฐานในทุกตาราง:** ไม่มี ไม่มี FR ใดต้องการ `updated_at`, `created_by` หรือ soft delete ในทุกตาราง: การนำเข้าแทนที่แถวแทนการแก้แถว (FR-10) และการลบผู้ใช้คือลบผู้ใช้ออกจริง (FR-07, #10) แต่ละตารางมีเฉพาะคอลัมน์เวลาที่ FR ต้องการ
- **Soft delete:** ไม่มี ผู้ใช้ที่ถูกลบและข้อมูลตัวอย่างที่ถูกแทนที่จะถูกลบออก (FR-07, FR-10)
- **เวลา:** ช่วงเวลาขณะหนึ่ง (instant) เป็น `timestamptz` ซึ่ง PostgreSQL เก็บเป็น UTC UI แสดงตามเวลา Asia/Bangkok และแสดงวันที่เป็น พ.ศ. (OQ-18) วันเก็บตัวอย่างและวันตรวจเป็น `date`: วันที่ตามปฏิทินที่ไม่มีเวลา นำเข้าเป็น `YYYY-MM-DD` แบบคริสต์ศักราช (NFR-11)
- **ตัวเลข:** ผลตรวจและพิกัดเป็น `numeric` ที่ไม่กำหนด scale ฐานข้อมูลจึงเก็บค่าตรงตามที่ไฟล์ให้มา ไม่มีแหล่งใดกำหนดความละเอียด พิกัดเป็นทศนิยม WGS84 (NFR-11) ไม่มีแหล่งใดต้องการ spatial query จึงไม่ใช้ PostGIS
- **รหัสอ้างอิง:** PostgreSQL enum (Drizzle `pgEnum`) สำหรับชุดค่าคงที่ที่โค้ดและแม่แบบระบุชื่อไว้ (§6) การเปลี่ยน enum ต้องมี migration (§8) เกณฑ์ไม่อยู่ในฐานข้อมูล แต่อยู่ใน configuration (TD-20, NFR-12)
- **ระดับความอ่อนไหว** ที่ใช้ใน §4:
  - **ทั่วไป** (General): ไม่มีข้อมูลจากโลกจริง
  - **อ่อนไหว** (Sensitive): ข้อมูลการสำรวจจริง ต้องไม่อยู่ใน repository, issues หรือ image (NFR-04) และผู้ได้รับอนุญาตทุกคนเห็นได้ (#7, A5) พิกัดจริงและจำนวนคนในผลตรวจหมู่บ้านอยู่ในระดับนี้
  - **ข้อมูลส่วนบุคคล** (Personal data): ระบุตัวบุคคลได้
  - **ความลับ (hash)** (Secret, hashed): ข้อมูลยืนยันตัวตน เก็บเป็น hash เท่านั้น (NFR-01)

## 3. รายการตาราง

จำนวนแถวเป็นค่าประมาณของการนำร่อง ผู้ดูประมาณ 30 คนและผู้ดูแล 1 ถึง 3 คนใช้ระบบ และการนำเข้าเกิดไม่บ่อย (OQ-13) ไฟล์นำเข้าหนึ่งไฟล์มีขนาดไม่เกิน 10 MB และไม่เกิน 50,000 แถว (OQ-12) ไม่มีแหล่งใดระบุจำนวนหมู่บ้านหรือจำนวนจุด

| ตาราง | คำอธิบาย | ข้อมูลส่วนบุคคล | จำนวนแถวโดยประมาณ / การเติบโต | ใช้โดย FR |
|---|---|---|---|---|
| `villages` | หมู่บ้านจาก sheet `village` | ไม่มี | ไม่เกิน 50,000 แถวในไฟล์นำเข้าหนึ่งไฟล์ (OQ-12) | FR-10, FR-11, FR-14, FR-17, FR-19, FR-20 |
| `village_screenings` | จำนวนสองค่าต่อหมู่บ้านต่อวันตรวจ (ผลตรวจหมู่บ้าน, `VillageScreening`) | ไม่มี | ไม่เกิน 50,000 แถวในไฟล์นำเข้าหนึ่งไฟล์ (OQ-12) | FR-10, FR-11, FR-14, FR-18, FR-19, FR-20 |
| `sampling_sites` | จุดเก็บตัวอย่างของตัวอย่างทั้งหกชนิด (`SamplingSite`) | ไม่มี | ไม่เกิน 50,000 แถวในไฟล์นำเข้าหนึ่งไฟล์ (OQ-12) | FR-10, FR-11, FR-16, FR-17, FR-19, FR-20, FR-21 |
| `environmental_samples` | หนึ่งแถวต่อตัวอย่างแหล่งน้ำ ระบบประปา น้ำดื่ม สัตว์น้ำ ตะกอนดิน หรือผลิตผลทางการเกษตรหนึ่งตัวอย่าง (ตัวอย่างสิ่งแวดล้อม, `EnvironmentalSample`) | ไม่มี ไม่มีคอลัมน์ `note` ที่เป็นข้อความอิสระ (OQ-40) | ไม่เกิน 50,000 แถวในไฟล์นำเข้าหนึ่งไฟล์ (OQ-12) | FR-10, FR-11, FR-15, FR-16, FR-18, FR-19, FR-20 |
| `authorized_users` | ผู้ที่เข้าระบบได้ พร้อมบทบาท (ผู้ได้รับอนุญาต, `AuthorizedUser`) | มี | ประมาณ 35: ผู้ดูประมาณ 30 คนและผู้ดูแล 1 ถึง 3 คน (OQ-13) | FR-01 ถึง FR-03, FR-05 ถึง FR-09, FR-26 |
| `sessions` | session ที่เข้าระบบอยู่ ตาม hash ของ token | มี (ผูกกับผู้ใช้) | ประมาณหนึ่งถึงไม่กี่แถวต่อผู้ใช้ แถวที่หมดอายุถูกลบเมื่อสร้าง session ใหม่ (OQ-13, OQ-42) | FR-01 ถึง FR-03, FR-07 |
| `password_setup_links` | ลิงก์ตั้งรหัสผ่านที่ใช้ได้หนึ่งลิงก์ของผู้ใช้ (`PasswordSetupLink`) | มี (ผูกกับผู้ใช้) | ไม่เกินหนึ่งแถวต่อผู้ใช้ | FR-02, FR-05, FR-06, FR-07, FR-09 |
| `imports` | การนำเข้าที่สำเร็จแต่ละครั้ง พร้อม `.xlsx` ต้นฉบับ (การนำเข้า, `Import`) | มี (อีเมลผู้ดูแล) | หนึ่งแถวต่อการนำเข้าที่สำเร็จ การนำเข้าเกิดไม่บ่อย (OQ-13) แต่ละไฟล์ไม่เกิน 10 MB (OQ-12) | FR-10, FR-12, FR-13, FR-24 |
| `audit_log` | บันทึกการกระทำของผู้ดูแลที่เพิ่มได้อย่างเดียว (`AuditLog`) | มี (อีเมล) | หนึ่งแถวต่อการกระทำของผู้ดูแลหนึ่งครั้ง | FR-24, FR-25 |

ข้อมูลที่ไม่อยู่ในฐานข้อมูล:

- **จำนวนนับของการจำกัดการเข้าระบบ** อยู่ในหน่วยความจำของแอป และเริ่มนับใหม่เมื่อแอปเริ่มทำงานใหม่ (FR-04, TD-08, R3)
- **เกณฑ์ ชื่อประกาศ และ URL ของ tile** อยู่ใน configuration (TD-20, NFR-12)
- **สถานะ** (`VillageStatus`, `SiteStatus` และผลการตัดสินของแต่ละตัวอย่าง) คำนวณตามช่วงวันที่ที่เลือก และไม่ถูกเก็บ (FR-14 ถึง FR-16) เบราว์เซอร์คำนวณด้วยโมดูล Status judge แบบ pure ที่ใช้ร่วมกัน จากทุกผลที่หน้าแผนที่โหลดครั้งเดียว (OQ-28, TRD TD-21) §6 แสดงค่าของสถานะเหล่านี้
- **การเข้าระบบ** บันทึกใน log ของ container เท่านั้น (FR-24, #13)

## 4. รายละเอียดตาราง

### `villages`

หนึ่งแถวต่อหมู่บ้านหนึ่งหมู่บ้านใน sheet `village` การนำเข้าที่มี sheet `village` และ `village_screening` แทนที่ทุกแถว (FR-10)

| คอลัมน์ | ชนิดข้อมูล | Null | ค่าเริ่มต้น | Key / Constraint | ความอ่อนไหว | คำอธิบาย |
|---|---|---|---|---|---|---|
| village_code | text | ไม่ได้ | | PK; CHECK `village_code ~ '^[0-9]{8}$'` | อ่อนไหว | รหัสหมู่บ้าน 8 หลักของกรมการปกครอง (DOPA) เป็น text เพื่อให้เลขศูนย์นำหน้าไม่หาย ตามที่แม่แบบจัดรูปแบบไว้ (#6, #12, FR-11) ทุกหมู่บ้านมีรหัสนี้หรือไม่: A2 |
| village_name | text | ไม่ได้ | | | อ่อนไหว | ชื่อหมู่บ้าน |
| moo | integer | ได้ | | | อ่อนไหว | หมู่ที่ ไม่บังคับในแม่แบบ |
| subdistrict | text | ไม่ได้ | | | อ่อนไหว | ตำบล |
| district | text | ไม่ได้ | | | อ่อนไหว | อำเภอ |
| province | text | ไม่ได้ | | | อ่อนไหว | จังหวัด |
| lat | numeric | ไม่ได้ | | อยู่ในขอบเขตประเทศไทย การนำเข้าเป็นผู้ตรวจ (OQ-20) | อ่อนไหว | ละติจูด ทศนิยม WGS84 (NFR-11) |
| lon | numeric | ไม่ได้ | | อยู่ในขอบเขตประเทศไทย การนำเข้าเป็นผู้ตรวจ (OQ-20) | อ่อนไหว | ลองจิจูด ทศนิยม WGS84 (NFR-11) |

- **Index:** มีเพียง primary key ทุกการค้นหาใช้ `village_code`
- **Check constraint:** `village_code` มี 8 หลัก (FR-11) การนำเข้ายังตรวจว่าช่องที่บังคับถูกกรอกแล้ว (FR-11) ฐานข้อมูลบังคับเพียง `NOT NULL`

### `village_screenings`

จำนวนสองค่าของหมู่บ้านหนึ่งในวันตรวจหนึ่ง (ผลตรวจหมู่บ้าน, `VillageScreening`) ไม่มีแถวใดเก็บข้อมูลของบุคคล (NFR-05) หมู่บ้านที่ไม่มีผลตรวจจะไม่มีแถว (#6)

| คอลัมน์ | ชนิดข้อมูล | Null | ค่าเริ่มต้น | Key / Constraint | ความอ่อนไหว | คำอธิบาย |
|---|---|---|---|---|---|---|
| village_code | text | ไม่ได้ | | PK (คู่กับ `screening_date`); FK → `villages.village_code` | อ่อนไหว | หมู่บ้าน |
| screening_date | date | ไม่ได้ | | PK (คู่กับ `village_code`) | อ่อนไหว | วันตรวจ (#6 ใช้วันตรวจแทนรอบตรวจ) |
| tested_count | integer | ไม่ได้ | | CHECK `tested_count >= 0`; CHECK `high_count <= tested_count` | อ่อนไหว | จำนวนคนที่ตรวจ |
| high_count | integer | ไม่ได้ | | CHECK `high_count >= 0`; CHECK `high_count <= tested_count` | อ่อนไหว | จำนวนคนที่มี total arsenic ในปัสสาวะตั้งแต่ 100 mcg/L ขึ้นไป |

- **Index:** primary key `(village_code, screening_date)` ใช้กับ "วันตรวจล่าสุดในช่วง" (FR-14) และประวัติของหมู่บ้าน (FR-20)
- **Check constraint:** `high_count <= tested_count` จำนวนทั้งสอง `>= 0` และหนึ่งแถวต่อหมู่บ้านต่อวันผ่าน primary key (FR-11, `GLOSSARY.md` `VillageScreening`) ค่าติดลบเป็น error (OQ-20) วันตรวจในอนาคตก็เป็น error เช่นกัน การนำเข้าเป็นผู้ตรวจ เพราะ CHECK เทียบกับวันปัจจุบันไม่ได้ (OQ-20)
- **ไม่มีคอลัมน์ `note`** แม่แบบและ schema ตัดคอลัมน์ `note` ที่เป็นข้อความอิสระออก เพราะอาจมีชื่อคน ซึ่ง NFR-05 ห้าม ข้อนี้เป็นไปตาม OQ-40 แทนแม่แบบใน #12 (OQ-40)

### `sampling_sites`

หนึ่งแถวต่อจุดเก็บตัวอย่างหนึ่งจุด (`SamplingSite`) จุดหนึ่งเป็นของชนิดตัวอย่างเดียว: ที่เดียวกันที่เก็บสองชนิดตัวอย่างนับเป็นสองจุด (`GLOSSARY.md`, #6) จุดที่ย้ายตำแหน่งได้รหัสใหม่ (#6) สำหรับระบบประปา (`water_supply`) หนึ่งจุดคือหนึ่งระบบ ไม่ใช่ตำแหน่งที่เก็บน้ำจริงแต่ละแห่ง (#57, OQ-57) สำหรับน้ำดื่ม (`drinking_water`) หนึ่งจุดคือจุดที่เก็บน้ำ (#64, OQ-58) สำหรับผลิตผลทางการเกษตร (`agricultural_produce`) หนึ่งจุดคือจุดที่เก็บตัวอย่าง ไม่ใช่ที่ปลูก (#65, OQ-59)

| คอลัมน์ | ชนิดข้อมูล | Null | ค่าเริ่มต้น | Key / Constraint | ความอ่อนไหว | คำอธิบาย |
|---|---|---|---|---|---|---|
| medium | sample_medium | ไม่ได้ | | PK (คู่กับ `site_code`) | ทั่วไป | ชนิดตัวอย่าง: sheet รายการที่แถวนี้มาจาก (`water_site`, `water_supply_site`, `drinking_water_site`, `aquatic_animal_site`, `sediment_site`, `agricultural_produce_site`) |
| site_code | text | ไม่ได้ | | PK (คู่กับ `medium`) | อ่อนไหว | รหัสจุด ไม่ซ้ำภายใน sheet ของตน (FR-11) |
| site_name | text | ไม่ได้ | | | อ่อนไหว | ชื่อจุด |
| lat | numeric | ไม่ได้ | | อยู่ในขอบเขตประเทศไทย การนำเข้าเป็นผู้ตรวจ (OQ-20) | อ่อนไหว | ละติจูด ทศนิยม WGS84 (NFR-11) |
| lon | numeric | ไม่ได้ | | อยู่ในขอบเขตประเทศไทย การนำเข้าเป็นผู้ตรวจ (OQ-20) | อ่อนไหว | ลองจิจูด ทศนิยม WGS84 (NFR-11) |

- **Index:** มีเพียง primary key
- **Check constraint:** ไม่มีนอกจากชนิดข้อมูล `site_code` เดียวกันอยู่ได้ภายใต้สองชนิดตัวอย่าง เพราะแม่แบบตรวจความไม่ซ้ำทีละ sheet (FR-11)

### `environmental_samples`

หนึ่งแถวต่อตัวอย่างหนึ่งตัวอย่าง (ตัวอย่างสิ่งแวดล้อม, `EnvironmentalSample`) จุดหนึ่งมีได้หลายตัวอย่างในวันเดียวกัน (#6, FR-11)

| คอลัมน์ | ชนิดข้อมูล | Null | ค่าเริ่มต้น | Key / Constraint | ความอ่อนไหว | คำอธิบาย |
|---|---|---|---|---|---|---|
| id | bigint | ไม่ได้ | generated always as identity | PK | ทั่วไป | ID ของแถว แม่แบบไม่ได้ให้รหัสแก่ตัวอย่าง |
| medium | sample_medium | ไม่ได้ | | FK (คู่กับ `site_code`) → `sampling_sites (medium, site_code)` | ทั่วไป | ชนิดตัวอย่าง: sheet ผลตรวจที่แถวนี้มาจาก (`water`, `water_supply`, `drinking_water`, `aquatic_animal`, `sediment`, `agricultural_produce`) |
| site_code | text | ไม่ได้ | | FK (คู่กับ `medium`) | อ่อนไหว | จุดเก็บตัวอย่าง ต้องมีอยู่ใน sheet รายการของชนิดเดียวกัน (FR-11) |
| sample_date | date | ไม่ได้ | | | อ่อนไหว | วันเก็บตัวอย่าง |
| result | numeric | ได้ | | CHECK คู่กับ `below_detection`; CHECK `result >= 0` | อ่อนไหว | ผลตรวจสารหนูในหน่วยที่คงที่ของ sheet: แหล่งน้ำ mg/L, ระบบประปา mg/L, น้ำดื่ม mg/L, สัตว์น้ำ mg/kg น้ำหนักเปียก, ตะกอนดิน mg/kg น้ำหนักแห้ง, ผลิตผลทางการเกษตร mg/kg (NFR-11) เป็น null เฉพาะเมื่อ `below_detection` เป็น true ค่าติดลบเป็น error (OQ-20) เมื่อ `below_detection` เป็น true แผงด้านข้างแสดงคำว่า ตรวจไม่พบ แทนตัวเลข และตัวอย่างนับเป็น `withinLimit` (OQ-11) |
| below_detection | boolean | ไม่ได้ | | CHECK `below_detection = (result IS NULL)` | อ่อนไหว | เป็น true เมื่อช่อง `result` ในไฟล์มีคำว่า `ตรวจไม่พบ` ตรงตามนี้ (ผลตรวจไม่พบ, `belowDetection`) ไม่เก็บค่า LOD (#5, #6) |
| species | text | ได้ | | CHECK คู่กับ `medium` | อ่อนไหว | ชนิดพันธุ์สัตว์ เฉพาะสัตว์น้ำ |
| tissue | aquatic_tissue | ได้ | | CHECK คู่กับ `medium` | อ่อนไหว | ส่วนที่ตรวจ เฉพาะสัตว์น้ำ |
| arsenic_form | arsenic_form | ได้ | | CHECK คู่กับ `medium` | อ่อนไหว | `total` หรือ `inorganic` สำหรับสัตว์น้ำและผลิตผลทางการเกษตร เป็น `total` เสมอเมื่อเป็น `other_crop` ใช้ตัดสินระหว่างเกินเกณฑ์กับต้องตรวจ inorganic (FR-15) |
| produce_group | produce_group | ได้ | | CHECK คู่กับ `medium` | อ่อนไหว | กลุ่มผลิตผล (`ProduceGroup`) เฉพาะผลิตผลทางการเกษตร ใช้เลือกเกณฑ์ที่ตัดสินตัวอย่าง (FR-15) |
| produce_name | text | ได้ | | CHECK คู่กับ `medium` | อ่อนไหว | ชื่อผลิตผลตามที่กรอกในไฟล์ เฉพาะผลิตผลทางการเกษตร |

- **Index:** `environmental_samples_site_date_idx` บน `(medium, site_code, sample_date)` ใช้กับ "ตัวอย่างของวันเก็บล่าสุดในช่วง" (FR-16) และประวัติของจุด (FR-20) และรองรับ foreign key
- **Check constraint:**
  - `below_detection = (result IS NULL)`: ผลตรวจเป็นตัวเลขหรือตรวจไม่พบ อย่างใดอย่างหนึ่งเท่านั้น ไม่เป็นทั้งสองอย่างและไม่ว่างทั้งสองอย่าง (FR-11)
  - `medium = 'aquatic_animal'` ก็ต่อเมื่อ `species`, `tissue` และ `arsenic_form` ไม่เป็น null ทั้งสามคอลัมน์ สามคอลัมน์นี้บังคับสำหรับสัตว์น้ำ sheet อื่นไม่มี `species` หรือ `tissue` (FR-11, แม่แบบ #12)
  - เมื่อ `medium` เป็น `agricultural_produce` คอลัมน์ `produce_group`, `produce_name` และ `arsenic_form` ต้องไม่เป็น null และ `species` กับ `tissue` ต้องเป็น null ส่วนชนิดอื่นทุกชนิด `produce_group` และ `produce_name` ต้องเป็น null (FR-11, #65)
  - เมื่อ `produce_group` เป็น `other_crop` คอลัมน์ `arsenic_form` ต้องเป็น `total` (FR-11, #65)
  - `result >= 0`: ค่าติดลบเป็น error (OQ-20) `sample_date` ในอนาคตก็เป็น error เช่นกัน การนำเข้าเป็นผู้ตรวจ (OQ-20)
  - `medium` เป็น `water`, `water_supply`, `drinking_water`, `aquatic_animal`, `sediment` หรือ `agricultural_produce` ผ่าน enum foreign key บน `(medium, site_code)` ทำให้ชนิดของตัวอย่างตรงกับชนิดของจุด (FR-11)
- **ไม่มีคอลัมน์ `note`** ด้วยเหตุผลเดียวกับ `village_screenings` (OQ-40)

### `authorized_users`

ผู้ที่ผู้ดูแลเพิ่มไว้ (ผู้ได้รับอนุญาต, `AuthorizedUser`) สิทธิ์อยู่จนกว่าผู้ดูแลจะลบคนนั้นออก (#7, X15) การลบคือลบแถว และลบ session และลิงก์ของผู้ใช้ไปด้วย (FR-07, #10)

| คอลัมน์ | ชนิดข้อมูล | Null | ค่าเริ่มต้น | Key / Constraint | ความอ่อนไหว | คำอธิบาย |
|---|---|---|---|---|---|---|
| id | bigint | ไม่ได้ | generated always as identity | PK | ทั่วไป | ID ของผู้ใช้ |
| email | text | ไม่ได้ | | UNIQUE; CHECK `email = lower(email)`; CHECK `email LIKE '%@%'` | ข้อมูลส่วนบุคคล | อีเมลที่ใช้เข้าระบบ ตัดช่องว่างและแปลงเป็นตัวพิมพ์เล็กก่อนเก็บ ตามที่ทำใน prototype ต้องมี `@` และไม่ซ้ำโดยไม่สนตัวพิมพ์เล็กใหญ่ ซึ่งการแปลงเป็นตัวพิมพ์เล็กกับ unique index ให้ผลนี้ร่วมกัน (OQ-20) |
| real_name | text | ได้ (OQ-38) | | | ข้อมูลส่วนบุคคล | ชื่อจริงที่ผู้ดูแลบันทึก (#7, FR-05) เป็น null สำหรับผู้ดูแลที่คำสั่งบนเซิร์ฟเวอร์สร้าง จนกว่าผู้ดูแลจะกรอก (FR-09, FR-26) |
| agency | text | ได้ (OQ-38) | | | ข้อมูลส่วนบุคคล | หน่วยงานของบุคคลนั้น (#7, FR-05) เป็น null สำหรับผู้ดูแลที่คำสั่งบนเซิร์ฟเวอร์สร้าง จนกว่าผู้ดูแลจะกรอก (FR-09, FR-26) |
| role | user_role | ไม่ได้ | | | ทั่วไป | `viewer` หรือ `admin` (#7) |
| password_hash | text | ได้ | | | ความลับ (hash) | hash แบบ argon2 (NFR-01) เป็น null จนกว่าผู้ใช้จะตั้งรหัสผ่านครั้งแรกผ่านลิงก์ (FR-02) ตามที่ทำใน prototype |

- **Index:** unique index บน `email` (ค้นหาตอนเข้าระบบ FR-01; ปฏิเสธอีเมลซ้ำ FR-05)
- **Check constraint:** `role` ผ่าน enum `user_role` กฎ "ต้องมีผู้ดูแลอย่างน้อยหนึ่งคนเสมอ" (FR-07, FR-08) ไม่ใช่ constraint ของฐานข้อมูล แอปบังคับกฎนี้ใน transaction เดียวกับการเปลี่ยนแปลง หลังล็อกทุกแถวของผู้ดูแลด้วย `SELECT ... FOR UPDATE` ผู้ดูแลสองคนจึงลบกันและกันพร้อมกันไม่ได้ (ตามที่ทำใน prototype) ผู้ดูแลลบหรือลดบทบาทบัญชีของตัวเองไม่ได้ (OQ-19) แอปเป็นผู้ตรวจ การแก้ `real_name` และ `agency` (FR-26) เปลี่ยนเพียงสองคอลัมน์นี้ และไม่ลงบันทึกการกระทำของผู้ดูแล

### `sessions`

หนึ่งแถวต่อ session ที่เข้าระบบอยู่หนึ่ง session (FR-01, FR-03, TD-07) cookie เก็บ token ตารางเก็บเพียง hash ของ token (NFR-01)

| คอลัมน์ | ชนิดข้อมูล | Null | ค่าเริ่มต้น | Key / Constraint | ความอ่อนไหว | คำอธิบาย |
|---|---|---|---|---|---|---|
| token_hash | text | ไม่ได้ | | PK | ความลับ (hash) | hash ของ session token ที่สุ่มขึ้น เป็น SHA-256 แบบ hex ตามที่ทำใน prototype |
| user_id | bigint | ไม่ได้ | | FK → `authorized_users.id` | ทั่วไป | ผู้ใช้ที่เข้าระบบ |
| created_at | timestamptz | ไม่ได้ | now() | | ทั่วไป | เวลาเข้าระบบ session หมดอายุ 7 วันหลังจากนี้ (FR-03) |
| last_seen_at | timestamptz | ไม่ได้ | now() | | ทั่วไป | เวลาของ request ล่าสุด session หมดอายุเมื่อไม่มี request 8 ชั่วโมง (FR-03) |

- **Index:** `sessions_user_id_idx` บน `user_id` FR-02 ปิดทุก session ของผู้ใช้หนึ่งคนเมื่อตั้งรหัสผ่าน และ cascade ของ foreign key ต้องใช้ index นี้เมื่อลบผู้ใช้ (FR-07)
- **Check constraint:** ไม่มี Session guard ตรวจการหมดอายุทุก request แถวที่หมดอายุจะถูกลบเมื่อถูกส่งเข้ามา ตามที่ทำใน prototype การสร้าง session ใหม่ยังลบทุกแถว session ที่หมดอายุด้วย แถวที่ไม่ถูกส่งเข้ามาอีกจึงไม่สะสม ไม่มี job ล้างข้อมูลตามเวลา (OQ-42)

### `password_setup_links`

ลิงก์ตั้งรหัสผ่านที่ใช้ได้หนึ่งลิงก์ของผู้ใช้ (ลิงก์ตั้งรหัสผ่าน, `PasswordSetupLink`) การใช้ลิงก์ การออกลิงก์ใหม่แทน หรือการลบผู้ใช้ จะลบแถวนี้ ไม่มีแถวของลิงก์ที่ใช้แล้วหรือถูกแทนที่แล้ว (FR-02, FR-06, FR-07, ตามที่ทำใน prototype)

| คอลัมน์ | ชนิดข้อมูล | Null | ค่าเริ่มต้น | Key / Constraint | ความอ่อนไหว | คำอธิบาย |
|---|---|---|---|---|---|---|
| token_hash | text | ไม่ได้ | | PK | ความลับ (hash) | hash ของ token ลิงก์ที่สุ่มขึ้น (NFR-01) เป็น SHA-256 แบบ hex ตามที่ทำใน prototype |
| user_id | bigint | ไม่ได้ | | UNIQUE; FK → `authorized_users.id` | ทั่วไป | ผู้ใช้ที่ลิงก์นี้ออกให้ UNIQUE: หนึ่งลิงก์ที่ใช้ได้ต่อผู้ใช้ (`GLOSSARY.md`, #15) |
| expires_at | timestamptz | ไม่ได้ | | | ทั่วไป | เวลาที่ออกลิงก์บวก 72 ชั่วโมง (FR-02, FR-06, #10) |

- **Index:** unique index บน `user_id`
- **Check constraint:** ไม่มี การออกลิงก์ลบแถวเดิมของผู้ใช้และเพิ่มแถวใหม่ใน transaction เดียว (FR-06, ตามที่ทำใน prototype) การใช้ลิงก์ลบแถว ตั้งรหัสผ่าน และลบ session ของผู้ใช้ใน transaction เดียว ถ้าการลบไม่พบแถว แปลว่าลิงก์ถูกใช้ไปแล้ว และ request จะถูกปฏิเสธ (FR-02, ตามที่ทำใน prototype) การออกลิงก์ยังลบทุกแถวลิงก์ที่หมดอายุของผู้ใช้ทุกคนด้วย ไม่มี job ล้างข้อมูลตามเวลา (OQ-42)

### `imports`

หนึ่งแถวต่อการนำเข้าที่สำเร็จหนึ่งครั้ง พร้อมไฟล์ต้นฉบับ (การนำเข้า, `Import`, FR-10, FR-12) ไฟล์ถูกเขียนใน transaction เดียวกับข้อมูลที่ไฟล์แทนที่ (#16, TD-12) ไฟล์ที่ถูกปฏิเสธไม่ถูกเก็บ และการนำเข้าที่ถูกปฏิเสธไม่ลงบันทึกการกระทำของผู้ดูแล (OQ-23)

| คอลัมน์ | ชนิดข้อมูล | Null | ค่าเริ่มต้น | Key / Constraint | ความอ่อนไหว | คำอธิบาย |
|---|---|---|---|---|---|---|
| id | bigint | ไม่ได้ | generated always as identity | PK | ทั่วไป | ID ของการนำเข้า |
| file_name | text | ไม่ได้ | | | อ่อนไหว | ชื่อไฟล์ตามที่อัปโหลด ใช้ระบุไฟล์ในรายการบันทึกการกระทำของผู้ดูแล (FR-24) |
| content | bytea | ไม่ได้ | | | อ่อนไหว | `.xlsx` ต้นฉบับ ครบทุก byte (FR-12, TD-12) ไม่เกิน 10 MB การนำเข้าตรวจก่อนเขียน (OQ-12) แม่แบบไม่มีคอลัมน์ `note` ที่เป็นข้อความอิสระ ไฟล์จึงไม่มีช่องที่มีไว้ใส่ข้อมูลส่วนบุคคล (OQ-40) |
| data_kinds | data_kind[] | ไม่ได้ | | CHECK `cardinality(data_kinds) >= 1` | ทั่วไป | คู่ sheet ที่มีในไฟล์ ซึ่งคือชนิดข้อมูลที่การนำเข้านี้แทนที่ (FR-10, FR-24) |
| imported_by_email | text | ไม่ได้ | | | ข้อมูลส่วนบุคคล | อีเมลของผู้ดูแลที่นำเข้า คัดลอกไว้ตอนนำเข้า (FR-12) ไม่ใช่ foreign key เก็บไว้จนจบการนำร่อง (OQ-39) |
| imported_at | timestamptz | ไม่ได้ | now() | | ทั่วไป | เวลาที่นำเข้า (FR-12) |

- **Index:** มีเพียง primary key การนำเข้าเกิดไม่บ่อย ตารางจึงเล็ก (OQ-13)
- **Check constraint:** มีชนิดข้อมูลอย่างน้อยหนึ่งชนิด การนำเข้าไฟล์ครั้งก่อนอีกครั้ง (FR-13) เป็นการนำเข้าปกติ: ผู้ดูแลดาวน์โหลดไฟล์แล้วอัปโหลด และการนำเข้าเพิ่มแถวใหม่ที่มีสำเนาไฟล์ของตัวเอง (OQ-24) ไม่มีคอลัมน์ที่ชี้ไปยังแถวเดิม ไม่มี `reimport_of` (OQ-41)
- **ไม่มีการแก้หรือลบในแอป** แอปไม่เปลี่ยนหรือลบไฟล์ที่เก็บไว้ (FR-12) ไฟล์จะหายไปเมื่อทำลายฐานข้อมูลตอนจบการนำร่องเท่านั้น (NFR-07)

### `audit_log`

บันทึกการกระทำของผู้ดูแลที่เพิ่มได้อย่างเดียว (`AuditLog`, FR-24, NFR-10) ไม่บันทึกการดูข้อมูลและการเข้าระบบ (#13)

| คอลัมน์ | ชนิดข้อมูล | Null | ค่าเริ่มต้น | Key / Constraint | ความอ่อนไหว | คำอธิบาย |
|---|---|---|---|---|---|---|
| id | bigint | ไม่ได้ | generated always as identity | PK | ทั่วไป | ID ของรายการ ใช้เป็นลำดับของรายการด้วย |
| created_at | timestamptz | ไม่ได้ | now() | | ทั่วไป | เวลาที่เกิดการกระทำ (FR-24) |
| actor_email | text | ไม่ได้ | | | ข้อมูลส่วนบุคคล | อีเมลของผู้ดูแลที่กระทำ คัดลอกไว้ตอนนั้น ไม่ใช่ foreign key เก็บไว้จนจบการนำร่อง (OQ-39) ทุกรายการมีผู้ดูแลที่เข้าระบบอยู่เป็นผู้กระทำ เพราะไม่บันทึกคำสั่งบนเซิร์ฟเวอร์ (FR-09) (OQ-07) |
| action | audit_action | ไม่ได้ | | | ทั่วไป | สิ่งที่ผู้ดูแลทำ (§6) |
| target_email | text | ได้ | | CHECK คู่กับ `action` | ข้อมูลส่วนบุคคล | อีเมลของผู้ใช้ที่ถูกกระทำ คัดลอกไว้ตอนนั้น มีค่าสำหรับ `add_user`, `remove_user`, `issue_link` และ `change_role` |
| role | user_role | ได้ | | CHECK คู่กับ `action` | ทั่วไป | บทบาทที่ให้ มีค่าสำหรับ `add_user` และ `change_role` |
| import_id | bigint | ได้ | | FK → `imports.id`; CHECK คู่กับ `action` | ทั่วไป | การนำเข้า ซึ่งระบุไฟล์และชนิดข้อมูลที่แทนที่ (FR-24) มีค่าสำหรับ `import` เท่านั้น |

- **Index:** มีเพียง primary key หน้าของผู้ดูแลแสดงรายการใหม่สุดก่อนตาม `id` หน้าละ 50 รายการ ไม่มีตัวกรอง (FR-25, OQ-51) การกระทำของผู้ดูแลมีน้อย primary key จึงพอ (OQ-13)
- **Check constraint:**
  - `import_id IS NOT NULL` ก็ต่อเมื่อ `action = 'import'`
  - `target_email IS NOT NULL` ก็ต่อเมื่อ `action` เป็น `add_user`, `remove_user`, `issue_link` หรือ `change_role`
  - `role IS NOT NULL` ก็ต่อเมื่อ `action` เป็น `add_user` หรือ `change_role`
- **เพิ่มได้อย่างเดียวในระดับฐานข้อมูล (เสนอในเอกสารนี้; NFR-10 ให้เอกสารนี้เป็นผู้กำหนด):** row trigger แบบ `BEFORE UPDATE OR DELETE` และ statement trigger แบบ `BEFORE TRUNCATE` บน `audit_log` แจ้ง error trigger นี้หยุดการแก้ไขผ่านการเข้าถึงฐานข้อมูลของแอปไม่ว่าจะใช้ role ใด ซึ่งเป็นสิ่งที่การวัดของ NFR-10 ทดสอบ
- **Database role (OQ-43):** service `migrate` เชื่อมต่อด้วย role ที่เป็นเจ้าของ schema แอปเชื่อมต่อด้วย role แยกต่างหาก บน `audit_log` role นี้มีเพียง `SELECT` และ `INSERT` และถูกถอนสิทธิ์ `UPDATE`, `DELETE` และ `TRUNCATE` สิทธิ์เหล่านี้เป็นด่านที่สองหลัง trigger
- **Transaction เดียว (OQ-26):** การกระทำของผู้ดูแลแต่ละครั้งกับแถว `audit_log` ของการกระทำนั้นเขียนใน transaction เดียว ถ้าเขียนรายการไม่สำเร็จ การกระทำถูกยกเลิก

## 5. ความสัมพันธ์

| จากตาราง | ไปยังตาราง | ประเภท | FK | เมื่อลบ |
|---|---|---|---|---|
| `village_screenings` | `villages` | N:1 | `village_code` | CASCADE การนำเข้าลบและโหลดทั้งสอง sheet ของคู่ใหม่ ผลตรวจหมู่บ้านอยู่ได้นานกว่าหมู่บ้านของตนไม่ได้ |
| `environmental_samples` | `sampling_sites` | N:1 | `(medium, site_code)` | CASCADE การนำเข้าลบและโหลดทั้งสอง sheet ของคู่ใหม่ ตัวอย่างอยู่ได้นานกว่าจุดของตนไม่ได้ |
| `sessions` | `authorized_users` | N:1 | `user_id` | CASCADE การลบผู้ใช้ปิดทุก session ทันที (FR-07, #10; ตามที่ทำใน prototype) |
| `password_setup_links` | `authorized_users` | 0..1:1 | `user_id` (UNIQUE) | CASCADE การลบผู้ใช้ทำให้ลิงก์ใช้ไม่ได้ (FR-07, #10, #15; ตามที่ทำใน prototype) |
| `audit_log` | `imports` | N:0..1 | `import_id` | RESTRICT แอปไม่ลบการนำเข้าใด (FR-12) และรายการบันทึกต้องไม่เปลี่ยนเลย (NFR-10) |

**การนำเข้าแทนที่ข้อมูลอย่างไร (FR-10)** สำหรับแต่ละชนิดข้อมูลในไฟล์ transaction เดียวลบแถวรายการของชนิดนั้น (`villages` หรือ `sampling_sites` ที่ `medium` ตรงกัน) ซึ่ง cascade ไปลบผลตรวจ จากนั้นเพิ่มแถวรายการและแถวผลตรวจจากไฟล์ เพิ่มแถว `imports` และแถว `audit_log` ใน transaction เดียวกัน (OQ-26) ชนิดที่ไม่อยู่ในไฟล์ไม่ถูกแตะ ความล้มเหลวใดก็ตามจะ roll back ทั้ง transaction (FR-10, FR-12) เสนอในเอกสารนี้: transaction เริ่มด้วยการขอ advisory lock ระดับ transaction (`pg_advisory_xact_lock`) เพื่อให้การนำเข้าสองครั้งทำงานทีละครั้ง แทนที่จะล้มเหลวเพราะชนแถวของกันและกัน

## 6. Enum และตารางอ้างอิง

**Enum ที่เก็บในฐานข้อมูล** (PostgreSQL enum):

| ชื่อ | ค่าที่อนุญาต | ความหมาย |
|---|---|---|
| `sample_medium` | `water`, `water_supply`, `drinking_water`, `aquatic_animal`, `sediment`, `agricultural_produce` | ชนิดตัวอย่าง (`SampleMedium`, `GLOSSARY.md`) `water` คือแหล่งน้ำ ซึ่งรวมน้ำดิบก่อนเข้าระบบประปา `water_supply` คือระบบประปา หมายถึงน้ำที่ผ่านการผลิตแล้วของระบบประปาหนึ่งระบบ (#57) `drinking_water` คือน้ำดื่ม หมายถึงน้ำที่จัดไว้ให้ดื่มโดยเฉพาะ เช่น น้ำบรรจุขวด น้ำจากตู้หยอดเหรียญ หรือน้ำที่ผ่านเครื่องกรอง (#64) ตะกอนดินคือตะกอนท้องน้ำในแหล่งน้ำผิวดินเท่านั้น `agricultural_produce` คือผลิตผลทางการเกษตร หมายถึงข้าวและพืชอื่นที่คนกิน (#65) |
| `data_kind` | `village`, `water`, `water_supply`, `drinking_water`, `aquatic_animal`, `sediment`, `agricultural_produce` | คู่ sheet ที่การนำเข้าแทนที่ได้ (#6, #57, #64, #65) `village` = `village` + `village_screening`; แต่ละชนิดตัวอย่าง = sheet `*_site` ของตน + sheet ผลตรวจของตน ชื่อนี้เสนอในเอกสารนี้ glossary ไม่มีคำนี้ |
| `arsenic_form` | `total`, `inorganic` | รูปแบบสารหนูที่ตรวจในตัวอย่างสัตว์น้ำหรือผลิตผลทางการเกษตร (แม่แบบ #12, #65, FR-11) |
| `aquatic_tissue` | `เนื้อ`, `ทั้งตัว`, `อื่นๆ` | ส่วนที่ตรวจ ค่าเป็นภาษาไทยตามที่แม่แบบใช้ (#12) |
| `produce_group` | `polished_rice`, `husked_rice`, `other_crop` | กลุ่มผลิตผล (`ProduceGroup`, `GLOSSARY.md`): ข้าวขัดสี, ข้าวกล้อง, พืชอื่น แม่แบบใช้คำไทย (#65) |
| `user_role` | `viewer`, `admin` | บทบาทของผู้ได้รับอนุญาต (ผู้ดู, ผู้ดูแล; #7) |
| `audit_action` | `import`, `add_user`, `remove_user`, `issue_link`, `change_role` | การกระทำของผู้ดูแลที่ถูกบันทึก (FR-24, `GLOSSARY.md` `AuditLog`) การนำเข้าไฟล์ครั้งก่อนอีกครั้ง (FR-13) เป็น `import` ปกติ ไม่แยกในบันทึก (OQ-41) คำสั่งบนเซิร์ฟเวอร์ (FR-09) ไม่เพิ่ม action หรือชนิดผู้กระทำ เพราะไม่ถูกบันทึก (OQ-07) การนำเข้าที่ถูกปฏิเสธไม่ถูกบันทึก (OQ-23) การแก้ชื่อจริงหรือหน่วยงาน (FR-26) ไม่ถูกบันทึก |

**ค่าที่คำนวณ** (ไม่เก็บ; แสดงไว้เพื่อให้ App Flow และโค้ดใช้ชื่อเดียวกัน):

| ชื่อ | ค่าที่อนุญาต | ความหมาย |
|---|---|---|
| `VillageStatus` | `detected` (พบ), `not_detected` (ตรวจแล้วไม่พบ), `not_screened` (ยังไม่ได้ตรวจ) | จากผลตรวจล่าสุดของหมู่บ้านในช่วง (FR-14) หมู่บ้าน `not_screened` ไม่ถูกวาดบนแผนที่ สถานะนี้แสดงเฉพาะในแผงด้านข้าง ข้อนี้เป็นไปตาม #6 (OQ-10) |
| `SiteStatus` | `exceedsLimit` (เกินเกณฑ์), `needsInorganicTest` (ต้องตรวจ inorganic), `withinLimit` (ไม่เกินเกณฑ์, OQ-44), `no_samples_in_range` (จุดที่ไม่มีผลในช่วง) | จากตัวอย่างที่แย่ที่สุดของวันเก็บล่าสุดของจุดในช่วง (FR-16, FR-21) ตะกอนดินมีเกณฑ์เดียวที่ 10 mg/kg ส่วน 33 mg/kg เป็นเพียงหมายเหตุในแผงด้านข้าง ไม่มีสถานะหรือสีของตัวเอง ข้อนี้เป็นไปตาม OQ-06 แทน #5 และ #8 (OQ-06) ตัวอย่างผลิตผลทางการเกษตรแต่ละตัวตัดสินด้วยเกณฑ์ของกลุ่มผลิตผลของตัวเอง และตัวอย่างที่แย่ที่สุดยังเป็นตัวตัดสินจุด (OQ-59) จุดที่ตัวอย่างบางส่วนหรือทั้งหมดตรวจไม่พบและไม่มีตัวอย่างใดเกินเกณฑ์ เป็น `withinLimit` และแสดงสีเขียว ข้อนี้เป็นไปตาม OQ-11 แทนสีเทาของ #8 (OQ-11) จุด `no_samples_in_range` แสดงเป็น marker กลวงรูปทรงเดียวกับชนิดตัวอย่าง ขอบสีเทา (OQ-52) |
| ผลการตัดสินตัวอย่าง | `exceedsLimit`, `needsInorganicTest`, `belowDetection` (ผลตรวจไม่พบ), `withinLimit` (ไม่เกินเกณฑ์, OQ-44) | ตัวอย่างหนึ่งตัวอย่างที่ตัดสินเทียบกับเกณฑ์ที่ตั้งไว้ของชนิดตัวอย่างนั้น หรือของกลุ่มผลิตผลสำหรับผลิตผลทางการเกษตร (FR-15) `belowDetection` นับเป็น `withinLimit` (OQ-11) |

**สถานะที่อนุมาน** (ไม่มีคอลัมน์สถานะ; แต่ละสถานะมาจากการมีหรือไม่มีแถวและเวลาในแถว):

| Entity | สถานะ | Schema แสดงอย่างไร |
|---|---|---|
| ผู้ได้รับอนุญาต | ยังไม่มีรหัสผ่าน | `password_hash IS NULL` |
| ผู้ได้รับอนุญาต | มีรหัสผ่านแล้ว | `password_hash IS NOT NULL` |
| ลิงก์ตั้งรหัสผ่าน | ใช้ได้ | มีแถว และ `expires_at > now()` |
| ลิงก์ตั้งรหัสผ่าน | หมดอายุ | มีแถว และ `expires_at <= now()` |
| ลิงก์ตั้งรหัสผ่าน | ใช้แล้ว ถูกแทนที่ หรือผู้ใช้ถูกลบ | ไม่มีแถว |
| Session | ใช้ได้ | มีแถว, `now() - last_seen_at < 8 hours` และ `now() - created_at < 7 days` |
| Session | สิ้นสุดแล้ว | อยู่นอกขีดจำกัดเหล่านั้น หรือไม่มีแถว |

App Flow §5 จับคู่ชื่อสถานะแต่ละชื่อของตนกับสถานะที่ได้มาเหล่านี้ และค่าสถานะใน §5.4 ของ App Flow คือค่าที่คำนวณด้านบน

## 7. การเข้าถึงข้อมูลและความเป็นส่วนตัว

แอปเข้าถึงฐานข้อมูลผ่าน connection pool เดียว ไม่ใช้ row-level security ของ PostgreSQL เพราะผู้ดูและผู้ดูแลเป็นบทบาทของแอป ไม่ใช่ role ของฐานข้อมูล Session guard และ server `load` function และ form action แต่ละตัวบังคับใช้แถวด้านล่าง (TRD §8, FR-03) database role มีไว้เพียงแยกแอปออกจาก migration: role ของแอปเปลี่ยน `audit_log` ไม่ได้ (§4, OQ-43)

| บทบาท (SRS §2.3) | ตาราง | สิทธิ์ (R/W/D) | เงื่อนไขระดับแถว | ตอบ |
|---|---|---|---|---|
| ผู้ดู | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples` | R | ทุกแถว ไม่แบ่งสิทธิ์ข้อมูลหมู่บ้าน (#7, A5) | NFR-05; FR-03, FR-17 ถึง FR-21 |
| ผู้ดู | `authorized_users`, `sessions` | R | เฉพาะผู้ใช้และ session ของตนเอง ผ่าน Session guard | NFR-01; FR-03 |
| ผู้ดู | `password_setup_links`, `imports`, `audit_log` | ไม่มี | | NFR-10; FR-03, FR-25 |
| ผู้ดูแล | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples` | R, W, D | เขียนและลบได้ผ่านการนำเข้าทั้งชนิดข้อมูลเท่านั้น (FR-10) ไม่มีการแก้ทีละแถว (X7) | NFR-05, NFR-11; FR-10 |
| ผู้ดูแล | `imports` | R, W | เพิ่มได้เฉพาะเมื่อการนำเข้าสำเร็จ ไม่มีการแก้หรือลบ | NFR-07; FR-12, FR-13 |
| ผู้ดูแล | `authorized_users` | R, W, D | ทุกแถว ห้ามกระทบผู้ดูแลคนสุดท้าย (FR-07, FR-08) ห้ามกระทบบัญชีของผู้ดูแลเอง ต้องให้ผู้ดูแลคนอื่นลบหรือลดบทบาท (OQ-19) แก้ `real_name` และ `agency` ของผู้ใช้คนใดก็ได้ (FR-26) | NFR-01; FR-05 ถึง FR-08, FR-26 |
| ผู้ดูแล | `password_setup_links` | W, D | ออกให้ผู้ใช้คนใดก็ได้ token แสดงครั้งเดียวและไม่ถูกอ่านกลับ (FR-05, FR-06) | NFR-01 |
| ผู้ดูแล | `sessions` | D | ทางอ้อม: การลบผู้ใช้ลบ session ของผู้ใช้นั้น (FR-07) | NFR-01 |
| ผู้ดูแล | `audit_log` | R, W | อ่านได้ทั้งหมด (FR-25); เพิ่มได้อย่างเดียว ผ่านการกระทำใน FR-24 ใน transaction เดียวกับการกระทำ (OQ-26) ไม่มีการแก้หรือลบ trigger และสิทธิ์ของ role ของแอปป้องกันไว้ (OQ-43) | NFR-10 |
| ผู้ดูแลเซิร์ฟเวอร์ | ทุกตาราง | R, W, D ในระดับฐานข้อมูล | เข้าถึง shell ของ container และฐานข้อมูล (TD-09) คำสั่งบนเซิร์ฟเวอร์เขียน `authorized_users` และ `password_setup_links` (FR-09) trigger ของ `audit_log` ยังป้องกันการแก้ไข เว้นแต่ผู้ดูแลเซิร์ฟเวอร์จะลบ trigger ใน migration | NFR-08, NFR-09, NFR-10 |
| ผู้ถือลิงก์ตั้งรหัสผ่าน | `password_setup_links`, `authorized_users`, `sessions` | R, W, D | เฉพาะแถวที่ `token_hash` ตรงกับลิงก์ ตั้ง `password_hash` ของผู้ใช้นั้น ลบลิงก์ และลบ session ของผู้ใช้นั้น (FR-02) | NFR-01, NFR-02 |

| หัวข้อ | การทำในฐานข้อมูล | ตอบ |
|---|---|---|
| การเข้ารหัส | รหัสผ่าน: hash แบบ argon2 (`authorized_users.password_hash`) token ของ session และของลิงก์: hash แบบ SHA-256 ตามที่ทำใน prototype (`sessions.token_hash`, `password_setup_links.token_hash`) ไม่มีคอลัมน์ใดถูกเข้ารหัส และไม่มีคอลัมน์ใดเก็บความลับในรูปที่อ่านได้ volume ของฐานข้อมูลไม่เข้ารหัสขณะจัดเก็บ เจ้าของ repo ยอมรับความเสี่ยงนี้ (OQ-33) ข้อมูลสำรองไม่เข้ารหัส (R6) คอลัมน์ข้อมูลส่วนบุคคล (`authorized_users.email`, `real_name`, `agency`; `imports.imported_by_email`; `audit_log.actor_email`, `target_email`) เก็บเป็นข้อความธรรมดา เพราะต้องอ่านได้เพื่อเข้าระบบและเพื่อแสดงบันทึกการกระทำของผู้ดูแล | NFR-01, NFR-08 |
| การเก็บรักษา | ทุกตาราง รวมถึงไฟล์ต้นฉบับ: เก็บไว้จนจบการนำร่องหรือย้ายระบบ แล้วทำลายพร้อม LXC, volume และ snapshot ของ LXC (NFR-07, #13) ข้อมูลตัวอย่าง: ถูกแทนที่ทุกครั้งที่นำเข้าชนิดนั้น (FR-10) ฉบับก่อนหน้าเหลืออยู่เฉพาะใน `imports.content` ผู้ใช้: ถูกลบเมื่อลบออก พร้อม session และลิงก์ (FR-07) อีเมลของผู้ใช้ที่ถูกลบยังอยู่ใน `imports` และ `audit_log` จนจบการนำร่อง แล้วถูกลบพร้อมข้อมูลอื่นตาม NFR-07 (OQ-39) session และลิงก์ที่หมดอายุถูกลบเมื่อสร้างแถวใหม่ในตารางเดียวกัน ไม่มี job ล้างข้อมูล (OQ-42) แถวที่ถูกลบยังอยู่ใน snapshot ประจำคืน 7 ชุด ได้นานสูงสุด 7 วัน (TD-19) | NFR-07, NFR-08 |
| ไม่มีข้อมูลรายบุคคล | `village_screenings` เก็บเพียง `tested_count` และ `high_count` ต่อหมู่บ้านต่อวัน ไม่มีตารางใดมีคอลัมน์ชื่อ เลขประจำตัว หรือผลรายบุคคล ไม่มีตารางใดและไม่มี sheet ใดในแม่แบบที่มีคอลัมน์ `note` ที่เป็นข้อความอิสระ ข้อนี้เป็นไปตาม OQ-40 แทนแม่แบบใน #12 (OQ-40) | NFR-05 |
| บันทึกการกระทำ | `audit_log`: หนึ่งแถวต่อการนำเข้า การเพิ่มผู้ใช้ การลบผู้ใช้ การออกลิงก์ และการเปลี่ยนบทบาท พร้อมผู้กระทำ การกระทำ เป้าหมาย และเวลา (FR-24) เพิ่มได้อย่างเดียวผ่าน trigger และสิทธิ์ของ role ของแอป (§4, OQ-43) แต่ละรายการเขียนใน transaction เดียวกับการกระทำ (OQ-26) ไม่บันทึกคำสั่งบนเซิร์ฟเวอร์และการนำเข้าที่ถูกปฏิเสธ (OQ-07, OQ-23) | NFR-10 |
| ใส่ข้อมูลจริงหลังทดสอบการกู้คืนเท่านั้น | ไม่มีกลไกใน schema การวัดของ NFR-06 เทียบวันที่ทดสอบการกู้คืนกับ `imports.imported_at` แรก และแถวแรกของ `audit_log` ที่ `action = 'import'` | NFR-06 |

## 8. Migration

- **เครื่องมือ:** Drizzle ORM schema เขียนด้วย TypeScript; drizzle-kit สร้างไฟล์ SQL migration ซึ่งถูกตรวจทานและ commit ลง git (#16, TD-04) service `migrate` ใน Compose ที่รันครั้งเดียวแล้วจบ ใช้ migration เหล่านี้ก่อนแอปเริ่มทำงาน ถ้า migration ล้มเหลว แอปไม่เริ่มทำงาน (TD-05, NFR-09)
- **กฎ:**
  - ผู้ดูแลเซิร์ฟเวอร์รัน `pg_dump` ด้วยมือก่อนการอัปเกรดที่มี migration (TD-05, NFR-09) drizzle-kit ไม่เขียน down migration การย้อนกลับจึงหมายถึงการกู้คืน dump นั้น
  - trigger ของ `audit_log` (§4), CHECK constraint ใน §4 และการให้และถอนสิทธิ์ของ role ของแอป (§4, OQ-43) เขียนลงใน SQL migration ด้วยมือ ถ้า drizzle-kit ไม่สร้างให้ ไฟล์ SQL ที่ตรวจทานแล้วคือหลักฐาน
  - การเปลี่ยน enum ใน §6 หรือคอลัมน์ที่เก็บข้อมูลจริง เป็น migration ที่ต้องตรวจทานเหมือน migration อื่น การอัปเกรด PostgreSQL ข้ามเวอร์ชันหลักต้องทดสอบการกู้คืนใหม่ (#13, NFR-08)
  - migration ที่เพิ่มค่าใน enum ต้องไม่ใช้ค่านั้นเอง PostgreSQL ไม่ยอมให้ใช้ใน transaction เดียวกับที่เพิ่ม `0006_water_supply.sql` เพิ่มเพียง `water_supply` ใน `sample_medium` และ `data_kind` ต่อจาก `water` และไม่เปลี่ยนแถวใด (#57) `0007_drinking_water.sql` ทำแบบเดียวกันกับ `drinking_water` ต่อจาก `water_supply` (#64) ตัวรัน migration อาจรันทุกไฟล์ที่ค้างอยู่ใน transaction เดียว การแยกไฟล์จึงไม่ช่วย `0008_agricultural_produce.sql` เพิ่ม `agricultural_produce` เป็นค่าสุดท้าย พร้อมคอลัมน์ที่เป็น null ได้สองคอลัมน์และ check สองข้อ check ที่ระบุชื่อชนิดใหม่เทียบ `medium::text` ไม่ใช่ค่าใน enum การรันครั้งเดียวจึงสำเร็จทั้งบนฐานข้อมูลว่างและบนฐานข้อมูลของเวอร์ชันก่อน (#65)
  - การพัฒนาและ CI ใช้ข้อมูลสมมติเท่านั้น (NFR-06, NFR-04) การพัฒนาทำบนเครื่องของนักพัฒนาด้วย Docker Compose และ CI ทดสอบกับ PostgreSQL จริง ไม่มีฐานข้อมูล staging (OQ-34)
- **การย้ายข้อมูลจากระบบเดิม:** ไม่มี ไม่มีระบบก่อนหน้า ข้อมูลจริงเข้าระบบผ่านการนำเข้าเท่านั้น (FR-10) หลังการทดสอบการกู้คืนครั้งแรก (NFR-06)

## 9. ประวัติการเปลี่ยน schema

| เวอร์ชัน | วันที่ | Migration | การเปลี่ยนแปลง | ผู้เขียน |
|---|---|---|---|---|
| 0.1 | 2026-12-08 | ยังไม่มี: ยังไม่มี migration | ฉบับร่างแรกของ schema ที่เสนอ: เก้าตาราง enum ที่เก็บหกตัว จาก SRS v0.1 และ TRD v0.1 (Draft) รอบตรวจความสอดคล้องสุดท้ายของเอกสารทั้งชุด: ลงทะเบียน OQ-SCH-1 ถึง OQ-SCH-8 ใน SRS §6.4 เป็น OQ-37 ถึง OQ-44 และลบรายการท้ายเอกสาร; ตรวจ §6 กับ App Flow §5 แล้ว | Document-writer (agent) ตามคำสั่ง `complete-document as-dashboard` ของเจ้าของ repo |
| 0.2 | 2026-12-09 | ยังไม่มี: ยังไม่มี migration | ปิดคำถามที่ยังเปิดอยู่ตามคำตอบของเจ้าของ repo (OQ-06, OQ-07, OQ-10, OQ-11, OQ-12, OQ-13, OQ-18, OQ-19, OQ-20, OQ-23, OQ-24, OQ-26, OQ-28, OQ-33, OQ-34, OQ-37 ถึง OQ-44, OQ-51, OQ-52) ตัดคอลัมน์ `note` ทั้งสอง; `real_name` และ `agency` เป็น null ได้; ตั้งชื่อ `withinLimit`; เพิ่ม check `>= 0` และ check ของอีเมล; ระบุ database role และกฎ transaction เดียวของ `audit_log`; ลบ session และลิงก์ที่หมดอายุเมื่อเพิ่มแถวใหม่ | Document-writer (AI agent) |
| 0.3 | 2026-12-24 | `drizzle/0006_water_supply.sql` | เพิ่ม `water_supply` (ระบบประปา) ใน `sample_medium` และ `data_kind` ต่อจาก `water` (issue #57, OQ-57) ไม่มีตาราง คอลัมน์ constraint หรือสิทธิ์ใดเปลี่ยน บทนำระบุแล้วว่า schema และ migration อยู่ที่ไหน | Craftman (AI agent) |
| 0.4 | 2026-12-24 | `drizzle/0007_drinking_water.sql` | เพิ่ม `drinking_water` (น้ำดื่ม) ใน `sample_medium` และ `data_kind` ต่อจาก `water_supply` (issue #64, OQ-58) ไม่มีตาราง คอลัมน์ constraint หรือสิทธิ์ใดเปลี่ยน | Craftman (AI agent) |
| 0.5 | 2026-12-24 | `drizzle/0008_agricultural_produce.sql` | เพิ่ม `agricultural_produce` (ผลิตผลทางการเกษตร) เป็นค่าสุดท้ายใน `sample_medium` และ `data_kind` (issue #65, OQ-59) เพิ่ม enum `produce_group` คอลัมน์ `produce_group` และ `produce_name` ของ `environmental_samples` และ CHECK constraint สองข้อ ไม่มีตารางหรือสิทธิ์ใดเปลี่ยน และไม่มีแถวเดิมเปลี่ยน ER diagram แสดงสองคอลัมน์นี้แล้ว | Craftman (AI agent) |
