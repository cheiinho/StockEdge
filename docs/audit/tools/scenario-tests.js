// Scenario tests for the StockEdge audit. Each scenario starts from a clean profile.
const { chromium } = require('playwright');
const fs = require('fs');
const D = './';
const URL = 'http://localhost:8765/index.html';
const R = {};
let browser;

async function fresh(vp = { width: 1280, height: 800 }) {
  const ctx = await browser.newContext({ viewport: vp, serviceWorkers: 'block', acceptDownloads: true });
  const page = await ctx.newPage();
  page._errs = [];
  page.on('pageerror', e => page._errs.push(e.message));
  await page.goto(URL); await page.waitForTimeout(500);
  return { ctx, page };
}
const W = (p, ms = 250) => p.waitForTimeout(ms);
const vis = (p, s) => p.locator(s + ' >> visible=true').first();
async function setName(p, n = 'Ana') { await vis(p, '#nome1').click(); await p.keyboard.type(n); await vis(p, '[data-a=nome1Ok]').click(); await W(p); }
async function mk(p, rows, name) {
  const b64 = await p.evaluate((rows) => { const ws = XLSX.utils.aoa_to_sheet(rows); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'S'); return XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }); }, rows);
  fs.writeFileSync(D + name, Buffer.from(b64, 'base64')); return D + name;
}
const HDR = ['Material', 'Texto breve de material', 'Centro', 'Depósito', 'Lote', 'UMB', 'Utilização livre'];
async function imp(p, file) { await p.setInputFiles('#fMB52', file); await W(p, 900); }
async function typeIn(p, sel, t) { await vis(p, sel).click(); await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace'); if (t) await p.keyboard.type(t); await W(p, 200); }
async function goto(p, v) { await vis(p, `[data-a=ir][data-v=${v}]`).click(); await W(p); }

async function scenario(name, fn) {
  try { R[name] = await fn(); } catch (e) { R[name] = { FAILED: String(e.message).split('\n')[0] }; }
  console.log(name, JSON.stringify(R[name]).slice(0, 600));
}

(async () => {
  browser = await chromium.launch();

  await scenario('A_xss', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p, '<b>x</b>');
    const f = await mk(p, [HDR, ['2059816', '<img src=x onerror="window.__xss=1">', 'PT10', 'A01C', '"><svg onload=window.__xss=2>', 'UN', 10]], 'xss.xlsx');
    await imp(p, f); await goto(p, 'contar'); await vis(p, '[data-a=abrir]').click(); await W(p);
    await typeIn(p, '#un0', '12'); await vis(p, '#obs').click(); await p.keyboard.type('<img src=x onerror=window.__xss=3>');
    await vis(p, '[data-a=guardar]').click(); await W(p, 500);
    await goto(p, 'acertos'); await W(p, 300);
    const r = { xss: await p.evaluate(() => window.__xss || 0), errs: p._errs };
    await ctx.close(); return r;
  });

  await scenario('B_input_validation', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, D + 'MB52_test.xlsx'); await goto(p, 'contar'); await vis(p, '[data-a=abrir]').click(); await W(p);
    const out = {};
    for (const t of ['abc', '1,5', '-3', '1.2345', '1e3', '0012']) {
      await typeIn(p, '#un0', t); await W(p, 200);
      out[t] = await p.evaluate(() => { const tr = document.getElementById('trio'); const e = document.querySelector('.errl'); return { trio: tr ? tr.innerText.replace(/\s+/g, ' ').slice(0, 140) : '', err: e ? e.innerText : '' }; });
    }
    await ctx.close(); return out;
  });

  await scenario('C_month_rollover_reimport', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, D + 'MB52_test.xlsx'); await goto(p, 'contar');
    await vis(p, '[data-a=abrir]').click(); await W(p); await typeIn(p, '#un0', '1'); await vis(p, '[data-a=guardar]').click(); await W(p, 500);
    // simulate that this data belongs to last month
    await p.evaluate(() => { window.__S.mes = '2026-11'; });
    await goto(p, 'importar'); await imp(p, D + 'MB52_test.xlsx');
    const r = await p.evaluate(() => ({ mes: window.__S.mes, counted: window.__S.L.filter(l => l.final != null).length, msg: window.__S.msg && window.__S.msg.ti }));
    await ctx.close(); return r;
  });

  await scenario('D_reimport_after_approval', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p);
    const rows = [HDR, ['2059816', 'A', 'PT10', 'A01C', '', 'UN', 100], ['2059817', 'B', 'PT10', 'A01C', '', 'UN', 100]];
    await imp(p, await mk(p, rows, 'd1.xlsx'));
    await typeIn(p, '#cc_A01C', '0410100'); await p.keyboard.press('Tab'); await W(p);
    await goto(p, 'contar');
    await vis(p, '[data-a=abrir]').click(); await W(p); await typeIn(p, '#un0', '98'); await vis(p, '[data-a=guardar]').click(); await W(p, 500);
    await goto(p, 'acertos'); await vis(p, 'fluent-checkbox[data-a=selTodas]').click(); await W(p); await vis(p, '#btnAprovar').click(); await W(p); await vis(p, '[data-a=dlgSim]').click(); await W(p, 900);
    const before = await p.evaluate(() => window.__S.L.map(l => ({ m: l.mat, aprov: l.aprov, dif: l.dif })));
    rows[1][6] = 99; await goto(p, 'importar'); await imp(p, await mk(p, rows, 'd2.xlsx'));
    const after = await p.evaluate(() => ({ L: window.__S.L.map(l => ({ m: l.mat, aprov: l.aprov, dif: l.dif, sap: l.sap })), recalc: window.__S.recalc, msg: window.__S.msg }));
    await ctx.close(); return { before, after };
  });

  await scenario('E_storage_failure', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, D + 'MB52_test.xlsx'); await goto(p, 'contar');
    await p.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('QuotaExceededError', 'QuotaExceededError'); }; });
    await vis(p, '[data-a=abrir]').click(); await W(p); await typeIn(p, '#un0', '5'); await vis(p, '[data-a=guardar]').click(); await W(p, 600);
    const ui = await p.evaluate(() => (document.querySelector('[data-toast]') || {}).innerText || '');
    await p.reload(); await W(p, 600);
    const persisted = await p.evaluate(() => window.__S.L.filter(l => l.final != null).length);
    await ctx.close(); return { toastShown: ui, countedAfterReload: persisted };
  });

  await scenario('F_two_tabs_last_write_wins', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, D + 'MB52_test.xlsx');
    const p2 = await ctx.newPage(); await p2.goto(URL); await W(p2, 700);
    await goto(p, 'contar'); await vis(p, '[data-a=abrir]').click(); await W(p); await typeIn(p, '#un0', '5'); await vis(p, '[data-a=guardar]').click(); await W(p, 500);
    await goto(p2, 'contar'); await p2.locator('[data-a=abrir] >> visible=true').nth(1).click(); await W(p2); await typeIn(p2, '#un0', '7'); await vis(p2, '[data-a=guardar]').click(); await W(p2, 500);
    const p3 = await ctx.newPage(); await p3.goto(URL); await W(p3, 700);
    const r = await p3.evaluate(() => window.__S.L.filter(l => l.final != null).map(l => l.mat + '=' + l.final));
    await ctx.close(); return { countedAfterBothTabsSaved: r, expected: 2 };
  });

  await scenario('G_export_file_contents', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p);
    const rows = [HDR, ['2059816', 'Fita', 'PT10', 'A01C', '', 'UN', 100], ['2059817', 'Filme', 'PT10', 'A01C', 'L1', 'KG', '1.234,5']];
    await imp(p, await mk(p, rows, 'g.xlsx'));
    await typeIn(p, '#cc_A01C', '0410100'); await p.keyboard.press('Tab'); await W(p);
    await goto(p, 'contar');
    for (let k = 0; k < 2; k++) { await p.locator('[data-a=abrir] >> visible=true').nth(k).click(); await W(p); await typeIn(p, '#un0', k ? '1200' : '97'); if (k === 0) { await vis(p, '#obs').click(); await p.keyboard.type('=HYPERLINK("http://e.x","x")'); } await vis(p, '[data-a=guardar]').click(); await W(p, 500); }
    await goto(p, 'acertos');
    const st = await p.evaluate(() => window.__S.L.map(l => l.mat + ':' + l.estado + ':' + l.dif));
    await vis(p, 'fluent-checkbox[data-a=selTodas]').click(); await W(p); await vis(p, '#btnAprovar').click(); await W(p); await vis(p, '[data-a=dlgSim]').click(); await W(p, 900);
    await vis(p, '[data-a=vista][data-v=Aprovadas]').click(); await W(p);
    const dlP = p.waitForEvent('download', { timeout: 8000 });
    await vis(p, '[data-a=exportar]').click(); await W(p); await vis(p, '[data-a=dlgSim]').click();
    const dl = await dlP; const path = D + 'export.xlsx'; await dl.saveAs(path);
    const b64 = fs.readFileSync(path).toString('base64');
    const wbInfo = await p.evaluate((b64) => { const wb = XLSX.read(b64, { type: 'base64', cellFormula: true }); const o = {}; for (const n of wb.SheetNames) { const ws = wb.Sheets[n]; o[n] = XLSX.utils.sheet_to_json(ws, { header: 1 }).slice(0, 8); const f = Object.keys(ws).filter(k => ws[k] && ws[k].f); o[n + '_formulas'] = f; } return o; }, b64);
    await ctx.close(); return { states: st, file: dl.suggestedFilename(), wbInfo };
  });

  await scenario('H_focus_and_keyboard', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, D + 'MB52_test.xlsx'); await goto(p, 'contar');
    const out = {};
    await vis(p, '[data-a=abrir]').click(); await W(p);
    out.afterOpen = await p.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName));
    await typeIn(p, '#un0', '3'); await vis(p, '[data-a=guardar]').click(); await W(p, 500);
    out.afterSave = await p.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName));
    // keyboard: Tab sequence from search
    await vis(p, '#q').click(); const seq = [];
    for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); seq.push(await p.evaluate(() => { const a = document.activeElement; return a ? (a.getAttribute('data-a') || a.id || a.tagName).toString() + (a.getAttribute('data-v') ? ':' + a.getAttribute('data-v') : '') : '-'; })); }
    out.tabSeq = seq;
    // Enter on a list item opens it?
    await p.locator('[data-a=abrir] >> visible=true').nth(1).focus(); await p.keyboard.press('Enter'); await W(p, 400);
    out.enterOpens = await p.evaluate(() => !!window.__S.sel);
    // Escape on discard dialog
    await typeIn(p, '#un0', '2'); await p.locator('[data-a=abrir] >> visible=true').nth(2).click(); await W(p, 400);
    out.dirtyDlg = await p.evaluate(() => window.__S.dlg); await p.keyboard.press('Escape'); await W(p, 300);
    out.afterEsc = await p.evaluate(() => ({ dlg: window.__S.dlg, focus: document.activeElement && document.activeElement.id }));
    await ctx.close(); return out;
  });

  await scenario('I_misc_rules', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, D + 'MB52_test.xlsx');
    await typeIn(p, '#cc_A01C', 'abc!!'); await p.keyboard.press('Tab'); await W(p);
    const cc = await p.evaluate(() => JSON.parse(localStorage.getItem('se-cc')));
    // double click save
    await goto(p, 'contar'); await vis(p, '[data-a=abrir]').click(); await W(p); await typeIn(p, '#un0', '4');
    await vis(p, '[data-a=guardar]').dblclick(); await W(p, 600);
    const toasts = await p.evaluate(() => window.__S.L.filter(l => l.final != null).length);
    // second count far outside tolerance accepted?
    const l = await p.evaluate(() => { const S = window.__S; const x = S.L.find(l => l.final != null); return { mat: x.mat, estado: x.estado, sap: x.sap, final: x.final }; });
    await ctx.close(); return { ccStored: cc, countedAfterDblClick: toasts, line: l };
  });

  await scenario('J_performance', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p);
    const rows = [HDR]; const deps = ['A01C', 'A02C', 'A03C', 'A04C', 'A05C', 'A06C', 'A07C', 'A08C', 'A09C', 'A10C'];
    for (let i = 0; i < 3000; i++) rows.push([String(2059000 + i), 'Material de teste ' + i, 'PT10', deps[i % 10], i % 3 ? '' : 'L' + i, 'UN', 10 + (i % 500)]);
    const f = await mk(p, rows, 'big.xlsx');
    let t = Date.now(); await p.setInputFiles('#fMB52', f); await p.waitForFunction(() => window.__S.L.length >= 3000, null, { timeout: 60000 }); const tImport = Date.now() - t;
    const ls = await p.evaluate(() => (localStorage.getItem('se-v3-proto') || '').length);
    t = Date.now(); await goto(p, 'contar'); const tList = Date.now() - t;
    const items = await p.locator('[data-a=abrir]').count();
    // measure render() cost directly
    const rend = await p.evaluate(async () => { const t0 = performance.now(); document.querySelector('[data-a=filtro][data-v=Todos]').click(); await new Promise(r => setTimeout(r, 0)); return performance.now() - t0; });
    t = Date.now(); await vis(p, '[data-a=abrir]').click(); await p.waitForSelector('#btnGuardar'); const tOpen = Date.now() - t;
    t = Date.now(); await vis(p, '#q').click(); await p.keyboard.type('2059'); await W(p, 300); const tSearch = Date.now() - t;
    // adjustments with 300 diffs
    await p.evaluate(() => { const S = window.__S; S.L.slice(0, 300).forEach(l => Object.assign(l, { final: l.sap - 1, dif: -1, estado: 'Contado' })); });
    t = Date.now(); await goto(p, 'acertos'); const tAdj = Date.now() - t;
    const longTasks = await p.evaluate(() => new Promise(res => { const L = []; const o = new PerformanceObserver(l => l.getEntries().forEach(e => L.push(Math.round(e.duration)))); o.observe({ type: 'longtask', buffered: true }); setTimeout(() => res(L), 200); }));
    await ctx.close(); return { lines: 3000, listItemsRenderedInDOM: items, importMs: tImport, storageChars: ls, toCountTabMs: tList, filterClickRenderMs: Math.round(rend), openDetailMs: tOpen, type4charsSearchMs: tSearch, toAdjustmentsWith300DiffsMs: tAdj, longTasksMs: longTasks.slice(-10) };
  });

  await scenario('K_units_excel', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, D + 'MB52_test.xlsx');
    const rows = [['Material', 'Descrição', 'UMB', 'Unidade de contagem', 'Quantidade', 'Depósitos', 'Notas'], ['2059816', 'Fita', 'UN', 'CAIXA', 12, '', ''], ['2059816', 'Fita', 'UN', 'UNIDADE', 2, '', ''], ['205981', 'x', 'UN', 'CAIXA', 3, '', ''], ['2059819', 'P', 'XX', 'CAIXA', 3, '', '']];
    const f = await mk(p, rows, 'un.xlsx');
    await p.setInputFiles('#fUn', f); await W(p, 1200);
    const r = await p.evaluate(() => window.__S.unSinc);
    await ctx.close(); return r;
  });

  await scenario('L_reflow_320_and_zoom', async () => {
    const { ctx, page: p } = await fresh({ width: 320, height: 640 });
    await setName(p); await imp(p, D + 'MB52_test.xlsx'); await goto(p, 'contar');
    const o1 = await p.evaluate(() => ({ docW: document.documentElement.scrollWidth, vw: innerWidth }));
    await p.screenshot({ path: D + 'shots/reflow-320-count.png' });
    await vis(p, '[data-a=abrir]').click(); await W(p);
    const o2 = await p.evaluate(() => ({ docW: document.documentElement.scrollWidth, vw: innerWidth }));
    await p.screenshot({ path: D + 'shots/reflow-320-detail.png' });
    await goto(p, 'acertos').catch(() => {});
    await ctx.close(); return { list: o1, detail: o2 };
  });

  await scenario('M_text_spacing_200pct', async () => {
    const { ctx, page: p } = await fresh({ width: 640, height: 800 });
    await setName(p); await imp(p, D + 'MB52_test.xlsx'); await goto(p, 'contar');
    await p.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important} p{margin-bottom:2em!important}' });
    await vis(p, '[data-a=abrir]').click(); await W(p);
    const clipped = await p.evaluate(() => [...document.querySelectorAll('.l1,.forte,h1,h2,.rot,.leg')].filter(e => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible').length);
    await p.screenshot({ path: D + 'shots/text-spacing-detail.png' });
    await ctx.close(); return { clippedTextElements: clipped };
  });

  await browser.close();
  fs.writeFileSync(D + 'scen.json', JSON.stringify(R, null, 1));
})();
