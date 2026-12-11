# StockEdge: full audit

**Scope:** the StockEdge web application in `cheiinho/StockEdge`, `main` at commit `c026706` (10/12/2026), plus open PR #5 where it affects the plan. The audit uses only this repository, the running application and official external references. Nothing from other projects is used.

**Companion files:**

- [`README.md`](README.md): the reference pack. It covers product context, business rules, screen inventory, data model and history; this report does not repeat them.
- [`issue-register.csv`](issue-register.csv): the issue register (§9) in spreadsheet form.
- [`tools/`](tools/): scripts and raw results for every test cited here.
  - `scenario-tests.js` → `scenario-results-main-c026706.json` (behavioural tests)
  - `a11y-scan.js` → `a11y-results-main-c026706.json` (axe-core 4, WCAG 2.0/2.1/2.2 A and AA)
  - `capture-screens.js` → `screens/` (86 + 3 captures, `main`) and `screens-after-fixes/` (after the fixes)
  - `fix-verification.js` → `fix-verification-results.json` (after the fixes) and `fix-verification-baseline-main-c026706.json` (same checks on `main`)

**Evidence labels used throughout:**

| Label | Meaning |
|---|---|
| **Verified** | Reproduced by a test or read unambiguously in the code and confirmed by running it. |
| **Observed** | Visible in the running app or screenshots, but not exercised systematically. |
| **Inferred** | A reasoned conclusion from the evidence; not reproduced. |
| **Not tested** | Needs access, devices or data this audit did not have. |
| **N/A** | Does not apply to this product as built. |

**Test environment:** Chromium (Playwright) on Linux, at 1280×800, 640×800, 390×844 and 320×640, with a synthetic MB52 file (16 rows; 3 000 rows for performance). **Not tested:** Safari/iOS, Firefox, Android devices, assistive technologies (NVDA, JAWS, VoiceOver, TalkBack), real SAP exports, real users.

**Correction to the reference pack:** README §6.4 D-04 said the offline copy "promises sending when the network returns". That copy renders only inside the inactive `semRede()` branch, so **users never see it**. The finding is downgraded to dead code (SE-23).

---

## 0. Fix status (after the audit)

The fixes are on branch `claude/loving-wozniak-x1tziv` (PR #6), on top of `main` `c026706`. The register below (§9) still describes the issues **as found**. This table gives the state after the fixes. `issue-register.csv` has the same two columns.

**Evidence:**

- `tools/fix-verification.js` runs one Playwright check per fixed finding. Results on this branch: **19/19 PASS** (`tools/fix-verification-results.json`). The same script on `main` `c026706`: **16/16 FAIL** (`tools/fix-verification-baseline-main-c026706.json`). The baseline has fewer entries because some scenarios stop early when an element does not exist yet.
- axe-core on the start, import, count list, count detail and adjustments screens, at 390×844 and 1280×800: **0 violations** (`tools/a11y-results-after-fixes.json`; on `main` it found 2 rule types, `aria-allowed-attr` and `button-name`).
- Screen captures of the changed and new states: `screens-after-fixes/` (desktop and mobile). The full capture run had no console errors and no `pageerror`.
- SheetJS: the embedded library reports `XLSX.version === "0.20.3"`.
- **Not tested:** Safari/iOS, Firefox, Android devices, assistive technologies, real SAP files. The `storage`-event fallback for browsers without Web Locks was not exercised.

**Behaviour that changed for users:**

1. Whoever counted a line cannot approve it (SE-04). On one shared device, the approver must change the name in Settings first.
2. Quantities in boxes, pallets and units must be whole numbers; only kilograms take decimals (SE-09).
3. A cost centre must be 1–10 letters or digits (SE-10).
4. A second tab of the app is blocked (SE-03).

**Still needs the owner or the business:** SE-04 (confirm the rule), SE-10 (confirm the cost-centre format), SE-19, SE-22, SE-27, SE-28, SE-36 (PR #5), SE-38.

| ID | Fix status | What was done / what is left |
|---|---|---|
| SE-01 | Fixed | Importing in another month opens a dialog: Começar o mês novo / Continuar o mês anterior / Cancelar, with the counts download first. A new month keeps cost centres and units. |
| SE-02 | Fixed | All writes go through grava(); a failure shows a fixed role=alert banner with the counts download and a retry; no "guardado" toast. |
| SE-03 | Fixed | Web Lock held for the life of the tab; a second tab shows a blocking screen and does not save. The storage-event fallback for browsers without Web Locks is not tested. |
| SE-04 | Fixed (confirm) | proprio = the line was counted by the current name. This enforces the rule the UI already stated ("contada por si: outra pessoa tem de a aprovar"). It is a procedural check: the name is typed, not authenticated. |
| SE-05 | Fixed | mbDec() picks the decimal separator per file; with both separators in a cell the last one is the decimal. Portuguese stays the default. |
| SE-07 | Fixed | foco() catches the error, waits for the custom element and retries; it falls back to the heading. |
| SE-08 | Fixed | Opening a material moves focus to #detT. |
| SE-09 | Fixed | Only the KG base unit accepts decimals. The error appears while typing; invalid fields count as 0, so no NaN. |
| SE-10 | Fixed (confirm format) | Up to 10 letters or digits (SAP KOSTL is CHAR 10), uppercased, leading zeros kept. An invalid value shows an inline error and is not stored. The company format is still undocumented. |
| SE-11 | Partly fixed | .novoRod added to posToast(). The toast durations were not changed (settled decision). |
| SE-12 | Fixed | Locked tabs keep aria-disabled but are not disabled; selecting one shows the reason (the same as on mobile). |
| SE-13 | Fixed | Disclosure buttons and the sort lists stay native. axe: 0 violations on all scanned screens. |
| SE-14 | Fixed | snap() ignores empty fields. |
| SE-15 | Partly fixed | Missing and new strings have EN keys. An automated check over every state in EN was not added. |
| SE-16 | Partly fixed | The "dispositivo" strings were all in removed dead code. The "Não previsto" label and the glossary are not done. |
| SE-17 | Fixed | SheetJS 0.20.3 mini from the official CDN, inline. |
| SE-18 | Fixed (device test pending) | The persist() result is read; Ficheiros says whether the browser may clear the data. Not tested on iOS or Android. |
| SE-19 | Open | Needs real MB52 volumes. |
| SE-22 | Open | Owner decision. |
| SE-23 | Partly fixed | Removed: offline-queue mock, Atualizar, separar, T stub, demo generators (DEPS, hash, sapSim, linhasExcel), duplicate #fluent2. Left: patch style blocks, <!-- template hiding, unused CSS and EN keys. |
| SE-24 | Fixed | The CSS head is split into fluent2-tokens and base (the dropped :root rule now applies); stale comments and the README are corrected. |
| SE-25 | Open | No build step or CI. fix-verification.js is a first regression suite. |
| SE-26 | No change | As recommended: re-measure with real volumes. |
| SE-27 | Open | Business decision. |
| SE-28 | Open | Needs the movement list. |
| SE-30 | Fixed | "Preencher" opens Importar and focuses that depot's cost-centre field. |
| SE-31 | Not changed | P3. |
| SE-32 | Not changed | P3; needs testing on Android. |
| SE-33 | No change | By design (see SE-13). |
| SE-34 | No change | Documented fallback. |
| SE-35 | Partly fixed | A notice offers Recarregar when a new version takes over. The cache name is still bumped by hand (now stockedge-f5c2d8b3). |
| SE-36 | Open | Decision on PR #5. |
| SE-37 | Not changed | Depends on SE-25. |
| SE-38 | Open | Needs a privacy requirement. |

---

## 1. Product and architecture assessment

### 1.1 What the product is (Verified, from the code)

StockEdge is a single-page, single-file PWA for the **monthly physical inventory count** of a plant's storage locations (`depósitos`). The cycle it supports:

1. Load SAP **MB52** unrestricted stock from an `.xlsx` export.
2. Count each line (material + batch + storage location) in pallets, boxes, units or kg.
3. Recount lines whose difference exceeds **±5 %**.
4. Approve differences and export an `.xlsx` that someone posts **manually** in SAP: movement 913 for a shortage and 914 for a surplus, against the storage location's cost centre.

The code repeatedly describes itself as the prototype or mirror of a **Power Apps** app (`ReconciliarLinhas()`, `SE_ImportarMB52 v2.1.3`, `SE_LerUnidades`, "na app em Power Apps vem da sua conta Microsoft 365"). It also runs inside Claude artifacts: it uses `window.claude.use('downloads')`, and the service worker is skipped on `claude` hosts.

**Missing information:** whether this PWA is the production tool or only the prototype. This affects the severity of every data, security and identity finding. If the PWA is only a prototype, SE-01 to SE-04 are still defects in the prototype, but their production risk sits in the Power App, which this audit could not see. Each register entry therefore rates severity **for the PWA as it exists**.

### 1.2 Architecture (Verified)

```
index.html (≈724 KB raw, 205 KB gzip, one document)
 ├─ CSS: base app styles + design notes → Fluent 2 tokens (generated) → Fluent mapping layer → 8 small patch blocks
 ├─ SheetJS 0.18.5 (vendored)          ├─ Fluent UI Web Components 3.2.6 + FAST 3.1.4 (bundled by tools/fluent)
 ├─ __LOGO, __EN (600 PT→EN strings)  ├─ BASE (165 unit masters), DEPS (demo)
 └─ App IIFE-like block (~800 lines): state S → view functions return HTML strings → pinta() → FL() converts
    plain elements to Fluent web components → DOM; events delegated via data-a → A[action] → full render()
Persistence: localStorage (se-v3-proto, se-cc, se-v3-un, se-nome, se-email). No server, no API.
sw.js: precache 6 files; navigation network-first (2.5 s timeout → cache); other GETs cache-first.
```

### 1.3 Assessment

| Aspect | Finding | Evidence |
|---|---|---|
| Fit for an offline, single-device tool | Good. Zero dependencies at runtime, fast: 3 000-line import in 184 ms; tab switch in 357 ms; filter re-render 86 ms. | Verified (J_performance) |
| Domain model | One flat `line` object carries count, recount, approval, export and correction state, but there is **no period (month) entity**. The month is a string set once. This is the root cause of SE-01. | Verified |
| State and persistence | A whole-state JSON snapshot is written to localStorage after each action. Errors are swallowed. No versioning between tabs or devices. This is the root cause of SE-02 and SE-03. | Verified |
| Rendering | String templates, a full re-render per click, then a DOM-to-web-component conversion (`FL()`), then runtime translation by MutationObserver. Simple, but the Fluent element lifecycle is asynchronous and the code treats it as synchronous (root cause of SE-07 and SE-13). | Verified |
| Identity and roles | A typed name, with no roles. Approval controls depend on it (SE-04). | Verified |
| Testability | Logic lives inside one inline script with no exports, no tests and no CI. The `T` self-test stub is empty. Regressions such as SE-07 ship unnoticed. | Verified |
| Build and supply chain | Vendor code is pasted by hand into `index.html`. `@fluentui/tokens` is an alpha release; SheetJS 0.18.5 has published CVEs (SE-17). | Verified |
| Settled decision respected | "Single file that works offline" (README, PR #1). Nothing here reopens it: every structural recommendation keeps one deployed `index.html` by **building** it from source files. | — |

---

## 2. UX/UI audit

Method: screen-by-screen review of the captures, plus scenario tests. The screen numbers refer to [`screens/`](screens/).

### 2.1 What works well (Verified or Observed)

- **The counting screen does one job:** SAP / Counted / Difference, unit rows with ± steppers, and the subtotal per unit ("= 1 250 un"). Tolerance feedback is live (screens 13–15).
- **Error prevention fits the domain:** the warnings for values above 5× or below 20 % of SAP; confirmation of a zero count; the discard prompt for unsaved input; Undo after save and after approval (screens 15–18, 31).
- **Every reversible bulk action** (approve, withdraw) has Undo. Destructive actions (delete data, export) have explicit confirmation with consequences spelled out (screens 35, 39).
- **The list scales:** accent-insensitive search; results from other storage locations; status filters with counts; per-location progress (screens 10–12, 21).
- **Reflow:** at 320 px the list and detail fit with no horizontal scroll. With WCAG 1.4.12 text spacing applied, no text element was clipped (Verified: L, M; [reflow-320-count](screens/reflow-320-count.png), [text-spacing-detail](screens/text-spacing-detail.png)).

### 2.2 Problems

| Ref | Problem | Evidence | Status |
|---|---|---|---|
| UX-1 | **No way to start a new month.** The month on Acertos stays at the first import's month; last month's exported lines stay locked "Exportado" with stale SAP stock and cannot be counted. The only exit is "Apagar dados", which also deletes cost centres that the Import screen says are "guardado … para os meses seguintes" (kept for the following months). | G2 + C | Verified → SE-01 |
| UX-2 | **The app confirms "guardado" (saved) when nothing was saved** if storage fails. | E | Verified → SE-02 |
| UX-3 | **Quantity field:** while typing an invalid value, the live summary shows "NaN %", negative counts ("−3 un") and scientific notation ("1e3" → 1 000). The error message appears only after the field loses focus. Decimals are accepted for unit-based (UN) materials. | B | Verified → SE-09 |
| UX-4 | **"Preencher"** (fill in the missing cost centre) only switches to the Import tab. It does not scroll to or focus the cost-centre field, which is the 4th card down (below the fold on mobile, screen 08m). | code `A.ir` | Verified → SE-30 |
| UX-5 | **Configuration lives in "Importar":** cost centres and the counting-units Excel are monthly setup, but they sit on the Import screen under the import status. The tab label also changes from "Começar" to "Importar" after setup. | screens 01, 08 | Observed → SE-31 |
| UX-6 | **Toasts cover working content on mobile** for 5–10 s, including the sticky "Material que não está na lista" button and the second-location row (screens 09m, 22m). | capture log | Verified → SE-11 |
| UX-7 | **Adding an empty second location** marks the line unsaved and triggers the discard dialog. | 22b | Verified → SE-14 |
| UX-8 | **Opening a material on desktop leaves focus on `<body>`.** Keyboard users must tab from the top of the document. | H | Verified → SE-08 |
| UX-9 | **Approval of your own counts is allowed**, although the UI says another person must approve. The exported file shows "Contado por Ana / Aprovado por Ana". | G | Verified → SE-04 |
| UX-10 | **Two open tabs overwrite each other's counts** without warning. | F | Verified → SE-03 |

---

## 3. Navigation and interaction audit

| Area | Finding | Status |
|---|---|---|
| Structure | 3 tabs (Importar/Começar, Contar, Acertos), 4 full-screen secondary views with "← Voltar", 1 settings popover, alert dialogs. Shallow and appropriate. | Verified |
| Gating | Contar and Acertos are locked until name + import. **Desktop:** the tab is `disabled` (Fluent), so clicking does nothing and the reason is only in a `title` tooltip. **Mobile:** tapping shows the reason as a toast. Inconsistent, and the desktop gives no feedback (screen 03d vs 03m). | Verified → SE-12 |
| Back behaviour | Secondary views return to their origin with focus restored (`voltarSec` → `#btnMudarDep`, `#btnNovo`, `#btnVerFicheiro`). **Exception:** returning from "Acerto de …" focuses the "Ordenar por" dropdown, which throws an uncaught `TypeError` in Fluent's `Dropdown.focus()` (`this.control` is undefined), so focus is lost. | Verified → SE-07 |
| Browser back / deep links | The app has no URL state (no `history.pushState`/hash). Android back or the browser Back button leaves the app instead of closing a secondary view or dialog. | Inferred from code; Not tested on device → SE-32 |
| Keyboard | Tab order from search: filters → sort dropdown → list items → "Material que não está na lista" (Verified, H). Enter opens an item; Esc cancels dialogs and closes secondary views and settings (`keydown` handler). The tab order includes `input-28`, the unlabeled inner input of the Fluent dropdown (see SE-13). | Verified |
| Feedback timing | Toasts last 5 s, or 10 s with an action, and pause on hover or focus. Long operations show a progress label ("A aprovar…", "A criar o ficheiro…"); these are fixed simulated delays (400 ms, 60 ms), not real work. | Verified (code) |
| Double submission | A double-click on Save produces one save (`S.gravando` guard). | Verified (I) |
| Lost taps | A redraw during a pointer press is deferred (`renderSoon`). This fix from commit `e17815b` is present. | Verified (code) |

---

## 4. Design system and component consistency audit

### 4.1 System as implemented (Verified)

- Fluent 2 tokens are generated from `@fluentui/tokens` (alpha.25) with the HEINEKEN green ramp. The app variables (`--Fundo`, `--Texto`, `--Acento`, …) are remapped to those tokens in the second `<style id="fluent2">`.
- Controls are the official Fluent Web Components 3.2.6, produced at runtime by `FL()` from plain markup.
- A **deliberate deviation** is documented: primary buttons use a green gradient ("igual no Power Apps", the same as in Power Apps, `<style id="grad">`). This is a settled decision and is not reopened here.

### 4.2 Inconsistencies

| Ref | Inconsistency | Root cause | Status |
|---|---|---|---|
| DS-1 | The type-scale comment (VIS-01) says iOS 13/15/17/22/28, but the rendered sizes are the Fluent 12/14/16/20/28. | Two style layers: the later Fluent mapping overrides the earlier variables, and the comments were not updated. | Verified → SE-24 |
| DS-2 | The comment says toasts without an action appear "at the top, like Power Apps `Notify()`", but all toasts render at the bottom. | Same drift between comments and code. | Verified → SE-24 |
| DS-3 | Two `<style id="fluent2">` elements (duplicate id). | Patch-by-append styling. | Verified → SE-23 |
| DS-4 | 8 small patch style blocks (`avisos-margens`, `avisos-margens2`, `marca-nome2`, `lista-ordem`, …) plus dead rules (`#btnAtualizarC`, `.pessoa` in mobile media queries). | No component-level stylesheet; fixes are appended. | Verified → SE-23 |
| DS-5 | Mixed control models: most controls are Fluent components, but list rows (`button.it`), storage-location rows (`button.depr`), disclosure buttons (`button.disc`) and the bottom nav (`.navb button`) stay as native buttons with custom CSS. Focus rings and hover states therefore come from two sources. | `FL()` converts only selected classes. | Observed (visual parity looks consistent in the screenshots; not measured) → SE-33 |
| DS-6 | Segoe UI is specified, but it is not embedded and does not exist on iOS or Android (the screenshots show the fallback font). | Font stack only. | Verified (CSS); per-device rendering Not tested → SE-34 |
| DS-7 | Status vocabulary is consistent: Contado ✓ success, Por recontar ↻ warning, Por contar ○ subtle, Exportado ↑ informative (`EST`, `fluent-badge`). | — | Verified, no issue |

Touch targets: mobile controls measure ≥ 44 px (Verified) apart from the inner dropdown input. Desktop controls are 32 px, which meets WCAG 2.2 SC 2.5.8 (24×24 CSS px minimum, Level AA). The 44 px figure is the AAA criterion 2.5.5 ([W3C Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum)).

---

## 5. Content and terminology audit

| Ref | Finding | Status |
|---|---|---|
| CT-1 | "Device" has two words: **aparelho** (13 uses) and **dispositivo** (3; for example "guardado neste dispositivo"). | Verified → SE-16 |
| CT-2 | One concept, two names: "Material que não está na lista" (the action) and "Não previsto" (the label on the resulting line and in the Excel "Tipo"). The connection is stated only in the toast ("adicionado … como não previsto"). | Verified → SE-16 |
| CT-3 | The tab label changes from "Começar" to "Importar" after setup, so the same destination has two names. | Verified → SE-31 |
| CT-4 | English is incomplete: "Descarregar de novo" and "Ver linhas" stay in Portuguese (screen 42). Root cause: translation happens after rendering by matching number-stripped strings against a 600-entry dictionary (`tr`, MutationObserver). Any new or reworded Portuguese string silently stays untranslated. | Verified → SE-15 |
| CT-5 | Microcopy quality is high and specific: consequences, the next step and the unit are stated (for example "Depois de exportadas, as linhas ficam só de leitura; para corrigir uma, crie uma correção em Contar"). | Observed, no issue |
| CT-6 | The SAP domain terms are used consistently with SAP: MB52, UMB, Lote, Utilização livre, 913/914, centro de custo. | Verified |
| CT-7 | Error messages explain the fix: MB52 column errors name the missing columns and the layout variant; units-Excel errors give the line number and the rule (K). | Verified |

---

## 6. Accessibility assessment

**Target level:** not documented (see §11). The code cites WCAG 2.2.1 and AA contrast, so WCAG 2.2 AA is used as the yardstick. **Conformance is not claimed:** only automated checks and the manual checks listed below were run.

| Check | Result | Status |
|---|---|---|
| axe-core 4 (WCAG 2.x A/AA): start, import, list, detail, adjustments; mobile and desktop | **3 rule failures, all "critical":** `aria-allowed-attr` on `#btnDef` (`aria-haspopup`, `aria-expanded`) and on `maisOp`/`comoA` (`aria-expanded`); `button-name` on the Fluent dropdown's inner input (`#input-5`, `#input-11`). **No `color-contrast` failures** in the scanned states. | Verified → SE-13 |
| Root cause of `aria-allowed-attr` | `FL()` copies ARIA attributes from the native `<button>` onto the `<fluent-button>` host. The host gets its button role through ElementInternals, so the host element itself has no role that allows `aria-expanded`. Whether assistive tech still reads the state is Not tested. | Inferred |
| Focus management | Detail opening: focus stays on `<body>` (SE-08). After Save: focus returns to search. After dialog cancel: focus returns to the triggering control. Returning from an adjustment: exception, focus lost (SE-07). | Verified |
| Name, role, value | List rows carry a full `aria-label` (description, code, batch, status, "aberto"). The progress bar has `aria-valuetext`. Live regions exist for toasts (`#vivo`) and assertive messages (`#vivoA`). | Verified (code) |
| Keyboard operability | Every action tested is reachable and operable; Esc closes layers. | Verified (H), partial |
| Locked tabs (desktop) | Disabled, so not focusable; the reason is only in a mouse tooltip. | Verified → SE-12 |
| Timing (2.2.1) | Toasts pause on hover or focus, and their information is also available elsewhere. | Verified (code) |
| Reflow (1.4.10) at 320 px | Pass for list and detail. | Verified (L) |
| Text spacing (1.4.12) | No clipped text. | Verified (M) |
| Target size (2.5.8) | Pass at 24 px; 44 px on touch. | Verified |
| Input purpose / errors (1.3.5, 3.3.1) | Name and e-mail use `autocomplete`. Field errors use `aria-invalid` + `aria-describedby`. **Quantity errors appear only on blur**, while the live summary shows "NaN %". | Verified → SE-09 |
| Language of parts (3.1.2) | `lang` switches between `pt-PT` and `en`; untranslated leftovers stay Portuguese inside an `en` page. | Verified → SE-15 |
| Forced colours, reduced motion | Media queries present (11 and 3 blocks). | Verified (code); rendering Not tested |
| Screen readers, zoom 200/400 % in a real browser, Safari/VoiceOver | — | **Not tested** |

---

## 7. Technical and code-quality audit

| Ref | Finding | Root cause | Status |
|---|---|---|---|
| TQ-1 | Storage writes swallow errors (`try{localStorage.setItem…}catch(e){}` in `guardar`, `guardarCC`, `unGuardar`, `guardaNome`), and the UI reports success. | No error channel from persistence to UI. | Verified → SE-02 |
| TQ-2 | Whole-state overwrite with no cross-tab awareness (no `storage` event listener, no lock). | Single-writer assumption. | Verified → SE-03 |
| TQ-3 | `mbNum` assumes pt-PT separators while `MB_AL` accepts English headers: `"0.250"` → 250, `"1,234.567"` → 1.234567, `"12,345,678.9"` → NaN (import error). | Number locale not detected. | Verified (exact source evaluated) → SE-05 |
| TQ-4 | Month lifecycle: `if(!re)S.mes=mesAtual()`, where a reimport (`re`) is decided by "there are counted lines", not by the period. Exported lines are kept and **not refreshed** (`if(!o.exp)Object.assign(…)`). | Missing period concept. | Verified → SE-01 |
| TQ-5 | `proprio` is read in 5 places and written in none. | Rule half-implemented. | Verified → SE-04 |
| TQ-6 | `foco()` calls `.focus()` on any element, including Fluent elements whose inner control is not created yet. | Asynchronous custom-element lifecycle treated as synchronous. | Verified → SE-07 |
| TQ-7 | The live input handler computes with `val()` (parseFloat) before `valido()`. `valido(t,umb)` ignores `umb`. | Validation split between `input` and `change` handlers. | Verified → SE-09 |
| TQ-8 | Dead or stub code: `semRede`, `enviarFila`, `pend`, `A.atualizar`, `S.carregando`, `S.lido`, `A.separar`, `S.espera`, `S.expAtivo`, `T`, `sapSim`/`linhasExcel`, the `Perfil` dictionary keys, `#btnAtualizarC` CSS, `.pessoa` CSS. | Iterative prototype, no cleanup pass. | Verified → SE-23 |
| TQ-9 | Templates hide controls by emitting `<!--`…`-->` around markup (`vAcertos`, 2 places). That is fragile: a `-->` in data would break the page. Data in those blocks is escaped, so this is not currently exploitable. | Template shortcut. | Verified → SE-23 |
| TQ-10 | 39 source lines over 400 characters, with templates mixing logic, markup and copy; 50 actions in one object. | No component boundaries. | Verified → SE-25 |
| TQ-11 | No tests, no CI, no lint; vendor updates by copy-paste; `@fluentui/tokens` 1.0.0-alpha.25. | No build pipeline for the app. | Verified → SE-25 |
| TQ-12 | **SheetJS 0.18.5:** affected by CVE-2023-30533 (prototype pollution, fixed in 0.19.3) and CVE-2024-22363 (ReDoS, fixed in 0.20.2). Fixed versions are published on the SheetJS CDN, not npm ([SheetJS advisory](https://cdn.sheetjs.com/advisories/CVE-2024-22363.html), [NVD CVE-2023-30533](https://nvd.nist.gov/vuln/detail/cve-2023-30533), [NVD CVE-2024-22363](https://nvd.nist.gov/vuln/detail/CVE-2024-22363)). The app parses user-selected `.xlsx` files. | Vendored once, never updated. | Verified (version); exploitability Not tested → SE-17 |
| TQ-13 | Performance: with 3 000 lines (300 per storage location), long tasks of 61–149 ms. Every click rebuilds the whole view. Acceptable at this size; real volumes are unknown. | Full re-render design. | Verified (J) → SE-26 |
| TQ-14 | Storage footprint: 3 000 lines = 1.04 M characters in `se-v3-proto`. Browser quotas for localStorage are commonly about 5 MB per origin (browser-dependent). Large plants could reach the limit, and SE-02 makes that silent. | localStorage as the database. | Verified (size); quota Inferred → SE-19 |
| TQ-15 | Service worker: the cache version is bumped by hand; `skipWaiting` + `clients.claim` swaps the code under an open session with no prompt; navigation falls back to the cache after 2.5 s. | Manual release process. | Verified (code); update behaviour Not tested → SE-35 |
| TQ-16 | PR #5 is one commit on `3815b75`, which predates the Fluent 2 work merged in #1–#3. GitHub reports it mergeable, but its "0 axe violations" and screenshot checks were made on the pre-Fluent UI. They do not apply to the current `main`. | Branch created from an old base. | Verified (git merge-base) → SE-36 |

---

## 8. Data, integration and security assessment

| Area | Assessment | Status |
|---|---|---|
| Integrations | Files only: MB52 in; units Excel in; adjustments, counts and units Excel out; clipboard TSV. **No API, no SAP connection, no backend.** Server-side security, API auth and database access control are **N/A** for this PWA. | Verified |
| Export correctness | The adjustments file was read back: 2 sheets, correct grouping (A01C · 913, A01C · 914), quantities, UMB, cost centre kept as text with its leading zero ("0410100"), material codes as text, **no formulas**. An observation starting with `=` is stored as a text cell. | Verified (G) |
| Data validation gaps | Cost centre accepts any text (`abc!!` was stored and would be exported). Movement override accepts any 3 digits, including 000. Quantity accepts decimals for UN. | Verified (I, code) → SE-10, SE-28, SE-09 |
| Data integrity | Month rollover (SE-01); silent write failure (SE-02); cross-tab overwrite (SE-03); EN number formats (SE-05). | Verified |
| Durability | localStorage only; the browser can clear it. In Safari, WebKit's 2020 policy deletes script-writable storage after 7 days of Safari use without visiting the site; home-screen web apps keep their own counter ([WebKit bug 211775](https://bugs.webkit.org/show_bug.cgi?id=211775); [Apple developer forums](https://developer.apple.com/forums/thread/710157)). Current iOS behaviour on the target devices is Not tested. `navigator.storage.persist()` is called but its result is ignored. | Inferred → SE-18 |
| Identity and authorisation | No authentication. The name is free text and the e-mail is "não verificado". Approval controls rely on it. Any device user can approve, export or delete. | Verified → SE-04 |
| XSS | A material description, batch, name and observation containing `<img onerror>` / `<svg onload>` did not execute anywhere (list, detail, adjustments). `esc()` is applied consistently. | Verified (A) |
| Vulnerable dependency | SheetJS 0.18.5 (SE-17). | Verified |
| CSP | None. The app is self-contained (no third-party requests), so a CSP adds limited value now; inline scripts would need hashes. | Verified (absence); risk Inferred low → SE-37 |
| Privacy | Names and optional e-mails are written into exported files and kept on the device. No retention or GDPR guidance exists in the repository. | Verified (behaviour); requirement Missing → SE-38 |
| Exposure | The repository is public with GitHub Pages enabled. It contains the HEINEKEN logo and 165 internal material codes, descriptions and pack factors. | Verified (facts); approval Missing → SE-22 |

---

## 9. Consolidated issue register

- **Severity:** Critical = breaks the monthly cycle or loses or corrupts data silently. High = wrong data or a failed control, with a workaround. Medium = clear usability, accessibility or maintainability cost. Low = minor.
- **Priority:** P0 = before the next monthly count. P1 = next iteration. P2 = planned. P3 = opportunistic.
- **Effort** is relative for one developer: S < 1 day, M 1–3 days, L > 3 days. These are estimates, not measurements.
- The full table, with every column, is in [`issue-register.csv`](issue-register.csv).

| ID | Sev | Pri | Status | Issue | Root cause | Recommended solution (compatible with the current stack) | Effort |
|---|---|---|---|---|---|---|---|
| SE-01 | Critical | P0 | Verified | The next month's import keeps the old month, keeps last month's counts and exported lines (locked, stale SAP) and offers no new-month action. The only reset also deletes cost centres. | No period entity; reimport is decided by "has counted lines", not by month (`lerMB52`). | Add an explicit **"Iniciar novo mês"** flow (existing `dialogo()`). (1) If `S.mes !== mesAtual()` on import, ask: new month or reimport of `S.mes`. (2) New month: offer the counts file download first (`baixarContagens`), then clear `S.L`, `S.ficheiro`, `S.avImp` and set `S.mes`; **keep** `PARAM` (cost centres) and units. (3) Reimport merging stays for the same month only. Change the "Apagar" copy to match. | M |
| SE-02 | Critical | P0 | Verified | When localStorage write fails, the app still says "guardado"; the data is lost on reload. | `guardar()` and siblings swallow exceptions. | `guardar()` returns `true`/`false`. On `false`: no success toast; show a persistent `caixa('erro')` with `role="alert"` ("Não foi possível guardar neste aparelho…") and a "Descarregar contagens" action; keep the in-memory line marked unsaved. Check `navigator.storage.estimate()` at start and warn above 80 % of the quota. | S |
| SE-03 | High | P0 | Verified | Two tabs or windows overwrite each other (one of two counts lost). | Whole-state write, no cross-tab coordination. | Hold a Web Lock (`navigator.locks.request('stockedge',{ifAvailable:true})`). If it is unavailable, show a blocking "StockEdge está aberto noutro separador" screen. As a fallback where Web Locks are unsupported, listen to the `storage` event and reload state with a notice. | S |
| SE-04 | High | P1 (needs decision) | Verified | Approval of your own counts is possible; the export shows the same counter and approver. | `proprio` is never set; identity is unauthenticated. | If the business confirms the rule: in `baseA()` set `proprio: !!l.por && l.por===EU.nome`; it is already enforced in `pode`, `selTodas` and `dlgSim`. State in the UI and README that this is a **procedural** check (the name is self-declared). Real enforcement needs authenticated identity, which is only available in the Power App (`User()`). | S |
| SE-05 | High | P0 | Verified | English-format number text is parsed wrongly (`0.250` → 250; `1,234.567` → 1.234567). | `mbNum` assumes pt-PT. | Decide the decimal separator per file: (a) prefer numeric cells (`raw:true` already returns numbers); (b) for text cells, if both `,` and `.` occur, the **last** one is the decimal separator; (c) if only one occurs, infer it from the header language or from the column majority, and when it stays ambiguous (for example `1,234` and `1.234` both present) stop the import with a clear message instead of guessing. Add the sample strings as regression tests. | S |
| SE-07 | Medium | P1 | Verified | Uncaught `TypeError` and lost focus after "← Voltar" from an adjustment's detail. | `foco('#ordA')` focuses a `fluent-dropdown` before its `control` exists. | Make `foco()` defensive: `try{(e.control||e).focus()}catch{}`; if the element is an undefined custom element, wait for `customElements.whenDefined(tag)` plus one animation frame, then retry once; fall back to the `h1`. | S |
| SE-08 | Medium | P1 | Verified | Opening a material leaves focus on `<body>` (desktop). | `abrir()` does not move focus; `#detT` already has `tabindex=-1`. | Call `foco('#detT')` at the end of `A.abrir`, and on mobile where the list is hidden. | S |
| SE-09 | Medium | P1 | Verified | Invalid quantity input shows "NaN %", negative values or scientific notation live; the error appears only on blur. Decimals are accepted for UN. | Live computation runs before validation; `valido` ignores `umb`. | In the `input` handler: if `!valido(txt,umb)`, render the neutral trio and the inline error immediately. Make `valido` reject decimals when `umb!=='KG'` and the unit factor is 1, **if** the business confirms UN is integer-only. Set `inputmode="numeric"` for UN fields. | S |
| SE-10 | Medium | P1 (needs format) | Verified | Cost centre accepts any text, and the value flows to the export. | No validation. | Validate on `change` with the confirmed SAP cost-centre format (not documented; `placeholder` suggests 7 digits). Show an inline error with `aria-invalid`, and block approval while it is invalid. | S |
| SE-11 | Medium | P1 | Verified | On mobile the toast covers the sticky "Material que não está na lista" button and other content for up to 10 s. | `posToast()` ignores `.novoRod`. | Add `.novoRod` to the selector list in `posToast()`. On widths ≤ 599 px, lower the success-toast timeout to 4 s without changing the settled 10 s for Undo toasts. | S |
| SE-12 | Medium | P1 | Verified | Desktop locked tabs give no feedback; the reason appears only in a tooltip. Mobile shows a toast. | `FL()` sets `disabled` on `fluent-tab`. | Do not set `disabled`. Keep `aria-disabled="true"` and let `A.ir` show the existing `motivoBloq()` toast and move focus, exactly as on mobile (this keeps the PR #1 decision "aria-disabled with reason"). | S |
| SE-13 | Medium | P1 | Verified | axe critical: `aria-allowed-attr` (`#btnDef`, disclosure buttons) and `button-name` (inner input of `fluent-dropdown`). | ARIA copied to custom-element hosts; Fluent dropdown inner input unlabeled. | For buttons that need `aria-expanded`/`aria-haspopup` (`defb`, `disc`, `maisOp`, `comoA`), exclude them from `FL()` and keep native `<button>` styled with the existing `.b`/`.bi` CSS. For the dropdowns, replace `fluent-dropdown` with the native `<select class="inp sel">` already in the templates (they are only two simple sort selectors), **or** set `aria-label` on the dropdown's control after definition. Re-run `tools/a11y-scan.js` to 0 violations. | S–M |
| SE-14 | Low | P2 | Verified | An empty extra location marks the line as unsaved. | `snap()` includes empty unit keys. | Build `snap()` from entries with a non-empty `txt` only. | S |
| SE-15 | Low | P2 | Verified | Untranslated EN strings ("Descarregar de novo", "Ver linhas"); runtime translation is fragile. | Post-render string matching against a dictionary. | Short term: add the keys, plus a Playwright check that renders every captured state in EN and fails on any text node that matches a Portuguese key. Long term (only if EN is a real requirement): `t('key')` at template level. | S / L |
| SE-16 | Low | P2 | Verified | Terminology: aparelho/dispositivo; "Material que não está na lista" vs "Não previsto". | No glossary. | Adopt "aparelho" everywhere (3 strings + EN keys). Label the line "Não previsto (fora da MB52)". Add the glossary to the README. | S |
| SE-17 | Medium | P1 | Verified (version) | SheetJS 0.18.5 has known CVEs (prototype pollution; ReDoS). | Vendored library never updated. | Replace with ≥ 0.20.2 from the official SheetJS CDN (npm stays at 0.18.5). Re-run the import, export and units scenarios (`tools/scenario-tests.js`) as regression tests. Keep it inline to preserve the single-file decision. | S |
| SE-18 | Medium | P1 | Inferred | Data may be evicted by the browser (Safari policy), and the app does not know whether persistent storage was granted. | localStorage only; the `persist()` result is ignored. | Read `navigator.storage.persisted()`. If false, show an info bar in Ficheiros recommending installing the app or adding it to the home screen and downloading counts daily. Verify on the target iOS and Android devices. | S |
| SE-19 | Medium | P2 (depends on volumes) | Inferred | localStorage size limit: about 1 MB of data per 3 000 lines. | localStorage as the database. | Measure real MB52 volumes first. If one month can exceed about 8 000 lines, move the line store to IndexedDB (same JSON shape; `idb-keyval`-style wrapper, about 1 KB inline). Keep settings in localStorage. | M |
| SE-22 | High (governance) | P0 (decision) | Verified (facts) | The public repository and Pages site contain the HEINEKEN logo and internal material master data. | Hosting choice not documented. | Owner decision: make the repository private and disable Pages, or confirm approval. If kept public, move `BASE` out of the source (it is already overridable by the units Excel). | S |
| SE-23 | Low | P2 | Verified | Dead code and CSS (offline queue, Atualizar, separar, T, demo generators, Perfil strings), duplicate `id="fluent2"`, 8 patch style blocks, `<!--` template hiding. | Prototype iterations without cleanup. | Remove; merge the patch blocks into their component sections; replace the comment hiding with conditional template output. Do it after SE-25 so the screenshot diff can show nothing changed. | M |
| SE-24 | Low | P2 | Verified | Comments and README disagree with the implementation (type scale, toast position). | Documentation not updated with the code. | Update the header notes and README to the implemented Fluent ramp and bottom toasts. Add a "Design decisions" list to the README (README §6.3). | S |
| SE-25 | Medium | P1 | Verified | No tests or CI; logic cannot be tested in isolation; vendor code pasted by hand. | No build step for the app source. | Keep **one deployed `index.html`** but generate it: move CSS, JS and vendor files into `src/`, and extend the existing `tools/fluent` esbuild step to inline them into `index.html`. Export the pure functions (`mbNum`, `mbProcessar`, `unValidar`, `reconciliar`, `totDet`) for unit tests (node `--test`). Add a GitHub Actions workflow running the unit tests, `tools/scenario-tests.js` and `tools/a11y-scan.js`. | L |
| SE-26 | Low | P3 | Verified | Long tasks up to 149 ms at 300 lines per storage location. | Full re-render plus `FL()` on every click. | No change now. Re-measure with real volumes. If a storage location exceeds about 1 000 lines, render the list in pages of 100 ("Mostrar mais"). | — |
| SE-27 | Info | P1 (decision) | Verified | A second count is always accepted, whatever the difference. | Business rule in `gravar()`. | Confirm with the business. No code change unless it is rejected. | — |
| SE-28 | Low | P2 (needs list) | Verified | The movement override accepts any 3-digit code. | No allowed list. | Validate against the confirmed movement list (not documented) and show the movement's meaning beside the code. | S |
| SE-30 | Low | P2 | Verified | "Preencher" does not take the user to the cost-centre field. | `A.ir('importar')` only switches the tab. | Add `data-v` for the target and `foco('#cc_'+S.dep)` with `scrollIntoView({block:'center'})`. | S |
| SE-31 | Low | P3 | Observed | Monthly setup (cost centres, units) is under "Importar"; the tab label changes from "Começar" to "Importar". | IA grew by adding cards. | Keep the 3 tabs (settled). Group the Import screen into "Este mês" (MB52 status) and "Configuração" (cost centres, units), with headings and an anchor link. Keep one tab label, "Importar", and show the steps card while setup is incomplete. | S |
| SE-32 | Low | P3 | Inferred | Hardware or browser Back leaves the app instead of closing a secondary view or dialog. | No history integration. | `history.pushState` when opening secondary views, dialogs and the mobile detail; `popstate` → `A.voltarSec`/`A.dlgNao`/`A.voltar`. Test on Android. | M |
| SE-33 | Low | P3 | Observed | Two control models (Fluent components and custom native buttons). | Selective `FL()` conversion. | No wholesale change. When touching a control, prefer the native element where ARIA state is needed (SE-13); document which classes are converted. | — |
| SE-34 | Low | P3 | Verified (CSS) | Segoe UI is unavailable on iOS and Android. | No embedded font. | Accept the `system-ui` fallback (licensing) and document it. Check line wrapping of long labels on target devices. | — |
| SE-35 | Low | P2 | Verified (code) | The service worker swaps versions mid-session with no notice; the cache name is edited by hand. | Manual release process. | Generate the cache name from the build hash (SE-25). On `controllerchange`, show "Nova versão disponível · Recarregar" instead of a silent swap, so an in-progress count is not reloaded under the user. | S |
| SE-36 | Medium | P0 (decision) | Verified | PR #5's verification does not apply to the current `main` (old base). | Branch created before PRs #1–#3. | Do not merge as is. Close it, or rebase onto `main` and re-run its checks. Carry its bug fixes ("NaN %", UN decimals, translations, 44 px) into SE-09, SE-13 and SE-15. | S |
| SE-37 | Low | P3 | Inferred | No Content-Security-Policy. | — | After SE-25 (built file), add a meta CSP with script and style hashes generated at build time. Low value until external content exists. | S |
| SE-38 | Low | P2 (needs requirement) | Verified (behaviour) | Personal data (names, e-mails) in exported files has no retention guidance. | No privacy requirement documented. | Owner or DPO to define. Then add one line in Settings and in the export dialog about where the files go and who may receive them. | S |

SE-06 (offline sync) is merged into SE-23: it is dead code that users never see. IDs SE-20, SE-21 and SE-29 were checks that found **no issue**: formula injection in the export (stored as text), XSS (escaped), and the Undo windows (consistent).

---

## 10. Prioritised implementation roadmap

Phases are ordered by risk to the monthly count. Within a phase, the items are independent unless a dependency is listed.

### Phase 0: decisions (owner and business; no code). Before anything else.

| # | Decision | Unblocks |
|---|---|---|
| 0.1 | Is the PWA production, or a prototype of the Power App? | Severity of all items; whether to port fixes to the Power App |
| 0.2 | Month rule: one dataset per month; what happens to the last month's data at the new import | SE-01 |
| 0.3 | Segregation of duties: is "another person approves" mandatory? | SE-04 |
| 0.4 | Do any users export MB52 in an English or other number locale? | SE-05 test set |
| 0.5 | Cost-centre format; allowed movement codes; is UN integer-only? | SE-10, SE-28, SE-09 |
| 0.6 | Public repository and Pages: approve, or make private | SE-22 |
| 0.7 | PR #5: close, or rebase | SE-36 |
| 0.8 | Target devices and browsers; accessibility target (WCAG 2.2 AA proposed) | test matrix, §12 |

### Phase 1: data integrity (P0). Before the next monthly count.

SE-01 (month lifecycle), SE-02 (storage errors), SE-03 (single-tab lock), SE-05 (number parsing).
Small, localised changes in `lerMB52`, `guardar`, start-up and `mbNum`. Each is verified with `tools/scenario-tests.js` scenarios C, G2, E, F and the `mbNum` cases.

### Phase 2: controls, validation and security (P1)

SE-04, SE-09, SE-10, SE-17, SE-18, SE-27 (confirm), SE-28.
**Dependency:** Phase 0 decisions 0.3 and 0.5. SE-17 is independent and can go first.

### Phase 3: interaction and accessibility (P1)

SE-07, SE-08, SE-11, SE-12, SE-13, SE-30, plus the useful parts of PR #5 (SE-36).
**Dependency:** none on Phase 2. Run `tools/a11y-scan.js` before and after; the exit condition is 0 violations.

### Phase 4: engineering foundation (P1–P2)

SE-25 (build into a single file, unit tests, CI), then SE-23 (cleanup), SE-35 (SW update notice), SE-37 (CSP).
**Dependency:** SE-23 and SE-35 need SE-25 for safe diffing and hashing. Phase 1–3 fixes should land first or be re-applied; this phase moves code.

### Phase 5: content and consistency (P2)

SE-14, SE-15, SE-16, SE-24, SE-31, SE-38.
**Dependency:** SE-15's automated check is easier after SE-25.

### Phase 6: scale and platform (P2–P3, data-driven)

SE-19 (IndexedDB) and SE-26 (list paging), **only if** real volumes need them. SE-32 (Back button), SE-33, SE-34.

```
Phase 0 ─┬─► Phase 1 (P0) ─► Phase 2 (P1) ─┐
         │                                  ├─► Phase 4 ─► Phase 5 ─► Phase 6
         └─► Phase 3 (P1, parallel) ───────┘
```

---

## 11. Dependencies, risks and technical feasibility

### 11.1 Feasibility against the actual stack

Every recommendation uses what is already present: vanilla JS, `dialogo()`, `caixa()`, `foco()`, `A`-actions, Fluent Web Components 3.2.6, SheetJS, localStorage, and `tools/fluent` with esbuild.

- **New browser APIs:** Web Locks (`navigator.locks`), the `storage` event, `navigator.storage.persisted/estimate`, `history.pushState`, and IndexedDB (only if SE-19 is needed). All are supported in current Chromium, Firefox and Safari. Support on the target devices is **Not tested** and depends on decision 0.8; SE-03 includes a `storage`-event fallback.
- **No framework, server or new runtime dependency** is introduced. The single-file deployment decision is preserved (SE-25 builds the file instead of hand-editing it).

### 11.2 Risks

| Risk | Mitigation |
|---|---|
| SE-01 changes how existing devices behave at the next import. | Ship with a mandatory "download counts file" step; announce the change; test with a copy of a real month's state. |
| SE-25 restructuring could regress behaviour. | Freeze behaviour first: scenario, a11y and screenshot scripts in CI, comparing the 86 captures before and after. |
| Fixes may diverge from the Power App, if that is production. | Decision 0.1. Log each business-logic fix (SE-01, SE-04, SE-05, SE-09, SE-10) for porting to `SE_ImportarMB52` and `ReconciliarLinhas()`. |
| SheetJS upgrade changes parsing. | Run scenario tests C, D, G, K and the MB52 two-level-layout case; this needs a real MB52 sample (missing). |
| iOS storage eviction cannot be fully prevented by the app. | SE-18 messaging, plus the daily counts file (already in the UI). |

### 11.3 Missing information and its effect on this audit

| Missing | Effect |
|---|---|
| Production status (PWA vs Power App) | Severity calibration; the Power App was not audited. |
| Real MB52 and units files | SE-05 real exposure, SE-19 and SE-26 thresholds, parser coverage of the two-level layout. |
| Business rules sign-off (tolerance, recount, SoD, cost-centre and movement formats) | SE-04, SE-09, SE-10, SE-27, SE-28 cannot be closed. |
| Earlier audit reports (P0 8/12; P1/P2 9/12; "Norman") | Possible duplicates or regressions against those findings not checked. |
| Device, browser and assistive-tech matrix; WCAG target | Accessibility and iOS findings are partly Not tested. |
| User research or feedback beyond João's comments | Usability severities rest on heuristics and tests, not on observed users. |

---

## 12. Final acceptance criteria

Each criterion is testable. The scripts named are in `docs/audit/tools/`.

**Data integrity (Phase 1)**

1. Importing an MB52 when `S.mes` ≠ the current month asks "novo mês / reimportar". Choosing "novo mês" (after the counts-file download is offered) results in: `S.mes` = current month; no line with `exp`, `final` or `aprov` from the previous month; cost centres and units unchanged. Scenario G2 passes with these assertions.
2. With `localStorage.setItem` forced to throw, Save shows a persistent error with `role="alert"` and no "guardado" toast; the line is still flagged unsaved in memory. Scenario E passes.
3. Opening a second tab shows the "aberto noutro separador" screen; no count can be saved from it. Scenario F ends with both counts present, or with the second tab blocked.
4. `mbNum` returns 0.25 for `"0.250"` in an English-locale file and 1234.567 for both `"1.234,567"` (pt) and `"1,234.567"` (en). A file with ambiguous separators stops the import with a message. Unit tests cover all 10 strings from the audit.

**Controls and validation (Phase 2)**

5. If SoD is confirmed: a line counted by "Ana" cannot be selected or approved while the name is "Ana"; it can be after the name changes to another person; the export shows different "Contado por" and "Aprovado por".
6. Typing `abc`, `-3` or `1e3` in a quantity shows the inline error immediately; the trio never shows "NaN". If UN is confirmed integer-only, `1,5` is rejected for UN.
7. An invalid cost centre (per the confirmed format) shows an inline error and blocks approval for that storage location.
8. The embedded SheetJS reports version ≥ 0.20.2, and scenarios C, D, G and K pass unchanged.

**Interaction and accessibility (Phase 3)**

9. `tools/a11y-scan.js` reports 0 violations in all 10 scanned states (mobile and desktop).
10. No `pageerror` during `tools/capture-screens.js` on both viewports.
11. After opening a material, `document.activeElement` is `#detT`. After returning from an adjustment detail, focus is on a visible control.
12. On desktop, clicking a locked tab shows the reason (toast) and moves focus to the missing step, as on mobile.
13. On 390 px, no toast overlaps `.novoRod`, `.acao`, `.navb` or `.pesec` (bounding-box check in the capture script).

**Engineering (Phase 4)**

14. `index.html` is produced by one build command from `src/`. The deployed artefact is still a single file that works offline (load once, go offline, reload, count, save).
15. CI runs the unit tests, scenario tests and a11y scan on every PR and blocks the merge on failure.
16. No dead identifiers from SE-23 remain (grep list in SE-23); one `id="fluent2"`; screenshot diff against the 86 baseline captures shows only intended changes.

**Content (Phase 5)**

17. With English selected, no rendered text node in the captured states matches a Portuguese dictionary key.
18. The UI uses "aparelho" only; the not-planned label is consistent between the action, the line and the export.

**Governance**

19. Decisions 0.1–0.8 are recorded in the README "Decisions" section with their date and owner.

---

### Sources (external)

- W3C, Understanding SC 2.5.8 Target Size (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
- SheetJS advisory CVE-2024-22363: https://cdn.sheetjs.com/advisories/CVE-2024-22363.html; CVE-2023-30533: https://cdn.sheetjs.com/advisories/CVE-2023-30533.html
- NVD CVE-2023-30533: https://nvd.nist.gov/vuln/detail/cve-2023-30533; NVD CVE-2024-22363: https://nvd.nist.gov/vuln/detail/CVE-2024-22363
- WebKit storage policy discussion: https://bugs.webkit.org/show_bug.cgi?id=211775; https://bugs.webkit.org/show_bug.cgi?id=237350; Apple Developer Forums thread 710157: https://developer.apple.com/forums/thread/710157
