# StockEdge
Inventory count and stock adjustment app. Imports the SAP MB52 (.xlsx), counts by storage location, works offline and exports the adjustments to Excel.

## Design system
Fluent 2 (Microsoft), the same system as the Power App: Fluent tokens for colour, type, corner radius and shadows, with the HEINEKEN green as the brand ramp, and Fluent System Icons (MIT). See the `<style id="fluent2">` block in `index.html`.

## Flow
1. Your name → 2. Import the MB52 → 3. Count and approve. The Count and Adjustments tabs stay locked until steps 1 and 2 are done.
