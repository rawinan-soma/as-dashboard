# Software Requirements Specification: Arsenic map dashboard (Dashboard แผนที่สารหนู)

**Product:** Arsenic map dashboard (`as-dashboard`): one map of arsenic results for villages, water sources, aquatic animals and sediment, for authorized users (ผู้ได้รับอนุญาต) only.

| | |
|---|---|
| **SRS version** | 0.1 |
| **Date** | 2026-12-08 |
| **Status** | Draft. This SRS adds no requirement that the PRD or a closed issue does not support. |
| **Derived from** | [PRD](prd.en.md) v0.1 (Draft; the owner's `complete-document` command is the go-ahead to derive from a Draft); [`GLOSSARY.md`](../../GLOSSARY.md) on `main` at 193b17b; issues [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) to [#16](https://github.com/rawinan-soma/as-dashboard/issues/16); the import template confirmed in [#12](https://github.com/rawinan-soma/as-dashboard/issues/12) (branch `wayfinder/import-template`, commit 3d2f9bf) |
| **Feeds** | [TRD](trd.en.md) v0.1, [Backend Schema](backend-schema.en.md) v0.1, [App Flow](app-flow.en.md) v0.1, all Draft |
| **Authority** | The closed issues hold the decisions. `GLOSSARY.md` is the canonical glossary. **Where this SRS and either of them disagree, they win and the disagreement is a bug in this document: report it.** Where the issues and the glossary disagree with each other, this SRS opens an OQ and does not pick one. |

> **This document invents nothing.** Every requirement below traces to a PRD user story (US-nn), a PRD scope item (S-n) or a closed issue (#n), and the trace is printed on the requirement. Where something is genuinely undecided, it is listed in §6.4 Open questions rather than guessed at.

> **What this SRS owns, and what it points to.** It owns FR, NFR, user classes, external interface requirements, constraints, assumptions, accepted risks, the open-question register for the whole document set, the glossary and traceability. It does not restate scope (PRD), architecture and stack (TRD), the data model (Backend Schema) or screens, routes and state transitions (App Flow).

## 1. Introduction

### 1.1 Purpose of the software

Urine screening counts per village and arsenic results for water, aquatic animals and sediment are meant to be read together on one map, and today they are not (PRD §2, problem 1). Thai standards differ in the arsenic form they measure and in the weight basis, so a result is easy to misread (PRD §2, problem 2). Village counts can identify people in small villages, so the data is sensitive (PRD §2, problem 3). PRD §3 holds the goals. Their metrics are Unknown (OQ-01).

**The purpose of this software is to show every arsenic result of an area on one map, judged against one fixed Thai threshold per sample type, to authorized users only**, in which:

- **each village and sampling site gets a status from its latest result in the chosen date range**;
- **the data changes only when an admin imports a whole Excel file**;
- **access exists only for people an admin added by email, who set their own password through an admin-issued link**.

The software does not diagnose people, store data about individuals, compare severity across sample types, judge general soil, or send email (PRD §3 non-goals, X1, X9, X12).

### 1.2 Document conventions

**Vocabulary.** Domain terms (ผลตรวจหมู่บ้าน `VillageScreening`, สถานะหมู่บ้าน `VillageStatus`, ตัวอย่างสิ่งแวดล้อม `EnvironmentalSample`, จุดเก็บตัวอย่าง `SamplingSite`, สถานะจุดเก็บตัวอย่าง `SiteStatus`, เกินเกณฑ์ `exceedsLimit`, ผลตรวจไม่พบ `belowDetection`, ต้องตรวจ inorganic `needsInorganicTest`, ผู้ได้รับอนุญาต `AuthorizedUser`, ลิงก์ตั้งรหัสผ่าน `PasswordSetupLink`, การนำเข้า `Import`, บันทึกการกระทำของผู้ดูแล `AuditLog`) mean exactly what [`GLOSSARY.md`](../../GLOSSARY.md) says they mean, including the words it rules out. They are not redefined here; §6.1 is an index back to it.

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

**Source citations.** Every requirement carries a **Source** line naming the PRD item and the issue it comes from. `#n` means issue n of `rawinan-soma/as-dashboard`. There is no separate authoritative spec and there are no ADRs: issue #16 states that none of its decisions needed an ADR.

**⚠️ *Do not "fix" this*.** The marker flags a decision that reads like a bug and is not, for example a value equal to the threshold counting as exceeding. Each one cites the issue that decided it. A change to any of them reopens that issue's decision.

**Numbers.** Every threshold, time limit and count comes from a closed issue and cites it. No figure in this document is measured on a built system, because nothing is built. Figures from the login prototype (#15) are labelled "measured on the prototype".

**Times and dates.** Import dates are calendar dates in `YYYY-MM-DD`, Gregorian (ค.ศ.) (#4, template #12). Date ranges are chosen by month (#8). The display calendar, the display language and the timezone of stored timestamps are Unknown (OQ-18).

### 1.3 Scope

**Scope is owned by the PRD (§6: S1 to S15 in scope, X1 to X24 out of scope) and is not restated here.** Every FR below cites at least one S-n or US-nn; an FR that cannot is out of scope until the PRD changes.

**Data scope at requirement level.** The system holds four sample types: village screening (urine total arsenic, counts only), water (mg/L), aquatic animals (mg/kg wet weight) and sediment (mg/kg dry weight) (#4, #6, #12).

> ⚠️ **ตะกอนดิน means bottom sediment of surface water only.** General soil is not a sample type of this system (#5, X9). Adding soil is a scope change in the PRD, not an import option.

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
| Ref-1 | [`PRD`](prd.en.md) **v0.1, 2026-12-08**: scope, user stories, goals |
| Ref-2 | [`GLOSSARY.md`](../../GLOSSARY.md) **on `main` at 193b17b**: canonical domain terms, in Thai with code names |
| Ref-3 | [Issue #1](https://github.com/rawinan-soma/as-dashboard/issues/1): the map issue, with the destination, notes, decision index and "Not yet specified" list |
| Ref-4 | Closed issues [#2](https://github.com/rawinan-soma/as-dashboard/issues/2) to [#16](https://github.com/rawinan-soma/as-dashboard/issues/16), closed 2026-12-03 to 2026-12-08: the decisions this SRS traces to |
| Ref-5 | Import template `templates/import-template-draft.xlsx` on branch `wayfinder/import-template`, commit 3d2f9bf, confirmed in #12 |
| Ref-6 | [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/), as cited in #14 |

## 2. Overall Description

### 2.1 Product perspective

The product is new. It replaces no system in the sources, and how results are read today is Unknown (OQ-02). It runs in an unprivileged LXC container on the operator's private Proxmox server during the pilot. People reach it from the internet only through Cloudflare Tunnel on the operator's domain (#9, #13).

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
| P2 | **One fixed threshold per sample type.** Users cannot change it. A change needs a configuration change and a new deployment (#5, #11, X11). |
| P3 | **An import replaces whole sample types.** There is no row update and no row editing (#6, X7). |
| P4 | **The latest result in the chosen range decides the status.** Older results in the same range do not change it (`GLOSSARY.md` `VillageStatus`, `SiteStatus`; #8). |
| P5 | **Access exists only through an admin.** No sign-up, no request button, no email. Every password is set through a one-time link an admin issues (#7, #9, #10). |

### 2.2 Product functions

| Function | Requirements |
|---|---|
| **Control access**: sign in, set a password through a link, end sessions, throttle guessing | FR-01, FR-02, FR-03, FR-04 |
| **Manage authorized users**: add, issue links, remove, change roles, bootstrap the first admin | FR-05, FR-06, FR-07, FR-08, FR-09 |
| **Import data**: replace sample types from one `.xlsx` file, reject bad files whole, keep originals, import an earlier file again | FR-10, FR-11, FR-12, FR-13 |
| **Judge results**: village status, sample judgement, site status | FR-14, FR-15, FR-16 |
| **Show the map**: layers, date range, ranked lists, history, sites with no results, legend, base map | FR-17, FR-18, FR-19, FR-20, FR-21, FR-22, FR-23 |
| **Audit admin actions** | FR-24, FR-25 |

**Ten functions the product deliberately does not have**, restated because their absence is a decision: email of any kind, a "forgot password" button, self sign-up and a "request access" button (X12, FR-02); two-factor authentication (X13); a page to change your own password (X14, FR-02); automatic expiry of access (X15, FR-07); row editing and CSV import (X6, X7, FR-10); a threshold editing page (X11); map popups (X18, FR-20); remembering layers and range in the URL or browser (X17, FR-17); a log of who viewed data (X19, FR-24); automatic deployment (X20, NFR-09).

### 2.3 User classes and characteristics

| Class | Count | Authenticated | Characteristics | Frequency |
|---|---|---|---|---|
| **Viewer (ผู้ดู, `viewer`)** | Unknown (OQ-13) | Yes: email and a password set through a password setup link (FR-01, FR-02) | An authorized user. Sees every layer, including village screening counts. Cannot import data or change the user list (#7). | Unknown (OQ-13) |
| **Admin (ผู้ดูแล, `admin`)** | At least one, always (FR-07, FR-08). Total Unknown (OQ-13) | Yes, the same way as a viewer | Can do all a viewer does, imports data, adds and removes authorized users, issues links, changes roles, and reads the audit log (#7, #13). Confirms who a person is outside the system before adding them (#7). | Unknown (OQ-13) |
| **Operator** | Unknown (OQ-09, OQ-13) | Not through the app. Runs commands inside the container on the server (FR-09) | Installs and runs the system on the Proxmox server, deploys by hand, runs backups and restores, and deletes the data at the end of the pilot (#9, #13). The issues call this person ผู้ดูแล or ผู้ดูแล map, which the glossary uses for `admin` (OQ-09). | Unknown (OQ-13) |
| **Holder of a password setup link** | Not a separate population | No. The link token is the only credential (FR-02) | The person an admin sent a link to. Can only set a password. | Once per link |

Every authorized user is treated as allowed to see sensitive village counts. The system does not split access to village data (#7). The work owner and the data owner do not use the system in any source. They act outside it: the work owner decides thresholds and accepts the template, and the data owner fills the template (PRD §4). Needs and motivations are in PRD §4.

### 2.4 Operating environment

| Layer | Environment |
|---|---|
| **Client** | A desktop web browser on a computer screen. Mobile phones are not supported now (#1, #8, OQ-08). Supported browsers are not stated in any source: Unknown (OQ-12). |
| **Edge** | Cloudflare edge with HTTPS, and Cloudflare Tunnel on the operator's domain. No router port is opened and no fixed IP is needed (#9). |
| **Host** | A new unprivileged LXC on the operator's private Proxmox server, with `nesting=1` and `keyctl=1`, running Docker Compose. The app, the database and `cloudflared` are services in one Compose project (#13). |
| **Upstream** | Map tile provider, by default `tile.openstreetmap.org` (#14). Container images from GHCR, pulled by the operator (#13). |
| **Mail** | None. The system sends no email (#9). |
| **Timezone** | Unknown (OQ-18). |

**Implementation stack is owned by the TRD (§3).** Issue #16 records the stack choices. A library that a requirement depends on is cited as TD-nn in §6.2, not listed here.

### 2.5 Design and implementation constraints

**Imposed by external parties, absorbed, not chosen:**

| # | Constraint | Consequence |
|---|---|---|
| C1 | **OSM tile usage policy** (#14, Ref-6): show "© OpenStreetMap contributors" with a link on the map at all times; the browser must send a Referer header with tile requests; no prefetch and no offline tile storage. | FR-23 and CI2. The app must not set `Referrer-Policy: no-referrer`. `strict-origin-when-cross-origin` is allowed (#14). |
| C2 | **Thai standards differ in arsenic form and weight basis** (#2): aquatic animals 2 mg/kg is for inorganic arsenic; sediment 10 mg/kg (unsafe at 33) is dry weight and protects bottom-living animals; urine 100 mcg/L is a screening value. | FR-15 gives a total arsenic result in aquatic animals its own judgement (`needsInorganicTest`). FR-22 states the sediment caveat. Units are fixed per sheet (FR-11). |
| C3 | **Cloudflare ends TLS and sets `CF-Connecting-IP`.** Cloudflare edge rejects a request in which the client sets that header itself (measured on the prototype, #15). | The app takes the client IP from `CF-Connecting-IP` (FR-04). This is safe only while the app is reachable through the tunnel alone (NFR-03). |

**Imposed by the environment:**

- **Home hosting.** The server and the backup storage are at the operator's home. There is no off-site copy (#13, X21).
- **No email service.** Every link reaches its user through the admin (#9).
- **Public repository.** Issues, branches, fixtures and the container image must hold no real results, no patient data, no real coordinates, no user emails and no secrets (#1, #13). Development uses made-up data (#9).

**Imposed by decision:**

- **Login is written in-house, not with an auth library** (#10, X5). The reason recorded is that the product's flow has no sign-up and no email, and that only one security dependency then needs patches. The stack detail belongs to the TRD.
- **Thresholds and the tile URL live in configuration** (#5, #14). A change needs a new deployment (NFR-12).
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

- **Cloudflare (edge and Tunnel)**: no fallback exists. Without it, the app has no route from the internet (#9).
- **Map tile provider**: fallback is to change the tile URL in configuration, for example to CARTO Positron, which needs a free API key and CARTO plus OSM credit (#14). OSM has no SLA (R8).
- **GHCR**: needed only to deploy a new version. A running system does not depend on it (#13).
- **The Proxmox host and its on-site storage**: no fallback exists. Losing the home or the backup disk loses the data (#13, R6).

### 2.7 User documentation

| Artefact | Audience | Nature | Source |
|---|---|---|---|
| **Import template (`.xlsx`) with its "อ่านก่อน" sheet** | Data owner, admin | Normative copy: column dictionary, required columns, formats, and the replace-whole-type rule | #6, #12, Ref-5 |
| **Map legend** | Viewer, admin | Normative copy: status colours, the meaning of grey (ผลตรวจไม่พบ still counts as not exceeding), the announcement each threshold comes from, and the sediment caveat | #5, #8, FR-22 |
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

> **Requirement, not styling: shape shows the sample type and colour shows the status.** *A reader must tell what a marker is and how it stands without opening it.* Square = village, circle = water, triangle = aquatic animal, diamond = sediment (#8).

> **Requirement, not styling: the status colours are fixed.** *Colours carry the judgement, so they cannot vary by screen.* Not exceeding and ตรวจแล้วไม่พบ: green. ต้องตรวจ inorganic: yellow. เกินเกณฑ์ and พบ: red. ผลตรวจไม่พบ: grey, and the legend must say it still counts as not exceeding (#8). Sediment 10 to under 33 mg/kg: orange, and 33 mg/kg or more: purple (#8), pending OQ-06.

> ⚠️ **Green, yellow and red stay, although red-green colour-blind users will struggle.** *Do not "fix" this* without reopening #8. The repo owner chose the colours people know and accepted the cost (R9).

> **Requirement, not styling: village counts appear only in the side panel.** *The map shows a village's status, never its numbers* (#8).

> ⚠️ **The colour tokens in #16 list three status colours (exceeds, not exceeding, not detected), while #8 lists six.** Whether the sediment levels and ต้องตรวจ inorganic get their own tokens follows from OQ-06.

**Copy.** No source says which language the UI uses or where copy lives: Unknown (OQ-18). Load-bearing strings, whatever the language:

| Key | Carries |
|---|---|
| Legend: grey | ผลตรวจไม่พบ counts as not exceeding (#8) |
| Legend: sediment | The sediment threshold protects bottom-living animals, not human health (#5) |
| Legend and detail view: threshold source | The announcement each threshold comes from (#5) |
| Map attribution | "© OpenStreetMap contributors" with a link (#14) |
| Import errors | Sheet, row and column of each error (#6) |

**CLI interfaces.** One server command, run inside the container, that creates the first admin or issues a new link for an existing admin (FR-09). Only someone with shell access to the container can run it. That person already has database access (#10).

### 3.2 Hardware interfaces

**None.** The product talks to no device. The host is an LXC container (§2.4).

### 3.3 Software interfaces

| Interface | Direction | Contract |
|---|---|---|
| **Cloudflare Tunnel (`cloudflared`)** | Inbound, every user request | Runs as a service in the same Compose project and forwards to the app's internal service name. The tunnel token lives in `.env` on the LXC, not in git (#13). The app reads the client IP from `CF-Connecting-IP` (#15). ⚠️ The app server must be told which header holds the client address and what the real origin is, or it rejects form posts as cross-site (#15). The TRD owns how. |
| **Map tile provider** | Outbound, from the browser | Default `https://tile.openstreetmap.org` tiles, URL in configuration (#14). Attribution, Referer and no-prefetch rules in C1. A replacement provider (for example CARTO Positron) may need an API key and its own credit line (#14). Tile URL template and zoom limits: Unknown (OQ-12). |
| **GHCR** | Inbound to the host, at deploy time only | A public image with no data and no secret, built by CI and pulled by the operator (#13). |
| **On-site backup storage** | Outbound, nightly | A database dump to a volume before the nightly container snapshot; snapshots go to on-site storage, 7 kept, not encrypted (#13). |
| **Import file (`.xlsx`)** | Inbound, uploaded by an admin | Fixed template with 8 sheets, two per sample type: `village` + `village_screening`, `water_site` + `water`, `aquatic_animal_site` + `aquatic_animal`, `sediment_site` + `sediment` (#6, #12). Column rules in FR-11. |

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

- **Wrong email or wrong password** → sign-in is refused. Whether the message says which one was wrong is Unknown (OQ-22).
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

> Whether a role change takes effect on the user's next request, as removal does, is Unknown (OQ-15). Whether a user can end their own session (sign out) is Unknown (OQ-14).

**Source:** US-17, S7, S8 · [#7](https://github.com/rawinan-soma/as-dashboard/issues/7) · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15)

### 4.4 FR-04: Throttle failed sign-ins

**Actor:** The system, on each sign-in attempt.

**Purpose:** Slow down password guessing without letting someone lock the owner out of their account.

**Pre-conditions:**

- The client IP comes from `CF-Connecting-IP` (C3).

**Post-conditions:**

- After **5 failed attempts in 15 minutes** for one (account, IP) pair, that pair is blocked for **15 minutes**.
- After **20 attempts in 15 minutes** from one IP, that IP is blocked. Whether the per-IP limit counts all attempts or only failed ones is Unknown (OQ-21).

**Exception conditions:**

- **The server restarts** → the counters reset. This is accepted (#10, R3).

**Alternate conditions:**

- **The same account is tried from another IP** → that pair has its own count. This is accepted (#15, R4).

**Workflow:**

1. The system reads the client IP.
2. The system refuses the attempt if the pair or the IP is blocked.
3. After a failed attempt, the system adds it to the counts.

> ⚠️ **There is no permanent lock and no per-account lock.** *Do not "fix" this.* With a per-account count alone, anyone who knows an email could keep its owner locked out by failing 5 times every 15 minutes. Issue #15 changed the count to the (account, IP) pair for that reason.

**Source:** S7 · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15)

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

- **The email is already an authorized user** → the system refuses it.
- **Email, real name or agency is missing** → the system refuses it. Rules for valid values are Unknown (OQ-20).

**Alternate conditions:**

- None.

**Workflow:**

1. The admin enters the email, real name, agency and role.
2. The system creates the user and a link.
3. The system shows the link to the admin.
4. The system writes the audit entry.

> Access never expires and is never turned off for disuse. It lasts until an admin removes the user (#7, X15).

**Source:** US-16, S7, S8 · [#7](https://github.com/rawinan-soma/as-dashboard/issues/7) · [#9](https://github.com/rawinan-soma/as-dashboard/issues/9) · `GLOSSARY.md` `AuthorizedUser`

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

**Alternate conditions:**

- **An admin removes their own account while another admin exists** → no source forbids it. Whether it is allowed is Unknown (OQ-19).

**Workflow:**

1. The admin chooses a user to remove.
2. The system checks the last-admin rule.
3. The system removes the user with every link and session.
4. The system writes the audit entry.

**Source:** US-17, US-18, S8 · [#7](https://github.com/rawinan-soma/as-dashboard/issues/7) · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15)

### 4.8 FR-08: Change a user's role

**Actor:** Admin.

**Purpose:** Make a viewer an admin, or an admin a viewer.

**Pre-conditions:**

- The target is an authorized user.

**Post-conditions:**

- The user's role is the new role.
- The audit log has an entry (FR-24).

**Exception conditions:**

- **The change would demote the last admin** → the system refuses it.

**Alternate conditions:**

- None.

**Workflow:**

1. The admin chooses a user and a role.
2. The system checks the last-admin rule.
3. The system stores the role.
4. The system writes the audit entry.

**Source:** US-18, S8 · [#7](https://github.com/rawinan-soma/as-dashboard/issues/7) · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10)

### 4.9 FR-09: Create the first admin or a new admin link by server command

**Actor:** Operator, with a shell inside the app container.

**Purpose:** Start the system without an admin, and let an admin who forgot the password get back in, without email.

**Pre-conditions:**

- The operator runs the command inside the container and gives one email.

**Post-conditions:**

- **No admin exists yet** → the system creates an admin with that email and issues a link.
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

> Whether the audit log records this command is a conflict between #13 and `GLOSSARY.md`: OQ-07.

**Source:** US-20, S10 · [#10](https://github.com/rawinan-soma/as-dashboard/issues/10) · [#15](https://github.com/rawinan-soma/as-dashboard/issues/15)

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

- No data changes (FR-11).

**Exception conditions:**

- **The file is not `.xlsx`** (for example CSV) → the system refuses it (X6).
- **A sample type has only one sheet of its pair** → the system refuses the whole file.
- **Any row fails a check in FR-11** → the system refuses the whole file.

**Alternate conditions:**

- **The file is an earlier original** → FR-13.

**Workflow:**

1. The admin uploads the file.
2. The system finds the sheet pairs present.
3. The system checks every row (FR-11).
4. In one transaction, the system replaces the data of each present type and stores the original file.
5. The system writes the audit entry.

> ⚠️ **There is no row update and no row edit.** *Do not "fix" this.* A file must hold every screening date of each type it contains, not only new rounds (#6, template Ref-5, X7).

**Source:** US-13, US-26, S5 · [#6](https://github.com/rawinan-soma/as-dashboard/issues/6) · [#12](https://github.com/rawinan-soma/as-dashboard/issues/12) · [#16](https://github.com/rawinan-soma/as-dashboard/issues/16) · `GLOSSARY.md` `Import`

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
  - **`water`, `aquatic_animal`, `sediment`**: `site_code` exists in the list sheet of the same type; `sample_date` is `YYYY-MM-DD` (ค.ศ.); `result` is a number or the exact words `ตรวจไม่พบ`.
  - **`aquatic_animal`**: `species` is filled; `tissue` is one of เนื้อ, ทั้งตัว, อื่นๆ; `arsenic_form` is `total` or `inorganic`.
- Checks the sources do not settle (coordinate bounds, negative values, future dates, file size, row limits) are Unknown (OQ-20).

**Alternate conditions:**

- **Several samples from one site on one date** → valid. Each is its own row (#6).
- **A village or site in a list sheet with no results** → valid. It is not shown on the map (#6), but see OQ-10 and OQ-17.

**Workflow:**

1. The system reads every sheet present.
2. The system checks every row and collects all errors.
3. If any error exists, the system stops and shows all of them.

**Source:** US-14, US-26, S5 · [#4](https://github.com/rawinan-soma/as-dashboard/issues/4) · [#6](https://github.com/rawinan-soma/as-dashboard/issues/6) · [#12](https://github.com/rawinan-soma/as-dashboard/issues/12)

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

> Whether a rejected file is also kept is Unknown (OQ-23).

**Source:** US-15, S6 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · [#16](https://github.com/rawinan-soma/as-dashboard/issues/16) · `GLOSSARY.md` `Import`

### 4.13 FR-13: Import an earlier original file again

**Actor:** Admin.

**Purpose:** Undo a bad import.

**Pre-conditions:**

- An earlier original file is stored (FR-12).

**Post-conditions:**

- The same as a successful FR-10 with that file.

**Exception conditions:**

- **The earlier file fails today's checks** → the same as FR-11.

**Alternate conditions:**

- None.

**Workflow:**

1. The admin chooses an earlier file.
2. The system imports it as in FR-10.

> Whether the admin chooses the file inside the app or downloads it and uploads it again is Unknown (OQ-24).

**Source:** US-15, S6 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13)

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

- **A village has no screening in the range** → its status is `not_screened`. Whether it is shown on the map is a conflict: OQ-10.

**Workflow:**

1. For each village, the system finds the latest screening date in the range.
2. The system compares `high_count` with zero.

> ⚠️ **100 mcg/L is a screening value, not a diagnosis.** It is kept without an official document, by the work owner's decision (#2, #11).

**Source:** US-02, S2, S3 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#6](https://github.com/rawinan-soma/as-dashboard/issues/6) · [#11](https://github.com/rawinan-soma/as-dashboard/issues/11) · `GLOSSARY.md` `VillageStatus`

### 4.15 FR-15: Judge each environmental sample against its threshold

**Actor:** The system.

**Purpose:** Judge every result by one fixed Thai threshold per sample type, the same way for every user.

**Pre-conditions:**

- The thresholds are loaded from configuration (NFR-12).

**Post-conditions:**

- **Water** (every water type): **0.01 mg/L** or more → เกินเกณฑ์; below → not exceeding.
- **Aquatic animal, `inorganic`**: **2 mg/kg** or more → เกินเกณฑ์; below → not exceeding.
- **Aquatic animal, `total`**: **2 mg/kg** or more → ต้องตรวจ inorganic (`needsInorganicTest`); below → not exceeding.
- **Sediment** (dry weight): **10 mg/kg** or more → exceeding; below → not exceeding. How the level at **33 mg/kg** becomes a status is a conflict: OQ-06.
- **ตรวจไม่พบ** → ผลตรวจไม่พบ (`belowDetection`), counted as not exceeding.
- Every result is judged by the thresholds in force now, including results older than the current announcement.

**Exception conditions:**

- None.

**Alternate conditions:**

- None.

**Workflow:**

1. The system reads the sample type, the result and, for aquatic animals, the arsenic form.
2. The system compares the result with the type's threshold.

> ⚠️ **A value equal to the threshold counts as exceeding, even where an announcement says "not more than".** *Do not "fix" this.* It applies to every sample type (#5).

> ⚠️ **ผลตรวจไม่พบ uses no LOD.** *Do not "fix" this* by comparing an LOD with the threshold. The template has no LOD column (#5, #6).

> ⚠️ **Groundwater uses 0.01 mg/L, not the lenient 0.05.** *Do not "fix" this.* The work owner chose not to use 0.05 or a Department of Fisheries threshold (#11, X10).

**Source:** US-04, US-05, US-25, S3, S15 · [#2](https://github.com/rawinan-soma/as-dashboard/issues/2) · [#5](https://github.com/rawinan-soma/as-dashboard/issues/5) · [#11](https://github.com/rawinan-soma/as-dashboard/issues/11) · `GLOSSARY.md` `exceedsLimit`, `belowDetection`, `needsInorganicTest`

### 4.16 FR-16: Give each sampling site a status

**Actor:** The system, whenever a date range is applied.

**Purpose:** Colour each site by its worst sample on its latest collection date in the range.

**Pre-conditions:**

- A date range is chosen (FR-18).

**Post-conditions:**

- Only the samples of the site's **latest collection date in the range** decide the status.
- If any of them is เกินเกณฑ์, the site is เกินเกณฑ์.
- Otherwise, if any is ต้องตรวจ inorganic, the site is ต้องตรวจ inorganic.
- Otherwise, the site is not exceeding (ไม่เกินเกณฑ์).
- A site with no samples in the range is จุดที่ไม่มีผลในช่วง (`no_samples_in_range`) and is hidden unless FR-21 shows it.

**Exception conditions:**

- None.

**Alternate conditions:**

- **On one date, an aquatic animal sample is total 2 mg/kg or more and another is inorganic below 2** → the site is ต้องตรวจ inorganic (yellow). The viewer opens the side panel to see each sample (#8).
- **Some or all samples of that date are ผลตรวจไม่พบ** → which colour the site gets when its status is not exceeding is Unknown (OQ-11).

**Workflow:**

1. For each site, the system finds the latest collection date in the range.
2. The system judges each sample of that date (FR-15).
3. The system takes the worst judgement.

**Source:** US-04, US-05, S3 · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8) · `GLOSSARY.md` `SiteStatus`, `no_samples_in_range`

### 4.17 FR-17: Show four layers on one map

**Actor:** Viewer or admin.

**Purpose:** Show every result of an area in one place.

**Pre-conditions:**

- The user is signed in.

**Post-conditions:**

- Villages, water, aquatic animals and sediment show as markers on one map, at their real coordinates.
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

**Source:** US-01, S1, S4 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8)

### 4.18 FR-18: Choose a date range by month

**Actor:** Viewer or admin.

**Purpose:** See the situation at a time the user cares about.

**Pre-conditions:**

- The user is signed in.

**Post-conditions:**

- The system shows a bar chart of the number of results per month and a slider that picks a range of whole months.
- Every status (FR-14, FR-16) and every list (FR-19) uses the chosen range.

**Exception conditions:**

- None.

**Alternate conditions:**

- None.

**Workflow:**

1. The user picks a start month and an end month.
2. The system applies the range.

> What the bar chart counts (all layers or only layers that are on; one per village screening or one per person) is Unknown (OQ-16).

**Source:** US-06, S4 · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8)

### 4.19 FR-19: List places per sample type, worst first

**Actor:** Viewer or admin.

**Purpose:** Find the places that need attention first.

**Pre-conditions:**

- At least one layer is on.

**Post-conditions:**

- The side panel lists the places of every layer that is on, under one heading per sample type. Each heading can be collapsed.
- Each list is ordered from the worst result to the best by that type's own threshold.

**Exception conditions:**

- None.

**Alternate conditions:**

- None.

**Workflow:**

1. The system groups the places by sample type.
2. The system orders each group.

> ⚠️ **The system does not compare severity across sample types.** *Do not "fix" this* with one merged ranking (#8).

> How places with the same status are ordered is Unknown (OQ-25).

**Source:** US-08, S4 · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8)

### 4.20 FR-20: Show a place's history in the side panel

**Actor:** Viewer or admin.

**Purpose:** Show how a place changed over time, with the actual values.

**Pre-conditions:**

- The user selects a place on the map or in a list.

**Post-conditions:**

- The side panel shows a chart and a table of every result of that place, on every date, with the actual values.
- Results inside the chosen range are marked.
- For a village, the panel shows the number of people screened and the number at 100 mcg/L or more for each screening date.

**Exception conditions:**

- None.

**Alternate conditions:**

- None.

**Workflow:**

1. The user selects a place.
2. The system shows its history in the side panel.

> ⚠️ **No popups on the map.** *Do not "fix" this* (#8, X18).

**Source:** US-03, US-07, S4 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8)

### 4.21 FR-21: Show sampling sites with no samples in the range

**Actor:** Viewer or admin.

**Purpose:** See where sampling did not happen in the chosen range.

**Pre-conditions:**

- The user is signed in.

**Post-conditions:**

- By default, sites with no samples in the range (จุดที่ไม่มีผลในช่วง) are hidden.
- When the user chooses to show them, they appear on the map.

**Exception conditions:**

- None.

**Alternate conditions:**

- **A site has no samples at all** → whether the option shows it is Unknown (OQ-17).

**Workflow:**

1. The user turns the option on or off.
2. The system shows or hides those sites.

**Source:** US-10 · `GLOSSARY.md` `no_samples_in_range`

### 4.22 FR-22: Name each threshold's source in the legend and the detail view

**Actor:** The system.

**Purpose:** Let a user explain a status correctly to others.

**Pre-conditions:**

- None.

**Post-conditions:**

- The legend and the detail view name the announcement each threshold comes from.
- The legend says the sediment threshold protects bottom-living animals, not human health.
- The legend says grey (ผลตรวจไม่พบ) counts as not exceeding.

**Exception conditions:**

- None.

**Alternate conditions:**

- None.

**Workflow:**

1. The system reads each announcement's name with its threshold from configuration.

**Source:** US-09, S15 · [#5](https://github.com/rawinan-soma/as-dashboard/issues/5) · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8)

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

**Exception conditions:**

- **Writing the entry fails** → whether the action is then undone is Unknown (OQ-26).

**Alternate conditions:**

- **The server command (FR-09) runs** → #13 says to record it, and `GLOSSARY.md` `AuditLog` does not list it: OQ-07.

**Workflow:**

1. The system writes the entry with the action.

**Source:** US-19, S9 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · `GLOSSARY.md` `AuditLog`

### 4.25 FR-25: Admins read the audit log in the app

**Actor:** Admin.

**Purpose:** Check who did what and when.

**Pre-conditions:**

- The user is an admin.

**Post-conditions:**

- The admin sees the audit log entries.

**Exception conditions:**

- **A viewer asks for the audit log** → refused (FR-03).

**Alternate conditions:**

- None.

**Workflow:**

1. The admin opens the audit log.

**Source:** US-19, S9 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13)

## 5. Non-functional Requirements

Each carries a **Measure** (how you would know it holds) and a **Source**. How the design meets each one is in TRD §5; how the data model meets privacy and retention is in Backend Schema §7.

### 5.1 Performance and capacity

No source states a response time, a data volume, a user count or a file size limit. No performance NFR is written. Targets are Unknown (OQ-12).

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

**Requirement.** Issues, branches, fixtures, tests and the public image hold **no** real results, patient data, real coordinates, user emails or secrets. The tunnel token lives only in `.env` on the LXC.

**Measure.** A review of the image layers and the repository finds none of these. `.env` is listed in `.gitignore`.

**Source:** S11 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13)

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

**Requirement.** Every night, a database dump goes to a volume before the container snapshot runs. The snapshot goes to on-site storage, and **7** are kept, not encrypted. Before real data goes in, and again after each major change (for example a PostgreSQL upgrade), a backup is restored to a temporary container with a new ID; sign-in works and the map shows data; then the temporary container is removed.

**Measure.** The storage holds 7 nightly snapshots. Each restore test has a recorded date and result. The original import files are in the restored database (FR-12).

**Source:** US-22, S12 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13)

#### NFR-09: Deploy only by hand

**Requirement.** A new version runs only when the operator pulls it and starts it. GitHub holds no key to the server and nothing updates on its own. Database migrations run before the app starts. If a migration fails, the app does not start. The operator takes a database dump by hand before an upgrade that has a migration.

**Measure.** The server has no deploy key, webhook or auto-update job. A test with a failing migration shows the app does not start.

**Source:** US-21 · X20 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · [#16](https://github.com/rawinan-soma/as-dashboard/issues/16)

### 5.5 Auditability

#### NFR-10: Keep the audit log append-only

**Requirement.** The app can add audit entries and can never edit or delete them.

**Measure.** The app has no code path that updates or deletes an audit entry. A test that tries it through the app's database access fails.

> Whether the database itself forbids edits, and for whom, is for the Backend Schema to decide (OQ-26 covers the related failure case).

**Source:** S9 · [#13](https://github.com/rawinan-soma/as-dashboard/issues/13) · `GLOSSARY.md` `AuditLog`

### 5.6 Internationalisation and localisation

#### NFR-11: Accept import dates and coordinates in one format

**Requirement.** Import dates are `YYYY-MM-DD` in the Gregorian calendar (ค.ศ.). Coordinates are decimal latitude and longitude in WGS84. Units are fixed per sheet: urine counts at mcg/L, water mg/L, aquatic animals mg/kg wet weight, sediment mg/kg dry weight.

**Measure.** Tests: a Buddhist-era date (for example `2569-03-15`) is refused; a degree-minute coordinate is refused.

> The display language, the display calendar and the timezone are Unknown (OQ-18).

**Source:** US-26, S5 · [#4](https://github.com/rawinan-soma/as-dashboard/issues/4) · [#6](https://github.com/rawinan-soma/as-dashboard/issues/6) · [#12](https://github.com/rawinan-soma/as-dashboard/issues/12)

### 5.7 Maintainability and evolvability

#### NFR-12: Change thresholds and the tile provider by configuration

**Requirement.** The thresholds, the name of each threshold's announcement, and the tile URL live in configuration. Changing them needs a configuration change and a new deployment, and **no code change**. Configuration is checked when the app starts.

**Measure.** A test changes the water threshold in configuration and sees the status of a fixed sample change. A test with an invalid threshold value shows the app refuses to start.

**Source:** US-24, US-25, S14, S15 · [#5](https://github.com/rawinan-soma/as-dashboard/issues/5) · [#11](https://github.com/rawinan-soma/as-dashboard/issues/11) · [#14](https://github.com/rawinan-soma/as-dashboard/issues/14) · [#16](https://github.com/rawinan-soma/as-dashboard/issues/16)

### 5.8 Usability

#### NFR-13: Target computer screens

**Requirement.** The UI is built for computer screens. Mobile phones are not supported now.

**Measure.** End-to-end tests run at a desktop viewport. The minimum screen size is Unknown (OQ-12).

**Source:** S4 · [#1](https://github.com/rawinan-soma/as-dashboard/issues/1) · [#8](https://github.com/rawinan-soma/as-dashboard/issues/8)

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
| **ตัวอย่างสิ่งแวดล้อม** (`EnvironmentalSample`) | One water, aquatic animal or sediment sample from one site on one day. | |
| **จุดเก็บตัวอย่าง** (`SamplingSite`) | A fixed place for one sample type, with code, name and coordinates. | สถานี |
| **สถานะจุดเก็บตัวอย่าง** (`SiteStatus`) | เกินเกณฑ์, ต้องตรวจ inorganic or ไม่เกินเกณฑ์, from the worst sample of the latest date in range. | |
| **จุดที่ไม่มีผลในช่วง** (`no_samples_in_range`) | A site with no samples in the range; hidden by default. | จุดไม่เกิน, จุดว่าง |
| **ชนิดตัวอย่าง** (`SampleMedium`) | `water`, `aquatic_animal` or `sediment`. | |
| **ตะกอนดิน** (`sediment`) | Bottom sediment of surface water only. | ดิน |
| **เกินเกณฑ์** (`exceedsLimit`) | A result at or above its type's one threshold. | อันตราย, ปนเปื้อน |
| **ผลตรวจไม่พบ** (`belowDetection`) | A lab result of "not detected" with no number; counts as not exceeding. | ต่ำกว่า LOD, เป็นศูนย์ |
| **ต้องตรวจ inorganic** (`needsInorganicTest`) | A total arsenic aquatic animal result at or above 2 mg/kg. | สงสัยเกิน, เกินเบื้องต้น |
| **ผู้ได้รับอนุญาต** (`AuthorizedUser`) | A person an admin added by email with real name and agency. | สมาชิก, ผู้สมัคร |
| **ลิงก์ตั้งรหัสผ่าน** (`PasswordSetupLink`) | A one-time, time-limited link an admin issues and sends outside the system. | invite, reset email |
| **ผู้ดู** (`viewer`) | An authorized user who sees every layer and changes nothing. | |
| **ผู้ดูแล** (`admin`) | An authorized user who also imports data and manages users. | |
| **การนำเข้า** (`Import`) | An upload that replaces every sample type in the file. | sync, อัปเดตบางแถว |
| **บันทึกการกระทำของผู้ดูแล** (`AuditLog`) | Append-only record of admin actions. | ประวัติการใช้งาน, access log |

**Terms used here that the glossary does not define:** Operator (the person who runs the server, written ผู้ดูแลเซิร์ฟเวอร์ in the Thai documents; see OQ-09), work owner (เจ้าของงาน), data owner (เจ้าของข้อมูล). These come from the PRD and the issues.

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
| FR-10 | Import an Excel file that replaces whole sample types | US-13, US-26, S5 | `Import` | #6, #12, #16 | TD-03, TD-04, TD-11, TD-12 | SC-06; FL-09 | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples`, `imports` |
| FR-11 | Check every row before importing | US-14, US-26, S5 | `Import` | #4, #6, #12 | TD-10, TD-11 | SC-06; FL-09 | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples` |
| FR-12 | Keep every original import file | US-15, S6 | `Import` | #13, #16 | TD-03, TD-04, TD-12, TD-19 | SC-06; FL-09, FL-10 | `imports` |
| FR-13 | Import an earlier original file again | US-15, S6 | `Import` | #13 | TD-12 | SC-06; FL-10 | `imports` |
| FR-14 | Give each village a status | US-02, S2, S3 | `VillageStatus` | #1, #6, #11 | none | SC-03; FL-03 | `villages`, `village_screenings` |
| FR-15 | Judge each environmental sample against its threshold | US-04, US-05, US-25, S3, S15 | `exceedsLimit`, `belowDetection`, `needsInorganicTest` | #2, #5, #11 | TD-20 | SC-03; FL-03 | `environmental_samples` |
| FR-16 | Give each sampling site a status | US-04, US-05, S3 | `SiteStatus` | #8 | none | SC-03; FL-03 | `sampling_sites`, `environmental_samples` |
| FR-17 | Show four layers on one map | US-01, S1, S4 | | #1, #8 | TD-13 | SC-03; FL-03 | `villages`, `sampling_sites` |
| FR-18 | Choose a date range by month | US-06, S4 | | #8 | TD-15 | SC-03; FL-03 | `village_screenings`, `environmental_samples` |
| FR-19 | List places per sample type, worst first | US-08, S4 | | #8 | none | SC-03; FL-03 | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples` |
| FR-20 | Show a place's history in the side panel | US-03, US-07, S4 | `VillageScreening` | #1, #8 | TD-15 | SC-04; FL-04 | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples` |
| FR-21 | Show sampling sites with no samples in the range | US-10 | `no_samples_in_range` | none | none | SC-03; FL-03 | `sampling_sites` |
| FR-22 | Name each threshold's source in the legend and the detail view | US-09, S15 | `sediment` | #5, #8 | TD-20 | SC-03, SC-04; FL-03, FL-04 | None: configuration (TD-20) |
| FR-23 | Show the base map | S14 | | #14 | TD-13, TD-20 | SC-03; FL-03 | None: configuration (TD-20) |
| FR-24 | Record admin actions in the audit log | US-19, S9 | `AuditLog` | #13 | TD-04 | SC-05, SC-06, SC-07; FL-05 to FL-11 | `imports`, `audit_log` |
| FR-25 | Admins read the audit log in the app | US-19, S9 | `AuditLog` | #13 | none | SC-07, SC-08; FL-11 | `audit_log` |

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
| NFR-11 | Accept import dates and coordinates in one format | US-26, S5 | | #4, #6, #12 | TD-10 | TD-10, TD-11 |
| NFR-12 | Change thresholds and the tile provider by configuration | US-24, US-25, S14, S15 | `exceedsLimit` | #5, #11, #14, #16 | TD-10, TD-13, TD-16, TD-20 | TD-20 |
| NFR-13 | Target computer screens | S4 | | #1, #8 | TD-14 | TD-14 |

#### 6.2.3 Coverage the other way: every PRD item and closed issue lands somewhere

| Item | Subject | Lands in |
|---|---|---|
| US-01 | Four layers on one map, toggled | FR-17 |
| US-02 | Village status | FR-14 |
| US-03 | Village counts | FR-20 |
| US-04 | Site status, needs inorganic test | FR-15, FR-16 |
| US-05 | Not detected looks different | FR-15, FR-16, §3.1 |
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
| US-16 | Add a person, get a link | FR-05 |
| US-17 | Remove at once | FR-03, FR-07 |
| US-18 | Change role, keep last admin | FR-07, FR-08 |
| US-19 | Audit log | FR-24, FR-25 |
| US-20 | Server command for admin | FR-09 |
| US-21 | Manual deploy | NFR-09 |
| US-22 | Nightly backup and tested restore | NFR-08 |
| US-23 | Data deletion checklist | NFR-07 |
| US-24 | Change threshold or tile provider by configuration | NFR-12 |
| US-25 | One fixed threshold per type | FR-15, NFR-12 |
| US-26 | One template with fixed units | FR-10, FR-11, NFR-11 |
| S1 | One map, four layers | FR-17 |
| S2 | Village counts only | FR-14, NFR-05 |
| S3 | Statuses from fixed thresholds | FR-14, FR-15, FR-16 (OQ-06, OQ-10) |
| S4 | Side panel, date filter, history | FR-17, FR-18, FR-19, FR-20, NFR-13 |
| S5 | Excel import replacing per type | FR-10, FR-11, NFR-11 |
| S6 | Keep original import files | FR-12, FR-13 |
| S7 | Email and password, admin-issued links | FR-01, FR-02, FR-03, FR-04, FR-05, FR-06, NFR-01, NFR-02, NFR-03 |
| S8 | Two roles, last admin | FR-03, FR-05, FR-07, FR-08 |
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

*(No number is skipped.)*

### 6.3 Accepted risks

Every item here was **put explicitly, weighed, and adopted. None is an oversight.** Each was accepted in the resolution of a closed issue written by the repo owner. This section is for anyone who wants to "harden" the system: each change reopens the named issue.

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
| **R9** | **Red-green colour-blind users will find the status colours hard to tell apart.** | Medium, accepted. Repo owner, #8. | Shape still shows the sample type (§3.1). ⚠️ **No response for the status itself on record.** |

**Smaller accepted costs, recorded so they are not rediscovered:** markers overlap with no clustering (#8, X16) · the latest date's worst sample hides other samples of that date until the side panel opens (#8) · a user's old password works until a new link is used (#10) · every result is judged by today's thresholds, including older results (#5).

**Retired risks.** None.

### 6.4 Open questions

As of 2026-12-08. OQ-01 to OQ-10 were raised by the PRD and keep their numbers. OQ-11 to OQ-26 were raised by this SRS, OQ-27 to OQ-36 by the TRD, OQ-37 to OQ-44 by the Backend Schema and OQ-45 to OQ-52 by the App Flow. **OQ-06, OQ-07 and OQ-10 are conflicts between the issues and `GLOSSARY.md`**: each blocks the requirement it names (FR-15 and FR-16, FR-24, FR-14 and FR-17). The others do not block building, but each leaves a gap that a developer must not fill by guessing. **This is the single open-question register for the PRD, SRS, TRD, Backend Schema and App Flow.** Other documents cite OQ-nn at the point it affects them.

| ID | Question | Raised in | Owner | Consequence of the answer | Source |
|---|---|---|---|---|---|
| **OQ-01** | What are the success metrics, current values, target values and measurement dates for the three goals? | PRD §3 | Work owner (unnamed) | Gives the goals a pass mark. May add NFRs. | PRD §3 |
| **OQ-02** | What evidence supports the problems in PRD §2 (how results are viewed today, who is affected, impact), what is the impact if not solved, and why now? | PRD §2 | Work owner (unnamed) | Completes PRD §2 and §2.1 here. | PRD §2 |
| **OQ-03** | What is the MoSCoW priority of each user story US-01 to US-26? | PRD §5 | Work owner (unnamed) | Orders the build. No FR changes. | PRD §5 |
| **OQ-04** | What are the milestone dates and the pass criteria for development and the pilot? | PRD §7 | Unnamed | Sets dates for NFR-06 and NFR-08. | PRD §7 |
| **OQ-05** | Who owns the PRD and who approves it? | PRD header | Repo owner | Names approvers for the whole set. | PRD header |
| **OQ-06** | **Conflict.** #5 and #8 define two exceeding levels for sediment (10 to under 33 mg/kg "เกิน", orange; 33 or more "เกินระดับไม่ปลอดภัย", purple). `GLOSSARY.md` `SiteStatus` lists only เกินเกณฑ์, ต้องตรวจ inorganic and ไม่เกินเกณฑ์, and says each type has one threshold. #16's colour tokens list only exceeds, not exceeding and not detected. Is "unsafe level" a separate status? | PRD §6.1 S3; SRS FR-15, FR-16, §3.1 | Work owner (unnamed) | (a) add a sediment status to the glossary, FR-15, FR-16 and the tokens; or (b) keep one exceeding status and show 33 mg/kg only as a colour or note. Changes the site ranking in FR-19. | #5, #8, #16, `GLOSSARY.md` |
| **OQ-07** | **Conflict.** #13 item 8 records server commands in the audit log; `GLOSSARY.md` `AuditLog` lists import, add or remove user, issue link and change role, without server commands. Is FR-09 recorded? | PRD §6.1 S9; SRS FR-09, FR-24 | Unnamed | Adds or removes one audited action, and decides who is the actor of an entry with no signed-in admin. | #13, `GLOSSARY.md` |
| **OQ-08** | When and on what condition do the later phases come: hosting after the pilot, mobile support, export or print of the map, more requirements from the work owner? | PRD §6.3 | Work owner (unnamed) | Each answer may add FRs and change NFR-13 and §2.4. | #1 |
| **OQ-09** | Can the operator, an admin, the work owner and the data owner be the same person? The issues use ผู้ดูแล and ผู้ดูแล map for the person who runs the server, while `GLOSSARY.md` uses ผู้ดูแล for `admin`. | PRD §4; SRS §2.3 | Repo owner | Settles §2.3 and whether "Operator" needs a glossary entry. | #4, #9, #12, #13, `GLOSSARY.md` |
| **OQ-10** | **Conflict.** How do villages show when they have no screening in the range? `GLOSSARY.md` defines `not_screened` and #1 says to keep it apart from not detected; #6 says a village in the list with no result is not shown on the map; `GLOSSARY.md` gives sites a "show sites with no results" option but says nothing like it for villages. | PRD §6.1 S3; SRS FR-14, FR-17 | Work owner (unnamed) | Decides whether `not_screened` villages appear on the map, with what colour, and whether FR-21 covers villages. | #1, #6, `GLOSSARY.md` |
| **OQ-11** | What colour does a site get when its status is not exceeding and the samples of its latest date are partly or wholly ผลตรวจไม่พบ? #8 makes ผลตรวจไม่พบ grey and a site's colour its worst sample, but does not rank grey against green. | SRS FR-16 | Work owner (unnamed) | Decides green or grey in FR-16 and the order in FR-19. | #8 |
| **OQ-12** | What are the performance and capacity targets: rows per import, total rows, number of places, page and import response times, maximum file size, supported browsers, minimum screen size, tile URL template and zoom limits? | SRS §2.4, §3.3, §5.1, NFR-13 | Unnamed | Adds NFRs in §5.1 and limits in FR-11. | none |
| **OQ-13** | How many viewers, admins and operators are there, and how often does each use the system? | SRS §2.3 | Work owner (unnamed) | Fills §2.3. Feeds OQ-12. | none |
| **OQ-14** | Is there a sign-out action? No source mentions one. | SRS FR-01, FR-03 | Unnamed | May add an FR. | none |
| **OQ-15** | Does a role change take effect on the user's next request, as removal does, or at the next sign-in? | SRS FR-03, FR-08 | Unnamed | Decides whether FR-03 reads the role on every request. | #7 |
| **OQ-16** | What does the monthly bar chart count: results of all layers or only layers that are on; one per village screening or one per person screened? | SRS FR-18 | Work owner (unnamed) | Fixes FR-18's post-condition. | #8 |
| **OQ-17** | When the user turns on "show sites with no results in range", are sites with no samples at all shown too? #6 says sites with no results are not shown. | SRS FR-21, FR-11 | Work owner (unnamed) | Fixes FR-21. | #6, `GLOSSARY.md` |
| **OQ-18** | What language does the UI use, which calendar (พ.ศ. or ค.ศ.) does it show dates in, and in which timezone are timestamps stored and shown? | SRS §1.2, §2.4, §3.1, NFR-11 | Work owner (unnamed) | Adds a localisation NFR and fixes the copy rules in §3.1. | none |
| **OQ-19** | May an admin remove or demote their own account while another admin exists? | SRS FR-07, FR-08 | Unnamed | Adds or removes an exception in FR-07 and FR-08. | #7 |
| **OQ-20** | Which checks beyond the template apply on import and on adding a user: coordinate bounds, negative values, future dates, duplicate list rows across files, email format, file size and row limits? | SRS FR-05, FR-11 | Unnamed | Adds checks to FR-05 and FR-11. | #6, #12 |
| **OQ-21** | Does the per-IP limit of 20 in 15 minutes count every sign-in attempt or only failed ones? #10 and #15 say "attempts" without saying which. | SRS FR-04 | Unnamed | Fixes FR-04. | #10, #15 |
| **OQ-22** | Does a failed sign-in say whether the email or the password was wrong? | SRS FR-01 | Unnamed | Fixes FR-01's exception and the copy. | none |
| **OQ-23** | Is a rejected import file kept, or only successful ones? | SRS FR-12 | Unnamed | Changes what FR-12 stores, and whether the audit log records rejected imports. | #13 |
| **OQ-24** | How does an admin import an earlier file again: choose it in the app, or download it and upload it? | SRS FR-13 | Unnamed | Decides whether FR-13 needs a list of stored files and a download. | #13 |
| **OQ-25** | Within one sample type's list, how are places with the same status ordered (by value, by date, or by count for villages)? | SRS FR-19 | Work owner (unnamed) | Fixes FR-19's order. | #8 |
| **OQ-26** | If writing an audit entry fails, is the admin action undone? | SRS FR-24, NFR-10 | Unnamed | Decides whether the action and its entry are one transaction. | #13 |
| **OQ-27** | Who is the tech lead who owns the TRD and approves the TD-nn, who reviews it, and who owns each component? Does the repo owner's closing of #10, #13 and #16 count as that approval? | TRD header, §2, §4 | Repo owner | Moves TD-nn from Proposed to Decided; fills the Owner column | #10, #13, #16 |
| **OQ-28** | Where are statuses computed for a date range, on the server or in the browser, and what does the map page load send: every result of every place, or only what the chosen range needs? No source says. | TRD §1, §2, §6; FR-14 to FR-19 | Unnamed | Decides where the Status judge runs, the shape of the map data, and whether moving the slider calls the server. Depends on data volumes (OQ-12) | none |
| **OQ-29** | What exact versions are used for each library and image (pnpm, Drizzle, ExcelJS, Valibot, d3, Vitest, Playwright, `cloudflared`)? #16 gives major versions only for some, and no lockfile exists. | TRD §3 | Unnamed | Fixed by `pnpm-lock.yaml` and the Compose file when the app is created; §3 then cites them | #16 |
| **OQ-30** | In what form and where does configuration live (environment variables, a file in the image, a file on the LXC), and where do the database password and any tile API key live? | TRD §4 TD-20, §8 | Unnamed | Fixes how a threshold change is deployed (NFR-12) and the secret handling in §8 | #5, #14, #16 |
| **OQ-31** | What happens when the tunnel or Cloudflare is down: any health check, restart policy or notice? | TRD §7 | Operator | May add a Compose restart policy or a check in §11 | #9, #13 |
| **OQ-32** | Which CI platform builds the image, which branches and events trigger it, how images are tagged, and which tag the operator deploys? | TRD §7, §9, §10 | Repo owner | Fixes the pipeline in §10 and how the operator picks a version | #13, #16 |
| **OQ-33** | At what times do the nightly `pg_dump` and `vzdump` run, how is a failed backup noticed, what access protects the backup storage, and is the database volume encrypted at rest? | TRD §7, §8, §9 | Operator | Completes NFR-08's design and the encryption row in §8 | #13 |
| **OQ-34** | Where does development run, and is there a staging environment before production? | TRD §9 | Repo owner | Fills §9 | #9 |
| **OQ-35** | Is any monitoring or alerting needed (app health, backup success, disk space), and how long is the container log kept? | TRD §11 | Operator | May add NFRs and rows in §11 | #13 |
| **OQ-36** | Is there a test coverage target? | TRD §12 | Unnamed | Sets the Unit pass criterion | #16 |
| **OQ-37** | Who owns the Backend Schema as backend lead and reviews it? No source names one. | Backend Schema header | Repo owner | Names the reviewer the overview's gate needs | none |
| **OQ-38** | The server command (FR-09) creates the first admin from an email only (#10), but FR-05 and `GLOSSARY.md` `AuthorizedUser` give every user a real name and an agency. Are `real_name` and `agency` nullable for a command-created admin, does the command also ask for them, or does the admin fill them in later? | Backend Schema §4 `authorized_users`; FR-05, FR-09 | Unnamed | Sets the nullability of two columns and the command's input | #10, `GLOSSARY.md` |
| **OQ-39** | `imports` and `audit_log` copy the acting admin's email, and `audit_log` copies the target user's email, so the records survive when that user is removed (FR-07). Is keeping a removed user's email until the end of the pilot acceptable, or should the records keep something else (for example the real name as well, or no personal data)? | Backend Schema §1, §4, §7 | Work owner (unnamed) | Changes the personal data kept after removal and the retention row in §7 | #13, `GLOSSARY.md` |
| **OQ-40** | The template's free-text `note` columns (and therefore the stored files) can hold anything the data owner types, including names, which NFR-05 forbids. Keep the columns, drop them from the template and the schema, or keep them with a warning in the "อ่านก่อน" sheet? | Backend Schema §4 `village_screenings`, `environmental_samples`, `imports`; NFR-05 | Work owner (unnamed) | May remove two columns and change the template confirmed in #12 | #1, #12 |
| **OQ-41** | When an admin imports an earlier file again (FR-13), does the system store a second copy of the file in a new `imports` row, or record a new import that points to the earlier row without copying it? Should the audit entry say it was a re-import? | Backend Schema §4 `imports`; FR-13, FR-24 | Unnamed | May add a column such as `reimport_of`, and changes how fast the database grows | #13 |
| **OQ-42** | Are expired sessions and expired links that are never presented again deleted by a cleanup job, and when? Without one, those rows stay until the user is removed or the pilot ends. | Backend Schema §4 `sessions`, `password_setup_links`; §7 Retention | Unnamed | May add a scheduled cleanup and a retention period | #10, #15 |
| **OQ-43** | Does the app connect to PostgreSQL with its own database role, apart from the role that runs migrations, so that `UPDATE`, `DELETE` and `TRUNCATE` on `audit_log` can also be revoked? The TRD names no database roles. | Backend Schema §4 `audit_log`; NFR-10; TRD §8 | Operator | Adds a grant layer behind the triggers | #13 |
| **OQ-44** | What is the code name of "not exceeding" (ไม่เกินเกณฑ์) for a sample and for a site? `GLOSSARY.md` names `exceedsLimit`, `needsInorganicTest`, `belowDetection` and `no_samples_in_range`, but gives ไม่เกินเกณฑ์ no code name. | Backend Schema §6; FR-15, FR-16 | Repo owner | Fixes one value of `SiteStatus` and of the sample judgement, used by App Flow §5 and the colour tokens (TD-14) | `GLOSSARY.md` |
| **OQ-45** | What does the side panel show when the selected place's layer is turned off, or the place has no result in the new range? The prototype clears it. | App Flow FL-04, FR-20 | Work owner (unnamed) | Fixes FL-04's branch and what the side panel does (FR-20). | #8 |
| **OQ-46** | Does removing a user or changing a role ask the admin to confirm first? Does an import ask to confirm before it replaces whole sample types? | App Flow FL-07, FL-08, FL-09 | Unnamed | Adds or removes a confirmation step in FL-07, FL-08 and FL-09. | none |
| **OQ-47** | What do the map, the lists and the bar chart show before the first import, or when no place has a result in the chosen range? | App Flow FL-03, §7 | Unnamed | Sets the empty states in App Flow §7. | none |
| **OQ-48** | After a session ends and the user signs in again, do they return to the page they were on, or always to the map (as in the prototype)? | App Flow FL-01 | Unnamed | Fixes where FL-01 ends after sign-in. | #15 |
| **OQ-49** | Does the throttled sign-in message say how long to wait? | App Flow FL-01, FR-04 | Unnamed | Fixes the throttled message in FL-01. | #10, #15 |
| **OQ-50** | TRD §6 has no read (`load`) row for the Users page and the Import page, though both show a list (users; earlier files, by OQ-24). Add them to TRD §6. | App Flow FL-05, FL-09, FL-10, TRD §6 | Tech lead: Unknown (OQ-27) | Answered from the sources in the final pass: TRD §6 now has both `load` rows (Users page from FR-06 to FR-08 and #7; Import page from FR-10 and FR-13). The list of stored files still waits on OQ-24. The tech lead confirms and closes it. | #7 |
| **OQ-51** | In what order are audit log entries shown, and can an admin filter them? | App Flow FL-11, FR-25 | Unnamed | Fixes FL-11 and the Audit log page `load` in TRD §6. | #13 |
| **OQ-52** | How does a site with no samples in the range (`no_samples_in_range`) look on the map when the user chooses to show it? #8 gives it no colour. | App Flow FL-03, FR-21, SRS §3.1 | Work owner (unnamed) | Adds a colour or style to SRS §3.1 and FL-03. | #8, `GLOSSARY.md` |

### 6.5 Dev-cycle asks, restated as a checklist

- [ ] Settle the sediment levels (OQ-06).
- [ ] Settle whether server commands are audited (OQ-07).
- [ ] Settle how unscreened villages show (OQ-10).
- [ ] Settle the grey-versus-green rule for sites (OQ-11).
- [ ] Set the performance and capacity targets (OQ-12).
- [ ] Settle the UI language, calendar and timezone (OQ-18).
- [ ] Confirm the data owner can fill every 8-digit village code (A2).

And, at deployment:

- [ ] The restore test passes before real data goes in (NFR-08).
- [ ] The app publishes no port; only `cloudflared` reaches it (NFR-03).
- [ ] The app server's client-address header and real origin are set (§3.3, #15).
- [ ] At the end of the pilot, every step of the deletion checklist is done and dated (NFR-07).

### 6.6 Things this SRS deliberately does not do

- **It does not choose between the issues and the glossary where they disagree.** OQ-06, OQ-07 and OQ-10 hold those choices for a human.
- **It does not set performance numbers.** No source gives one (OQ-12).
- **It does not describe the import template column by column.** The template (Ref-5) is the source; FR-11 lists only the checks.
- **It does not restate scope, architecture, the data model or screen flows.** Each has one owner (see `00-overview.md`).

### 6.7 Document history

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-08 | **First draft, from PRD v0.1 (Draft), `GLOSSARY.md` and issues #1 to #16.** *Why:* the owner's `complete-document as-dashboard` command. *Added:* FR-01 to FR-25, NFR-01 to NFR-13, OQ-11 to OQ-26, R1 to R9, context and use case diagrams. *Final consistency pass for the document set:* registered OQ-27 to OQ-52 from the TRD, Backend Schema and App Flow; filled the TD, screen and flow, table and "Met by" columns of §6.2; renamed the references R1 to R6 to Ref-1 to Ref-6, so R-n means only an accepted risk; added issue #1 to §6.2.3; aligned the traces of NFR-05 and FR-21; wrote urine values in mcg/L, as `GLOSSARY.md` does. *Corrected:* none. *Declined:* performance NFRs, because no source gives a number (OQ-12). **25 functional requirements, 13 non-functional requirements, 52 open questions, 9 accepted risks, 0 ADRs.** |
