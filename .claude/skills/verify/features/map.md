# Map dashboard

Any visitor sees the arsenic results on a map: one marker per place, coloured by whether its latest result in the chosen time range reaches the threshold. A side panel turns kinds of data on and off and lists the places.

## Sub-features

- `map-markers` shows a marker for each place with a result in range.
- `map-layers` hides and shows a kind (village, water, waterworks system, drinking water, aquatic animal, sediment, agricultural produce) with its checkbox.
- `map-list` lists places per kind with counts above and under the threshold.

## How to get to it (user POV)

- Open `/`. The header link `แผนที่` returns to it from any page.

## Driving it with Playwright

Preconditions:

- A running instance (`launch.sh <port>`). The journey signs in as the viewer; an admin sees the same map.
- Seed data: 58 markers in the default range.

- **Open the map.** Run `drive.mjs <port> map`. The element labelled `แผนที่` is visible and `.place-marker` count is above zero (fact `markersAtStart`, 58 on the seed).
- **Turn a layer off.** The journey unchecks the first checked box in `section[aria-labelledby="layers-heading"]` (`หมู่บ้าน` on the seed). The marker count drops (fact `markersAfterLayerOff`, 44 on the seed).
- **Show ระบบประปา alone.** The journey unchecks every layer (no marker is left), then checks `ระบบประปา`. Only its markers return (fact `waterSupplyMarkers`, 6 on the seed).
- **Open one system.** It chooses `ระบบประปาบ้านท่าข้ามทอง` in `#list-water_supply`. The history section shows its three results with dates (fact `waterSupplyHistory`), the 0.01 mg/L threshold and the Department of Health announcement.
- **Do the same for น้ำดื่ม.** Its markers show alone (fact `drinkingWaterMarkers`, 6 on the seed). `ตู้น้ำหยอดเหรียญบ้านท่าข้ามทอง` in `#list-drinking_water` opens with three dated results (fact `drinkingWaterHistory`), the 0.01 mg/L threshold and the Ministry of Public Health announcement No. 462.
- **Do the same for ผลิตผลทางการเกษตร.** Its markers show alone (fact `produceMarkers`, 6 on the seed). `ตลาดบ้านท่าข้ามทอง` in `#list-agricultural_produce` opens with one result of each produce group (fact `produceHistory`), the three limits, a limit line for each group and the Ministry of Public Health announcement No. 414.
- **Proof.** `01-dashboard.png` and `02-layer-off.png` show the panel and the map before and after. `03-water_supply-only.png` and `04-water_supply-place.png` show the ระบบประปา layer and the open system. `05-drinking_water-only.png` and `06-drinking_water-place.png` show the same for น้ำดื่ม, and `07-agricultural_produce-only.png` and `08-agricultural_produce-place.png` for ผลิตผลทางการเกษตร.

## Gotchas

- Tiles are blocked, so the map background is grey. Judge markers, not the base map.
- Markers sit in a Leaflet pane that renders after hydration. Count with `expect.poll`, not once.
- The default time range hides places with no result in range unless `แสดงจุดที่ไม่มีผลในช่วง` is on.
