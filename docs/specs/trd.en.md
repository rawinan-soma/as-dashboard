# Technical Requirements Document: Arsenic map dashboard (Dashboard แผนที่สารหนู)

| | |
|---|---|
| **Document owner** | Unknown (OQ-TRD-1) |
| **Reviewers** | Unknown (OQ-TRD-1) |
| **Version** | 0.1 |
| **Date** | 2026-12-08 |
| **Status** | Draft |
| **Derived from** | [SRS](srs.en.md) v0.1 (Draft; the owner's `complete-document` command is the go-ahead to derive from a Draft); issues [#9](https://github.com/rawinan-soma/as-dashboard/issues/9), [#10](https://github.com/rawinan-soma/as-dashboard/issues/10), [#13](https://github.com/rawinan-soma/as-dashboard/issues/13), [#14](https://github.com/rawinan-soma/as-dashboard/issues/14), [#15](https://github.com/rawinan-soma/as-dashboard/issues/15), [#16](https://github.com/rawinan-soma/as-dashboard/issues/16); the login prototype on branch `prototype/password-login` (#15) |

> **This document answers "how will we build what the SRS requires".** It adds no requirements. Every design element cites an FR-nn, NFR-nn or interface in the SRS. Where the design work shows something missing or undecided, this document gives it a provisional ID `OQ-TRD-n`. The final document-set pass moves each one into SRS §6.4 with a permanent OQ number.

**Nothing is built yet.** The `main` branch holds no application code, lockfile or infrastructure files. Every decision below comes from a closed issue written by the repo owner, and each row cites it. The login prototype (#15) is throwaway code; where this document uses it as evidence, it says "as in the prototype". Terms follow [`GLOSSARY.md`](../../GLOSSARY.md) and SRS §6.1.

## 1. Technical overview

The system is one SvelteKit 2 application on Node 24, written in strict TypeScript, that serves both the pages and the server logic (TD-01, TD-02). It stores everything in PostgreSQL 18, including the original import files, through Drizzle ORM (TD-03, TD-04, TD-12). Sign-in is written in-house: argon2 password hashes, random session and link tokens stored only as hashes, sessions checked on every request, and in-memory throttles keyed by the client IP that Cloudflare supplies (TD-06 to TD-09). Imports are read with ExcelJS and checked with Valibot, and every present sample type is replaced in one database transaction (TD-10 to TD-12). The map is a hand-written Svelte component around Leaflet 1.9, with OpenStreetMap tiles whose URL lives in configuration, as do the thresholds (TD-13, TD-20). The app runs as services of one Docker Compose project in an unprivileged LXC on the operator's Proxmox server, reachable only through Cloudflare Tunnel, deployed by hand from a public GHCR image, and backed up nightly on site (TD-17 to TD-19). One open point shapes the whole map design: whether statuses are computed on the server or in the browser, and how much data the browser receives (OQ-TRD-2).

## 2. System architecture

- **Pattern:** a monolith. One SvelteKit application holds the UI and all server logic, with one PostgreSQL database (TD-01). The server code is split into the modules in the table below; they share one process and one database.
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
| Browser UI | Pages, layer toggles, date filter, side panel, legend, admin pages. Desktop screens only. | SvelteKit 2, Svelte 5, Tailwind CSS v4, daisyUI 5 (TD-14) | FR-17 to FR-22, FR-25, NFR-13 | Unknown (OQ-TRD-1) |
| Map component | Draws markers by shape and colour, and the base map with attribution. No popups, no clustering. | Leaflet 1.9 in a hand-written Svelte component (TD-13) | FR-17, FR-23, C1, CI2, CI3 | Unknown (OQ-TRD-1) |
| Charts | Monthly bar chart with a range brush, and the history chart in the side panel. What the bar chart counts: OQ-16 | Hand-written SVG with `d3-scale` and `d3-brush` (TD-15) | FR-18, FR-20 | Unknown (OQ-TRD-1) |
| Cloudflare edge | Ends HTTPS, sets `CF-Connecting-IP`, forwards through the tunnel | Cloudflare (TD-17) | CI1, C3, NFR-03 | Operator |
| cloudflared | Carries the tunnel to the app's internal service name | `cloudflared` container in the Compose project (TD-17) | CI1, NFR-03 | Operator |
| Session guard | On every request: reads the session cookie, checks idle and maximum age, checks the user still exists, reads the role, sends anyone without a valid session to sign-in | SvelteKit server hook (as in the prototype) (TD-07) | FR-03, FR-07, FR-25 | Unknown (OQ-TRD-1) |
| Auth module | Sign-in, password setup links, password policy, argon2 hashing, token hashing | In-house code, `@node-rs/argon2` (TD-06) | FR-01, FR-02, FR-06, NFR-01, NFR-02 | Unknown (OQ-TRD-1) |
| Rate limiter | Counts failed sign-ins per (account, IP) and attempts per IP in memory | In-house code (TD-08) | FR-04 | Unknown (OQ-TRD-1) |
| User admin | Add and remove users, change roles, issue links, enforce the last-admin rule. Self-removal: OQ-19 | SvelteKit form actions, Valibot (TD-10) | FR-05 to FR-08 | Unknown (OQ-TRD-1) |
| Admin CLI command | Creates the first admin or a new link for an existing admin; prints the link only to the screen. Whether it writes an audit entry is OQ-07 | Node script run inside the app container (as in the prototype) (TD-09) | FR-09 | Unknown (OQ-TRD-1) |
| Import service | Reads the `.xlsx`, finds sheet pairs, checks every row, replaces present sample types and stores the original file in one transaction; imports an earlier file again. Extra checks: OQ-20; rejected files: OQ-23; choosing an earlier file: OQ-24 | ExcelJS, Valibot, Drizzle ORM (TD-10, TD-11, TD-12) | FR-10 to FR-13, NFR-11 | Unknown (OQ-TRD-1) |
| Status judge | Judges samples, sites and villages against the configured thresholds for a date range. Open rules: OQ-06, OQ-10, OQ-11, OQ-25 | Pure TypeScript functions (TD-16); where they run is OQ-TRD-2 | FR-14, FR-15, FR-16, FR-19 | Unknown (OQ-TRD-1) |
| Map data loader | Gives the browser the places, results, lists and history it needs. Which places show: OQ-10, OQ-17 | SvelteKit server `load` functions; data shape is OQ-TRD-2 | FR-17 to FR-21 | Unknown (OQ-TRD-1) |
| Audit writer | Appends one entry per admin action; has no update or delete path. Same transaction as the action or not: OQ-26 | Drizzle ORM (TD-04) | FR-24, FR-25, NFR-10 | Unknown (OQ-TRD-1) |
| Config loader | Reads and checks thresholds, announcement names and the tile URL when the app starts; refuses to start on an invalid value | Valibot (TD-10, TD-20) | FR-15, FR-22, FR-23, NFR-12 | Unknown (OQ-TRD-1) |
| migrate | Applies committed SQL migrations before the app starts; the app does not start if it fails | One-shot Compose service, drizzle-kit migrations (TD-05) | NFR-09 | Unknown (OQ-TRD-1) |
| PostgreSQL 18 | Stores sample data, users, sessions, links, original files and the audit log | PostgreSQL 18 container (TD-03) | FR-10, FR-12, FR-24, NFR-01, NFR-05, NFR-08, NFR-10 | Operator |

## 3. Technology stack

Issue #16 gives the major version of most technologies. No lockfile exists yet, so no exact version is fixed. The exact versions are set by `pnpm-lock.yaml` when the application is created (OQ-TRD-3).

| Layer | Technology and version | Why chosen | Requirement that depends on it |
|---|---|---|---|
| Language | TypeScript, strict mode (#16) | Decided in #16 (TD-02) | All FRs |
| Runtime | Node 24 LTS, image `node:24-slim` (#16) | Decided in #16 (TD-02) | NFR-09 |
| Package manager and lint | pnpm, pinned with `packageManager` and `engines`; ESLint, Prettier, `eslint-plugin-svelte` as `sv create` sets them up (#16). pnpm version: Unknown (OQ-TRD-3) | Decided in #16 (TD-02) | none directly |
| Frontend and server framework | SvelteKit 2 with Svelte 5 and `@sveltejs/adapter-node` (#16). The prototype used `@sveltejs/kit` ^2.20.0, `svelte` ^5.20.0, `@sveltejs/adapter-node` ^5.2.0 (`prototype-login/package.json`, #15) | Decided before #16 (TD-01) | FR-01 to FR-25 |
| Map | Leaflet 1.9 (#16); the map prototype (#8) loaded 1.9.4 | One small library, already used in the prototype (TD-13) | FR-17, FR-23 |
| UI styling | Tailwind CSS v4, daisyUI 5 (#16) | Decided in #16 (TD-14) | §3.1 of the SRS, NFR-13 |
| Charts | `d3-scale`, `d3-brush`, hand-written SVG (#16). Versions: Unknown (OQ-TRD-3) | Decided in #16 (TD-15) | FR-18, FR-20 |
| Database | PostgreSQL 18 (#16), own container (#13) | Chosen over SQLite in #13 (TD-03) | FR-10, FR-12, NFR-08 |
| Database access | Drizzle ORM on the `postgres` (postgres.js) driver; drizzle-kit for SQL migrations (#16). The prototype used `postgres` ^3.4.5. Drizzle versions: Unknown (OQ-TRD-3) | Decided in #16 (TD-04) | FR-10, FR-12, NFR-09 |
| Validation | Valibot (#16). Version: Unknown (OQ-TRD-3) | One library for import rows, form actions and configuration (TD-10) | FR-05, FR-11, NFR-11, NFR-12 |
| Excel reading | ExcelJS (#16). Version: Unknown (OQ-TRD-3) | Chosen over SheetJS (TD-11) | FR-10, FR-11 |
| Password hashing | `@node-rs/argon2` (#16); the prototype used ^2.0.2 | Decided in #10 and #16 (TD-06) | NFR-01 |
| Infra / Hosting | Docker Compose in an unprivileged LXC (`nesting=1`, `keyctl=1`) on the operator's Proxmox server (#13); Cloudflare Tunnel (#9). `cloudflared` image version: Unknown (OQ-TRD-3) | Decided in #9 and #13 (TD-17) | NFR-03, CI1, C3 |
| Container registry | GHCR, public image (#13) | Decided in #13 (TD-18) | NFR-04, NFR-09 |
| Auth | In-house, following Lucia's guidance (the Copenhagen Book) (#10) | Decided in #10 (TD-06) | FR-01 to FR-04, NFR-01, NFR-02 |
| Tests | Vitest, Playwright, PostgreSQL service container in CI (#16). Versions: Unknown (OQ-TRD-3) | Decided in #16 (TD-16) | §12 |

> ⚠️ **Do not use SheetJS from npm.** The version published on npm is stuck at a release with a CVE (#16). Use ExcelJS.

> ⚠️ **`adapter-node` must be told about the tunnel.** Set `ADDRESS_HEADER=cf-connecting-ip`, and set `ORIGIN=https://<real domain>` (or `PROTOCOL_HEADER=x-forwarded-proto` with `HOST_HEADER=host`). Without them, SvelteKit rejects form posts as cross-site and the rate limits see the wrong address (#15). The real domain comes only from the operator.

> ⚠️ **The prototype's `/debug/*` routes and fake clock must not ship** (#15).

> ⚠️ **The prototype ran PostgreSQL 17; the product uses 18** (#16). A PostgreSQL major upgrade is a "major change" that needs a new restore test (#13, NFR-08).

## 4. Technical decisions

Every decision below was made by the repo owner in a closed issue. **Status stays Proposed** until a named tech lead approves it, because no source names one (OQ-TRD-1). Where an issue records no alternative, the Options column says so; this document does not invent alternatives. The Date is the day (UTC) the last issue that settled the decision was closed.

| ID | Decision | Options considered | Choice and reason | Requirements affected | Date | Status |
|---|---|---|---|---|---|---|
| TD-01 | Application shape | Not recorded: SvelteKit was agreed before #16 | One SvelteKit 2 + Svelte 5 application with `adapter-node` serves the UI and the server logic, as one process (#16). Accepted cost: the in-memory rate limiter (TD-08) works only while one app process runs; a second process would split the counts. | All FRs, FR-04 | 2026-12-08 | Proposed |
| TD-02 | Language, runtime, tooling | Not recorded | TypeScript strict, Node 24 LTS on `node:24-slim`, pnpm pinned with `packageManager` and `engines`, ESLint + Prettier + `eslint-plugin-svelte` (#16). Accepted cost: none recorded. | All FRs | 2026-12-08 | Proposed |
| TD-03 | Database engine | PostgreSQL; SQLite (#13) | PostgreSQL in its own Compose container (#13), version 18 (#16). Accepted cost: one more container to run and back up; none other recorded. | FR-10, FR-12, NFR-08 | 2026-12-08 | Proposed |
| TD-04 | Database access and migrations | Not recorded | Drizzle ORM on postgres.js, the same driver as the prototype. The schema is written in TypeScript; drizzle-kit generates SQL migration files that are reviewed and committed to git (#16). Accepted cost: none recorded. | FR-10, FR-12, FR-24, NFR-09, NFR-10 | 2026-12-08 | Proposed |
| TD-05 | How migrations run | Not recorded | A one-shot `migrate` service in Compose runs before the app (`depends_on: service_completed_successfully`). If a migration fails, the app does not start. The operator runs `pg_dump` by hand before an upgrade that has a migration (#16). Accepted cost: the manual dump depends on the operator remembering it. | NFR-09 | 2026-12-08 | Proposed |
| TD-06 | Authentication | Google login (#3, dropped in #9); Better Auth (#10); in-house (#10) | In-house, following Lucia's guidance. Passwords hashed with argon2 (`@node-rs/argon2`); session tokens and link tokens are random and stored only as hashes (#10, #16). Reason: no sign-up, no email and admin-issued links do not match Better Auth's usual flow, and only one security dependency then needs patches (#10). Accepted cost: the project writes and maintains its own tests and rate limits (R5). | FR-01, FR-02, FR-05, FR-06, NFR-01, NFR-02 | 2026-12-08 | Proposed |
| TD-07 | Sessions | Not recorded | Sessions stored in the database by token hash with creation and last-seen times (timestamp timezone: OQ-18), checked in a server hook on every request with a join to the user, so a removed user has no session at once; idle limit 8 hours, maximum age 7 days (#10, as tested in the prototype, #15). The prototype set the cookie `httpOnly`, `sameSite=lax`, with a maximum age of 7 days. Accepted cost: one database read and one write per request. Whether the role is also read on every request is OQ-15. | FR-03, FR-07, NFR-01 | 2026-12-08 | Proposed |
| TD-08 | Sign-in throttling | Count per account (#10); count per (account, IP) (#15) | In memory: 5 failures in 15 minutes for one (account, IP) pair blocks that pair for 15 minutes; 20 attempts in 15 minutes per IP (#10, #15). The IP comes from `CF-Connecting-IP` through `ADDRESS_HEADER`. Reason: a per-account count lets anyone lock an owner out (#15). Accepted cost: counts reset on restart (R3); many IPs can guess one account more often (R4); see TD-01 on one process. Whether the per-IP count covers all attempts is OQ-21. | FR-04, C3 | 2026-12-08 | Proposed |
| TD-09 | First admin | Environment variable `INITIAL_ADMIN_EMAIL` (#7); server command (#10) | A command run inside the app container with one email; it creates the first admin or a new link for an existing admin, refuses other emails, and prints the link to the screen only (#10, #15). Reason: whoever can run it already has database access, so an environment variable adds no security (#10). Accepted cost: the operator needs shell access to the container. | FR-09 | 2026-12-08 | Proposed |
| TD-10 | Validation | Not recorded | Valibot checks import rows, form action input, and environment and configuration values including thresholds (#16). Accepted cost: none recorded. | FR-05, FR-11, NFR-11, NFR-12 | 2026-12-08 | Proposed |
| TD-11 | Reading `.xlsx` | SheetJS; ExcelJS (#16) | ExcelJS, then each row is checked with Valibot. Reason: the SheetJS version on npm is stuck at a release with a CVE (#16). Accepted cost: none recorded. | FR-10, FR-11 | 2026-12-08 | Proposed |
| TD-12 | Storing original import files | Not recorded | As `bytea` in PostgreSQL, in the same transaction as the data replacement. Reason: file and data cannot drift apart, `pg_dump` covers the files, and the files go with the database at the end of the pilot (#16). Accepted cost: the database and its dumps grow with every import; size limits are OQ-12. | FR-10, FR-12, FR-13, NFR-07, NFR-08 | 2026-12-08 | Proposed |
| TD-13 | Map library and base map | Leaflet with a wrapper library, or a hand-written component (#16); OSM tiles, or CARTO Positron as fallback (#14) | Leaflet 1.9, as in the prototype, in a hand-written Svelte component without a wrapper library (#16). Standard OSM tiles, URL in configuration, CARTO Positron as the fallback (#14). Accepted cost: OSM has no SLA and its colours make markers stand out less (R8). | FR-17, FR-23, C1, CI2, CI3, NFR-12 | 2026-12-08 | Proposed |
| TD-14 | UI styling | Not recorded | Tailwind CSS v4 + daisyUI 5, with the status colours as tokens (#16). ⚠️ #16 names three status tokens (exceeds, not exceeding, not detected), while #8 names six colours; which tokens exist depends on OQ-06 and OQ-11. UI language and display calendar: OQ-18. Accepted cost: none recorded. | SRS §3.1, NFR-13 | 2026-12-08 | Proposed |
| TD-15 | Charts | Not recorded | Hand-written SVG with `d3-scale` and `d3-brush` for the monthly bar chart with a selectable range and the history chart (#16). Accepted cost: none recorded. | FR-18, FR-20 | 2026-12-08 | Proposed |
| TD-16 | Test levels | Not recorded | Vitest for pure logic (thresholds, row parsing); integration tests of import, auth and rate limits against a real PostgreSQL (a CI service container, no mocks); Playwright for a few end-to-end flows (sign-in, admin import, map loads). CI runs `svelte-check`, lint, tests and the image build (#16). Accepted cost: CI needs a PostgreSQL service. | §12, NFR-01, NFR-02, NFR-09, NFR-10, NFR-12 | 2026-12-08 | Proposed |
| TD-17 | Hosting and the route from the internet | Opening a router port; Cloudflare Tunnel (#9) | An unprivileged LXC on the operator's Proxmox with Docker Compose; `cloudflared` is a service in the same Compose project and points to the app's internal service name; the app publishes no port; the tunnel token lives in `.env` on the LXC (#9, #13, #15). Accepted cost: Cloudflare ends TLS and can read the traffic (R1); there is no route without Cloudflare. | NFR-03, CI1, C3 | 2026-12-08 | Proposed |
| TD-18 | Build and deploy | Not recorded beyond "no automatic update" (#13) | CI builds the image and pushes it to the repository's GHCR as a public image with no data or secret. The operator runs `docker compose pull && docker compose up -d` on the LXC by hand. GitHub holds no key to the server (#13). Accepted cost: every deploy needs the operator. | NFR-04, NFR-09 | 2026-12-08 | Proposed |
| TD-19 | Backup | Not recorded beyond on-site only (#13) | A cron job in the LXC runs `pg_dump` to a volume before the nightly `vzdump` snapshot of the LXC; snapshots go to on-site storage, 7 kept, not encrypted (#13). Accepted cost: losing the home or the backup disk loses the data (R6). | NFR-08, FR-12 | 2026-12-08 | Proposed |
| TD-20 | Thresholds and tile URL in configuration | A page for admins to edit thresholds (X11); configuration (#5) | Thresholds, the name of each threshold's announcement, and the tile URL live in configuration, are checked with Valibot when the app starts, and change only with a new deployment (#5, #14, #16). Accepted cost: a threshold change needs the operator. The configuration format and where it lives are OQ-TRD-4. | FR-15, FR-22, FR-23, NFR-12 | 2026-12-08 | Proposed |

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
| NFR-10 Keep the audit log append-only | The Audit writer exposes only an insert; no update or delete code path. Whether the database also forbids it is for Backend Schema §7; whether the entry and the action share one transaction is OQ-26 | Audit writer, PostgreSQL 18 | Code review finds no update or delete; an integration test that tries it through the app's database access fails |
| NFR-11 Accept import dates and coordinates in one format | Valibot schemas per sheet: `YYYY-MM-DD` Gregorian dates, decimal WGS84 coordinates, units fixed per sheet (TD-10, TD-11) | Import service | Tests: `2569-03-15` refused; a degree-minute coordinate refused |
| NFR-12 Change thresholds and the tile provider by configuration | Config loader reads thresholds, announcement names and tile URL; checks them at start; refuses to start on an invalid value (TD-20) | Config loader, Status judge, Map component | Test: change the water threshold and see a fixed sample's status change; test: an invalid threshold stops the app from starting |
| NFR-13 Target computer screens | Layout for desktop screens only (TD-14) | Browser UI | Playwright runs at a desktop viewport; minimum size is OQ-12 |

No performance NFR exists (SRS §5.1, OQ-12), so no performance design is given here.

## 6. API design

- **Style:** SvelteKit server `load` functions for reads and form actions for changes, as in the prototype (#15); #16 names form actions as one place Valibot checks input. No source asks for a separate or versioned public API, so none is designed.
- **Spec:** no OpenAPI file, because there is no public API. **Error format:** form actions return field errors to the page with SvelteKit `fail()`, as in the prototype; import errors list every sheet, row and column (FR-11). **Pagination:** Unknown (OQ-12).
- **Routes:** route paths are owned by App Flow. Only the two paths below come from the prototype (#15).

| Method | Endpoint | Description | Auth / Role | Request | Response | FR |
|---|---|---|---|---|---|---|
| GET, POST (form action) | `/login` (as in the prototype) | Show sign-in; check throttles and password; create a session | None (public) | Email, password | Session cookie and redirect; or refusal (FR-01, FR-04). Message wording: OQ-22 | FR-01, FR-04 |
| GET, POST (form action) | `/setup/[token]` (as in the prototype) | Check the link; set a password; use up the link; end other sessions | Holder of a password setup link | New password | Password set; or refusal (NFR-02) | FR-02 |
| Every request | Server hook | Check session, user and role | Any | Session cookie | Continue; or redirect to sign-in | FR-03 |
| GET (`load`) | Map page (path: App Flow) | Places, results and statuses for the layers and range | Viewer, Admin | Date range, layers (not kept in the URL, X17) | Data for the map, lists and bar chart; shape is OQ-TRD-2 | FR-14 to FR-19, FR-21, FR-22 |
| GET (`load`) | Place history (path: App Flow) | Every result of one place | Viewer, Admin | Place | History for the chart and table | FR-20 |
| POST (form action) | Users page (path: App Flow) | Add a user and return the new link | Admin | Email, real name, agency, role | Link shown to the admin; audit entry | FR-05, FR-24 |
| POST (form action) | Users page (path: App Flow) | Issue a new link | Admin | User | Link shown to the admin; audit entry | FR-06, FR-24 |
| POST (form action) | Users page (path: App Flow) | Remove a user | Admin | User | User, sessions and links removed; audit entry | FR-07, FR-24 |
| POST (form action) | Users page (path: App Flow) | Change a role | Admin | User, role | Role stored; audit entry | FR-08, FR-24 |
| POST (form action) | Import page (path: App Flow) | Upload a `.xlsx` and import it | Admin | `.xlsx` file | Success, or every error with sheet, row and column | FR-10, FR-11, FR-12, FR-24 |
| POST (form action) | Import page (path: App Flow) | Import an earlier stored file again | Admin | Stored file (how it is chosen: OQ-24) | As for an upload | FR-13 |
| GET (`load`) | Audit log page (path: App Flow) | List audit entries | Admin | none stated | Entries | FR-25 |
| CLI | Admin CLI command, run inside the app container | Create the first admin or a new admin link | Operator (shell in the container) | One email | Link printed to the screen, not logged | FR-09 |

A sign-out action is not designed, because no source asks for one (OQ-14).

## 7. Integration implementation

The contract for each interface is in SRS §3.3. This section covers implementation only.

| Interface (SRS §3.3) | Mechanism | Authentication | Retry / error handling | Frequency | Contact |
|---|---|---|---|---|---|
| Cloudflare Tunnel (`cloudflared`) | `cloudflared` service in the Compose project forwards to the app's internal service name. The app reads the client IP with `ADDRESS_HEADER=cf-connecting-ip` and knows its origin through `ORIGIN` (#15) | Tunnel token in `.env` on the LXC (#13) | Not stated in any source (OQ-TRD-5) | Every user request | Operator |
| Map tile provider | The browser loads tiles straight from the configured URL through Leaflet; the app sends no `Referrer-Policy: no-referrer` (`strict-origin-when-cross-origin` is allowed); no prefetch, no offline storage (#14) | None for OSM; CARTO Positron needs a free API key (#14), stored where OQ-TRD-4 decides | No automatic switch. The operator changes the URL and deploys again (FR-23, NFR-12) | On every map view | Operator |
| GHCR | CI pushes a public image; the operator pulls it with `docker compose pull` (#13) | Pull needs none (public image); push credentials live in CI (details: OQ-TRD-6) | The operator retries by hand | Each deploy | Operator |
| On-site backup storage | `pg_dump` by cron in the LXC to a volume, then the nightly `vzdump` snapshot to on-site storage, 7 kept (#13) | Not stated (OQ-TRD-7) | Not stated (OQ-TRD-7) | Nightly | Operator |
| Import file (`.xlsx`) | Upload through a form action; read with ExcelJS; checked with Valibot; one transaction (TD-10 to TD-12) | Admin session (FR-03) | Any error: the whole file is refused and every error shown; any database failure rolls back (FR-10, FR-11) | When an admin imports | Admin |

## 8. Security design

| Topic | Design | NFR |
|---|---|---|
| Authentication | Email and password; argon2 hashes; one-time password setup links valid 72 hours, one active link per user; no 2FA (X13) (TD-06). Sessions by random token stored as a hash, idle 8 hours, maximum 7 days (TD-07). Throttles per (account, IP) and per IP (TD-08) | NFR-01, NFR-02 |
| Authorization | Two roles, `viewer` and `admin`. The Session guard checks the session and user on every request; admin `load` functions and form actions check the role on the server, not only in the UI. Last-admin rule enforced in User admin (FR-07, FR-08) | none: FR-03, FR-07, FR-08, FR-25 |
| Cross-site requests | SvelteKit's origin check on form posts, made to work behind the tunnel with `ORIGIN` or the protocol and host headers (#15). Session cookie `httpOnly`, `sameSite=lax` in the prototype (TD-07) | none: FR-01, FR-02, SRS §3.3 |
| Client IP trust | The IP is taken from `CF-Connecting-IP` only; this is safe because the app publishes no port and Cloudflare edge rejects a client-set value (C3, A4, TD-17) | NFR-03 |
| Secret management | Tunnel token in `.env` on the LXC, not in git (#13). The image holds no secret (#13). Other secrets (database password, CARTO key if used) and where they live: Unknown (OQ-TRD-4) | NFR-04 |
| Encryption | In transit: HTTPS from the browser to Cloudflare, which ends TLS (R1); from Cloudflare to `cloudflared` through the tunnel; inside the Compose network, plain HTTP as in the prototype. At rest: backups are not encrypted (R6, X21). Database encryption at rest: not stated (OQ-TRD-7) | NFR-03, NFR-08 |
| Logging of secrets | The admin CLI prints the link to the screen and writes it to no log (FR-09) | NFR-01 |

Column-level personal data protection and row-level access are in Backend Schema §7.

## 9. Environments and deployment

| Environment | Purpose | Host | Data used |
|---|---|---|---|
| Dev | Development | Not stated in any source (OQ-TRD-8) | Made-up data only (#9, NFR-06) |
| CI | Checks and image build | CI runner with a PostgreSQL service container (#16); CI platform: OQ-TRD-6 | Made-up data only (NFR-04) |
| Restore test | Prove a backup restores (NFR-08) | A temporary LXC with a new ID on the same Proxmox host, removed after the test (#13) | A copy of the backup, real data once the pilot runs |
| Production (pilot) | Live use during the pilot | A new unprivileged LXC on the operator's private Proxmox server, behind Cloudflare Tunnel on the operator's domain (#9, #13). The domain comes only from the operator | Real data, only after the first restore test passes (NFR-06) |
| After the pilot | Not decided | Unknown (OQ-08) | Unknown (OQ-08) |

No staging environment appears in any source (OQ-TRD-8).

- **Deployment diagram:**

![Deployment diagram](diagrams/deployment.png)

*Source: [`diagrams/deployment.drawio`](diagrams/deployment.drawio).*

- **Backup and restore:** a cron job in the LXC runs `pg_dump` to a volume before the nightly `vzdump` snapshot; snapshots go to on-site storage, 7 kept, not encrypted. Before real data goes in, and after each major change such as a PostgreSQL upgrade, a backup is restored to a temporary LXC with a new ID; sign-in and the map are checked; the temporary LXC is removed (TD-19, NFR-08). The times of the dump and the snapshot are not stated, only their order (OQ-TRD-7).
- **Upgrade with a migration:** the operator takes a `pg_dump` by hand, then runs `docker compose pull && docker compose up -d`; the `migrate` service runs first and the app starts only if it succeeds (TD-05, NFR-09).
- **End of the pilot or a move:** the five-step deletion checklist in NFR-07.

## 10. CI/CD

- **Pipeline:** CI runs `svelte-check`, lint, the tests (with a PostgreSQL service container) and the image build, then pushes the image to the repository's GHCR as a public image (#13, #16). The CI platform is not named in the issues (OQ-TRD-6).
- **Deployment:** never automatic. GitHub holds no key to the server; the operator pulls and starts a new version by hand (TD-18, NFR-09, X20).
- **Branching strategy, image tags and which commits build an image:** not stated in any source (OQ-TRD-6).
- **Conditions before a production deploy:** a migration's SQL file is reviewed and committed (TD-04); the operator takes a `pg_dump` before an upgrade with a migration (TD-05); the first restore test passes before real data goes in (NFR-08); after a major change, the restore test runs again (#13). No other gate is stated (OQ-TRD-6).

## 11. Monitoring and logging

| Metric / Log | Tool | Alert condition | Retention | NFR |
|---|---|---|---|---|
| Sign-ins | Container log (#13) | None stated (OQ-TRD-9) | Not stated (OQ-TRD-9) | none; FR-24 says sign-ins are not in the audit log |
| Admin actions | Audit log table, read in the app by admins (FR-24, FR-25) | None | Until the data is deleted at the end of the pilot (NFR-07) | NFR-10 |
| Backup success, disk space, app health, uptime | Not stated (OQ-TRD-9) | Not stated (OQ-TRD-9) | Not stated | NFR-08 |

No source asks for monitoring or alerts. The table records what exists and leaves the rest to OQ-TRD-9.

## 12. Testing strategy

| Level | Covers | Tool | Pass criteria |
|---|---|---|---|
| Unit | Pure logic: thresholds and judgement (FR-14, FR-15, FR-16), row parsing and checks (FR-11, NFR-11), password policy (NFR-02), configuration checks (NFR-12) | Vitest (#16) | Every Measure of NFR-02, NFR-11 and NFR-12 passes, including the policy check with outbound network blocked. Coverage target: not stated (OQ-TRD-10) |
| Integration | Import against a real database (FR-10 to FR-13), auth and sessions (FR-01 to FR-03, FR-06, FR-07, FR-09), rate limits (FR-04), audit log (FR-24, NFR-10), migration failure (NFR-09) | Vitest with a real PostgreSQL service container in CI, no mocks (#16) | Every Measure of NFR-01, NFR-09 and NFR-10 passes; time-based rules (8 hours, 7 days, 72 hours, 15 minutes) checked with a controllable clock, as in the prototype (#15) |
| E2E | Sign-in, admin import, the map loads (#16); user flows FL-nn in App Flow | Playwright (#16) | The flows pass at a desktop viewport (NFR-13) |
| Load / Security | No performance NFR exists (OQ-12). Security checks are the NFR-03 and NFR-04 reviews | Manual review | NFR-03: no published port, LAN connection fails. NFR-04: no real data or secret in image layers or repository |

## 13. Change history

| Version | Date | Author | Change |
|---|---|---|---|
| 0.1 | 2026-12-08 | Document-writer (agent), for the owner's `complete-document as-dashboard` command | First draft, from SRS v0.1 (Draft) and issues #9, #10, #13 to #16. Added TD-01 to TD-20, OQ-TRD-1 to OQ-TRD-10, architecture, sign-in sequence, import sequence and deployment diagrams. |

## Open questions raised by this document

These are provisional IDs. The final document-set pass moves each one into SRS §6.4 with a permanent number and updates every reference above.

| ID | Question | Raised in | Owner | Consequence of the answer |
|---|---|---|---|---|
| OQ-TRD-1 | Who is the tech lead who owns this TRD and approves the TD-nn, who reviews it, and who owns each component? Does the repo owner's closing of #10, #13 and #16 count as that approval? | TRD header, §2, §4 | Repo owner | Moves TD-nn from Proposed to Decided; fills the Owner column |
| OQ-TRD-2 | Where are statuses computed for a date range, on the server or in the browser, and what does the map page load send: every result of every place, or only what the chosen range needs? No source says. | TRD §1, §2, §6; FR-14 to FR-19 | Unnamed | Decides where the Status judge runs, the shape of the map data, and whether moving the slider calls the server. Depends on data volumes (OQ-12) |
| OQ-TRD-3 | What exact versions are used for each library and image (pnpm, Drizzle, ExcelJS, Valibot, d3, Vitest, Playwright, `cloudflared`)? #16 gives major versions only for some, and no lockfile exists. | TRD §3 | Unnamed | Fixed by `pnpm-lock.yaml` and the Compose file when the app is created; §3 then cites them |
| OQ-TRD-4 | In what form and where does configuration live (environment variables, a file in the image, a file on the LXC), and where do the database password and any tile API key live? | TRD §4 TD-20, §8 | Unnamed | Fixes how a threshold change is deployed (NFR-12) and the secret handling in §8 |
| OQ-TRD-5 | What happens when the tunnel or Cloudflare is down: any health check, restart policy or notice? | TRD §7 | Operator | May add a Compose restart policy or a check in §11 |
| OQ-TRD-6 | Which CI platform builds the image, which branches and events trigger it, how images are tagged, and which tag the operator deploys? | TRD §7, §9, §10 | Repo owner | Fixes the pipeline in §10 and how the operator picks a version |
| OQ-TRD-7 | At what times do the nightly `pg_dump` and `vzdump` run, how is a failed backup noticed, what access protects the backup storage, and is the database volume encrypted at rest? | TRD §7, §8, §9 | Operator | Completes NFR-08's design and the encryption row in §8 |
| OQ-TRD-8 | Where does development run, and is there a staging environment before production? | TRD §9 | Repo owner | Fills §9 |
| OQ-TRD-9 | Is any monitoring or alerting needed (app health, backup success, disk space), and how long is the container log kept? | TRD §11 | Operator | May add NFRs and rows in §11 |
| OQ-TRD-10 | Is there a test coverage target? | TRD §12 | Unnamed | Sets the Unit pass criterion |
