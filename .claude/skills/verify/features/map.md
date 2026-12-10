# Map dashboard

Any visitor sees the arsenic results on a map: one marker per place, coloured by whether its latest result in the chosen time range reaches the threshold. A side panel turns kinds of data on and off and lists the places.

## Sub-features

- `map-markers` shows a marker for each place with a result in range.
- `map-layers` hides and shows a kind (village, water, aquatic animal, sediment) with its checkbox.
- `map-list` lists places per kind with counts above and under the threshold.

## How to get to it (user POV)

- Open `/`. The header link `แผนที่` returns to it from any page.

## Driving it with Playwright

Preconditions:

- A running instance (`launch.sh <port>`). The journey signs in as the viewer; an admin sees the same map.
- Seed data: 40 markers in the default range.

- **Open the map.** Run `drive.mjs <port> map`. The element labelled `แผนที่` is visible and `.place-marker` count is above zero (fact `markersAtStart`, 40 on the seed).
- **Turn a layer off.** The journey unchecks the first checked box in `section[aria-labelledby="layers-heading"]` (`หมู่บ้าน` on the seed). The marker count drops (fact `markersAfterLayerOff`, 26 on the seed).
- **Proof.** `01-dashboard.png` and `02-layer-off.png` show the panel and the map before and after.

## Gotchas

- Tiles are blocked, so the map background is grey. Judge markers, not the base map.
- Markers sit in a Leaflet pane that renders after hydration. Count with `expect.poll`, not once.
- The default time range hides places with no result in range unless `แสดงจุดที่ไม่มีผลในช่วง` is on.
