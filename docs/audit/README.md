# StockEdge: audit reference materials

> The full audit built on this pack is in [`AUDIT.md`](AUDIT.md), with the issue register in [`issue-register.csv`](issue-register.csv). The state after the fixes is in [`AUDIT.md` §0](AUDIT.md#0-fix-status-after-the-audit). This pack still describes `main` at `c026706`, before the fixes.

Compiled 11/12/2026 from the repository `cheiinho/StockEdge`, `main` at commit `c026706`, and from the running application.

**How to read this pack**

- **Confirmed:** read directly from the code, the repository history or the running app. Each item cites a source: `index.html:<line>`, a commit, a PR or a screenshot.
- **Not found:** the repository holds no evidence for it, so the owner must supply it. Nothing in this pack fills those gaps by inference.
- UI strings are quoted in the original Portuguese (pt-PT), with an English gloss where it helps.
- Screenshots are in [`screens/`](screens/): desktop at 1280×800 (scale 1) and mobile at 390×844 (scale 2), Chromium (Playwright). They show the current application on `main`, driven with a **synthetic** MB52 file ([`tools/MB52_synthetic_test.xlsx`](tools/MB52_synthetic_test.xlsx): 16 rows, 4 storage locations, invented quantities). They contain no production data.
- To reproduce them: serve the repository root on `localhost:8765` and run [`tools/capture-screens.js`](tools/capture-screens.js) and [`tools/a11y-scan.js`](tools/a11y-scan.js) (Playwright plus `axe-core` 4).

---

## 1. Product context

### 1.1 Description and purpose (confirmed)

| Source | Statement |
|---|---|
| `README.md` | "Inventory count and stock adjustment app. Imports the SAP MB52 (.xlsx), counts by storage location, works offline and exports the adjustments to Excel." |
| `index.html:16` (meta description) | Monthly inventory count and stock adjustment app for phone, tablet and PC. It imports the SAP stock list in Excel, counts material by storage location in pallets, boxes and units, approves differences and exports the adjustments file in Excel. Data is kept on the device. |
| `manifest.webmanifest` | "Contagem de inventário e acertos de stock", `lang: pt-PT`, standalone PWA. |
| `index.html:18–20` (design notes) | "ferramenta de armazém da HEINEKEN" (a HEINEKEN warehouse tool). The working screen is centred on the SAP / Contado / Diferença block. |

### 1.2 Relationship to a Power Apps application (confirmed evidence; scope not documented)

Several places in the code describe this HTML app as a **prototype or mirror of a Power Apps app**:

- `README.md`: "Fluent 2 (Microsoft), the same system as the Power App."
- Name step (`vPasso1`): "Na app em Power Apps vem da sua conta Microsoft 365." In the app the name comes from `User()`; here it is simulated (`index.html`, `EU` constant).
- The reconciliation function `reconciliar()` is a "mirror of `ReconciliarLinhas()` of the app".
- The MB52 parser uses "the same tested logic as `SE_ImportarMB52` v2.1.3".
- Counting units: "In the real app: Excel in SharePoint → flow `SE-SincronizarUnidades` (script `SE_LerUnidades`) → list `SE_Unidades`. In the prototype: load the Excel here."
- The localStorage key is `se-v3-proto`. The English dictionary contains "No protótipo, a conta é simulada."

**Not found:** whether the PWA is the delivery target, a prototype for the Power App, or both; the Power App's source; the SharePoint list schemas. The audit scope depends on this, so the owner needs to confirm it.

### 1.3 Objectives and target users

- **Confirmed:** the work is a monthly count; the month heading is `mesTxt(S.mes)`. Users count physical stock per storage location (`depósito`) against SAP unrestricted stock, approve differences, and post adjustments **manually** in SAP: movement **913** for a shortage and **914** for a surplus, against each storage location's cost centre (`Como funciona` text, `vAcertos`).
- **Confirmed hints about the environment:** warehouse use with gloves (touch-target note in `<style id="fluent2">`: "armazém, luvas"); the count is done on the adjustment day with the plant stopped ("já com a fábrica parada", import steps); files move between devices by e-mail, OneDrive or Teams.
- **Two roles appear in the UI wording:** the person who counts and the person who approves ("outra pessoa tem de a aprovar", someone else has to approve it). The app has **no formal role model** (see 4.4).
- **Not found:** personas, the number of users, user research, a definition of the approver role, or the organisational process the counts feed into.

### 1.4 Core journeys (confirmed, shown in the screenshots)

1. **Get started:** enter your name → import MB52 → Count and Adjustments unlock (`etapa()`, screens 01–08).
2. **Count:** pick a storage location → search or filter → open a material → enter quantities per unit and location → Save → the app returns to the list (screens 09–23).
3. **Recount:** a first count outside ±5 % becomes `Por recontar`; the second count is final (screens 18–20).
4. **Material not on the list:** add a 7-digit code with an optional batch as "não previsto" (not planned) (screens 24–25).
5. **Approve:** fill in the cost centres → select differences → approve (with Undo) → Export → the Excel file is created and the lines become read-only (screens 26–37).
6. **Correct an exported line:** "Corrigir contagem" creates a correction line whose SAP stock is the previous count, so only the delta is posted (screen 41).
7. **Settings:** name, optional e-mail, language PT/EN, light/dark theme, delete the data on this device (screens 38–39).

### 1.5 Business rules implemented (confirmed from code)

**Flow and gating**
- Steps: 1 name → 2 MB52 import → 3 count and approve. Count and Adjustments are blocked until steps 1 and 2 are done (`etapa`, `pronto`, `motivoBloq`). The name is required (max 40 characters); the e-mail is optional (max 80, format check only, "Não é verificado").

**MB52 import (`mbProcessar`, `lerMB52`)**
- Only `.xlsx` files; the first sheet is read; the header row is searched for in the first 30 rows.
- Two layouts are accepted: a simple table, or the two-level SAP list (a material row followed by stock rows), which is flattened by `mbAchatar`.
- Headers can be Portuguese or English. Aliases are in `MB_AL`. Required columns: Material, Depósito, UMB, Utilização livre. Lote is optional (with a warning); Centro and Descrição are optional.
- Numbers: SAP pt-PT text (`1.234,567`), a trailing minus (`5-`), or a raw number. If text values outnumber numbers in the first 200 rows, the import fails ("columns may be swapped").
- Leading zeros are stripped from material numbers. Rows that start with `*` (totals) are skipped.
- Only the **most frequent plant** is kept; other plants are excluded with a warning. Rows with unrestricted stock ≤ 0 are excluded with a warning.
- A duplicate material + batch + storage location stays as separate lines, with a warning. Batches that differ only by letter case trigger a warning.
- **Reimport:** lines already counted, exported, not planned or corrected are matched by storage location + material + batch and kept. Their SAP stock is refreshed, then `reconciliar()` recalculates them. **Recalculated lines lose their approval.**
- The month (`S.mes`) is set to the current month on a first import, not on a reimport.

**Counting units (the units Excel, `unValidar`/`unAplicar`)**
- Columns: Material, Descrição, UMB, Unidade de contagem, Quantidade, Depósitos (optional), Notas. The old "Base Dados" sheet is also accepted.
- Validation: the material has 7 digits; UMB is UN or KG; quantity > 0; UNIDADE = 1; storage-location codes match `[A-Z0-9]{2,8}`; no duplicate unit per material + storage location.
- The key is the material, or `material@dep1;dep2` for location-specific units (`VAR`, `chaveBase`).
- Safety rule: if the new Excel has fewer than half the materials (and there were more than 20), nothing is deleted.
- After an update, counted lines are reconciled. Embedded default data: `BASE` (165 keys) and `DEPS` (5 storage locations), `index.html:4379–4380`.

**Counting (`gravar`, `notaD`, `vTrio`)**
- Total = Σ (quantity × unit factor) across units and locations ("local 1, local 2…").
- Input: up to 3 decimals, comma or dot (`valido`). The ± buttons step by 1.
- Tolerance: **±5 % of |SAP|** (`TOL=5`). On a first count, a result outside tolerance → `Recontar`; inside → `Contado`. A **second count is always accepted** as `Contado`. Not-planned lines are always `Contado`.
- Non-blocking warnings: total > 5 × SAP ("Valor muito alto"); total < 20 % of SAP ("Valor muito baixo").
- Saving with all fields empty or zero asks for confirmation ("Guardar contagem a zero?").
- The observation field holds up to 250 characters, with a counter from 230.
- Leaving with unsaved input asks before discarding (`pedeDestino`, dialog `sujo`). Save shows an Undo toast for 10 s.

**Not planned and corrections**
- A material that is not on the list must have 7 digits and exist in the units Excel **for that storage location**; it must not already be on the list with the same batch. Its SAP stock = 0.
- A correction of an exported line copies the line with `sap = previous final` and `corrige = id` (only one correction per line can be started from the detail screen).

**Adjustments (`baseA`, `vAcertos`, `exportarAcertos`)**
- Candidates are lines in `Contado` with a difference ≠ 0. Movement 913 for `dif < 0` and 914 for `dif > 0`; it can be overridden with any 3-digit code before approval.
- A line can be approved only if its storage location has a cost centre, it is not "em investigação" (under investigation), and it is not flagged `proprio` (see the defects list: this flag is never set). The cost centre is frozen at approval (`ccAprov`).
- Approval asks for confirmation and has an Undo toast for 10 s. It can be withdrawn until export.
- Export takes the approved lines that have a cost centre and are not yet exported, marks them `exp` with a timestamp, and saves `Acertos_<YYYY-MM>_<HHMM>.xlsx`. It has two sheets:
  - **Resumo:** storage location, movement, cost centre, line count, plus an empty "Lançado (data e n.º de documento)" column for the SAP document.
  - **Acertos_<mês>:** group, plant, storage location, material, description, batch, movement, quantity, UMB, cost centre, SAP, physical, difference, counted by and e-mail, approved by and e-mail, observation.
- Exported lines are read-only. The in-app file view groups lines by storage location + movement, with Copy per group or Copy all (TSV for pasting into SAP).
- The counts file `Contagens_<mês>_<date>_<HHMM>.xlsx` holds every line, with the first and second count and their breakdown, plus a summary per storage location.

### 1.6 Features implemented (confirmed)

- Name and MB52 import with validation, import warnings, and reimport that keeps counts.
- Cost centre per storage location, kept across months (`se-cc`).
- Upload of the counting-units Excel, download of the current units, and copying of missing materials as Excel rows.
- Count list: search by code, description or batch, accent-insensitive; status filter with counts; sorting; results from other storage locations; per-location progress; choice of storage location; adding a not-planned material.
- Count detail: multiple units, multiple locations, live SAP / Counted / Difference with tolerance, warnings, observation, recount, undo, read-only states, corrections.
- Adjustments: KPIs, attention box, Por aprovar / Aprovadas / Exportadas views, bulk selection, approve and withdraw with undo, movement override, investigation flag, progress per storage location, file view, Excel export, counts file.
- PWA: offline cache (`sw.js`), installable manifest, `navigator.storage.persist()`.
- PT/EN (runtime DOM translation, `__EN` dictionary), light/dark theme (follows the OS on first run), reduced motion, forced colours.

### 1.7 Planned but not implemented

**Not found:** the repository has no roadmap, backlog or issue list (GitHub issues: none; PRs only). The only evidence of intent is code that is present but inactive. These are listed as **stubs; the intent is not confirmed**:

| Stub | Evidence |
|---|---|
| Offline queue of counts "sent when the network returns" | `const semRede=()=>false` (constant since commit `3815b75`), so the `pend` / `enviarFila` path and the "Sem rede" banner never activate. |
| Manual data refresh ("Atualizar") | Handler `A.atualizar` and CSS `#btnAtualizarC` (`index.html:552–567`) exist, but no button renders them. |
| Microsoft 365 identity | Simulated by a typed name (`EU`). |
| SharePoint units sync | Simulated by uploading the units Excel. |
| Self-test harness | `const T={res:[],render(){},gravou(){}}` is an empty stub; `T.res` is still persisted. |
| Separate-export option | `A.separar` is a no-op; a `change` handler for `separar` exists with no control. |

### 1.8 Known limitations and unresolved problems

- **Confirmed by design:**
  - All data lives only in this browser's `localStorage` on one device. Nothing synchronises between devices or users. The Ficheiros card warns: "Guarde-o no fim de cada dia: os dados só existem neste aparelho" (save it at the end of each day: the data only exists on this device).
  - SAP posting is manual.
  - Identity is self-declared.
- Defects found while compiling this pack: see §6.4.
- **Not found:** a list of known problems maintained by the owner.

---

## 2. Screens and behaviour

### 2.1 Navigation structure (confirmed)

```
Top bar (desktop ≥720 px: logo · StockEdge · tabs · ⚙)   |   Mobile: logo · ⚙ on top, bottom tab bar
├─ Começar / Importar  (tab 1; label "Começar" until steps 1–2 are done)
│    ├─ Steps 1-2-3 (only before setup)  ├─ Import status + file picker  ├─ Como importar (collapsible)
│    ├─ Centros de custo  └─ Unidades de contagem
├─ Contar  (tab 2, locked until setup)
│    ├─ List | Detail split (desktop) / list → detail (mobile, bottom bar hidden while detail open)
│    ├─ Secondary screen: Escolher depósito
│    └─ Secondary screen: Material que não está na lista
├─ Acertos (tab 3, locked until setup)
│    ├─ Secondary screen: Acerto de <material>
│    └─ Secondary screen: file view (Acertos_….xlsx)
└─ ⚙ Definições (popover/sheet)
Layers: dialogs (fluent-dialog, alert), toasts (bottom), live regions #vivo/#vivoA
```

Secondary screens replace the whole app (with a "← Voltar" header) and have no tab bar.

### 2.2 Screen and state inventory

Each row links the desktop (`d`) and mobile (`m`) captures.

| # | Screen / state | Type of state | d | m |
|---|---|---|---|---|
| 01 | Start, step 1 (name) | initial / empty | [d](screens/desktop-01-start-step1-name.png) | [m](screens/mobile-01-start-step1-name.png) |
| 02 | Name missing | validation error | [d](screens/desktop-02-start-step1-name-error.png) | [m](screens/mobile-02-start-step1-name-error.png) |
| 03 | Tap a locked tab | disabled + toast (mobile only; see D-06) | [d](screens/desktop-03-blocked-tab-toast.png) | [m](screens/mobile-03-blocked-tab-toast.png) |
| 04 | Step 2, no import | empty + success toast | [d](screens/desktop-04-start-step2-import-empty.png) | [m](screens/mobile-04-start-step2-import-empty.png) |
| 05 | Wrong file type | error | [d](screens/desktop-05-import-error-wrong-type.png) | [m](screens/mobile-05-import-error-wrong-type.png) |
| 06 | Missing column | error | [d](screens/desktop-06-import-error-missing-column.png) | [m](screens/mobile-06-import-error-missing-column.png) |
| 07 | Import done | success toast | [d](screens/desktop-07-import-success-toast.png) | [m](screens/mobile-07-import-success-toast.png) |
| 08 | Import screen, full page | populated (cost centres empty, units card) | [d](screens/desktop-08-import-screen-full.png) | [m](screens/mobile-08-import-screen-full.png) |
| 09 | Count list | populated + cost-centre warning | [d](screens/desktop-09-count-list-no-cost-centre.png) | [m](screens/mobile-09-count-list-no-cost-centre.png) |
| 10 | Search, no result | empty search | [d](screens/desktop-10-count-search-no-results.png) | [m](screens/mobile-10-count-search-no-results.png) |
| 11 | Search, found in another storage location | empty + suggestion | [d](screens/desktop-11-count-search-other-depot.png) | [m](screens/mobile-11-count-search-other-depot.png) |
| 12 | Opened from another storage location | populated | [d](screens/desktop-12-count-other-depot-opened.png) | [m](screens/mobile-12-count-other-depot-opened.png) |
| 13 | Detail before counting | empty | [d](screens/desktop-13-count-detail-empty.png) | [m](screens/mobile-13-count-detail-empty.png) |
| 14 | Value entered (low) | warning, out of tolerance | [d](screens/desktop-14-count-detail-value-entered.png) | [m](screens/mobile-14-count-detail-value-entered.png) |
| 15 | Very high value | warning | [d](screens/desktop-15-count-detail-very-high-warning.png) | [m](screens/mobile-15-count-detail-very-high-warning.png) |
| 16 | Save zero? | confirm dialog | [d](screens/desktop-16-dialog-save-zero.png) | [m](screens/mobile-16-dialog-save-zero.png) |
| 17 | Discard unsaved? | confirm dialog | [d](screens/desktop-17-dialog-discard-unsaved.png) | [m](screens/mobile-17-dialog-discard-unsaved.png) |
| 18 | Saved, recount needed | toast with Undo | [d](screens/desktop-18-saved-toast-undo-recount.png) | [m](screens/mobile-18-saved-toast-undo-recount.png) |
| 19 | Filter "Por recontar" | filtered | [d](screens/desktop-19-count-filter-recount.png) | [m](screens/mobile-19-count-filter-recount.png) |
| 20 | Recount requested | warning + 2nd count | [d](screens/desktop-20-count-detail-recount-requested.png) | [m](screens/mobile-20-count-detail-recount-requested.png) |
| 21 | Progress after counting | success / progress | [d](screens/desktop-21-count-list-progress.png) | [m](screens/mobile-21-count-list-progress.png) |
| 22 | Other unit / second location | expanded | [d](screens/desktop-22-count-detail-other-unit-location.png) | [m](screens/mobile-22-count-detail-other-unit-location.png) |
| 22b | Discard after adding an *empty* location | confirm dialog (see D-07) | [d](screens/desktop-22b-dialog-discard-after-empty-location.png) | [m](screens/mobile-22b-dialog-discard-after-empty-location.png) |
| 23 | Choose storage location | secondary screen | [d](screens/desktop-23-choose-depot.png) | [m](screens/mobile-23-choose-depot.png) |
| 24 | Material not on the list | form, empty | [d](screens/desktop-24-new-material-empty.png) | [m](screens/mobile-24-new-material-empty.png) |
| 25 | Invalid code | validation error | [d](screens/desktop-25-new-material-error.png) | [m](screens/mobile-25-new-material-error.png) |
| 26 | Adjustments without cost centres | blocked (disabled checkboxes, warning) | [d](screens/desktop-26-adjustments-no-cost-centre.png) | [m](screens/mobile-26-adjustments-no-cost-centre.png) |
| 27 | Cost centres filled | populated | [d](screens/desktop-27-import-cost-centres-filled.png) | [m](screens/mobile-27-import-cost-centres-filled.png) |
| 28 | To approve | populated, Approve disabled | [d](screens/desktop-28-adjustments-to-approve.png) | [m](screens/mobile-28-adjustments-to-approve.png) |
| 29 | Lines selected | selection | [d](screens/desktop-29-adjustments-selected.png) | [m](screens/mobile-29-adjustments-selected.png) |
| 30 | Approve? | confirm dialog | [d](screens/desktop-30-dialog-approve.png) | [m](screens/mobile-30-dialog-approve.png) |
| 31 | Approved | toast with Undo + empty view | [d](screens/desktop-31-adjustments-approved-toast-undo.png) | [m](screens/mobile-31-adjustments-approved-toast-undo.png) |
| 32 | "Aprovadas" view | populated | [d](screens/desktop-32-adjustments-approved-view.png) | [m](screens/mobile-32-adjustments-approved-view.png) |
| 33 | Adjustment detail (approved) | read-only | [d](screens/desktop-33-adjustment-detail.png) | [m](screens/mobile-33-adjustment-detail.png) |
| 35 | Export? | confirm dialog | [d](screens/desktop-35-dialog-export.png) | [m](screens/mobile-35-dialog-export.png) |
| 36 | Exported | success banner | [d](screens/desktop-36-adjustments-exported.png) | [m](screens/mobile-36-adjustments-exported.png) |
| 37 | File view | grouped table | [d](screens/desktop-37-adjustments-file-view.png) | [m](screens/mobile-37-adjustments-file-view.png) |
| 38 | Settings | popover / sheet | [d](screens/desktop-38-settings.png) | [m](screens/mobile-38-settings.png) |
| 39 | Delete data? | destructive confirm | [d](screens/desktop-39-dialog-delete-data.png) | [m](screens/mobile-39-dialog-delete-data.png) |
| 40 | Dark theme, list (exported chips) | theme | [d](screens/desktop-40-dark-count-list.png) | [m](screens/mobile-40-dark-count-list.png) |
| 41 | Dark, exported line (read-only + correct) | disabled / read-only | [d](screens/desktop-41-dark-count-detail.png) | [m](screens/mobile-41-dark-count-detail.png) |
| 42 | Dark + English | i18n | [d](screens/desktop-42-dark-english-adjustments.png) | [m](screens/mobile-42-dark-english-adjustments.png) |
| 43 | After reload | persistence | [d](screens/desktop-43-after-reload-persistence.png) | [m](screens/mobile-43-after-reload-persistence.png) |

**States not captured:**

- Transient loading states, too short to capture with the synthetic data: "A ler o ficheiro…" (reading the file), "A guardar…" (60 ms), "A aprovar…" (400 ms), "A criar o ficheiro de acertos…".
- Screen 34 (adjustment detail **before** approval, with the movement override and investigation controls): every line had been approved in the run.
- The units-Excel error and "what changed" states.
- The reimport + recalculation banner.
- The offline banner (unreachable; see 1.7).

These are rendered by `unCartao`, `caixaRecalc` and `vSec('acerto')`, and can be reviewed in code.

### 2.3 Feedback patterns (confirmed)

| Pattern | Implementation | Behaviour |
|---|---|---|
| Toast | `toast()` / `vEstado` | One at a time; closes after 5 s, or 10 s when it has Undo; pauses on hover or focus (WCAG 2.2.1 comment); ✕ to close; announced in the `#vivo` live region; placed 12 px above the bottom fixed zone (`posToast`). |
| Message bar | `caixa()` / `banner()` → `fluent-message-bar` | Persistent; errors carry `role="alert"`. |
| Slim warning | `.slim` (cost centre missing) | One line with the action "Preencher" (fill in). |
| Dialog | `dialogo()` → `fluent-dialog type=alert` | Cancel has autofocus; Esc = Cancel; `#app` is made `inert`. |
| Inline field error | `.errl` with `aria-invalid` / `aria-describedby` | Name, e-mail, quantity, material code, movement. |
| Tooltip | only the native `title` on locked tabs | — |

### 2.4 Responsive behaviour (confirmed from CSS)

- Breakpoints: `≤599`, `≤719`, `720–899`, `≥720`, `≤899`, `≤1199`, `pointer:fine and ≥1200` (control height 36 → 32 px with a mouse on large screens), plus `forced-colors`, `prefers-reduced-motion` and `min-height:480`.
- Below 720 px the bottom tab bar replaces the top tabs. On Count, the list and the detail become separate views, and the bottom bar is hidden while a detail is open.
- Mobile Count: the context and search stay fixed and the filters scroll away. Design rule (`index.html:337`, João's request on 8/12): the fixed zone takes at most 30 % of the height, and the list at least 70 %.
- The design note says "two columns from 900 px". The count split is visible at 1280 px; the exact breakpoint of `.split` was not isolated.

---

## 3. Technical implementation

### 3.1 Stack (confirmed from the files)

- **No framework or build step for the app itself.** It is a single `index.html` (~724 KB, 5 173 lines) of vanilla JavaScript (ES2020+) with string templates and full re-render on each action.
- Embedded libraries:

| Library | Version | Licence | Location |
|---|---|---|---|
| SheetJS `xlsx` | 0.18.5 | Apache-2.0 | `index.html:787–796` |
| `@fluentui/web-components` + FAST Element | 3.2.6 + 3.1.4 | MIT | `<script id="fluent-wc">` `index.html:797–4163` |
| `@fluentui/tokens` | 1.0.0-alpha.25 (**alpha**) | MIT | `<style id="fluent2-tokens">` `index.html:21–26` |
| Fluent System Icons (paths inlined) | — | MIT | `IS` object |

- `tools/fluent/` holds the only build tooling: esbuild bundling of the web components and token generation. The output is pasted into `index.html` by hand (README). There is no root `package.json`, no tests, no linter and no CI workflow.
- PWA: `manifest.webmanifest`, `sw.js` (cache `stockedge-e4b1c7a2`; navigations use network-first with a 2.5 s fallback to cache; other same-origin GETs use cache-first). The service worker is not registered on `claude`/`claudeusercontent` hosts or over plain http other than localhost.

### 3.2 `index.html` map

| Lines | Content |
|---|---|
| 1–16 | head, meta, manifest, icons |
| 17–483 | base CSS: design notes, app variables, type scale, components, prior-audit fixes |
| 21–26 | `fluent2-tokens` (generated) |
| 484–567 | small style blocks: `pwa`, `grad`, `menu`, `marca-nome`, `avisos-margens(2)`, `lista-limpa`, `lista-ordem`, `ctx-atualizar-discreto` |
| 27 and 568–786 | **two** `<style id="fluent2">` blocks; the second maps the app variables to Fluent tokens |
| 491–494 | body: `#app`, `#camadas`, live regions `#vivo` / `#vivoA` |
| 787–796 | SheetJS |
| 797–4163 | Fluent UI Web Components bundle |
| 4164–4378 | logo SVG (`__LOGO`) and English dictionary (`__EN`) |
| 4379 | `BASE`: units master, 165 keys |
| 4380–5173 | application code (see below) |
| 5174 | service worker registration |

**Application code sections**, in order: units import migration · simulated user `EU` · icons · helpers (`num`, `esc`, `semAc`) · constants `TOL`, `EST`, `UNL`, `PARAM` · data (`unidades`, `novaLinha`, `sapSim` / `linhasExcel` demo generators) · state `S` and persistence · counting · toasts and messages · views `vImportar` / `vEtapas` / `vPasso1` / `vContar` / `vDetalhe` / `vAcertos` / `vSec` / `vDef` / `vCamadas` · Excel export · Fluent conversion `FL()` · `render()` · action table `A` and event delegation (`data-a`) · MB52 parser · i18n runtime · start-up · units Excel.

### 3.3 Rendering and component model

- Views return HTML strings that use app classes (`button.b`, `input.inp`, `.chip`, `.caixa`, `.seg`, `.barra`, `.dlg`, `nav.tabs`).
- `pinta()` parses each string into a `<template>`, and `FL()` swaps the classes for Fluent elements:

| App markup | Fluent element |
|---|---|
| `button.b` / `button.bi` | `fluent-button` (appearance primary / secondary / transparent / subtle) |
| `input.inp` | `fluent-text-input` |
| `textarea.inp` | `fluent-textarea` |
| `select.inp` | `fluent-dropdown` + `fluent-listbox` |
| checkbox | `fluent-checkbox` |
| `.chip` | `fluent-badge` (tint) |
| `.caixa` | `fluent-message-bar` |
| `.barra` | `fluent-progress-bar` |
| `.seg>button` | `fluent-toggle-button` |
| `nav.tabs` | `fluent-tablist` / `fluent-tab` |
| `.dlg` | `fluent-dialog` + `fluent-dialog-body` |

- Every click on a `[data-a]` element calls `A[action](value)` and then a full `render()`. Typing in a quantity field updates only the summary and trio parts. A full redraw during a pointer press is deferred (`renderSoon`) so taps are not lost.
- The file `<input>` lives outside the redrawn tree (`flFicheiro`).

### 3.4 Data model (confirmed, `novaLinha` and its consumers)

| Field | Meaning |
|---|---|
| `id`, `nl` | internal id; MB52 source row number |
| `dep`, `mat`, `desc`, `lote`, `umb` (`UN`/`KG`), `umbS` (raw SAP unit), `centro` | identity and master data |
| `sap` | unrestricted stock (rounded to 3 decimals) |
| `estado` | `Por contar` · `Recontar` · `Contado` (plus derived `Exportado` when `exp`) |
| `det1`/`qtd1`, `det2`/`qtd2` | 1st and 2nd count: breakdown string `UNIT[_Ln]:qty;…` and total |
| `final`, `dif` | final count; `final − sap` |
| `obs`, `por`, `mail`, `em`, `pend` | observation, counted by, e-mail, timestamp, pending sync (unused) |
| `aprov`, `aprovPor`, `aprovMail`, `ccAprov` | approval |
| `movOutro`, `inv` | movement override; under investigation |
| `exp`, `dataExp` | exported; export timestamp (also the file key) |
| `naoPrev`, `corrige` | not-planned line; id of the exported line being corrected |
| `proprio` | "counted by you", read in 5 places but **never written** (D-01) |

**localStorage keys:** `se-v3-proto` (lines, import metadata, month, last file, import warnings, theme, language, storage location), `se-cc` (cost centres), `se-v3-un` (units master + location variants + last sync), `se-nome`, `se-email`.

### 3.5 Environment and deployment

- **Confirmed:** the repository is **public** and GitHub Pages is **enabled** (`has_pages: true` from the GitHub API). The Pages URL could not be read from this environment.
- **Not found:** the official deployment target, the hosting or MDM policy for devices, and the versioning or release process. The app shows "StockEdge 3.0" (`VERSAO`); the cache version is bumped by hand in `sw.js`.

---

## 4. Data and integrations

### 4.1 Sources and outputs (confirmed)

| Direction | Artefact | How |
|---|---|---|
| In | SAP MB52 export (.xlsx), variant "StockEdge" (all storage locations, with batch) | manual file pick |
| In | Counting-units Excel (.xlsx) | manual file pick, on the Import screen |
| In | Embedded units master `BASE` / `VAR` | in code, overwritten by an uploaded Excel |
| Out | `Acertos_<mês>_<HHMM>.xlsx` | download, share sheet (touch devices) or the Claude download capability |
| Out | `Contagens_<mês>_<data>_<HHMM>.xlsx` | same |
| Out | `SE_Unidades_Excel.xlsx` | same |
| Out | Clipboard TSV of adjustment groups and missing materials | `navigator.clipboard` |

There is **no API, no server and no database**. SAP is never called; posting is manual.

### 4.2 Data relationships

- Line key: storage location + material + batch, plus `nl` for MB52 duplicates.
- Units: by material, or by material + storage-location set.
- Cost centre: by storage location.
- Adjustment group: storage location + movement.
- Correction → exported line through `corrige`.

### 4.3 Validation and error handling

Section 1.5 lists every validation rule. Errors from MB52 parsing are concatenated, with at most 3 shown. Import warnings are kept in `S.avImp` and shown in a collapsible list (max 12 plus "e mais N"). `localStorage` write failures are swallowed silently (`try{…}catch(e){}`), so a full storage quota would lose data without warning.

### 4.4 Authentication, authorisation, security and privacy

- **Authentication:** none. The name and e-mail are typed in and stored locally, and "Não é verificado" (not verified).
- **Authorisation:** none. Anyone using the device can count, approve, export and delete. Segregation of duties is promised in the UI but not enforced (D-01).
- **Output encoding:** values interpolated into HTML go through `esc()`. No Content-Security-Policy is set.
- **Data exposure (confirmed facts, impact for the owner to judge):** the repository is public with Pages enabled and contains the HEINEKEN logo plus 165 internal material codes with descriptions and pack factors (`BASE`). Whether this is approved is **not documented**.
- **Not found:** security, privacy or data-retention requirements; GDPR handling of the names and e-mails written into the Excel files.

---

## 5. Design references

### 5.1 Documented system (confirmed)

- **Design system:** Fluent 2, with the brand ramp from HEINEKEN green `brand80 = #005127` (`README.md`, `tools/fluent/gen-tokens.js`). In the dark theme, brand text uses brand120–140 for AA contrast.
- **Voice / idea / picture / colour / layout / motion:** `index.html:18–23`. Neutrals cover about 90 % of the surface; green only on actions, selection, focus and progress; red `#D8232A` only in the logo; Segoe UI 400/600; neutral 56 px top bar; motion reduced by default (200 ms fade).
- **Fluent mapping block:** `index.html:568–576`. Type ramp Caption1 12/16, Body1 14/20, Body2 16/22, Subtitle1 20/28, Title2 28/36; radius 4 px on controls and 8 px on cards and dialogs; shadows 4/16/64; 2 px focus ring; touch targets 44 px on touch screens and 32 px with a mouse.
- **Primary-button gradient:** `<style id="grad">`, `#1A7F45 → #005127`, "same as Power Apps".
- **Icons:** Fluent System Icons, 20 px, regular for actions and filled for states (`IS`).
- **Status vocabulary:** `EST` (Contado ✓ green, Por recontar ↻ amber, Por contar ○ neutral, Exportado ↑ informative).
- **Brand guidelines:** **not found** in the repository.

### 5.2 Inconsistencies between the documentation and the implementation (confirmed)

| # | Documented | Implemented |
|---|---|---|
| I-1 | `index.html:32`: type scale "only 5 sizes, iOS styles 13/15/17/22/28" (VIS-01) | Overridden by the second `fluent2` block: `--fs-leg/sec/corpo/tit/num` → Fluent `fontSizeBase200/300/400/500/Hero700` = 12/14/16/20/28. The comment is stale. |
| I-2 | `vEstado` comment: toasts without an action "imitate Power Apps `Notify()`: banner at the top, green" | All toasts render at the bottom (screens 07, 18, 31). Commit `ed18ae8` also says "success notices bottom right". |
| I-3 | PR #1: locked tabs use `aria-disabled` with the reason | Desktop: `fluent-tab disabled` (not focusable or clickable, reason only in `title`). Mobile: the reason appears as a toast (screen 03). |
| I-4 | Segoe UI | It ships with Windows only; iOS and Android fall back to `system-ui`, and the screenshots show the Linux fallback. Nothing embeds the font. |
| I-5 | `id="fluent2"` names one block | Two `<style id="fluent2">` elements (`index.html:27` and `568`): duplicate id. |
| I-6 | Perfil and Definições separated (commit `e17815b`, PR #1) | Reversed in `5fcffec` (one gear; avatar removed). The `Perfil` / `A sua conta` strings remain in the dictionary. |
| I-7 | `ctx-atualizar-discreto` styles the "Atualizar" button | No such button renders (dead CSS; see 1.7). |
| I-8 | Fluent touch targets of 44 px on touch screens | Mobile measured ≥44 px except the inner input of the "Ordenar por" dropdown (116×30 on mobile). Desktop controls are 32 px by design. |

**Settled, not an inconsistency:** VIS-02/UX-05 said "Por contar takes no label". It was explicitly superseded on 9/12 at 11:23 by João's decision that the status is always visible on every row (`index.html:405`).

---

## 6. Previous work and decisions

### 6.1 History (confirmed)

| When | Item | Summary |
|---|---|---|
| 10/12 | `e54348a`, `3815b75` | Initial upload (João Leite) |
| 10/12 | `e17815b` | Perfil split from Definições; lost-tap fix; screen-reader double period; missing EN strings; cache bump |
| 10/12 | `ed18ae8`, `78dbb59`, `d87f45c` → PR #1 (merged) | Fluent 2 tokens and web components; 3-step flow; required name |
| 10/12 | PR #2 (merged, `5fcffec`) | Calmer notices; no screen title in the top bar; mobile search fixed, filters scroll; one settings gear; optional e-mail in the Excel |
| 10/12 | PR #3 (merged, `c026706`) | − / + aligned with the quantity field (52 px); placeholder 0 |
| 11/12 | PR #4 (closed, not merged) | Same content as #5 |
| 11/12 | **PR #5 (open draft)**, `claude/a11y-limpeza-…`, +93 / −95 | Claims 0 axe-core violations, 44 px touch targets, fixes for "NaN %" in a quantity, decimals accepted for UN, missing EN strings, and removal of unused CSS/JS and a duplicate id. **Not on `main`: the findings below describe `main`.** |

### 6.2 Earlier audits referenced in code (the documents themselves were not found)

- "correções P0 (8/12)": English dictionary section.
- "Auditoria total 9/12 (P1 e P2)" with IDs VIS-01, VIS-02, VIS-04, UX-05, UX-06, UX-08, UX-09 (`index.html:403–437`).
- "Auditoria 9/12 (Norman)": the warnings for very high and very low values (`notaD`).
- "Fase 3": the icon set.

**Not found:** the audit reports, the full issue IDs, and their status.

### 6.3 Decisions already made (do not reopen without a concrete reason)

- Fluent 2 as the design system, aligned with the Power App; official web components bundled offline (PR #1).
- A single-file app that works offline (README, PR #1).
- Flow: name → import → count; Count and Adjustments locked until then (PR #1).
- Status is always visible, with a background, on each list row (João, 9/12 11:23).
- Toasts disappear by themselves: 5 s, or 10 s with Undo; one at a time; pause on hover or focus. Errors stay as fixed bars (João, 9/12).
- Fixed zones ≤ 30 % on mobile; list ≥ 70 % (João, 8/12).
- Atualizar is a secondary, quiet control (João, 9/12; currently not rendered).
- Warnings for high and low values warn but never block (Norman audit, 9/12).
- One settings gear; no avatar; e-mail optional and unverified (PR #2).
- Calm notices: neutral card with a thin status-colour rule (PR #2).
- Tolerance ±5 %; 913/914; cost centre per storage location; manual SAP posting (code; the business source is not documented).

**Rejected or reversed:** separate Perfil and Definições buttons (introduced in `e17815b`, replaced by one gear in PR #2; the rationale was not recorded beyond "Definições numa só roda dentada", settings under one gear). VIS-02's "no label for Por contar" (see 5.2).

**User and stakeholder feedback:** only the items attributed to "João" in code comments. Nothing else was found.

### 6.4 Defects and technical debt found while compiling (confirmed on `main` `c026706`)

| ID | Severity (proposed) | Finding | Evidence |
|---|---|---|---|
| D-01 | High (control) | **Segregation of duties is not enforced.** The UI says lines counted by you must be approved by someone else and filters on `l.proprio`, but `proprio` is never assigned in any commit. Anyone can approve their own counts. | grep `proprio`: 5 reads, 0 writes |
| D-02 | High (data) | **Data exists only in one browser's localStorage.** Write errors are swallowed; there is no backup except the user-initiated counts file; "Apagar dados" plus a cleared browser loses the month. | `guardar()`, Ficheiros card |
| D-03 | Medium | **Uncaught exception** when going back from an adjustment detail: `foco('#ordA')` calls `focus()` on a `fluent-dropdown` and Fluent throws `Cannot read properties of undefined (reading 'focus')`. Focus is lost. | Playwright `pageerror`, desktop and mobile |
| D-04 | Low (debt) | **Offline sync path is dead** (`semRede=()=>false`). Its "Envia-se quando houver rede" copy renders only inside that dead branch, so users never see it (corrected in AUDIT.md; now SE-23). | 1.7 |
| D-05 | Medium | **The toast covers the sticky "Material que não está na lista" button** on mobile for 5–10 s. `posToast` does not consider `.novoRod`. | capture log: the toast had to be closed before tapping `#btnNovo` |
| D-06 | Low | **Locked-tab reason unreachable on desktop** (see I-3). | screen 03 desktop vs mobile |
| D-07 | Low | **Adding an empty second location marks the count as unsaved** and triggers the discard dialog. | screen 22b |
| D-08 | Low | **Incomplete English:** "Descarregar de novo" and "Ver linhas" are missing from `__EN`. | screen 42 |
| D-09 | Medium (a11y) | **axe-core 4 (WCAG 2.0/2.1/2.2 A/AA) on `main`:** `aria-allowed-attr` (critical) on `#btnDef` and on `maisOp` / `.sub` buttons (`aria-expanded` on `fluent-button`); `button-name` (critical) on the inner button of the "Ordenar por" dropdown. | [`tools/a11y-results-main-c026706.json`](tools/a11y-results-main-c026706.json) |
| D-10 | Low (debt) | Dead or stub code: `A.atualizar`, `A.separar`, `T`, `sapSim` / `linhasExcel` (demo data), `S.espera`, `S.expAtivo`, `S.lido`, the `Perfil` strings, and the CSS in I-5 and I-7. | 1.7, 5.2 |
| D-11 | Low (debt) | `@fluentui/tokens` is pinned to an **alpha** release. Vendor bundles are updated by hand-pasting into `index.html`. No tests or CI. | 3.1 |
| D-12 | Process | The repository is public with Pages enabled and contains brand assets and internal master data. This needs owner confirmation. | 4.4 |

No console errors were logged during the full desktop and mobile runs apart from D-03.

---

## 7. Constraints

### 7.1 Confirmed (stated in code or docs)

- It works offline as one file (README, PR #1).
- Portuguese (pt-PT) is primary; English is available (`lang`, `__EN`).
- Phone, tablet and PC (meta description); touch with gloves → 44 px targets on touch.
- Light and dark themes; `prefers-reduced-motion`; `forced-colors`.
- Accessibility intent: WCAG 2.2.1 (timing), AA contrast in dark mode, live regions, `aria-invalid`, and others. The target WCAG level is **not stated explicitly**.
- Visual parity with the Power App (Fluent 2).
- SAP posting is manual, with movements 913 and 914 and a cost centre per storage location; the MB52 variant is "StockEdge"; the count happens on the adjustment day with the plant stopped.

### 7.2 Assumptions (not confirmed: the owner should validate)

- Browser support: only Chromium was exercised here. Safari/iOS behaviour (share sheet, `field-sizing`, `inert`, `dvh`, Segoe UI fallback) is untested.
- Devices, screen sizes and MDM: not stated.
- Performance: no requirement is stated. Real MB52 volumes are unknown (the synthetic file had 16 rows), and the full re-render on each tap could matter for thousands of lines.

### 7.3 Not found

Regulatory or compliance requirements (for example inventory control or audit-trail rules), retention, security policy, delivery priorities and deadlines.

---

## 8. Expected outcome: readiness for the audit

**Available now:** the code-level business rules (§1.5); every main screen and its states at two sizes and both themes (§2); the architecture and data model (§3–4); documented versus implemented design (§5); history and settled decisions (§6.1–6.3); a first evidence list of defects (§6.4).

**Needed from the owner before a complete audit and improvement plan:**

1. Is the target the PWA, the Power App, or both? If it is the Power App, its source and SharePoint schemas are needed.
2. Business sign-off for the rules: ±5 % tolerance, a second count always accepted, 913/914, the cost-centre rule, and who may approve (D-01).
3. The earlier audit reports (P0 8/12; P1/P2 9/12; "Norman").
4. Real-volume MB52 samples (anonymised), and the real units Excel.
5. Supported devices and browsers; the accessibility target level; security and privacy requirements; whether public hosting is approved (D-12).
6. The decision on open PR #5 (merge or close), since it changes several findings in D-09 and §5.2.
7. A roadmap, backlog and deadlines.
