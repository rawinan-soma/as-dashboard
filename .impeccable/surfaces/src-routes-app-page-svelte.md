---
version: 1
slug: "src-routes-app-page-svelte"
primary_target: "src/routes/(app)/+page.svelte"
related_targets: []
---

# Map page (SC-03 + SC-04)

Mode: Operate. Desktop only, at least 1280 px wide, Thai UI. Used at a desk and projected in meeting rooms about equally. Pilot scale: one district, a few dozen places per sample type.

Audience and job: field public health staff read place by place to decide where to re-screen or re-sample; executives glance to see where the problem is. The executive's answer comes from marker colour on the map plus per-status counts in each sample type's list heading. No extra summary strip.

Proof and content: statuses come from the Status judge against configured thresholds. The legend and the history view name each threshold's source announcement, the sediment caveat, the not-detected rule and the hollow grey marker.

Constraints: no popups, no clustering, no remembered layers or range, no sign-out, no cross-type severity ranking. Use glossary words only; never ไม่ผ่าน, ปลอดภัย, อันตราย, ปนเปื้อน, เสี่ยง.

Open: the Thai UI font (Noto Sans Thai or Anuphan, tabular figures); whether the floating range card hides important markers at 1280 px, in which case it moves to the map's bottom edge.

## Direction contract

THESIS: The familiar map dashboard at the craft level of mainstream map tools (Google Maps, Felt, Mapbox Studio). The map answers where; the side panel answers how much and since when. It refuses a themed world and a KPI-tile header above the map.

OWN-WORLD: White ground and header, a floating side panel and range card over a full-bleed map, white cards, 1px hairline borders, soft radius, soft shadows only on the two floaters. One blue accent only for selection, focus, the primary action and the range brush. Red, yellow, green and the grey outline belong to status and appear nowhere else. One Thai sans family with tabular figures. Standard Leaflet controls and OSM tiles.

STORY: The visitor sees every on-layer place coloured by status, reads per-status counts per sample type, trusts each colour because its threshold and source are stated, then selects a place and reads its real values over time with the chosen range marked.

FIRST VIEWPORT: A 56 px white header with the product name and the menu (แผนที่, and for admins ผู้ใช้, นำเข้า, บันทึกการกระทำ). The map runs full-bleed under everything below the header. A floating 380 px side panel card sits inset at the left over the map, full available height, holding top to bottom the layer switches with the legend, one worst-first list per sample type with sticky headings and status counts, and the history of the selected place. A collapse control folds the panel to a slim strip so the map is clear for projection; it always starts open and nothing is remembered. A floating card about 640 px wide, centred in the map area left visible by the panel, holds the monthly result bars and the range brush. Markers are status-coloured circular pins with a lucide type icon (OQ-56). The map fits its data inside the visible area, never under the panel. OSM attribution sits at the bottom right. The primary action is selecting a place on the map or in a list.

FORM: The category standard (canon), chosen by the owner as the standing exit over the rolled direction; seed:395cb2a92a79cae7.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
