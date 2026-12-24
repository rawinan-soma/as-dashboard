---
name: Dashboard แผนที่สารหนู
description: A Thai desktop map dashboard that judges arsenic results against fixed thresholds, built to the craft bar of mainstream map tools.
colors:
  accent: "#1f5fd6"
  accent-strong: "#1849a8"
  accent-tint: "#e8f0fd"
  status-red: "#d7301f"
  status-yellow: "#f2c12e"
  status-green: "#2e9e4f"
  status-grey: "#8a8f94"
  marker-edge: "#1b1f24"
  ink: "#141a23"
  ink-muted: "#4a5361"
  ink-subtle: "#5d6673"
  surface: "#ffffff"
  panel: "#f2f4f7"
  line: "#e2e6ec"
  line-strong: "#cdd4dd"
  bar: "#c3ccd7"
typography:
  headline:
    fontFamily: "Anuphan, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.556
  page-title:
    fontFamily: "Anuphan, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.005em"
  title:
    fontFamily: "Anuphan, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "-0.005em"
  heading:
    fontFamily: "Anuphan, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.4286
  body:
    fontFamily: "Anuphan, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  body-dense:
    fontFamily: "Anuphan, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Anuphan, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.333
  chart-label:
    fontFamily: "Anuphan, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 400
    fontFeature: "\"tnum\""
rounded:
  selector: "4px"
  field: "6px"
  box: "10px"
  floating: "12px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  header: "56px"
  side-panel: "380px"
  floater-inset: "12px"
  range-card: "640px"
  page-gutter: "32px"
  page-users: "1040px"
  page-import: "880px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    typography: "{typography.heading}"
    rounded: "{rounded.field}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "{colors.accent-strong}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.heading}"
    rounded: "{rounded.field}"
    padding: "6px 14px"
  button-secondary-hover:
    textColor: "{colors.accent-strong}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "6px 12px"
  button-quiet-hover:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
  button-icon:
    backgroundColor: "transparent"
    textColor: "{colors.ink-subtle}"
    rounded: "{rounded.field}"
    size: "32px"
  button-icon-hover:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "0 12px"
    height: "36px"
  input-cell:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "0 8px"
    height: "32px"
  table-header:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    padding: "8px 12px"
  table-row-highlight:
    backgroundColor: "{colors.accent-tint}"
  dialog:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.floating}"
    width: "480px"
  row-menu:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.box}"
    padding: "4px"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.accent-strong}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "2px 8px"
  button-text-hover:
    backgroundColor: "{colors.accent-tint}"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "6px 12px"
  nav-item-hover:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
  nav-item-current:
    backgroundColor: "{colors.accent-tint}"
    textColor: "{colors.accent-strong}"
  panel-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.box}"
    padding: "12px 16px"
  side-panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.floating}"
    width: "{spacing.side-panel}"
  panel-tab:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-subtle}"
    rounded: "{rounded.field}"
    width: "24px"
    height: "48px"
  panel-tab-hover:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
  range-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.floating}"
    padding: "12px 16px 10px"
    width: "{spacing.range-card}"
  list-row:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "6px 16px"
  list-row-hover:
    backgroundColor: "{colors.panel}"
  list-row-selected:
    backgroundColor: "{colors.accent-tint}"
    textColor: "{colors.accent-strong}"
  badge-fixture:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "1px 8px"
---

# Design System: Dashboard แผนที่สารหนู

## Overview

**Creative North Star: "The Honest Field Map"**

This is the category standard for a map dashboard, executed at the finish level of mainstream map tools, with no themed world laid over it. A white header, a muted basemap running full-bleed beneath it, and two cards floating over the map: a cool light-grey side panel of white cards at the left and the range card at the top. The map answers where; the side panel answers how much and since when. Every visual decision exists to keep a status from saying more than its threshold allows.

Colour is rationed. One blue does every interactive job (selection, focus, the primary action, the range brush, the current menu item). Red, yellow, green and the hollow grey outline belong to status and appear nowhere else; the basemap is muted so nothing on the tiles competes with them. An icon carries the sample type, so a marker reads by two independent channels.

Density is moderate and desk-first: 14px body text, 12px card gutters, hairline borders and soft 10px corners. The surface is flat; the only shadows sit where one layer overlaps another: the two floaters over the map (the side panel and the range card), the empty-map note, a faint upward shadow where the history dock meets the lists, and on admin pages the modal dialog and the row menu.

The admin pages (users, import) carry the same material onto a white page: a centred column under the header, a page title and one line of plain explanation, then hairline-bordered tables and form cards with a Panel Grey footer for their actions. A failed check or a refused action is said in red beside an alert icon, right where it happened. Red is the one status colour that also carries a second meaning, and only for errors; nothing decorative or merely important may borrow it.

**Key Characteristics:**
- Flat white cards on a cool grey panel, separated by 1px hairlines, not by shadow.
- One blue accent for every interactive state; status colours reserved for status.
- Icon = sample type (house village, droplet water source, faucet waterworks system, glass-water drinking water, fish aquatic animal, layers sediment, wheat agricultural produce) inside every status pin and chip; colour = status.
- One Thai sans family (Anuphan) at three weights, tabular figures wherever numbers or dates align.
- Desktop only, at least 1280px: fixed 56px header, the map full-bleed below it, a 380px side panel floating at its left that folds away to a tab.
- Admin pages: a centred white column, hairline tables with a Panel Grey header row, and errors in red with an alert icon.

## Colors

A cool, near-neutral grey scale carrying one saturated blue and a fixed traffic-light status set.

### Primary
- **Survey Blue** (accent): selection ring on the map, focus outline, the primary action, the range brush and in-range bars, the in-range band on history charts, checked switches.
- **Deep Survey Blue** (accent-strong): text-weight blue. Text buttons, links, the current menu item's label, the selected list row's name, attribution links. Also the hover fill of the primary button.
- **Blue Wash** (accent-tint): hover fill of text buttons, the current menu item, the selected list row, in-range table rows (at 70%), text selection. On admin pages: the row being edited (at 40%), import rows about to be replaced (at 60%), and the drop zone while a file is dragged over it.

### Status (reserved)
- **Exceeds Red** (status-red): exceeds limit, or detected in a village screening. Also every error: a validation or refusal message with its icon, an invalid field's border, and the headline and icon of a rejected or failed import, through daisyUI's `error` colour, which resolves to this value (4.9:1 on Paper).
- **Inorganic Yellow** (status-yellow): needs an inorganic test (aquatic animals and rice only).
- **Within Green** (status-green): within limit, including lab "not detected"; screened and not detected.
- **Hollow Grey** (status-grey): the 2px outline and the icon of a site with no samples in the range, never a fill.
- **Marker Edge** (marker-edge): the 1.25px outline around every filled status pin and chart dot, so yellow and green hold against the basemap; also the icon on yellow pins, where white falls to 1.7:1.

### Neutral
- **Ink** (ink): body text, headings, the threshold line on history charts, and the modal backdrop (at 25%).
- **Slate** (ink-muted): secondary text, legend labels, the bare type icons beside layer switches and list headings, and the dashed outline and icon of unscreened villages.
- **Fog Slate** (ink-subtle): tertiary text, counts beside headings, axis labels, the history polyline, the sediment note line.
- **Paper** (surface): header, cards, the range card, the map's empty-state pill.
- **Panel Grey** (panel): the side panel ground, hover fill on rows and menu items, the threshold box in history; on admin pages the table header row, form-card footers (at 60%), the read-only link field, notes inside dialogs, and disabled selects.
- **Hairline** (line): card borders, dividers, chart gridlines.
- **Strong Hairline** (line-strong): the history dock's top edge, the bar chart baseline and year ticks, the fixture badge border, the brush outline at full range, scrollbars, input and select borders, the secondary button border, and the dashed drop-zone outline.
- **Bar Grey** (bar): monthly result bars outside the chosen range.

### Named Rules
**The Status Is Reserved Rule.** Red, yellow, green and the grey outline mean status, with one exception: red also marks an error (a validation or refusal message, its icon, an invalid field's border). No success toast, warning chip, highlight or decoration may use any of them. daisyUI's `error`, `warning` and `success` theme colours are wired to these exact values; use `error` for errors only, and never `warning` or `success` outside a status.

**The One Blue Rule.** Every interactive state uses the accent family. There is no second accent: daisyUI's primary, secondary, accent and info all resolve to the same blue.

**The Quiet Basemap Rule.** The tile pane is filtered to a muted palette (saturate 0.4, brightness 1.03, contrast 0.92): water stays a pale blue so rivers and ponds still read, while the basemap's own greens and reds drop well below the status markers.

## Typography

**Body Font:** Anuphan (with ui-sans-serif, system-ui, sans-serif), weights 400, 500, 600.

**Character:** A single contemporary Thai sans with Latin that sits evenly beside it; hierarchy comes from weight and a narrow size step, not from a second family.

### Hierarchy
- **Page Title** (600, 20px, tracked -0.005em): the title of an admin page, followed by one 14px Slate line that says what the page does.
- **Headline** (600, 18px): the error page heading only.
- **Title** (600, 16px): the product name in the header (tracked -0.005em), the selected place's name in history, and dialog titles.
- **Heading** (600, 14px): card and list headings (ชั้นข้อมูล, ช่วงเวลา, each sample type).
- **Body** (400, 14px, 1.5): the default. List names, status count lines, menu items, the range readout. Weight 500 marks the current menu item, the selected status word and text buttons.
- **Body Dense** (400, 13px): the legend colour key, the threshold disclosure summary, the history table.
- **Label** (400, 12px): list-row meta lines, place code lines, the threshold box, chart captions, table headers (at 500), the fixture badge, and the visible labels above form fields (in Slate).
- **Chart Label** (400, 11px in SVG, 12px on the range card's year axis): axis values and reference-line labels.

### Named Rules
**The Tabular Figures Rule.** Any element that shows counts, values, dates or codes carries tabular figures so columns and readouts do not shimmer as values change.

**The Buddhist Era Rule.** Every displayed year is a Buddhist-era year, including chart and brush axis ticks.

## Layout

A 56px white header spans the top with the product name and menu (20px side padding, 24px gap). Below it the map runs full-bleed, edge to edge. Two cards float over it. The side panel is a 380px Panel Grey card inset 12px from the header, the left edge and the bottom, so it takes the full available height (720px at 1280 × 800). A collapse tab on its right edge folds it off to the left, leaving only the tab at the window edge; it always starts open and nothing remembers the choice. The page never scrolls; regions scroll internally.

Inside, the side panel has two regions. The upper one is a single scroller holding the layer card with its legend and one list card per sample type. Lists start expanded, each showing its worst five rows and a "แสดงทั้งหมด N" text button. The seven sample-type headings form a sticky stack inside that scroller: each heading sticks below the headings before it and above the headings after it, so every heading and its counts stay on screen while rows scroll beneath. When the scroller is too short to leave 100px for rows (the history dock is open), headings stick only to the top and the next one slides over. The lower region is the history dock, pinned to the bottom, growing to at most 66% of the panel height when a place is selected; where it has more content below, its bottom 32px fades out. Panel padding and the gap between cards are both 12px; card content sits 16px from the card edge.

The range card floats 16px below the map's top edge, 640px wide, centred in the map area the side panel leaves visible (from the panel's right edge to the window edge) and in the full width once the panel is folded. At 1280px it sits 124px clear of the panel. Map fitting and pan-into-view reserve 140px at the top for the range card and, while the panel is open, 392px at the left for the panel; opening or folding the panel never moves the view, it only changes the padding later fits and pans use. The empty-map note centres in the same visible area. Zoom controls sit bottom right, attribution bottom right below them, both clear of the panel.

Spacing steps in use: 4, 8, 12, 16, 20px; nothing larger inside the panel.

Admin pages scroll as ordinary documents under the header. Content sits in one centred column with 32px side gutters, 32px above and 64px below: 1040px wide for users (a six-column table) and 880px for import. The page header puts the title and its explanation line at the left and the page's one action at the right (a primary button, or a text-button download). Sections follow at 28 to 40px gaps, each opened by a 14px semibold heading; tables and cards sit 8px below their heading.

## Elevation & Depth

Flat by default. Depth comes from the tonal step between panel grey and white cards and from 1px hairlines. Exactly three shadows ship, each on an edge where one layer overlaps another. On admin pages the Floating shadow is reused by the two layers that open above the page: the modal dialog and the row menu.

### Shadow Vocabulary
- **Floating** (`0 6px 20px -4px rgb(20 26 35 / 0.18), 0 1px 3px rgb(20 26 35 / 0.08)`, the `shadow-floating` token): the two floaters over the map, the side panel (with its collapse tab) and the range card. The panel is opaque Panel Grey; the range card is 97% white. Off the map, the modal dialog and the row menu.
- **Dock edge** (`0 -4px 12px -6px rgb(20 26 35 / 0.12)`): the top edge of the history dock, above a Strong Hairline border, so lists can be seen scrolling under it.
- **Map note** (`0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`, Tailwind `shadow-sm`): the "ไม่มีข้อมูล" note centred on an empty map.

### Named Rules
**The Two Floaters Rule.** Exactly two cards float over the map: the side panel and the range card. Both take the Floating shadow, a 1px Hairline border and the 12px floating radius; the collapse tab belongs to the panel and floats with it. Nothing else over the map gets the Floating shadow. Cards inside the panel stay flat, and the dock edge is the only shadow inside it. The range card centres in the map area the open panel leaves visible, and map fits keep every marker out from under the open panel.

## Shapes

Soft, small radii, scaled by container size: 10px for panel cards (an open list card splits it between its heading's top corners and its rows' bottom corners), 12px for the two floaters (side panel and range card), 6px on the collapse tab's right corners, 8px for the empty-map note, 6px for buttons, menu items and inset boxes, 4px for small controls, full pill for the fixture badge and the legend's status key. On admin pages: 10px for tables, form cards, the drop zone and the row menu; 12px for dialogs; 6px for fields, buttons and menu items; 4px for the column-name tag in import errors. Borders are 1px hairlines throughout; the hollow grey status outline (2px) is the one heavy stroke.

Markers are drawn as inline SVG on a 24-unit viewBox: a circular pin with a lucide icon inside, scaled to 15 units with a 2.5-unit stroke. Map pins render at 24px, list rows at 20px, history headers at 22px, list-heading counts at 17px and history chips at 16px. Where no status applies (layer switches, list headings, the threshold list) the type shows as a bare Slate icon at 15-18px, with no pin.

**The Icon Is Type Rule.** The icon always means sample type, drawn from lucide: House for village, Droplet for water source, Faucet for waterworks system, GlassWater for drinking water, FishSymbol for aquatic animal, Layers for sediment, Wheat for agricultural produce. Any mark that stands for a place or one of its results (map marker, list row, list-heading count, history status chip) is a circular pin filled by status and holding that place's icon. A key that explains colour across all types uses an icon-free pill (16 × 8px), never a pin. A plain circle with no icon, such as a history chart dot, is a value, not a type.

## Components

### Buttons
- **Shape:** gently rounded (6px).
- **Primary:** Survey Blue fill, white 14px/500 text, 8px × 14px padding (6px × 14px inside a card footer or dialog). Hover deepens to Deep Survey Blue. One per view: the error page's way back, an admin page's main action (เพิ่มผู้ใช้), a form's submit, a dialog's confirm. While its request runs it is disabled with a spinning lucide loader before the label. On the map page the primary action is selecting a place, not a button.
- **Secondary:** Paper fill, 1px Strong Hairline border, Ink 14px/500 text, 6px × 14px padding. Hover turns the border Survey Blue and the text Deep Survey Blue. For a second, non-committing action that still needs weight (เลือกไฟล์ใหม่, เสร็จ).
- **Quiet:** no fill, Slate 14px/500 text, 6px × 12px padding; hover gives Panel Grey fill and Ink text. Cancel and close, always beside a primary.
- **Text button:** Deep Survey Blue text on no fill, Blue Wash fill on hover (ดูทั้งหมด, ทั้งหมด, แสดงทั้งหมด).
- **Icon button:** 32px square, Fog Slate icon, Panel Grey fill and Ink icon on hover (clear selection; edit, save, cancel and the row-menu trigger on admin tables). A save icon button uses Deep Survey Blue on Blue Wash. Every icon button carries an aria-label and a matching title.
- **Focus:** every focusable element gets a 2px Survey Blue outline at 2px offset. The one exception is an invalid field: it drops the outline and its red border thickens to 2px, so focus never shows two rings that disagree.
- **Transition:** colour changes run 180ms.
- **Panel slide:** folding or opening the side panel slides it, and moves the range card to its new centre, over 200ms on transform only with the out-quint ease; instant under prefers-reduced-motion.

### Navigation
- **Style:** 14px Slate items with 6px × 12px padding in the header. Hover gives Panel Grey fill and Ink text. The current page gets Blue Wash fill, 500 weight and Deep Survey Blue text.

### Cards / Containers
- **Corner Style:** 10px.
- **Background:** Paper on Panel Grey.
- **Shadow Strategy:** none (see Elevation).
- **Border:** 1px Hairline.
- **Internal Padding:** 12px vertical, 16px horizontal; inner sections divided by a Hairline rule.

### Legend status key
Four lines of 13px Slate text, each led by a 16 × 8px full pill: red, yellow and green pills filled with a 70% Marker Edge border; the no-samples pill unfilled with a 2px Hollow Grey border. The pill carries no icon on purpose, since the key covers every sample type.

### Inputs / Fields
- **Text field and select:** 36px tall, Paper fill, 1px Strong Hairline border, 6px corners, 14px text, 12px side padding (10px on selects). A 12px Slate label sits 4px above, always visible; no placeholder stands in for a label. Focus keeps the global 2px Survey Blue outline and turns the border Survey Blue. An invalid field (red border) shows a 2px red ring on focus instead, and drops it once the person types in it; the message stays until the next submit.
- **Cell field:** the same field at 32px with 8px padding, used for inline edits inside a table row and the per-row role select. A disabled select drops to a Hairline border on Panel Grey with Slate text.
- **Invalid:** the border turns Exceeds Red, and below the field a 14px red line led by a 14px lucide CircleAlert says what is wrong, linked by aria-describedby.
- **Read-only value:** a field on Panel Grey that selects its whole value on focus, beside the button that copies it (the issued password setup link).
- **Layer switches:** daisyUI small checkboxes in Survey Blue, each paired with the bare Slate icon of its sample type, in a two-column grid with 36px rows. A last switch alone in its row spans both columns.
- **Empty-sites switch:** daisyUI small toggle in Survey Blue.

### Refusal message
A failed check or a refused action is a 14px Exceeds Red line led by a 14px lucide CircleAlert, placed where the action happened: under the field, beside the form's buttons, or in a full-width row under the table row it refers to. It is announced (role="status" or aria-live). A long list of problems (import errors by sheet) stays Ink under a red headline, so the page does not turn red.

### Table
White table inside a 10px Hairline-bordered box that clips its corners. Header row on Panel Grey, 12px/500 Slate labels, left-aligned except numbers. Rows split by Hairline rules; cells padded 10px top and bottom and 12px at the sides, 16px at the outer edges; 13 to 14px text with tabular figures for dates and counts. The row's first cell is its row header. An empty value reads "ยังไม่ได้กรอก" in Fog Slate rather than a dash. A row in focus of an action takes Blue Wash; a row action column holds icon buttons right-aligned.

### Form card
A 10px Hairline-bordered box: a 14px semibold heading and a Slate explanation line, the fields in a two-column grid, then a footer on Panel Grey (60%) above a Hairline rule holding the primary, the quiet cancel and any refusal message, in that order. The import result card uses the same footer.

### Modal dialog
A native dialog, at most 480px wide, Paper, 1px Hairline border, 12px corners, Floating shadow, over an Ink backdrop at 25%. Body 20px from the edges: a 16px semibold title written as the question or the object, then 14px Slate text that states the consequence. Footer under a Hairline rule, actions right-aligned: quiet cancel, then the primary confirm. Focus starts on the safe choice; Esc cancels unless a request is running; focus returns to the opener on close. A dialog that shows something once (the new link) has no cancel, only a secondary "เสร็จ", and Esc does nothing.

### Row menu
A popover opened by a 32px icon button (Ellipsis), 10px corners, Paper, Hairline border, Floating shadow, 4px padding. Items are 14px with a 15px Fog Slate lucide icon and an optional 12px Fog Slate line saying the consequence; hover and focus give Panel Grey. A disabled item stays visible in Fog Slate and says why. Arrow keys move between items; it flips upward when clipped.

### Drop zone
A 10px dashed Strong Hairline box with 36px top and bottom padding, centred: a 28px Fog Slate file icon, one line with an underlined Deep Survey Blue "เลือกไฟล์", and a 12px Fog Slate line of limits. Hover turns the outline Survey Blue over Blue Wash at 40%; dragging a file over it fills it with Blue Wash.

### Side panel collapse tab
A 24 × 48px white tab on the side panel's right edge at half its height, 1px Hairline border, 6px right corners, Floating shadow, tucked under the panel so only its right side shows. It holds a 12px Fog Slate chevron that points left while the panel is open and right once it is folded; hover gives Panel Grey fill and an Ink chevron. Its label names its action: aria-label "ซ่อนแผงข้าง" while open, "แสดงแผงข้าง" while folded, with aria-expanded and aria-controls on the panel. Folding slides the panel off to the left, so the tab rests at the window edge, and marks the panel inert so focus cannot enter it. Focus stays on the tab after either toggle. Selecting a marker while the panel is folded opens it, so the history shows.

### Collapsible list card
The worst-first list for one sample type. The heading is a sticky, full-width button (see Layout for the stack): a rotating chevron, the bare type icon, the type name (14px/600), the total in Fog Slate, and below it a 14px line of per-status counts, each with a status pin of that type and a semibold count. Rows show the status pin, the place name (truncated), a 12px meta line of status and latest date, and the decisive value right-aligned. The selected row gets Blue Wash fill and a Deep Survey Blue name. Lists open by default with the worst five rows; below them, past a Hairline rule, a text button reads "แสดงทั้งหมด N" and then "แสดงน้อยลง". Collapsing hides the rows and rounds the heading on all corners.

### Status marker (signature)
One SVG function, fed by one table of sample type to lucide icon, draws every marker on the map, in lists and in history: a circular pin filled by status, holding the type's icon. Red and green pins carry a white icon (4.9:1 and 3.4:1); yellow pins carry a Marker Edge icon (9.8:1), since white on yellow is 1.7:1. Filled pins carry a 1.25px Marker Edge outline; no-samples-in-range is a white pin with a 2px Hollow Grey outline and a Hollow Grey icon (3.3:1); unscreened villages are a white pin with a dashed Slate outline and a Slate icon, and are never drawn on the map. The same function draws the bare Slate type icon for layer switches and list headings. The selected place gets a 38px ring (a 4.5px white halo under a 2.5px Survey Blue stroke) in its own map pane above all markers, so selecting never reorders overlapping markers.

### Range card (signature)
The floating card at the top of the map, centred in the area the side panel leaves visible: heading, the range in Thai months with a Fog Slate result count, and a "ทั้งหมด" text button when the range is narrowed. Below, 48px of monthly result bars (Bar Grey; Survey Blue inside a narrowed range) over a Strong Hairline baseline and Buddhist-era year ticks. A drag brush selects months; at full range its outline is Strong Hairline with no fill, and once narrowed it becomes a Survey Blue outline over a 7% blue fill. The two edge handles are keyboard sliders: a 6 × 20px white pill outlined in blue, with a 14 × 28px Blue Wash halo on focus.

### Place history
The history dock's card: status pin and place name, a status line, a Panel Grey threshold box naming the rule and its source, a 324 × 156 SVG chart (Ink dashed threshold line, one per produce group for agricultural produce, Fog Slate dotted note line for sediment, Fog Slate polyline, status-filled dots with Marker Edge, hollow green-outlined dots for not detected, out-of-range dots at 38% opacity, a Blue Wash band for the chosen range), and a newest-first 13px table with Blue Wash rows (70%) inside the range. Each row's status cell is a chip: a 16px pin with the place's own icon, painted by that result's status, beside the status word.

## Do's and Don'ts

### Do:
- **Do** draw every map marker, list marker, type icon and status chip through the shared marker function, and paint legend pills and chart dots only from the status tokens, so the icon stays coupled to type and colour to status.
- **Do** use Survey Blue for every selected, focused, current or in-range state, and Deep Survey Blue for any blue text.
- **Do** keep side-panel cards flat: white, 1px Hairline border, 10px corners.
- **Do** set tabular figures on any count, value, date or code, and show years in the Buddhist era.
- **Do** keep the basemap muted (saturate 0.4) so water stays pale blue and status owns the colour.
- **Do** draw any place- or result-level mark as a pin holding its sample type's icon; use an icon-free pill for a key that spans types.
- **Do** say a validation error or refusal in Exceeds Red (daisyUI `text-error`) with a lucide CircleAlert, next to the thing it refers to.
- **Do** give every form field a visible label above it, and every view at most one Survey Blue primary button.

### Don't:
- **Don't** use red, yellow, green or Hollow Grey for anything but status, except red for an error; no `warning` or `success` variants, toasts, highlights or decoration.
- **Don't** introduce a second accent colour.
- **Don't** give side-panel cards a shadow; the Floating shadow belongs to the two floaters and, off the map, to the modal dialog and the row menu.
- **Don't** add a second font family.
- **Don't** use the house, droplet, faucet, glass-water, fish, layers or wheat icon as a generic bullet or decoration; those seven icons are spoken for.
- **Don't** rank or colour severity across sample types; each type is painted against its own threshold only.
