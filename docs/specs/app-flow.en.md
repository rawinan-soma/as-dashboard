# App Flow Document: Arsenic map dashboard (Dashboard แผนที่สารหนู)

| | |
|---|---|
| **Document owner** | Unknown (OQ-05) |
| **Platform** | Web, desktop browser on a computer screen (NFR-13) |
| **Version** | 0.1 |
| **Date** | 2026-12-08 |
| **Status** | Draft |
| **Derived from** | [PRD](prd.en.md) v0.1, [SRS](srs.en.md) v0.1, [TRD](trd.en.md) v0.1, all Draft (the owner's `complete-document` command is the go-ahead to derive from a Draft). Backend Schema v0.1 is written at the same time, so status values come from the FRs. The map prototype on branch `prototype/map-layers` (`?variant=D`, the layout #8 agreed) and the login prototype on branch `prototype/password-login` (#15). |

> **This document owns screens, routes, user flows, state transitions and menus by role.** UI rules that are requirements, and copy that carries a decision, live in SRS §3.1. Every flow cites the US-nn and FR-nn it comes from.

**Nothing is built yet.** Each screen and flow below follows the FRs and the closed issues. Where this document takes a detail from a prototype, it says "as in the prototype". The prototypes are throwaway code, and the issues win where they differ. Only `/login` and `/setup/[token]` come from the login prototype (TRD §6). This document sets the other paths. Points that no source settles are marked `Unknown (OQ-nn)`. New ones carry the provisional IDs `OQ-APP-n`, listed at the end, until the final pass moves them into SRS §6.4.

**Copy.** The UI language and date calendar are Unknown (OQ-18). Copy below says what a message means, not its final wording. Load-bearing strings are in SRS §3.1.

## 1. Usage overview

A **Viewer** signs in and works on one page, the map (SC-03). They switch the four layers on or off, pick a range of months, read each place's status by marker shape and colour, scan the worst-first lists in the side panel, and open a place to see its full history with actual values. An **Admin** does all of that, and also uses three admin pages: Users (SC-05) to add and remove authorized users, change roles and issue password setup links; Import (SC-06) to replace sample types from one `.xlsx` file or import an earlier file again; and the Audit log (SC-07). A **Holder of a password setup link** opens the link once, sets a password (SC-02), and then signs in. The **Operator** does not use the app's pages. They run one server command inside the container to create the first admin or a new admin link (FL-12), and do deployment, backup and data deletion outside the app (TRD §9).

## 2. Sitemap

![Sitemap](diagrams/sitemap.png)

*Source: [`diagrams/sitemap.drawio`](diagrams/sitemap.drawio).*

## 3. Screens and routes

| Screen ID | Screen name | Path | Purpose | User classes with access | FR | Wireframe |
|---|---|---|---|---|---|---|
| SC-01 | Sign in | `/login` (as in the prototype) | Sign in with email and password. Shows a refusal when the credentials are wrong or the attempt is throttled. | Everyone (no session needed) | FR-01, FR-04 | None |
| SC-02 | Set password | `/setup/[token]` (as in the prototype) | Check the link, then set a new password. Shows the email the link belongs to, as in the prototype. Shows "this link can no longer be used" when the link is not valid. | Holder of a password setup link | FR-02, NFR-02 | None |
| SC-03 | Map | `/` | The one map with four layers, the layer switches and legend, the monthly bar chart with a range slider, the option to show sites with no samples in the range, and the side panel with one worst-first list per sample type. Layers and range are not kept in the URL (X17). | Viewer, Admin | FR-14, FR-15, FR-16, FR-17, FR-18, FR-19, FR-21, FR-22, FR-23 | Map prototype `?variant=D` on `prototype/map-layers` |
| SC-04 | Place history | None: a region of the side panel on SC-03 | A chart and a table of every result of one place, the results in the chosen range marked, the actual values, and the threshold's announcement. For a village, the number screened and the number at 100 mcg/L or more per screening date. It has no path of its own because it marks the chosen range, which lives only on the page (X17). | Viewer, Admin | FR-20, FR-22 | Map prototype `?variant=D` |
| SC-05 | Users | `/admin/users` | The list of authorized users with email, real name, agency and role. Add a user, issue a new link, remove a user, change a role. Shows a new link once, right after it is created. | Admin | FR-05, FR-06, FR-07, FR-08 | None |
| SC-06 | Import | `/admin/import` | Upload one `.xlsx` file, see every error with sheet, row and column, or see which sample types were replaced. Import an earlier stored file again (how it is chosen: OQ-24). | Admin | FR-10, FR-11, FR-12, FR-13 | None |
| SC-07 | Audit log | `/admin/audit` | Read who did which admin action and when. Read only. | Admin | FR-24, FR-25 | None |
| SC-08 | Access denied | None: the error page shown in place of an admin page | Tells a viewer that the page is for admins only, with a way back to the map. | Viewer | FR-03, FR-25 | None |

**Why a new link is shown only once (SC-05).** The system stores a link token only as a hash (TD-06), so it cannot show the link again later. An admin who lost a link issues a new one (FL-06).

## 4. User flows

The API column cites the TRD §6 rows by method and description, because TRD §6 leaves the paths to this document. "Map page `load`" means the TRD §6 row "GET (`load`) Map page"; its data shape is OQ-TRD-2.

### FL-01: Sign in

| | |
|---|---|
| **User class** | Viewer, Admin |
| **References** | US-11, FR-01, FR-03, FR-04 |
| **Starting point** | SC-01. The user has set a password through a link (FL-02). They arrive by opening the app with no valid session (FR-03) or after FL-02. |
| **Result on success** | The user has a session (FR-01) and sees the map, SC-03 |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-01 | Opens the app | Shows the sign-in form | GET `/login` |
| 2 | SC-01 | Enters email and password and submits | Checks the throttles, then the password; creates the session | POST `/login` (form action) |
| 3 | SC-03 | None | Goes to the map, as in the prototype | Map page `load` |

**Branches and error cases** (what the user sees; the rules the system must enforce are in the Exception conditions of the FR)

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| Wrong email or wrong password | 2 | A message that sign-in failed. Whether it says which one was wrong: Unknown (OQ-22) | Stays on SC-01 | FR-01 |
| The (account, IP) pair or the IP is throttled | 2 | A message that sign-in is refused for now. Whether it says how long to wait: Unknown (OQ-APP-5) | Stays on SC-01 | FR-04 |
| The user has forgotten the password | 2 | No "forgot password" button (X12). The user asks an admin for a new link outside the system | FL-06, then FL-02 | FR-01, FR-06 |
| Session expired or user removed, on any later request | Any | The sign-in page | SC-01. After sign-in, the user lands on the map, as in the prototype. Whether they return to the page they were on: Unknown (OQ-APP-4) | FR-03 |

### FL-02: Set a password through a link

| | |
|---|---|
| **User class** | Holder of a password setup link |
| **References** | US-11, US-12, FR-02, NFR-02 |
| **Starting point** | The person received a link from an admin outside the system (FL-05, FL-06) or from the operator's server command (FL-12) |
| **Result on success** | The new password is set, the link is used up, the person's other sessions have ended, and they are on SC-01 to sign in |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-02 | Opens the link | Checks the link and shows the password form with the email the link belongs to | GET `/setup/[token]` |
| 2 | SC-02 | Enters a new password and submits | Checks the password policy; stores the password, uses up the link, ends the user's other sessions | POST `/setup/[token]` (form action) |
| 3 | SC-01 | None | Goes to sign-in, as in the prototype | GET `/login` |
| 4 | SC-01 | Signs in | As FL-01 | As FL-01 |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| The link is used, expired, replaced by a newer link, or belongs to a removed user | 1 or 2 | A page that says this link can no longer be used, and to ask an admin for a new one. No password form | Ends. The person asks an admin (FL-06) | FR-02 |
| The password has fewer than 12 characters, or is on the built-in list of common passwords | 2 | A message under the password field that says which rule failed. The link stays valid | Stays on SC-02 | FR-02, NFR-02 |
| The person already had a password | Any | Nothing different. The old password keeps working until the new one is set | Continues | FR-02 |

### FL-03: Read the map

| | |
|---|---|
| **User class** | Viewer, Admin |
| **References** | US-01, US-02, US-04, US-05, US-06, US-08, US-09, US-10, FR-14, FR-15, FR-16, FR-17, FR-18, FR-19, FR-21, FR-22, FR-23 |
| **Starting point** | Signed in, on SC-03 |
| **Result on success** | The user sees each place's status for the layers and months they chose |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-03 | Opens the map | Shows the base map with its attribution, all four layers on, and the full date range. Each marker has its sample type's shape and its status colour (SRS §3.1). Sites with no samples in the range are hidden. The side panel lists the places of each layer under one heading per sample type, worst first | Map page `load` |
| 2 | SC-03 | Turns a layer on or off | Shows or hides that layer's markers and its list heading | Map page `load` (whether this needs the server: OQ-TRD-2) |
| 3 | SC-03 | Drags the range slider under the monthly bar chart | Applies the range in whole months. Recomputes every village and site status and reorders every list | Map page `load` (where statuses are computed: OQ-TRD-2) |
| 4 | SC-03 | Turns on "show sites with no results in range" | Shows those sites on the map. How they look is not stated in any source (OQ-APP-8). Whether sites with no samples at all appear: Unknown (OQ-17) | Map page `load` |
| 5 | SC-03 | Collapses or opens a sample type's heading in the side panel | Hides or shows that list | - |
| 6 | SC-03 | Opens the colour explanation in the legend | Shows each status colour per sample type, the announcement each threshold comes from, that grey (ผลตรวจไม่พบ) counts as not exceeding, and that the sediment threshold protects bottom-living animals, not human health | - |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| All layers are off | 2 | An empty map with no markers and no lists. The lists need at least one layer on | Stays on SC-03 | FR-19 |
| A village has no screening in the range (`not_screened`) | 1, 3 | Whether it shows, and in what colour: Unknown (OQ-10) | Stays on SC-03 | FR-14, FR-17 |
| A site's latest samples in the range are partly or wholly ผลตรวจไม่พบ | 1, 3 | Green or grey: Unknown (OQ-11) | Stays on SC-03 | FR-16 |
| A sediment sample is 33 mg/kg or more | 1, 3 | Whether it has its own colour and status: Unknown (OQ-06) | Stays on SC-03 | FR-15, FR-16 |
| Markers overlap | 1 | They stay at their real coordinates. No cluster, no spreading, no chosen top marker (X16). The user can pick the place from the side panel instead | Stays on SC-03 | FR-17 |
| The tile provider blocks the app or is down | 1 | Markers on an empty background. No automatic switch; the operator changes the tile URL and deploys again | Stays on SC-03 | FR-23 |
| Nothing has been imported yet, or no place has a result in the range | 1, 3 | Unknown (OQ-APP-3) | Stays on SC-03 | FR-17, FR-19 |
| Session expired or user removed | Any | The sign-in page. The chosen layers and range are lost (X17) | SC-01 | FR-03 |

### FL-04: See a place's history

| | |
|---|---|
| **User class** | Viewer, Admin |
| **References** | US-03, US-07, US-09, FR-20, FR-22 |
| **Starting point** | On SC-03 with at least one layer on |
| **Result on success** | The side panel shows every result of the place, with the ones in the chosen range marked |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-03 | Clicks a marker on the map, or a row in a side-panel list | Marks the place as selected. No popup opens (X18) | - |
| 2 | SC-04 | None | Shows the place's name, code, sample type and current status, a chart and a table of every result on every date with actual values and units, the results in the chosen range marked, and the threshold's announcement. For a village: the number screened and the number at 100 mcg/L or more for each screening date. For aquatic animals: species, tissue and arsenic form of each sample, as in the prototype | Place history `load` |
| 3 | SC-03 | Changes the range | Moves the marking in the history to the new range | Place history `load` (or none: OQ-TRD-2) |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| The latest date in the range has several samples (for example aquatic animal total 2 mg/kg or more and inorganic below 2) | 2 | The site's colour is the worst sample (yellow for ต้องตรวจ inorganic). The table shows each sample with its own judgement | Stays on SC-04 | FR-16 |
| The selected place's layer is turned off, or the place has no result in the new range | 3 | Unknown (OQ-APP-1). The prototype clears the panel and asks the user to pick a place | - | FR-20 |
| A result is ตรวจไม่พบ | 2 | The words ตรวจไม่พบ instead of a number, marked apart from measured values | Stays on SC-04 | FR-15 |

### FL-05: Add an authorized user

| | |
|---|---|
| **User class** | Admin |
| **References** | US-16, FR-05, FR-06, FR-24 |
| **Starting point** | On SC-05. The admin received the person's email directly from that person or their supervisor, outside the system (#7) |
| **Result on success** | The person is an authorized user with no password yet, and the admin has a link to send them outside the system |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-05 | Opens Users from the menu | Shows the list of authorized users | Users page `load` (not listed in TRD §6: OQ-APP-6) |
| 2 | SC-05 | Enters email, real name, agency and role, and submits | Creates the user and a link, writes the audit entry | POST Users page: add a user (form action) |
| 3 | SC-05 | Copies the link | Shows the link once, with its 72-hour lifetime, and a reminder to send it outside the system. The system sends nothing (CI4) | - |
| 4 | Outside the system | Sends the link to the person | - | - |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| The email is already an authorized user | 2 | A message under the email field. Nothing is created | Stays on SC-05 | FR-05 |
| Email, real name or agency is missing | 2 | A message under each missing field. Other format rules: Unknown (OQ-20) | Stays on SC-05 | FR-05 |
| The admin leaves the page without copying the link | 3 | The link cannot be shown again (TD-06) | FL-06 to issue a new one | FR-06 |
| A viewer sends the action | 2 | Refused | SC-08 | FR-03 |

### FL-06: Issue a new password setup link

| | |
|---|---|
| **User class** | Admin |
| **References** | US-12, FR-06, FR-24 |
| **Starting point** | On SC-05. A user forgot the password, or never used the first link |
| **Result on success** | That user has exactly one valid link, the new one, and the admin has it to send outside the system |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-05 | Chooses "issue a new link" on one user's row | Makes every earlier link of that user unusable, creates the new one, writes the audit entry | POST Users page: issue a new link (form action) |
| 2 | SC-05 | Copies the link | Shows it once, as in FL-05 step 3 | - |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| The user was removed in the meantime | 1 | A message that the user no longer exists | Stays on SC-05 | FR-06 |
| The user still has a working password | 1 | A note that the old password keeps working until the new link is used, and that removing the user cuts access at once | Stays on SC-05 | FR-06 |

### FL-07: Remove an authorized user

| | |
|---|---|
| **User class** | Admin |
| **References** | US-17, US-18, FR-07, FR-24 |
| **Starting point** | On SC-05 |
| **Result on success** | The user is gone from the list. Their sessions and links no longer work, and their next request gets the sign-in page |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-05 | Chooses "remove" on one user's row | Whether a confirmation step comes first: Unknown (OQ-APP-2) | - |
| 2 | SC-05 | Confirms, if step 1 asks | Checks the last-admin rule, removes the user with every link and session, writes the audit entry, and shows the list without that user | POST Users page: remove a user (form action) |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| The user is the last admin | 2 | A message that the last admin cannot be removed. Nothing changes | Stays on SC-05 | FR-07 |
| The admin removes their own account while another admin exists | 2 | Unknown (OQ-19) | - | FR-07 |

### FL-08: Change a user's role

| | |
|---|---|
| **User class** | Admin |
| **References** | US-18, FR-08, FR-24 |
| **Starting point** | On SC-05 |
| **Result on success** | The user's role is the new role |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-05 | Chooses the other role, `viewer` or `admin`, on one user's row | Whether a confirmation step comes first: Unknown (OQ-APP-2) | - |
| 2 | SC-05 | Confirms, if step 1 asks | Checks the last-admin rule, stores the role, writes the audit entry, and shows the new role in the list | POST Users page: change a role (form action) |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| The change would demote the last admin | 2 | A message that the last admin cannot be demoted. Nothing changes | Stays on SC-05 | FR-08 |
| The admin demotes themselves while another admin exists | 2 | Unknown (OQ-19) | - | FR-08 |
| The target user is signed in now | Any | When the target sees the new menus (next request or next sign-in): Unknown (OQ-15) | - | FR-03, FR-08 |

### FL-09: Import an Excel file

| | |
|---|---|
| **User class** | Admin |
| **References** | US-13, US-14, US-26, FR-10, FR-11, FR-12, FR-24 |
| **Starting point** | On SC-06, with a file filled from the import template (SRS §2.7) |
| **Result on success** | Every sample type whose sheet pair is in the file is replaced. Other types are untouched. The original file is stored with who imported it and when |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-06 | Opens Import from the menu | Shows the upload form and a reminder that each sample type in the file replaces all earlier data of that type | Import page `load` (not listed in TRD §6: OQ-APP-6) |
| 2 | SC-06 | Chooses one `.xlsx` file and submits | Finds the sheet pairs, checks every row, then replaces each present type and stores the original in one transaction, and writes the audit entry | POST Import page: upload a `.xlsx` and import it (form action) |
| 3 | SC-06 | None | Shows that the import succeeded and which sample types were replaced | - |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| The file is not `.xlsx` (for example CSV) | 2 | A message that only `.xlsx` is accepted. Nothing is imported | Stays on SC-06 | FR-10 |
| A sample type has only one sheet of its pair | 2 | A message that names the missing sheet. Nothing is imported | Stays on SC-06 | FR-10 |
| Any row fails a check | 2 | Every error at once, each with its sheet, row and column. Nothing is imported | Stays on SC-06 to fix the file and upload again | FR-11 |
| Storing the file or the data fails | 2 | A message that the import failed. No data changed | Stays on SC-06 | FR-10, FR-12 |
| Writing the audit entry fails | 2 | Unknown (OQ-26) | - | FR-24 |
| Session expires before submit | 2 | The sign-in page. The upload is not done | SC-01, then FL-09 again | FR-03 |

### FL-10: Import an earlier file again

| | |
|---|---|
| **User class** | Admin |
| **References** | US-15, FR-12, FR-13, FR-24 |
| **Starting point** | On SC-06. At least one earlier original file is stored (FR-12) |
| **Result on success** | The same as a successful FL-09 with that file |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-06 | Picks an earlier file | How the admin picks it (a list in the app, or download and upload again): Unknown (OQ-24) | Import page `load` |
| 2 | SC-06 | Starts the import | Imports it exactly as FL-09 step 2 | POST Import page: import an earlier stored file again (form action) |
| 3 | SC-06 | None | As FL-09 step 3 | - |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| The earlier file fails today's checks | 2 | Every error, as in FL-09. Nothing is imported | Stays on SC-06 | FR-13, FR-11 |
| Any other FL-09 error | 2 | As in FL-09 | As in FL-09 | FR-10 |

### FL-11: Read the audit log

| | |
|---|---|
| **User class** | Admin |
| **References** | US-19, FR-24, FR-25 |
| **Starting point** | Signed in as an admin |
| **Result on success** | The admin sees who did which admin action and when |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | SC-07 | Opens Audit log from the menu | Shows the entries: who acted, what they did (for an import, the file and the replaced types), and when. No edit or delete control (NFR-10). Order, filters and paging: Unknown (OQ-APP-7, OQ-12) | GET Audit log page (`load`) |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| A viewer opens the path | 1 | Access denied | SC-08, then the map | FR-25, FR-03 |
| Entries made by the server command | 1 | Whether they exist: Unknown (OQ-07) | - | FR-24 |

### FL-12: Create the first admin or a new admin link by server command

| | |
|---|---|
| **User class** | Operator |
| **References** | US-20, FR-09 |
| **Starting point** | A shell inside the app container on the server. Not a screen of the app |
| **Result on success** | An admin exists with a link printed to the screen, for the operator to hand over outside the system |

| Step | Screen | User action | System response | API (TRD §6) |
|---|---|---|---|---|
| 1 | Server terminal | Runs the command with one email | Decides which case applies: no admin yet, so create the admin and a link; or the email is already an admin, so issue a new link and end the old ones | CLI: Admin CLI command |
| 2 | Server terminal | Copies the printed link | Prints the link to the screen only, never to a log | CLI: Admin CLI command |
| 3 | SC-02 | The admin opens the link | As FL-02 | As FL-02 |

**Branches and error cases**

| Condition | At step | What the user sees | Goes to | FR |
|---|---|---|---|---|
| An admin exists and the email is not an admin | 1 | The command refuses and prints no link | Ends | FR-09 |

**User stories with no flow in the app.** US-21 to US-24 (operator: deploy, back up and restore, delete data, change configuration) happen on the server, not in the app; they are in TRD §9 and NFR-07 to NFR-09 and NFR-12. US-25 (work owner) is met by FR-15 and has no user action. US-26 (data owner) fills the template outside the system; the admin's side is FL-09.

## 5. State transitions

Three entities have states that users change: the password setup link, the authorized user, and the session. The status values of villages and sites are not states with transitions. They are computed again for each date range (FR-14, FR-16), so they are listed in §5.4 instead.

**The state names below are descriptive, taken from the FRs.** The Backend Schema is written at the same time. Whether each state is an enum value or follows from columns (for example a used time or an expiry time) is for Backend Schema §6, and the final pass checks these names against it.

### 5.1 Password setup link

![State diagram: password setup link](diagrams/state-password-setup-link.png)

*Source: [`diagrams/state-password-setup-link.drawio`](diagrams/state-password-setup-link.drawio).*

| Current state | Event | Who can do it | Next state | Enforced by FR |
|---|---|---|---|---|
| (none) | Admin adds a user, admin issues a new link, or operator runs the server command | Admin; Operator | active | FR-05, FR-06, FR-09 |
| active | Sets a password that passes the policy | Holder of a password setup link | used (final) | FR-02 |
| active | 72 hours pass | System | expired (final) | FR-02 |
| active | A new link is issued for the same user | Admin; Operator | replaced (final) | FR-06, FR-09 |
| active | The user is removed | Admin | gone with user (final) | FR-07 |

A password that fails the policy leaves the link active (FR-02).

### 5.2 Authorized user

![State diagram: authorized user](diagrams/state-authorized-user.png)

*Source: [`diagrams/state-authorized-user.drawio`](diagrams/state-authorized-user.drawio).*

| Current state | Event | Who can do it | Next state | Enforced by FR |
|---|---|---|---|---|
| (none) | Admin adds the person, or operator creates the first admin | Admin; Operator | no password yet | FR-05, FR-09 |
| no password yet | Sets a password through the link | Holder of a password setup link | password set | FR-02 |
| password set | Sets a new password through a new link | Holder of a password setup link | password set | FR-02, FR-06 |
| no password yet, password set | Removed, when not the last admin | Admin | removed (final) | FR-07 |
| role `viewer` | Role changed to admin | Admin | role `admin` | FR-08 |
| role `admin` | Role changed to viewer, when not the last admin | Admin | role `viewer` | FR-08 |

The role is a second dimension of every state except removed. Self-removal and self-demotion while another admin exists: Unknown (OQ-19).

### 5.3 Session

![State diagram: session](diagrams/state-session.png)

*Source: [`diagrams/state-session.drawio`](diagrams/state-session.drawio).*

| Current state | Event | Who can do it | Next state | Enforced by FR |
|---|---|---|---|---|
| (none) | Sign-in succeeds | Viewer, Admin | active | FR-01 |
| active | A request inside the limits | Viewer, Admin | active | FR-03 |
| active | 8 hours without activity, or 7 days after sign-in | System | ended (final) | FR-03 |
| active | The user sets a password through a link | Holder of a password setup link | ended (final) | FR-02 |
| active | The user is removed | Admin | ended (final) | FR-07 |

Signing out is not a transition, because no source asks for it (OQ-14).

### 5.4 Status values shown on screen (no transitions)

| Applies to | Value | Code name | FR | Open point |
|---|---|---|---|---|
| Village | พบ | `detected` | FR-14 | |
| Village | ตรวจแล้วไม่พบ | `not_detected` | FR-14 | |
| Village | ยังไม่ได้ตรวจ | `not_screened` | FR-14 | Shown or not: OQ-10 |
| Sample, site | เกินเกณฑ์ | `exceedsLimit` | FR-15, FR-16 | Sediment at 33 mg/kg: OQ-06 |
| Sample, site | ต้องตรวจ inorganic | `needsInorganicTest` | FR-15, FR-16 | |
| Sample, site | ไม่เกินเกณฑ์ | None in `GLOSSARY.md` | FR-15, FR-16 | |
| Sample | ผลตรวจไม่พบ | `belowDetection` | FR-15 | Site colour: OQ-11 |
| Site | จุดที่ไม่มีผลในช่วง | `no_samples_in_range` | FR-16, FR-21 | Sites with no samples at all: OQ-17 |

## 6. Menus and actions by user class

The menu is a bar at the top of every signed-in page. The Operator and the Holder of a password setup link have no menu: the operator works on the server, and the link holder sees only SC-02.

| Menu / Action | Viewer | Admin |
|---|---|---|
| Map (SC-03) | View | View |
| Turn layers on or off, choose a range, show sites with no results in range | Yes | Yes |
| Place history (SC-04) | View | View |
| Users (SC-05) in the menu | No | Yes |
| Add a user, issue a link, remove a user, change a role | No | Yes |
| Import (SC-06) in the menu | No | Yes |
| Upload a file, import an earlier file again | No | Yes |
| Audit log (SC-07) in the menu | No | Yes |
| Sign out | Unknown (OQ-14) | Unknown (OQ-14) |
| Change own password | No (X14) | No (X14) |

Hiding a menu item is not the protection. The server checks the role on every admin `load` and form action (TRD §8, FR-03). Data-level permissions are in Backend Schema §7. This table covers only what the user sees on screen.

## 7. Empty states, loading and notifications

- **Empty state:** What the map, the lists and the bar chart show before the first import, or when no place has a result in the chosen range, is Unknown (OQ-APP-3). The side panel shows a prompt to pick a place on the map or in a list until a place is selected, as in the prototype. What SC-06 shows when no earlier file is stored depends on OQ-24.
- **Loading:** No source sets a loading indicator or a maximum wait. Response time targets are Unknown (OQ-12). Whether changing the range waits for the server depends on OQ-TRD-2.
- **Notifications:** None outside the app. The system sends no email (CI4), so every link reaches its user through an admin. In the app, an admin action shows its result on the same page (the new link, the replaced sample types, or the errors). No FR asks for any other notification.

## 8. Change history

| Version | Date | Author | Change |
|---|---|---|---|
| 0.1 | 2026-12-08 | Document-writer (AI agent) | First draft from PRD v0.1, SRS v0.1, TRD v0.1, issues #1, #4, #6, #7, #8, #10, #12, #14, #15, `GLOSSARY.md` and the two prototypes |

## Open questions raised by this document

Provisional IDs. The final document-set pass moves each into SRS §6.4 with a permanent number and replaces the `OQ-APP-n` references above.

| ID | Question | Affects | Owner |
|---|---|---|---|
| OQ-APP-1 | What does the side panel show when the selected place's layer is turned off, or the place has no result in the new range? The prototype clears it. | FL-04, FR-20 | Work owner (unnamed) |
| OQ-APP-2 | Does removing a user or changing a role ask the admin to confirm first? Does an import ask to confirm before it replaces whole sample types? | FL-07, FL-08, FL-09 | Unnamed |
| OQ-APP-3 | What do the map, the lists and the bar chart show before the first import, or when no place has a result in the chosen range? | FL-03, §7 | Unnamed |
| OQ-APP-4 | After a session ends and the user signs in again, do they return to the page they were on, or always to the map (as in the prototype)? | FL-01 | Unnamed |
| OQ-APP-5 | Does the throttled sign-in message say how long to wait? | FL-01, FR-04 | Unnamed |
| OQ-APP-6 | TRD §6 has no read (`load`) row for the Users page and the Import page, though both show a list (users; earlier files, by OQ-24). Add them to TRD §6. | FL-05, FL-09, FL-10, TRD §6 | Unknown (OQ-TRD-1) |
| OQ-APP-7 | In what order are audit log entries shown, and can an admin filter them? | FL-11, FR-25 | Unnamed |
| OQ-APP-8 | How does a site with no samples in the range (`no_samples_in_range`) look on the map when the user chooses to show it? #8 gives it no colour. | FL-03, FR-21, SRS §3.1 | Work owner (unnamed) |
