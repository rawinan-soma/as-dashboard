# Changelog

All notable changes to as-dashboard are listed here, newest first.

## Unreleased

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
