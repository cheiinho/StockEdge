# StockEdge
Inventory count and stock adjustment app. Imports the SAP MB52 (.xlsx), counts by storage location, works offline and exports the adjustments to Excel.

## Design system
Fluent 2 (Microsoft), the same system as the Power App. The `<style id="fluent2-tokens">` block holds the official Fluent tokens generated with `@fluentui/tokens` (`createLightTheme`/`createDarkTheme` from the HEINEKEN green brand ramp, brand80 = #005127); `<style id="fluent2">` maps the app to them. Icons are Fluent System Icons (`@fluentui/svg-icons`, MIT).

## Flow
1. Your name → 2. Import the MB52 → 3. Count and approve. The Count and Adjustments tabs stay locked until steps 1 and 2 are done.

## Fluent UI Web Components
The controls (buttons, text fields, dropdowns, checkboxes, badges, message bars, dialogs, tabs, progress bars, avatar) are the official Fluent UI Web Components (`@fluentui/web-components` 3.2.6, MIT), bundled into the `<script id="fluent-wc">` block so the app still works offline as one file. The screen templates write plain HTML (`button.b`, `input.inp`, `.chip`, `.caixa`…) and `FL()` swaps them for the Fluent components before they reach the screen.

To regenerate: `cd tools/fluent && npm install && npm run bundle && npm run tokens`, then replace the contents of the `fluent-wc` and `fluent2-tokens` blocks in `index.html`.
