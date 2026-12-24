# Software Requirements Specification: Arsenic map dashboard (Dashboard แผนที่สารหนู)

**Product:** Arsenic map dashboard (`as-dashboard`): one map of arsenic results for villages, water sources, waterworks systems, drinking water, aquatic animals, sediment and agricultural produce, for authorized users (ผู้ได้รับอนุญาต) only.

| | |
|---|---|
| **SRS version** | 0.13 |
| **Date** | 2026-12-24 |
| **Status** | Draft. This SRS adds no requirement that the PRD or a closed issue does not support. |
| **Derived from** | [PRD](prd.en.md) v0.6 (Draft; the owner's `complete-document` command is the go-ahead to derive from a Draft); [`GLOSSARY.md`](../../GLOSSARY.md) on `main` at 193b17b; issues [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) to [#16](https://github.com/rawinan-soma/as-dashboard/issues/16); issue [#57](https://github.com/rawinan-soma/as-dashboard/issues/57) for ระบบประปา, issue [#64](https://github.com/rawinan-soma/as-dashboard/issues/64) for น้ำดื่ม and issue [#65](https://github.com/rawinan-soma/as-dashboard/issues/65) for ผลิตผลทางการเกษตร, with the `GLOSSARY.md` terms they add; the import template confirmed in [#12](https://github.com/rawinan-soma/as-dashboard/issues/12) (branch `wayfinder/import-template`, commit 3d2f9bf); the repo owner's answers to the open questions, 2026-12-09 (§6.4) |
| **Feeds** | [TRD](trd.en.md) v0.13, [Backend Schema](backend-schema.en.md) v0.5, [App Flow](app-flow.en.md) v0.9, all Draft |
| **Authority** | The closed issues hold the decisions. `GLOSSARY.md` is the canonical glossary. **Where this SRS and either of them disagree, they win and the disagreement is a bug in this document: report it.** Where the issues and the glossary disagree with each other, this SRS opens an OQ and does not pick one. |

> **This document invents nothing.** Every requirement below traces to a PRD user story (US-nn), a PRD scope item (S-n), a closed issue (#n) or a question the repo owner answered (OQ-nn, §6.4), and the trace is printed on the requirement. Where something is genuinely undecided, it is listed in §6.4 Open questions rather than guessed at.

> **What this SRS owns, and what it points to.** It owns FR, NFR, user classes, external interface requirements, constraints, assumptions, accepted risks, the open-question register for the whole document set, the glossary and traceability. It does not restate scope (PRD), architecture and stack (TRD), the data model (Backend Schema) or screens, routes and state transitions (App Flow).

## 1. Introduction

### 1.1 Purpose of the software

Urine screening counts per village and arsenic results for water sources, waterworks systems, drinking water, aquatic animals, sediment and agricultural produce are meant to be read together on one map, and today they are not (PRD §2, problem 1). Thai standards differ in the arsenic form they measure and in the weight basis, so a result is easy to misread (PRD §2, problem 2). Village counts can identify people in small villages, so the data is sensitive (PRD §2, problem 3). PRD §3 holds the goals. Each goal passes or fails on a yes-or-no criterion, checked at the end of the pilot (OQ-01).

**The purpose of this software is to show every arsenic result of an area on one map, judged against one fixed Thai threshold per sample type or produce group, to authorized users only**, in which:

- **each village and sampling site gets a status from its latest result in the chosen date range**;
- **the data changes only when an admin imports a whole Excel file**;
- **access exists only for people an admin added by email, who set their own password through an admin-issued link**.

The software does not diagnose people, store data about individuals, compare severity across sample types, judge general soil, or send email (PRD §3 non-goals, X1, X9, X12).

### 1.2 Document conventions

**Vocabulary.** Domain terms (ผลตรวจหมู่บ้าน `VillageScreening`, สถานะหมู่บ้าน `VillageStatus`, ตัวอย่างสิ่งแวดล้อม `EnvironmentalSample`, จุดเก็บตัวอย่าง `SamplingSite`, สถานะจุดเก็บตัวอย่าง `SiteStatus`, เกินเกณฑ์ `exceedsLimit`, ผลตรวจไม่พบ `belowDetection`, ต้องตรวจ inorganic `needsInorganicTest`, ไม่เกินเกณฑ์ `withinLimit`, ผู้ได้รับอนุญาต `AuthorizedUser`, ลิงก์ตั้งรหัสผ่าน `PasswordSetupLink`, การนำเข้า `Import`, บันทึกการกระทำของผู้ดูแล `AuditLog`) mean exactly what [`GLOSSARY.md`](../../GLOSSARY.md) says they mean, including the words it rules out. They are not redefined here; §6.1 is an index back to it.

**Thai domain terms are kept where the repository keeps them** (พบ, ตรวจแล้วไม่พบ, ยังไม่ได้ตรวจ, ตรวจไม่พบ, ต้องตรวจ inorganic). The code name follows in code font.

**Requirement identifiers.**

| Prefix | Meaning | Stability |
|---|---|---|
| `FR-nn` | Functional requirement (§4) | Stable. Referenced by diagrams, TRD, Schema, App Flow and the traceability matrix. |
| `NFR-nn` | Non-functional requirement (§5) | Stable. |
| `OQ-nn` | Open question (§6.4), **not** a requirement. Raised from any document in the set. | Closes when decided. |
| `US-nn`, `S-n`, `X-n` | PRD user story, in-scope item, out-of-scope item | Owned by the PRD; cited here, never redefined. |
| `TD-nn` | TRD technical decision | Owned by the TRD; cited in §6.2 against each requirement the decision affects. |
| `P-n`, `C-n`, `A-n`, `R-n`, `CI-n`, `Ref-n` | Premise, constraint, assumption, accepted risk (§6.3), communication interface, reference (§1.5) | Owned by this SRS. |

**Modal verbs.** *Must* / *shall* = mandatory. *Must not* = prohibited. *May* = genuinely optional. **There are no "should"s in §4 and §5**: each was decided, so a soft verb would misrepresent it.

**Source citations.** Every requirement carries a **Source** line naming the PRD item and the issue it comes from, and the answered OQ where one decided it. `#n` means issue n of `rawinan-soma/as-dashboard`. There is no separate authoritative spec and there are no ADRs: issue #16 states that none of its decisions needed an ADR.

**⚠️ *Do not "fix" this*.** The marker flags a decision that reads like a bug and is not, for example a value equal to the threshold counting as exceeding. Each one cites the issue that decided it. A change to any of them reopens that issue's decision.

**Numbers.** Every threshold, time limit and count comes from a closed issue or an answered OQ and cites it. No figure in this document is measured on a built system, because they were set before the system was built. Figures from the login prototype (#15) are labelled "measured on the prototype".

**Times and dates.** Import dates are calendar dates in `YYYY-MM-DD`, Gregorian (ค.ศ.) (#4, template #12). Date ranges are chosen by month (#8). The UI is in Thai only and shows dates in the Buddhist era (พ.ศ.). Timestamps are stored in UTC and shown in Asia/Bangkok time (OQ-18, NFR-16).

### 1.3 Scope

**Scope is owned by the PRD (§6: S1 to S15 in scope, X1 to X31 out of scope) and is not restated here.** Every FR below cites at least one S-n or US-nn; an FR that cannot is out of scope until the PRD changes.

**Data scope at requirement level.** The system holds seven sample types: village screening (urine total arsenic, counts only), water sources (mg/L), waterworks systems (ระบบประปา, mg/L), drinking water (น้ำดื่ม, mg/L), aquatic animals (mg/kg wet weight), sediment (mg/kg dry weight) and agricultural produce (ผลิตผลทางการเกษตร, mg/kg) (#4, #6, #12, #57, #64, #65).

> ⚠️ **ตะกอนดิน means bottom sediment of surface water only.** General soil is not a sample type of this system (#5, X9). Adding soil is a scope change in the PRD, not an import option.

> ⚠️ **One ระบบประปา site is one waterworks system, and only its treated water belongs there.** A sample may come from the plant, the storage tower or a tap. The data does not record which. Raw water, before it enters the system, is แหล่งน้ำ (#57, OQ-57).

> ⚠️ **น้ำดื่ม is water provided for drinking, such as bottled water, vending machine water or water from a filter.** One site is the point where the water was collected. Water straight from a waterworks tap is ระบบประปา. Water taken straight from a source, such as a well, is แหล่งน้ำ, even if people drink it (#64, OQ-58).

> ⚠️ **ผลิตผลทางการเกษตร is rice and other crops that people eat.** It holds no livestock product and no aquatic animal, and the system refuses unhusked rice (ข้าวเปลือก). Every sample belongs to one produce group (กลุ่มผลิตผล). One site is the point where the sample was collected, not where the crop was grown (#65, OQ-59).

### 1.4 Intended audience and reading order

| Reader | Read |
|---|---|
| **Work owner and repo owner** | §1, §2.1, §2.3, §6.3, §6.4 |
| **Developer** | §1.2, §2, §4, §5, §3, §6.2 |
| **Tester** | §4 and §5 (each Post-condition and Measure is a test), §6.2 |
| **Operator** | §2.4, §2.5, §3.4, §5.2, §5.4, §6.5 |
| **Writers of the TRD, Backend Schema and App Flow** | §2.3, §3, §4, §5, §6.4 |

### 1.5 References

| Ref | Document |
|---|---|
| Ref-1 | [`PRD`](prd.en.md) **v0.6, 2026-12-24**: scope, user stories, goals |
| Ref-2 | [`GLOSSARY.md`](../../GLOSSARY.md) **on `main` at 193b17b**: canonical domain terms, in Thai with code names |
| Ref-3 | [Issue #1](https://github.com/rawinan-soma/as-dashboard/issues/1): the map issue, with the destination, notes, decision index and "Not yet specified" list |
| Ref-4 | Closed issues [#2](https://github.com/rawinan-soma/as-dashboard/issues/2) to [#16](https://github.com/rawinan-soma/as-dashboard/issues/16), closed 2026-12-03 to 2026-12-08: the decisions this SRS traces to |
| Ref-5 | Import template `templates/import-template-draft.xlsx` on branch `wayfinder/import-template`, commit 3d2f9bf, confirmed in #12. That draft has eight data sheets; #57 adds the ระบบประปา pair and #64 the น้ำดื่ม pair and #65 the ผลิตผลทางการเกษตร pair. The current template is defined in `src/lib/server/import/sheets.ts` |
| Ref-6 | [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/), as cited in #14 |
| Ref-7 | [Issue #57](https://github.com/rawinan-soma/as-dashboard/issues/57): the spec that adds ระบบประปา as a sample type |
| Ref-8 | [Issue #64](https://github.com/rawinan-soma/as-dashboard/issues/64): the brief that adds น้ำดื่ม as a sample type. It cites the [Royal Gazette text](https://ratchakitcha.soc.go.th/documents/97229.pdf) of announcement No. 462 |
| Ref-9 | [Issue #65](https://github.com/rawinan-soma/as-dashboard/issues/65): the brief that adds ผลิตผลทางการเกษตร as a sample type. It cites the [FDA's English translation](https://exfood.fda.moph.go.th/law/data/announ_moph/V.English/P414_E.pdf) of announcement No. 414 |

## 2. Overall Description

### 2.1 Product perspective

The product is new. It replaces no system in the sources. The PRD records no evidence of how results are read today, and does not need it (OQ-02). It runs in an unprivileged LXC container on the operator's private Proxmox server during the pilot. People reach it from the internet only through Cloudflare Tunnel on the operator's domain (#9, #13).

![Context diagram](diagrams/context.png)

The context diagram shows the users, the operator, the data owner, and the four outside systems the product touches.

*Source: [`diagrams/context.drawio`](diagrams/context.drawio).*

Four properties of that position are load-bearing:

- **Cloudflare sits in the middle of every request.** It ends TLS, so it can read the data in transit. The repo owner accepted this (#9, R1). It also supplies the client IP that rate limits use (#15).
- **The browser fetches map tiles straight from the tile provider.** The tile provider is the only outside service the browser calls, and it gets the Referer header (#14).
- **No email leaves the system.** Admins send password setup links themselves, by any channel (#9).
- **The server never pulls or deploys on its own.** The operator pulls the public image from GHCR and starts it by hand. GitHub holds no key to the server (#13).

**The five premises the whole design rests on.** An implementer who quietly reverses one of them breaks something that is not local to the code they are editing.

| # | Premise |
|---|---|
| P1 | **Counts only, no individuals.** Village screening is two counts per village per screening date. No record identifies a person (#1, X1). |
| P2 | **One fixed threshold per sample type, or per produce group for ผลิตผลทางการเกษตร.** Users cannot change it. A change needs a configuration change and a new deployment (#5, #11, #65, X11). |
| P3 | **An import replaces whole sample types.** There is no row update and no row editing (#6, X7). |
| P4 | **The latest result in the chosen range decides the status.** Older results in the same range do not change it (`GLOSSARY.md` `VillageStatus`, `SiteStatus`; #8). |
| P5 | **Access exists only through an admin.** No sign-up, no request button, no email. Every password is set through a one-time link an admin issues (#7, #9, #10). |

### 2.2 Product functions

| Function | Requirements |
|---|---|
| **Control access**: sign in, set a password through a link, end sessions, throttle guessing | FR-01, FR-02, FR-03, FR-04 |
| **Manage authorized users**: add, issue links, remove, change roles, edit real name and agency, bootstrap the first admin | FR-05, FR-06, FR-07, FR-08, FR-09, FR-26 |
| **Import data**: replace sample types from one `.xlsx` file, reject bad files whole, keep originals, import an earlier file again | FR-10, FR-11, FR-12, FR-13 |
| **Judge results**: village status, sample judgement, site status | FR-14, FR-15, FR-16 |
| **Show the map**: layers, date range, ranked lists, history, sites with no results, legend, base map | FR-17, FR-18, FR-19, FR-20, FR-21, FR-22, FR-23 |
| **Audit admin actions** | FR-24, FR-25 |

**Eleven functions the product deliberately does not have**, restated because their absence is a decision: email of any kind, a "forgot password" button, self sign-up and a "request access" button (X12, FR-02); two-factor authentication (X13); a page to change your own password (X14, FR-02); automatic expiry of access (X15, FR-07); row editing and CSV import (X6, X7, FR-10); a threshold editing page (X11); map popups (X18, FR-20); remembering layers and range in the URL or browser (X17, FR-17); a log of who viewed data (X19, FR-24); automatic deployment (X20, NFR-09); a sign-out button, because a session ends by timeout instead (X25, OQ-14, FR-03).

### 2.3 User classes and characteristics

| Class | Count | Authenticated | Characteristics | Frequency |
|---|---|---|---|---|
| **Viewer (ผู้ดู, `viewer`)** | About 30 (OQ-13) | Yes: email and a password set through a password setup link (FR-01, FR-02) | An authorized user. Sees every layer, including village screening counts. Cannot import data or change the user list (#7). | Not stated (OQ-13) |
| **Admin (ผู้ดูแล, `admin`)** | At least one, always (FR-07, FR-08). 1 to 3 in total (OQ-13) | Yes, the same way as a viewer | Can do all a viewer does, imports data, adds and removes authorized users, issues links, changes roles, and reads the audit log (#7, #13). Confirms who a person is outside the system before adding them (#7). | Imports are infrequent (OQ-13) |
| **Operator (ผู้ดูแลเซิร์ฟเวอร์)** | Unknown: still open (OQ-13) | Not through the app. Runs commands inside the container on the server (FR-09) | Installs and runs the system on the Proxmox server, deploys by hand, runs backups and restores, and deletes the data at the end of the pilot (#9, #13). Operator is a role of its own in `GLOSSARY.md`. ผู้ดูแล means only `admin` in the app, although the issues also use it for this person (OQ-09). | Each week, checks the backup log, the snapshots and the disk space (OQ-33, OQ-35). Deploys by hand (NFR-09). |
| **Holder of a password setup link** | Not a separate population | No. The link token is the only credential (FR-02) | The person an admin sent a link to. Can only set a password. | Once per link |

**The classes are roles, not people.** One person may hold several roles, for example admin and operator (OQ-09).

Every authorized user is treated as allowed to see sensitive village counts. The system does not split access to village data (#7). The work owner and the data owner do not use the system in any source. They act outside it: the work owner decides thresholds and accepts the template, and the data owner fills the template (PRD §4). Needs and motivations are in PRD §4.

### 2.4 Operating environment

| Layer | Environment |
|---|---|
| **Client** | The latest Chrome or Firefox on a computer screen at least 1280 px wide (OQ-12, NFR-13). Mobile phones are not supported now (#1, #8). Later phases are decided in the review after the pilot (OQ-08). |
| **Edge** | Cloudflare edge with HTTPS, and Cloudflare Tunnel on the operator's domain. No router port is opened and no fixed IP is needed (#9). |
| **Host** | A new unprivileged LXC on the operator's private Proxmox server, with `nesting=1` and `keyctl=1`, running Docker Compose. The app, the database and `cloudflared` are services in one Compose project (#13). |
| **Upstream** | Map tile provider, by default `tile.openstreetmap.org` (#14). Container images from GHCR, pulled by the operator (#13). |
| **Mail** | None. The system sends no email (#9). |
| **Timezone** | Timestamps are stored in UTC and shown in Asia/Bangkok time (OQ-18, NFR-16). |

**Implementation stack is owned by the TRD (§3).** Issue #16 records the stack choices. A library that a requirement depends on is cited as TD-nn in §6.2, not listed here.

### 2.5 Design and implementation constraints

**Imposed by external parties, absorbed, not chosen:**

| # | Constraint | Consequence |
|---|---|---|
| C1 | **OSM tile usage policy** (#14, Ref-6): show "© OpenStreetMap contributors" with a link on the map at all times; the browser must send a Referer header with tile requests; no prefetch and no offline tile storage. | FR-23 and CI2. The app must not set `Referrer-Policy: no-referrer`. `strict-origin-when-cross-origin` is allowed (#14). |
| C2 | **Thai standards differ in arsenic form and weight basis** (#2): aquatic animals 2 mg/kg is for inorganic arsenic; polished rice 0.2 and husked rice 0.35 mg/kg are for inorganic arsenic, and other crops 2 mg/kg is for total arsenic (#65); sediment 10 mg/kg (unsafe at 33) is dry weight and protects bottom-living animals; urine 100 mcg/L is a screening value. | FR-15 gives a total arsenic result in aquatic animals and in rice its own judgement (`needsInorganicTest`). FR-22 states the sediment caveat. Units are fixed per sheet (FR-11). |
| C3 | **Cloudflare ends TLS and sets `CF-Connecting-IP`.** Cloudflare edge rejects a request in which the client sets that header itself (measured on the prototype, #15). | The app takes the client IP from `CF-Connecting-IP` (FR-04). This is safe only while the app is reachable through the tunnel alone (NFR-03). |

**Imposed by the environment:**

- **Home hosting.** The server and the backup storage are at the operator's home. There is no off-site copy (#13, X21).
- **No email service.** Every link reaches its user through the admin (#9).
- **Public repository.** Issues, branches, fixtures and the container image must hold no real results, no patient data, no real coordinates, no user emails and no secrets (#1, #13). Development uses made-up data (#9).

**Imposed by decision:**

- **Login is written in-house, not with an auth library** (#10, X5). The reason recorded is that the product's flow has no sign-up and no email, and that only one security dependency then needs patches. The stack detail belongs to the TRD.
- **Thresholds and the tile URL live in configuration** (#5, #14). The configuration is a file in the repository, built into the image (OQ-30). A change needs a new deployment (NFR-12).
- **Original import files are stored in the database, in the same transaction as the data they replace** (#16). The Backend Schema owns the detail.

### 2.6 Assumptions and dependencies

| # | Assumption | Status | Source |
|---|---|---|---|
| A1 | The work owner has complete coordinates for the places in the data. | ⚠️ Unverified. Stated by the work owner at charting, not checked against data. | #1 |
| A2 | The data owner can fill the 8-digit DOPA village code (รหัสกรมการปกครอง) for every village. | ⚠️ Unverified. The template asks this question; #12 records the template's confirmation but no answer to the question. | #6, #12 |
| A3 | Pilot tile traffic stays within what the OSM tile policy accepts. | ⚠️ Unverified. Decided as an expectation in #14; not measured. | #14 |
| A4 | Cloudflare edge rejects client-set `CF-Connecting-IP`. | Measured on the prototype, 2026-12-08 (403, error 1000). | #15 |
| A5 | Every authorized user may see sensitive village counts. | Decided 2026-12-05. | #7 |
| A6 | No agency, DPO or IT approval is needed before the pilot uses real data. | Decided 2026-12-08. | #9, X23 |

**Dependencies:**

- **Cloudflare (edge and Tunnel)**: no fallback exists. Without it, the app has no route from the internet (#9). An outage is an accepted risk, with no alert (R10, OQ-31).
- **Map tile provider**: fallback is to change the tile URL in configuration, for example to CARTO Positron, which needs a free API key and CARTO plus OSM credit (#14). OSM has no SLA (R8).
- **GHCR**: needed only to deploy a new version. A running system does not depend on it (#13).
- **The Proxmox host and its on-site storage**: no fallback exists. Losing the home or the backup disk loses the data (#13, R6).

### 2.7 User documentation

| Artefact | Audience | Nature | Source |
|---|---|---|---|
| **Import template (`.xlsx`) with its "อ่านก่อน" sheet** | Data owner, admin | Normative copy: column dictionary, required columns, formats, and the replace-whole-type rule | #6, #12, Ref-5 |
| **Map legend** | Viewer, admin | Normative copy: status colours, ผลตรวจไม่พบ counting as not exceeding (OQ-11), the hollow grey marker of a site with no samples in the range (OQ-52), the announcement each threshold comes from, and the sediment caveat | #5, #8, FR-22 |
| **Server command output** | Operator | CLI output: prints the password setup link to the screen | #10, FR-09 |
| **Data deletion checklist** | Operator | Operations procedure, five steps | #13, NFR-07 |
| **Restore test procedure** | Operator | Operations procedure | #13, NFR-08 |

> **What is deliberately not written:** a user manual and an admin manual. No source asks for them. If they are needed, that is a scope change in the PRD.

### 2.8 Diagrams

Diagram sources are uncompressed draw.io XML in `docs/specs/diagrams/`. Edit the `.drawio` file, then export the PNG again with the draw.io CLI (`drawio -x -f png -b 10 -o use-case.png use-case.drawio`). Never edit the image.

#### 2.8.1 Use case diagram

The diagram shows what each user class can do, with the FR that owns each use case. Admin inherits every viewer use case. The two notes on it are requirements: the last-admin rule (FR-07, FR-08) and the whole-file rejection (FR-11).

![Use case diagram](diagrams/use-case.png)

*Source: [`diagrams/use-case.drawio`](diagrams/use-case.drawio).*

#### 2.8.2 Diagrams owned elsewhere

| Diagram | Owner |
|---|---|
| Entity-relationship | Backend Schema §1 |
| State diagram | App Flow §5 |
| Class diagram, end-to-end sequence, deployment | TRD §2 and §9 |

## 3. External Interface Requirements

### 3.1 User interfaces

**One map with every layer, a side panel, and a monthly date filter, for computer screens.** Screens, routes and flows are in App Flow §3 and §4; this section holds only the UI rules that are requirements.

> **Requirement, not styling: the icon shows the sample type and the colour shows the status.** *A reader must tell what a marker is and how it stands without opening it.* Every marker is a circular pin filled with its status colour, with a lucide icon inside: house = village, droplet = water source, faucet = waterworks system, glass of water = drinking water, fish = aquatic animal, layers = sediment, ear of wheat = agricultural produce (OQ-56, OQ-57, OQ-58, OQ-59). This replaces the shapes in #8.

> **Requirement, not styling: the status colours are fixed.** *Colours carry the judgement, so they cannot vary by screen.* Not exceeding (`withinLimit`) and ตรวจแล้วไม่พบ: green. ผลตรวจไม่พบ counts as not exceeding, so it is green too (OQ-11). ต้องตรวจ inorganic: yellow. เกินเกณฑ์ and พบ: red. Sediment at 10 mg/kg or more is เกินเกณฑ์ and red, like every other type. A result at 33 mg/kg or more gets a note in the side panel and no colour of its own (OQ-06). This follows OQ-06 and OQ-11 instead of the orange, purple and grey in #8.

> **Requirement, not styling: a site with no samples in the range has a hollow grey marker.** When FR-21 shows it, the marker is a white pin with a grey outline and the grey icon of its sample type, with no status colour (OQ-52, OQ-56). Grey is used for nothing else.

> **Requirement, not styling: a village with no screening in the range is not on the map.** Its status ยังไม่ได้ตรวจ shows only in the side panel (OQ-10, #6).

> ⚠️ **Green, yellow and red stay, although red-green colour-blind users will struggle.** *Do not "fix" this* without reopening #8. The repo owner chose the colours people know and accepted the cost (R9).

> **Requirement, not styling: village counts appear only in the side panel.** *The map shows a village's status, never its numbers* (#8).

> **The colour tokens in #16 list three status colours (exceeds, not exceeding, not detected), while #8 lists six.** After OQ-06, OQ-11 and OQ-52 the map needs red, yellow, green and the grey outline. Not detected has no colour of its own. The TRD owns the tokens (TD-14).

**Copy.** The UI is in Thai only (OQ-18, NFR-16). Load-bearing strings:

| Key | Carries |
|---|---|
| Legend: not detected | ผลตรวจไม่พบ counts as not exceeding and shows green (#8, OQ-11) |
| Legend: hollow grey marker | A site with no samples in the range (OQ-52) |
| Side panel: not detected | The words "ตรวจไม่พบ" in place of a number (OQ-11) |
| Side panel: sediment at 33 mg/kg or more | A note that the result reaches the unsafe level (OQ-06) |
| Legend: sediment | The sediment threshold protects bottom-living animals, not human health (#5) |
| Legend and detail view: threshold source | The announcement each threshold comes from (#5) |
| Map attribution | "© OpenStreetMap contributors" with a link (#14) |
| Import errors | Sheet, row and column of each error (#6) |
| Failed sign-in | One message for a wrong email or a wrong password: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" (OQ-22) |
| Throttled sign-in | How long to wait, in minutes (OQ-49) |
| Empty state | One message, "ไม่มีข้อมูล", both before the first import and when nothing has a result in the range (OQ-47) |

**CLI interfaces.** One server command, run inside the container, that creates the first admin or issues a new link for an existing admin (FR-09). Only someone with shell access to the container can run it. That person already has database access (#10).

### 3.2 Hardware interfaces

**None.** The product talks to no device. The host is an LXC container (§2.4).

### 3.3 Software interfaces

| Interface | Direction | Contract |
|---|---|---|
| **Cloudflare Tunnel (`cloudflared`)** | Inbound, every user request | Runs as a service in the same Compose project and forwards to the app's internal service name. The tunnel token lives in `.env` on the LXC, not in git (#13). The app reads the client IP from `CF-Connecting-IP` (#15). ⚠️ The app server must be told which header holds the client address and what the real origin is, or it rejects form posts as cross-site (#15). The TRD owns how. |
| **Map tile provider** | Outbound, from the browser | Default `https://tile.openstreetmap.org` tiles, URL in configuration (#14). Attribution, Referer and no-prefetch rules in C1. A replacement provider (for example CARTO Positron) may need an API key and its own credit line (#14). The URL template follows #14. Zoom runs from 5 to 18 (OQ-12). |
| **GHCR** | Inbound to the host, at deploy time only | A public image with no data and no secret, built by CI and pulled by the operator (#13). GitHub Actions builds it on a push to `main` after the tests pass and tags it `sha-<short>`. The operator sets that tag in the Compose file and pulls it (OQ-32). |
| **On-site backup storage** | Outbound, nightly | A database dump to a volume at 02:00 before the container snapshot at 03:00, Thai time; snapshots go to on-site storage, 7 kept, not encrypted (#13, OQ-33). Only root on the Proxmox host can reach the storage (OQ-33). |
| **Import file (`.xlsx`)** | Inbound, uploaded by an admin | Fixed template with 14 data sheets, two per sample type: `village` + `village_screening`, `water_site` + `water`, `water_supply_site` + `water_supply`, `drinking_water_site` + `drinking_water`, `aquatic_animal_site` + `aquatic_animal`, `sediment_site` + `sediment`, `agricultural_produce_site` + `agricultural_produce` (#6, #12, #57, #64, #65). Column rules in FR-11. |

How each interface is implemented (mechanism, retries, error handling) is in TRD §7.

### 3.4 Communication interfaces

| # | Requirement | Source |
|---|---|---|
| CI1 | **All user traffic uses HTTPS through Cloudflare.** The app must not publish a port on the LAN or the host. Only `cloudflared` reaches it. | #13, #15 |
| CI2 | **The app must not send `Referrer-Policy: no-referrer`.** The browser must send a Referer header with tile requests. | #14 |
| CI3 | **The app must not prefetch tiles or store them for offline use.** | #14 |
| CI4 | **The system must not send email.** | #9 |

## 4. Functional Requirements

Each requirement below carries **Actor · Purpose · Pre-conditions · Post-conditions · Exception conditions · Alternate conditions · Workflow**, and a **Source** line tracing it to the PRD and the issues.

### 4.1 FR-01: Sign in with email and password

**Actor:** An authorized user, not yet signed in.

**Purpose:** Let only the person an admin added use that access.

**Pre-conditions:**

- The email belongs to an authorized user.
- That user has set a password through a password setup link (FR-02).

**Post-conditions (success):**

- The user has a session. The session ends after **8 hours** without activity or **7 days** after sign-in, whichever comes first (FR-03).

**Post-conditions (failure):**

- No session exists. The failed attempt counts toward the limits in FR-04.

**Exception conditions:**

- **Wrong email or wrong password** → sign-in is refused. One message covers both and does not say which was wrong (OQ-22).
- **The (account, IP) pair or the IP is throttled** → sign-in is refused without checking the password (FR-04).

**Alternate conditions:**

- **The user has forgotten the password** → there is no self-service path. The user asks an admin for a new link (FR-06).

**Workflow:**

1. The user enters an email and a password.
2. The system checks the throttles in FR-04.
3. The system checks the password against its stored hash (NFR-01).
4. The system creates the session.

**Source:** US-11, S7 · [#9](https://github.com/rawinan-soma/as-dashboard/issues/9) · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15)

### 4.2 FR-02: Set a password through a password setup link

**Actor:** Anyone holding a valid password setup link (ลิงก์ตั้งรหัสผ่าน). Unauthenticated.

**Purpose:** Give every user one way, and only one way, to set or reset a password, without email.

**Pre-conditions:**

- The link is the user's one active link.
- It has not been used.
- It is less than **72 hours** old.

**Post-conditions (success):**

- The user's password is the new one.
- The link can no longer be used.
- Every earlier session of that user has ended.

**Exception conditions:**

- **The link is used, expired, replaced by a newer link, or belongs to a removed user** → the system refuses it and sets no password.
- **The new password has fewer than 12 characters, or is on the built-in list of common passwords** → the system refuses it and the link stays valid (NFR-02).

**Alternate conditions:**

- **The user already had a password** → the old password keeps working until the new one is set (#10).

**Workflow:**

1. The user opens the link.
2. The system checks the link.
3. The user enters a new password.
4. The system checks the password policy (NFR-02).
5. The system stores the new password, uses up the link, and ends the user's other sessions.

> ⚠️ **No "forgot password" button and no page to change your own password.** *Do not "fix" this.* Every password change goes through an admin-issued link, so no email service is needed (#9, #10, X12, X14).

**Source:** US-11, US-12, S7 · [#9](https://github.com/rawinan-soma/as-dashboard/issues/9) · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15) · `GLOSSARY.md` `PasswordSetupLink`

### 4.3 FR-03: Check the user and the session on every request

**Actor:** The system, on every request from a browser.

**Purpose:** Make removal take effect at once, and keep data from anyone who is not an authorized user.

**Pre-conditions:**

- None.

**Post-conditions:**

- A request is served only if its session is valid and its user is still on the list of authorized users.
- A request for an admin function is served only if the user's role is `admin`.
- The role is read on every request, so a role change takes effect on the user's next request, as removal does (OQ-15).

**Exception conditions:**

- **No session, an expired session, or a removed user** → the system serves no data and sends the user to sign in (#15).
- **A viewer asks for an admin function** → the system refuses it.

**Alternate conditions:**

- **The request is for a password setup link (FR-02) or for sign-in (FR-01)** → no session is needed.

**Workflow:**

1. The system reads the session from the request.
2. The system checks that the session is less than 8 hours idle and less than 7 days old.
3. The system checks that the user still exists, and reads the role.
4. The system serves or refuses the request.

> There is no sign-out (OQ-14). A session ends by the idle or age limit, by a new password (FR-02), or by removal (FR-07).

**Source:** US-17, S7, S8 · [#7](https://github.com/rawinan-soma/as-dashboard/issues/7) · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15)

### 4.4 FR-04: Throttle failed sign-ins

**Actor:** The system, on each sign-in attempt.

**Purpose:** Slow down password guessing without letting someone lock the owner out of their account.

**Pre-conditions:**

- The client IP comes from `CF-Connecting-IP` (C3).

**Post-conditions:**

- After **5 failed attempts in 15 minutes** for one (account, IP) pair, that pair is blocked for **15 minutes**.
- After **20 failed attempts in 15 minutes** from one IP, that IP is blocked for **15 minutes** (#44). Successful attempts do not count (OQ-21).
- A refused attempt tells the user how many minutes to wait (OQ-49).
- Every IPv6 address in one **/64** network counts as one IP, for the pair count, the per-IP count and the order of attempts below. An IPv4 address, and an IPv4-mapped IPv6 address (`::ffff:a.b.c.d`), counts as that IPv4 address (#46).
- Attempts from one IP are checked one after another. At most **10** attempts from one IP wait behind the one in progress, and an attempt that waits **30 seconds** without starting is refused (#45). Both refusals are throttled refusals with a wait of **1 minute**: the password is not checked and no failure counts.

**Exception conditions:**

- **The server restarts** → the counters reset. This is accepted (#10, R3).

**Alternate conditions:**

- **The same account is tried from another IP** → that pair has its own count. This is accepted (#15, R4).

**Workflow:**

1. The system reads the client IP. An IPv6 address counts as its /64 network.
2. The system refuses the attempt if 10 attempts from the IP already wait, or if it waits 30 seconds for its turn.
3. The system refuses the attempt if the pair or the IP is blocked.
4. After a failed attempt, the system adds it to the counts.

> ⚠️ **There is no permanent lock and no per-account lock.** *Do not "fix" this.* With a per-account count alone, anyone who knows an email could keep its owner locked out by failing 5 times every 15 minutes. Issue #15 changed the count to the (account, IP) pair for that reason.

**Source:** S7 · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15) · [#44](https://github.com/rawinan-soma/as-dashboard/issues/44) · [#45](https://github.com/rawinan-soma/as-dashboard/issues/45) · [#46](https://github.com/rawinan-soma/as-dashboard/issues/46) · OQ-21, OQ-49

### 4.5 FR-05: Add an authorized user

**Actor:** Admin.

**Purpose:** Grant access to a person whose identity the admin confirmed outside the system.

**Pre-conditions:**

- The admin received the person's email directly from that person or their supervisor (#7).
- The email is not already an authorized user.

**Post-conditions:**

- The person is an authorized user with an email, a real name, an agency and a role.
- The system has created a password setup link (FR-06) and shows it to the admin to send outside the system.
- The audit log has an entry (FR-24).

**Exception conditions:**

- **The email is already an authorized user, ignoring letter case** → the system refuses it (OQ-20).
- **The email has no `@`** → the system refuses it (OQ-20).
- **Email, real name or agency is missing** → the system refuses it.

**Alternate conditions:**

- None.

**Workflow:**

1. The admin enters the email, real name, agency and role.
2. The system creates the user and a link.
3. The system shows the link to the admin.
4. The system writes the audit entry.

> Access never expires and is never turned off for disuse. It lasts until an admin removes the user (#7, X15).

**Source:** US-16, S7, S8 · [#7](https://github.com/rawinan-soma/as-dashboard/issues/7) · [#9](https://github.com/rawinan-soma/as-dashboard/issues/9) · `GLOSSARY.md` `AuthorizedUser` · OQ-20

### 4.6 FR-06: Issue a new password setup link

**Actor:** Admin.

**Purpose:** Let a user who forgot the password, or never used the first link, set a password.

**Pre-conditions:**

- The target is an authorized user.

**Post-conditions:**

- The user has exactly one valid link, the new one, valid for **72 hours** and for one use.
- Any earlier link of that user no longer works.
- The audit log has an entry (FR-24).

**Exception conditions:**

- **The user no longer exists** → the system refuses it.

**Alternate conditions:**

- **The user still has a working password** → it keeps working until the new link is used (#10). To cut access at once, the admin removes the user (FR-07).

**Workflow:**

1. The admin asks for a new link for one user.
2. The system makes every earlier link of that user unusable and creates the new one.
3. The system shows the link to the admin.
4. The system writes the audit entry.

**Source:** US-12, S7 · [#9](https://github.com/rawinan-soma/as-dashboard/issues/9) · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15)

### 4.7 FR-07: Remove an authorized user

**Actor:** Admin.

**Purpose:** Cut access at once when a person leaves or moves job.

**Pre-conditions:**

- The target is an authorized user.

**Post-conditions:**

- The user is no longer an authorized user.
- The user's sessions and links no longer work. The next request from that user gets no data (FR-03).
- The audit log has an entry (FR-24).

**Exception conditions:**

- **The target is the last admin** → the system refuses it.
- **The target is the admin's own account** → the system refuses it. Another admin must remove it (OQ-19).

**Alternate conditions:**

- None.

**Workflow:**

1. The admin chooses a user to remove.
2. The system checks the last-admin rule and the own-account rule.
3. The system removes the user with every link and session.
4. The system writes the audit entry.

**Source:** US-17, US-18, S8 · [#7](https://github.com/rawinan-soma/as-dashboard/issues/7) · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15) · OQ-19

### 4.8 FR-08: Change a user's role

**Actor:** Admin.

**Purpose:** Make a viewer an admin, or an admin a viewer.

**Pre-conditions:**

- The target is an authorized user.

**Post-conditions:**

- The user's role is the new role. It takes effect on the user's next request (FR-03, OQ-15).
- The audit log has an entry (FR-24).

**Exception conditions:**

- **The change would demote the last admin** → the system refuses it.
- **The target is the admin's own account** → the system refuses it. Another admin must change it (OQ-19).

**Alternate conditions:**

- None.

**Workflow:**

1. The admin chooses a user and a role.
2. The system checks the last-admin rule and the own-account rule.
3. The system stores the role.
4. The system writes the audit entry.

**Source:** US-18, S8 · [#7](https://github.com/rawinan-soma/as-dashboard/issues/7) · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · OQ-15, OQ-19

### 4.9 FR-09: Create the first admin or a new admin link by server command

**Actor:** Operator, with a shell inside the app container.

**Purpose:** Start the system without an admin, and let an admin who forgot the password get back in, without email.

**Pre-conditions:**

- The operator runs the command inside the container and gives one email.

**Post-conditions:**

- **No admin exists yet** → the system creates an admin with that email and issues a link. The command takes the email only. The admin's real name and agency stay empty until an admin fills them in (FR-26, OQ-38).
- **The email is already an admin** → the system issues a new link for that admin. Earlier links of that admin stop working.
- The link is printed to the screen and is not written to any log.

**Exception conditions:**

- **An admin exists and the email is not an admin** → the command refuses it.

**Alternate conditions:**

- None.

**Workflow:**

1. The operator runs the command with an email.
2. The system decides which case applies.
3. The system creates the admin or the link, or refuses.
4. The system prints the link.

> ⚠️ **The first admin does not come from an environment variable.** *Do not "fix" this.* Whoever can run the command already has database access, so an environment variable adds no security (#10, X4).

> The audit log does not record this command. This follows `GLOSSARY.md` `AuditLog` instead of #13 item 8 (OQ-07).

**Source:** US-20, S10 · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15) · OQ-07, OQ-38

### 4.10 FR-10: Import an Excel file that replaces whole sample types

**Actor:** Admin.

**Purpose:** Make the dashboard match the latest file, one sample type at a time, without half-replaced data.

**Pre-conditions:**

- The file is `.xlsx`.

**Post-conditions (success):**

- For each sample type whose sheet pair is in the file, all earlier data of that type is replaced by the file's data.
- Sample types whose sheets are not in the file are untouched.
- The original file is stored (FR-12).
- The audit log has an entry naming the file and the replaced types (FR-24).

**Post-conditions (failure):**

- No data changes (FR-11). The file is not kept and the audit log has no entry (OQ-23).

**Exception conditions:**

- **The file is not `.xlsx`** (for example CSV) → the system refuses it (X6).
- **A sample type has only one sheet of its pair** → the system refuses the whole file.
- **Any row fails a check in FR-11** → the system refuses the whole file.
- **Writing the audit entry fails** → the whole import is undone (FR-24, OQ-26).

**Alternate conditions:**

- **The file is an earlier original** → FR-13. It is imported like any other file (OQ-41).
- **The file was made with an earlier template, which had no ระบบประปา, น้ำดื่ม or ผลิตผลทางการเกษตร sheets** → it is imported like any other file, and the data of each type it lacks is untouched (#57, #64, #65).
- **The admin cancels at the confirm step** → no data changes. The file is not kept and the audit log has no entry (OQ-23, OQ-46).

**Workflow:**

1. The admin uploads the file to be checked.
2. The system finds the sheet pairs present.
3. The system checks every row (FR-11). It writes nothing.
4. The system shows, for each sample type in the file, the rows in the dashboard now and the rows in the file, and asks the admin to confirm (OQ-46, OQ-53).
5. On confirm, the page sends the same file again, and the system repeats steps 2 and 3 (OQ-53).
6. In one transaction, the system replaces the data of each present type, stores the original file, and writes the audit entry (OQ-26).

> ⚠️ **There is no row update and no row edit.** *Do not "fix" this.* A file must hold every screening date of each type it contains, not only new rounds (#6, template Ref-5, X7).

**Source:** US-13, US-26, S5 · [#6](https://github.com/rawinan-soma/as-dashboard/issues/6) · [#12](https://github.com/rawinan-soma/as-dashboard/issues/12) · [#16](https://github.com/rawinan-soma/as-dashboard/issues/16) · [#57](https://github.com/rawinan-soma/as-dashboard/issues/57) · [#64](https://github.com/rawinan-soma/as-dashboard/issues/64) · [#65](https://github.com/rawinan-soma/as-dashboard/issues/65) · `GLOSSARY.md` `Import` · OQ-23, OQ-26, OQ-41

### 4.11 FR-11: Check every row before importing

**Actor:** The system, during FR-10.

**Purpose:** Never import a file with a wrong row, and tell the admin every problem at once.

**Pre-conditions:**

- An `.xlsx` file was uploaded (FR-10).

**Post-conditions (success):**

- Every row passes every check below.

**Post-conditions (failure):**

- No data is imported. The admin sees every error with its sheet, row and column.

**Exception conditions:**

- Each failed check below is an error. The checks come from #6 and the template confirmed in #12 (Ref-5):
  - **List sheets** (`village`, `*_site`): required columns filled; `village_code` is 8 digits and unique in `village`; `site_code` is unique in its sheet; `lat` and `lon` are decimal WGS84.
  - **`village_screening`**: `village_code` exists in `village`; `screening_date` is `YYYY-MM-DD` (ค.ศ.); `tested_count` and `high_count` are whole numbers and `high_count` is not more than `tested_count`; no two rows share a village and a screening date.
  - **`water`, `water_supply`, `drinking_water`, `aquatic_animal`, `sediment`, `agricultural_produce`**: `site_code` exists in the list sheet of the same type; `sample_date` is `YYYY-MM-DD` (ค.ศ.); `result` is a number or the exact words `ตรวจไม่พบ`.
  - **`aquatic_animal`**: `species` is filled; `tissue` is one of เนื้อ, ทั้งตัว, อื่นๆ; `arsenic_form` is `total` or `inorganic`.
  - **`agricultural_produce`**: `produce_group` is one of ข้าวขัดสี, ข้าวกล้อง, พืชอื่น; `produce_name` is filled; `arsenic_form` is `total` or `inorganic`, and only `total` when the group is พืชอื่น (#65).
  - **Every sheet** (OQ-20): `lat` and `lon` lie inside Thailand's bounding box; no count or `result` is negative; no date is in the future; no code appears twice where the template asks for a unique code.
  - **The whole file** (OQ-12, OQ-20): at most 10 MB and at most 50,000 rows.

**Alternate conditions:**

- **Several samples from one site on one date** → valid. Each is its own row (#6).
- **A village or site in a list sheet with no results** → valid. It is not shown on the map, even when FR-21 is on (#6, OQ-10, OQ-17).

**Workflow:**

1. The system reads every sheet present.
2. The system checks every row and collects all errors.
3. If any error exists, the system stops and shows all of them.

**Source:** US-14, US-26, S5 · [#4](https://github.com/rawinan-soma/as-dashboard/issues/4) · [#6](https://github.com/rawinan-soma/as-dashboard/issues/6) · [#12](https://github.com/rawinan-soma/as-dashboard/issues/12) · [#57](https://github.com/rawinan-soma/as-dashboard/issues/57) · [#64](https://github.com/rawinan-soma/as-dashboard/issues/64) · [#65](https://github.com/rawinan-soma/as-dashboard/issues/65) · OQ-12, OQ-20

### 4.12 FR-12: Keep every original import file

**Actor:** The system, during FR-10.

**Purpose:** Keep the means to undo a bad import.

**Pre-conditions:**

- An import succeeds.

**Post-conditions:**

- The original `.xlsx` is stored with who imported it and when.
- The file is stored in the same transaction as the data it replaced, so file and data cannot drift apart (#16).
- The stored files are in the nightly backup and are deleted with the data at the end of the pilot (#13).

**Exception conditions:**

- **Storing the file fails** → the import fails and no data changes.

**Alternate conditions:**

- None.

**Workflow:**

1. The system stores the file, the admin and the time with the replaced data.

> Only a successful import keeps its file. A rejected file is not kept and leaves no audit entry (OQ-23).

**Source:** US-15, S6 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · [#16](https://github.com/rawinan-soma/as-dashboard/issues/16) · `GLOSSARY.md` `Import` · OQ-23

### 4.13 FR-13: Import an earlier original file again

**Actor:** Admin.

**Purpose:** Undo a bad import.

**Pre-conditions:**

- An earlier original file is stored (FR-12).

**Post-conditions:**

- The same as a successful FR-10 with that file. The system stores a new copy of the file as a new import. Neither the import nor its audit entry marks it as a re-import (OQ-41).

**Exception conditions:**

- **The earlier file fails today's checks** → the same as FR-11.

**Alternate conditions:**

- None.

**Workflow:**

1. The admin downloads the earlier file from the import history on the Import page (OQ-24).
2. The admin uploads it through the normal import (FR-10).

**Source:** US-15, S6 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · OQ-24, OQ-41

### 4.14 FR-14: Give each village a status

**Actor:** The system, whenever a date range is applied.

**Purpose:** Show whether a village was screened and whether anyone reached the screening value, without mistaking an unscreened village for a clean one.

**Pre-conditions:**

- A date range is chosen (FR-18).

**Post-conditions:**

- Only the village screening on the **latest screening date in the range** decides the status. Older screenings in the range do not change it.
- **พบ (`detected`)**: that screening has at least 1 person at **100 mcg/L or more**.
- **ตรวจแล้วไม่พบ (`not_detected`)**: that screening has no person at 100 mcg/L or more.
- **ยังไม่ได้ตรวจ (`not_screened`)**: the village has no screening in the range.

**Exception conditions:**

- None.

**Alternate conditions:**

- **A village has no screening in the range** → its status is `not_screened`. It is not shown on the map. The status shows only in the side panel. This follows #6 (OQ-10).

**Workflow:**

1. For each village, the system finds the latest screening date in the range.
2. The system compares `high_count` with zero.

> ⚠️ **100 mcg/L is a screening value, not a diagnosis.** It is kept without an official document, by the work owner's decision (#2, #11).

**Source:** US-02, S2, S3 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#6](https://github.com/rawinan-soma/as-dashboard/issues/6) · [#11](https://github.com/rawinan-soma/as-dashboard/issues/11) · `GLOSSARY.md` `VillageStatus` · OQ-10

### 4.15 FR-15: Judge each environmental sample against its threshold

**Actor:** The system.

**Purpose:** Judge every result by one fixed Thai threshold per sample type, or per produce group for agricultural produce, the same way for every user.

**Pre-conditions:**

- The thresholds are loaded from configuration (NFR-12).

**Post-conditions:**

- **Water source** (แหล่งน้ำ, surface water and groundwater): **0.01 mg/L** or more → เกินเกณฑ์; below → not exceeding (ไม่เกินเกณฑ์, `withinLimit`, OQ-44).
- **Waterworks system** (ระบบประปา): **0.01 mg/L** or more → เกินเกณฑ์; below → not exceeding. The threshold is from `ประกาศกรมอนามัย เรื่อง เกณฑ์คุณภาพน้ำประปาดื่มได้ กรมอนามัย พ.ศ. 2569` (#57).
- **Drinking water** (น้ำดื่ม): **0.01 mg/L** or more → เกินเกณฑ์; below → not exceeding. The threshold is from `ประกาศกระทรวงสาธารณสุข (ฉบับที่ 462) พ.ศ. 2568 เรื่อง น้ำบริโภคในภาชนะบรรจุที่ปิดสนิท`, annex item 1.2 (#64).
- **Aquatic animal, `inorganic`**: **2 mg/kg** or more → เกินเกณฑ์; below → not exceeding.
- **Aquatic animal, `total`**: **2 mg/kg** or more → ต้องตรวจ inorganic (`needsInorganicTest`); below → not exceeding.
- **Sediment** (dry weight): **10 mg/kg** or more → exceeding; below → not exceeding. **33 mg/kg** is not a status. A result at 33 mg/kg or more gets a note in the side panel and no colour of its own (FR-20). This follows `GLOSSARY.md` instead of the second level in #5 and #8 (OQ-06).
- **Agricultural produce** (ผลิตผลทางการเกษตร): each sample is judged by the limit of its own produce group. The three limits are from `ประกาศกระทรวงสาธารณสุข (ฉบับที่ 414) พ.ศ. 2563 เรื่อง มาตรฐานอาหารที่มีสารปนเปื้อน` (#65).
  - **Polished rice** (ข้าวขัดสี): **0.2 mg/kg** of inorganic arsenic. **Husked rice** (ข้าวกล้อง): **0.35 mg/kg** of inorganic arsenic. An `inorganic` result at the limit or more → เกินเกณฑ์. A `total` result at the limit or more → ต้องตรวจ inorganic (`needsInorganicTest`). Below the limit, in either form → not exceeding.
  - **Other crops** (พืชอื่น): **2 mg/kg** of total arsenic or more → เกินเกณฑ์; below → not exceeding.
- **ตรวจไม่พบ** → ผลตรวจไม่พบ (`belowDetection`), judged `withinLimit` (OQ-11).
- Every result is judged by the thresholds in force now, including results older than the current announcement.

**Exception conditions:**

- None.

**Alternate conditions:**

- None.

**Workflow:**

1. The system reads the sample type, the result and, for aquatic animals and agricultural produce, the arsenic form. For agricultural produce, it also reads the produce group.
2. The system compares the result with the threshold of the type or the produce group.

> ⚠️ **A value equal to the threshold counts as exceeding, even where an announcement says "not more than".** *Do not "fix" this.* It applies to every sample type (#5).

> ⚠️ **ผลตรวจไม่พบ uses no LOD.** *Do not "fix" this* by comparing an LOD with the threshold. The template has no LOD column (#5, #6).

> ⚠️ **Groundwater uses 0.01 mg/L, not the lenient 0.05.** *Do not "fix" this.* The work owner chose not to use 0.05 or a Department of Fisheries threshold (#11, X10).

> ⚠️ **แหล่งน้ำ, ระบบประปา and น้ำดื่ม have separate thresholds, although all three are 0.01 mg/L.** *Do not merge them.* Each cites its own announcement, and any of them may change alone. The 2569 announcement repeals the 2563 one that #2 lists (#57, #64, OQ-57, OQ-58).

> ⚠️ **Announcement No. 462 covers water in sealed containers only.** The dashboard uses its limit for all น้ำดื่ม. *Do not claim that it legally governs vending machine water or filtered water, or that any water is safe to drink* (#64, OQ-58).

> ⚠️ **Announcement No. 414 has no row for vegetables or fruit.** Its limit for "food, other than the above mentioned", 2 mg/kg of total arsenic, is used for พืชอื่น. *Do not judge พืชอื่น by an inorganic limit, and do not convert a total result to inorganic* (#65, OQ-59).

**Source:** US-04, US-05, US-25, S3, S15 · [#2](https://github.com/rawinan-soma/as-dashboard/issues/2) · [#5](https://github.com/rawinan-soma/as-dashboard/issues/5) · [#11](https://github.com/rawinan-soma/as-dashboard/issues/11) · [#57](https://github.com/rawinan-soma/as-dashboard/issues/57) · [#64](https://github.com/rawinan-soma/as-dashboard/issues/64) · [#65](https://github.com/rawinan-soma/as-dashboard/issues/65) · `GLOSSARY.md` `exceedsLimit`, `belowDetection`, `needsInorganicTest` · OQ-06, OQ-11, OQ-44, OQ-57, OQ-58, OQ-59

### 4.16 FR-16: Give each sampling site a status

**Actor:** The system, whenever a date range is applied.

**Purpose:** Colour each site by its worst sample on its latest collection date in the range.

**Pre-conditions:**

- A date range is chosen (FR-18).

**Post-conditions:**

- Only the samples of the site's **latest collection date in the range** decide the status.
- If any of them is เกินเกณฑ์, the site is เกินเกณฑ์.
- Otherwise, if any is ต้องตรวจ inorganic, the site is ต้องตรวจ inorganic.
- Otherwise, the site is not exceeding (ไม่เกินเกณฑ์, `withinLimit`, OQ-44).
- A site with no samples in the range is จุดที่ไม่มีผลในช่วง (`no_samples_in_range`) and is hidden unless FR-21 shows it, as a hollow grey marker (OQ-52).

**Exception conditions:**

- None.

**Alternate conditions:**

- **On one date, an aquatic animal sample is total 2 mg/kg or more and another is inorganic below 2** → the site is ต้องตรวจ inorganic (yellow). The viewer opens the side panel to see each sample (#8).
- **On one date, agricultural produce samples belong to different produce groups** → each is judged by its own limit, and the site takes the worst status. A total result of 0.25 mg/kg is ต้องตรวจ inorganic for polished rice, and not exceeding for husked rice and other crops (#65).
- **Some or all samples of that date are ผลตรวจไม่พบ** → they count as `withinLimit`, so the site is green when nothing worse is present. There is no grey for not detected. The side panel shows the words "ตรวจไม่พบ" in place of a number (FR-20). This follows OQ-11 instead of the grey in #8.

**Workflow:**

1. For each site, the system finds the latest collection date in the range.
2. The system judges each sample of that date (FR-15).
3. The system takes the worst judgement.

> ⚠️ **For ระบบประปา, a later result from another part of the system can hide an earlier exceedance.** *Do not "fix" this.* One site is one system and only the latest date counts. A tap over the limit on day 1 is hidden by a storage tower below the limit on day 5. The owner chose this so that colours mean the same on every layer. The earlier result stays in the system's history (FR-20) (#57, OQ-57, R12).

**Source:** US-04, US-05, S3 · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8) · [#57](https://github.com/rawinan-soma/as-dashboard/issues/57) · [#64](https://github.com/rawinan-soma/as-dashboard/issues/64) · [#65](https://github.com/rawinan-soma/as-dashboard/issues/65) · `GLOSSARY.md` `SiteStatus`, `no_samples_in_range` · OQ-11, OQ-44, OQ-52, OQ-57, OQ-58, OQ-59

### 4.17 FR-17: Show seven layers on one map

**Actor:** Viewer or admin.

**Purpose:** Show every result of an area in one place.

**Pre-conditions:**

- The user is signed in.

**Post-conditions:**

- Villages, water sources, waterworks systems, drinking water, aquatic animals, sediment and agricultural produce show as markers on one map, at their real coordinates.
- A village with no screening in the range is not shown (FR-14, OQ-10).
- Each layer can be turned on or off.
- At start, every layer is on and the range is the full date range.

**Exception conditions:**

- None.

**Alternate conditions:**

- **Markers overlap** → they stay where they are. The system does not cluster or spread them and does not choose which is on top (X16).

**Workflow:**

1. The system shows the map with all layers on.
2. The user turns layers on or off.

> ⚠️ **Layers and range are not remembered, in the URL or in the browser.** *Do not "fix" this* (#8, X17).

**Source:** US-01, S1, S4 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8) · [#57](https://github.com/rawinan-soma/as-dashboard/issues/57) · [#64](https://github.com/rawinan-soma/as-dashboard/issues/64) · [#65](https://github.com/rawinan-soma/as-dashboard/issues/65) · OQ-10, OQ-57, OQ-58

### 4.18 FR-18: Choose a date range by month

**Actor:** Viewer or admin.

**Purpose:** See the situation at a time the user cares about.

**Pre-conditions:**

- The user is signed in.

**Post-conditions:**

- The system shows a bar chart of the number of results per month and a slider that picks a range of whole months.
- The bar chart counts only the layers that are on. One village screening counts as one result (OQ-16).
- Every status (FR-14, FR-16) and every list (FR-19) uses the chosen range.

**Exception conditions:**

- None.

**Alternate conditions:**

- None.

**Workflow:**

1. The user picks a start month and an end month.
2. The system applies the range.

**Source:** US-06, S4 · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8) · OQ-16

### 4.19 FR-19: List places per sample type, worst first

**Actor:** Viewer or admin.

**Purpose:** Find the places that need attention first.

**Pre-conditions:**

- At least one layer is on.

**Post-conditions:**

- The side panel lists the places of every layer that is on, under one heading per sample type. Each heading can be collapsed.
- Each list is ordered from the worst result to the best by that type's own threshold.
- Places with the same status are ordered by the date of their latest result, newest first (OQ-25).

**Exception conditions:**

- None.

**Alternate conditions:**

- None.

**Workflow:**

1. The system groups the places by sample type.
2. The system orders each group.

> ⚠️ **The system does not compare severity across sample types.** *Do not "fix" this* with one merged ranking (#8).

**Source:** US-08, S4 · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8) · OQ-25

### 4.20 FR-20: Show a place's history in the side panel

**Actor:** Viewer or admin.

**Purpose:** Show how a place changed over time, with the actual values.

**Pre-conditions:**

- The user selects a place on the map or in a list.

**Post-conditions:**

- The side panel shows a chart and a table of every result of that place, on every date, with the actual values.
- Results inside the chosen range are marked.
- For a village, the panel shows the number of people screened and the number at 100 mcg/L or more for each screening date.
- A ผลตรวจไม่พบ result shows as the words "ตรวจไม่พบ" in place of a number (OQ-11).
- A sediment result at 33 mg/kg or more carries a note that it reaches the unsafe level (OQ-06).
- An agricultural produce result carries its produce group, crop name and arsenic form. The panel gives the limits of all three groups with their source, and the chart draws one labelled limit line for each group the site holds (#65).

**Exception conditions:**

- None.

**Alternate conditions:**

- **The user turns off the selected place's layer** → the side panel clears (OQ-45).
- **The user changes the range and the place has no result in it** → the side panel stays open and shows the full history, with no result marked (OQ-45).

**Workflow:**

1. The user selects a place.
2. The system shows its history in the side panel.

> ⚠️ **No popups on the map.** *Do not "fix" this* (#8, X18).

**Source:** US-03, US-05, US-07, S4 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8) · OQ-06, OQ-11, OQ-45

### 4.21 FR-21: Show sampling sites with no samples in the range

**Actor:** Viewer or admin.

**Purpose:** See where sampling did not happen in the chosen range.

**Pre-conditions:**

- The user is signed in.

**Post-conditions:**

- By default, sites with no samples in the range (จุดที่ไม่มีผลในช่วง) are hidden.
- When the user chooses to show them, they appear on the map as hollow grey markers: a white pin, a grey outline and the grey icon of their sample type (OQ-52, OQ-56).

**Exception conditions:**

- None.

**Alternate conditions:**

- **A site has no samples at all** → it is not shown, even with the option on. The option shows only sites that have results outside the range (OQ-17).

**Workflow:**

1. The user turns the option on or off.
2. The system shows or hides those sites.

**Source:** US-10 · `GLOSSARY.md` `no_samples_in_range` · OQ-17, OQ-52

### 4.22 FR-22: Name each threshold's source in the legend and the detail view

**Actor:** The system.

**Purpose:** Let a user explain a status correctly to others.

**Pre-conditions:**

- None.

**Post-conditions:**

- The legend and the detail view name the announcement each threshold comes from.
- The legend says the sediment threshold protects bottom-living animals, not human health.
- The legend says ผลตรวจไม่พบ counts as not exceeding and shows green (OQ-11).
- The legend shows the hollow grey marker of a site with no samples in the range (OQ-52).

**Exception conditions:**

- None.

**Alternate conditions:**

- None.

**Workflow:**

1. The system reads each announcement's name with its threshold from configuration.

**Source:** US-09, S15 · [#5](https://github.com/rawinan-soma/as-dashboard/issues/5) · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8) · [#57](https://github.com/rawinan-soma/as-dashboard/issues/57) · [#64](https://github.com/rawinan-soma/as-dashboard/issues/64) · [#65](https://github.com/rawinan-soma/as-dashboard/issues/65) · OQ-11, OQ-52

### 4.23 FR-23: Show the base map

**Actor:** The system, in the user's browser.

**Purpose:** Give the markers a geographic background with province and district lines.

**Pre-conditions:**

- None.

**Post-conditions:**

- The map shows tiles from the provider in configuration, by default OpenStreetMap, with the province and district lines the tiles carry.
- "© OpenStreetMap contributors" shows on the map at all times, with a link. A replacement provider's credit shows too.

**Exception conditions:**

- **The tile provider blocks the app or is down** → the operator changes the tile URL in configuration and deploys again (NFR-12). No automatic switch is required.

**Alternate conditions:**

- None.

**Workflow:**

1. The browser loads tiles from the configured URL.

**Source:** S14 · [#14](https://github.com/rawinan-soma/as-dashboard/issues/14)

### 4.24 FR-24: Record admin actions in the audit log

**Actor:** The system.

**Purpose:** Let admins check what happened to the data and to access.

**Pre-conditions:**

- An admin action in the list below succeeds.

**Post-conditions:**

- The audit log has one entry with who acted, what they did, and when, for: an import (which file, which types it replaced); adding a user; removing a user; issuing a password setup link; changing a role.
- Entries can only be added. Nobody can edit or delete them in the app (NFR-10).
- Viewing data is not recorded. Sign-ins go only to the container log (#13, X19).
- A rejected import is not recorded (OQ-23). Editing a user's real name and agency (FR-26) is not recorded.

**Exception conditions:**

- **Writing the entry fails** → the action is undone. The action and its entry are one transaction (OQ-26).

**Alternate conditions:**

- **The server command (FR-09) runs** → it is not recorded. This follows `GLOSSARY.md` `AuditLog` instead of #13 item 8 (OQ-07).

**Workflow:**

1. The system writes the entry in the same transaction as the action.

**Source:** US-19, S9 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · `GLOSSARY.md` `AuditLog` · OQ-07, OQ-23, OQ-26

### 4.25 FR-25: Admins read the audit log in the app

**Actor:** Admin.

**Purpose:** Check who did what and when.

**Pre-conditions:**

- The user is an admin.

**Post-conditions:**

- The admin sees the audit log entries, newest first, 50 to a page, with no filter (OQ-51).

**Exception conditions:**

- **A viewer asks for the audit log** → refused (FR-03).

**Alternate conditions:**

- None.

**Workflow:**

1. The admin opens the audit log.

**Source:** US-19, S9 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · OQ-51

### 4.26 FR-26: Edit a user's real name and agency

**Actor:** Admin.

**Purpose:** Fill in or correct a user's real name and agency, including for an admin the server command created from an email only (FR-09).

**Pre-conditions:**

- The target is an authorized user.

**Post-conditions:**

- The user's real name and agency are the new values.
- The audit log has no entry. The edit is not one of the actions FR-24 records.

**Exception conditions:**

- **The user no longer exists** → the system refuses it.

**Alternate conditions:**

- None.

**Workflow:**

1. On the Users page, the admin chooses a user.
2. The admin enters the real name and the agency.
3. The system stores them.

**Source:** US-16, S8 · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · `GLOSSARY.md` `AuthorizedUser` · OQ-38

## 5. Non-functional Requirements

Each carries a **Measure** (how you would know it holds) and a **Source**. How the design meets each one is in TRD §5; how the data model meets privacy and retention is in Backend Schema §7.

### 5.1 Performance and capacity

The repo owner set these targets as pilot defaults (OQ-12). Expected use is about 30 viewers and 1 to 3 admins, with infrequent imports (OQ-13). The file limits of 10 MB and 50,000 rows are import checks in FR-11. Supported browsers and the minimum screen width are in NFR-13. The tile zoom range is in §3.3.

#### NFR-14: Show the map within 3 seconds

**Requirement.** The map page, with every layer on and the full date range, shows its markers within **3 seconds** of opening it.

**Measure.** An end-to-end test loads made-up data of one import at the file limit (FR-11), opens the map in each supported browser (NFR-13), and times navigation to markers drawn: 3 seconds or less.

**Source:** S1, S4 · OQ-12

#### NFR-15: Finish an import within 60 seconds

**Requirement.** An import of a file at the limit (10 MB, 50,000 rows) finishes within **60 seconds**, whether it succeeds or is refused.

**Measure.** A test uploads a made-up file at the limit, once valid and once with an error in its last row, and gets the result within 60 seconds each time.

**Source:** S5 · OQ-12

### 5.2 Security

#### NFR-01: Store no secret in readable form

**Requirement.** Passwords are stored only as **argon2** hashes. Session tokens and password setup link tokens are random values, stored only as hashes.

**Measure.** A query over the stored users, sessions and links returns no plaintext password or token. An integration test signs in with a token taken from storage and fails.

**Source:** S7 · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10)

#### NFR-02: Enforce the password policy

**Requirement.** A password has **at least 12 characters** and is not on a built-in list of common passwords. No mix of character types is required, no periodic change is forced, and no outside service is called.

**Measure.** Tests: 11 characters is refused; 12 characters is accepted; a password from the built-in list is refused; with outbound network blocked, the check still works.

> ⚠️ **12 is below the 15 that NIST SP 800-63B recommends for systems without 2FA, on purpose** (#10). The repo owner accepted this (R2). *Do not "fix" this* without reopening #10.

**Source:** S7 · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10)

#### NFR-03: Reach the app only through the tunnel

**Requirement.** The app publishes **no port** on the host or the LAN. Only `cloudflared` reaches it, because anyone who reaches the app directly could set `CF-Connecting-IP` and dodge the rate limits.

**Measure.** The Compose file has no published port for the app. From another machine on the LAN, a connection to the host on any app port fails.

**Source:** S7, S11 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15)

#### NFR-04: Keep real data and secrets out of the repository and the image

**Requirement.** Issues, branches, fixtures, tests and the public image hold **no** real results, patient data, real coordinates, user emails or secrets. The secrets (the database password, any tile API key, the tunnel token) live only in `.env` on the LXC, readable by its owner only (mode 600), and reach the app as environment variables (OQ-30).

**Measure.** A review of the image layers and the repository finds none of these. `.env` is listed in `.gitignore` and has mode 600 on the LXC.

**Source:** S11 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · OQ-30

### 5.3 Privacy and data protection

#### NFR-05: Store no data about individuals

**Requirement.** Village screening is stored only as two counts per village per screening date. No field holds a name, an ID number or a per-person result.

**Measure.** The import template and the schema hold no per-person column. The Backend Schema review confirms it.

**Source:** S2, X1 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#6](https://github.com/rawinan-soma/as-dashboard/issues/6)

#### NFR-06: Use made-up data until the pilot

**Requirement.** Development uses **made-up data only**. Real data goes in only in the pilot, and only after the first restore test passes (NFR-08).

**Measure.** The restore test date is recorded before the first real import date in the audit log.

**Source:** S11, S12 · [#9](https://github.com/rawinan-soma/as-dashboard/issues/9) · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13)

#### NFR-07: Delete all real data at the end of the pilot or a move

**Requirement.** The operator follows the checklist: (1) on a move, restore at the new place and check it first; (2) destroy the LXC with its volumes; (3) delete every snapshot of that LXC from storage; (4) delete the tunnel and DNS records in Cloudflare; (5) record the deletion date.

**Measure.** Every step is ticked and the date is recorded. After step 3, the storage lists no snapshot of that LXC.

> ⚠️ **Disks are not wiped.** Deleted files on SSD or ZFS may be recoverable. The repo owner accepted this (#13, X22, R7).

**Source:** US-23, S13 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13)

### 5.4 Availability and reliability

#### NFR-08: Back up nightly and prove the restore

**Requirement.** Every night, a database dump goes to a volume at **02:00** before the container snapshot runs at **03:00**, Thai time (OQ-33). The snapshot goes to on-site storage, and **7** are kept, not encrypted. Only root on the Proxmox host can reach the storage. The operator checks the backup log and the snapshots every week (OQ-33). Before real data goes in, and again after each major change (for example a PostgreSQL upgrade), a backup is restored to a temporary container with a new ID; sign-in works and the map shows data; then the temporary container is removed.

**Measure.** The storage holds 7 nightly snapshots. Each restore test has a recorded date and result. The original import files are in the restored database (FR-12).

**Source:** US-22, S12 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · OQ-33

#### NFR-09: Deploy only by hand

**Requirement.** A new version runs only when the operator pulls it and starts it. GitHub holds no key to the server and nothing updates on its own. CI publishes each image with a `sha-<short>` tag; the operator chooses a version by setting that tag in the Compose file (OQ-32). Database migrations run before the app starts. If a migration fails, the app does not start. The operator takes a database dump by hand before an upgrade that has a migration.

**Measure.** The server has no deploy key, webhook or auto-update job. A test with a failing migration shows the app does not start.

**Source:** US-21 · X20 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · [#16](https://github.com/rawinan-soma/as-dashboard/issues/16) · OQ-32

### 5.5 Auditability

#### NFR-10: Keep the audit log append-only

**Requirement.** The app can add audit entries and can never edit or delete them.

**Measure.** The app has no code path that updates or deletes an audit entry. A test that tries it through the app's database access fails.

> The database forbids edits too. The app's database role has only `SELECT` and `INSERT` on the audit log, and migrations run under a separate role that owns the schema (OQ-43). The Backend Schema owns the detail. An action and its entry are one transaction (OQ-26, FR-24).

**Source:** S9 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · `GLOSSARY.md` `AuditLog` · OQ-26, OQ-43

### 5.6 Internationalisation and localisation

#### NFR-11: Accept import dates and coordinates in one format

**Requirement.** Import dates are `YYYY-MM-DD` in the Gregorian calendar (ค.ศ.). Coordinates are decimal latitude and longitude in WGS84. Units are fixed per sheet: urine counts at mcg/L, water sources mg/L, waterworks systems mg/L, drinking water mg/L, aquatic animals mg/kg wet weight, sediment mg/kg dry weight, agricultural produce mg/kg.

**Measure.** Tests: a Buddhist-era date (for example `2569-03-15`) is refused; a degree-minute coordinate is refused.

> How dates show in the UI is NFR-16. Import dates stay ค.ศ.

**Source:** US-26, S5 · [#4](https://github.com/rawinan-soma/as-dashboard/issues/4) · [#6](https://github.com/rawinan-soma/as-dashboard/issues/6) · [#12](https://github.com/rawinan-soma/as-dashboard/issues/12) · [#57](https://github.com/rawinan-soma/as-dashboard/issues/57) · [#64](https://github.com/rawinan-soma/as-dashboard/issues/64) · [#65](https://github.com/rawinan-soma/as-dashboard/issues/65)

#### NFR-16: Show the UI in Thai with Buddhist-era dates and Bangkok time

**Requirement.** The UI is in Thai only. Dates show in the Buddhist era (พ.ศ.). Timestamps are stored in UTC and shown in Asia/Bangkok time.

**Measure.** Tests: a stored timestamp of `2026-12-08T17:30Z` shows as 9 December 2569 B.E. at 00:30; the stored value is UTC.

**Source:** S4 · OQ-18

### 5.7 Maintainability and evolvability

#### NFR-12: Change thresholds and the tile provider by configuration

**Requirement.** The thresholds, the name of each threshold's announcement, and the tile URL live in configuration: a file in the repository, built into the image (OQ-30). Changing them needs a configuration change and a new deployment, and **no code change**. Configuration is checked when the app starts.

**Measure.** A test changes the water threshold in configuration and sees the status of a fixed sample change. A test with an invalid threshold value shows the app refuses to start.

**Source:** US-24, US-25, S14, S15 · [#5](https://github.com/rawinan-soma/as-dashboard/issues/5) · [#11](https://github.com/rawinan-soma/as-dashboard/issues/11) · [#14](https://github.com/rawinan-soma/as-dashboard/issues/14) · [#16](https://github.com/rawinan-soma/as-dashboard/issues/16) · OQ-30

### 5.8 Usability

#### NFR-13: Target computer screens

**Requirement.** The UI is built for computer screens at least **1280 px** wide, in the latest Chrome and Firefox (OQ-12). Mobile phones are not supported now.

**Measure.** End-to-end tests run in Chromium and Firefox at a viewport 1280 px wide.

**Source:** S4 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8) · OQ-12

## 6. Others

### 6.1 Glossary

[`GLOSSARY.md`](../../GLOSSARY.md) is **canonical** and is not restated here. This is a one-line index, with the words the glossary explicitly rules out.

| Term | One line | *Avoid* |
|---|---|---|
| **ผลตรวจหมู่บ้าน** (`VillageScreening`) | Two counts for one village on one screening date: people screened, and people at 100 mcg/L or more. | ข้อมูลผู้ป่วย, เคส, รอบตรวจ |
| **สถานะหมู่บ้าน** (`VillageStatus`) | พบ, ตรวจแล้วไม่พบ or ยังไม่ได้ตรวจ, from the latest screening in the range. | ระดับความเสี่ยง |
| **หมู่บ้านที่พบ** (`detected`) | Latest screening in range has at least one person at 100 mcg/L or more. | หมู่บ้านเสี่ยง, หมู่บ้านปนเปื้อน |
| **หมู่บ้านที่ตรวจแล้วไม่พบ** (`not_detected`) | Latest screening in range has nobody at 100 mcg/L or more. | หมู่บ้านปลอดภัย |
| **หมู่บ้านที่ยังไม่ได้ตรวจ** (`not_screened`) | No screening in the range. | หมู่บ้านไม่พบ |
| **ตัวอย่างสิ่งแวดล้อม** (`EnvironmentalSample`) | One water source, waterworks system, drinking water, aquatic animal, sediment or agricultural produce sample from one site on one day. | |
| **จุดเก็บตัวอย่าง** (`SamplingSite`) | A fixed place for one sample type, with code, name and coordinates. For ระบบประปา, one site is one system. | สถานี |
| **สถานะจุดเก็บตัวอย่าง** (`SiteStatus`) | เกินเกณฑ์, ต้องตรวจ inorganic or ไม่เกินเกณฑ์, from the worst sample of the latest date in range. | |
| **ไม่เกินเกณฑ์** (`withinLimit`) | A sample or a site below its type's threshold, including ผลตรวจไม่พบ (OQ-11, OQ-44). | |
| **จุดที่ไม่มีผลในช่วง** (`no_samples_in_range`) | A site with no samples in the range; hidden by default. | จุดไม่เกิน, จุดว่าง |
| **ชนิดตัวอย่าง** (`SampleMedium`) | `water`, `water_supply`, `drinking_water`, `aquatic_animal`, `sediment` or `agricultural_produce`. | |
| **ระบบประปา** (`water_supply`) | Treated water of one waterworks system, from the plant, the storage tower or a tap. Raw water is แหล่งน้ำ. | น้ำประปา, ระบบน้ำประปา, น้ำก๊อก |
| **น้ำดื่ม** (`drinking_water`) | Water provided for drinking, such as bottled water, vending machine water or water from a filter. One site is the point where the water was collected. | น้ำบริโภค, น้ำสะอาด |
| **ตะกอนดิน** (`sediment`) | Bottom sediment of surface water only. | ดิน |
| **ผลิตผลทางการเกษตร** (`agricultural_produce`) | Rice and other crops that people eat; no livestock and no aquatic animals. One site is the point where the sample was collected, not where the crop was grown. | พืชผล, สินค้าเกษตร |
| **กลุ่มผลิตผล** (`ProduceGroup`) | `polished_rice` (ข้าวขัดสี), `husked_rice` (ข้าวกล้อง) or `other_crop` (พืชอื่น). It picks the limit of the sample. | |
| **เกินเกณฑ์** (`exceedsLimit`) | A result at or above its type's one threshold, or its produce group's for ผลิตผลทางการเกษตร. | อันตราย, ปนเปื้อน |
| **ผลตรวจไม่พบ** (`belowDetection`) | A lab result of "not detected" with no number; counts as not exceeding. | ต่ำกว่า LOD, เป็นศูนย์ |
| **ต้องตรวจ inorganic** (`needsInorganicTest`) | A total arsenic result in an aquatic animal, polished rice or husked rice at or above the limit, which is for inorganic arsenic. | สงสัยเกิน, เกินเบื้องต้น |
| **ผู้ได้รับอนุญาต** (`AuthorizedUser`) | A person an admin added by email with real name and agency. | สมาชิก, ผู้สมัคร |
| **ลิงก์ตั้งรหัสผ่าน** (`PasswordSetupLink`) | A one-time, time-limited link an admin issues and sends outside the system. | invite, reset email |
| **ผู้ดู** (`viewer`) | An authorized user who sees every layer and changes nothing. | |
| **ผู้ดูแล** (`admin`) | An authorized user who also imports data and manages users. Used only for this app role (OQ-09). | |
| **ผู้ดูแลเซิร์ฟเวอร์** (Operator) | The person who runs the server. Not an app role; may be the same person as an admin (OQ-09). | ผู้ดูแล, ผู้ดูแล map |
| **การนำเข้า** (`Import`) | An upload that replaces every sample type in the file. | sync, อัปเดตบางแถว |
| **บันทึกการกระทำของผู้ดูแล** (`AuditLog`) | Append-only record of admin actions. | ประวัติการใช้งาน, access log |

**Terms used here that the glossary does not define:** work owner (เจ้าของงาน), data owner (เจ้าของข้อมูล). These come from the PRD and the issues.

**Abbreviations.** CE: Common Era (ค.ศ.). DOPA: Department of Provincial Administration (กรมการปกครอง). GHCR: GitHub Container Registry. LOD: limit of detection. LXC: Linux container. OSM: OpenStreetMap. WGS84: World Geodetic System 1984.

### 6.2 Traceability matrix

The ADRs / TD columns cite the TRD §4 decisions that affect each requirement. No ADR exists. TD-01 (application shape) and TD-02 (language and runtime) affect every FR and are not repeated on each row. Screens and flows come from App Flow §3 and §4, and tables from Backend Schema §3.

#### 6.2.1 Functional requirements

| ID | Requirement | PRD (US / S) | `GLOSSARY.md` | Issues | ADRs / TD | Screens / Flows | Tables |
|---|---|---|---|---|---|---|---|
| FR-01 | Sign in with email and password | US-11, S7 | `AuthorizedUser` | #9, #10, #15 | TD-06 | SC-01; FL-01 | `authorized_users`, `sessions` |
| FR-02 | Set a password through a password setup link | US-11, US-12, S7 | `PasswordSetupLink` | #9, #10, #15 | TD-06 | SC-02; FL-02 | `authorized_users`, `sessions`, `password_setup_links` |
| FR-03 | Check the user and the session on every request | US-17, S7, S8 | `AuthorizedUser` | #7, #10, #15 | TD-07 | SC-08; FL-01 | `authorized_users`, `sessions` |
| FR-04 | Throttle failed sign-ins | S7 | | #10, #15 | TD-01, TD-08 | SC-01; FL-01 | None: counts in memory (TD-08) |
| FR-05 | Add an authorized user | US-16, S7, S8 | `AuthorizedUser` | #7, #9 | TD-06, TD-10 | SC-05; FL-05 | `authorized_users`, `password_setup_links` |
| FR-06 | Issue a new password setup link | US-12, S7 | `PasswordSetupLink` | #9, #10, #15 | TD-06 | SC-05; FL-05, FL-06 | `authorized_users`, `password_setup_links` |
| FR-07 | Remove an authorized user | US-17, US-18, S8 | `admin` | #7, #10, #15 | TD-07 | SC-05; FL-07 | `authorized_users`, `sessions`, `password_setup_links` |
| FR-08 | Change a user's role | US-18, S8 | `viewer`, `admin` | #7, #10 | none | SC-05; FL-08 | `authorized_users` |
| FR-09 | Create the first admin or a new admin link by server command | US-20, S10 | | #10, #15 | TD-09 | Server command; FL-12 | `authorized_users`, `password_setup_links` |
| FR-10 | Import an Excel file that replaces whole sample types | US-13, US-26, S5 | `Import` | #6, #12, #16, #57, #64, #65 | TD-03, TD-04, TD-11, TD-12 | SC-06; FL-09 | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples`, `imports` |
| FR-11 | Check every row before importing | US-14, US-26, S5 | `Import` | #4, #6, #12, #57, #64, #65 | TD-10, TD-11 | SC-06; FL-09 | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples` |
| FR-12 | Keep every original import file | US-15, S6 | `Import` | #13, #16 | TD-03, TD-04, TD-12, TD-19 | SC-06; FL-09, FL-10 | `imports` |
| FR-13 | Import an earlier original file again | US-15, S6 | `Import` | #13 | TD-12 | SC-06; FL-10 | `imports` |
| FR-14 | Give each village a status | US-02, S2, S3 | `VillageStatus` | #1, #6, #11 | none | SC-03; FL-03 | `villages`, `village_screenings` |
| FR-15 | Judge each environmental sample against its threshold | US-04, US-05, US-25, S3, S15 | `exceedsLimit`, `belowDetection`, `needsInorganicTest`, `ProduceGroup` | #2, #5, #11, #57, #64, #65 | TD-20 | SC-03; FL-03 | `environmental_samples` |
| FR-16 | Give each sampling site a status | US-04, US-05, S3 | `SiteStatus` | #8, #57, #64, #65 | none | SC-03; FL-03 | `sampling_sites`, `environmental_samples` |
| FR-17 | Show seven layers on one map | US-01, S1, S4 | `water_supply`, `drinking_water`, `agricultural_produce` | #1, #8, #57, #64, #65 | TD-13 | SC-03; FL-03 | `villages`, `sampling_sites` |
| FR-18 | Choose a date range by month | US-06, S4 | | #8 | TD-15 | SC-03; FL-03 | `village_screenings`, `environmental_samples` |
| FR-19 | List places per sample type, worst first | US-08, S4 | | #8 | none | SC-03; FL-03 | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples` |
| FR-20 | Show a place's history in the side panel | US-03, US-07, S4 | `VillageScreening` | #1, #8 | TD-15 | SC-04; FL-04 | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples` |
| FR-21 | Show sampling sites with no samples in the range | US-10 | `no_samples_in_range` | none | none | SC-03; FL-03 | `sampling_sites` |
| FR-22 | Name each threshold's source in the legend and the detail view | US-09, S15 | `sediment` | #5, #8, #57, #64, #65 | TD-20 | SC-03, SC-04; FL-03, FL-04 | None: configuration (TD-20) |
| FR-23 | Show the base map | S14 | | #14 | TD-13, TD-20 | SC-03; FL-03 | None: configuration (TD-20) |
| FR-24 | Record admin actions in the audit log | US-19, S9 | `AuditLog` | #13 | TD-04 | SC-05, SC-06, SC-07; FL-05 to FL-11 | `imports`, `audit_log` |
| FR-25 | Admins read the audit log in the app | US-19, S9 | `AuditLog` | #13 | none | SC-07, SC-08; FL-11 | `audit_log` |
| FR-26 | Edit a user's real name and agency | US-16, S8 | `AuthorizedUser` | #10 (OQ-38) | TD-10 | SC-05, FL-13 | `authorized_users` |

#### 6.2.2 Non-functional requirements

| ID | Requirement | PRD (US / S) | `GLOSSARY.md` | Issues | ADRs / TD | Met by (TRD §5) |
|---|---|---|---|---|---|---|
| NFR-01 | Store no secret in readable form | S7 | | #10 | TD-06, TD-07, TD-16 | TD-06, TD-07 |
| NFR-02 | Enforce the password policy | S7 | | #10 | TD-06, TD-16 | TD-06 |
| NFR-03 | Reach the app only through the tunnel | S7, S11 | | #13, #15 | TD-17 | TD-17 |
| NFR-04 | Keep real data and secrets out of the repository and the image | S11 | | #1, #13 | TD-18 | TD-18 |
| NFR-05 | Store no data about individuals | S2, X1 | `VillageScreening` | #1, #6 | none | Backend Schema §7 |
| NFR-06 | Use made-up data until the pilot | S11, S12 | | #9, #13 | none | TRD §9 |
| NFR-07 | Delete all real data at the end of the pilot or a move | US-23, S13 | | #13 | TD-12 | TD-12 |
| NFR-08 | Back up nightly and prove the restore | US-22, S12 | | #13 | TD-03, TD-12, TD-19 | TD-19 |
| NFR-09 | Deploy only by hand | US-21 | | #13, #16 | TD-04, TD-05, TD-16, TD-18 | TD-05, TD-18 |
| NFR-10 | Keep the audit log append-only | S9 | `AuditLog` | #13 | TD-04, TD-16 | TD-04; triggers in Backend Schema §4 |
| NFR-11 | Accept import dates and coordinates in one format | US-26, S5 | | #4, #6, #12, #57, #64, #65 | TD-10 | TD-10, TD-11 |
| NFR-12 | Change thresholds and the tile provider by configuration | US-24, US-25, S14, S15 | `exceedsLimit` | #5, #11, #14, #16 | TD-10, TD-13, TD-16, TD-20 | TD-20 |
| NFR-13 | Target computer screens | S4 | | #1, #8 (OQ-12) | TD-14 | TD-14 |
| NFR-14 | Show the map within 3 seconds | S1, S4 | | none (OQ-12) | TD-21 | TRD §5 |
| NFR-15 | Finish an import within 60 seconds | S5 | `Import` | none (OQ-12) | TD-11, TD-12 | TRD §5 |
| NFR-16 | Show the UI in Thai with Buddhist-era dates and Bangkok time | S4 | | none (OQ-18) | TD-07, TD-14 | TRD §5 |

#### 6.2.3 Coverage the other way: every PRD item and closed issue lands somewhere

| Item | Subject | Lands in |
|---|---|---|
| US-01 | Seven layers on one map, toggled | FR-17 |
| US-02 | Village status | FR-14 |
| US-03 | Village counts | FR-20 |
| US-04 | Site status, needs inorganic test | FR-15, FR-16 |
| US-05 | Not detected looks different | FR-15, FR-16, FR-20, §3.1: the side panel shows the words "ตรวจไม่พบ"; the marker is green (OQ-11) |
| US-06 | Monthly date range, latest result | FR-18, FR-14, FR-16 |
| US-07 | Place history | FR-20 |
| US-08 | Lists worst first | FR-19 |
| US-09 | Threshold source and sediment caveat | FR-22 |
| US-10 | Show sites with no results in range | FR-21 |
| US-11 | Sign in, set own password via link | FR-01, FR-02 |
| US-12 | New link when forgotten | FR-02, FR-06 |
| US-13 | Import replaces types in the file | FR-10 |
| US-14 | All errors, nothing imported on error | FR-11 |
| US-15 | Import an earlier file again | FR-12, FR-13 |
| US-16 | Add a person, get a link | FR-05, FR-26 |
| US-17 | Remove at once | FR-03, FR-07 |
| US-18 | Change role, keep last admin | FR-07, FR-08 |
| US-19 | Audit log | FR-24, FR-25 |
| US-20 | Server command for admin | FR-09 |
| US-21 | Manual deploy | NFR-09 |
| US-22 | Nightly backup and tested restore | NFR-08 |
| US-23 | Data deletion checklist | NFR-07 |
| US-24 | Change threshold or tile provider by configuration | NFR-12 |
| US-25 | One fixed threshold per type or produce group | FR-15, NFR-12 |
| US-26 | One template with fixed units | FR-10, FR-11, NFR-11 |
| S1 | One map, seven layers | FR-17, NFR-14 |
| S2 | Village counts only | FR-14, NFR-05 |
| S3 | Statuses from fixed thresholds | FR-14, FR-15, FR-16 (OQ-06, OQ-10) |
| S4 | Side panel, date filter, history | FR-17, FR-18, FR-19, FR-20, NFR-13, NFR-14, NFR-16 |
| S5 | Excel import replacing per type | FR-10, FR-11, NFR-11, NFR-15 |
| S6 | Keep original import files | FR-12, FR-13 |
| S7 | Email and password, admin-issued links | FR-01, FR-02, FR-03, FR-04, FR-05, FR-06, NFR-01, NFR-02, NFR-03 |
| S8 | Two roles, last admin | FR-03, FR-05, FR-07, FR-08, FR-26 |
| S9 | Append-only audit log | FR-24, FR-25, NFR-10 (OQ-07) |
| S10 | Server command for admin | FR-09 |
| S11 | Pilot hosting via Cloudflare Tunnel | NFR-03, NFR-04, NFR-06, §2.4 |
| S12 | Nightly backup, restore test | NFR-06, NFR-08 |
| S13 | Data deletion checklist | NFR-07 |
| S14 | OSM base map, configurable | FR-23, NFR-12 |
| S15 | Thresholds in configuration, source named | FR-15, FR-22, NFR-12 |
| #1 | The map: destination, notes, decision index, "Not yet specified" | FR-14, FR-17, FR-20, NFR-04, NFR-05, NFR-13 (OQ-08) |
| #2 | Thai thresholds research | FR-15, C2 |
| #3 | Google login research | Superseded by #9 and #10 (X2, X3, X5). No requirement. |
| #4 | Data file structure | FR-11, NFR-11 |
| #5 | Thresholds chosen | FR-15, FR-22, NFR-12 (OQ-06) |
| #6 | Data structure and import template | FR-10, FR-11, FR-14, NFR-05, NFR-11 (OQ-10) |
| #7 | Permissions and removal | FR-03, FR-05, FR-07, FR-08 |
| #8 | Map with four layers | FR-16 to FR-20, FR-22, §3.1, NFR-13 |
| #9 | Hosting and data policy | FR-01, FR-02, FR-05, NFR-06, CI4 |
| #10 | Login and session | FR-01 to FR-09, NFR-01, NFR-02 |
| #11 | Thresholds kept without asking agencies | FR-14, FR-15, NFR-12 |
| #12 | Template confirmed | FR-10, FR-11, NFR-11 |
| #13 | Deploy and backup | FR-12, FR-24, FR-25, NFR-03, NFR-04, NFR-06 to NFR-10 (OQ-07) |
| #14 | Base map and boundaries | FR-23, NFR-12, CI2, CI3 |
| #15 | Login prototype | FR-02 to FR-04, FR-06, FR-07, NFR-03 |
| #16 | Remaining stack | FR-10, FR-12, NFR-09, NFR-12 (stack detail owned by the TRD) |
| #57 | ระบบประปา as its own sample type | FR-10, FR-11, FR-15, FR-16, FR-17, FR-22, NFR-11, §1.3, §3.1, §3.3 (OQ-57, R12) |
| #64 | น้ำดื่ม as its own sample type | FR-10, FR-11, FR-15, FR-16, FR-17, FR-22, NFR-11, §1.3, §3.1, §3.3 (OQ-58) |
| #65 | ผลิตผลทางการเกษตร as its own sample type | FR-10, FR-11, FR-15, FR-16, FR-17, FR-20, FR-22, NFR-11, §1.3, §3.1, §3.3 (OQ-59) |

*(No number from #1 to #16 is skipped. #57, #64 and #65 are listed because each adds a sample type.)*

### 6.3 Accepted risks

Every item here was **put explicitly, weighed, and adopted. None is an oversight.** Each was accepted by the repo owner, in the resolution of a closed issue or in an answer to an open question (§6.4). This section is for anyone who wants to "harden" the system: each change reopens the named issue or OQ.

| # | Risk | Exposure | Response / where it is carried |
|---|---|---|---|
| **R1** | **Cloudflare ends TLS and can read all traffic, including village counts.** | Medium, accepted. Repo owner, #9. | Carried in §2.1 and C3. ⚠️ **No response on record.** |
| **R2** | **Passwords of 12 characters, below the NIST recommendation of 15 for systems without 2FA.** | Medium, accepted. Repo owner, #10. | NFR-02, FR-04 limit guessing. |
| **R3** | **Rate limit counters live in memory and reset on restart.** | Low, accepted. Repo owner, #10. | FR-04. |
| **R4** | **A person with many IPs can guess one account's password more than 5 times per 15 minutes.** | Medium, accepted. Repo owner, #15. | The per-IP limit of 20 per 15 minutes still applies (FR-04). |
| **R5** | **Login written in-house: tests and rate limits must be written and maintained by the project.** | Medium, accepted. Repo owner, #10. | Integration tests with a real database (#16, owned by the TRD). |
| **R6** | **Backups are on-site only and not encrypted.** Losing the home or the backup disk loses the data, and the data is only as safe as access to that disk. | High, accepted. Repo owner, #13. | NFR-08. ⚠️ **No off-site response on record** (X21). |
| **R7** | **Disks are not wiped at the end of the pilot.** Deleted files on SSD or ZFS may be recoverable. | Medium, accepted. Repo owner, #13. | NFR-07 deletes the LXC, the snapshots, and the tunnel. |
| **R8** | **OSM tiles have no SLA, and OSM's colours make coloured markers stand out less than a pale base map.** | Low, accepted. Repo owner, #14. | NFR-12: switch the tile URL. |
| **R9** | **Red-green colour-blind users will find the status colours hard to tell apart.** | Medium, accepted. Repo owner, #8. | The icon still shows the sample type (§3.1). ⚠️ **No response for the status itself on record.** |
| **R10** | **When Cloudflare or the tunnel is down, nobody can reach the app, and nothing alerts anyone.** There is no monitoring or alerting of any kind. | Accepted, not rated. Repo owner, OQ-31, OQ-35. | Every Compose service has `restart: unless-stopped` and a healthcheck (OQ-31). The operator checks the disk space every week (OQ-35). ⚠️ **No outage response on record.** |
| **R11** | **The database volume is not encrypted at rest.** Anyone with root on the Proxmox host can read the data. | Accepted, not rated. Repo owner, OQ-33. | Only root on the Proxmox host can reach the backup storage (OQ-33). |
| **R12** | **A waterworks system can show ไม่เกินเกณฑ์ while one part of it was over the limit on an earlier date.** A later result from another part of the system hides it, because one pin covers the whole system. | Accepted, not rated. Repo owner, #57 (OQ-57). | The earlier result stays in the system's history (FR-20). Data owners reduce the effect by sampling every part of a system on the same day. |

**Smaller accepted costs, recorded so they are not rediscovered:** markers overlap with no clustering (#8, X16) · the latest date's worst sample hides other samples of that date until the side panel opens (#8) · a user's old password works until a new link is used (#10) · every result is judged by today's thresholds, including older results (#5) · a removed user's email stays in the import and audit records until the data is deleted at the end of the pilot (OQ-39, NFR-07) · a site whose samples are all ผลตรวจไม่พบ looks the same as one with numbers below the threshold until the side panel opens (OQ-11).

**Retired risks.** None.

### 6.4 Open questions

As of 2026-12-24. OQ-01 to OQ-10 were raised by the PRD and keep their numbers. OQ-11 to OQ-26 were raised by this SRS, OQ-27 to OQ-36 by the TRD, OQ-37 to OQ-44 by the Backend Schema, OQ-45 to OQ-52 by the App Flow, OQ-53 and OQ-54 by the Import page design brief, and OQ-55 by the Users page design brief. OQ-57 was raised and answered in issue #57, OQ-58 in issue #64 and OQ-59 in issue #65, on 2026-12-24. **The repo owner answered OQ-01 to OQ-56 on 2026-12-09.** Two stay open in a narrower form: OQ-04 (milestone dates) and OQ-13 (how many operators). Neither blocks building. The three conflicts between the issues and `GLOSSARY.md` (OQ-06, OQ-07, OQ-10) are decided, and the documents now follow the answer. **This is the single open-question register for the PRD, SRS, TRD, Backend Schema and App Flow.** Other documents cite OQ-nn at the point it affects them.

#### 6.4.1 Still open

| ID | Question | Raised in | Owner | Consequence of the answer | Source |
|---|---|---|---|---|---|
| **OQ-04** | What are the milestone dates for development and the pilot? The pass criteria are decided (2026-12-09): development passes when every FR passes on made-up data; the pilot passes when all three yes-or-no criteria of OQ-01 are met. | PRD §7 | Repo owner | Sets dates for NFR-06 and NFR-08. | PRD §7 |
| **OQ-13** | How many operators are there? The rest is decided (2026-12-09): about 30 viewers, 1 to 3 admins, and infrequent imports. | SRS §2.3 | Repo owner | Fills the Operator count in §2.3. | none |

#### 6.4.2 Resolved

| ID | Question (short) | Decision | Date | Takes effect in |
|---|---|---|---|---|
| **OQ-01** | Success metrics for the three goals | Each goal has a yes-or-no pass criterion, checked at the end of the pilot. | 2026-12-09 | PRD §3; SRS §1.1 |
| **OQ-02** | Evidence for the problems in PRD §2 | The "impact if not solved" and "why now" lines are removed from PRD §2. | 2026-12-09 | PRD §2; SRS §2.1 |
| **OQ-03** | MoSCoW priority of US-01 to US-26 | Every user story is Must. | 2026-12-09 | PRD §5 |
| **OQ-05** | Owner and approver of the PRD | @rawinan-soma owns the PRD and approves the whole document set. | 2026-12-09 | PRD header; every document header |
| **OQ-06** | Conflict: a second sediment level at 33 mg/kg | Sediment has one exceeding status, at 10 mg/kg. 33 mg/kg is a note in the side panel with no colour of its own. The documents follow `GLOSSARY.md` instead of #5 and #8. | 2026-12-09 | SRS §3.1, FR-15, FR-20; TRD TD-14 |
| **OQ-07** | Conflict: does the audit log record the server command? | No. Item 8 of #13 is dropped. The documents follow `GLOSSARY.md`. | 2026-12-09 | SRS FR-09, FR-24; Backend Schema `audit_log` |
| **OQ-08** | When the later phases come | All four (hosting after the pilot, mobile support, export or print, more requirements) are decided in the review after the pilot. No FR now. | 2026-12-09 | PRD §6.3; SRS §2.4 |
| **OQ-09** | Can one person hold several roles; what ผู้ดูแล means | The roles are separate, and one person may hold several. `GLOSSARY.md` adds Operator. ผู้ดูแล means only `admin` in the app. | 2026-12-09 | SRS §2.3, §6.1; `GLOSSARY.md` |
| **OQ-10** | Conflict: villages with no screening in the range | A `not_screened` village is not shown on the map, as #6 says. The status shows only in the side panel. | 2026-12-09 | SRS §3.1, FR-14, FR-17; App Flow FL-03 |
| **OQ-11** | Colour of a site whose samples are ผลตรวจไม่พบ | Not detected counts as within limit, so the marker is green. There is no grey for not detected. The side panel shows "ตรวจไม่พบ" in place of a number. This changes the grey rule of #8. | 2026-12-09 | SRS §3.1, FR-15, FR-16, FR-20, FR-22 |
| **OQ-12** | Performance and capacity targets | Pilot defaults: a file of at most 10 MB and 50,000 rows; the map loads in at most 3 seconds; an import takes at most 60 seconds; the latest Chrome and Firefox; screens at least 1280 px wide; tiles as in #14, zoom 5 to 18. | 2026-12-09 | SRS §2.4, §3.3, §5.1, FR-11, NFR-13, NFR-14, NFR-15 |
| **OQ-14** | Is there a sign-out? | No. A session ends by timeout. Added to the functions the product deliberately does not have. | 2026-12-09 | SRS §2.2, FR-03 |
| **OQ-15** | When a role change takes effect | On the user's next request. FR-03 reads the role on every request. | 2026-12-09 | SRS FR-03, FR-08; TRD TD-07 |
| **OQ-16** | What the monthly bar chart counts | Only the layers that are on. One village screening counts as one. | 2026-12-09 | SRS FR-18 |
| **OQ-17** | Does FR-21 show sites with no samples at all? | No. FR-21 shows only sites that have results outside the range. | 2026-12-09 | SRS FR-11, FR-21 |
| **OQ-18** | UI language, calendar and timezone | Thai only. Dates in พ.ศ. Timestamps stored in UTC and shown in Asia/Bangkok. | 2026-12-09 | SRS §1.2, §2.4, §3.1, NFR-16 |
| **OQ-19** | May an admin remove or demote their own account? | No. Another admin must do it. | 2026-12-09 | SRS FR-07, FR-08 |
| **OQ-20** | Checks beyond the template | Coordinates inside Thailand's bounding box. Negative values, future dates and duplicate codes in a file are errors. An email needs an `@` and is unique ignoring letter case. File size and rows as in OQ-12. | 2026-12-09 | SRS FR-05, FR-11 |
| **OQ-21** | What the per-IP limit counts | Failed attempts only. | 2026-12-09 | SRS FR-04 |
| **OQ-22** | Does a failed sign-in say which part was wrong? | No. One message: "อีเมลหรือรหัสผ่านไม่ถูกต้อง". | 2026-12-09 | SRS FR-01, §3.1 |
| **OQ-23** | Is a rejected import file kept? | No. Only a successful import keeps its file. A rejected import keeps no file and writes no audit entry. | 2026-12-09 | SRS FR-10, FR-12, FR-24 |
| **OQ-24** | How an earlier file is imported again | The import history has a download button for each original file. The admin uploads it again through the normal import. | 2026-12-09 | SRS FR-13; TRD §6 |
| **OQ-25** | Order of places with the same status | Latest date first. | 2026-12-09 | SRS FR-19 |
| **OQ-26** | Is the action undone if its audit entry fails? | Yes. The action and its entry are one transaction. | 2026-12-09 | SRS FR-10, FR-24, NFR-10 |
| **OQ-27** | Tech lead, reviewer and component owners | @rawinan-soma is the tech lead and reviewer and owns every component. TDs from closed issues (#10, #13, #16) are Decided. TDs the documents propose stay Proposed. | 2026-12-09 | TRD header, §2, §4 |
| **OQ-28** | Where statuses are computed | The map loads every result of every place once. The Status judge is one shared pure module and runs in the browser. Moving the slider calls no server. | 2026-12-09 | TRD §1, §2, §6 |
| **OQ-29** | Exact versions of libraries and images | The lockfile and the full image tags in the Compose file are the source of truth. TRD §3 points to them and does not repeat the numbers. | 2026-12-09 | TRD §3 |
| **OQ-30** | Where configuration and secrets live | Thresholds and the tile URL are a configuration file in the repository, built into the image. Secrets (database password, API key, tunnel token) are in `.env` on the LXC, mode 600, read as environment variables. | 2026-12-09 | SRS §2.5, NFR-04, NFR-12; TRD TD-20, §8 |
| **OQ-31** | What happens when the tunnel or Cloudflare is down | Every Compose service has `restart: unless-stopped` and a healthcheck. No notice is sent. A Cloudflare outage is an accepted risk. | 2026-12-09 | SRS §2.6, R10; TRD §7, §11 |
| **OQ-32** | CI platform, triggers, tags and deployed tag | GitHub Actions. A push to `main` builds the image after the tests pass and pushes it to GHCR as `sha-<short>`. The operator sets that tag in the Compose file and pulls it. | 2026-12-09 | SRS §3.3, NFR-09; TRD §7, §9, §10 |
| **OQ-33** | Backup times, failure notice, storage access, encryption | `pg_dump` at 02:00 and `vzdump` at 03:00, Thai time. The operator checks the log and the snapshots every week. Only root on the Proxmox host reaches the storage. The volume is not encrypted, an accepted risk. | 2026-12-09 | SRS §3.3, NFR-08, R11; TRD §7, §8, §9 |
| **OQ-34** | Where development runs; staging | On the developer's machine with Compose and made-up data. CI tests against a real PostgreSQL. No staging. | 2026-12-09 | TRD §9 |
| **OQ-35** | Monitoring and log retention | No monitoring or alerting. Docker `json-file` logs, `max-size` 10m, 5 files per service. Disk space is on the weekly check. | 2026-12-09 | SRS §2.3, R10; TRD §11 |
| **OQ-36** | Test coverage target | No percentage. Every testable FR and NFR has at least one test. The Status judge, the import checks and auth are tested on every edge case. | 2026-12-09 | TRD §12 |
| **OQ-37** | Backend lead and reviewer | @rawinan-soma. | 2026-12-09 | Backend Schema header |
| **OQ-38** | Real name and agency of a command-created admin | Both are nullable. The server command takes the email only. An admin fills them in later through the new FR-26. | 2026-12-09 | SRS FR-09, FR-26; Backend Schema `authorized_users` |
| **OQ-39** | Keeping a removed user's email in records | Accepted. Records keep the email only, until the end of the pilot, and it is deleted under NFR-07. | 2026-12-09 | SRS §6.3; Backend Schema §7 |
| **OQ-40** | Free-text `note` columns | Dropped from the template and the schema. This changes the template confirmed in #12. | 2026-12-09 | Backend Schema §4; import template (Ref-5) |
| **OQ-41** | Re-import: a new copy or a pointer? | A re-import is a normal new import and stores a new copy of the file. No `reimport_of` column. The audit log does not mark it. | 2026-12-09 | SRS FR-10, FR-13; Backend Schema `imports` |
| **OQ-42** | Cleanup of expired sessions and links | Expired rows are deleted when a new row is created. No scheduled job. | 2026-12-09 | Backend Schema §4, §7 |
| **OQ-43** | A separate database role for the app | Yes. Migrations use the role that owns the schema. The app role has only `SELECT` and `INSERT` on `audit_log`; `UPDATE`, `DELETE` and `TRUNCATE` are revoked. | 2026-12-09 | SRS NFR-10; Backend Schema §4; TRD §8 |
| **OQ-44** | Code name of ไม่เกินเกณฑ์ | `withinLimit`, for both the sample judgement and `SiteStatus`. | 2026-12-09 | SRS §1.2, §6.1, FR-15, FR-16; Backend Schema §6 |
| **OQ-45** | Side panel when the layer turns off or the range has no result | Turning the layer off clears the panel. A range with no result keeps the panel open with the full history and nothing marked. | 2026-12-09 | SRS FR-20; App Flow FL-04 |
| **OQ-46** | Confirmations before remove, role change and import | Yes for all three. Remove shows the name and email. A role change shows the new role. An import, after its checks pass, shows the sample types and the number of rows it will replace. | 2026-12-09 | App Flow FL-07, FL-08, FL-09 |
| **OQ-47** | Empty states | One message, "ไม่มีข้อมูล", both before the first import and when nothing has a result in the range. | 2026-12-09 | SRS §3.1; App Flow FL-03, §7 |
| **OQ-48** | Where the user lands after sign-in | Always the map, as in the prototype. | 2026-12-09 | App Flow FL-01 |
| **OQ-49** | Does the throttled message say how long to wait? | Yes, in minutes. | 2026-12-09 | SRS FR-04, §3.1; App Flow FL-01 |
| **OQ-50** | `load` rows for the Users and Import pages | Closed. The Import page `load` in TRD §6 also lists earlier import files with a download action (OQ-24). | 2026-12-09 | TRD §6 |
| **OQ-51** | Audit log order and filter | Newest first, no filter, 50 entries per page. | 2026-12-09 | SRS FR-25; App Flow FL-11; TRD §6 |
| **OQ-52** | Look of a site with no samples in the range | The shape of its sample type, hollow, with a grey outline. Shown in the legend. OQ-56 replaces the shape: a white pin with a grey outline and a grey type icon. | 2026-12-09 | SRS §3.1, FR-16, FR-21, FR-22; App Flow FL-03 |
| **OQ-53** | How the import confirm step reaches the server, and what it shows | Two form actions. `check` reads and checks the file and writes nothing. It returns every error, or, for each sample type in the file, the rows in the dashboard now and the rows in the file; types not in the file are marked untouched. On confirm the page sends the same file to `import`, which runs every check again and then writes in one transaction. The server never holds an unconfirmed file (OQ-23). Accepted cost: a confirmed import reads and checks the file twice, and each action may take up to 60 seconds (NFR-15). | 2026-12-09 | SRS FR-10; TRD §2, §6, §5; App Flow SC-06, FL-09 |
| **OQ-54** | Loading indicator during an import | The one exception to "no loading indicator": while `check` or `import` runs, the button that sent it shows that it is working and is disabled, so the admin cannot send the file twice. No percentage and no progress bar. | 2026-12-09 | App Flow SC-06, §7 |
| **OQ-55** | Whether the Users page shows who has not set a password yet | Yes. Each row with no password shows "ยังไม่ได้ตั้งรหัสผ่าน" under the email, so the admin knows who still needs a link. The page `load` returns a yes/no from `password_hash IS NULL`, never the hash or a link. | 2026-12-09 | TRD §6; App Flow SC-05 |
| **OQ-56** | How a marker shows the sample type | Markers use lucide icons in a status-coloured circular pin instead of shapes (owner, 2026-12-09): house = village, droplet = water, fish = aquatic animal, layers = sediment. A site with no samples in the range is a white pin with a grey outline and a grey icon. Replaces the shape rule of issue #8. | 2026-12-09 | SRS §3.1, FR-21, R9; PRD S1; TRD §2, §3, TD-14; App Flow §1 |
| **OQ-57** | How waterworks results are held and judged | ระบบประปา (`water_supply`) is a sample type of its own, beside แหล่งน้ำ, with its own layer, `faucet` icon, sheet pair and threshold. One site is one waterworks system. Only treated water belongs there, and raw water is แหล่งน้ำ. The threshold is 0.01 mg/L, from `ประกาศกรมอนามัย เรื่อง เกณฑ์คุณภาพน้ำประปาดื่มได้ กรมอนามัย พ.ศ. 2569`. The status rule is the same as for every site, so a later result from another part of the system can hide an earlier exceedance. The owner accepts this (R12). Adds to the icons of OQ-56. | 2026-12-24 | PRD S1, S3, S5, X26, X27; SRS §1.3, §3.1, §3.3, FR-10, FR-11, FR-15 to FR-17, FR-22, NFR-11; TRD §2, TD-20; Backend Schema §3, §4, §6, §8; App Flow §1, SC-03 |
| **OQ-58** | How drinking water results are held and judged | น้ำดื่ม (`drinking_water`) is a sample type of its own, separate from แหล่งน้ำ and ระบบประปา, with its own layer, `glass-water` icon, sheet pair and threshold. One site is the point where the water was collected. The owner decided these two points. The rest are defaults set in issue #64, which the owner may override: water straight from a waterworks tap is ระบบประปา, and water taken straight from a source is แหล่งน้ำ, even if people drink it. The threshold is 0.01 mg/L, from `ประกาศกระทรวงสาธารณสุข (ฉบับที่ 462) พ.ศ. 2568 เรื่อง น้ำบริโภคในภาชนะบรรจุที่ปิดสนิท`. That announcement covers water in sealed containers, and the dashboard uses its limit for all น้ำดื่ม. Adds to the icons of OQ-56. | 2026-12-24 | PRD S1, S3, S5, X27, X28; SRS §1.3, §3.1, §3.3, FR-10, FR-11, FR-15 to FR-17, FR-22, NFR-11; TRD §2, TD-20; Backend Schema §3, §4, §6, §8; App Flow §1, SC-03 |
| **OQ-59** | How crop results are held and judged | ผลิตผลทางการเกษตร (`agricultural_produce`) is a sample type of its own, with its own layer, `wheat` icon and sheet pair. It holds crops only. Rice arrives as polished rice (ข้าวขัดสี) or husked rice (ข้าวกล้อง). Results come as total or inorganic arsenic, and other crops (พืชอื่น) only as total. One site is the point where the sample was collected, not where the crop was grown, and neither the side panel nor the template carries a note about that. The owner decided these points. The rest are defaults set in issue #65, which the owner may override: unhusked rice is refused, and each produce group has its own limit from `ประกาศกระทรวงสาธารณสุข (ฉบับที่ 414) พ.ศ. 2563 เรื่อง มาตรฐานอาหารที่มีสารปนเปื้อน`: 0.2 mg/kg of inorganic arsenic for polished rice, 0.35 mg/kg of inorganic arsenic for husked rice, and 2 mg/kg of total arsenic for other crops, which is the limit for food the announcement does not name. Adds to the icons of OQ-56. | 2026-12-24 | PRD S1, S3, S5, X29 to X31; SRS §1.3, §3.1, §3.3, FR-10, FR-11, FR-15 to FR-17, FR-20, FR-22, NFR-11; TRD §2, TD-20; Backend Schema §3, §4, §6, §8; App Flow §1, SC-03 |

### 6.5 Dev-cycle asks, restated as a checklist

- [x] Settle the sediment levels (OQ-06).
- [x] Settle whether server commands are audited (OQ-07).
- [x] Settle how unscreened villages show (OQ-10).
- [x] Settle the grey-versus-green rule for sites (OQ-11).
- [x] Set the performance and capacity targets (OQ-12).
- [x] Settle the UI language, calendar and timezone (OQ-18).
- [ ] Set the milestone dates (OQ-04).
- [ ] Count the operators (OQ-13).
- [ ] Confirm the data owner can fill every 8-digit village code (A2).

And, at deployment:

- [ ] The restore test passes before real data goes in (NFR-08).
- [ ] The app publishes no port; only `cloudflared` reaches it (NFR-03).
- [ ] The app server's client-address header and real origin are set (§3.3, #15).
- [ ] `.env` on the LXC has mode 600 (NFR-04, OQ-30).
- [ ] Every week, the operator checks the backup log, the snapshots and the disk space (NFR-08, OQ-33, OQ-35).
- [ ] At the end of the pilot, every step of the deletion checklist is done and dated (NFR-07).

### 6.6 Things this SRS deliberately does not do

- **It does not choose between the issues and the glossary where they disagree.** The repo owner chose in OQ-06, OQ-07 and OQ-10, and this SRS records the choice.
- **It does not invent performance numbers.** §5.1 holds only the pilot defaults the repo owner set (OQ-12).
- **It does not describe the import template column by column.** The template (Ref-5) is the source; FR-11 lists only the checks.
- **It does not restate scope, architecture, the data model or screen flows.** Each has one owner (see `00-overview.md`).

### 6.7 Document history

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-08 | **First draft, from PRD v0.1 (Draft), `GLOSSARY.md` and issues #1 to #16.** *Why:* the owner's `complete-document as-dashboard` command. *Added:* FR-01 to FR-25, NFR-01 to NFR-13, OQ-11 to OQ-26, R1 to R9, context and use case diagrams. *Final consistency pass for the document set:* registered OQ-27 to OQ-52 from the TRD, Backend Schema and App Flow; filled the TD, screen and flow, table and "Met by" columns of §6.2; renamed the references R1 to R6 to Ref-1 to Ref-6, so R-n means only an accepted risk; added issue #1 to §6.2.3; aligned the traces of NFR-05 and FR-21; wrote urine values in mcg/L, as `GLOSSARY.md` does. *Corrected:* none. *Declined:* performance NFRs, because no source gives a number (OQ-12). **25 functional requirements, 13 non-functional requirements, 52 open questions, 9 accepted risks, 0 ADRs.** |
| 0.2 | 2026-12-09 | **Resolved open questions per the repo owner's answers (OQ-01 to OQ-52).** *Author:* Document-writer (AI agent). *Added:* FR-26 (edit a user's real name and agency, OQ-38); NFR-14 and NFR-15 (pilot performance defaults, OQ-12); NFR-16 (Thai UI, พ.ศ. dates, Bangkok time, OQ-18); R10 (Cloudflare outage, no alerting, OQ-31, OQ-35) and R11 (database volume not encrypted, OQ-33); the hollow grey marker (OQ-52); sign-out to the functions the product does not have (OQ-14). *Changed:* each "Unknown (OQ-nn)" now states the decision; the colour rules follow OQ-06 and OQ-11 instead of the orange, purple and grey in #8; FR-09 and FR-24 follow `GLOSSARY.md` instead of #13 item 8 (OQ-07); §6.4 split into still open and resolved. *Still open:* OQ-04 (milestone dates) and OQ-13 (operator count). **26 functional requirements, 16 non-functional requirements, 52 open questions (2 open), 11 accepted risks, 0 ADRs.** |
| 0.3 | 2026-12-09 | **Recorded two decisions from the Import page design brief (OQ-53, OQ-54).** *Author:* Document-writer (AI agent). *Changed:* FR-10's workflow gains the check-then-confirm step, where the confirm sends the file again and every check runs again (OQ-53), and a cancel alternate condition; OQ-54 allows a working state on the Import page's buttons. **26 functional requirements, 16 non-functional requirements, 54 open questions (2 open), 11 accepted risks, 0 ADRs.** |
| 0.4 | 2026-12-09 | **Recorded one decision from the Users page design brief (OQ-55).** *Author:* Document-writer (AI agent). *Changed:* the Users page shows which users have not set a password yet; the TRD §6 `load` row returns that as a yes/no. No FR changed. **26 functional requirements, 16 non-functional requirements, 55 open questions (2 open), 11 accepted risks, 0 ADRs.** |
| 0.5 | 2026-12-09 | **Markers show the sample type by icon instead of shape (OQ-56).** *Author:* Document-writer (AI agent). *Why:* the owner chose lucide icons in a status-coloured circular pin after reviewing the built map page. *Changed:* §3.1 (the sample-type rule and the hollow grey marker), FR-21, R9; OQ-52 notes that OQ-56 replaces its shape. *Added:* OQ-56. **26 functional requirements, 16 non-functional requirements, 56 open questions (2 open), 11 accepted risks, 0 ADRs.** |
| 0.6 | 2026-12-10 | **A blocked IP stays blocked for 15 minutes (#44).** *Author:* Craftman (AI agent). *Why:* the repo owner decided the length on 2026-12-10; FR-04 named no length for the IP block. *Changed:* the FR-04 post-condition says the IP is blocked for 15 minutes, as the code already does; TRD TD-08 says the same. **26 functional requirements, 16 non-functional requirements, 56 open questions (2 open), 11 accepted risks, 0 ADRs.** |
| 0.7 | 2026-12-10 | **Attempts from one IP queue at most 10 deep and wait at most 30 seconds (#45).** *Author:* Craftman (AI agent). *Why:* the repo owner decided the cap and the wait on 2026-12-10; the queue that checks one IP's attempts one after another had no limit, so a flood held every request in memory and one password check that never settled stalled that IP for good. *Changed:* FR-04 gains a post-condition and a workflow step: at most 10 attempts from one IP wait behind the one in progress, and one that waits 30 seconds is refused; both get the throttled refusal with a wait of 1 minute, without a password check and without counting a failure. TRD TD-08 says the same. **26 functional requirements, 16 non-functional requirements, 56 open questions (2 open), 11 accepted risks, 0 ADRs.** |
| 0.8 | 2026-12-10 | **Addresses in one IPv6 /64 count as one IP (#46).** *Author:* Craftman (AI agent). *Why:* an IPv6 client usually holds a whole /64, so by changing its address for each guess it got a fresh pair count and a fresh per-IP count; the repo owner decided on 2026-12-10 to count by /64. *Changed:* FR-04 gains a post-condition and workflow step 1 says it: the pair count, the per-IP count and the order of attempts count an IPv6 address as its /64, and an IPv4 address or an IPv4-mapped IPv6 address as that IPv4 address. TRD TD-08 says the same. The header names TRD v0.8, which it feeds. **26 functional requirements, 16 non-functional requirements, 56 open questions (2 open), 11 accepted risks, 0 ADRs.** |
| 0.9 | 2026-12-10 | **The header names TRD v0.9 (#43).** *Author:* Craftman (AI agent). *Why:* TRD v0.9 fixes its rate limiter row to say the limiter counts failed sign-ins only (OQ-21). *Changed:* only the Feeds line, which now names TRD v0.9. No requirement changed. **26 functional requirements, 16 non-functional requirements, 56 open questions (2 open), 11 accepted risks, 0 ADRs.** |
| 0.10 | 2026-12-10 | **Chrome and Firefox only: Microsoft Edge removed (#51).** *Author:* Craftman (AI agent). *Why:* spec #23 and #32 settled on Chromium and Firefox (Edge shares Chromium), the E2E suite merged in #47 runs only those two, and the repo owner approved removing Edge on 2026-12-10. *Changed:* the §2.4 Client row, NFR-13 Requirement and the OQ-12 answer name the latest Chrome and Firefox only; the NFR-13 Measure names the browsers the E2E suite runs, Chromium and Firefox. The header names TRD v0.10. **26 functional requirements, 16 non-functional requirements, 56 open questions (2 open), 11 accepted risks, 0 ADRs.** |
| 0.11 | 2026-12-24 | **ระบบประปา is the fifth sample type (#57).** *Author:* Craftman (AI agent). *Why:* results of treated water had no place of their own, and looked the same as rivers and wells. *Changed:* §1.1, §1.3, the icon rule in §3.1, the sheets in §3.3, FR-10, FR-11, FR-15, FR-16, FR-17 (now five layers), NFR-11, the glossary index and the traceability matrix. The header names PRD v0.4, TRD v0.11, Backend Schema v0.3 and App Flow v0.7. *Added:* OQ-57, R12, Ref-7. **26 functional requirements, 16 non-functional requirements, 57 open questions (2 open), 12 accepted risks, 0 ADRs.** |
| 0.12 | 2026-12-24 | **น้ำดื่ม is the sixth sample type (#64).** *Author:* Craftman (AI agent). *Why:* drinking water results had no place of their own. *Changed:* §1.1, §1.3, the icon rule in §3.1, the sheets in §3.3, FR-10, FR-11, FR-15, FR-16, FR-17 (now six layers), FR-22, NFR-11, the glossary index and the traceability matrix. The header names PRD v0.5, TRD v0.12, Backend Schema v0.4 and App Flow v0.8. *Added:* OQ-58, Ref-8. **26 functional requirements, 16 non-functional requirements, 58 open questions (2 open), 12 accepted risks, 0 ADRs.** |
| 0.13 | 2026-12-24 | **ผลิตผลทางการเกษตร is the seventh sample type, with one limit per produce group (#65).** *Author:* Craftman (AI agent). *Why:* crop results had no place of their own. *Changed:* §1.1, §1.3, P2, C2, the icon rule in §3.1, the sheets in §3.3, FR-10, FR-11, FR-15, FR-16, FR-17 (now seven layers), FR-20, FR-22, NFR-11, the glossary index and the traceability matrix. The header names PRD v0.6, TRD v0.13, Backend Schema v0.5 and App Flow v0.9. *Added:* OQ-59, Ref-9. **26 functional requirements, 16 non-functional requirements, 59 open questions (2 open), 12 accepted risks, 0 ADRs.** |
