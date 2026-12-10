# Changelog

All notable changes to as-dashboard are listed here, newest first.

## Unreleased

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
