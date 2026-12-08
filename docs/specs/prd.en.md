# Product Requirements Document: Arsenic map dashboard (Dashboard แผนที่สารหนู)

| | |
|---|---|
| **Document owner** | Unknown (OQ-05) |
| **Version** | 0.1 |
| **Date** | 2026-12-08 |
| **Status** | Draft |
| **Derived from** | GitHub issues #1 to #16 of `rawinan-soma/as-dashboard` and `GLOSSARY.md` on `main` at commit 193b17b. No upstream document. |
| **Documents derived from this one** | [SRS](srs.en.md) v0.1 and [App Flow](app-flow.en.md) v0.1, both Draft. The TRD and the Backend Schema derive from it through the SRS. |

> **This document answers "what are we building, for whom, why, and how far does the scope go".** Testable requirements (FR, NFR), constraints, assumptions, risks and open questions live in the SRS and are not restated here.

Nothing is built yet. This document describes the product as the issues decided it, and cites the issue for each decision. Terms follow `GLOSSARY.md`. The Thai term comes first where the glossary keeps it, with the code name in parentheses.

The open questions in this document use the numbers OQ-01 to OQ-10. They are registered in SRS §6.4 with the same numbers, together with the open questions of the other documents.

## 1. Summary

The arsenic map dashboard shows arsenic results for villages, water sources, aquatic animals and sediment on one map, for authorized users (ผู้ได้รับอนุญาต) only. Each village and sampling site gets a status from one fixed Thai threshold per sample type, and users can filter by date and open the full history of any place. It solves the problem that these four kinds of results are not read together, are easy to misread against Thai standards, and include village counts that are sensitive.

## 2. Problem and background

1. **The four kinds of arsenic results are not seen together.** Urine screening results per village, and results for water, aquatic animals and sediment, are meant to be shown on one map (issue #1, "Destination"). How these results are viewed today, who is affected, and how much time is lost are not stated in any source: Unknown (OQ-02).
2. **Results are easy to misread against Thai standards.** Thai standards differ in the arsenic form they measure and in the weight basis (issue #2):
   - The aquatic animal standard (2 mg/kg) is for inorganic arsenic. A total arsenic result of 2 mg/kg or more cannot be called exceeding.
   - The sediment standard (10 mg/kg, unsafe at 33 mg/kg, dry weight) protects animals that live on the bottom of the water. It is not a human health standard.
   - Urine total arsenic of 100 mcg/L is a screening value, not a diagnosis. Seafood can raise it a lot.
3. **Village screening counts are sensitive.** In a village with few people, the counts can identify individuals, so the data is treated as sensitive and access is limited to authorized users (issue #1).

- **Impact if not solved:** Unknown (OQ-02).
- **Why now:** Unknown (OQ-02).

## 3. Goals and success metrics

| Goal | Metric | Current value | Target value | Measured on |
|---|---|---|---|---|
| Show village, water, aquatic animal and sediment results on one map (issue #1) | Unknown (OQ-01) | Unknown (OQ-01) | Unknown (OQ-01) | Unknown (OQ-01) |
| Give every result a status that follows one agreed Thai threshold per sample type (issues #5, #11) | Unknown (OQ-01) | Unknown (OQ-01) | Unknown (OQ-01) | Unknown (OQ-01) |
| Limit access to the data to authorized users (issue #1) | Unknown (OQ-01) | Unknown (OQ-01) | Unknown (OQ-01) | Unknown (OQ-01) |

**Non-goals:**

- Store health data about individuals. The system stores only counts per village (issue #1).
- Diagnose people. The urine value of 100 mcg/L is a screening value (issue #2).
- Compare severity across sample types. Each sample type is ranked only against its own threshold (issue #8).
- Judge general soil. ตะกอนดิน (`sediment`) means sediment on the bottom of surface water only (issue #5, `GLOSSARY.md`).

## 4. Stakeholders and needs

| Group / Persona | Role in the work | Main need | Concern |
|---|---|---|---|
| Viewer (ผู้ดู, `viewer`) | Authorized user who reads all layers, including village screening results (issue #7) | See where results exceed thresholds, and the history behind each status | Reading a status wrongly, for example a total arsenic result in aquatic animals or an untested village (issues #2, #5) |
| Admin (ผู้ดูแล, `admin`) | Authorized user who can do all a viewer does, imports data, and manages the list of authorized users (issue #7) | Replace data from one Excel file, and grant or remove access without help | A wrong row that corrupts the data; a removed person who keeps access (issues #6, #7) |
| Operator (ผู้ดูแลเซิร์ฟเวอร์ in the Thai documents; `GLOSSARY.md` has no term for it, see OQ-09) | The person who installs and runs the system on a private Proxmox server during the pilot (issues #9, #13) | Deploy, back up, restore and delete the data with simple manual steps | Loss of real data, or real data left behind after the pilot (issue #13) |
| Work owner (เจ้าของงาน) | Decides the thresholds and accepts the import template (issues #4, #11) | Results judged by thresholds that do not change per user | Waiting on agencies to confirm standards (issue #11) |
| Data owner (เจ้าของข้อมูล) | Fills the import template with results (issues #4, #12) | One fixed template with fixed units per sheet | Codes or units they cannot supply (issue #12) |

The sources do not say whether the operator, an admin, the work owner and the data owner can be the same person: Unknown (OQ-09). System-level detail for each group (authentication, count, frequency, what each sees) is in SRS §2.3.

## 5. User stories

Priority is Unknown (OQ-03) for every story, because no source states a priority.

| ID | As a | I want | So that | Priority (MoSCoW) | Lands in FR |
|---|---|---|---|---|---|
| US-01 | viewer | to see villages, water sources, aquatic animals and sediment on one map, and turn each layer on or off | I can see all arsenic results of an area in one place | Unknown (OQ-03) | FR-17 |
| US-02 | viewer | each village to show whether arsenic was detected (พบ), screened and not detected (ตรวจแล้วไม่พบ), or not screened (ยังไม่ได้ตรวจ) | I do not mistake a village nobody screened for a clean village | Unknown (OQ-03) | FR-14 |
| US-03 | viewer | to see the number of people screened and the number at 100 mcg/L or more for a village | I can judge how large the problem is in that village | Unknown (OQ-03) | FR-20 |
| US-04 | viewer | each sampling site to show whether it exceeds the threshold for its sample type, and an aquatic animal total arsenic result of 2 mg/kg or more to show as needing an inorganic test (ต้องตรวจ inorganic) | I do not read a total arsenic result as exceeding a standard for inorganic arsenic | Unknown (OQ-03) | FR-15, FR-16 |
| US-05 | viewer | a result the lab reported as not detected (ผลตรวจไม่พบ) to look different from a measured result, while it still counts as not exceeding | I know which results have no number | Unknown (OQ-03) | FR-15, FR-16, §3.1 |
| US-06 | viewer | to choose a date range by month and see each place's latest result in that range | I can see the situation at a time I care about | Unknown (OQ-03) | FR-18, FR-14, FR-16 |
| US-07 | viewer | to open a village or a sampling site and see every result it has, with the actual values, and the results in my range marked | I can see how a place changed over time | Unknown (OQ-03) | FR-20 |
| US-08 | viewer | a list for each sample type, ordered from the worst result to the best by that type's threshold | I find the places that need attention first | Unknown (OQ-03) | FR-19 |
| US-09 | viewer | to know which announcement each threshold comes from, and that the sediment threshold protects bottom-living animals, not people | I explain a status correctly to others | Unknown (OQ-03) | FR-22 |
| US-10 | viewer | to choose to show sampling sites that have no samples in my date range (จุดที่ไม่มีผลในช่วง) | I can see where sampling did not happen | Unknown (OQ-03) | FR-21 |
| US-11 | viewer or admin | to sign in with my email and a password I set myself through a link an admin gives me | only I can use my access, and no email service is needed | Unknown (OQ-03) | FR-01, FR-02 |
| US-12 | viewer or admin | to get a new password setup link from an admin when I forget my password | I can get back in without a self-service reset | Unknown (OQ-03) | FR-02, FR-06 |
| US-13 | admin | to import one Excel file that replaces all data of each sample type it contains, and leaves the other types alone | the data in the dashboard matches the latest file | Unknown (OQ-03) | FR-10 |
| US-14 | admin | to see every error with its sheet, row and column, and have nothing imported when any row is wrong | the data is never half replaced | Unknown (OQ-03) | FR-11 |
| US-15 | admin | to import an earlier original file again | I can undo a bad import | Unknown (OQ-03) | FR-12, FR-13 |
| US-16 | admin | to add a person by email with their real name and agency, and get a one-time password setup link to send them myself | I can grant access after I confirm who the person is outside the system | Unknown (OQ-03) | FR-05 |
| US-17 | admin | to remove an authorized user and have it take effect at once | a person who leaves or moves job loses access immediately | Unknown (OQ-03) | FR-03, FR-07 |
| US-18 | admin | to change a user's role between viewer and admin, but never remove or demote the last admin | the system always has someone who can manage it | Unknown (OQ-03) | FR-07, FR-08 |
| US-19 | admin | to see who imported data, changed the user list, issued links or changed roles, and when | I can check what happened to the data and to access | Unknown (OQ-03) | FR-24, FR-25 |
| US-20 | operator | to create the first admin, or a new link for an existing admin, with a command on the server | the system can start and recover without sending email | Unknown (OQ-03) | FR-09 |
| US-21 | operator | to deploy a new version by hand when I am ready | nothing changes on the server without me | Unknown (OQ-03) | NFR-09 |
| US-22 | operator | nightly backups that include the original import files, and a restore I have tested before real data goes in | I can recover from a failure | Unknown (OQ-03) | NFR-08 |
| US-23 | operator | a checklist that removes all real data when the pilot ends or the system moves | no real data is left behind | Unknown (OQ-03) | NFR-07 |
| US-24 | operator | to change a threshold or the base map provider by changing configuration and deploying again | a new standard or a blocked map service does not need a code change | Unknown (OQ-03) | NFR-12 |
| US-25 | work owner | each sample type judged by one fixed threshold that users cannot change | everyone reads a result the same way | Unknown (OQ-03) | FR-15, NFR-12 |
| US-26 | data owner | one template with two sheets per sample type (a list of places and their results), fixed units per sheet, and a result that is a number or the words "ตรวจไม่พบ" | I can fill it from my lab results without converting formats | Unknown (OQ-03) | FR-10, FR-11, NFR-11 |

## 6. Scope

### 6.1 In scope

| # | In scope | Reason / source |
|---|---|---|
| S1 | **One map with four layers.** Villages, water sources, aquatic animals and sediment on one map. Shape shows the sample type and colour shows the status. Markers overlap at their real coordinates. | Issues #1, #8 |
| S2 | **Village screening as counts only.** Per village and screening date: the number of people screened and the number at 100 mcg/L or more. At most one result per village per screening date. | Issues #1, #6; `GLOSSARY.md` |
| S3 | **Statuses from fixed thresholds.** Village status: detected, not detected, not screened. Sampling site status from the worst sample of the latest collection date in range. Thresholds: water 0.01 mg/L; aquatic animals 2 mg/kg, with "needs inorganic test" for total arsenic; sediment 10 and 33 mg/kg dry weight. A value equal to the threshold counts as exceeding. How sediment's two levels become statuses is Unknown (OQ-06). How villages not screened in the date range show on the map is Unknown (OQ-10). | Issues #5, #8, #11; `GLOSSARY.md` |
| S4 | **Side panel, date filter and history.** A list per sample type ordered worst first, a monthly bar chart to pick a date range, and the full history of a place in the side panel. All layers on and the full date range at start. | Issues #1, #8 |
| S5 | **Excel import that replaces data per sample type.** `.xlsx` only, with a list sheet and a result sheet for each sample type. Every row is checked first, and one wrong row rejects the whole file. | Issues #6, #12 |
| S6 | **Keep every original import file** with who imported it and when, so it can be imported again. | Issue #13; `GLOSSARY.md` |
| S7 | **Sign in with email and password.** Passwords are set only through a one-time, time-limited password setup link (ลิงก์ตั้งรหัสผ่าน) that an admin creates and sends outside the system. | Issues #9, #10, #15 |
| S8 | **Two roles, viewer and admin.** Admins add and remove authorized users and change roles. Removal takes effect at once. At least one admin always exists. | Issues #7, #10 |
| S9 | **Audit log of admin actions** (บันทึกการกระทำของผู้ดูแล) that can only grow, and that admins can read in the app. | Issue #13; `GLOSSARY.md`; see OQ-07 |
| S10 | **Server command for the first admin** and for a new link for an existing admin. | Issue #10 |
| S11 | **Pilot hosting** on the operator's private Proxmox server, reached from the internet through Cloudflare Tunnel on the operator's domain. Development uses made-up data. The pilot uses real data. | Issues #9, #13 |
| S12 | **Nightly on-site backup** kept for 7 nights, and a restore test before real data goes in and after major changes. | Issue #13 |
| S13 | **Data deletion checklist** for the end of the pilot or a move. | Issue #13 |
| S14 | **OpenStreetMap base map** with the province and district lines that come with the map tiles. The map provider can be changed in configuration. | Issue #14 |
| S15 | **Thresholds kept in configuration.** A change needs a new deployment. The legend and the detail view name the announcement in use. | Issues #5, #11 |

### 6.2 Out of scope

Named so nobody adds them back without reopening the decision.

| # | Out of scope | Why, and where it was decided |
|---|---|---|
| X1 | **Health data about individuals** | The system stores only counts per village. Issue #1. |
| X2 | **Google login** | Replaced by email and password, so no Google account, consent screen or Google Cloud project is needed. Issue #9 (proposed in issue #3). |
| X3 | **Accepting only Gmail or Google Workspace accounts, and binding access to the Google account ID** | Dropped together with Google login. Issue #9 (proposed in issue #7). |
| X4 | **First admin from an environment variable** | Replaced by a server command, because whoever can run the command already has database access. Issue #10 (proposed in issue #7). |
| X5 | **Better Auth library for login** | Login is written in-house, because the product's flow (no sign-up, no email, admin-issued links) does not match the library's usual flow. Issue #10 (proposed in issue #3). |
| X6 | **CSV import** | Only `.xlsx` is accepted. Issue #6 (charting notes in issue #1 named Excel and CSV). |
| X7 | **Updating or editing single rows** | Import replaces all data of a sample type; there is no row update and no page to edit rows. Issue #6. |
| X8 | **Lab name, water type, water use, LOD and screening round columns** | Removed from the template because they do not affect any status. Issues #4, #6. |
| X9 | **General soil** | ตะกอนดิน means bottom sediment of surface water only. Issue #5. |
| X10 | **The lenient groundwater threshold of 0.05 mg/L, and a Department of Fisheries threshold for aquatic animals** | All water uses 0.01 mg/L, and aquatic animals use 2 mg/kg inorganic arsenic. The work owner chose not to ask agencies. Issues #5, #11. |
| X11 | **A page for admins to edit thresholds** | Thresholds live in configuration. Issue #5. |
| X12 | **Sending email, a "forgot password" button, self sign-up and a "request access" button** | Admins add people and send links themselves. Issues #7, #9. |
| X13 | **Two-factor authentication** | Issue #9. |
| X14 | **A page to change your own password** | Every password is set through a link from an admin. Issue #10. |
| X15 | **Automatic expiry of access, and turning off unused accounts** | Admins remove access themselves. Issue #7. |
| X16 | **Clustering or spreading overlapping markers, and choosing which marker is on top** | Issue #8. |
| X17 | **Remembering the chosen layers and date range in the URL or the browser** | Issue #8. |
| X18 | **Map popups** | History shows in the side panel. Issue #8. |
| X19 | **Logging who viewed data** | The audit log records admin actions only; sign-ins go only to the container log. Issue #13. |
| X20 | **Automatic deployment from CI** | The operator pulls and starts new versions by hand, and GitHub holds no key to the server. Issue #13. |
| X21 | **Off-site or encrypted backups** | Backups stay at home and are not encrypted. The risk is accepted. Issue #13. |
| X22 | **Wiping disks at the end of the pilot** | Deleted files on SSD or ZFS may be recoverable; this is accepted. Issue #13. |
| X23 | **Agency, DPO or IT approval before the pilot uses real data** | Not required for the pilot. Issue #9. |
| X24 | **An administrative boundary layer built by the project** | The lines in the map tiles are used. Issue #14. |

### 6.3 Later phases

- Hosting after the pilot: not decided (issues #1, #9). Condition: Unknown (OQ-08).
- Use on mobile phones: not supported now; the product targets computer screens (issues #1, #8). Condition: Unknown (OQ-08).
- Export or print of the map: not known whether it is needed (issue #1). Condition: Unknown (OQ-08).
- More requirements from the work owner (issue #1). Condition: Unknown (OQ-08).
- An administrative boundary layer down to sub-district level, from the Thailand COD-AB dataset on HDX: only if the tile lines turn out not to be enough (issue #14).

## 7. Milestones

| Milestone | Target date | Pass criteria |
|---|---|---|
| Development with made-up data (issue #9) | Unknown (OQ-04) | Unknown (OQ-04) |
| Restore test before real data (issue #13) | Unknown (OQ-04) | A backup is restored to a temporary container with a new ID, login works, the map shows data, and the temporary container is then removed |
| Pilot with real data (issue #9) | Unknown (OQ-04) | Unknown (OQ-04) |
| End of pilot or move (issue #13) | Unknown (OQ-04) | Every step of the data deletion checklist is done and the deletion date is recorded |

## 8. Approval and change history

| Version | Date | Author | Change | Approver |
|---|---|---|---|---|
| 0.1 | 2026-12-08 | Document-writer (AI agent) | First draft from issues #1 to #16 and `GLOSSARY.md`. Final consistency pass for the document set: "Lands in FR" filled from SRS §6.2.3; urine values written in mcg/L, as `GLOSSARY.md` and the template decision in #4 do; the Thai term for Operator named in §4. | |
