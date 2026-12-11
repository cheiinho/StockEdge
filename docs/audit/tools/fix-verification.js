// Verification of the fixes for the audit findings (docs/audit/AUDIT.md §9).
// Run from a folder holding MB52_synthetic_test.xlsx, with the app served at URL:
//   python3 -m http.server 8765 &   (repo root)
//   cd docs/audit/tools && node fix-verification.js
// Every check prints PASS/FAIL; the results are written to fix-verification-results.json.
const { chromium } = require('playwright');
const fs = require('fs');
const D = process.env.D || './';
const URL = process.env.URL || 'http://localhost:8765/index.html';
const MB = D + 'MB52_synthetic_test.xlsx';
const R = {}; let browser, fails = 0;

async function fresh(vp = { width: 1280, height: 800 }, ctxIn) {
  const ctx = ctxIn || await browser.newContext({ viewport: vp, serviceWorkers: 'block', acceptDownloads: true });
  const page = await ctx.newPage(); page._errs = [];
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
async function count(p, v = '1') { await typeIn(p, '#un0', v); await vis(p, '[data-a=guardar]').click(); await W(p, 500); }
const counted = p => p.evaluate(() => window.__S.L.filter(l => l.final != null).length);

function check(id, ok, detail) { R[id] = { result: ok ? 'PASS' : 'FAIL', detail }; if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + id, JSON.stringify(detail).slice(0, 300)); }
async function scenario(name, fn) { try { await fn(); } catch (e) { check(name, false, { error: String(e.message).split('\n')[0] }); } }

(async () => {
  browser = await chromium.launch();

  await scenario('SE-17_SE-24_libs_and_css', async () => {
    const { ctx, page: p } = await fresh();
    const r = await p.evaluate(() => ({
      sheetjs: XLSX.version,
      marcaTx2: getComputedStyle(document.documentElement).getPropertyValue('--MarcaTx2').trim(),
      fluent2Blocks: document.querySelectorAll('style#fluent2').length,
      tokens: !!document.getElementById('fluent2-tokens'),
    }));
    check('SE-17 SheetJS 0.20.3', r.sheetjs === '0.20.3', r);
    check('SE-24 base :root rule applies, one #fluent2', r.marcaTx2 !== '' && r.fluent2Blocks === 1 && r.tokens, r);
    await ctx.close();
  });

  await scenario('SE-01_new_month', async () => {
    for (const choice of ['novo', 'manter', 'cancelar']) {
      const { ctx, page: p } = await fresh();
      await setName(p); await imp(p, MB); await goto(p, 'contar');
      await vis(p, '[data-a=abrir]').click(); await W(p); await count(p, '1');
      await p.evaluate(() => { window.__S.mes = '2026-11'; });
      await goto(p, 'importar'); await imp(p, MB);
      const dlg = await p.evaluate(() => window.__S.dlg);
      if (choice === 'novo') await vis(p, '[data-a=dlgSim]').click();
      if (choice === 'manter') await vis(p, '[data-a=mesManter]').click();
      if (choice === 'cancelar') await p.keyboard.press('Escape');
      await W(p, 900);
      const r = await p.evaluate(() => ({ mes: window.__S.mes, counted: window.__S.L.filter(l => l.final != null).length, dlg: window.__S.dlg }));
      const cur = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); });
      const exp = choice === 'novo' ? { mes: cur, counted: 0 } : { mes: '2026-11', counted: 1 };
      check('SE-01 reimport in a new month: ' + choice, dlg === 'mes' && r.mes === exp.mes && r.counted === exp.counted && !r.dlg && p._errs.length === 0, { dlg, ...r, errs: p._errs });
      await ctx.close();
    }
  });

  await scenario('SE-02_storage_failure', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, MB); await goto(p, 'contar');
    await p.evaluate(() => { window.__orig = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('QuotaExceededError', 'QuotaExceededError'); }; });
    await vis(p, '[data-a=abrir]').click(); await W(p); await count(p, '5');
    const r = await p.evaluate(() => ({ toast: (document.querySelector('[data-toast]') || {}).innerText || '', banner: !!document.querySelector('.semEsp [role=alert],.semEsp[role=alert]'), bannerText: (document.querySelector('.semEsp') || {}).innerText || '' }));
    check('SE-02 failed save is not reported as saved; alert shown', !/guardado/.test(r.toast) && r.banner, r);
    await p.evaluate(() => { Storage.prototype.setItem = window.__orig; });
    await vis(p, '[data-a=tentarGravar]').click(); await W(p, 400);
    const r2 = await p.evaluate(() => ({ banner: !!document.querySelector('.semEsp'), stored: JSON.parse(localStorage.getItem('se-v3-proto')).L.filter(l => l.final != null).length }));
    check('SE-02 retry saves and clears the alert', !r2.banner && r2.stored === 1, r2);
    await ctx.close();
  });

  await scenario('SE-03_two_tabs', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, MB);
    const { page: p2 } = await fresh(undefined, ctx); await W(p2, 400);
    const blocked = await p2.evaluate(() => ({ bloq: !!window.__S.bloqueada, h1: (document.querySelector('#bloqT') || {}).innerText }));
    await goto(p, 'contar'); await vis(p, '[data-a=abrir]').click(); await W(p); await count(p, '5');
    await p.close(); await W(p2, 300);
    await vis(p2, '[data-a=bloqDeNovo]').click(); await W(p2, 600);
    const after = await p2.evaluate(() => ({ bloq: !!window.__S.bloqueada, counted: window.__S.L.filter(l => l.final != null).length }));
    check('SE-03 second tab is blocked, then takes over with the saved data', blocked.bloq && !after.bloq && after.counted === 1, { blocked, after });
    await ctx.close();
  });

  await scenario('SE-05_number_formats', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p);
    const cases = [
      { rows: [['1', '0.250'], ['2', '1,234.567'], ['3', '12,345,678.9']], exp: [0.25, 1234.567, 12345678.9] },
      { rows: [['1', '1.234,5'], ['2', '0,250'], ['3', '1.250']], exp: [1234.5, 0.25, 1250] },
    ];
    const got = [];
    for (const [k, c] of cases.entries()) {
      const rows = [HDR, ...c.rows.map(([m, q]) => ['205981' + m, 'x', 'PT10', 'A01C', '', 'KG', q])];
      if (k) { await p.evaluate(() => { window.__S.mes = 'x'; }); }
      await imp(p, await mk(p, rows, 'num' + k + '.xlsx'));
      if (await p.evaluate(() => window.__S.dlg === 'mes')) { await vis(p, '[data-a=dlgSim]').click(); await W(p, 900); }
      got.push(await p.evaluate(() => window.__S.L.map(l => l.sap)));
    }
    check('SE-05 SAP quantities read per file format', JSON.stringify(got) === JSON.stringify(cases.map(c => c.exp)), { got });
    await ctx.close();
  });

  await scenario('SE-09_quantity_validation', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, MB); await goto(p, 'contar'); await vis(p, '[data-a=abrir]').click(); await W(p);
    const umb = await p.evaluate(() => window.__S.sel.umb);
    const out = {};
    for (const t of ['abc', '1,5', '-3', '1e3', '12']) {
      await typeIn(p, '#un0', t); // no blur: the message must appear while typing
      out[t] = await p.evaluate(() => ({ err: !!document.getElementById('e0'), nan: /NaN/.test(document.body.innerText) }));
    }
    const ok = umb !== 'UN' || (out.abc.err && out['1,5'].err && out['-3'].err && out['1e3'].err && !out['12'].err && !Object.values(out).some(x => x.nan));
    check('SE-09 invalid quantities flagged live, no NaN, UN has no decimals', ok, { umb, out });
    await ctx.close();
  });

  await scenario('SE-04_counter_cannot_approve', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p, 'Ana');
    const rows = [HDR, ['2059816', 'Fita', 'PT10', 'A01C', '', 'UN', 100]];
    await imp(p, await mk(p, rows, 'g4.xlsx'));
    await typeIn(p, '#cc_A01C', '0410100'); await p.keyboard.press('Tab'); await W(p);
    await goto(p, 'contar'); await vis(p, '[data-a=abrir]').click(); await W(p); await count(p, '97');
    await goto(p, 'acertos');
    const own = await p.evaluate(() => { const c = document.querySelector('[data-a=selA]'); return { disabled: c ? c.hasAttribute('disabled') : null, text: /contada por si/.test(document.body.innerText) }; });
    // another person approves on the same device
    await p.evaluate(() => localStorage.setItem('se-nome', 'Bruno')); await p.reload(); await W(p, 600); await goto(p, 'acertos');
    await vis(p, 'fluent-checkbox[data-a=selTodas]').click(); await W(p); await vis(p, '#btnAprovar').click(); await W(p); await vis(p, '[data-a=dlgSim]').click(); await W(p, 900);
    const ap = await p.evaluate(() => window.__S.L.map(l => ({ por: l.por, aprov: l.aprov, aprovPor: l.aprovPor })));
    check('SE-04 own count cannot be approved; another person can', own.disabled === true && own.text && ap[0].aprov && ap[0].aprovPor === 'Bruno', { own, ap });
    await ctx.close();
  });

  await scenario('SE-08_SE-14_focus_and_locations', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, MB); await goto(p, 'contar');
    await vis(p, '[data-a=abrir]').click(); await W(p, 400);
    const f = await p.evaluate(() => document.activeElement && document.activeElement.id);
    check('SE-08 focus moves to the detail heading', f === 'detT', { focus: f });
    const hasLocal = await p.locator('[data-a=local] >> visible=true').count();
    if (!hasLocal) { const m = p.locator('[data-a=maisOp] >> visible=true'); if (await m.count()) { await m.first().click(); await W(p); } }
    await vis(p, '[data-a=local]').click(); await W(p);
    await p.locator('[data-a=abrir] >> visible=true').nth(1).click(); await W(p, 400);
    const dlg = await p.evaluate(() => window.__S.dlg);
    check('SE-14 an empty extra location does not ask to discard', !dlg, { dlg });
    await ctx.close();
  });

  await scenario('SE-10_SE-30_cost_centre', async () => {
    const { ctx, page: p } = await fresh();
    await setName(p); await imp(p, MB); await goto(p, 'contar');
    await vis(p, '#btnAvisos').click(); await W(p, 300); await vis(p, '.avisosC [data-a=ccIr]').click(); await W(p, 400);
    const f = await p.evaluate(() => document.activeElement && document.activeElement.id);
    check('SE-30 Preencher (inbox) focuses the depot cost-centre field', /^cc_/.test(f || ''), { focus: f });
    await typeIn(p, '#cc_A01C', 'abc!!'); await p.keyboard.press('Tab'); await W(p);
    const bad = await p.evaluate(() => ({ stored: JSON.parse(localStorage.getItem('se-cc') || '{}').A01C, err: !!document.getElementById('ccE_A01C') }));
    await typeIn(p, '#cc_A01C', '0410100'); await p.keyboard.press('Tab'); await W(p);
    const good = await p.evaluate(() => ({ stored: JSON.parse(localStorage.getItem('se-cc') || '{}').A01C, err: !!document.getElementById('ccE_A01C') }));
    check('SE-10 invalid cost centre rejected with a message; valid one kept with leading zero', bad.err && (!bad.stored || bad.stored.cc === '') && !good.err && good.stored.cc === '0410100', { bad, good });
    await ctx.close();
  });

  await scenario('SE-12_SE-13_SE-07', async () => {
    const { ctx, page: p } = await fresh();
    const tabs = await p.evaluate(() => [...document.querySelectorAll('fluent-tab')].map(t => ({ id: t.id, disabled: t.hasAttribute('disabled'), ariaDis: t.getAttribute('aria-disabled') })));
    check('SE-12 locked tabs are not disabled (they explain why)', tabs.length && tabs.every(t => !t.disabled), tabs);
    await setName(p); await imp(p, MB);
    const nat = await p.evaluate(() => ({ def: document.getElementById('btnDef').tagName, fluentWithExpanded: [...document.querySelectorAll('fluent-button[aria-expanded],fluent-button[aria-haspopup]')].length }));
    check('SE-13 disclosure buttons are native', nat.def === 'BUTTON' && nat.fluentWithExpanded === 0, nat);
    // one counted line with a difference (seeded), then open it from Acertos and go back
    await p.evaluate(() => { const l = window.__S.L[0]; Object.assign(l, { final: l.sap - 1, qtd1: l.sap - 1, det1: 'UNIDADE:' + (l.sap - 1), dif: -1, estado: 'Contado', por: 'Outra' }); });
    await goto(p, 'acertos'); await W(p, 300);
    const rows = p.locator('[data-a=detA] >> visible=true'); const n = await rows.count();
    if (n) { await rows.first().click(); await W(p, 400); await vis(p, '[data-a=voltarSec]').click(); await W(p, 600); }
    const f = await p.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName));
    check('SE-07 no uncaught errors going back from an adjustment', n > 0 && p._errs.length === 0, { opened: n, focusAfterBack: f, errs: p._errs });
    await ctx.close();
  });

  await scenario('SE-15_english', async () => {
    const { ctx, page: p } = await fresh();
    const r = await p.evaluate(() => { window.__S.idioma = 'en'; const L = ['Descarregar de novo', 'Ver linhas', 'Descarregar contagens (.xlsx)', 'Começar um mês novo?', 'Contagens neste aparelho:', 'Mês atual:', 'Novembro de 2026', 'Continuar o mês anterior', 'Começar o mês novo', 'Começar o mês novo apaga 3 linhas contadas e os acertos do mês anterior. Descarregue antes o ficheiro de contagens se precisar dele.', 'Os dados não ficaram guardados neste aparelho.', 'Tentar guardar de novo', 'A app está aberta noutro separador', 'Escreva um número inteiro. Ex.: 12.', 'Só letras e algarismos, até 10. Ex.: 0410100.', 'Este navegador pode apagar os dados da app se faltar espaço no aparelho.']; const o = {}; for (const s of L) o[s] = window.__tr(s); window.__S.idioma = 'pt'; return o; });
    const miss = Object.entries(r).filter(([k, v]) => k === v).map(([k]) => k);
    check('SE-15 new and previously missing strings have English', miss.length === 0, { miss });
    await ctx.close();
  });

  await browser.close();
  fs.writeFileSync(D + 'fix-verification-results.json', JSON.stringify(R, null, 1));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
