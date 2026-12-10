# StockEdge
Inventory count and stock adjustment app. Imports the SAP MB52 (.xlsx), counts by storage location, works offline and exports the adjustments to Excel.

## Design system
Fluent 2 (Microsoft), the same system as the Power App. The `<style id="fluent2-tokens">` block holds the official Fluent tokens generated with `@fluentui/tokens` (`createLightTheme`/`createDarkTheme` from the HEINEKEN green brand ramp, brand80 = #005127); `<style id="fluent2">` maps the app to them. Icons are Fluent System Icons (`@fluentui/svg-icons`, MIT).

## Flow
1. Your name → 2. Import the MB52 → 3. Count and approve. The Count and Adjustments tabs stay locked until steps 1 and 2 are done.
