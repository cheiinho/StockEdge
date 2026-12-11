// Captures the current StockEdge app in its real states. Synthetic MB52 built from the materials embedded in index.html.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const URL = 'http://localhost:8765/index.html';
fs.mkdirSync(OUT, { recursive: true });
const log = [];

async function mkMB52(page, opts = {}) {
  return page.evaluate((o) => {
    const S = window.__S; // not used, keep page context
    const rows = [['Material', 'Texto breve de material', 'Centro', 'Depósito', 'Lote', 'UMB', 'Utilização livre']];
    const deps = { A01C: ['2059817', '2059819', '2091033', '2091034', '2091499', '2092010'], A03C: ['2059816', '2060029', '2088405', '2088406', '2108249'], A04C: ['2078396', '2086923', '2088507'], A07C: ['2093557', '2094585'] };
    let i = 0;
    for (const [d, ms] of Object.entries(deps)) for (const m of ms) { i++; rows.push([m, 'Material ' + m, 'PT10', d, i % 4 === 0 ? 'L2611-' + i : '', i % 5 === 0 ? 'KG' : 'UN', i % 3 === 0 ? '1.234,5' : 40 + i * 7]); }
    if (o.bad) rows.forEach(r => r.splice(6, 1));
    const ws = XLSX.utils.aoa_to_sheet(rows); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'MB52');
    const b = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }); return b;
  }, opts);
}

async function run(vp, tag, scale) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: scale, locale: 'pt-PT', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  let cur='';page.on('pageerror', e => errs.push('pageerror after '+cur+': ' + e.message + ' @ ' + String(e.stack).split('\n').slice(1,3).join(' | ')));
  const W = (ms = 250) => page.waitForTimeout(ms);
  const shot = async (name, full = false) => { cur='shot '+name; await W(350); const f = `${tag}-${name}.png`; await page.screenshot({ path: OUT + '/' + f, fullPage: full }); log.push(f); };
  const click = async (sel, o={}) => { cur='click '+sel; try { await page.locator(sel+' >> visible=true').first().click({timeout:4000, ...o}); } catch(e0){ try { if (await page.locator('[data-a=estFechar] >> visible=true').count()) { await page.locator('[data-a=estFechar] >> visible=true').first().click({timeout:2000}); await W(200);} await page.locator(sel+' >> visible=true').first().click({timeout:3000, ...o}); log.push(tag+' note: toast had to be closed before clicking '+sel); } catch(e){ log.push(tag+' STEP FAILED click '+sel+': '+String(e.message).split('\n')[0]); } } await W(); };
  const type = async (sel, txt) => { try { await page.locator(sel+' >> visible=true').first().click({timeout:4000}); } catch(e){ log.push(tag+' STEP FAILED type '+sel); return; } await page.keyboard.press('Control+A'); await page.keyboard.type(txt); await W(150); };

  await page.goto(URL); await W(800);
  await shot('01-start-step1-name');
  await click('[data-a=nome1Ok]'); await shot('02-start-step1-name-error');
  // blocked tab
  await click(tag==='mobile'?'.navb [data-v=contar]':'#tab-contar', {force:true}); await shot('03-blocked-tab-toast');
  await type('#nome1', 'Ana'); await click('[data-a=nome1Ok]'); await shot('04-start-step2-import-empty');
  // wrong file type
  fs.writeFileSync('./wrong.csv', 'a,b');
  await page.setInputFiles('#fMB52', './wrong.csv'); await W(500); await shot('05-import-error-wrong-type');
  // missing column
  const bad = await mkMB52(page, { bad: true }); fs.writeFileSync('./bad.xlsx', Buffer.from(bad, 'base64'));
  await page.setInputFiles('#fMB52', './bad.xlsx'); await W(800); await shot('06-import-error-missing-column');
  const good = await mkMB52(page); fs.writeFileSync('./MB52_test.xlsx', Buffer.from(good, 'base64'));
  await page.setInputFiles('#fMB52', './MB52_test.xlsx'); await W(900); await shot('07-import-success-toast');
  await shot('08-import-screen-full', true);
  // count list
  await click('[data-a=ir][data-v=contar]'); await shot('09-count-list-no-cost-centre');
  // search no result
  await type('#q', 'zzz'); await W(500); await shot('10-count-search-no-results');
  await type('#q', '2088405'); await W(500); await shot('11-count-search-other-depot');
  await click('[data-a=outroDep]'); await W(400); await shot('12-count-other-depot-opened');
  if (tag==='mobile') await click('[data-a=voltar]'); await page.locator('#q >> visible=true').first().click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await W(500);
  // open first item
  await click('[data-a=abrir]'); await shot('13-count-detail-empty');
  await type('#un0', '1'); await W(300); await shot('14-count-detail-value-entered');
  // very high
  await page.evaluate(() => { const S = window.__S; });
  await type('#un0', '99999'); await W(300); await shot('15-count-detail-very-high-warning');
  // save zero
  await page.locator('#un0 >> visible=true').first().click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await W(300); await click('[data-a=guardar]'); await shot('16-dialog-save-zero');
  await click('#dlgCancelar');
  // dirty navigate
  await type('#un0', '5'); if (tag==='mobile') await click('[data-a=voltar]'); else await page.locator('[data-a=abrir] >> visible=true').nth(1).click(); await W(); await shot('17-dialog-discard-unsaved');
  await click('[data-a=dlgNao]');
  // save out of tolerance -> recount
  await click('[data-a=guardar]'); await W(400); await shot('18-saved-toast-undo-recount');
  // open recount item
  await click('[data-a=filtro][data-v=Recontar]'); await W(300); await shot('19-count-filter-recount');
  await click('[data-a=abrir]'); await shot('20-count-detail-recount-requested');
  await click('[data-a=voltar]'); await click('[data-a=filtro][data-v=Todos]'); await W();
  // count several items exactly matching SAP so they become Contado with zero diff, and a few with diffs
  await page.evaluate(() => { /* use real UI for remaining via app handlers is slow; nothing here */ });
  const n = await page.locator('[data-a=abrir] >> visible=true').count();
  for (let k = 0; k < Math.min(n, 4); k++) { if (tag==='mobile' && k>0) await click('[data-a=voltar]');
    await page.locator('[data-a=abrir] >> visible=true').nth(k).click(); await W(300);
    const sap = await page.evaluate(() => window.__S.sel.sap);
    const st = await page.evaluate(() => window.__S.sel.estado);
    const f = await page.evaluate(() => window.__S.un.findIndex(u => u.f === 1));
    const v = Math.max(1, Math.round(sap * (k % 2 ? 0.98 : 1.03)));
    await type('#un' + f, String(v));
    await click('[data-a=guardar]'); await W(300);
  }
  await shot('21-count-list-progress');
  // multi-unit & extra local
  await click('[data-a=abrir]'); await click('[data-a=maisOp]'); await click('[data-a=local]'); await shot('22-count-detail-other-unit-location', true);
  await click(tag==='mobile'?'[data-a=voltar]':'#btnMudarDep'); if (await page.locator('[data-a=dlgSim]').count()) { await shot('22b-dialog-discard-after-empty-location'); await click('[data-a=dlgSim]'); }
  if (tag==='mobile') await click('#btnMudarDep');
  await shot('23-choose-depot');
  await click('[data-a=voltarSec]');
  // new material
  await click('#btnNovo'); await shot('24-new-material-empty');
  await type('#nm', '123'); await click('[data-a=acrescentar]'); await shot('25-new-material-error');
  await click('[data-a=voltarSec]');
  // adjustments without cost centre
  await click('[data-a=ir][data-v=acertos]'); await shot('26-adjustments-no-cost-centre', true);
  // fill cost centres
  await click('[data-a=ir][data-v=importar]');
  for (const d of ['A01C', 'A03C', 'A04C', 'A07C']) { if (await page.locator('#cc_' + d).count()) { await type('#cc_' + d, '0410100'); await page.keyboard.press('Tab'); await W(200); } }
  await shot('27-import-cost-centres-filled', true);
  await click('[data-a=ir][data-v=acertos]'); await shot('28-adjustments-to-approve', true);
  // SE-04: whoever counted cannot approve; a second person approves on the same device
  await page.evaluate(() => localStorage.setItem('se-nome', 'Bruno')); await page.reload(); await W(800); await click('[data-a=ir][data-v=acertos]');
  // select all & approve
  if (await page.locator('fluent-checkbox[data-a=selTodas]').count()) { await page.locator('fluent-checkbox[data-a=selTodas]').click(); await W(); }
  await shot('29-adjustments-selected');
  await click('#btnAprovar'); await shot('30-dialog-approve');
  await click('[data-a=dlgSim]'); await W(800); await shot('31-adjustments-approved-toast-undo');
  await click('[data-a=vista][data-v=Aprovadas]'); await shot('32-adjustments-approved-view');
  // adjustment detail
  await click('[data-a=detA]'); await shot('33-adjustment-detail', true);
  await click('[data-a=voltarSec]');
  await click('[data-a=vista][data-v="Por aprovar"]');
  if (await page.locator('[data-a=detA]').count()) { await click('[data-a=detA]'); await shot('34-adjustment-detail-before-approval', true); await click('[data-a=voltarSec]'); }
  await click('[data-a=vista][data-v=Aprovadas]');
  if (await page.locator('[data-a=exportar]').count()) { await click('[data-a=exportar]'); await shot('35-dialog-export'); await click('[data-a=dlgSim]'); await W(1200); await shot('36-adjustments-exported', true); }
  if (await page.locator('#btnVerFicheiro').count()) { await click('#btnVerFicheiro'); await shot('37-adjustments-file-view', true); await click('[data-a=voltarSec]'); }
  // States added by the audit fixes
  await click('[data-a=ir][data-v=contar]'); await click('[data-a=filtro][data-v="Por contar"]'); await click('[data-a=abrir]'); await type('#un0', 'abc'); await shot('44-count-detail-invalid-live');
  await type('#un0', ''); await page.keyboard.press('Backspace'); await W(); await click(tag==='mobile'?'[data-a=voltar]':'[data-a=ir][data-v=importar]');
  await click('[data-a=ir][data-v=importar]'); await type('#cc_A01C', 'abc!!'); await page.keyboard.press('Tab'); await W(); await shot('45-import-cost-centre-invalid');
  await type('#cc_A01C', '0410100'); await page.keyboard.press('Tab'); await W();
  await page.evaluate(() => { window.__S.mes = '2026-11'; }); await page.setInputFiles('#fMB52', './MB52_test.xlsx'); await W(900); await shot('46-dialog-new-month');
  await click('#dlgCancelar'); await page.evaluate(() => { const d = new Date(); window.__S.mes = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); });
  await page.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('QuotaExceededError', 'QuotaExceededError'); }; });
  await click('[data-a=ir][data-v=contar]'); await click('[data-a=filtro][data-v="Por contar"]'); await click('[data-a=abrir]'); await type('#un0', '5'); await click('[data-a=guardar]'); await W(600); await shot('47-save-failed-alert');
  await page.evaluate(() => { Storage.prototype.setItem = window.__set; }); await click('[data-a=tentarGravar]'); await W(400); await click('[data-a=filtro][data-v=Todos]');
  { const p2 = await ctx.newPage(); await p2.goto(URL); await p2.waitForTimeout(900); const f = `${tag}-48-second-tab-blocked.png`; await p2.screenshot({ path: OUT + '/' + f }); log.push(f); await p2.close(); }
  // settings
  await click('[data-a=menu]'); await shot('38-settings');
  await click('[data-a=apagarTudo]'); await shot('39-dialog-delete-data');
  await click('[data-a=dlgNao]');
  // dark + english
  await page.evaluate(() => { const S = window.__S; S.tema = 'escuro'; }); await click('[data-a=ir][data-v=contar]'); await shot('40-dark-count-list');
  await click('[data-a=abrir]'); await shot('41-dark-count-detail');
  await click('[data-a=voltar]');
  await click('[data-a=menu]'); await click('[data-a=idioma][data-v=en]'); await W(500); await page.keyboard.press('Escape'); await W();
  await click('[data-a=ir][data-v=acertos]'); await shot('42-dark-english-adjustments', true);
  // offline reload (service worker blocked here; checks persistence instead)
  await page.reload(); await W(800); await shot('43-after-reload-persistence');
  log.push(tag + ' console errors: ' + JSON.stringify(errs));
  await browser.close();
}

(async () => {
  await run({ width: 1280, height: 800 }, 'desktop', 1);
  await run({ width: 390, height: 844 }, 'mobile', 2);
  fs.writeFileSync(OUT + '/_log.txt', log.join('\n'));
  console.log(log.join('\n'));
})().catch(e => { console.error('FAILED', e); fs.writeFileSync(OUT + '/_log.txt', log.join('\n') + '\nFAILED ' + e); process.exit(1); });
