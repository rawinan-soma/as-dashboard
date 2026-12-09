# Admin guard

A viewer reaches no admin page, admin form action or admin endpoint. An admin page opened as a document shows the error page under the app header with the message `หน้านี้สำหรับผู้ดูแลเท่านั้น`.

## Sub-features

- `guard-pages` refuses `/admin/users`, `/admin/import` and `/admin/audit` with 403.
- `guard-encoded` refuses the percent-encoded path `/%61dmin/users` the same way.
- `guard-actions` refuses a POST to an admin form action, such as `/admin/users?/add`.
- `guard-endpoints` refuses admin endpoints, such as `/admin/import/template`.

## How to get to it (user POV)

- A viewer types an admin URL, follows an old link, or submits a saved form.

## Driving it with Playwright

Preconditions:

- A viewer instance (`launch.sh <port> viewer`). `doctor.sh` prints `role viewer (GET /admin/users -> 403)`.

- **Open each admin page.** Run `drive.mjs <port> admin-guard`. Each page answers 403 and shows `หน้านี้สำหรับผู้ดูแลเท่านั้น` (fact `pagesRefused`).
- **Post a form action.** The journey posts the add-user form with a same-origin `origin` header. It answers 403 from the guard, not SvelteKit's cross-site check.
- **Fetch an endpoint.** `GET /admin/import/template` answers 403 (fact `actionAndEndpointRefused`).
- **Proof.** `01-refused-page.png` shows the error page.

## Gotchas

- The browser logs each 403 as a console error. The journey declares that with `expectedConsole`.
- Without the `origin` header SvelteKit refuses the POST itself, which would pass for the wrong reason.
- The guard decides on the matched route id, so a new admin route is covered without a change here. Add its path to `ADMIN_PAGES` anyway.
