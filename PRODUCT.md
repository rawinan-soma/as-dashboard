# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Decided in the TRD (`docs/specs/trd.en.md` §3, TD-01 to TD-21): SvelteKit 2 + Svelte 5 on Node 24, strict TypeScript, Tailwind CSS v4 + daisyUI 5, Leaflet 1.9 in a hand-written Svelte component, hand-written SVG charts with `d3-scale` and `d3-brush`. The app is built on `dev` (spec #23): data lives in PostgreSQL through Drizzle, users sign in with email and password, and the pilot deployment (Docker Compose behind Cloudflare Tunnel, nightly backups, operator runbook in `docs/runbook.md`) is ready but not yet run on the real server.

## Users

Two groups read the map as viewers (ผู้ดู, about 30 people):

- **Field public health staff** (for example provincial and district health offices, sub-district health promoting hospitals). They use the map to decide where to re-screen, where to sample again, and what to tell a community. They read it closely, place by place, and open history often.
- **Executives and policy decision-makers.** They open it occasionally to grasp the situation of an area and decide or order action. They need the overall picture to be right at a glance, without misreading a status.

Admins (ผู้ดูแล, 1 to 3) do everything a viewer does, import the Excel file, and manage who has access. The operator (ผู้ดูแลเซิร์ฟเวอร์) runs the server and never uses the app as an operator. Roles, not people: one person may hold several. See `GLOSSARY.md` and SRS §2.3.

## Product Purpose

Show every arsenic result of an area on one map: village urine screening counts, water sources (แหล่งน้ำ), waterworks systems (ระบบประปา), drinking water (น้ำดื่ม), aquatic animals, sediment and agricultural produce (ผลิตผลทางการเกษตร), each judged against one fixed Thai threshold per sample type (one per produce group for agricultural produce), to authorized users only. It exists because these kinds of results were never read together, are easy to misread against Thai standards, and the village counts are sensitive. Success at the end of the pilot: viewers see the real results of all seven types on one map, every status matches the configured thresholds, and nobody outside the authorized list saw the data (PRD §3).

## Positioning

A map that refuses to over-claim. Each sample type is judged only against its own Thai standard, with the standard's limits made explicit: a total arsenic result at or above an inorganic limit, in aquatic animals or rice, reads as "needs inorganic test" (ต้องตรวจ inorganic), not as exceeding; an unscreened village is never shown as clean; the sediment threshold is labelled as protecting bottom-living animals, not people; urine 100 mcg/L is a screening value, not a diagnosis. Severity is never compared across sample types.

## Operating Context

- Desktop browsers only (latest Chrome and Firefox), screens at least 1280 px wide. No phone support in the pilot.
- Thai UI only; dates in the Buddhist era (พ.ศ.), times in Asia/Bangkok.
- One map page with layer toggles, a monthly bar chart with a range brush, a side panel with per-type lists (worst first) and place history. No popups; history lives in the side panel.
- Admins prepare data outside the app in a fixed Excel template (two sheets per sample type, fourteen data sheets in all) and upload it; an import replaces each present sample type wholesale or rejects the whole file.
- Access is granted by an admin after confirming identity outside the system; password setup links are sent by hand, no email is sent by the system.
- Pilot hosting on a private Proxmox server behind Cloudflare Tunnel. Development uses made-up data; the pilot uses real data.

## Capabilities and Constraints

Full requirements live in `docs/specs/` (PRD, SRS, TRD, App Flow, Backend Schema). Durable constraints that shape any design:

- **Icon encodes sample type; colour encodes status.** Every marker is a circular pin filled with its status colour, with a Lucide icon inside: `house` = village, `droplet` = water source, `faucet` = waterworks system, `glass-water` = drinking water, `fish-symbol` = aquatic animal, `layers` = sediment, `wheat` = agricultural produce (OQ-56, OQ-57, OQ-58, OQ-59).
- **One ระบบประปา site is one waterworks system**, and holds treated water only. Raw water is แหล่งน้ำ. The threshold is 0.01 mg/L, from the Department of Health's 2569 announcement. Only the latest collection date counts, so a later result from another part of the system can hide an earlier exceedance. This is an accepted trade-off (R12); the earlier result stays in the system's history.
- **น้ำดื่ม is water provided for drinking**, such as bottled water, vending machine water or water from a filter. One site is the point where the water was collected. Water straight from a waterworks tap is ระบบประปา, and water taken straight from a source is แหล่งน้ำ, even if people drink it. The threshold is 0.01 mg/L, from Ministry of Public Health announcement No. 462. That announcement covers water in sealed containers, and the dashboard uses its limit for all น้ำดื่ม (OQ-58). Never claim that it legally governs vending machine or filtered water.
- **ผลิตผลทางการเกษตร is rice and other crops that people eat**, with no livestock and no unhusked rice (ข้าวเปลือก). One site is the point where the sample was collected. Each sample belongs to one produce group (กลุ่มผลิตผล) and is judged by the limit of that group, from Ministry of Public Health announcement No. 414: polished rice (ข้าวขัดสี) 0.2 mg/kg and husked rice (ข้าวกล้อง) 0.35 mg/kg of inorganic arsenic, and other crops (พืชอื่น) 2 mg/kg of total arsenic (OQ-59). Never convert a total result to inorganic.
- **Status colours are fixed:** green = within limit / screened, not detected (including lab "not detected"); yellow = needs inorganic test; red = exceeds / detected; hollow grey outline = site with no samples in range. Grey is used for nothing else. Red-green colour-blind difficulty is a known, accepted cost (R9); do not change the colours without reopening issue #8.
- Village counts appear only in the side panel, never on the map. Unscreened villages are not drawn on the map.
- Overlapping markers stay at their real coordinates; no clustering, no popups.
- Layers and date range are not remembered in the URL or browser.
- No sign-out button, no self sign-up, no forgot-password button, no self password change.
- OSM attribution must always be visible on the map.
- Use glossary terms (`GLOSSARY.md`); avoid words like ปลอดภัย, อันตราย, ปนเปื้อน, เสี่ยง for statuses.
- Open: milestone dates (OQ-04); hosting, mobile use and export after the pilot (OQ-08).

## Brand Commitments

Name: "Dashboard แผนที่สารหนู". No agency logo or identity guideline is binding yet; the owner may add one later. Until then, do not invent agency branding.

Visual register (owner's choice, 2026-12-09): the familiar map-dashboard standard, executed at full craft, with no themed world. The craft bar is mainstream map tools such as Google Maps, Felt and Mapbox Studio: their finish level, not their look.

## Evidence on Hand

- Product specs and diagrams: `docs/specs/` (Thai and English), `docs/specs/diagrams/`.
- Domain terms: `GLOSSARY.md`.
- No real data in the repository; development uses made-up data. Threshold sources are Thai government announcements named in configuration. No testimonials, case studies or usage metrics exist; do not fabricate any.

## Product Principles

1. **Never let a status say more than the standard allows.** Wording, colour and placement must keep total vs inorganic, screened vs unscreened, and human vs ecological thresholds distinct.
2. **Right at a glance for the executive, deep on demand for the field officer.** The map answers "where is the problem" without opening anything; the side panel holds the numbers and history.
3. **Each sample type stands on its own threshold.** No cross-type ranking or blended severity.
4. **Sensitive by default.** Village counts stay behind authorization and off the map surface.
5. **Fewer, firm features.** Deliberate absences (popups, clustering, email, sign-out) are decisions, not gaps.

## Accessibility & Inclusion

Thai-language users on desktop. Status is always double-encoded with a marker icon for type, and status words appear in the side panel and legend, so colour is not the only carrier of meaning there. The red/yellow/green map palette is kept despite colour-blind cost by explicit owner decision (R9). No WCAG level is mandated in the specs.
