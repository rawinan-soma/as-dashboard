# เอกสารข้อกำหนดทางเทคนิค (TRD): Dashboard แผนที่สารหนู (Arsenic map dashboard)

| | |
|---|---|
| **เจ้าของเอกสาร** | ไม่ทราบ (OQ-TRD-1) |
| **ผู้ตรวจทาน** | ไม่ทราบ (OQ-TRD-1) |
| **เวอร์ชัน** | 0.1 |
| **วันที่** | 2026-12-08 |
| **สถานะ** | Draft |
| **มาจาก** | [SRS](srs.th.md) v0.1 (Draft; คำสั่ง `complete-document` ของเจ้าของ repo คือการอนุญาตให้เขียนต่อจาก Draft); issues [#9](https://github.com/rawinan-soma/as-dashboard/issues/9), [#10](https://github.com/rawinan-soma/as-dashboard/issues/10), [#13](https://github.com/rawinan-soma/as-dashboard/issues/13), [#14](https://github.com/rawinan-soma/as-dashboard/issues/14), [#15](https://github.com/rawinan-soma/as-dashboard/issues/15), [#16](https://github.com/rawinan-soma/as-dashboard/issues/16); prototype การเข้าระบบบน branch `prototype/password-login` (#15) |

> **เอกสารนี้ตอบคำถามว่า "เราจะสร้างสิ่งที่ SRS กำหนดอย่างไร"** เอกสารนี้ไม่เพิ่มความต้องการใด ทุกองค์ประกอบของการออกแบบอ้าง FR-nn, NFR-nn หรือส่วนต่อประสานใน SRS เมื่องานออกแบบพบสิ่งที่ขาดหรือยังไม่ได้ตัดสิน เอกสารนี้ให้รหัสชั่วคราว `OQ-TRD-n` แก่สิ่งนั้น ขั้นสุดท้ายของการทำเอกสารทั้งชุดจะย้ายแต่ละข้อไปไว้ใน SRS §6.4 พร้อมเลข OQ ถาวร

**ยังไม่มีอะไรถูกสร้าง** branch `main` ไม่มีโค้ดของแอป lockfile หรือไฟล์ infrastructure ทุกการตัดสินใจด้านล่างมาจาก issue ที่ปิดแล้วซึ่งเจ้าของ repo เขียน และแต่ละแถวอ้าง issue นั้น prototype การเข้าระบบ (#15) เป็นโค้ดที่ทิ้งได้ ที่ใดที่เอกสารนี้ใช้ prototype เป็นหลักฐาน จะเขียนว่า "ตามที่ทำใน prototype" คำศัพท์เป็นไปตาม [`GLOSSARY.md`](../../GLOSSARY.md) และ SRS §6.1

## 1. ภาพรวมทางเทคนิค

ระบบเป็นแอป SvelteKit 2 ตัวเดียวบน Node 24 เขียนด้วย TypeScript แบบ strict ซึ่งให้บริการทั้งหน้าเว็บและตรรกะฝั่ง server (TD-01, TD-02) แอปเก็บทุกอย่างใน PostgreSQL 18 รวมถึงไฟล์ต้นฉบับของการนำเข้า ผ่าน Drizzle ORM (TD-03, TD-04, TD-12) การเข้าระบบเขียนเอง: hash รหัสผ่านด้วย argon2, token ของ session และของลิงก์เป็นค่าสุ่มที่เก็บเป็น hash เท่านั้น, ตรวจ session ทุก request และจำกัดการเข้าระบบในหน่วยความจำ โดยนับตาม IP ของ client ที่ Cloudflare ส่งมา (TD-06 ถึง TD-09) การนำเข้าอ่านไฟล์ด้วย ExcelJS และตรวจด้วย Valibot และแทนที่ทุกชนิดตัวอย่างที่อยู่ในไฟล์ใน database transaction เดียว (TD-10 ถึง TD-12) แผนที่เป็น Svelte component ที่เขียนเองครอบ Leaflet 1.9 ใช้ tile ของ OpenStreetMap ซึ่ง URL อยู่ใน configuration เช่นเดียวกับเกณฑ์ (TD-13, TD-20) แอปทำงานเป็น service ของ Docker Compose project เดียวใน LXC แบบ unprivileged บนเซิร์ฟเวอร์ Proxmox ของผู้ดูแลเซิร์ฟเวอร์ เข้าถึงได้ผ่าน Cloudflare Tunnel เท่านั้น deploy ด้วยมือจาก image สาธารณะบน GHCR และสำรองข้อมูลทุกคืนในสถานที่ (TD-17 ถึง TD-19) มีประเด็นเปิดหนึ่งข้อที่กำหนดรูปแบบการออกแบบแผนที่ทั้งหมด: สถานะคำนวณที่ server หรือในเบราว์เซอร์ และเบราว์เซอร์ได้รับข้อมูลมากเท่าใด (OQ-TRD-2)

## 2. สถาปัตยกรรมของระบบ

- **รูปแบบ:** monolith แอป SvelteKit ตัวเดียวมีทั้ง UI และตรรกะฝั่ง server ทั้งหมด กับฐานข้อมูล PostgreSQL หนึ่งตัว (TD-01) โค้ดฝั่ง server แบ่งเป็น module ตามตารางด้านล่าง ทุก module ใช้ process เดียวและฐานข้อมูลเดียวร่วมกัน
- **Architecture diagram:**

![Architecture diagram](diagrams/architecture.png)

*ต้นฉบับ: [`diagrams/architecture.drawio`](diagrams/architecture.drawio)*

- **Class diagram:** ไม่เกี่ยวข้อง: ไม่มีแหล่งใดกำหนด class และ Backend Schema §1 เป็นเจ้าของแบบจำลองข้อมูล
- **ลำดับการทำงานตั้งแต่ต้นจนจบ:** การเข้าระบบและ request ต่อมา (FR-01, FR-03, FR-04) และการนำเข้า (FR-10, FR-11, FR-12, FR-24)

![Sequence: sign in and later requests](diagrams/sequence-sign-in.png)

*ต้นฉบับ: [`diagrams/sequence-sign-in.drawio`](diagrams/sequence-sign-in.drawio)*

![Sequence: import an Excel file](diagrams/sequence-import.png)

*ต้นฉบับ: [`diagrams/sequence-import.drawio`](diagrams/sequence-import.drawio)*

| Component | หน้าที่ | เทคโนโลยี | รองรับ FR / NFR | เจ้าของ |
|---|---|---|---|---|
| Browser UI | หน้าเว็บ ปุ่มเปิดปิด layer ตัวกรองวันที่ แผงด้านข้าง legend หน้าของผู้ดูแล สำหรับหน้าจอคอมพิวเตอร์เท่านั้น | SvelteKit 2, Svelte 5, Tailwind CSS v4, daisyUI 5 (TD-14) | FR-17 ถึง FR-22, FR-25, NFR-13 | ไม่ทราบ (OQ-TRD-1) |
| Map component | วาด marker ตามรูปทรงและสี และแผนที่ฐานพร้อมข้อความระบุแหล่งที่มา ไม่มี popup ไม่มีการรวมกลุ่ม marker | Leaflet 1.9 ใน Svelte component ที่เขียนเอง (TD-13) | FR-17, FR-23, C1, CI2, CI3 | ไม่ทราบ (OQ-TRD-1) |
| Charts | กราฟแท่งรายเดือนพร้อมตัวเลือกช่วง (brush) และกราฟประวัติในแผงด้านข้าง กราฟแท่งนับอะไร: OQ-16 | SVG ที่เขียนเองกับ `d3-scale` และ `d3-brush` (TD-15) | FR-18, FR-20 | ไม่ทราบ (OQ-TRD-1) |
| Cloudflare edge | จบ HTTPS ตั้งค่า `CF-Connecting-IP` และส่งต่อผ่าน tunnel | Cloudflare (TD-17) | CI1, C3, NFR-03 | ผู้ดูแลเซิร์ฟเวอร์ |
| cloudflared | พา tunnel ไปยังชื่อ service ภายในของแอป | container `cloudflared` ใน Compose project (TD-17) | CI1, NFR-03 | ผู้ดูแลเซิร์ฟเวอร์ |
| Session guard | ทุก request: อ่าน session cookie ตรวจเวลาว่างและอายุสูงสุด ตรวจว่าผู้ใช้ยังอยู่ อ่านบทบาท และส่งคนที่ไม่มี session ที่ใช้ได้ไปหน้าเข้าระบบ | SvelteKit server hook (ตามที่ทำใน prototype) (TD-07) | FR-03, FR-07, FR-25 | ไม่ทราบ (OQ-TRD-1) |
| Auth module | การเข้าระบบ ลิงก์ตั้งรหัสผ่าน นโยบายรหัสผ่าน การ hash ด้วย argon2 การ hash token | โค้ดที่เขียนเอง, `@node-rs/argon2` (TD-06) | FR-01, FR-02, FR-06, NFR-01, NFR-02 | ไม่ทราบ (OQ-TRD-1) |
| Rate limiter | นับการเข้าระบบที่ไม่สำเร็จต่อ (บัญชี, IP) และจำนวนครั้งที่พยายามต่อ IP ในหน่วยความจำ | โค้ดที่เขียนเอง (TD-08) | FR-04 | ไม่ทราบ (OQ-TRD-1) |
| User admin | เพิ่มและลบผู้ใช้ เปลี่ยนบทบาท ออกลิงก์ บังคับกฎผู้ดูแลคนสุดท้าย การลบตัวเอง: OQ-19 | SvelteKit form actions, Valibot (TD-10) | FR-05 ถึง FR-08 | ไม่ทราบ (OQ-TRD-1) |
| Admin CLI command | สร้างผู้ดูแลคนแรก หรือลิงก์ใหม่ของผู้ดูแลที่มีอยู่แล้ว พิมพ์ลิงก์ออกทางหน้าจอเท่านั้น จะเขียนรายการลงบันทึกการกระทำของผู้ดูแลหรือไม่คือ OQ-07 | Node script ที่รันใน container ของแอป (ตามที่ทำใน prototype) (TD-09) | FR-09 | ไม่ทราบ (OQ-TRD-1) |
| Import service | อ่านไฟล์ `.xlsx` หาคู่ sheet ตรวจทุกแถว แทนที่ชนิดตัวอย่างที่อยู่ในไฟล์ และเก็บไฟล์ต้นฉบับใน transaction เดียว นำเข้าไฟล์ครั้งก่อนอีกครั้ง การตรวจเพิ่มเติม: OQ-20; ไฟล์ที่ถูกปฏิเสธ: OQ-23; การเลือกไฟล์ครั้งก่อน: OQ-24 | ExcelJS, Valibot, Drizzle ORM (TD-10, TD-11, TD-12) | FR-10 ถึง FR-13, NFR-11 | ไม่ทราบ (OQ-TRD-1) |
| Status judge | ตัดสินตัวอย่าง จุดเก็บตัวอย่าง และหมู่บ้าน เทียบกับเกณฑ์ที่ตั้งไว้ สำหรับช่วงวันที่หนึ่ง กฎที่ยังเปิด: OQ-06, OQ-10, OQ-11, OQ-25 | ฟังก์ชัน TypeScript แบบ pure (TD-16); ทำงานที่ใดคือ OQ-TRD-2 | FR-14, FR-15, FR-16, FR-19 | ไม่ทราบ (OQ-TRD-1) |
| Map data loader | ส่งสถานที่ ผล รายการ และประวัติที่เบราว์เซอร์ต้องใช้ สถานที่ใดแสดง: OQ-10, OQ-17 | SvelteKit server `load` functions; รูปแบบข้อมูลคือ OQ-TRD-2 | FR-17 ถึง FR-21 | ไม่ทราบ (OQ-TRD-1) |
| Audit writer | เพิ่มรายการหนึ่งรายการต่อการกระทำของผู้ดูแลหนึ่งครั้ง ไม่มีทางแก้หรือลบ อยู่ใน transaction เดียวกับการกระทำหรือไม่: OQ-26 | Drizzle ORM (TD-04) | FR-24, FR-25, NFR-10 | ไม่ทราบ (OQ-TRD-1) |
| Config loader | อ่านและตรวจเกณฑ์ ชื่อประกาศ และ URL ของ tile เมื่อแอปเริ่มทำงาน ไม่ยอมเริ่มทำงานถ้าค่าใดไม่ถูกต้อง | Valibot (TD-10, TD-20) | FR-15, FR-22, FR-23, NFR-12 | ไม่ทราบ (OQ-TRD-1) |
| migrate | รัน SQL migration ที่ commit ไว้ก่อนแอปเริ่มทำงาน ถ้าล้มเหลว แอปไม่เริ่มทำงาน | Compose service ที่รันครั้งเดียวแล้วจบ, drizzle-kit migrations (TD-05) | NFR-09 | ไม่ทราบ (OQ-TRD-1) |
| PostgreSQL 18 | เก็บข้อมูลตัวอย่าง ผู้ใช้ session ลิงก์ ไฟล์ต้นฉบับ และบันทึกการกระทำของผู้ดูแล | container PostgreSQL 18 (TD-03) | FR-10, FR-12, FR-24, NFR-01, NFR-05, NFR-08, NFR-10 | ผู้ดูแลเซิร์ฟเวอร์ |

## 3. Technology stack

Issue #16 ให้ major version ของเทคโนโลยีส่วนใหญ่ ยังไม่มี lockfile จึงยังไม่มี version ที่ตายตัว version ที่แน่นอนจะกำหนดโดย `pnpm-lock.yaml` เมื่อสร้างแอป (OQ-TRD-3)

| ชั้น | เทคโนโลยีและ version | เหตุผลที่เลือก | ความต้องการที่พึ่งพาสิ่งนี้ |
|---|---|---|---|
| ภาษา | TypeScript แบบ strict (#16) | ตัดสินใน #16 (TD-02) | ทุก FR |
| Runtime | Node 24 LTS, image `node:24-slim` (#16) | ตัดสินใน #16 (TD-02) | NFR-09 |
| Package manager และ lint | pnpm ตรึงด้วย `packageManager` และ `engines`; ESLint, Prettier, `eslint-plugin-svelte` ตามที่ `sv create` ตั้งให้ (#16) version ของ pnpm: ไม่ทราบ (OQ-TRD-3) | ตัดสินใน #16 (TD-02) | ไม่มีโดยตรง |
| Framework ฝั่งหน้าเว็บและ server | SvelteKit 2 กับ Svelte 5 และ `@sveltejs/adapter-node` (#16) prototype ใช้ `@sveltejs/kit` ^2.20.0, `svelte` ^5.20.0, `@sveltejs/adapter-node` ^5.2.0 (`prototype-login/package.json`, #15) | ตัดสินก่อน #16 (TD-01) | FR-01 ถึง FR-25 |
| แผนที่ | Leaflet 1.9 (#16); prototype แผนที่ (#8) โหลด 1.9.4 | library เล็กตัวเดียว ซึ่งใช้ใน prototype แล้ว (TD-13) | FR-17, FR-23 |
| การจัดรูปแบบ UI | Tailwind CSS v4, daisyUI 5 (#16) | ตัดสินใน #16 (TD-14) | §3.1 ของ SRS, NFR-13 |
| กราฟ | `d3-scale`, `d3-brush`, SVG ที่เขียนเอง (#16) version: ไม่ทราบ (OQ-TRD-3) | ตัดสินใน #16 (TD-15) | FR-18, FR-20 |
| ฐานข้อมูล | PostgreSQL 18 (#16) ใน container ของตัวเอง (#13) | เลือกแทน SQLite ใน #13 (TD-03) | FR-10, FR-12, NFR-08 |
| การเข้าถึงฐานข้อมูล | Drizzle ORM บน driver `postgres` (postgres.js); drizzle-kit สำหรับ SQL migration (#16) prototype ใช้ `postgres` ^3.4.5 version ของ Drizzle: ไม่ทราบ (OQ-TRD-3) | ตัดสินใน #16 (TD-04) | FR-10, FR-12, NFR-09 |
| การตรวจข้อมูล | Valibot (#16) version: ไม่ทราบ (OQ-TRD-3) | library เดียวสำหรับแถวที่นำเข้า form actions และ configuration (TD-10) | FR-05, FR-11, NFR-11, NFR-12 |
| การอ่าน Excel | ExcelJS (#16) version: ไม่ทราบ (OQ-TRD-3) | เลือกแทน SheetJS (TD-11) | FR-10, FR-11 |
| การ hash รหัสผ่าน | `@node-rs/argon2` (#16); prototype ใช้ ^2.0.2 | ตัดสินใน #10 และ #16 (TD-06) | NFR-01 |
| Infra / Hosting | Docker Compose ใน LXC แบบ unprivileged (`nesting=1`, `keyctl=1`) บนเซิร์ฟเวอร์ Proxmox ของผู้ดูแลเซิร์ฟเวอร์ (#13); Cloudflare Tunnel (#9) version ของ image `cloudflared`: ไม่ทราบ (OQ-TRD-3) | ตัดสินใน #9 และ #13 (TD-17) | NFR-03, CI1, C3 |
| Container registry | GHCR, image สาธารณะ (#13) | ตัดสินใน #13 (TD-18) | NFR-04, NFR-09 |
| Auth | เขียนเอง ตามแนวทางของ Lucia (the Copenhagen Book) (#10) | ตัดสินใน #10 (TD-06) | FR-01 ถึง FR-04, NFR-01, NFR-02 |
| การทดสอบ | Vitest, Playwright, PostgreSQL service container ใน CI (#16) version: ไม่ทราบ (OQ-TRD-3) | ตัดสินใน #16 (TD-16) | §12 |

> ⚠️ **ห้ามใช้ SheetJS จาก npm** version ที่เผยแพร่บน npm ค้างอยู่ที่ release ที่มี CVE (#16) ให้ใช้ ExcelJS

> ⚠️ **ต้องบอก `adapter-node` ว่ามี tunnel** ตั้ง `ADDRESS_HEADER=cf-connecting-ip` และตั้ง `ORIGIN=https://<real domain>` (หรือ `PROTOCOL_HEADER=x-forwarded-proto` กับ `HOST_HEADER=host`) ถ้าไม่ตั้ง SvelteKit จะปฏิเสธ form post ว่าเป็น cross-site และการจำกัดการเข้าระบบจะเห็นที่อยู่ผิด (#15) โดเมนจริงมาจากผู้ดูแลเซิร์ฟเวอร์เท่านั้น

> ⚠️ **route `/debug/*` และนาฬิกาจำลองของ prototype ต้องไม่ออกไปกับระบบจริง** (#15)

> ⚠️ **prototype ใช้ PostgreSQL 17 ส่วนผลิตภัณฑ์ใช้ 18** (#16) การอัปเกรด PostgreSQL ข้าม major version เป็น "การเปลี่ยนแปลงใหญ่" ที่ต้องทดสอบการกู้คืนใหม่ (#13, NFR-08)

## 4. การตัดสินใจทางเทคนิค

ทุกการตัดสินใจด้านล่างเจ้าของ repo ตัดสินไว้ใน issue ที่ปิดแล้ว **สถานะยังเป็น Proposed** จนกว่า tech lead ที่มีชื่อจะอนุมัติ เพราะไม่มีแหล่งใดระบุชื่อ tech lead (OQ-TRD-1) ที่ใดที่ issue ไม่ได้บันทึกทางเลือกอื่นไว้ คอลัมน์ทางเลือกจะบอกไว้ เอกสารนี้ไม่แต่งทางเลือกขึ้นเอง วันที่คือวัน (UTC) ที่ issue สุดท้ายที่ตัดสินเรื่องนั้นถูกปิด

| ID | การตัดสินใจ | ทางเลือกที่พิจารณา | สิ่งที่เลือกและเหตุผล | ความต้องการที่ได้รับผล | วันที่ | สถานะ |
|---|---|---|---|---|---|---|
| TD-01 | รูปแบบของแอป | ไม่ได้บันทึก: ตกลงใช้ SvelteKit ก่อน #16 | แอป SvelteKit 2 + Svelte 5 ตัวเดียวกับ `adapter-node` ให้บริการ UI และตรรกะฝั่ง server เป็น process เดียว (#16) ต้นทุนที่ยอมรับ: rate limiter ในหน่วยความจำ (TD-08) ทำงานได้เฉพาะเมื่อแอปรัน process เดียว ถ้ามี process ที่สองการนับจะแยกกัน | ทุก FR, FR-04 | 2026-12-08 | Proposed |
| TD-02 | ภาษา runtime และเครื่องมือ | ไม่ได้บันทึก | TypeScript แบบ strict, Node 24 LTS บน `node:24-slim`, pnpm ตรึงด้วย `packageManager` และ `engines`, ESLint + Prettier + `eslint-plugin-svelte` (#16) ต้นทุนที่ยอมรับ: ไม่ได้บันทึก | ทุก FR | 2026-12-08 | Proposed |
| TD-03 | Database engine | PostgreSQL; SQLite (#13) | PostgreSQL ใน Compose container ของตัวเอง (#13) version 18 (#16) ต้นทุนที่ยอมรับ: container เพิ่มอีกหนึ่งตัวที่ต้องรันและสำรองข้อมูล นอกนั้นไม่ได้บันทึก | FR-10, FR-12, NFR-08 | 2026-12-08 | Proposed |
| TD-04 | การเข้าถึงฐานข้อมูลและ migration | ไม่ได้บันทึก | Drizzle ORM บน postgres.js ซึ่งเป็น driver เดียวกับ prototype เขียน schema ด้วย TypeScript drizzle-kit สร้างไฟล์ SQL migration ที่ถูกตรวจทานและ commit ลง git (#16) ต้นทุนที่ยอมรับ: ไม่ได้บันทึก | FR-10, FR-12, FR-24, NFR-09, NFR-10 | 2026-12-08 | Proposed |
| TD-05 | วิธีรัน migration | ไม่ได้บันทึก | service `migrate` ใน Compose ที่รันครั้งเดียวแล้วจบ รันก่อนแอป (`depends_on: service_completed_successfully`) ถ้า migration ล้มเหลว แอปไม่เริ่มทำงาน ผู้ดูแลเซิร์ฟเวอร์รัน `pg_dump` ด้วยมือก่อนอัปเกรดที่มี migration (#16) ต้นทุนที่ยอมรับ: การ dump ด้วยมือขึ้นกับว่าผู้ดูแลเซิร์ฟเวอร์จำได้ | NFR-09 | 2026-12-08 | Proposed |
| TD-06 | การยืนยันตัวตน | Google login (#3, ยกเลิกใน #9); Better Auth (#10); เขียนเอง (#10) | เขียนเอง ตามแนวทางของ Lucia รหัสผ่าน hash ด้วย argon2 (`@node-rs/argon2`) token ของ session และ token ของลิงก์เป็นค่าสุ่ม และเก็บเป็น hash เท่านั้น (#10, #16) เหตุผล: ไม่มีการสมัครเอง ไม่มีอีเมล และลิงก์ที่ผู้ดูแลออกให้ไม่ตรงกับ flow ปกติของ Better Auth และจะเหลือ dependency ด้านความปลอดภัยเพียงตัวเดียวที่ต้อง patch (#10) ต้นทุนที่ยอมรับ: โปรเจกต์ต้องเขียนและดูแล test และการจำกัดการเข้าระบบเอง (R5) | FR-01, FR-02, FR-05, FR-06, NFR-01, NFR-02 | 2026-12-08 | Proposed |
| TD-07 | Session | ไม่ได้บันทึก | session เก็บในฐานข้อมูลด้วย hash ของ token พร้อมเวลาที่สร้างและเวลาที่เห็นล่าสุด (เขตเวลาของ timestamp: OQ-18) ตรวจใน server hook ทุก request โดย join กับผู้ใช้ ผู้ใช้ที่ถูกลบจึงไม่มี session ทันที เวลาว่างสูงสุด 8 ชั่วโมง อายุสูงสุด 7 วัน (#10, ตามที่ทดสอบใน prototype, #15) prototype ตั้ง cookie เป็น `httpOnly`, `sameSite=lax` อายุสูงสุด 7 วัน ต้นทุนที่ยอมรับ: อ่านฐานข้อมูลหนึ่งครั้งและเขียนหนึ่งครั้งต่อ request จะอ่านบทบาททุก request ด้วยหรือไม่คือ OQ-15 | FR-03, FR-07, NFR-01 | 2026-12-08 | Proposed |
| TD-08 | การจำกัดการเข้าระบบ | นับต่อบัญชี (#10); นับต่อ (บัญชี, IP) (#15) | ในหน่วยความจำ: ไม่สำเร็จ 5 ครั้งใน 15 นาทีสำหรับคู่ (บัญชี, IP) หนึ่ง จะบล็อกคู่นั้น 15 นาที; พยายามได้ 20 ครั้งใน 15 นาทีต่อ IP (#10, #15) IP มาจาก `CF-Connecting-IP` ผ่าน `ADDRESS_HEADER` เหตุผล: การนับต่อบัญชีทำให้ใครก็ได้ล็อกเจ้าของบัญชีออกได้ (#15) ต้นทุนที่ยอมรับ: การนับเริ่มใหม่เมื่อรีสตาร์ต (R3); หลาย IP เดารหัสผ่านของบัญชีเดียวได้บ่อยกว่า (R4); ดู TD-01 เรื่อง process เดียว การนับต่อ IP ครอบคลุมทุกการพยายามหรือไม่คือ OQ-21 | FR-04, C3 | 2026-12-08 | Proposed |
| TD-09 | ผู้ดูแลคนแรก | environment variable `INITIAL_ADMIN_EMAIL` (#7); คำสั่งบนเซิร์ฟเวอร์ (#10) | คำสั่งที่รันใน container ของแอปพร้อมอีเมลหนึ่งอีเมล สร้างผู้ดูแลคนแรก หรือลิงก์ใหม่ของผู้ดูแลที่มีอยู่แล้ว ปฏิเสธอีเมลอื่น และพิมพ์ลิงก์ออกทางหน้าจอเท่านั้น (#10, #15) เหตุผล: คนที่รันคำสั่งนี้ได้เข้าถึงฐานข้อมูลได้อยู่แล้ว environment variable จึงไม่เพิ่มความปลอดภัย (#10) ต้นทุนที่ยอมรับ: ผู้ดูแลเซิร์ฟเวอร์ต้องเข้า shell ของ container ได้ | FR-09 | 2026-12-08 | Proposed |
| TD-10 | การตรวจข้อมูล | ไม่ได้บันทึก | Valibot ตรวจแถวที่นำเข้า input ของ form action และค่า environment และ configuration รวมถึงเกณฑ์ (#16) ต้นทุนที่ยอมรับ: ไม่ได้บันทึก | FR-05, FR-11, NFR-11, NFR-12 | 2026-12-08 | Proposed |
| TD-11 | การอ่าน `.xlsx` | SheetJS; ExcelJS (#16) | ExcelJS แล้วตรวจทุกแถวด้วย Valibot เหตุผล: SheetJS version บน npm ค้างอยู่ที่ release ที่มี CVE (#16) ต้นทุนที่ยอมรับ: ไม่ได้บันทึก | FR-10, FR-11 | 2026-12-08 | Proposed |
| TD-12 | การเก็บไฟล์ต้นฉบับของการนำเข้า | ไม่ได้บันทึก | เก็บเป็น `bytea` ใน PostgreSQL ใน transaction เดียวกับการแทนที่ข้อมูล เหตุผล: ไฟล์กับข้อมูลไม่มีทางไม่ตรงกัน `pg_dump` ครอบคลุมไฟล์ และไฟล์ไปกับฐานข้อมูลเมื่อจบการนำร่อง (#16) ต้นทุนที่ยอมรับ: ฐานข้อมูลและ dump โตขึ้นทุกครั้งที่นำเข้า ขีดจำกัดขนาดคือ OQ-12 | FR-10, FR-12, FR-13, NFR-07, NFR-08 | 2026-12-08 | Proposed |
| TD-13 | Library แผนที่และแผนที่ฐาน | Leaflet กับ wrapper library หรือ component ที่เขียนเอง (#16); tile ของ OSM หรือ CARTO Positron เป็นตัวสำรอง (#14) | Leaflet 1.9 ตามที่ทำใน prototype ใน Svelte component ที่เขียนเองโดยไม่ใช้ wrapper library (#16) tile มาตรฐานของ OSM URL อยู่ใน configuration CARTO Positron เป็นตัวสำรอง (#14) ต้นทุนที่ยอมรับ: OSM ไม่มี SLA และสีของ OSM ทำให้ marker เด่นน้อยลง (R8) | FR-17, FR-23, C1, CI2, CI3, NFR-12 | 2026-12-08 | Proposed |
| TD-14 | การจัดรูปแบบ UI | ไม่ได้บันทึก | Tailwind CSS v4 + daisyUI 5 โดยสีสถานะเป็น token (#16) ⚠️ #16 ระบุ token สถานะสามตัว (exceeds, not exceeding, not detected) แต่ #8 ระบุหกสี จะมี token ใดบ้างขึ้นกับ OQ-06 และ OQ-11 ภาษาของ UI และปฏิทินที่ใช้แสดง: OQ-18 ต้นทุนที่ยอมรับ: ไม่ได้บันทึก | SRS §3.1, NFR-13 | 2026-12-08 | Proposed |
| TD-15 | กราฟ | ไม่ได้บันทึก | SVG ที่เขียนเองกับ `d3-scale` และ `d3-brush` สำหรับกราฟแท่งรายเดือนที่เลือกช่วงได้และกราฟประวัติ (#16) ต้นทุนที่ยอมรับ: ไม่ได้บันทึก | FR-18, FR-20 | 2026-12-08 | Proposed |
| TD-16 | ระดับของการทดสอบ | ไม่ได้บันทึก | Vitest สำหรับตรรกะแบบ pure (เกณฑ์ การแยกแถว); integration test ของการนำเข้า auth และการจำกัดการเข้าระบบ กับ PostgreSQL จริง (service container ใน CI ไม่ใช้ mock); Playwright สำหรับ flow ตั้งแต่ต้นจนจบไม่กี่ flow (เข้าระบบ ผู้ดูแลนำเข้า แผนที่โหลด) CI รัน `svelte-check`, lint, test และ build image (#16) ต้นทุนที่ยอมรับ: CI ต้องมี PostgreSQL service | §12, NFR-01, NFR-02, NFR-09, NFR-10, NFR-12 | 2026-12-08 | Proposed |
| TD-17 | Hosting และเส้นทางจากอินเทอร์เน็ต | เปิด port ที่ router; Cloudflare Tunnel (#9) | LXC แบบ unprivileged บน Proxmox ของผู้ดูแลเซิร์ฟเวอร์ กับ Docker Compose; `cloudflared` เป็น service ใน Compose project เดียวกันและชี้ไปที่ชื่อ service ภายในของแอป แอปไม่เปิด port ใด token ของ tunnel อยู่ใน `.env` บน LXC (#9, #13, #15) ต้นทุนที่ยอมรับ: Cloudflare จบ TLS และอ่าน traffic ได้ (R1); ไม่มีเส้นทางที่ไม่ผ่าน Cloudflare | NFR-03, CI1, C3 | 2026-12-08 | Proposed |
| TD-18 | Build และ deploy | ไม่ได้บันทึกนอกจาก "ไม่มีการอัปเดตอัตโนมัติ" (#13) | CI build image และ push ไปยัง GHCR ของ repository เป็น image สาธารณะที่ไม่มีข้อมูลหรือความลับ ผู้ดูแลเซิร์ฟเวอร์รัน `docker compose pull && docker compose up -d` บน LXC ด้วยมือ GitHub ไม่มี key ของเซิร์ฟเวอร์ (#13) ต้นทุนที่ยอมรับ: ทุกการ deploy ต้องอาศัยผู้ดูแลเซิร์ฟเวอร์ | NFR-04, NFR-09 | 2026-12-08 | Proposed |
| TD-19 | การสำรองข้อมูล | ไม่ได้บันทึกนอกจากเก็บในสถานที่เท่านั้น (#13) | cron job ใน LXC รัน `pg_dump` ลง volume ก่อน snapshot `vzdump` ของ LXC ทุกคืน snapshot เก็บที่ storage ในสถานที่ เก็บไว้ 7 ชุด ไม่เข้ารหัส (#13) ต้นทุนที่ยอมรับ: ถ้าบ้านหรือดิสก์สำรองข้อมูลเสียหาย ข้อมูลจะหาย (R6) | NFR-08, FR-12 | 2026-12-08 | Proposed |
| TD-20 | เกณฑ์และ URL ของ tile ใน configuration | หน้าให้ผู้ดูแลแก้เกณฑ์ (X11); configuration (#5) | เกณฑ์ ชื่อประกาศของแต่ละเกณฑ์ และ URL ของ tile อยู่ใน configuration ตรวจด้วย Valibot เมื่อแอปเริ่มทำงาน และเปลี่ยนได้ด้วยการ deploy ใหม่เท่านั้น (#5, #14, #16) ต้นทุนที่ยอมรับ: การเปลี่ยนเกณฑ์ต้องอาศัยผู้ดูแลเซิร์ฟเวอร์ รูปแบบของ configuration และที่เก็บคือ OQ-TRD-4 | FR-15, FR-22, FR-23, NFR-12 | 2026-12-08 | Proposed |

## 5. วิธีทำให้แต่ละ NFR เป็นจริง

| NFR | แนวทางการออกแบบ | Component | หลักฐาน (ตามการวัดใน SRS) |
|---|---|---|---|
| NFR-01 ไม่เก็บความลับในรูปที่อ่านได้ | hash รหัสผ่านด้วย argon2; token ของ session และของลิงก์เป็นค่าสุ่มที่เก็บเป็น hash เท่านั้น (TD-06, TD-07) | Auth module, Session guard, PostgreSQL 18 | query ข้อมูลผู้ใช้ session และลิงก์ที่เก็บไว้ ไม่พบข้อความธรรมดา; integration test ที่เข้าระบบด้วย token ที่ดึงจากที่เก็บข้อมูลล้มเหลว (§12) |
| NFR-02 บังคับใช้นโยบายรหัสผ่าน | ตรวจความยาวอย่างน้อย 12 ตัวอักษร และรายการรหัสผ่านที่ใช้กันทั่วไปที่ฝังไว้ในแอป ไม่เรียกบริการภายนอก (TD-06) | Auth module | unit test ที่ 11 และ 12 ตัวอักษร และด้วยรหัสผ่านที่อยู่ในรายการ; test เดียวกันโดยปิดการเชื่อมต่อเครือข่ายขาออก (§12) |
| NFR-03 เข้าถึงแอปได้ผ่าน tunnel เท่านั้น | ไม่มีรายการ `ports:` ของแอปในไฟล์ Compose; มีเพียง `cloudflared` ที่เข้าถึงแอปได้บนเครือข่าย Compose (TD-17) | cloudflared, แอป | ตรวจทานไฟล์ Compose; การเชื่อมต่อจากเครื่องอื่นใน LAN ไปยัง host ล้มเหลว |
| NFR-04 ไม่ให้ข้อมูลจริงและความลับอยู่ใน repository และ image | build image ใน CI จาก repository สาธารณะเท่านั้น; ความลับอยู่ใน `.env` บน LXC เท่านั้น; fixture และ test ใช้ข้อมูลสมมติ (TD-18) | CI, GHCR | ตรวจทาน layer ของ image และ repository; `.env` อยู่ใน `.gitignore` |
| NFR-05 ไม่เก็บข้อมูลรายบุคคล | การนำเข้าอ่านเฉพาะจำนวนรายหมู่บ้านในแม่แบบ; schema ไม่มีคอลัมน์รายบุคคล (Backend Schema §7) | Import service, PostgreSQL 18 | ตรวจทาน Backend Schema; แม่แบบนำเข้าไม่มีคอลัมน์รายบุคคล |
| NFR-06 ใช้ข้อมูลสมมติจนถึงการนำร่อง | การพัฒนาและ CI ใช้ข้อมูลสมมติ; ข้อมูลจริงหลังการทดสอบการกู้คืนครั้งแรกเท่านั้น (§9) | การปฏิบัติงาน | บันทึกวันที่ทดสอบการกู้คืนไว้ก่อนการนำเข้าข้อมูลจริงครั้งแรกในบันทึกการกระทำของผู้ดูแล |
| NFR-07 ลบข้อมูลจริงทั้งหมดเมื่อจบการนำร่องหรือย้ายระบบ | ไฟล์ต้นฉบับอยู่ในฐานข้อมูล (TD-12) การทำลาย LXC, volume และ snapshot ของ LXC จึงลบไฟล์เหล่านั้นด้วย; ผู้ดูแลเซิร์ฟเวอร์ทำตาม checklist ห้าขั้นตอน | การปฏิบัติงาน | checklist ถูกทำเครื่องหมายและลงวันที่; storage ไม่มี snapshot ของ LXC เหลืออยู่ |
| NFR-08 สำรองข้อมูลทุกคืนและพิสูจน์การกู้คืน | `pg_dump` ลง volume ก่อน `vzdump` ทุกคืน; เก็บ 7 snapshot ในสถานที่; ทดสอบการกู้คืนใน LXC ชั่วคราวที่มี ID ใหม่ (TD-19) | cron, vzdump, storage ในสถานที่ | มี 7 snapshot; การทดสอบการกู้คืนแต่ละครั้งลงวันที่ โดยเข้าระบบได้ แผนที่แสดงข้อมูล และมีไฟล์ต้นฉบับอยู่ |
| NFR-09 Deploy ด้วยมือเท่านั้น | `docker compose pull && up -d` ด้วยมือ; ไม่มี deploy key หรือ webhook; service `migrate` กั้นการเริ่มทำงานของแอป (TD-05, TD-18) | migrate, GHCR | ไม่มี deploy key, webhook หรือ job อัปเดตอัตโนมัติบนเซิร์ฟเวอร์; test ที่ migration ล้มเหลวแสดงว่าแอปไม่เริ่มทำงาน |
| NFR-10 ให้บันทึกการกระทำของผู้ดูแลเพิ่มได้อย่างเดียว | Audit writer มีเพียงการ insert; ไม่มีทางแก้หรือลบในโค้ด ฐานข้อมูลห้ามด้วยหรือไม่เป็นเรื่องของ Backend Schema §7; รายการกับการกระทำอยู่ใน transaction เดียวกันหรือไม่คือ OQ-26 | Audit writer, PostgreSQL 18 | การตรวจทานโค้ดไม่พบการแก้หรือลบ; integration test ที่พยายามแก้หรือลบผ่านการเข้าถึงฐานข้อมูลของแอปล้มเหลว |
| NFR-11 รับวันที่และพิกัดในการนำเข้าในรูปแบบเดียว | Valibot schema ต่อ sheet: วันที่ `YYYY-MM-DD` แบบ ค.ศ., พิกัด WGS84 แบบทศนิยม, หน่วยตายตัวต่อ sheet (TD-10, TD-11) | Import service | test: `2569-03-15` ถูกปฏิเสธ; พิกัดแบบองศา-ลิปดาถูกปฏิเสธ |
| NFR-12 เปลี่ยนเกณฑ์และผู้ให้บริการ tile ด้วย configuration | Config loader อ่านเกณฑ์ ชื่อประกาศ และ URL ของ tile; ตรวจเมื่อเริ่มทำงาน; ไม่ยอมเริ่มทำงานถ้าค่าใดไม่ถูกต้อง (TD-20) | Config loader, Status judge, Map component | test: เปลี่ยนเกณฑ์แหล่งน้ำแล้วเห็นสถานะของตัวอย่างที่กำหนดไว้เปลี่ยน; test: เกณฑ์ที่ไม่ถูกต้องทำให้แอปไม่เริ่มทำงาน |
| NFR-13 มุ่งที่หน้าจอคอมพิวเตอร์ | layout สำหรับหน้าจอคอมพิวเตอร์เท่านั้น (TD-14) | Browser UI | Playwright รันที่ viewport ของคอมพิวเตอร์; ขนาดต่ำสุดคือ OQ-12 |

ไม่มี NFR ด้านประสิทธิภาพ (SRS §5.1, OQ-12) เอกสารนี้จึงไม่ให้การออกแบบด้านประสิทธิภาพ

## 6. การออกแบบ API

- **รูปแบบ:** SvelteKit server `load` functions สำหรับการอ่าน และ form actions สำหรับการเปลี่ยนแปลง ตามที่ทำใน prototype (#15); #16 ระบุว่า form actions เป็นที่หนึ่งที่ Valibot ตรวจ input ไม่มีแหล่งใดขอ public API แยกต่างหากหรือที่มี version จึงไม่ได้ออกแบบไว้
- **Spec:** ไม่มีไฟล์ OpenAPI เพราะไม่มี public API **รูปแบบ error:** form actions ส่ง error ของแต่ละช่องกลับไปที่หน้าเว็บด้วย SvelteKit `fail()` ตามที่ทำใน prototype; error ของการนำเข้าแสดงทุก sheet แถว และคอลัมน์ (FR-11) **การแบ่งหน้า:** ไม่ทราบ (OQ-12)
- **Routes:** App Flow เป็นเจ้าของ path ของ route มีเพียงสอง path ด้านล่างที่มาจาก prototype (#15)

| Method | Endpoint | คำอธิบาย | Auth / บทบาท | Request | Response | FR |
|---|---|---|---|---|---|---|
| GET, POST (form action) | `/login` (ตามที่ทำใน prototype) | แสดงหน้าเข้าระบบ ตรวจการจำกัดการเข้าระบบและรหัสผ่าน สร้าง session | ไม่ต้อง (สาธารณะ) | อีเมล, รหัสผ่าน | session cookie และ redirect; หรือการปฏิเสธ (FR-01, FR-04) ถ้อยคำของข้อความ: OQ-22 | FR-01, FR-04 |
| GET, POST (form action) | `/setup/[token]` (ตามที่ทำใน prototype) | ตรวจลิงก์ ตั้งรหัสผ่าน ทำให้ลิงก์ใช้ไม่ได้อีก จบ session อื่น | ผู้ถือลิงก์ตั้งรหัสผ่าน | รหัสผ่านใหม่ | ตั้งรหัสผ่านแล้ว; หรือการปฏิเสธ (NFR-02) | FR-02 |
| ทุก request | Server hook | ตรวจ session ผู้ใช้ และบทบาท | ทุกคน | session cookie | ทำต่อ; หรือ redirect ไปหน้าเข้าระบบ | FR-03 |
| GET (`load`) | หน้าแผนที่ (path: App Flow) | สถานที่ ผล และสถานะ สำหรับ layer และช่วงที่เลือก | ผู้ดู, ผู้ดูแล | ช่วงวันที่, layer (ไม่เก็บใน URL, X17) | ข้อมูลสำหรับแผนที่ รายการ และกราฟแท่ง; รูปแบบคือ OQ-TRD-2 | FR-14 ถึง FR-19, FR-21, FR-22 |
| GET (`load`) | ประวัติของสถานที่ (path: App Flow) | ทุกผลของสถานที่หนึ่ง | ผู้ดู, ผู้ดูแล | สถานที่ | ประวัติสำหรับกราฟและตาราง | FR-20 |
| POST (form action) | หน้าผู้ใช้ (path: App Flow) | เพิ่มผู้ใช้และส่งลิงก์ใหม่กลับมา | ผู้ดูแล | อีเมล, ชื่อจริง, หน่วยงาน, บทบาท | แสดงลิงก์ให้ผู้ดูแล; รายการในบันทึกการกระทำของผู้ดูแล | FR-05, FR-24 |
| POST (form action) | หน้าผู้ใช้ (path: App Flow) | ออกลิงก์ใหม่ | ผู้ดูแล | ผู้ใช้ | แสดงลิงก์ให้ผู้ดูแล; รายการในบันทึกการกระทำของผู้ดูแล | FR-06, FR-24 |
| POST (form action) | หน้าผู้ใช้ (path: App Flow) | ลบผู้ใช้ | ผู้ดูแล | ผู้ใช้ | ลบผู้ใช้ session และลิงก์; รายการในบันทึกการกระทำของผู้ดูแล | FR-07, FR-24 |
| POST (form action) | หน้าผู้ใช้ (path: App Flow) | เปลี่ยนบทบาท | ผู้ดูแล | ผู้ใช้, บทบาท | เก็บบทบาท; รายการในบันทึกการกระทำของผู้ดูแล | FR-08, FR-24 |
| POST (form action) | หน้านำเข้า (path: App Flow) | อัปโหลด `.xlsx` และนำเข้า | ผู้ดูแล | ไฟล์ `.xlsx` | สำเร็จ หรือทุก error พร้อม sheet แถว และคอลัมน์ | FR-10, FR-11, FR-12, FR-24 |
| POST (form action) | หน้านำเข้า (path: App Flow) | นำเข้าไฟล์ครั้งก่อนที่เก็บไว้อีกครั้ง | ผู้ดูแล | ไฟล์ที่เก็บไว้ (วิธีเลือก: OQ-24) | เหมือนการอัปโหลด | FR-13 |
| GET (`load`) | หน้าบันทึกการกระทำของผู้ดูแล (path: App Flow) | แสดงรายการในบันทึกการกระทำของผู้ดูแล | ผู้ดูแล | ไม่ได้ระบุ | รายการ | FR-25 |
| CLI | Admin CLI command ที่รันใน container ของแอป | สร้างผู้ดูแลคนแรก หรือลิงก์ใหม่ของผู้ดูแล | ผู้ดูแลเซิร์ฟเวอร์ (shell ใน container) | อีเมลหนึ่งอีเมล | พิมพ์ลิงก์ออกทางหน้าจอ ไม่ลง log | FR-09 |

ไม่ได้ออกแบบ action ออกจากระบบ เพราะไม่มีแหล่งใดขอ (OQ-14)

## 7. การทำ integration

สัญญาของแต่ละส่วนต่อประสานอยู่ใน SRS §3.3 หัวข้อนี้ครอบคลุมเฉพาะการทำ

| ส่วนต่อประสาน (SRS §3.3) | กลไก | การยืนยันตัวตน | การลองใหม่ / การจัดการ error | ความถี่ | ผู้ติดต่อ |
|---|---|---|---|---|---|
| Cloudflare Tunnel (`cloudflared`) | service `cloudflared` ใน Compose project ส่งต่อไปยังชื่อ service ภายในของแอป แอปอ่าน IP ของ client ด้วย `ADDRESS_HEADER=cf-connecting-ip` และรู้ origin ของตัวเองผ่าน `ORIGIN` (#15) | token ของ tunnel ใน `.env` บน LXC (#13) | ไม่มีแหล่งใดระบุ (OQ-TRD-5) | ทุก request ของผู้ใช้ | ผู้ดูแลเซิร์ฟเวอร์ |
| ผู้ให้บริการ tile แผนที่ | เบราว์เซอร์โหลด tile ตรงจาก URL ที่ตั้งไว้ผ่าน Leaflet; แอปไม่ส่ง `Referrer-Policy: no-referrer` (`strict-origin-when-cross-origin` ใช้ได้); ไม่ prefetch ไม่เก็บไว้ใช้แบบ offline (#14) | OSM ไม่ต้องใช้; CARTO Positron ต้องใช้ API key ฟรี (#14) เก็บไว้ที่ที่ OQ-TRD-4 ตัดสิน | ไม่สลับอัตโนมัติ ผู้ดูแลเซิร์ฟเวอร์เปลี่ยน URL และ deploy ใหม่ (FR-23, NFR-12) | ทุกครั้งที่ดูแผนที่ | ผู้ดูแลเซิร์ฟเวอร์ |
| GHCR | CI push image สาธารณะ; ผู้ดูแลเซิร์ฟเวอร์ pull ด้วย `docker compose pull` (#13) | การ pull ไม่ต้องใช้ (image สาธารณะ); credential สำหรับ push อยู่ใน CI (รายละเอียด: OQ-TRD-6) | ผู้ดูแลเซิร์ฟเวอร์ลองใหม่ด้วยมือ | ทุกการ deploy | ผู้ดูแลเซิร์ฟเวอร์ |
| Storage สำรองข้อมูลในสถานที่ | `pg_dump` ด้วย cron ใน LXC ลง volume แล้ว snapshot `vzdump` ทุกคืนไปยัง storage ในสถานที่ เก็บไว้ 7 ชุด (#13) | ไม่ได้ระบุ (OQ-TRD-7) | ไม่ได้ระบุ (OQ-TRD-7) | ทุกคืน | ผู้ดูแลเซิร์ฟเวอร์ |
| ไฟล์นำเข้า (`.xlsx`) | อัปโหลดผ่าน form action; อ่านด้วย ExcelJS; ตรวจด้วย Valibot; transaction เดียว (TD-10 ถึง TD-12) | session ของผู้ดูแล (FR-03) | error ใดก็ตาม: ปฏิเสธทั้งไฟล์และแสดงทุก error; ความล้มเหลวของฐานข้อมูลใดก็ตาม rollback (FR-10, FR-11) | เมื่อผู้ดูแลนำเข้า | ผู้ดูแล |

## 8. การออกแบบด้านความปลอดภัย

| หัวข้อ | การออกแบบ | NFR |
|---|---|---|
| การยืนยันตัวตน | อีเมลและรหัสผ่าน; hash ด้วย argon2; ลิงก์ตั้งรหัสผ่านใช้ครั้งเดียว มีอายุ 72 ชั่วโมง ผู้ใช้หนึ่งคนมีลิงก์ที่ใช้ได้หนึ่งลิงก์; ไม่มี 2FA (X13) (TD-06) session ใช้ token สุ่มที่เก็บเป็น hash เวลาว่างสูงสุด 8 ชั่วโมง อายุสูงสุด 7 วัน (TD-07) จำกัดการเข้าระบบต่อ (บัญชี, IP) และต่อ IP (TD-08) | NFR-01, NFR-02 |
| การให้สิทธิ์ | สองบทบาท `viewer` และ `admin` Session guard ตรวจ session และผู้ใช้ทุก request; `load` functions และ form actions ของผู้ดูแลตรวจบทบาทที่ server ไม่ใช่แค่ใน UI กฎผู้ดูแลคนสุดท้ายบังคับใช้ใน User admin (FR-07, FR-08) | ไม่มี: FR-03, FR-07, FR-08, FR-25 |
| Request ข้ามไซต์ | การตรวจ origin ของ SvelteKit บน form post ซึ่งทำให้ใช้ได้หลัง tunnel ด้วย `ORIGIN` หรือ header ของ protocol และ host (#15) session cookie เป็น `httpOnly`, `sameSite=lax` ใน prototype (TD-07) | ไม่มี: FR-01, FR-02, SRS §3.3 |
| ความน่าเชื่อถือของ IP ของ client | รับ IP จาก `CF-Connecting-IP` เท่านั้น; ปลอดภัยเพราะแอปไม่เปิด port ใด และ Cloudflare edge ปฏิเสธค่าที่ client ตั้งเอง (C3, A4, TD-17) | NFR-03 |
| การจัดการความลับ | token ของ tunnel ใน `.env` บน LXC ไม่อยู่ใน git (#13) image ไม่มีความลับ (#13) ความลับอื่น (รหัสผ่านฐานข้อมูล, key ของ CARTO ถ้าใช้) และที่เก็บ: ไม่ทราบ (OQ-TRD-4) | NFR-04 |
| การเข้ารหัส | ระหว่างส่ง: HTTPS จากเบราว์เซอร์ถึง Cloudflare ซึ่งจบ TLS (R1); จาก Cloudflare ถึง `cloudflared` ผ่าน tunnel; ภายในเครือข่าย Compose เป็น HTTP ธรรมดาตามที่ทำใน prototype ขณะจัดเก็บ: ข้อมูลสำรองไม่เข้ารหัส (R6, X21) การเข้ารหัสฐานข้อมูลขณะจัดเก็บ: ไม่ได้ระบุ (OQ-TRD-7) | NFR-03, NFR-08 |
| การลง log ความลับ | admin CLI พิมพ์ลิงก์ออกทางหน้าจอ และไม่เขียนลง log ใด (FR-09) | NFR-01 |

การคุ้มครองข้อมูลส่วนบุคคลระดับคอลัมน์และการเข้าถึงระดับแถวอยู่ใน Backend Schema §7

## 9. สภาพแวดล้อมและการ deploy

| สภาพแวดล้อม | วัตถุประสงค์ | Host | ข้อมูลที่ใช้ |
|---|---|---|---|
| Dev | การพัฒนา | ไม่มีแหล่งใดระบุ (OQ-TRD-8) | ข้อมูลสมมติเท่านั้น (#9, NFR-06) |
| CI | การตรวจและการ build image | CI runner กับ PostgreSQL service container (#16); แพลตฟอร์ม CI: OQ-TRD-6 | ข้อมูลสมมติเท่านั้น (NFR-04) |
| ทดสอบการกู้คืน | พิสูจน์ว่าข้อมูลสำรองกู้คืนได้ (NFR-08) | LXC ชั่วคราวที่มี ID ใหม่บน Proxmox host เดียวกัน ลบทิ้งหลังทดสอบ (#13) | สำเนาของข้อมูลสำรอง ข้อมูลจริงเมื่อการนำร่องเริ่มแล้ว |
| Production (การนำร่อง) | ใช้งานจริงระหว่างการนำร่อง | LXC แบบ unprivileged ตัวใหม่บนเซิร์ฟเวอร์ Proxmox ส่วนตัวของผู้ดูแลเซิร์ฟเวอร์ หลัง Cloudflare Tunnel บนโดเมนของผู้ดูแลเซิร์ฟเวอร์ (#9, #13) โดเมนมาจากผู้ดูแลเซิร์ฟเวอร์เท่านั้น | ข้อมูลจริง หลังการทดสอบการกู้คืนครั้งแรกผ่านเท่านั้น (NFR-06) |
| หลังการนำร่อง | ยังไม่ได้ตัดสิน | ไม่ทราบ (OQ-08) | ไม่ทราบ (OQ-08) |

ไม่มีแหล่งใดกล่าวถึงสภาพแวดล้อม staging (OQ-TRD-8)

- **Deployment diagram:**

![Deployment diagram](diagrams/deployment.png)

*ต้นฉบับ: [`diagrams/deployment.drawio`](diagrams/deployment.drawio)*

- **การสำรองและกู้คืนข้อมูล:** cron job ใน LXC รัน `pg_dump` ลง volume ก่อน snapshot `vzdump` ทุกคืน snapshot เก็บที่ storage ในสถานที่ เก็บไว้ 7 ชุด ไม่เข้ารหัส ก่อนใส่ข้อมูลจริง และหลังการเปลี่ยนแปลงใหญ่แต่ละครั้ง เช่น การอัปเกรด PostgreSQL จะกู้คืนข้อมูลสำรองไปยัง LXC ชั่วคราวที่มี ID ใหม่ ตรวจการเข้าระบบและแผนที่ แล้วลบ LXC ชั่วคราวทิ้ง (TD-19, NFR-08) ไม่ได้ระบุเวลาของการ dump และของ snapshot ระบุเพียงลำดับ (OQ-TRD-7)
- **การอัปเกรดที่มี migration:** ผู้ดูแลเซิร์ฟเวอร์ทำ `pg_dump` ด้วยมือ แล้วรัน `docker compose pull && docker compose up -d`; service `migrate` รันก่อน และแอปเริ่มทำงานเฉพาะเมื่อ migration สำเร็จ (TD-05, NFR-09)
- **จบการนำร่องหรือย้ายระบบ:** checklist การลบข้อมูลห้าขั้นตอนใน NFR-07

## 10. CI/CD

- **Pipeline:** CI รัน `svelte-check`, lint, test (กับ PostgreSQL service container) และ build image แล้ว push image ไปยัง GHCR ของ repository เป็น image สาธารณะ (#13, #16) issues ไม่ได้ระบุชื่อแพลตฟอร์ม CI (OQ-TRD-6)
- **การ deploy:** ไม่อัตโนมัติเลย GitHub ไม่มี key ของเซิร์ฟเวอร์; ผู้ดูแลเซิร์ฟเวอร์ pull และเริ่มเวอร์ชันใหม่ด้วยมือ (TD-18, NFR-09, X20)
- **กลยุทธ์ branch, tag ของ image และ commit ใดที่ build image:** ไม่มีแหล่งใดระบุ (OQ-TRD-6)
- **เงื่อนไขก่อน deploy ไป production:** ไฟล์ SQL ของ migration ถูกตรวจทานและ commit แล้ว (TD-04); ผู้ดูแลเซิร์ฟเวอร์ทำ `pg_dump` ก่อนอัปเกรดที่มี migration (TD-05); การทดสอบการกู้คืนครั้งแรกผ่านก่อนใส่ข้อมูลจริง (NFR-08); หลังการเปลี่ยนแปลงใหญ่ การทดสอบการกู้คืนรันอีกครั้ง (#13) ไม่ได้ระบุเงื่อนไขอื่น (OQ-TRD-6)

## 11. การ monitor และการลง log

| Metric / Log | เครื่องมือ | เงื่อนไขการแจ้งเตือน | ระยะเวลาเก็บ | NFR |
|---|---|---|---|---|
| การเข้าระบบ | log ของ container (#13) | ไม่ได้ระบุ (OQ-TRD-9) | ไม่ได้ระบุ (OQ-TRD-9) | ไม่มี; FR-24 ระบุว่าการเข้าระบบไม่อยู่ในบันทึกการกระทำของผู้ดูแล |
| การกระทำของผู้ดูแล | ตารางบันทึกการกระทำของผู้ดูแล ผู้ดูแลอ่านในแอป (FR-24, FR-25) | ไม่มี | จนกว่าข้อมูลจะถูกลบเมื่อจบการนำร่อง (NFR-07) | NFR-10 |
| ความสำเร็จของการสำรองข้อมูล, พื้นที่ดิสก์, สุขภาพของแอป, uptime | ไม่ได้ระบุ (OQ-TRD-9) | ไม่ได้ระบุ (OQ-TRD-9) | ไม่ได้ระบุ | NFR-08 |

ไม่มีแหล่งใดขอการ monitor หรือการแจ้งเตือน ตารางนี้บันทึกสิ่งที่มีอยู่ และส่งที่เหลือไปที่ OQ-TRD-9

## 12. กลยุทธ์การทดสอบ

| ระดับ | ครอบคลุม | เครื่องมือ | เกณฑ์ผ่าน |
|---|---|---|---|
| Unit | ตรรกะแบบ pure: เกณฑ์และการตัดสิน (FR-14, FR-15, FR-16), การแยกและตรวจแถว (FR-11, NFR-11), นโยบายรหัสผ่าน (NFR-02), การตรวจ configuration (NFR-12) | Vitest (#16) | ทุกการวัดของ NFR-02, NFR-11 และ NFR-12 ผ่าน รวมถึงการตรวจนโยบายโดยปิดการเชื่อมต่อเครือข่ายขาออก เป้า coverage: ไม่ได้ระบุ (OQ-TRD-10) |
| Integration | การนำเข้ากับฐานข้อมูลจริง (FR-10 ถึง FR-13), auth และ session (FR-01 ถึง FR-03, FR-06, FR-07, FR-09), การจำกัดการเข้าระบบ (FR-04), บันทึกการกระทำของผู้ดูแล (FR-24, NFR-10), migration ล้มเหลว (NFR-09) | Vitest กับ PostgreSQL service container จริงใน CI ไม่ใช้ mock (#16) | ทุกการวัดของ NFR-01, NFR-09 และ NFR-10 ผ่าน; กฎที่ขึ้นกับเวลา (8 ชั่วโมง, 7 วัน, 72 ชั่วโมง, 15 นาที) ตรวจด้วยนาฬิกาที่ควบคุมได้ ตามที่ทำใน prototype (#15) |
| E2E | การเข้าระบบ ผู้ดูแลนำเข้า แผนที่โหลด (#16); flow ของผู้ใช้ FL-nn ใน App Flow | Playwright (#16) | flow ผ่านที่ viewport ของคอมพิวเตอร์ (NFR-13) |
| Load / ความปลอดภัย | ไม่มี NFR ด้านประสิทธิภาพ (OQ-12) การตรวจความปลอดภัยคือการตรวจทานของ NFR-03 และ NFR-04 | ตรวจทานด้วยคน | NFR-03: ไม่เปิด port การเชื่อมต่อจาก LAN ล้มเหลว NFR-04: ไม่มีข้อมูลจริงหรือความลับใน layer ของ image หรือใน repository |

## 13. ประวัติการเปลี่ยนแปลง

| เวอร์ชัน | วันที่ | ผู้เขียน | การเปลี่ยนแปลง |
|---|---|---|---|
| 0.1 | 2026-12-08 | Document-writer (agent) ตามคำสั่ง `complete-document as-dashboard` ของเจ้าของ repo | ฉบับร่างแรก จาก SRS v0.1 (Draft) และ issues #9, #10, #13 ถึง #16 เพิ่ม TD-01 ถึง TD-20, OQ-TRD-1 ถึง OQ-TRD-10, architecture diagram, sequence diagram ของการเข้าระบบ, sequence diagram ของการนำเข้า และ deployment diagram |

## คำถามที่ยังเปิดอยู่ซึ่งเอกสารนี้ตั้งขึ้น

รหัสเหล่านี้เป็นรหัสชั่วคราว ขั้นสุดท้ายของการทำเอกสารทั้งชุดจะย้ายแต่ละข้อไปไว้ใน SRS §6.4 พร้อมเลขถาวร และแก้ทุกการอ้างถึงข้างบน

| ID | คำถาม | ตั้งขึ้นใน | เจ้าของ | ผลของคำตอบ |
|---|---|---|---|---|
| OQ-TRD-1 | ใครคือ tech lead ที่เป็นเจ้าของ TRD นี้และอนุมัติ TD-nn ใครตรวจทาน และใครเป็นเจ้าของแต่ละ component การที่เจ้าของ repo ปิด #10, #13 และ #16 นับเป็นการอนุมัตินั้นหรือไม่ | หัวเอกสาร TRD, §2, §4 | เจ้าของ repo | ย้าย TD-nn จาก Proposed เป็น Decided; เติมคอลัมน์เจ้าของ |
| OQ-TRD-2 | สถานะของช่วงวันที่คำนวณที่ใด ที่ server หรือในเบราว์เซอร์ และการโหลดหน้าแผนที่ส่งอะไร: ทุกผลของทุกสถานที่ หรือเฉพาะที่ช่วงที่เลือกต้องใช้ ไม่มีแหล่งใดระบุ | TRD §1, §2, §6; FR-14 ถึง FR-19 | ไม่ได้ระบุชื่อ | ตัดสินว่า Status judge ทำงานที่ใด รูปแบบของข้อมูลแผนที่ และการเลื่อน slider เรียก server หรือไม่ ขึ้นกับปริมาณข้อมูล (OQ-12) |
| OQ-TRD-3 | แต่ละ library และ image ใช้ version ใดแน่นอน (pnpm, Drizzle, ExcelJS, Valibot, d3, Vitest, Playwright, `cloudflared`) #16 ให้เพียง major version ของบางตัว และยังไม่มี lockfile | TRD §3 | ไม่ได้ระบุชื่อ | กำหนดโดย `pnpm-lock.yaml` และไฟล์ Compose เมื่อสร้างแอป แล้ว §3 จะอ้างถึง |
| OQ-TRD-4 | configuration อยู่ในรูปแบบใดและอยู่ที่ใด (environment variable, ไฟล์ใน image, ไฟล์บน LXC) และรหัสผ่านฐานข้อมูลกับ API key ของ tile (ถ้ามี) อยู่ที่ใด | TRD §4 TD-20, §8 | ไม่ได้ระบุชื่อ | กำหนดวิธี deploy การเปลี่ยนเกณฑ์ (NFR-12) และการจัดการความลับใน §8 |
| OQ-TRD-5 | เมื่อ tunnel หรือ Cloudflare ล่ม จะเกิดอะไรขึ้น: มี health check, restart policy หรือการแจ้งหรือไม่ | TRD §7 | ผู้ดูแลเซิร์ฟเวอร์ | อาจเพิ่ม restart policy ของ Compose หรือการตรวจใน §11 |
| OQ-TRD-6 | แพลตฟอร์ม CI ใด build image, branch และ event ใดเป็นตัวเริ่ม, image ติด tag อย่างไร และผู้ดูแลเซิร์ฟเวอร์ deploy tag ใด | TRD §7, §9, §10 | เจ้าของ repo | กำหนด pipeline ใน §10 และวิธีที่ผู้ดูแลเซิร์ฟเวอร์เลือกเวอร์ชัน |
| OQ-TRD-7 | `pg_dump` และ `vzdump` ทุกคืนรันเวลาใด จะรู้ได้อย่างไรว่าการสำรองข้อมูลล้มเหลว การเข้าถึงใดปกป้อง storage สำรองข้อมูล และ volume ของฐานข้อมูลเข้ารหัสขณะจัดเก็บหรือไม่ | TRD §7, §8, §9 | ผู้ดูแลเซิร์ฟเวอร์ | ทำให้การออกแบบของ NFR-08 และแถวการเข้ารหัสใน §8 สมบูรณ์ |
| OQ-TRD-8 | การพัฒนาทำที่ใด และมีสภาพแวดล้อม staging ก่อน production หรือไม่ | TRD §9 | เจ้าของ repo | เติม §9 |
| OQ-TRD-9 | ต้องมีการ monitor หรือการแจ้งเตือนหรือไม่ (สุขภาพของแอป ความสำเร็จของการสำรองข้อมูล พื้นที่ดิสก์) และเก็บ log ของ container ไว้นานเท่าใด | TRD §11 | ผู้ดูแลเซิร์ฟเวอร์ | อาจเพิ่ม NFR และแถวใน §11 |
| OQ-TRD-10 | มีเป้า test coverage หรือไม่ | TRD §12 | ไม่ได้ระบุชื่อ | กำหนดเกณฑ์ผ่านของระดับ Unit |
