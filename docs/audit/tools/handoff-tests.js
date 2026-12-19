// Checks for the handover between devices (docs/handoff/ANALISE-PC-TELEMOVEL.md, phase 1).
// Each device is its own browser context, so each has its own localStorage, like two real devices.
// Run from this folder, with the app served at URL:
//   python3 -m http.server 8765 &   (repo root)
//   cd docs/audit/tools && node handoff-tests.js
// Every check prints PASS/FAIL; the results go to handoff-results.json and the screens to docs/handoff/screens/.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const D = process.env.D || './';
const URL = process.env.URL || 'http://localhost:8765/index.html';
const MB = D + 'MB52_synthetic_test.xlsx';
const OUT = path.join(D, 'handoff-tmp');
const SHOTS = path.join(__dirname, '..', '..', 'handoff', 'screens');
const R = {}; let browser, fails = 0;
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(SHOTS, { recursive: true });

const PC = { viewport: { width: 1280, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
async function device(kind) {
  const ctx = await browser.newContext({ ...kind, serviceWorkers: 'block', acceptDownloads: true });
  const page = await ctx.newPage(); page._errs = [];
  page.on('pageerror', e => page._errs.push(e.message));
  await page.goto(URL); await page.waitForTimeout(500);
  return { ctx, page };
}
const W = (p, ms = 250) => p.waitForTimeout(ms);
const vis = (p, s) => p.locator(s + ' >> visible=true').first();
async function setName(p, n) { await vis(p, '#nome1').click(); await p.keyboard.type(n); await vis(p, '[data-a=nome1Ok]').click(); await W(p); }
async function imp(p, file) { await p.setInputFiles('#fMB52', file); await W(p, 900); }
async function goto(p, v) { await vis(p, `[data-a=ir][data-v=${v}]`).click(); await W(p); }
async function typeIn(p, sel, t) { await vis(p, sel).click(); await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace'); if (t) await p.keyboard.type(t); await W(p, 200); }
async function countNth(p, n, v = '3') { await goto(p, 'contar'); await p.locator('[data-a=abrir] >> visible=true').nth(n).click(); await W(p); await typeIn(p, '#un0', v); await vis(p, '[data-a=guardar]').click(); await W(p, 500); }
const st = p => p.evaluate(() => { const S = window.__S; let P = null; try { P = JSON.parse(localStorage.getItem('se-passagem') || 'null'); } catch (e) {}
  return { counted: S.L.filter(l => l.final != null).length, lines: S.L.length, entregue: !!S.entregue, dlg: S.dlg, ecra: S.ecra, erro: S.passErro || null, P,
    saved: (() => { try { return JSON.parse(localStorage.getItem('se-v3-proto')).L.filter(l => l.final != null).length; } catch (e) { return -1; } })() }; });
// Hand over from the Importar screen (or the Ficheiros card) and keep the downloaded file.
async function handOver(p, name) {
  await goto(p, 'importar');
  await vis(p, '[data-a=passar]').click(); await W(p, 400);
  const ready = await p.evaluate(() => !!window.__S.passPronto);
  const [dl] = await Promise.all([p.waitForEvent('download'), vis(p, '[data-a=dlgSim]').click()]);
  const f = path.join(OUT, name); await dl.saveAs(f); await W(p, 400);
  return { file: f, suggested: dl.suggestedFilename(), ready };
}
async function load(p, file) { await p.setInputFiles('#fPass', file); await W(p, 700); }
async function accept(p) { await vis(p, '[data-a=dlgSim]').click(); await W(p, 500); }

function check(id, ok, detail) { R[id] = { result: ok ? 'PASS' : 'FAIL', detail }; if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + id, JSON.stringify(detail).slice(0, 300)); }
async function scenario(name, fn) { try { await fn(); } catch (e) { check(name, false, { error: String(e.message).split('\n')[0] }); } }

(async () => {
  browser = await chromium.launch();
  let f1, f2;

  await scenario('round_trip', async () => {
    const pc = await device(PC), ph = await device(PHONE);
    // PC: name, MB52, one count, hand over.
    await setName(pc.page, 'Ana'); await imp(pc.page, MB); await countNth(pc.page, 0);
    await goto(pc.page, 'importar'); await pc.page.screenshot({ path: path.join(SHOTS, 'desktop-01-import-handover-card.png'), fullPage: true });
    await vis(pc.page, '[data-a=passar]').click(); await W(pc.page, 400);
    await pc.page.screenshot({ path: path.join(SHOTS, 'desktop-02-dialog-handover.png') });
    await pc.page.keyboard.press('Escape'); await W(pc.page);
    const h1 = await handOver(pc.page, 'v1.json'); f1 = h1.file;
    const a = await st(pc.page);
    const onHold = await pc.page.locator('#entT >> visible=true').count();
    const env = JSON.parse(fs.readFileSync(f1, 'utf8'));
    check('PC: hand over creates the file and puts the PC on hold',
      h1.ready && /^StockEdge_passagem_\d{4}-\d{2}_\d{4}-\d{2}-\d{2}_\d{4}\.json$/.test(h1.suggested) && a.entregue && onHold === 1 && a.P && a.P.entregue && a.P.versao === 1 &&
      env.app === 'StockEdge' && env.formato === 1 && env.versao === 1 && env.resumo.contadas === 1 && (env.gz || env.d),
      { h1, a: { ...a, P: a.P }, onHold, env: { versao: env.versao, resumo: env.resumo, gz: !!env.gz, bytes: fs.statSync(f1).size } });
    await pc.page.screenshot({ path: path.join(SHOTS, 'desktop-03-on-hold.png'), fullPage: true });
    await pc.page.reload(); await W(pc.page, 700);
    const aR = await st(pc.page);
    const resend = await pc.page.evaluate(() => !!window.__S.passPronto);
    check('PC: on hold survives a reload and can send the file again', aR.entregue && aR.counted === 1 && resend && (await pc.page.locator('#entT >> visible=true').count()) === 1, { aR, resend });

    // Phone: name, then continue from another device on step 2.
    await setName(ph.page, 'Rui');
    await ph.page.screenshot({ path: path.join(SHOTS, 'mobile-01-step2-continue.png'), fullPage: true });
    await load(ph.page, f1);
    const d = await st(ph.page);
    await ph.page.screenshot({ path: path.join(SHOTS, 'mobile-02-dialog-continue.png') });
    await accept(ph.page);
    const b = await st(ph.page);
    check('Phone: loads the file after a summary and becomes the owner', d.dlg === 'receber' && !b.dlg && b.lines === a.lines && b.counted === 1 && b.saved === 1 && b.ecra === 'contar' && b.P.versao === 1 && !b.P.entregue,
      { d: d.dlg, b });
    const cc = await ph.page.evaluate(() => ({ cc: localStorage.getItem('se-cc'), un: !!localStorage.getItem('se-v3-un'), nome: localStorage.getItem('se-nome') }));
    check('Phone: cost centres and units came with the file; the name stays the phone\'s', !!cc.cc && cc.un && cc.nome === 'Rui', cc);
    // Phone counts one more line and hands back.
    await countNth(ph.page, 1);
    const b2 = await st(ph.page);
    const h2 = await handOver(ph.page, 'v2.json'); f2 = h2.file;
    const b3 = await st(ph.page);
    check('Phone: counts and hands back (version 2)', b2.counted === 2 && b3.entregue && b3.P.versao === 2 && JSON.parse(fs.readFileSync(f2, 'utf8')).versao === 2, { b2: b2.counted, b3 });
    await ph.page.screenshot({ path: path.join(SHOTS, 'mobile-03-on-hold.png'), fullPage: true });

    // PC: load the file back from the on-hold screen.
    await load(pc.page, f2);
    const c0 = await st(pc.page);
    await accept(pc.page);
    const c = await st(pc.page);
    const who = await pc.page.evaluate(() => window.__S.L.filter(l => l.final != null).map(l => l.por).sort());
    check('PC: loads the file back, leaves hold and has both counts', c0.dlg === 'receber' && !c.entregue && c.counted === 2 && c.saved === 2 && c.P.versao === 2 && who.join() === 'Ana,Rui', { c0: c0.dlg, c, who });

    // Same file again, and the older file.
    await goto(pc.page, 'importar');
    await load(pc.page, f2); const e1 = await st(pc.page);
    await load(pc.page, f1); const e2 = await st(pc.page);
    check('PC: the same file twice is refused', !e1.dlg && /já foi carregado/.test(e1.erro || ''), e1);
    check('PC: an older file is refused', !e2.dlg && /anterior/.test(e2.erro || '') && e2.counted === 2, e2);
    await pc.page.screenshot({ path: path.join(SHOTS, 'desktop-04-older-file-refused.png'), fullPage: true });

    // The phone, on hold, loading its own file.
    await load(ph.page, f2); const e3 = await st(ph.page);
    check('Phone on hold: its own file is refused', !e3.dlg && /criou/.test(e3.erro || '') && e3.entregue, e3);

    check('No page errors (round trip)', pc.page._errs.length === 0 && ph.page._errs.length === 0, { pc: pc.page._errs, ph: ph.page._errs });
    await pc.ctx.close(); await ph.ctx.close();
  });

  await scenario('bad_files', async () => {
    const x = await device(PHONE); await setName(x.page, 'Rui');
    const env = JSON.parse(fs.readFileSync(f1, 'utf8'));
    const t1 = path.join(OUT, 'cut.json'); fs.writeFileSync(t1, fs.readFileSync(f1, 'utf8').slice(0, 2000));
    const t2 = path.join(OUT, 'changed.json'); const e2 = { ...env }; if (e2.gz) e2.gz = e2.gz.slice(0, -40) + 'A'.repeat(40); else e2.d = e2.d.replace('"final":3', '"final":4'); fs.writeFileSync(t2, JSON.stringify(e2));
    const t3 = path.join(OUT, 'newer.json'); fs.writeFileSync(t3, JSON.stringify({ ...env, formato: 2 }));
    const res = {};
    for (const [k, f] of [['cut', t1], ['changed', t2], ['newer', t3], ['xlsx', MB]]) { await load(x.page, f); res[k] = await st(x.page); }
    check('A cut file is refused', /incompleto/.test(res.cut.erro || '') && !res.cut.dlg && res.cut.lines === 0, res.cut);
    check('A changed file is refused', /incompleto ou foi alterado/.test(res.changed.erro || '') && !res.changed.dlg, res.changed);
    check('A file from a newer format is refused', /versão mais recente/.test(res.newer.erro || ''), res.newer);
    check('Another kind of file is refused', /não é um ficheiro de passagem/.test(res.xlsx.erro || ''), res.xlsx);
    await x.page.screenshot({ path: path.join(SHOTS, 'mobile-04-file-refused.png'), fullPage: true });
    check('No page errors (bad files)', x.page._errs.length === 0, x.page._errs);
    await x.ctx.close();
  });

  await scenario('replace_and_take_back', async () => {
    // A device with its own inventory gets a file from another inventory: the dialog warns and offers the counts file first.
    const o = await device(PC); await setName(o.page, 'Eva'); await imp(o.page, MB); await countNth(o.page, 0); await countNth(o.page, 1);
    await goto(o.page, 'importar'); await load(o.page, f1);
    const warn = await o.page.evaluate(() => ({ dlg: window.__S.dlg, baixar: !!document.querySelector('#dlgBaixar'), txt: (document.querySelector('#dX') || {}).innerText || '' }));
    await o.page.keyboard.press('Escape'); await W(o.page);
    const kept = await st(o.page);
    check('Another inventory: the dialog warns, offers the counts file, and Cancel keeps the data', warn.dlg === 'receber' && warn.baixar && /Substitui/.test(warn.txt) && kept.counted === 2 && !kept.dlg, { warn, kept: kept.counted });

    // Take back without the file: the inventory gets a new id, so the late file asks before replacing.
    const pc = await device(PC); await setName(pc.page, 'Ana'); await imp(pc.page, MB); await countNth(pc.page, 0);
    const h = await handOver(pc.page, 'tb1.json');
    const id1 = (await st(pc.page)).P.id;
    await vis(pc.page, '[data-a=retomar]').click(); await W(pc.page);
    await pc.page.screenshot({ path: path.join(SHOTS, 'desktop-05-dialog-take-back.png') });
    await accept(pc.page);
    const r = await st(pc.page);
    check('Take back: the PC works again with a new inventory id', !r.entregue && r.P.id !== id1 && r.P.versao === 0 && r.counted === 1, { r, id1 });
    await countNth(pc.page, 1);
    const ph = await device(PHONE); await setName(ph.page, 'Rui'); await load(ph.page, h.file); await accept(ph.page); await countNth(ph.page, 2);
    const h2 = await handOver(ph.page, 'tb2.json');
    await goto(pc.page, 'importar'); await load(pc.page, h2.file);
    const late = await pc.page.evaluate(() => ({ dlg: window.__S.dlg, baixar: !!document.querySelector('#dlgBaixar') }));
    check('Take back: the late file from the other device asks before replacing', late.dlg === 'receber' && late.baixar, late);
    check('No page errors (replace / take back)', o.page._errs.length === 0 && pc.page._errs.length === 0 && ph.page._errs.length === 0, { o: o.page._errs, pc: pc.page._errs, ph: ph.page._errs });
    await o.ctx.close(); await pc.ctx.close(); await ph.ctx.close();
  });

  await scenario('qr_open_on_phone', async () => {
    const pc = await device(PC), ph = await device(PHONE);
    for (const d of [pc, ph]) { await setName(d.page, 'Ana'); await imp(d.page, MB); await goto(d.page, 'importar'); }
    const onPhone = await ph.page.locator('[data-a=qrAbrir] >> visible=true').count();
    await vis(pc.page, '[data-a=qrAbrir]').click(); await W(pc.page, 400);
    const r = await pc.page.evaluate(() => ({ dlg: window.__S.dlg, svg: !!document.querySelector('.qrW svg path'), url: (document.querySelector('#qrU') || {}).textContent,
      want: location.origin + location.pathname.replace(/index\.html$/, ''), warn: /só funciona neste computador/.test((document.querySelector('#dX') || {}).innerText || '') }));
    await pc.page.screenshot({ path: path.join(SHOTS, 'desktop-07-dialog-qr.png') });
    await pc.page.keyboard.press('Escape'); await W(pc.page);
    const closed = await pc.page.evaluate(() => window.__S.dlg);
    check('QR: on the PC it shows the app address (with the local-address warning on localhost); not offered on the phone',
      onPhone === 0 && r.dlg === 'qr' && r.svg && r.url === r.want && r.warn && !closed && pc.page._errs.length === 0, { onPhone, r, closed, errs: pc.page._errs });
    await pc.ctx.close(); await ph.ctx.close();
  });

  await scenario('english', async () => {
    const pc = await device(PC); await setName(pc.page, 'Ana'); await imp(pc.page, MB);
    await pc.page.evaluate(() => { window.__S.idioma = 'en'; }); await goto(pc.page, 'importar');
    const card = await pc.page.evaluate(() => (document.querySelector('#passT') || {}).textContent);
    await handOver(pc.page, 'en.json');
    const hold = await pc.page.evaluate(() => (document.querySelector('#entT') || {}).textContent);
    await pc.page.screenshot({ path: path.join(SHOTS, 'desktop-06-on-hold-en.png'), fullPage: true });
    check('English: card and on-hold screen are translated', card === 'Continue on another device' && hold === 'This inventory was handed over to another device', { card, hold });
    await pc.ctx.close();
  });

  await browser.close();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.writeFileSync(path.join(D, 'handoff-results.json'), JSON.stringify(R, null, 1));
  console.log(fails ? fails + ' FAIL' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
