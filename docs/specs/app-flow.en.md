# App Flow Document: Arsenic map dashboard (Dashboard แผนที่สารหนู)

| | |
|---|---|
| **Document owner** | @rawinan-soma (OQ-05) |
| **Platform** | Web, desktop browser on a computer screen (NFR-13) |
| **Version** | 0.9 |
| **Date** | 2026-12-24 |
| **Status** | Draft |
| **Derived from** | [PRD](prd.en.md) v0.6, [SRS](srs.en.md) v0.13, [TRD](trd.en.md) v0.13, all Draft (the owner's `complete-document` command is the go-ahead to derive from a Draft). [Backend Schema](backend-schema.en.md) v0.5 (Draft) is updated with it; the first drafts were written at the same time, and their final pass checked the states and status values in §5 against its §6. The map prototype on branch `prototype/map-layers` (`?variant=D`, the layout #8 agreed) and the login prototype on branch `prototype/password-login` (#15). |

> **This document owns screens, routes, user flows, state transitions and menus by role.** UI rules that are requirements, and copy that carries a decision, live in SRS §3.1. Every flow cites the US-nn and FR-nn it comes from.

**This document was written before the code.** The app is now built. Each screen and flow below follows the FRs and the closed issues. Where this document takes a detail from a prototype, it says "as in the prototype". The prototypes are throwaway code, and the issues win where they differ. Only `/login` and `/setup/[token]` come from the login prototype (TRD §6). This document sets the other paths. The questions this document raised are OQ-45 to OQ-52 in SRS §6.4. The repo owner has answered them and every other question this document cited. Each decision is cited as (OQ-nn) where it applies.

**Copy.** The UI is in Thai only. Dates show Buddhist-era (พ.ศ.) years. Timestamps are stored in UTC and shown in Asia/Bangkok time (OQ-18). Copy below says what a message means, not its final wording. Load-bearing strings are in SRS §3.1.

## 1. Usage overview

A **Viewer** signs in and works on one page, the map (SC-03). They switch the seven layers on or off, pick a range of months, read each place's sample type by marker icon and its status by marker colour, scan the worst-first lists in the side panel, and open a place to see its full history with actual values. An **Admin** does all of that, and also uses three admin pages: Users (SC-05) to add and remove authorized users, change roles, issue password setup links and edit real names and agencies; Import (SC-06) to replace sample types from one `.xlsx` file, or download an earlier file to import it again; and the Audit log (SC-07). A **Holder of a password setup link** opens the link once, sets a password (SC-02), and then signs in. The **Operator** does not use the app's pages. They run one server command inside the container to create the first admin or a new admin link from an email alone (FL-12, OQ-38), and do deployment, backup and data deletion outside the app (TRD §9).

## 2. Sitemap

![Sitemap](diagrams/sitemap.png)

*Source: [`diagrams/sitemap.drawio`](diagrams/sitemap.drawio).*

## 3. Screens and routes

| Screen ID | Screen name | Path | Purpose | User classes with access | FR | Wireframe |
|---|---|---|---|---|---|---|
| SC-01 | Sign in | `/login` (as in the prototype) | Sign in with email and password. Shows a refusal when the credentials are wrong or the attempt is throttled. | Everyone (no session needed) | FR-01, FR-04 | None |
| SC-02 | Set password | `/setup/[token]` (as in the prototype) | Check the link, then set a new password. Shows the email the link belongs to, as in the prototype. Shows "this link can no longer be used" when the link is not valid. | Holder of a password setup link | FR-02, NFR-02 | None |
| SC-03 | Map | `/` | The one map with seven layers (villages, water sources, waterworks systems, drinking water, aquatic animals, sediment, agricultural produce), the layer switches and legend, the monthly bar chart with a range slider, the option to show sites with no samples in the range, and the side panel with one worst-first list per sample type. Layers and range are not kept in the URL (X17). | Viewer, Admin | FR-14, FR-15, FR-16, FR-17, FR-18, FR-19, FR-21, FR-22, FR-23 | Map prototype `?variant=D` on `prototype/map-layers` |
| SC-04 | Place history | None: a region of the side panel on SC-03 | A chart and a table of every result of one place, the results in the chosen range marked, the actual values, and the threshold's announcement. For a village, the number screened and the number at 100 mcg/L or more per screening date. It has no path of its own because it marks the chosen range, which lives only on the page (X17). | Viewer, Admin | FR-20, FR-22 | Map prototype `?variant=D` |
| SC-05 | Users | `/admin/users` | The list of authorized users with email, real name, agency and role, marking each user who has not set a password yet (OQ-55). Add a user, issue a new link, remove a user, change a role, edit a user's real name and agency (FR-26). Asks to confirm before a removal or a role change (OQ-46). Remove and the role control are disabled on the admin's own row (OQ-19). Shows a new link once, right after it is created. | Admin | FR-05, FR-06, FR-07, FR-08, FR-26 | None |
| SC-06 | Import | `/admin/import` | Upload one `.xlsx` file, see every error with sheet, row and column, or see which sample types were replaced. After the checks pass, it shows for each sample type in the file the rows in the dashboard now and the rows in the file, marks types not in the file as untouched, and asks to confirm (OQ-46, OQ-53). While a check or an import runs, the button that sent it shows that it is working and is disabled (OQ-54). The import history lists every earlier imported file with a download. To import one again, the admin downloads it and uploads it (OQ-24). | Admin | FR-10, FR-11, FR-12, FR-13 | None |
| SC-07 | Audit log | `/admin/audit` | Read who did which admin action and when. Read only. Newest first, 50 entries per page, no filter (OQ-51). | Admin | FR-24, FR-25 | None |
| SC-08 | Access denied | None: the error page shown in place of an admin page | Tells a viewer that the page is for admins only, with a way back to the map. | Viewer | FR-03, FR-25 | None |

**Why a new link is shown only once (SC-05).** The system stores a link token only as a hash (TD-06), so it cannot show the link again later. An admin who lost a link issues a new one (FL-06).

## 4. User flows

Each flow is one draw.io diagram. Blue boxes are screens (SC-nn) with the user action and the API, white boxes are system responses, yellow diamonds are decisions, red boxes are what the user sees on an exception path, grey dashed boxes happen outside the app, and notes hold cases that are not a step. Each branch names its FR. API labels cite the TRD §6 rows by method and description, because TRD §6 leaves the paths to this document. "Map page load" means the TRD §6 row "GET (`load`) Map page". It sends every result of every place once, and the browser computes the statuses, so layer switches, the range slider and the no-results option call no server (OQ-28). No diagram holds an open question.

### FL-01: Sign in

| | |
|---|---|
| **User class** | Viewer, Admin |
| **References** | US-11, FR-01, FR-03, FR-04 |
| **Starting point** | SC-01. The user has set a password through a link (FL-02). They arrive by opening the app with no valid session (FR-03) or after FL-02. |
| **Result on success** | The user has a session (FR-01) and always lands on the map, SC-03, not the page they were on before (OQ-48) |

![FL-01 flow](diagrams/flow-sign-in.png)

*Source: [`diagrams/flow-sign-in.drawio`](diagrams/flow-sign-in.drawio). Main path, plus branches for sign-in throttled, with the wait in minutes and only failed attempts counted (FR-04, OQ-21, OQ-49), wrong email or password with one message for both (FR-01, OQ-22), forgotten password (FR-01, FR-06), session expired on a later request (FR-03).*

### FL-02: Set a password through a link

| | |
|---|---|
| **User class** | Holder of a password setup link |
| **References** | US-11, US-12, FR-02, NFR-02 |
| **Starting point** | The person received a link from an admin outside the system (FL-05, FL-06) or from the operator's server command (FL-12) |
| **Result on success** | The new password is set, the link is used up, the person's other sessions have ended, and they are on SC-01 to sign in |

![FL-02 flow](diagrams/flow-set-password.png)

*Source: [`diagrams/flow-set-password.drawio`](diagrams/flow-set-password.drawio). Main path, plus branches for link no longer usable when opened or when submitted (FR-02), password fails the policy (FR-02, NFR-02), person already had a password (FR-02).*

### FL-03: Read the map

| | |
|---|---|
| **User class** | Viewer, Admin |
| **References** | US-01, US-02, US-04, US-05, US-06, US-08, US-09, US-10, FR-14, FR-15, FR-16, FR-17, FR-18, FR-19, FR-21, FR-22, FR-23 |
| **Starting point** | Signed in, on SC-03 |
| **Result on success** | The user sees each place's status for the layers and months they chose |

![FL-03 flow](diagrams/flow-read-map.png)

*Source: [`diagrams/flow-read-map.drawio`](diagrams/flow-read-map.drawio). Main path, plus branches for all layers off (FR-19), display cases (FR-14, FR-16, FR-17, OQ-06, OQ-10, OQ-11), sites with no samples in the range (FR-21, OQ-17, OQ-52), overlapping markers (FR-17), nothing imported or nothing in the range (FR-17, FR-19, OQ-47), tile provider down (FR-23), session expired (FR-03).*

### FL-04: See a place's history

| | |
|---|---|
| **User class** | Viewer, Admin |
| **References** | US-03, US-07, US-09, FR-20, FR-22 |
| **Starting point** | On SC-03 with at least one layer on |
| **Result on success** | The side panel shows every result of the place, with the ones in the chosen range marked |

![FL-04 flow](diagrams/flow-place-history.png)

*Source: [`diagrams/flow-place-history.drawio`](diagrams/flow-place-history.drawio). Main path, plus branches for several samples on the latest date (FR-16), a result of ตรวจไม่พบ (FR-15, OQ-11), sediment at 33 mg/kg or more (OQ-06), the place's layer turned off (FR-20, OQ-45), no result in the new range (FR-20, OQ-45).*

### FL-05: Add an authorized user

| | |
|---|---|
| **User class** | Admin |
| **References** | US-16, FR-05, FR-06, FR-24 |
| **Starting point** | On SC-05. The admin received the person's email directly from that person or their supervisor, outside the system (#7) |
| **Result on success** | The person is an authorized user with no password yet, and the admin has a link to send them outside the system |

![FL-05 flow](diagrams/flow-add-user.png)

*Source: [`diagrams/flow-add-user.drawio`](diagrams/flow-add-user.drawio). Main path, plus branches for a viewer sends the action (FR-03), missing fields or an email with no @ (FR-05, OQ-20), email already a user in any letter case (FR-05, OQ-20), link not copied (FR-06).*

### FL-06: Issue a new password setup link

| | |
|---|---|
| **User class** | Admin |
| **References** | US-12, FR-06, FR-24 |
| **Starting point** | On SC-05. A user forgot the password, or never used the first link |
| **Result on success** | That user has exactly one valid link, the new one, and the admin has it to send outside the system |

![FL-06 flow](diagrams/flow-issue-link.png)

*Source: [`diagrams/flow-issue-link.drawio`](diagrams/flow-issue-link.drawio). Main path, plus branches for user removed in the meantime (FR-06), user still has a working password (FR-06).*

### FL-07: Remove an authorized user

| | |
|---|---|
| **User class** | Admin |
| **References** | US-17, US-18, FR-07, FR-24 |
| **Starting point** | On SC-05 |
| **Result on success** | The user is gone from the list. Their sessions and links no longer work, and their next request gets the sign-in page |

![FL-07 flow](diagrams/flow-remove-user.png)

*Source: [`diagrams/flow-remove-user.drawio`](diagrams/flow-remove-user.drawio). Main path, plus branches for confirm or cancel (OQ-46), last admin (FR-07), one's own account, where remove is disabled (FR-07, OQ-19).*

### FL-08: Change a user's role

| | |
|---|---|
| **User class** | Admin |
| **References** | US-18, FR-08, FR-24 |
| **Starting point** | On SC-05 |
| **Result on success** | The user's role is the new role |

![FL-08 flow](diagrams/flow-change-role.png)

*Source: [`diagrams/flow-change-role.drawio`](diagrams/flow-change-role.drawio). Main path, plus branches for confirm or cancel (OQ-46), last admin (FR-08), one's own role, where the control is disabled (FR-08, OQ-19), target signed in now, who gets the new role on their next request (FR-03, FR-08, OQ-15).*

### FL-09: Import an Excel file

| | |
|---|---|
| **User class** | Admin |
| **References** | US-13, US-14, US-26, FR-10, FR-11, FR-12, FR-24 |
| **Starting point** | On SC-06, with a file filled from the import template (SRS §2.7) |
| **Result on success** | Every sample type whose sheet pair is in the file is replaced. Other types are untouched. The original file is stored with who imported it and when |

![FL-09 flow](diagrams/flow-import-file.png)

*Source: [`diagrams/flow-import-file.drawio`](diagrams/flow-import-file.drawio). Main path, plus branches for session expired (FR-03), not `.xlsx` (FR-10), missing sheet of a pair (FR-10), row errors (FR-11), confirm or cancel after the checks pass (OQ-46), where the confirm sends the same file again and every check runs again (OQ-53), saving fails, where the data, the stored file and the audit entry are one transaction and nothing changes (FR-10, FR-12, FR-24, OQ-26).*

### FL-10: Import an earlier file again

| | |
|---|---|
| **User class** | Admin |
| **References** | US-15, FR-12, FR-13, FR-24 |
| **Starting point** | On SC-06. At least one earlier original file is stored (FR-12) |
| **Result on success** | The same as a successful FL-09 with that file. The audit log records it as an ordinary import (OQ-41) |

![FL-10 flow](diagrams/flow-reimport-file.png)

*Source: [`diagrams/flow-reimport-file.drawio`](diagrams/flow-reimport-file.drawio). Main path: download the file from the import history, then upload it through FL-09 (OQ-24). A note covers an earlier file that fails today's checks (FR-13, FR-11).*

### FL-11: Read the audit log

| | |
|---|---|
| **User class** | Admin |
| **References** | US-19, FR-24, FR-25 |
| **Starting point** | Signed in as an admin |
| **Result on success** | The admin sees who did which admin action and when |

![FL-11 flow](diagrams/flow-audit-log.png)

*Source: [`diagrams/flow-audit-log.drawio`](diagrams/flow-audit-log.drawio). Main path, with entries newest first, 50 per page and no filter (OQ-51), plus a branch for a viewer opens the path (FR-25, FR-03). A note says the server command writes no entry (FR-24, OQ-07).*

### FL-12: Create the first admin or a new admin link by server command

| | |
|---|---|
| **User class** | Operator |
| **References** | US-20, FR-09 |
| **Starting point** | A shell inside the app container on the server. Not a screen of the app |
| **Result on success** | An admin exists with a link printed to the screen, for the operator to hand over outside the system |

![FL-12 flow](diagrams/flow-admin-command.png)

*Source: [`diagrams/flow-admin-command.drawio`](diagrams/flow-admin-command.drawio). Main path, plus branches for no admin yet, email already an admin, or an admin exists and the email is not one (FR-09). The command takes an email only. Real name and agency stay empty until an admin fills them in through FL-13 (OQ-38). Nothing the command does is written to the audit log (OQ-07).*

### FL-13: Edit a user's real name and agency

| | |
|---|---|
| **User class** | Admin |
| **References** | FR-26, FR-03 |
| **Starting point** | On SC-05. A user's real name or agency is empty, as for an admin the server command created (OQ-38), or out of date |
| **Result on success** | The user's real name and agency are updated. No audit entry is written, because this is not one of the four logged actions (FR-26) |

![FL-13 flow](diagrams/flow-edit-user.png)

*Source: [`diagrams/flow-edit-user.drawio`](diagrams/flow-edit-user.drawio). Main path, plus a branch for a viewer sends the action (FR-03).*

**User stories with no flow in the app.** US-21 to US-24 (operator: deploy, back up and restore, delete data, change configuration) happen on the server, not in the app; they are in TRD §9 and NFR-07 to NFR-09 and NFR-12. US-25 (work owner) is met by FR-15 and has no user action. US-26 (data owner) fills the template outside the system; the admin's side is FL-09.


## 5. State transitions

Three entities have states that users change: the password setup link, the authorized user, and the session. Each transition reads `event · user class · FR`. The state names are descriptive, taken from the FRs. None of them is a stored status: Backend Schema §6 gives these entities no status column, so each state shows the derived state from Backend Schema §6 in brackets, `[schema: ...]`.

### 5.1 Password setup link

![State diagram: password setup link](diagrams/state-password-setup-link.png)

*Source: [`diagrams/state-password-setup-link.drawio`](diagrams/state-password-setup-link.drawio).*

### 5.2 Authorized user

![State diagram: authorized user](diagrams/state-authorized-user.png)

*Source: [`diagrams/state-authorized-user.drawio`](diagrams/state-authorized-user.drawio).*

### 5.3 Session

![State diagram: session](diagrams/state-session.png)

*Source: [`diagrams/state-session.drawio`](diagrams/state-session.drawio).*

### 5.4 Status values shown on screen (no transitions)

The status values of villages, samples and sites are not states with transitions. They are computed again for each date range (FR-14, FR-16). Each box gives the value, its code name, and the decision that settled how it shows (OQ-nn).

![Status values shown on screen](diagrams/status-values.png)

*Source: [`diagrams/status-values.drawio`](diagrams/status-values.drawio).*

## 6. Menus and actions by user class

The menu is a bar at the top of every signed-in page. The Operator and the Holder of a password setup link have no menu: the operator works on the server, and the link holder sees only SC-02.

| Menu / Action | Viewer | Admin |
|---|---|---|
| Map (SC-03) | View | View |
| Turn layers on or off, choose a range, show sites with no results in range | Yes | Yes |
| Place history (SC-04) | View | View |
| Users (SC-05) in the menu | No | Yes |
| Add a user, issue a link, remove a user, change a role, edit real name and agency | No | Yes |
| Remove or change the role of one's own account | No | No: disabled on the own row (OQ-19) |
| Import (SC-06) in the menu | No | Yes |
| Upload a file, download an earlier file to import it again | No | Yes |
| Audit log (SC-07) in the menu | No | Yes |
| Sign out | No (OQ-14) | No (OQ-14) |
| Change own password | No (X14) | No (X14) |

Hiding a menu item is not the protection. The server checks the role on every admin `load` and form action (TRD §8, FR-03). Data-level permissions are in Backend Schema §7. This table covers only what the user sees on screen. There is no sign-out: a session ends only when it expires, when the user sets a password through a link, or when the user is removed (FR-03, OQ-14).

## 7. Empty states, loading and notifications

- **Empty state:** Before the first import, and when no place has a result in the chosen range, the map, the lists and the bar chart show one message, "ไม่มีข้อมูล" (OQ-47). The side panel shows a prompt to pick a place on the map or in a list until a place is selected, as in the prototype. When no earlier file is stored, the import history on SC-06 shows the same message.
- **Loading:** The only loading indicator is on SC-06: while a check or an import runs, the button that sent it shows that it is working and is disabled, with no percentage or progress bar (OQ-54). The map loads in 3 seconds or less, and a check or an import finishes in 60 seconds or less (OQ-12, OQ-53). Changing the layers or the range does not wait for the server, because the map page load already sent every result (OQ-28).
- **Notifications:** None outside the app. The system sends no email (CI4), so every link reaches its user through an admin. In the app, an admin action shows its result on the same page (the new link, the replaced sample types, or the errors). Removing a user, changing a role and importing a file first ask the admin to confirm (OQ-46). No FR asks for any other notification.

## 8. Change history

| Version | Date | Author | Change |
|---|---|---|---|
| 0.1 | 2026-12-08 | Document-writer (AI agent) | First draft from PRD v0.1, SRS v0.1, TRD v0.1, issues #1, #4, #6, #7, #8, #10, #12, #14, #15, `GLOSSARY.md` and the two prototypes. Final consistency pass for the document set: OQ-APP-1 to OQ-APP-8 registered in SRS §6.4 as OQ-45 to OQ-52 and the closing list removed; §5 maps each state to Backend Schema §6; the Users and Import page `load` rows now exist in TRD §6 |
| 0.2 | 2026-12-09 | Document-writer (AI agent) | Diagrams first, at the owner's request and per the updated template: one draw.io flow diagram per FL-nn replaces the step and branches tables; the state diagrams now carry `event · user class · FR` and the Backend Schema §6 derived state on each state, replacing the transition and mapping tables; the §5.4 status table became a diagram; the sitemap carries routes and flow IDs. No ID, rule or open question changed |
| 0.3 | 2026-12-09 | Document-writer (AI agent) | Resolved open questions per the repo owner's answers (OQ-05, OQ-06, OQ-07, OQ-10, OQ-11, OQ-12, OQ-14, OQ-15, OQ-16, OQ-17, OQ-18, OQ-19, OQ-20, OQ-21, OQ-22, OQ-24, OQ-25, OQ-26, OQ-28, OQ-38, OQ-41, OQ-44, OQ-45 to OQ-52). Confirm steps in FL-07, FL-08 and FL-09; FL-10 is now download and upload again; new FL-13 and its diagram for FR-26; no purple open-question boxes remain in the diagrams |
| 0.4 | 2026-12-09 | Document-writer (AI agent) | Recorded OQ-53 and OQ-54 from the Import page design brief: SC-06 confirms with the rows now and the rows in the file, the confirm sends the file again and every check runs again, and the Import page's buttons show a working state; FL-09 diagram updated |
| 0.5 | 2026-12-09 | Document-writer (AI agent) | Recorded OQ-55 from the Users page design brief: SC-05 marks each user who has not set a password yet |
| 0.6 | 2026-12-09 | Document-writer (AI agent) | §1: the user reads the sample type by marker icon and the status by colour, not by shape (OQ-56). |
| 0.7 | 2026-12-24 | Craftman (AI agent) | Added ระบบประปา as the fifth layer (issue #57, OQ-57): §1, SC-03, and the sitemap and FL-03 diagrams. The FL-03 diagram also says icon instead of shape (OQ-56). |
| 0.8 | 2026-12-24 | Craftman (AI agent) | Added น้ำดื่ม as the sixth layer (issue #64, OQ-58): §1, SC-03, and the sitemap and FL-03 diagrams. |
| 0.9 | 2026-12-24 | Craftman (AI agent) | Added ผลิตผลทางการเกษตร as the seventh layer (issue #65, OQ-59): §1, SC-03, and the sitemap, FL-03 and FL-04 diagrams. |
