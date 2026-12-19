# StockEdge
Inventory count and stock adjustment app. Imports the SAP MB52 (.xlsx), counts by storage location, works offline and exports the adjustments to Excel.

## Design system
Fluent 2 (Microsoft), the same system as the Power App. The `<style id="fluent2-tokens">` block holds the official Fluent tokens generated with `@fluentui/tokens` (`createLightTheme`/`createDarkTheme` from the HEINEKEN green brand ramp, brand80 = #005127); `<style id="fluent2">` maps the app to them. Icons are Fluent System Icons (`@fluentui/svg-icons`, MIT).

## Flow
1. Your name → 2. Import the MB52 → 3. Count and approve. The Count and Adjustments tabs stay locked until steps 1 and 2 are done.

## Fluent UI Web Components
The controls (buttons, text fields, dropdowns, checkboxes, badges, message bars, dialogs, tabs, progress bars, avatar) are the official Fluent UI Web Components (`@fluentui/web-components` 3.2.6, MIT), bundled into the `<script id="fluent-wc">` block so the app still works offline as one file. The screen templates write plain HTML (`button.b`, `input.inp`, `.chip`, `.caixa`…) and `FL()` swaps them for the Fluent components before they reach the screen. Two kinds of control stay native on purpose: buttons with `aria-expanded`/`aria-haspopup` (settings, "Como funciona", more options) and the sort lists (`select.inp.sel`). On a custom-element host those ARIA attributes are not allowed, and the Fluent dropdown leaves an unlabelled inner input.

To regenerate: `cd tools/fluent && npm install && npm run bundle && npm run tokens`, then replace the contents of the `fluent-wc` and `fluent2-tokens` blocks in `index.html`.

## Excel library
SheetJS Community Edition 0.20.3 (`xlsx.mini.min.js`, Apache-2.0), inline in the first `<script>` block. npm only has 0.18.5, which has known vulnerabilities (CVE-2023-30533, CVE-2024-22363). Take updates from the official SheetJS CDN (`cdn.sheetjs.com/xlsx-<version>/package/dist/xlsx.mini.min.js`).

## Avisos (inbox)
The bell in the header holds every pending task: storage locations without a cost centre, lines to recount, adjustments to approve or export, lines under investigation or outside the tolerance after a recount, recalculated lines, materials without units, units-Excel errors, a failed import and failed saves. Each item has the action that fixes it. The screens only show feedback for what you just did, errors next to a field, and the fixed red alert when data could not be saved.

The panel shows one short row per task, errors first. The whole row is the button that opens the fix (for example "Preencher"); only errors keep a one-line explanation. Recalculated lines can be marked as seen.

## Navigation on phones
Below 720 px the three sections (Importar, Contar, Acertos) sit in a floating bar at the bottom, clear of the iPhone home indicator. It is a Fluent tab list (`fluent-tablist`/`fluent-tab`) on a translucent surface with no full-width bar behind it. It hides while a line is open for counting, where the action bar is at the bottom. The header and alerts respect the iPhone safe area (`viewport-fit=cover`).

## Motion
Short animations only where they help: the screen fades up when you change section, the detail slides in when you open a line, alerts and menus appear gently and buttons give a small press. Everything is switched off when the device asks for reduced motion.

## Data on the device
- Everything is kept in this browser's `localStorage`. If the browser refuses to save (no space, private mode), a fixed red alert says so and offers the counts file. The app never shows "guardado" for a save that failed.
- The app works in **one tab or window at a time** (Web Locks). A second tab shows "A app está aberta noutro separador" and does not save.
- Importing an MB52 in a month other than the one on the device asks what to do: **Começar o mês novo** (clears last month's lines and adjustments; keeps cost centres and units), **Continuar o mês anterior**, or Cancelar. The dialog offers the counts file first.
- Number cells written as text in the MB52 are read in the file's own format. Portuguese (`1.234,5`) is the default. English (`1,234.5`, `0.250`) is used when the file shows it.

## Continuing on another device
**Counts (the usual case).** Phones count, the PC approves and exports. On the phone, **Enviar contagens** (Contar header or Acertos) creates `StockEdge_contagens_<month>_<date>_<time>_<name>.json` with every line that device counted. The phone is not put on hold and can send again later, because each file has all its counts. On the PC, **Receber contagens** (Acertos) shows a summary and merges: new lines are added, the most recent count of a line wins, lines already approved or exported are never changed, and a line counted on both devices with different quantities is flagged in Avisos. Unplanned materials are created. Approvals and exports never travel. Both devices must have the same MB52 and month; a file from another month, another MB52, or a cut or changed file is refused.

**Whole inventory.** In Definições, **Passar o inventário para outro aparelho** creates `StockEdge_passagem_<month>_<date>_<time>.json` with everything (lines, counts, approvals, exports, cost centres, units; not name, email, theme or language). The device that hands over goes on hold until it gets the file back. **Continuar de outro aparelho** (Definições) shows a summary before it replaces what is on the device. The same file twice, an older file, a device's own file, and cut or changed files are refused. **Retomar aqui** gives the inventory a new id, so a late file asks before it replaces anything.

**QR.** On the PC, **Abrir a app no telemóvel** (Acertos or Definições) shows a QR code with the app's address, so the phone can open and install the app. The data does not go in the QR (it does not fit), only in the files. The QR library is qrcode-generator 2.0.4 (Kazuhiko Arase, MIT), minified in the `<script id="qrcode-lib">` block. Analysis and decisions: `docs/handoff/ANALISE-PC-TELEMOVEL.md`.

## Checks
`docs/audit/tools/fix-verification.js` runs the audit's acceptance checks in Chromium (Playwright). Serve the repository root on port 8765 (`python3 -m http.server 8765`), then run `node fix-verification.js` from `docs/audit/tools`. `node handoff-tests.js` (same folder) checks counts merged between devices, the whole-inventory handover and the QR.
