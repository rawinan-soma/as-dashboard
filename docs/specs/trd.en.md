# Technical Requirements Document: Arsenic map dashboard (Dashboard แผนที่สารหนู)

| | |
|---|---|
| **Document owner** | @rawinan-soma, tech lead (OQ-27) |
| **Reviewers** | @rawinan-soma (OQ-27) |
| **Version** | 0.13 |
| **Date** | 2026-12-24 |
| **Status** | Draft |
| **Derived from** | [SRS](srs.en.md) v0.13 (Draft; the owner's `complete-document` command is the go-ahead to derive from a Draft); issues [#9](https://github.com/rawinan-soma/as-dashboard/issues/9), [#10](https://github.com/rawinan-soma/as-dashboard/issues/10), [#13](https://github.com/rawinan-soma/as-dashboard/issues/13), [#14](https://github.com/rawinan-soma/as-dashboard/issues/14), [#15](https://github.com/rawinan-soma/as-dashboard/issues/15), [#16](https://github.com/rawinan-soma/as-dashboard/issues/16), [#57](https://github.com/rawinan-soma/as-dashboard/issues/57), [#64](https://github.com/rawinan-soma/as-dashboard/issues/64), [#65](https://github.com/rawinan-soma/as-dashboard/issues/65); the login prototype on branch `prototype/password-login` (#15) |

> **This document answers "how will we build what the SRS requires".** It adds no requirements. Every design element cites an FR-nn, NFR-nn or interface in the SRS. Where the design work shows something missing or undecided, the question is registered in SRS §6.4 (OQ-27 to OQ-36 were raised by this document). The repo owner has answered them, and each answer is cited as (OQ-nn) at the point it affects.

**This document was written before the code.** The application is now in this repository. Every decision below comes from a closed issue written by the repo owner or from the owner's answer to an open question, and each row cites it. The login prototype (#15) is throwaway code; where this document uses it as evidence, it says "as in the prototype". Terms follow [`GLOSSARY.md`](../../GLOSSARY.md) and SRS §6.1.

## 1. Technical overview

The system is one SvelteKit 2 application on Node 24, written in strict TypeScript, that serves both the pages and the server logic (TD-01, TD-02). It stores everything in PostgreSQL 18, including the original import files, through Drizzle ORM (TD-03, TD-04, TD-12). Sign-in is written in-house: argon2 password hashes, random session and link tokens stored only as hashes, sessions checked on every request, and in-memory throttles keyed by the client IP that Cloudflare supplies (TD-06 to TD-09). Imports are read with ExcelJS and checked with Valibot, and every present sample type is replaced in one database transaction (TD-10 to TD-12). The map is a hand-written Svelte component around Leaflet 1.9, with OpenStreetMap tiles whose URL lives in configuration, as do the thresholds (TD-13, TD-20). The app runs as services of one Docker Compose project in an unprivileged LXC on the operator's Proxmox server, reachable only through Cloudflare Tunnel, deployed by hand from a public GHCR image, and backed up nightly on site (TD-17 to TD-19). Statuses are computed in the browser. The map page loads every result of every place once, and a shared pure Status judge module judges them for the chosen range, so moving the date slider makes no server call (TD-21, OQ-28).

## 2. System architecture

- **Pattern:** a monolith. One SvelteKit application holds the UI and all server logic, with one PostgreSQL database (TD-01). The server code is split into the modules in the table below; they share one process and one database. The Status judge is a pure module that the browser code also imports, and it runs in the browser (TD-21, OQ-28).
- **Architecture diagram:**

![Architecture diagram](diagrams/architecture.png)

*Source: [`diagrams/architecture.drawio`](diagrams/architecture.drawio).*

- **Class diagram:** Not applicable: no source defines classes, and the data model is owned by Backend Schema §1.
- **End-to-end sequences:** sign-in and later requests (FR-01, FR-03, FR-04), and an import (FR-10, FR-11, FR-12, FR-24).

![Sequence: sign in and later requests](diagrams/sequence-sign-in.png)

*Source: [`diagrams/sequence-sign-in.drawio`](diagrams/sequence-sign-in.drawio).*

![Sequence: import an Excel file](diagrams/sequence-import.png)

*Source: [`diagrams/sequence-import.drawio`](diagrams/sequence-import.drawio).*

| Component | Responsibility | Technology | Supports FR / NFR | Owner |
|---|---|---|---|---|
| Browser UI | Pages, layer toggles, date filter, side panel, legend, admin pages. Desktop screens only. | SvelteKit 2, Svelte 5, Tailwind CSS v4, daisyUI 5 (TD-14) | FR-17 to FR-22, FR-25, NFR-13 | @rawinan-soma (OQ-27) |
| Map component | Draws each marker as a circular pin, filled with its status colour and holding a lucide icon for its sample type (OQ-56), and the base map with attribution. No popups, no clustering. | Leaflet 1.9 in a hand-written Svelte component (TD-13) | FR-17, FR-23, C1, CI2, CI3 | @rawinan-soma (OQ-27) |
| Charts | Monthly bar chart with a range brush, and the history chart in the side panel. The bar chart counts results of the layers that are on, and a village screening counts once (OQ-16) | Hand-written SVG with `d3-scale` and `d3-brush` (TD-15) | FR-18, FR-20 | @rawinan-soma (OQ-27) |
| Cloudflare edge | Ends HTTPS, sets `CF-Connecting-IP`, forwards through the tunnel | Cloudflare (TD-17) | CI1, C3, NFR-03 | Operator |
| cloudflared | Carries the tunnel to the app's internal service name | `cloudflared` container in the Compose project (TD-17) | CI1, NFR-03 | Operator |
| Session guard | On every request: reads the session cookie, checks idle and maximum age, checks the user still exists, reads the role, sends anyone without a valid session to sign-in | SvelteKit server hook (as in the prototype) (TD-07) | FR-03, FR-07, FR-25 | @rawinan-soma (OQ-27) |
| Auth module | Sign-in, password setup links, password policy, argon2 hashing, token hashing | In-house code, `@node-rs/argon2` (TD-06) | FR-01, FR-02, FR-06, NFR-01, NFR-02 | @rawinan-soma (OQ-27) |
| Rate limiter | Counts failed sign-ins per (account, IP) and per IP in memory (OQ-21); details in TD-08 | In-house code (TD-08) | FR-04 | @rawinan-soma (OQ-27) |
| User admin | Add and remove users, change roles, issue links, edit a user's real name and agency (FR-26), enforce the last-admin rule. An admin cannot remove or demote their own account; another admin must do it (OQ-19) | SvelteKit form actions, Valibot (TD-10) | FR-05 to FR-08, FR-26 | @rawinan-soma (OQ-27) |
| Admin CLI command | Creates the first admin or a new link for an existing admin; prints the link only to the screen. Takes an email only: the admin's real name and agency stay empty until an admin fills them in (OQ-38, FR-26). Writes no audit entry (OQ-07) | Node script run inside the app container (as in the prototype) (TD-09) | FR-09 | @rawinan-soma (OQ-27) |
| Import service | Reads the `.xlsx`, finds the sheet pairs (fourteen data sheets, two per sample type, #57, #64, #65), checks every row, replaces present sample types and stores the original file in one transaction; lists earlier files for download. Extra checks: coordinates inside Thailand, no negative value, no future date, no duplicate code within a file, and the file size and row limits (OQ-20, OQ-12). A rejected file is neither stored nor logged (OQ-23). To import an earlier file again, the admin downloads it and uploads it as a new import (OQ-24, OQ-41) | ExcelJS, Valibot, Drizzle ORM (TD-10, TD-11, TD-12) | FR-10 to FR-13, NFR-11 | @rawinan-soma (OQ-27) |
| Status judge | Judges samples, sites and villages against the configured thresholds for a date range. Rules: water sources, waterworks systems (ระบบประปา) and drinking water (น้ำดื่ม) are each judged by their own threshold entry (#57, #64); an agricultural produce sample (ผลิตผลทางการเกษตร) is judged by the limit of its own produce group (#65); sediment has one limit (OQ-06); a `not_screened` village is not drawn on the map (OQ-10); a not-detected result counts as `withinLimit` (OQ-11, OQ-44); places with the same status are listed newest date first (OQ-25) | Pure TypeScript module shared by server and browser code (TD-02, TD-21), covered by unit tests at every edge case (TD-16, OQ-36); runs in the browser (OQ-28) | FR-14, FR-15, FR-16, FR-19 | @rawinan-soma (OQ-27) |
| Map data loader | Sends the browser every place and every result of every sample type once, when the map page loads; the browser filters by range and layer. A site with no result at all is not shown, even with FR-21 on (OQ-17) | SvelteKit server `load` function (TD-21, OQ-28) | FR-17 to FR-21 | @rawinan-soma (OQ-27) |
| Audit writer | Appends one entry per admin action; has no update or delete path. Writes in the same transaction as the action; if the entry fails, the action is rolled back (OQ-26) | Drizzle ORM (TD-04) | FR-24, FR-25, NFR-10 | @rawinan-soma (OQ-27) |
| Config loader | Reads and checks the threshold of each of the seven sample types, one per produce group for agricultural produce (#65), announcement names and the tile URL from a configuration file built into the image (OQ-30) when the app starts; refuses to start on an invalid value | Valibot (TD-10, TD-20) | FR-15, FR-22, FR-23, NFR-12 | @rawinan-soma (OQ-27) |
| migrate | Applies committed SQL migrations before the app starts; the app does not start if it fails | One-shot Compose service, drizzle-kit migrations (TD-05) | NFR-09 | @rawinan-soma (OQ-27) |
| PostgreSQL 18 | Stores sample data, users, sessions, links, original files and the audit log | PostgreSQL 18 container (TD-03) | FR-10, FR-12, FR-24, NFR-01, NFR-05, NFR-08, NFR-10 | Operator |

## 3. Technology stack

Issue #16 gives the major version of most technologies. This section does not repeat exact versions. Once the application is created, `pnpm-lock.yaml` and the full image tags in the Compose file are the source of truth (OQ-29).

| Layer | Technology and version | Why chosen | Requirement that depends on it |
|---|---|---|---|
| Language | TypeScript, strict mode (#16) | Decided in #16 (TD-02) | All FRs |
| Runtime | Node 24 LTS, image `node:24-slim` (#16) | Decided in #16 (TD-02) | NFR-09 |
| Package manager and lint | pnpm, pinned with `packageManager` and `engines`; ESLint, Prettier, `eslint-plugin-svelte` as `sv create` sets them up (#16). Exact pnpm version: `packageManager` (OQ-29) | Decided in #16 (TD-02) | none directly |
| Frontend and server framework | SvelteKit 2 with Svelte 5 and `@sveltejs/adapter-node` (#16). The prototype used `@sveltejs/kit` ^2.20.0, `svelte` ^5.20.0, `@sveltejs/adapter-node` ^5.2.0 (`prototype-login/package.json`, #15) | Decided before #16 (TD-01) | FR-01 to FR-25 |
| Map | Leaflet 1.9 (#16); the map prototype (#8) loaded 1.9.4 | One small library, already used in the prototype (TD-13) | FR-17, FR-23 |
| UI styling | Tailwind CSS v4, daisyUI 5 (#16) | Decided in #16 (TD-14) | §3.1 of the SRS, NFR-13 |
| Icons | `lucide` icon data, drawn into the marker SVG (OQ-56). Exact version: the lockfile (OQ-29) | One icon set for map markers and the side panel. Leaflet markers take an HTML string, so the icons are SVG data, not components (TD-14) | §3.1 of the SRS, FR-17 |
| Charts | `d3-scale`, `d3-brush`, hand-written SVG (#16). Exact versions: the lockfile (OQ-29) | Decided in #16 (TD-15) | FR-18, FR-20 |
| Database | PostgreSQL 18 (#16), own container (#13) | Chosen over SQLite in #13 (TD-03) | FR-10, FR-12, NFR-08 |
| Database access | Drizzle ORM on the `postgres` (postgres.js) driver; drizzle-kit for SQL migrations (#16). The prototype used `postgres` ^3.4.5. Exact Drizzle versions: the lockfile (OQ-29) | Decided in #16 (TD-04) | FR-10, FR-12, NFR-09 |
| Validation | Valibot (#16). Exact version: the lockfile (OQ-29) | One library for import rows, form actions and configuration (TD-10) | FR-05, FR-11, NFR-11, NFR-12 |
| Excel reading | ExcelJS (#16). Exact version: the lockfile (OQ-29) | Chosen over SheetJS (TD-11) | FR-10, FR-11 |
| Password hashing | `@node-rs/argon2` (#16); the prototype used ^2.0.2 | Decided in #10 and #16 (TD-06) | NFR-01 |
| Infra / Hosting | Docker Compose in an unprivileged LXC (`nesting=1`, `keyctl=1`) on the operator's Proxmox server (#13); Cloudflare Tunnel (#9). `cloudflared` image: full tag in the Compose file (OQ-29) | Decided in #9 and #13 (TD-17) | NFR-03, CI1, C3 |
| Container registry | GHCR, public image (#13) | Decided in #13 (TD-18) | NFR-04, NFR-09 |
| Auth | In-house, following Lucia's guidance (the Copenhagen Book) (#10) | Decided in #10 (TD-06) | FR-01 to FR-04, NFR-01, NFR-02 |
| Tests | Vitest, Playwright, PostgreSQL service container in CI (#16). Exact versions: the lockfile (OQ-29) | Decided in #16 (TD-16) | §12 |

> ⚠️ **Do not use SheetJS from npm.** The version published on npm is stuck at a release with a CVE (#16). Use ExcelJS.

> ⚠️ **`adapter-node` must be told about the tunnel.** Set `ADDRESS_HEADER=cf-connecting-ip`, and set `ORIGIN=https://<real domain>` (or `PROTOCOL_HEADER=x-forwarded-proto` with `HOST_HEADER=host`). Without them, SvelteKit rejects form posts as cross-site and the rate limits see the wrong address (#15). The real domain comes only from the operator.

> ⚠️ **The prototype's `/debug/*` routes and fake clock must not ship** (#15).

> ⚠️ **The prototype ran PostgreSQL 17; the product uses 18** (#16). A PostgreSQL major upgrade is a "major change" that needs a new restore test (#13, NFR-08).

## 4. Technical decisions

Every decision below was made by the repo owner, in a closed issue or in an answer to an open question. @rawinan-soma, the tech lead, counts the owner's closing of the issues as approval, so each row is **Decided** (OQ-27). A decision that this document proposes without such a source stays Proposed until the tech lead approves it. Where an issue records no alternative, the Options column says so; this document does not invent alternatives. The Date is the day (UTC) the last issue that settled the decision was closed, or 2026-12-09 where an answered open question completed it.

| ID | Decision | Options considered | Choice and reason | Requirements affected | Date | Status |
|---|---|---|---|---|---|---|
| TD-01 | Application shape | Not recorded: SvelteKit was agreed before #16 | One SvelteKit 2 + Svelte 5 application with `adapter-node` serves the UI and the server logic, as one process (#16). Accepted cost: the in-memory rate limiter (TD-08) works only while one app process runs; a second process would split the counts. | All FRs, FR-04 | 2026-12-08 | Decided |
| TD-02 | Language, runtime, tooling | Not recorded | TypeScript strict, Node 24 LTS on `node:24-slim`, pnpm pinned with `packageManager` and `engines`, ESLint + Prettier + `eslint-plugin-svelte` (#16). Accepted cost: none recorded. | All FRs | 2026-12-08 | Decided |
| TD-03 | Database engine | PostgreSQL; SQLite (#13) | PostgreSQL in its own Compose container (#13), version 18 (#16). Accepted cost: one more container to run and back up; none other recorded. | FR-10, FR-12, NFR-08 | 2026-12-08 | Decided |
| TD-04 | Database access and migrations | Not recorded | Drizzle ORM on postgres.js, the same driver as the prototype. The schema is written in TypeScript; drizzle-kit generates SQL migration files that are reviewed and committed to git (#16). Accepted cost: none recorded. | FR-10, FR-12, FR-24, NFR-09, NFR-10 | 2026-12-08 | Decided |
| TD-05 | How migrations run | Not recorded | A one-shot `migrate` service in Compose runs before the app (`depends_on: service_completed_successfully`). If a migration fails, the app does not start. The operator runs `pg_dump` by hand before an upgrade that has a migration (#16). Accepted cost: the manual dump depends on the operator remembering it. | NFR-09 | 2026-12-08 | Decided |
| TD-06 | Authentication | Google login (#3, dropped in #9); Better Auth (#10); in-house (#10) | In-house, following Lucia's guidance. Passwords hashed with argon2 (`@node-rs/argon2`); session tokens and link tokens are random and stored only as hashes (#10, #16). Reason: no sign-up, no email and admin-issued links do not match Better Auth's usual flow, and only one security dependency then needs patches (#10). Accepted cost: the project writes and maintains its own tests and rate limits (R5). | FR-01, FR-02, FR-05, FR-06, NFR-01, NFR-02 | 2026-12-08 | Decided |
| TD-07 | Sessions | Not recorded | Sessions stored in the database by token hash with creation and last-seen times (stored as UTC `timestamptz` and shown in Asia/Bangkok time, OQ-18), checked in a server hook on every request with a join to the user, so a removed user has no session at once; idle limit 8 hours, maximum age 7 days (#10, as tested in the prototype, #15). The prototype set the cookie `httpOnly`, `sameSite=lax`, with a maximum age of 7 days. Accepted cost: one database read and one write per request. The role is read on every request too, so a role change takes effect on the user's next request (OQ-15). | FR-03, FR-07, NFR-01 | 2026-12-09 | Decided |
| TD-08 | Sign-in throttling | Count per account (#10); count per (account, IP) (#15) | In memory: 5 failures in 15 minutes for one (account, IP) pair blocks that pair for 15 minutes; 20 failed sign-ins in 15 minutes from one IP blocks that IP for 15 minutes (#10, #15, #44). Attempts from one IP run one after another; at most 10 wait behind the one in progress, and one that waits 30 seconds for its turn is refused. Both refusals are the throttled refusal with a wait of 1 minute, before the password check and with no failure counted (#45). The IP comes from `CF-Connecting-IP` through `ADDRESS_HEADER`. The pair count, the per-IP count and the queue count an IPv6 address as its /64 network, and an IPv4 address or an IPv4-mapped IPv6 address (`::ffff:a.b.c.d`) as that IPv4 address (#46). Reason: a per-account count lets anyone lock an owner out (#15). Accepted cost: counts reset on restart (R3); many IPs can guess one account more often (R4); see TD-01 on one process. The per-IP count counts failed sign-ins only (OQ-21). | FR-04, C3 | 2026-12-10 | Decided |
| TD-09 | First admin | Environment variable `INITIAL_ADMIN_EMAIL` (#7); server command (#10) | A command run inside the app container with one email; it creates the first admin or a new link for an existing admin, refuses other emails, and prints the link to the screen only (#10, #15). Reason: whoever can run it already has database access, so an environment variable adds no security (#10). Accepted cost: the operator needs shell access to the container. | FR-09 | 2026-12-08 | Decided |
| TD-10 | Validation | Not recorded | Valibot checks import rows, form action input, and environment and configuration values including thresholds (#16). Accepted cost: none recorded. | FR-05, FR-11, NFR-11, NFR-12 | 2026-12-08 | Decided |
| TD-11 | Reading `.xlsx` | SheetJS; ExcelJS (#16) | ExcelJS, then each row is checked with Valibot. Reason: the SheetJS version on npm is stuck at a release with a CVE (#16). Accepted cost: none recorded. | FR-10, FR-11 | 2026-12-08 | Decided |
| TD-12 | Storing original import files | Not recorded | As `bytea` in PostgreSQL, in the same transaction as the data replacement. Reason: file and data cannot drift apart, `pg_dump` covers the files, and the files go with the database at the end of the pilot (#16). Accepted cost: the database and its dumps grow with every import; one file is at most 10 MB and 50,000 rows (OQ-12). | FR-10, FR-12, FR-13, NFR-07, NFR-08 | 2026-12-09 | Decided |
| TD-13 | Map library and base map | Leaflet with a wrapper library, or a hand-written component (#16); OSM tiles, or CARTO Positron as fallback (#14) | Leaflet 1.9, as in the prototype, in a hand-written Svelte component without a wrapper library (#16). Standard OSM tiles, URL in configuration, CARTO Positron as the fallback, zoom levels 5 to 18 (#14, OQ-12). Accepted cost: OSM has no SLA and its colours make markers stand out less (R8). | FR-17, FR-23, C1, CI2, CI3, NFR-12 | 2026-12-08 | Decided |
| TD-14 | UI styling | Not recorded | Tailwind CSS v4 + daisyUI 5, with the status colours as tokens (#16). #16 names three status tokens (exceeds, not exceeding, not detected), and #8 names six colours. Sediment has one limit, so #8's purple level is gone (OQ-06). A not-detected result counts as within limit and shows green, so #8's grey for not detected is gone too (OQ-11). Grey remains only as the outline of a hollow `no_samples_in_range` marker (OQ-52). Sample-type icons come from lucide, inside a status-coloured circular pin (OQ-56). The token list follows SRS §3.1. The UI is in Thai only and shows dates in the Buddhist era (พ.ศ.) (OQ-18). Accepted cost: none recorded. | SRS §3.1, NFR-13 | 2026-12-09 | Decided |
| TD-15 | Charts | Not recorded | Hand-written SVG with `d3-scale` and `d3-brush` for the monthly bar chart with a selectable range and the history chart (#16). Accepted cost: none recorded. | FR-18, FR-20 | 2026-12-08 | Decided |
| TD-16 | Test levels | Not recorded | Vitest for pure logic (thresholds, row parsing); integration tests of import, auth and rate limits against a real PostgreSQL (a CI service container, no mocks); Playwright for a few end-to-end flows (sign-in, admin import, map loads). CI runs `svelte-check`, lint, tests and the image build (#16) on GitHub Actions (OQ-32). No coverage percentage is set: every testable FR and NFR has at least one test, and the Status judge, the import checks and auth are tested at every edge case (OQ-36). Accepted cost: CI needs a PostgreSQL service. | §12, NFR-01, NFR-02, NFR-09, NFR-10, NFR-12 | 2026-12-09 | Decided |
| TD-17 | Hosting and the route from the internet | Opening a router port; Cloudflare Tunnel (#9) | An unprivileged LXC on the operator's Proxmox with Docker Compose; `cloudflared` is a service in the same Compose project and points to the app's internal service name; the app publishes no port; the tunnel token lives in `.env` on the LXC (#9, #13, #15). Every long-running Compose service has `restart: unless-stopped` and a healthcheck. The one-shot `migrate` service has neither: it exits once the migrations are applied, and `app` starts only after it exits with 0 (#30). Nothing sends an alert (OQ-31). Accepted cost: Cloudflare ends TLS and can read the traffic (R1); there is no route without Cloudflare, so a Cloudflare outage takes the app offline, a risk the owner accepts (OQ-31). | NFR-03, CI1, C3 | 2026-12-09 | Decided |
| TD-18 | Build and deploy | Not recorded beyond "no automatic update" (#13) | On each push to `main` whose tests pass, GitHub Actions builds the image and pushes it to the repository's GHCR as a public image tagged `sha-<short commit>`, with no data or secret. The operator writes that tag in the Compose file and runs `docker compose pull && docker compose up -d` on the LXC by hand. GitHub holds no key to the server (#13, OQ-32). Accepted cost: every deploy needs the operator. | NFR-04, NFR-09 | 2026-12-09 | Decided |
| TD-19 | Backup | Not recorded beyond on-site only (#13) | A cron job in the LXC runs `pg_dump` to a volume before the nightly `vzdump` snapshot of the LXC; snapshots go to on-site storage, 7 kept, not encrypted (#13). `pg_dump` runs at 02:00 and `vzdump` at 03:00 Thai time; the operator checks the backup logs and snapshots weekly; only root on the Proxmox host can reach the backup storage (OQ-33). Accepted cost: losing the home or the backup disk loses the data (R6). | NFR-08, FR-12 | 2026-12-09 | Decided |
| TD-20 | Thresholds and tile URL in configuration | A page for admins to edit thresholds (X11); configuration (#5) | Thresholds, the name of each threshold's announcement, and the tile URL live in configuration, are checked with Valibot when the app starts, and change only with a new deployment (#5, #14, #16). Each sample type has its own entry. Water sources, waterworks systems (ระบบประปา) and drinking water (น้ำดื่ม) are separate entries although all three are 0.01 mg/L, because each cites its own announcement and any of them may change alone (#57, #64). Agricultural produce (ผลิตผลทางการเกษตร) has one entry with a limit and an arsenic form for each of its three produce groups, because one announcement sets all three (#65). Accepted cost: a threshold change needs the operator. The configuration is a file in the repository, built into the image; it holds no secret (OQ-30). | FR-15, FR-22, FR-23, NFR-12 | 2026-12-09 | Decided |
| TD-21 | Where statuses are computed | Server or browser; send every result or only what the range needs (OQ-28) | The map page `load` sends every result of every place once. The Status judge is a pure TypeScript module shared by server and browser code. It runs in the browser for the chosen range and layers, so moving the date slider makes no server call (OQ-28). Accepted cost: not recorded. | FR-14 to FR-21, NFR-12 | 2026-12-09 | Decided |

## 5. How each NFR is met

| NFR | Design approach | Component | Proof (per the Measure in the SRS) |
|---|---|---|---|
| NFR-01 Store no secret in readable form | argon2 password hashes; random session and link tokens stored only as hashes (TD-06, TD-07) | Auth module, Session guard, PostgreSQL 18 | Query over stored users, sessions and links finds no plaintext; integration test that signs in with a token read from storage fails (§12) |
| NFR-02 Enforce the password policy | Length check of at least 12 and a built-in list of common passwords inside the app; no outside call (TD-06) | Auth module | Unit tests at 11 and 12 characters and with a listed password; the same test with outbound network blocked (§12) |
| NFR-03 Reach the app only through the tunnel | No `ports:` entry for the app in the Compose file; only `cloudflared` reaches it on the Compose network (TD-17) | cloudflared, app | Review of the Compose file; a connection from another LAN machine to the host fails |
| NFR-04 Keep real data and secrets out of the repository and the image | Image built in CI from the public repository only; secrets only in `.env` on the LXC; fixtures and tests use made-up data (TD-18) | CI, GHCR | Review of image layers and repository; `.env` in `.gitignore` |
| NFR-05 Store no data about individuals | The import reads only the template's per-village counts; the schema has no per-person column (Backend Schema §7) | Import service, PostgreSQL 18 | Backend Schema review; the import template has no per-person column |
| NFR-06 Use made-up data until the pilot | Development and CI use made-up data; real data only after the first restore test (§9) | Operations | Restore test date recorded before the first real import in the audit log |
| NFR-07 Delete all real data at the end of the pilot or a move | Original files live in the database (TD-12), so destroying the LXC, its volumes and its snapshots removes them too; the operator follows the five-step checklist | Operations | Checklist ticked and dated; storage lists no snapshot of the LXC |
| NFR-08 Back up nightly and prove the restore | `pg_dump` to a volume before the nightly `vzdump`; 7 snapshots on site; restore test in a temporary LXC with a new ID (TD-19) | cron, vzdump, on-site storage | 7 snapshots present; each restore test dated, with sign-in working, the map showing data and the original files present |
| NFR-09 Deploy only by hand | Manual `docker compose pull && up -d`; no deploy key or webhook; `migrate` service gates the app start (TD-05, TD-18) | migrate, GHCR | No deploy key, webhook or auto-update job on the server; a test with a failing migration shows the app does not start |
| NFR-10 Keep the audit log append-only | The Audit writer exposes only an insert; no update or delete code path. The database also forbids it: triggers, and an app database role with only `SELECT` and `INSERT` on `audit_log` (§8, Backend Schema §4, OQ-43). The entry and the action share one transaction (OQ-26) | Audit writer, PostgreSQL 18 | Code review finds no update or delete; an integration test that tries it through the app's database access fails |
| NFR-11 Accept import dates and coordinates in one format | Valibot schemas per sheet: `YYYY-MM-DD` Gregorian dates, decimal WGS84 coordinates, units fixed per sheet (TD-10, TD-11) | Import service | Tests: `2569-03-15` refused; a degree-minute coordinate refused |
| NFR-12 Change thresholds and the tile provider by configuration | Config loader reads thresholds, announcement names and tile URL; checks them at start; refuses to start on an invalid value (TD-20) | Config loader, Status judge, Map component | Test: change the water threshold and see a fixed sample's status change; test: an invalid threshold stops the app from starting |
| NFR-13 Target computer screens | Layout for desktop screens only (TD-14) | Browser UI | Playwright runs at a viewport 1280 px wide, the minimum width (OQ-12) |
| NFR-14 Show the map within 3 seconds | The map page load sends every place and result once; the browser judges statuses, so the slider and layers make no request (TD-21) | Map data loader, Browser UI | Playwright times the map page load against 3 s with the pilot row limit of made-up data (OQ-12) |
| NFR-15 Finish an import within 60 seconds | ExcelJS read, Valibot checks and one transaction per import, file at most 10 MB and 50,000 rows (TD-10 to TD-12) | Import service | Playwright times `check` and `import` of a file at the row limit, each against 60 s (OQ-12, OQ-53) |
| NFR-16 Thai UI, Buddhist-era dates, Bangkok time | Thai copy only; dates shown with Buddhist-era years; timestamps stored as UTC and shown in Asia/Bangkok (TD-14) | Browser UI | Unit tests on the date formatter: UTC 2026-12-08T17:30Z shows as 9 ธ.ค. 2569 00:30 (OQ-18) |

The pilot targets come from OQ-12 (SRS §5.1): the map loads within 3 seconds, an import finishes within 60 seconds, a file is at most 10 MB and 50,000 rows, the browsers are the latest Chrome and Firefox, and screens are at least 1280 px wide. The map target rests on one `load` that sends every result, with statuses judged in the browser (TD-21). The import target rests on one transaction (TD-12). §12 checks both times.

## 6. API design

- **Style:** SvelteKit server `load` functions for reads and form actions for changes, as in the prototype (#15); #16 names form actions as one place Valibot checks input. No source asks for a separate or versioned public API, so none is designed.
- **Spec:** no OpenAPI file, because there is no public API. **Error format:** form actions return field errors to the page with SvelteKit `fail()`, as in the prototype; import errors list every sheet, row and column (FR-11). **Pagination:** only the audit log page is paged: 50 entries a page, newest first, no filters (OQ-51).
- **Routes:** route paths are owned by App Flow §3. `/login` and `/setup/[token]` come from the prototype (#15); the other paths below are the ones App Flow §3 sets, cited with their screen ID. The `load` rows of the Users and Import pages follow from FR-06 to FR-08 (the admin chooses a user) and #7 (admins manage the list); the Import page list also follows from OQ-24 and OQ-50.

| Method | Endpoint | Description | Auth / Role | Request | Response | FR |
|---|---|---|---|---|---|---|
| GET, POST (form action) | `/login` (as in the prototype) | Show sign-in; check throttles and password; create a session | None (public) | Email, password | Session cookie and redirect; or refusal (FR-01, FR-04). A wrong email and a wrong password get the same message, "อีเมลหรือรหัสผ่านไม่ถูกต้อง" (OQ-22); a blocked sign-in gives the wait in minutes (OQ-49) | FR-01, FR-04 |
| GET, POST (form action) | `/setup/[token]` (as in the prototype) | Check the link; set a password; use up the link; end other sessions | Holder of a password setup link | New password | Password set; or refusal (NFR-02) | FR-02 |
| Every request | Server hook | Check session, user and role | Any | Session cookie | Continue; or redirect to sign-in | FR-03 |
| GET (`load`) | Map page `/` (App Flow SC-03) | Every place and every result, once (TD-21) | Viewer, Admin | none: the range and layers stay in the browser (X17) | All places and results; the browser judges statuses for the range, and moving the slider makes no server call (OQ-28) | FR-14 to FR-19, FR-21, FR-22 |
| none (browser) | Place history, inside the map page (App Flow SC-04 has no path of its own) | Every result of one place, taken from the map page data; no request (OQ-28) | Viewer, Admin | Place | History for the chart and table | FR-20 |
| GET (`load`) | Users page `/admin/users` (App Flow SC-05) | List the authorized users so the admin can choose one | Admin | none | Each user's email, real name, agency (empty until an admin fills them in, OQ-38) and role, and whether the user has set a password yet (a yes/no from `password_hash IS NULL`, OQ-55); never a link or a password hash | FR-05 to FR-08, FR-26 |
| POST (form action) | Users page `/admin/users` (App Flow SC-05) | Add a user and return the new link | Admin | Email, real name, agency, role | Link shown to the admin; audit entry | FR-05, FR-24 |
| POST (form action) | Users page `/admin/users` (App Flow SC-05) | Issue a new link | Admin | User | Link shown to the admin; audit entry | FR-06, FR-24 |
| POST (form action) | Users page `/admin/users` (App Flow SC-05) | Remove a user | Admin | User | User, sessions and links removed; audit entry. Refused for the admin's own account (OQ-19) | FR-07, FR-24 |
| POST (form action) | Users page `/admin/users` (App Flow SC-05) | Change a role | Admin | User, role | Role stored; audit entry; takes effect on the user's next request (OQ-15). Refused for the admin's own account (OQ-19) | FR-08, FR-24 |
| POST (form action) | Users page `/admin/users` (App Flow SC-05) | Edit a user's real name and agency | Admin | User, real name, agency | Stored; no audit entry, because FR-24 does not list this action | FR-26 |
| GET (`load`) | Import page `/admin/import` (App Flow SC-06) | Show the upload form and the list of earlier imported files, each with a download action (OQ-24, OQ-50) | Admin | none | The form; each stored import's file name, admin email and time, never the file content | FR-10, FR-12, FR-13 |
| POST (form action) | Import page `/admin/import` (App Flow SC-06) | Upload a `.xlsx`, check it, and import it once the admin confirms the sample types and the number of rows to be replaced (OQ-46). A `check` action writes nothing and returns that summary: for each sample type in the file, the rows in the dashboard now and the rows in the file. The `import` action receives the same file again and checks it again before it writes, so the server never holds an unconfirmed file (OQ-23, OQ-53) | Admin | `.xlsx` file | The summary to confirm, then success; or every error with sheet, row and column. A rejected file is not stored and not logged (OQ-23) | FR-10, FR-11, FR-12, FR-24 |
| GET | File download from the Import page (path proposed here: `/admin/import/[id]`; App Flow §3 owns paths) | Download an earlier import's original file. To import it again, the admin uploads it like any other file (OQ-24, OQ-41) | Admin | Import | The original `.xlsx`, byte for byte | FR-12, FR-13 |
| GET (`load`) | Audit log page `/admin/audit` (App Flow SC-07) | List audit entries, newest first, 50 a page, no filters (OQ-51) | Admin | Page number | Entries | FR-25 |
| CLI | Admin CLI command, run inside the app container | Create the first admin or a new admin link | Operator (shell in the container) | One email | Link printed to the screen, not logged; no audit entry (OQ-07) | FR-09 |

There is no sign-out action. A session ends only at its idle limit or maximum age, and PRD X25 lists sign-out among the things the product will not do (OQ-14).

## 7. Integration implementation

The contract for each interface is in SRS §3.3. This section covers implementation only.

| Interface (SRS §3.3) | Mechanism | Authentication | Retry / error handling | Frequency | Contact |
|---|---|---|---|---|---|
| Cloudflare Tunnel (`cloudflared`) | `cloudflared` service in the Compose project forwards to the app's internal service name. The app reads the client IP with `ADDRESS_HEADER=cf-connecting-ip` and knows its origin through `ORIGIN` (#15) | Tunnel token in `.env` on the LXC (#13) | Every Compose service has `restart: unless-stopped` and a healthcheck. No alert is sent. A Cloudflare outage is an accepted risk (OQ-31) | Every user request | Operator |
| Map tile provider | The browser loads tiles straight from the configured URL through Leaflet; the app sends no `Referrer-Policy: no-referrer` (`strict-origin-when-cross-origin` is allowed); no prefetch, no offline storage (#14) | None for OSM; CARTO Positron needs a free API key (#14), stored in `.env` on the LXC (OQ-30) | No automatic switch. The operator changes the URL and deploys again (FR-23, NFR-12) | On every map view | Operator |
| GHCR | GitHub Actions pushes a public image tagged `sha-<short commit>`; the operator writes the tag in the Compose file and pulls it with `docker compose pull` (#13, OQ-32) | Pull needs none (public image); push credentials live in GitHub Actions (OQ-32) | The operator retries by hand | Each deploy | Operator |
| On-site backup storage | `pg_dump` by cron in the LXC to a volume, then the nightly `vzdump` snapshot to on-site storage, 7 kept (#13) | Only root on the Proxmox host can reach the storage (OQ-33) | No alert; the operator checks the backup logs and snapshots weekly (OQ-33) | Nightly: `pg_dump` at 02:00, `vzdump` at 03:00 Thai time (OQ-33) | Operator |
| Import file (`.xlsx`) | Upload through a form action; read with ExcelJS; checked with Valibot; one transaction (TD-10 to TD-12) | Admin session (FR-03) | Any error: the whole file is refused and every error shown; the refused file is not stored and not logged (OQ-23); any database failure rolls back (FR-10, FR-11) | When an admin imports | Admin |

## 8. Security design

| Topic | Design | NFR |
|---|---|---|
| Authentication | Email and password; argon2 hashes; one-time password setup links valid 72 hours, one active link per user; no 2FA (X13) (TD-06). Sessions by random token stored as a hash, idle 8 hours, maximum 7 days (TD-07). Throttles count failed sign-ins per (account, IP) and per IP (TD-08, OQ-21) | NFR-01, NFR-02 |
| Authorization | Two roles, `viewer` and `admin`. The Session guard checks the session and user on every request; admin `load` functions and form actions check the role on the server, not only in the UI. Last-admin rule enforced in User admin (FR-07, FR-08). The role is read on every request, so a role change takes effect at once (OQ-15). An admin cannot remove or demote their own account (OQ-19) | none: FR-03, FR-07, FR-08, FR-25 |
| Cross-site requests | SvelteKit's origin check on form posts, made to work behind the tunnel with `ORIGIN` or the protocol and host headers (#15). Session cookie `httpOnly`, `sameSite=lax` in the prototype (TD-07) | none: FR-01, FR-02, SRS §3.3 |
| Client IP trust | The IP is taken from `CF-Connecting-IP` only; this is safe because the app publishes no port and Cloudflare edge rejects a client-set value (C3, A4, TD-17) | NFR-03 |
| Secret management | The tunnel token, the database passwords and the CARTO key if used live in `.env` on the LXC with mode 600 (`chmod 600`), not in git; the app reads them as environment variables (#13, OQ-30). The image holds no secret (#13). Thresholds and the tile URL are not secret: they are in a configuration file in the repository, built into the image (OQ-30) | NFR-04 |
| Encryption | In transit: HTTPS from the browser to Cloudflare, which ends TLS (R1); from Cloudflare to `cloudflared` through the tunnel; inside the Compose network, plain HTTP as in the prototype. At rest: backups are not encrypted (R6, X21). The database volume is not encrypted at rest, a risk the owner accepts (OQ-33) | NFR-03, NFR-08 |
| Database roles | Two PostgreSQL roles. The `migrate` service connects as the role that owns the schema. The app connects as its own role, which has only `SELECT` and `INSERT` on `audit_log`; `UPDATE`, `DELETE` and `TRUNCATE` on it are revoked. The `audit_log` triggers stay as a second guard (Backend Schema §4, §7; OQ-43) | NFR-10 |
| Logging of secrets | The admin CLI prints the link to the screen and writes it to no log (FR-09) | NFR-01 |

Column-level personal data protection and row-level access are in Backend Schema §7.

## 9. Environments and deployment

| Environment | Purpose | Host | Data used |
|---|---|---|---|
| Dev | Development | The developer's own machine, with Docker Compose (OQ-34) | Made-up data only (#9, NFR-06) |
| CI | Checks and image build | GitHub Actions, with a PostgreSQL service container (#16, OQ-32) | Made-up data only (NFR-04) |
| Restore test | Prove a backup restores (NFR-08) | A temporary LXC with a new ID on the same Proxmox host, removed after the test (#13) | A copy of the backup, real data once the pilot runs |
| Production (pilot) | Live use during the pilot | A new unprivileged LXC on the operator's private Proxmox server, behind Cloudflare Tunnel on the operator's domain (#9, #13). The domain comes only from the operator | Real data, only after the first restore test passes (NFR-06) |
| After the pilot | Decided at the review after the pilot (OQ-08) | Decided at that review (OQ-08) | Decided at that review (OQ-08) |

There is no staging environment (OQ-34).

- **Deployment diagram:**

![Deployment diagram](diagrams/deployment.png)

*Source: [`diagrams/deployment.drawio`](diagrams/deployment.drawio).*

- **Backup and restore:** a cron job in the LXC runs `pg_dump` to a volume before the nightly `vzdump` snapshot; snapshots go to on-site storage, 7 kept, not encrypted. Before real data goes in, and after each major change such as a PostgreSQL upgrade, a backup is restored to a temporary LXC with a new ID; sign-in and the map are checked; the temporary LXC is removed (TD-19, NFR-08). `pg_dump` runs at 02:00 and `vzdump` at 03:00 Thai time. Each week the operator checks the backup logs, the snapshots and the free disk space (OQ-33, OQ-35).
- **Upgrade with a migration:** the operator takes a `pg_dump` by hand, writes the new image tag in the Compose file, then runs `docker compose pull && docker compose up -d`; the `migrate` service runs first and the app starts only if it succeeds (TD-05, TD-18, NFR-09).
- **End of the pilot or a move:** the five-step deletion checklist in NFR-07.

## 10. CI/CD

- **Pipeline:** GitHub Actions runs `svelte-check`, lint, the tests (with a PostgreSQL service container) and the image build. On a push to `main` whose tests pass, it pushes the image to the repository's GHCR as a public image tagged `sha-<short commit>` (#13, #16, OQ-32).
- **Deployment:** never automatic. GitHub holds no key to the server; the operator pulls and starts a new version by hand (TD-18, NFR-09, X20).
- **Branching strategy, image tags and which commits build an image:** only a push to `main` whose tests pass builds and pushes an image, tagged `sha-<short commit>`. The operator picks a version by writing its tag in the Compose file (OQ-32).
- **Conditions before a production deploy:** a migration's SQL file is reviewed and committed (TD-04); the operator takes a `pg_dump` before an upgrade with a migration (TD-05); the first restore test passes before real data goes in (NFR-08); after a major change, the restore test runs again (#13). No other gate exists (OQ-32).

## 11. Monitoring and logging

| Metric / Log | Tool | Alert condition | Retention | NFR |
|---|---|---|---|---|
| Sign-ins | Container log, Docker `json-file` driver (#13, OQ-35) | None (OQ-35) | `max-size` 10 MB, 5 files per service (OQ-35) | none; FR-24 says sign-ins are not in the audit log |
| Admin actions | Audit log table, read in the app by admins (FR-24, FR-25) | None | Until the data is deleted at the end of the pilot (NFR-07) | NFR-10 |
| Backup success, disk space, app health, uptime | Compose healthcheck with `restart: unless-stopped` for app health (OQ-31); the operator's weekly check of backup logs, snapshots and disk space (OQ-33, OQ-35) | None: no monitoring or alerting (OQ-35) | Container logs as above | NFR-08 |

There is no monitoring or alerting (OQ-35). The table records what exists.

## 12. Testing strategy

| Level | Covers | Tool | Pass criteria |
|---|---|---|---|
| Unit | Pure logic: thresholds and judgement (FR-14, FR-15, FR-16), row parsing and checks (FR-11, NFR-11), password policy (NFR-02), configuration checks (NFR-12) | Vitest (#16) | Every Measure of NFR-02, NFR-11 and NFR-12 passes, including the policy check with outbound network blocked. No coverage percentage: every testable FR and NFR has at least one test, and the Status judge, the import checks and auth are tested at every edge case (OQ-36) |
| Integration | Import against a real database (FR-10 to FR-13), auth and sessions (FR-01 to FR-03, FR-06, FR-07, FR-09), rate limits (FR-04), audit log (FR-24, NFR-10), migration failure (NFR-09) | Vitest with a real PostgreSQL service container in CI, no mocks (#16) | Every Measure of NFR-01, NFR-09 and NFR-10 passes; time-based rules (8 hours, 7 days, 72 hours, 15 minutes) checked with a controllable clock, as in the prototype (#15) |
| E2E | Sign-in, admin import, the map loads (#16); user flows FL-nn in App Flow | Playwright (#16) | The flows pass at a viewport 1280 px wide (NFR-13) in Chromium and Firefox (OQ-12) |
| Load / Security | The pilot targets from OQ-12, with made-up data: the map load, and an import of a 10 MB, 50,000-row file. Security checks are the NFR-03 and NFR-04 reviews | Playwright timing (proposed here); manual review | Map loads within 3 seconds; the import finishes within 60 seconds. NFR-03: no published port, LAN connection fails. NFR-04: no real data or secret in image layers or repository |

## 13. Change history

| Version | Date | Author | Change |
|---|---|---|---|
| 0.1 | 2026-12-08 | Document-writer (agent), for the owner's `complete-document as-dashboard` command | First draft, from SRS v0.1 (Draft) and issues #9, #10, #13 to #16. Added TD-01 to TD-20, OQ-27 to OQ-36, architecture, sign-in sequence, import sequence and deployment diagrams. Final consistency pass for the document set: the provisional OQ-TRD-1 to OQ-TRD-10 are registered in SRS §6.4 as OQ-27 to OQ-36 and the closing list is removed; §6 cites the App Flow paths and gains `load` rows for the Users and Import pages (from FR-05 to FR-08, FR-10, FR-13 and #7); the Status judge's technology is cited to TD-02. |
| 0.2 | 2026-12-09 | Document-writer (AI agent) | Resolved open questions per the repo owner's answers (OQ-06, OQ-07, OQ-08, OQ-10, OQ-11, OQ-12, OQ-14 to OQ-36, OQ-38, OQ-41, OQ-43, OQ-44, OQ-46, OQ-49 to OQ-52). TD-01 to TD-20 are Decided; added TD-21 (statuses computed in the browser); §6 gains the FR-26 action and the file download, and loses the in-app re-import; §8 gains database roles. |
| 0.3 | 2026-12-09 | Document-writer (AI agent) | Recorded OQ-53 from the Import page design brief: the `check` and `import` actions in §6 are decided, `check` also returns the current row count of each type, and NFR-15 times each action; the import sequence diagram shows the check, the confirm and the second check. |
| 0.4 | 2026-12-09 | Document-writer (AI agent) | Recorded OQ-55 from the Users page design brief: the Users page `load` row in §6 also returns whether each user has set a password yet, as a yes/no, never the hash. |
| 0.5 | 2026-12-09 | Document-writer (AI agent) | Markers use lucide icons in a status-coloured circular pin instead of shapes (OQ-56): the §2 map component, a new §3 Icons row, and TD-14. |
| 0.6 | 2026-12-10 | Craftman (AI agent) | Recorded the repo owner's decision on #44: TD-08 says 20 failed sign-ins in 15 minutes from one IP block that IP for 15 minutes, as the code already does. |
| 0.7 | 2026-12-10 | Craftman (AI agent) | Recorded the repo owner's decision on #45: TD-08 says at most 10 attempts from one IP wait behind the one in progress and one that waits 30 seconds is refused, both with the throttled refusal and a wait of 1 minute, before the password check and with no failure counted. |
| 0.8 | 2026-12-10 | Craftman (AI agent) | Recorded the repo owner's decision on #46: TD-08 says the pair count, the per-IP count and the queue count an IPv6 address as its /64 network, and an IPv4 address or an IPv4-mapped IPv6 address as that IPv4 address. |
| 0.9 | 2026-12-10 | Craftman (AI agent) | Fixed the §2 rate limiter row (#43): it said the limiter counted every attempt from an IP, but OQ-21, TD-08 and the code count failed sign-ins only. The row now says failed sign-ins per (account, IP) and per IP, cites OQ-21, and points to TD-08 for the details. |
| 0.10 | 2026-12-10 | Craftman (AI agent) | Removed Microsoft Edge from the browser lists (#51): spec #23 and #32 settled on Chromium and Firefox (Edge shares Chromium), the E2E suite merged in #47 runs only those two, and the repo owner approved the change on 2026-12-10. The §5 pilot targets name the latest Chrome and Firefox; the §12 E2E row names Chromium and Firefox. |
| 0.11 | 2026-12-24 | Craftman (AI agent) | Added ระบบประปา as the fifth sample type (issue #57, OQ-57): the import service, Status judge, map data loader and config loader rows in §2, and TD-20, which says why it has its own threshold entry. |
| 0.12 | 2026-12-24 | Craftman (AI agent) | Added น้ำดื่ม as the sixth sample type (issue #64, OQ-58): the import service, Status judge and config loader rows in §2, and TD-20. |
| 0.13 | 2026-12-24 | Craftman (AI agent) | Added ผลิตผลทางการเกษตร as the seventh sample type (issue #65, OQ-59): the import service, Status judge and config loader rows in §2, and TD-20, which says why its entry holds a limit per produce group. |
