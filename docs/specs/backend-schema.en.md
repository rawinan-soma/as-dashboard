# Backend Schema Document: Arsenic map dashboard (Dashboard แผนที่สารหนู)

| | |
|---|---|
| **Document owner** | @rawinan-soma, backend lead and reviewer (OQ-37) |
| **Database** | PostgreSQL 18 in its own Compose container (#13, #16, TD-03). Schema name: not stated in any source. Nothing below depends on it. |
| **Version** | 0.5 |
| **Date** | 2026-12-24 |
| **Status** | Draft |
| **Derived from** | [SRS](srs.en.md) v0.13 (Draft), [TRD](trd.en.md) v0.13 (Draft). The owner's `complete-document` command is the go-ahead to derive from Drafts. Also [`GLOSSARY.md`](../../GLOSSARY.md) on `main` at 193b17b; issues [#4](https://github.com/rawinan-soma/as-dashboard/issues/4), [#5](https://github.com/rawinan-soma/as-dashboard/issues/5), [#6](https://github.com/rawinan-soma/as-dashboard/issues/6), [#7](https://github.com/rawinan-soma/as-dashboard/issues/7), [#10](https://github.com/rawinan-soma/as-dashboard/issues/10), [#11](https://github.com/rawinan-soma/as-dashboard/issues/11), [#12](https://github.com/rawinan-soma/as-dashboard/issues/12), [#13](https://github.com/rawinan-soma/as-dashboard/issues/13), [#15](https://github.com/rawinan-soma/as-dashboard/issues/15), [#16](https://github.com/rawinan-soma/as-dashboard/issues/16), [#57](https://github.com/rawinan-soma/as-dashboard/issues/57), [#64](https://github.com/rawinan-soma/as-dashboard/issues/64), [#65](https://github.com/rawinan-soma/as-dashboard/issues/65); the import template confirmed in #12 (`templates/make_template.py` on branch `wayfinder/import-template`, commit 3d2f9bf); the login prototype on branch `prototype/password-login` (#15) |

> **This document owns the whole data model:** the ER diagram, tables, columns, relationships, enums, row-level access, retention and migration. Privacy and retention requirements come from SRS §5.3; this document only shows how the data structure meets them.

**This document was written before the code.** The schema is now in `src/lib/server/db/schema.ts` and its migrations are in `drizzle/`. Every table and column below comes from an FR, the import template (#12) or a closed issue, and each one cites its source. Where the login prototype (#15) is the evidence, the text says "as in the prototype"; the prototype's schema is throwaway code. Where this document makes a design choice that no source makes, it says "proposed here", so a reviewer can find and approve each one. Gaps are registered in SRS §6.4; this document raised OQ-37 to OQ-44. The repo owner has answered them, and each answer is cited as (OQ-nn) at the point it affects.

## 1. ER diagram

The data has two independent halves. **Sample data** is what an import replaces: `villages` with their `village_screenings`, and `sampling_sites` with their `environmental_samples`. Both pairs mirror the sheet pairs of the import template (#6, #12). **Access and records** hold who may sign in and what admins did: `authorized_users` with their `sessions` and at most one `password_setup_links` row each, plus `imports` (each successful import with its original file) and `audit_log`. The two halves share no foreign key. `imports` and `audit_log` copy the acting admin's email instead of pointing to `authorized_users`, so removing a user (FR-07) never changes or deletes an append-only record (NFR-10). Keeping only the email there until the end of the pilot is accepted (OQ-39). Villages and sampling sites are not linked, because no source links them.

![ER diagram](diagrams/er.png)

*Source: [`diagrams/er.drawio`](diagrams/er.drawio).*

## 2. Naming conventions and standards

There is no codebase, so no convention exists to follow. The conventions below are proposed here, except where a source is cited.

- **Table names:** `snake_case`, plural, built from the glossary's code names: `VillageScreening` → `village_screenings`, `SamplingSite` → `sampling_sites`, `EnvironmentalSample` → `environmental_samples`, `AuthorizedUser` → `authorized_users`, `PasswordSetupLink` → `password_setup_links`, `Import` → `imports`. `AuditLog` → `audit_log` keeps the glossary's singular collective noun. `villages` and `sessions` have no glossary term; `villages` follows the template sheet `village`, and `sessions` follows the prototype. Column names that come from the import template keep the template's names exactly (`village_code`, `site_code`, `screening_date`, `tested_count`, `high_count`, `sample_date`, `result`, `species`, `tissue`, `arsenic_form`, `produce_group`, `produce_name`).
- **Primary key:** the template's own identifiers where it has them, because #6 and #12 make `village_code` and `site_code` the identifiers and an import replaces whole sets anyway: `villages.village_code`, `sampling_sites (medium, site_code)`, `village_screenings (village_code, screening_date)`. Elsewhere `bigint generated always as identity`, the modern form of the prototype's `serial`. `sessions` and `password_setup_links` use the token hash as the key, as in the prototype.
- **Standard columns on every table:** none. No FR needs `updated_at`, `created_by` or soft delete on every table: an import replaces rows instead of editing them (FR-10), and removing a user deletes the user (FR-07, #10). Each table has only the time columns an FR needs.
- **Soft delete:** none. Removed users and replaced sample data are deleted (FR-07, FR-10).
- **Time:** instants are `timestamptz`, which PostgreSQL stores as UTC. The UI shows them in Asia/Bangkok time, with dates in the Buddhist era (OQ-18). Sample and screening dates are `date`: calendar dates with no time, imported as `YYYY-MM-DD` Gregorian (NFR-11).
- **Numbers:** results and coordinates are `numeric` without a fixed scale, so the database keeps the value exactly as the file gives it. No source fixes a precision. Coordinates are decimal WGS84 (NFR-11); no source asks for spatial queries, so PostGIS is not used.
- **Reference codes:** PostgreSQL enums (Drizzle `pgEnum`) for fixed value sets that the code and the template name (§6). A change to an enum needs a migration (§8). Thresholds are not in the database; they live in configuration (TD-20, NFR-12).
- **Sensitivity levels** used in §4:
  - **General**: no real-world information.
  - **Sensitive**: real survey data. It must not reach the repository, issues or image (NFR-04), and every authorized user may see it (#7, A5). Real coordinates and village screening counts are in this level.
  - **Personal data**: identifies a person.
  - **Secret (hashed)**: a credential, stored only as a hash (NFR-01).

## 3. Table catalogue

Row counts are pilot estimates. About 30 viewers and 1 to 3 admins use the system, and imports are infrequent (OQ-13). One import file is at most 10 MB and 50,000 rows (OQ-12). No source gives the number of villages or sites.

| Table | Description | Personal data | Approximate rows / growth | Used by FR |
|---|---|---|---|---|
| `villages` | Villages from the `village` sheet | No | At most 50,000 rows in one import file (OQ-12) | FR-10, FR-11, FR-14, FR-17, FR-19, FR-20 |
| `village_screenings` | Two counts per village per screening date (`VillageScreening`) | No | At most 50,000 rows in one import file (OQ-12) | FR-10, FR-11, FR-14, FR-18, FR-19, FR-20 |
| `sampling_sites` | Sampling sites of the six sample types (`SamplingSite`) | No | At most 50,000 rows in one import file (OQ-12) | FR-10, FR-11, FR-16, FR-17, FR-19, FR-20, FR-21 |
| `environmental_samples` | One row per water source, waterworks system, drinking water, aquatic animal, sediment or agricultural produce sample (`EnvironmentalSample`) | No. There is no free-text `note` column (OQ-40) | At most 50,000 rows in one import file (OQ-12) | FR-10, FR-11, FR-15, FR-16, FR-18, FR-19, FR-20 |
| `authorized_users` | People who may sign in, with their role (`AuthorizedUser`) | Yes | About 35: about 30 viewers and 1 to 3 admins (OQ-13) | FR-01 to FR-03, FR-05 to FR-09, FR-26 |
| `sessions` | Signed-in sessions, by token hash | Yes (linked to a user) | About one or a few per user; expired rows are deleted when a new session is created (OQ-13, OQ-42) | FR-01 to FR-03, FR-07 |
| `password_setup_links` | The one active password setup link of a user (`PasswordSetupLink`) | Yes (linked to a user) | At most one per user | FR-02, FR-05, FR-06, FR-07, FR-09 |
| `imports` | Each successful import, with its original `.xlsx` (`Import`) | Yes (admin email) | One per successful import; imports are infrequent (OQ-13). Each file at most 10 MB (OQ-12) | FR-10, FR-12, FR-13, FR-24 |
| `audit_log` | Append-only record of admin actions (`AuditLog`) | Yes (emails) | One per admin action | FR-24, FR-25 |

Data that is not in the database:

- **Sign-in throttle counts** live in the app's memory and reset on restart (FR-04, TD-08, R3).
- **Thresholds, announcement names and the tile URL** live in configuration (TD-20, NFR-12).
- **Statuses** (`VillageStatus`, `SiteStatus`, each sample's judgement) are computed for the chosen date range and never stored (FR-14 to FR-16). The browser computes them with a shared pure Status judge module, from every result the map page loads once (OQ-28, TRD TD-21). §6 lists their values.
- **Sign-ins** go only to the container log (FR-24, #13).

## 4. Table details

### `villages`

One row per village of the `village` sheet. An import that holds the `village` and `village_screening` sheets replaces every row (FR-10).

| Column | Data type | Null | Default | Key / Constraint | Sensitivity | Description |
|---|---|---|---|---|---|---|
| village_code | text | No | | PK; CHECK `village_code ~ '^[0-9]{8}$'` | Sensitive | 8-digit DOPA village code (รหัสกรมการปกครอง). Text, so leading zeros survive, as the template formats it (#6, #12, FR-11). Whether every village has one: A2 |
| village_name | text | No | | | Sensitive | Village name |
| moo | integer | Yes | | | Sensitive | หมู่ที่. Optional in the template |
| subdistrict | text | No | | | Sensitive | ตำบล |
| district | text | No | | | Sensitive | อำเภอ |
| province | text | No | | | Sensitive | จังหวัด |
| lat | numeric | No | | Inside Thailand's bounds, checked by the import (OQ-20) | Sensitive | Latitude, decimal WGS84 (NFR-11) |
| lon | numeric | No | | Inside Thailand's bounds, checked by the import (OQ-20) | Sensitive | Longitude, decimal WGS84 (NFR-11) |

- **Indexes:** the primary key only. Every lookup is by `village_code`.
- **Check constraints:** `village_code` is 8 digits (FR-11). The import also checks that required cells are filled (FR-11); the database enforces only `NOT NULL`.

### `village_screenings`

Two counts for one village on one screening date (`VillageScreening`). No row holds data about a person (NFR-05). A village with no screening has no row (#6).

| Column | Data type | Null | Default | Key / Constraint | Sensitivity | Description |
|---|---|---|---|---|---|---|
| village_code | text | No | | PK (with `screening_date`); FK → `villages.village_code` | Sensitive | The village |
| screening_date | date | No | | PK (with `village_code`) | Sensitive | Screening date (#6 replaced rounds with dates) |
| tested_count | integer | No | | CHECK `tested_count >= 0`; CHECK `high_count <= tested_count` | Sensitive | Number of people screened |
| high_count | integer | No | | CHECK `high_count >= 0`; CHECK `high_count <= tested_count` | Sensitive | Number of people with urine total arsenic at 100 mcg/L or more |

- **Indexes:** the primary key `(village_code, screening_date)`. It serves "latest screening date in the range" (FR-14) and a village's history (FR-20).
- **Check constraints:** `high_count <= tested_count`, both counts `>= 0`, and one row per village per date through the primary key (FR-11, `GLOSSARY.md` `VillageScreening`). A negative value is an error (OQ-20). A screening date in the future is also an error; the import checks it, because a CHECK cannot compare with the current date (OQ-20).
- **No `note` column.** The template and the schema drop the free-text `note` column, because it could hold names, which NFR-05 forbids. This follows OQ-40 instead of the template in #12 (OQ-40).

### `sampling_sites`

One row per sampling site (`SamplingSite`). A site belongs to one sample type: the same place sampled for two types is two sites (`GLOSSARY.md`, #6). A site that moves gets a new code (#6). For ระบบประปา (`water_supply`), one site is one waterworks system, not one physical sampling point (#57, OQ-57). For น้ำดื่ม (`drinking_water`), one site is the point where the water was collected (#64, OQ-58). For ผลิตผลทางการเกษตร (`agricultural_produce`), one site is the point where the sample was collected, not where the crop was grown (#65, OQ-59).

| Column | Data type | Null | Default | Key / Constraint | Sensitivity | Description |
|---|---|---|---|---|---|---|
| medium | sample_medium | No | | PK (with `site_code`) | General | The sample type: the list sheet it came from (`water_site`, `water_supply_site`, `drinking_water_site`, `aquatic_animal_site`, `sediment_site`, `agricultural_produce_site`) |
| site_code | text | No | | PK (with `medium`) | Sensitive | Site code, unique within its sheet (FR-11) |
| site_name | text | No | | | Sensitive | Site name |
| lat | numeric | No | | Inside Thailand's bounds, checked by the import (OQ-20) | Sensitive | Latitude, decimal WGS84 (NFR-11) |
| lon | numeric | No | | Inside Thailand's bounds, checked by the import (OQ-20) | Sensitive | Longitude, decimal WGS84 (NFR-11) |

- **Indexes:** the primary key only.
- **Check constraints:** none beyond types. The same `site_code` may appear under two media, because the template checks uniqueness per sheet (FR-11).

### `environmental_samples`

One row per sample (`EnvironmentalSample`). One site may have several samples on one date (#6, FR-11).

| Column | Data type | Null | Default | Key / Constraint | Sensitivity | Description |
|---|---|---|---|---|---|---|
| id | bigint | No | generated always as identity | PK | General | Row ID. The template gives samples no identifier |
| medium | sample_medium | No | | FK (with `site_code`) → `sampling_sites (medium, site_code)` | General | The sample type: the result sheet it came from (`water`, `water_supply`, `drinking_water`, `aquatic_animal`, `sediment`, `agricultural_produce`) |
| site_code | text | No | | FK (with `medium`) | Sensitive | The site. Must exist in the list sheet of the same type (FR-11) |
| sample_date | date | No | | | Sensitive | Collection date |
| result | numeric | Yes | | CHECK with `below_detection`; CHECK `result >= 0` | Sensitive | Arsenic result in the sheet's fixed unit: water source mg/L, waterworks system mg/L, drinking water mg/L, aquatic animal mg/kg wet weight, sediment mg/kg dry weight, agricultural produce mg/kg (NFR-11). Null only when `below_detection` is true. A negative value is an error (OQ-20). When `below_detection` is true, the side panel shows ตรวจไม่พบ instead of a number, and the sample counts as `withinLimit` (OQ-11) |
| below_detection | boolean | No | | CHECK `below_detection = (result IS NULL)` | Sensitive | True when the file's `result` cell holds the exact words `ตรวจไม่พบ` (ผลตรวจไม่พบ, `belowDetection`). No LOD is stored (#5, #6) |
| species | text | Yes | | CHECK with `medium` | Sensitive | Animal species. Aquatic animals only |
| tissue | aquatic_tissue | Yes | | CHECK with `medium` | Sensitive | Tissue tested. Aquatic animals only |
| arsenic_form | arsenic_form | Yes | | CHECK with `medium` | Sensitive | `total` or `inorganic`. Aquatic animals and agricultural produce. Always `total` for `other_crop`. Decides between เกินเกณฑ์ and ต้องตรวจ inorganic (FR-15) |
| produce_group | produce_group | Yes | | CHECK with `medium` | Sensitive | กลุ่มผลิตผล (`ProduceGroup`). Agricultural produce only. Picks the limit that judges the sample (FR-15) |
| produce_name | text | Yes | | CHECK with `medium` | Sensitive | Crop name as the file gives it. Agricultural produce only |

- **Indexes:** `environmental_samples_site_date_idx` on `(medium, site_code, sample_date)`. It serves "samples of the latest collection date in the range" (FR-16) and a site's history (FR-20), and it backs the foreign key.
- **Check constraints:**
  - `below_detection = (result IS NULL)`: a result is either a number or ตรวจไม่พบ, never both and never neither (FR-11).
  - `medium = 'aquatic_animal'` if and only if `species`, `tissue` and `arsenic_form` are all not null. The three columns are required for aquatic animals. The other sheets have no `species` or `tissue` (FR-11, template #12).
  - When `medium` is `agricultural_produce`, `produce_group`, `produce_name` and `arsenic_form` are not null, and `species` and `tissue` are null. On every other type, `produce_group` and `produce_name` are null (FR-11, #65).
  - When `produce_group` is `other_crop`, `arsenic_form` is `total` (FR-11, #65).
  - `result >= 0`: a negative value is an error (OQ-20). A `sample_date` in the future is also an error, checked by the import (OQ-20).
  - `medium` is one of `water`, `water_supply`, `drinking_water`, `aquatic_animal`, `sediment`, `agricultural_produce` through the enum. The foreign key on `(medium, site_code)` makes a sample's type match its site's type (FR-11).
- **No `note` column**, for the same reason as `village_screenings` (OQ-40).

### `authorized_users`

People an admin added (`AuthorizedUser`). Access lasts until an admin removes the person (#7, X15). Removing deletes the row, and with it the user's sessions and link (FR-07, #10).

| Column | Data type | Null | Default | Key / Constraint | Sensitivity | Description |
|---|---|---|---|---|---|---|
| id | bigint | No | generated always as identity | PK | General | User ID |
| email | text | No | | UNIQUE; CHECK `email = lower(email)`; CHECK `email LIKE '%@%'` | Personal data | Sign-in email, trimmed and lower-cased before storing, as in the prototype. It must contain `@`, and it is unique without regard to case, which the lower-casing and the unique index give together (OQ-20) |
| real_name | text | Yes (OQ-38) | | | Personal data | Real name the admin recorded (#7, FR-05). Null for an admin the server command created, until an admin fills it in (FR-09, FR-26) |
| agency | text | Yes (OQ-38) | | | Personal data | The person's agency (#7, FR-05). Null for an admin the server command created, until an admin fills it in (FR-09, FR-26) |
| role | user_role | No | | | General | `viewer` or `admin` (#7) |
| password_hash | text | Yes | | | Secret (hashed) | argon2 hash (NFR-01). Null until the user first sets a password through a link (FR-02), as in the prototype |

- **Indexes:** the unique index on `email` (sign-in lookup, FR-01; duplicate refusal, FR-05).
- **Check constraints:** `role` through the enum `user_role`. The rule "at least one admin always" (FR-07, FR-08) is not a database constraint. The app enforces it in the same transaction as the change, after locking every admin row with `SELECT ... FOR UPDATE`, so two admins cannot remove each other at once (as in the prototype). An admin cannot remove or demote their own account (OQ-19); the app checks it. Editing `real_name` and `agency` (FR-26) changes only those two columns and writes no audit entry.

### `sessions`

One row per signed-in session (FR-01, FR-03, TD-07). The cookie holds the token; the table holds only its hash (NFR-01).

| Column | Data type | Null | Default | Key / Constraint | Sensitivity | Description |
|---|---|---|---|---|---|---|
| token_hash | text | No | | PK | Secret (hashed) | Hash of the random session token. SHA-256 in hex, as in the prototype |
| user_id | bigint | No | | FK → `authorized_users.id` | General | The signed-in user |
| created_at | timestamptz | No | now() | | General | Sign-in time. The session ends 7 days after it (FR-03) |
| last_seen_at | timestamptz | No | now() | | General | Time of the last request. The session ends after 8 hours without one (FR-03) |

- **Indexes:** `sessions_user_id_idx` on `user_id`. FR-02 ends every session of one user when the password is set, and the foreign key's cascade needs it on user removal (FR-07).
- **Check constraints:** none. Expiry is checked by the Session guard on each request; an expired row is deleted when it is presented, as in the prototype. Creating a new session also deletes every expired session row, so rows that are never presented again do not pile up. There is no scheduled cleanup job (OQ-42).

### `password_setup_links`

The one active password setup link of a user (`PasswordSetupLink`). Using a link, replacing it or removing the user deletes the row; there are no used or replaced rows (FR-02, FR-06, FR-07, as in the prototype).

| Column | Data type | Null | Default | Key / Constraint | Sensitivity | Description |
|---|---|---|---|---|---|---|
| token_hash | text | No | | PK | Secret (hashed) | Hash of the random link token (NFR-01). SHA-256 in hex, as in the prototype |
| user_id | bigint | No | | UNIQUE; FK → `authorized_users.id` | General | The user the link is for. Unique: one active link per user (`GLOSSARY.md`, #15) |
| expires_at | timestamptz | No | | | General | Issue time plus 72 hours (FR-02, FR-06, #10) |

- **Indexes:** the unique index on `user_id`.
- **Check constraints:** none. Issuing a link deletes the user's earlier row and inserts the new one in one transaction (FR-06, as in the prototype). Using it deletes the row, sets the password and deletes the user's sessions in one transaction; if the delete finds no row, the link was already used and the request is refused (FR-02, as in the prototype). Issuing a link also deletes every expired link row of any user. There is no scheduled cleanup job (OQ-42).

### `imports`

One row per successful import, with the original file (`Import`, FR-10, FR-12). The file is written in the same transaction as the data it replaces (#16, TD-12). A rejected file is not stored, and a rejected import writes no audit entry (OQ-23).

| Column | Data type | Null | Default | Key / Constraint | Sensitivity | Description |
|---|---|---|---|---|---|---|
| id | bigint | No | generated always as identity | PK | General | Import ID |
| file_name | text | No | | | Sensitive | File name as uploaded. Needed to name the file in the audit entry (FR-24) |
| content | bytea | No | | | Sensitive | The original `.xlsx`, byte for byte (FR-12, TD-12). At most 10 MB, checked by the import before it writes (OQ-12). The template has no free-text `note` column, so the file holds no field meant for personal data (OQ-40) |
| data_kinds | data_kind[] | No | | CHECK `cardinality(data_kinds) >= 1` | General | The sheet pairs present, which are the kinds this import replaced (FR-10, FR-24) |
| imported_by_email | text | No | | | Personal data | Email of the admin who imported, copied at import time (FR-12). Not a foreign key; kept until the end of the pilot (OQ-39) |
| imported_at | timestamptz | No | now() | | General | Import time (FR-12) |

- **Indexes:** the primary key only. Imports are infrequent, so the table stays small (OQ-13).
- **Check constraints:** at least one data kind. A re-import of an earlier file (FR-13) is an ordinary import: the admin downloads the file and uploads it, and the import adds a new row with its own copy of the file (OQ-24). No column points to the earlier row; there is no `reimport_of` (OQ-41).
- **No update or delete in the app.** The app never changes or deletes a stored file (FR-12). The files go only when the database is destroyed at the end of the pilot (NFR-07).

### `audit_log`

Append-only record of admin actions (`AuditLog`, FR-24, NFR-10). Viewing data and signing in are not recorded (#13).

| Column | Data type | Null | Default | Key / Constraint | Sensitivity | Description |
|---|---|---|---|---|---|---|
| id | bigint | No | generated always as identity | PK | General | Entry ID. Also the order of entries |
| created_at | timestamptz | No | now() | | General | When the action happened (FR-24) |
| actor_email | text | No | | | Personal data | Email of the admin who acted, copied at that time. Not a foreign key; kept until the end of the pilot (OQ-39). Every entry has a signed-in admin as actor, because the server command (FR-09) is not recorded (OQ-07) |
| action | audit_action | No | | | General | What the admin did (§6) |
| target_email | text | Yes | | CHECK with `action` | Personal data | Email of the user acted on, copied at that time. Set for `add_user`, `remove_user`, `issue_link` and `change_role` |
| role | user_role | Yes | | CHECK with `action` | General | The role given. Set for `add_user` and `change_role` |
| import_id | bigint | Yes | | FK → `imports.id`; CHECK with `action` | General | The import, which names the file and the kinds it replaced (FR-24). Set for `import` only |

- **Indexes:** the primary key only. The admin page lists entries newest first by `id`, 50 a page, with no filters (FR-25, OQ-51). Admin actions are few, so the primary key is enough (OQ-13).
- **Check constraints:**
  - `import_id IS NOT NULL` if and only if `action = 'import'`.
  - `target_email IS NOT NULL` if and only if `action` is `add_user`, `remove_user`, `issue_link` or `change_role`.
  - `role IS NOT NULL` if and only if `action` is `add_user` or `change_role`.
- **Append-only in the database (proposed here; NFR-10 leaves it to this document):** a `BEFORE UPDATE OR DELETE` row trigger and a `BEFORE TRUNCATE` statement trigger on `audit_log` raise an error. The trigger stops an edit through the app's database access whatever the role, which is what the NFR-10 Measure tests.
- **Database roles (OQ-43):** the `migrate` service connects as the role that owns the schema. The app connects as a separate role. On `audit_log` that role has `SELECT` and `INSERT` only; `UPDATE`, `DELETE` and `TRUNCATE` are revoked. The grants sit behind the triggers as a second guard.
- **One transaction (OQ-26):** each admin action and its `audit_log` row are written in one transaction. If the entry fails, the action is rolled back.

## 5. Relationships

| From table | To table | Type | FK | On delete |
|---|---|---|---|---|
| `village_screenings` | `villages` | N:1 | `village_code` | CASCADE. An import deletes and reloads both sheets of the pair; a screening cannot outlive its village |
| `environmental_samples` | `sampling_sites` | N:1 | `(medium, site_code)` | CASCADE. An import deletes and reloads both sheets of the pair; a sample cannot outlive its site |
| `sessions` | `authorized_users` | N:1 | `user_id` | CASCADE. Removing a user ends every session at once (FR-07, #10; as in the prototype) |
| `password_setup_links` | `authorized_users` | 0..1:1 | `user_id` (UNIQUE) | CASCADE. Removing a user voids the link (FR-07, #10, #15; as in the prototype) |
| `audit_log` | `imports` | N:0..1 | `import_id` | RESTRICT. The app deletes no import (FR-12), and an audit entry must never change (NFR-10) |

**How an import replaces data (FR-10).** For each kind in the file, one transaction deletes the list rows of that kind (`villages`, or `sampling_sites` where `medium` matches), which cascades to the results. It then inserts the file's list rows and result rows, inserts the `imports` row and the `audit_log` row in the same transaction (OQ-26). Kinds not in the file are not touched. Any failure rolls the whole transaction back (FR-10, FR-12). Proposed here: the transaction first takes a transaction-level advisory lock (`pg_advisory_xact_lock`), so two imports run one after the other instead of failing on each other's rows.

## 6. Enums and lookups

**Stored enums** (PostgreSQL enums):

| Name | Allowed values | Meaning |
|---|---|---|
| `sample_medium` | `water`, `water_supply`, `drinking_water`, `aquatic_animal`, `sediment`, `agricultural_produce` | Sample type (ชนิดตัวอย่าง, `SampleMedium`, `GLOSSARY.md`). `water` is แหล่งน้ำ, which includes the raw water of a waterworks. `water_supply` is ระบบประปา, the treated water of one waterworks system (#57). `drinking_water` is น้ำดื่ม, water provided for drinking, such as bottled water, vending machine water or water from a filter (#64). Sediment is bottom sediment of surface water only. `agricultural_produce` is ผลิตผลทางการเกษตร, rice and other crops that people eat (#65) |
| `data_kind` | `village`, `water`, `water_supply`, `drinking_water`, `aquatic_animal`, `sediment`, `agricultural_produce` | A sheet pair an import can replace (#6, #57, #64, #65). `village` = `village` + `village_screening`; each medium = its `*_site` sheet + its result sheet. The name is proposed here; the glossary has no term for it |
| `arsenic_form` | `total`, `inorganic` | Arsenic form measured in an aquatic animal or agricultural produce sample (template #12, #65, FR-11) |
| `aquatic_tissue` | `เนื้อ`, `ทั้งตัว`, `อื่นๆ` | Tissue tested. The values stay in Thai, as the template keeps them (#12) |
| `produce_group` | `polished_rice`, `husked_rice`, `other_crop` | กลุ่มผลิตผล (`ProduceGroup`, `GLOSSARY.md`): ข้าวขัดสี, ข้าวกล้อง, พืชอื่น. The template uses the Thai words (#65) |
| `user_role` | `viewer`, `admin` | Role of an authorized user (ผู้ดู, ผู้ดูแล; #7) |
| `audit_action` | `import`, `add_user`, `remove_user`, `issue_link`, `change_role` | Admin actions recorded (FR-24, `GLOSSARY.md` `AuditLog`). A re-import (FR-13) is an ordinary `import`, not marked apart (OQ-41). The server command (FR-09) adds no action and no actor kind: it is not recorded (OQ-07). A rejected import is not recorded (OQ-23). Editing a real name or agency (FR-26) is not recorded |

**Computed values** (never stored; listed so App Flow and the code use the same names):

| Name | Allowed values | Meaning |
|---|---|---|
| `VillageStatus` | `detected` (พบ), `not_detected` (ตรวจแล้วไม่พบ), `not_screened` (ยังไม่ได้ตรวจ) | From the village's latest screening in the range (FR-14). A `not_screened` village is not drawn on the map; its status shows only in the side panel. This follows #6 (OQ-10) |
| `SiteStatus` | `exceedsLimit` (เกินเกณฑ์), `needsInorganicTest` (ต้องตรวจ inorganic), `withinLimit` (ไม่เกินเกณฑ์, OQ-44), `no_samples_in_range` (จุดที่ไม่มีผลในช่วง) | From the worst sample of the site's latest collection date in the range (FR-16, FR-21). Sediment has one limit, 10 mg/kg; 33 mg/kg is only a note in the side panel, with no status or colour of its own. This follows OQ-06 instead of #5 and #8 (OQ-06). Each agricultural produce sample is judged by the limit of its own produce group, and the worst sample still decides (OQ-59). A site whose samples are partly or wholly ตรวจไม่พบ and none exceeds is `withinLimit` and shows green. This follows OQ-11 instead of #8's grey (OQ-11). A `no_samples_in_range` site shows as a hollow marker of its sample type's shape with a grey outline (OQ-52) |
| Sample judgement | `exceedsLimit`, `needsInorganicTest`, `belowDetection` (ผลตรวจไม่พบ), `withinLimit` (ไม่เกินเกณฑ์, OQ-44) | One sample judged against its type's configured threshold, or its produce group's for agricultural produce (FR-15). `belowDetection` counts as `withinLimit` (OQ-11) |

**Derived states** (no status column; each comes from whether a row exists and its times):

| Entity | State | How the schema shows it |
|---|---|---|
| Authorized user | Has no password yet | `password_hash IS NULL` |
| Authorized user | Has a password | `password_hash IS NOT NULL` |
| Password setup link | Usable | A row exists and `expires_at > now()` |
| Password setup link | Expired | A row exists and `expires_at <= now()` |
| Password setup link | Used, replaced, or its user removed | No row |
| Session | Valid | A row exists, `now() - last_seen_at < 8 hours` and `now() - created_at < 7 days` |
| Session | Ended | Outside those limits, or no row |

App Flow §5 maps each of its state names to these derived states, and its status values in §5.4 are the computed values above.

## 7. Data access and privacy

The app reaches the database through one connection pool; PostgreSQL row-level security is not used, because viewer and admin are app roles, not database roles. The Session guard and each server `load` function and form action enforce the rows below (TRD §8, FR-03). Database roles exist only to separate the app from migrations: the app's role cannot change `audit_log` (§4, OQ-43).

| Role (SRS §2.3) | Table | Permission (R/W/D) | Row-level condition | Meets |
|---|---|---|---|---|
| Viewer | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples` | R | All rows. No split of village data (#7, A5) | NFR-05; FR-03, FR-17 to FR-21 |
| Viewer | `authorized_users`, `sessions` | R | Own user and own session only, through the Session guard | NFR-01; FR-03 |
| Viewer | `password_setup_links`, `imports`, `audit_log` | None | | NFR-10; FR-03, FR-25 |
| Admin | `villages`, `village_screenings`, `sampling_sites`, `environmental_samples` | R, W, D | Writes and deletes only through an import of whole kinds (FR-10). No row edit (X7) | NFR-05, NFR-11; FR-10 |
| Admin | `imports` | R, W | Insert only on a successful import. No update or delete | NFR-07; FR-12, FR-13 |
| Admin | `authorized_users` | R, W, D | All rows. Never the last admin (FR-07, FR-08). Never the admin's own account: another admin must remove or demote it (OQ-19). Edit `real_name` and `agency` of any user (FR-26) | NFR-01; FR-05 to FR-08, FR-26 |
| Admin | `password_setup_links` | W, D | Issue for any user; the token is shown once and never read back (FR-05, FR-06) | NFR-01 |
| Admin | `sessions` | D | Indirectly: removing a user deletes that user's sessions (FR-07) | NFR-01 |
| Admin | `audit_log` | R, W | Read all (FR-25); insert only, through the actions in FR-24, in the same transaction as the action (OQ-26). No update or delete; the trigger and the app role's grants block them (OQ-43) | NFR-10 |
| Operator | All tables | R, W, D at the database level | Shell access to the container and the database (TD-09). The server command writes `authorized_users` and `password_setup_links` (FR-09). The `audit_log` trigger still blocks edits unless the operator drops it in a migration | NFR-08, NFR-09, NFR-10 |
| Holder of a password setup link | `password_setup_links`, `authorized_users`, `sessions` | R, W, D | Only the row whose `token_hash` matches the link; sets that user's `password_hash`, deletes the link and that user's sessions (FR-02) | NFR-01, NFR-02 |

| Topic | Implementation in the database | Meets |
|---|---|---|
| Encryption | Passwords: argon2 hashes (`authorized_users.password_hash`). Session and link tokens: SHA-256 hashes, as in the prototype (`sessions.token_hash`, `password_setup_links.token_hash`). No column is encrypted, and no column holds a readable secret. The database volume is not encrypted at rest, a risk the owner accepts (OQ-33). Backups are not encrypted (R6). Personal-data columns (`authorized_users.email`, `real_name`, `agency`; `imports.imported_by_email`; `audit_log.actor_email`, `target_email`) are stored in plain text: they must be readable to sign in and to show the audit log | NFR-01, NFR-08 |
| Retention | Every table, including original files: kept until the end of the pilot or a move, then destroyed with the LXC, its volumes and its snapshots (NFR-07, #13). Sample data: replaced by each import of its kind (FR-10); earlier versions survive only inside `imports.content`. Users: deleted on removal, with sessions and links (FR-07). Removed users' emails stay in `imports` and `audit_log` until the end of the pilot, then go with the rest under NFR-07 (OQ-39). Expired sessions and links are deleted when a new row of the same table is created; there is no cleanup job (OQ-42). Deleted rows stay in the 7 nightly snapshots for up to 7 days (TD-19) | NFR-07, NFR-08 |
| No data about individuals | `village_screenings` holds only `tested_count` and `high_count` per village per date. No table has a name, an ID number or a per-person result column. No table and no template sheet has a free-text `note` column. This follows OQ-40 instead of the template in #12 (OQ-40) | NFR-05 |
| Audit | `audit_log`: one row per import, add user, remove user, issue link and change role, with actor, action, target and time (FR-24). Append-only through triggers and the app role's grants (§4, OQ-43). Each entry is written in the same transaction as its action (OQ-26). Server commands and rejected imports are not recorded (OQ-07, OQ-23) | NFR-10 |
| Real data only after the restore test | No schema mechanism. NFR-06's Measure compares the restore test date with the first `imports.imported_at` and the first `audit_log` row with `action = 'import'` | NFR-06 |

## 8. Migration

- **Tool:** Drizzle ORM schema written in TypeScript; drizzle-kit generates SQL migration files, which are reviewed and committed to git (#16, TD-04). A one-shot `migrate` service in Compose applies them before the app starts; if a migration fails, the app does not start (TD-05, NFR-09).
- **Rules:**
  - The operator runs `pg_dump` by hand before an upgrade that has a migration (TD-05, NFR-09). drizzle-kit writes no down migrations, so rolling back means restoring that dump.
  - The `audit_log` triggers (§4), the CHECK constraints in §4 and the app role's grants and revokes (§4, OQ-43) are written into the SQL migration by hand if drizzle-kit does not generate them; the reviewed SQL file is the record.
  - A change to an enum in §6, or to a column that holds real data, is a migration reviewed like any other. A PostgreSQL major upgrade needs a new restore test (#13, NFR-08).
  - A migration that adds an enum value must not use that value. PostgreSQL does not allow it in the transaction that adds it. `0006_water_supply.sql` only adds `water_supply` to `sample_medium` and `data_kind`, after `water`, and changes no row (#57). `0007_drinking_water.sql` does the same for `drinking_water`, after `water_supply` (#64). The migrator may run every pending migration in one transaction, so a separate file does not help. `0008_agricultural_produce.sql` adds `agricultural_produce` last, two nullable columns and two checks. The check that names the new type compares `medium::text`, not the enum value, so one run works on an empty database and on an earlier version (#65).
  - Development and CI use made-up data only (NFR-06, NFR-04). Development runs on the developer's machine with Docker Compose, and CI tests against a real PostgreSQL. There is no staging database (OQ-34).
- **Legacy data migration:** none. There is no earlier system. Real data enters only through an import (FR-10), after the first restore test (NFR-06).

## 9. Schema change history

| Version | Date | Migration | Change | Author |
|---|---|---|---|---|
| 0.1 | 2026-12-08 | None yet: no migration exists | First draft of the proposed schema: nine tables, six stored enums, from SRS v0.1 and TRD v0.1 (Drafts). Final consistency pass for the document set: OQ-SCH-1 to OQ-SCH-8 registered in SRS §6.4 as OQ-37 to OQ-44 and the closing list removed; §6 checked against App Flow §5 | Document-writer (agent), for the owner's `complete-document as-dashboard` command |
| 0.2 | 2026-12-09 | None yet: no migration exists | Resolved open questions per the repo owner's answers (OQ-06, OQ-07, OQ-10, OQ-11, OQ-12, OQ-13, OQ-18, OQ-19, OQ-20, OQ-23, OQ-24, OQ-26, OQ-28, OQ-33, OQ-34, OQ-37 to OQ-44, OQ-51, OQ-52). Dropped both `note` columns; `real_name` and `agency` nullable; `withinLimit` named; `>= 0` and email checks added; database roles and the one-transaction rule for `audit_log` stated; expired sessions and links deleted on insert | Document-writer (AI agent) |
| 0.3 | 2026-12-24 | `drizzle/0006_water_supply.sql` | Added `water_supply` (ระบบประปา) to `sample_medium` and `data_kind`, after `water` (issue #57, OQ-57). No table, column, constraint or grant changed. The introduction now says where the schema and migrations are | Craftman (AI agent) |
| 0.4 | 2026-12-24 | `drizzle/0007_drinking_water.sql` | Added `drinking_water` (น้ำดื่ม) to `sample_medium` and `data_kind`, after `water_supply` (issue #64, OQ-58). No table, column, constraint or grant changed | Craftman (AI agent) |
| 0.5 | 2026-12-24 | `drizzle/0008_agricultural_produce.sql` | Added `agricultural_produce` (ผลิตผลทางการเกษตร) to `sample_medium` and `data_kind`, last (issue #65, OQ-59). Added the `produce_group` enum, the `produce_group` and `produce_name` columns of `environmental_samples`, and two CHECK constraints. No table or grant changed, and no stored row changes. The ER diagram shows the two columns | Craftman (AI agent) |
