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

<!-- impeccable:design-map -->
Name: Dashboard แผนที่สารหนู
Colors: primary: accent #1f5fd6; neutral: ink #141a23; status: status-red #d7301f; primary: accent-strong #1849a8; primary: accent-tint #e8f0fd; neutral: ink-muted #4a5361; neutral: ink-subtle #5d6673 (+9 more in the sidecar)
Fonts: Anuphan (headline, page-title, title, heading, body, body-dense, label, chart-label)
Spacing: xs 4px, sm 8px, md 12px, lg 16px, xl 20px, header 56px, side-panel 380px, floater-inset 12px, range-card 640px, page-gutter 32px, page-users 1040px, page-import 880px
Radius: selector 4px, field 6px, box 10px, floating 12px, pill 9999px
North Star: "The Honest Field Map"
Rules:
- The Status Is Reserved Rule. Red, yellow, green and the grey outline mean status, with one exception: red also marks an error (a validation or refusal message, its icon, an invalid field's border).
- The One Blue Rule. Every interactive state uses the accent family.
- The Quiet Basemap Rule. The tile pane is filtered to a muted palette (saturate 0.4, brightness 1.03, contrast 0.92): water stays a pale blue so rivers and ponds still read, while the basemap's own greens and reds drop well below the status markers.
- The Tabular Figures Rule. Any element that shows counts, values, dates or codes carries tabular figures so columns and readouts do not shimmer as values change.
- The Buddhist Era Rule. Every displayed year is a Buddhist-era year, including chart and brush axis ticks.
- (+2 more)
Elevation:
- Floating: 0 6px 20px -4px rgb(20 26 35 / 0.18), 0 1px 3px rgb(20 26 35 / 0.08)
- Dock edge: 0 -4px 12px -6px rgb(20 26 35 / 0.12)
- Map note: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)
Don't:
- Don't use red, yellow, green or Hollow Grey for anything but status, except red for an error; no `warning` or `success` variants, toasts, highlights or decoration.
- Don't introduce a second accent colour.
- Don't give side-panel cards a shadow; the Floating shadow belongs to the two floaters and, off the map, to the modal dialog and the row menu.
- Don't add a second font family.
- Don't use the house, droplet, faucet, glass-water, fish, layers or wheat icon as a generic bullet or decoration; those seven icons are spoken for.
- Don't rank or colour severity across sample types; each type is painted against its own threshold only.
Full: .impeccable/design-full.md (read a section when you need its detail)
