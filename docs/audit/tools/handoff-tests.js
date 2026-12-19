// Checks for moving work between devices (docs/handoff/ANALISE-PC-TELEMOVEL.md):
//   1. counts: phones count and send them, the PC merges them (Enviar contagens / Receber contagens);
//   2. whole inventory: hand over to another device, on hold until the file comes back (Definições);
//   3. QR to open the app on the phone.
// Each device is its own browser context, so each has its own localStorage, like real devices.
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
const shot = (p, name, full) => p.screenshot({ path: path.join(SHOTS, name), fullPage: !!full });
async function setName(p, n) { await vis(p, '#nome1').click(); await p.keyboard.type(n); await vis(p, '[data-a=nome1Ok]').click(); await W(p); }
async function imp(p, file) { await p.setInputFiles('#fMB52', file); await W(p, 900); }
async function goto(p, v) { await vis(p, `[data-a=ir][data-v=${v}]`).click(); await W(p); }
async function typeIn(p, sel, t) { await vis(p, sel).click(); await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace'); if (t) await p.keyboard.type(t); await W(p, 200); }
async function countNth(p, n, v = '3') { await goto(p, 'contar'); await p.locator('[data-a=abrir] >> visible=true').nth(n).click(); await W(p); await typeIn(p, '#un0', v); await vis(p, '[data-a=guardar]').click(); await W(p, 500); }
const openDef = async p => { if (!(await p.locator('.menuC >> visible=true').count())) { await vis(p, '#btnDef').click(); await W(p, 300); } };
const st = p => p.evaluate(() => { const S = window.__S; let P = null; try { P = JSON.parse(localStorage.getItem('se-passagem') || 'null'); } catch (e) {}
  return { counted: S.L.filter(l => l.final != null).length, lines: S.L.length, entregue: !!S.entregue, dlg: S.dlg, ecra: S.ecra, erro: S.passErro || S.contErro || null, P,
    saved: (() => { try { return JSON.parse(localStorage.getItem('se-v3-proto')).L.filter(l => l.final != null).length; } catch (e) { return -1; } })() }; });
const dlgTxt = p => p.evaluate(() => (document.querySelector('fluent-dialog') || document.querySelector('.dlg') || {}).innerText || '');

// ---- whole inventory (Definições) ----
async function handOver(p, name) {
  await openDef(p);
  await vis(p, '[data-a=passar]').click(); await W(p, 400);
  const ready = await p.evaluate(() => !!window.__S.passPronto);
  const [dl] = await Promise.all([p.waitForEvent('download'), vis(p, '[data-a=dlgSim]').click()]);
  const f = path.join(OUT, name); await dl.saveAs(f); await W(p, 400);
  return { file: f, suggested: dl.suggestedFilename(), ready };
}
async function load(p, file) {
  if (!(await p.evaluate(() => !!window.__S.entregue))) await openDef(p);
  await p.setInputFiles('#fPass', file); await W(p, 700);
}
async function accept(p) { await vis(p, '[data-a=dlgSim]').click(); await W(p, 500); }

// ---- counts ----
async function sendCounts(p, name, how) {
  if (how === 'card') { await goto(p, 'acertos'); await vis(p, '[data-a=enviar]').click(); } else { await goto(p, 'contar'); await vis(p, '#btnEnviar').click(); }
  await W(p, 500);
  const info = await p.evaluate(() => ({ dlg: window.__S.dlg, ready: !!window.__S.contPronto }));
  const [dl] = await Promise.all([p.waitForEvent('download'), vis(p, '[data-a=dlgSim]').click()]);
  const f = path.join(OUT, name); await dl.saveAs(f); await W(p, 400);
  return { file: f, suggested: dl.suggestedFilename(), ...info };
}
async function receiveCounts(p, file) { await goto(p, 'acertos'); await p.setInputFiles('#fCont', file); await W(p, 700); }
const plan = p => p.evaluate(() => { const x = window.__S.contPend; if (!x) return null; const P = x.plano; return { novas: P.novas.length, atual: P.atual.length, criar: P.criar.length, bloq: P.bloq.length, conf: P.conf.length, sem: P.sem, total: P.total }; });
const cardTxt = p => p.evaluate(() => (document.querySelector('#entreT') ? document.querySelector('#entreT').closest('section').innerText : ''));

function check(id, ok, detail) { R[id] = { result: ok ? 'PASS' : 'FAIL', detail }; if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + id, JSON.stringify(detail).slice(0, 300)); }
async function scenario(name, fn) { try { await fn(); } catch (e) {  check(name, false, { error: String(e.message).split('\n').slice(0,14).join(' | ') }); } }

(async () => {
  browser = await chromium.launch();
  let f1, f2;

  // ===================================================== counts: phones → PC, merged
  await scenario('merge_counts', async () => {
    const pc = await device(PC), a = await device(PHONE), b = await device(PHONE);
    await setName(pc.page, 'Ana'); await setName(a.page, 'Rui'); await setName(b.page, 'Eva');
    for (const d of [pc, a, b]) await imp(d.page, MB);

    // Rui counts two lines and adds an unplanned one; sends from the Contar header.
    await countNth(a.page, 0, '3'); await countNth(a.page, 1, '3');
    await a.page.evaluate(() => { const S = window.__S; S.L.push({ id: 9001, nl: 0, dep: S.dep, mat: '9999999', desc: 'Material novo', lote: 'Z1', umb: 'UN', sap: 0, estado: 'Contado', det1: 'UNIDADE:2', qtd1: 2, det2: '', qtd2: null, final: 2, dif: 2, obs: 'Não previsto na MB52', aprov: false, aprovPor: '', exp: false, dataExp: null, naoPrev: true, corrige: null, por: 'Rui', em: Date.now() }); });
    await goto(a.page, 'contar'); await shot(a.page, 'mobile-05-contar-send-button.png');
    const s1 = await sendCounts(a.page, 'c1.json', 'header');
    await shot(a.page, 'mobile-06-dialog-send-counts.png').catch(() => {});
    const env1 = JSON.parse(fs.readFileSync(s1.file, 'utf8'));
    const aS = await a.page.evaluate(() => ({ entregue: !!window.__S.entregue, env: JSON.parse(localStorage.getItem('se-envio') || 'null') }));
    check('Send counts: phone creates the file and keeps working (no hold)',
      s1.dlg === 'enviar' && s1.ready && /^StockEdge_contagens_\d{4}-\d{2}_\d{4}-\d{2}-\d{2}_\d{4}_Rui\.json$/.test(s1.suggested) && env1.tipo === 'contagens' && env1.resumo.linhas === 3 && !aS.entregue && aS.env && aS.env.n === 3,
      { s1: { ...s1, file: undefined }, tipo: env1.tipo, linhas: env1.resumo.linhas, aS });
    await goto(a.page, 'acertos'); const c0 = await cardTxt(a.page); await shot(a.page, 'mobile-07-acertos-card.png', true);
    await countNth(a.page, 0, '9'); await goto(a.page, 'acertos'); const c1 = await cardTxt(a.page);
    check('Send counts: the card says what is still to send', /Todas as contagens/.test(c0) && /1 contagem por enviar/.test(c1), { c0: c0.slice(0, 200), c1: c1.slice(0, 200) });

    // Eva counts a line Rui also counted (later, different value) and one more; sends from the Acertos card.
    await countNth(b.page, 2, '4'); await countNth(b.page, 1, '5');
    const s2 = await sendCounts(b.page, 'c2.json', 'card');

    // PC (Ana, who approves) receives Rui's file.
    await receiveCounts(pc.page, s1.file);
    const p1 = await plan(pc.page); const t1 = await dlgTxt(pc.page);
    await accept(pc.page);
    const r1 = await pc.page.evaluate(() => { const S = window.__S; return { lines: S.L.length, counted: S.L.filter(l => l.final != null).length, np: S.L.filter(l => l.naoPrev).map(l => [l.mat, l.por, l.final]), por: [...new Set(S.L.filter(l => l.final != null).map(l => l.por))], saved: JSON.parse(localStorage.getItem('se-v3-proto')).L.length }; });
    check('Receive counts: new lines and the unplanned one are merged and saved',
      p1 && p1.novas === 2 && p1.criar === 1 && p1.atual === 0 && p1.conf === 0 && /3 linhas contadas no ficheiro/.test(t1) && r1.lines === 17 && r1.counted === 3 && r1.por.join() === 'Rui' && r1.saved === 17 && JSON.stringify(r1.np) === JSON.stringify([['9999999', 'Rui', 2]]),
      { p1, r1 });

    // Eva's file: one new line, one newer count of a line Rui counted (a conflict).
    await receiveCounts(pc.page, s2.file);
    const p2 = await plan(pc.page); const t2 = await dlgTxt(pc.page);
    await shot(pc.page, 'desktop-09-dialog-merge.png');
    await vis(pc.page, '#dlgCancelar').click(); await W(pc.page, 400);
    await pc.page.evaluate(() => { window.__S.idioma = 'en'; aplicaIdioma(); });
    await receiveCounts(pc.page, s2.file); await W(pc.page, 400); await shot(pc.page, 'desktop-10-dialog-merge-en.png'); const t2en = await dlgTxt(pc.page);
    await accept(pc.page);
    await pc.page.evaluate(() => { window.__S.idioma = 'pt'; aplicaIdioma(); });
    const r2 = await pc.page.evaluate(() => { const S = window.__S; return { counted: S.L.filter(l => l.final != null).length, eva: S.L.filter(l => l.por === 'Eva').map(l => l.final).sort(), conf: S.contConf, bell: (document.querySelector('#btnAvisos') || {}).getAttribute('aria-label') }; });
    check('Receive counts: the newest count wins and the difference is flagged',
      p2 && p2.novas === 1 && p2.atual === 1 && p2.conf === 1 && /valores diferentes/.test(t2) && r2.counted === 4 && r2.eva.length === 2 && r2.eva.includes(5) && r2.conf && r2.conf.length === 1 && /(Avisos|Notifications): \d/.test(r2.bell) && /new/.test(t2en) && /updated/.test(t2en),
      { p2, r2, t2en: t2en.slice(0, 160) });
    await goto(pc.page, 'acertos'); await shot(pc.page, 'desktop-08-acertos-counts-card.png', true);

    // Same files again: nothing new, and the same difference is not flagged twice.
    await receiveCounts(pc.page, s1.file);
    const p3 = await plan(pc.page); const t3 = await dlgTxt(pc.page);
    await vis(pc.page, '#dlgCancelar').click(); await W(pc.page, 400);
    check('Receive counts: the same file again is idempotent and does not repeat the warning',
      p3 && p3.novas === 0 && p3.atual === 0 && p3.criar === 0 && p3.conf === 0 && /Não há nada de novo/.test(t3) && (await st(pc.page)).counted === 4, { p3 });

    // Approved lines are never changed by a file.
    await pc.page.evaluate(() => { const l = window.__S.L.find(x => x.por === 'Rui' && !x.naoPrev); window.__S.__ap = l.id; l.aprov = true; l.aprovPor = 'Ana'; });
    const s3 = await sendCounts(a.page, 'c3.json', 'header');
    await receiveCounts(pc.page, s3.file);
    const p4 = await plan(pc.page); await shot(pc.page, 'desktop-11-dialog-merge-approved.png'); await vis(pc.page, '#dlgCancelar').click(); await W(pc.page, 300);
    const l0 = await pc.page.evaluate(() => { const l = window.__S.L.find(x => x.id === window.__S.__ap); return { final: l.final, aprov: l.aprov }; });
    check('Receive counts: an approved line is not changed by a newer count', p4 && p4.bloq === 1 && l0.final === 3 && l0.aprov, { p4, l0 });
    await pc.page.evaluate(() => { const l = window.__S.L.find(x => x.id === window.__S.__ap); l.aprov = false; });

    // Refusals.
    const bad = {};
    await goto(pc.page, 'acertos');
    // other month
    await b.page.evaluate(() => { window.__S.mes = '2026-11'; });
    const s4 = await sendCounts(b.page, 'c4.json', 'card');
    await receiveCounts(pc.page, s4.file); bad.mes = await st(pc.page);
    // a different MB52: a counted line whose SAP stock differs
    await a.page.evaluate(() => { window.__S.L.find(l => l.final != null && !l.naoPrev).sap += 1; });
    const s5 = await sendCounts(a.page, 'c5.json', 'header');
    await receiveCounts(pc.page, s5.file); bad.mb = await st(pc.page);
    await shot(pc.page, 'desktop-12-counts-file-refused.png', true);
    // cut and changed files
    const cut = path.join(OUT, 'cut.json'); fs.writeFileSync(cut, (t => t.slice(0, Math.floor(t.length / 2)))(fs.readFileSync(s1.file, 'utf8')));
    await receiveCounts(pc.page, cut); bad.cut = await st(pc.page);
    const chg = path.join(OUT, 'chg.json'); const e = JSON.parse(fs.readFileSync(s1.file, 'utf8')); if (e.gz) e.gz = e.gz.slice(0, -40) + 'A'.repeat(40); else e.d = e.d.replace('"final":3', '"final":4'); fs.writeFileSync(chg, JSON.stringify(e));
    await receiveCounts(pc.page, chg); bad.chg = await st(pc.page);
    check('Receive counts: another month, another MB52, cut and changed files are refused',
      /outro mês/.test(bad.mes.erro || '') && !bad.mes.dlg && /não é a mesma/.test(bad.mb.erro || '') && /1 linha não coincide/.test(bad.mb.erro || '') && /incompleto/.test(bad.cut.erro || '') && /incompleto ou foi alterado/.test(bad.chg.erro || '') && bad.chg.counted === 4,
      { mes: bad.mes.erro, mb: bad.mb.erro, cut: bad.cut.erro, chg: bad.chg.erro });
    check('No page errors (merge)', pc.page._errs.length === 0 && a.page._errs.length === 0 && b.page._errs.length === 0, { pc: pc.page._errs, a: a.page._errs, b: b.page._errs });
    await pc.ctx.close(); await a.ctx.close(); await b.ctx.close();
  });

  // ===================================================== whole inventory: round trip
  await scenario('round_trip', async () => {
    const pc = await device(PC), ph = await device(PHONE);
    await setName(pc.page, 'Ana'); await imp(pc.page, MB); await countNth(pc.page, 0);
    await openDef(pc.page); await shot(pc.page, 'desktop-01-settings-switch-device.png');
    await vis(pc.page, '[data-a=passar]').click(); await W(pc.page, 400);
    await shot(pc.page, 'desktop-02-dialog-handover.png');
    await pc.page.keyboard.press('Escape'); await W(pc.page);
    const h1 = await handOver(pc.page, 'v1.json'); f1 = h1.file;
    const a = await st(pc.page);
    const onHold = await pc.page.locator('#entT >> visible=true').count();
    const env = JSON.parse(fs.readFileSync(f1, 'utf8'));
    check('PC: hand over creates the file and puts the PC on hold',
      h1.ready && /^StockEdge_passagem_\d{4}-\d{2}_\d{4}-\d{2}-\d{2}_\d{4}\.json$/.test(h1.suggested) && a.entregue && onHold === 1 && a.P && a.P.entregue && a.P.versao === 1 &&
      env.app === 'StockEdge' && env.formato === 1 && env.versao === 1 && !env.tipo && env.resumo.contadas === 1 && (env.gz || env.d),
      { h1, a: { ...a, P: a.P }, onHold, env: { versao: env.versao, resumo: env.resumo, gz: !!env.gz, bytes: fs.statSync(f1).size } });
    await shot(pc.page, 'desktop-03-on-hold.png', true);
    await pc.page.reload(); await W(pc.page, 700);
    const aR = await st(pc.page);
    const resend = await pc.page.evaluate(() => !!window.__S.passPronto);
    check('PC: on hold survives a reload and can send the file again', aR.entregue && aR.counted === 1 && resend && (await pc.page.locator('#entT >> visible=true').count()) === 1, { aR, resend });

    await setName(ph.page, 'Rui');
    await openDef(ph.page); await shot(ph.page, 'mobile-01-settings-continue.png'); await ph.page.keyboard.press('Escape'); await W(ph.page);
    await load(ph.page, f1);
    const d = await st(ph.page);
    await shot(ph.page, 'mobile-02-dialog-continue.png');
    await accept(ph.page);
    const b = await st(ph.page);
    check('Phone: loads the file after a summary and becomes the owner', d.dlg === 'receber' && !b.dlg && b.lines === a.lines && b.counted === 1 && b.saved === 1 && b.ecra === 'contar' && b.P.versao === 1 && !b.P.entregue,
      { d: d.dlg, b });
    const cc = await ph.page.evaluate(() => ({ cc: localStorage.getItem('se-cc'), un: !!localStorage.getItem('se-v3-un'), nome: localStorage.getItem('se-nome') }));
    check('Phone: cost centres and units came with the file; the name stays the phone\'s', !!cc.cc && cc.un && cc.nome === 'Rui', cc);
    await countNth(ph.page, 1);
    const b2 = await st(ph.page);
    const h2 = await handOver(ph.page, 'v2.json'); f2 = h2.file;
    const b3 = await st(ph.page);
    check('Phone: counts and hands back (version 2)', b2.counted === 2 && b3.entregue && b3.P.versao === 2 && JSON.parse(fs.readFileSync(f2, 'utf8')).versao === 2, { b2: b2.counted, b3 });
    await shot(ph.page, 'mobile-03-on-hold.png', true);

    await load(pc.page, f2);
    const c0 = await st(pc.page);
    await accept(pc.page);
    const c = await st(pc.page);
    const who = await pc.page.evaluate(() => window.__S.L.filter(l => l.final != null).map(l => l.por).sort());
    check('PC: loads the file back, leaves hold and has both counts', c0.dlg === 'receber' && !c.entregue && c.counted === 2 && c.saved === 2 && c.P.versao === 2 && who.join() === 'Ana,Rui', { c0: c0.dlg, c, who });

    await load(pc.page, f2); const e1 = await st(pc.page);
    await load(pc.page, f1); const e2 = await st(pc.page);
    check('PC: the same file twice is refused', !e1.dlg && /já foi carregado/.test(e1.erro || ''), e1);
    check('PC: an older file is refused', !e2.dlg && /anterior/.test(e2.erro || '') && e2.counted === 2, e2);
    await shot(pc.page, 'desktop-04-older-file-refused.png');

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
    const t4 = path.join(OUT, 'counts.json'); fs.writeFileSync(t4, fs.readFileSync(path.join(OUT, 'c1.json'), 'utf8'));
    const res = {};
    for (const [k, f] of [['cut', t1], ['changed', t2], ['newer', t3], ['xlsx', MB], ['counts', t4]]) { await load(x.page, f); res[k] = await st(x.page); }
    check('A cut file is refused', /incompleto/.test(res.cut.erro || '') && !res.cut.dlg && res.cut.lines === 0, res.cut);
    check('A changed file is refused', /incompleto ou foi alterado/.test(res.changed.erro || '') && !res.changed.dlg, res.changed);
    check('A file from a newer format is refused', /versão mais recente/.test(res.newer.erro || ''), res.newer);
    check('Another kind of file is refused', /não é um ficheiro de passagem/.test(res.xlsx.erro || ''), res.xlsx);
    check('A counts file is not accepted as a handover (and the other way round)', /ficheiro de contagens, não do inventário inteiro/.test(res.counts.erro || ''), res.counts);
    await shot(x.page, 'mobile-04-file-refused.png');
    check('No page errors (bad files)', x.page._errs.length === 0, x.page._errs);
    await x.ctx.close();
  });

  await scenario('handover_file_in_counts_slot', async () => {
    const pc = await device(PC); await setName(pc.page, 'Ana'); await imp(pc.page, MB);
    await receiveCounts(pc.page, f1); const r = await st(pc.page);
    check('A handover file is refused as counts', /ficheiro de passagem do inventário inteiro, não de contagens/.test(r.erro || '') && !r.dlg, r);
    await pc.ctx.close();
  });

  await scenario('replace_and_take_back', async () => {
    const o = await device(PC); await setName(o.page, 'Eva'); await imp(o.page, MB); await countNth(o.page, 0); await countNth(o.page, 1);
    await load(o.page, f1);
    const warn = await o.page.evaluate(() => ({ dlg: window.__S.dlg, baixar: !!document.querySelector('#dlgBaixar'), txt: (document.querySelector('#dX') || {}).innerText || '' }));
    await o.page.keyboard.press('Escape'); await W(o.page);
    const kept = await st(o.page);
    check('Another inventory: the dialog warns, offers the counts file, and Cancel keeps the data', warn.dlg === 'receber' && warn.baixar && /Substitui/.test(warn.txt) && kept.counted === 2 && !kept.dlg, { warn, kept: kept.counted });

    const pc = await device(PC); await setName(pc.page, 'Ana'); await imp(pc.page, MB); await countNth(pc.page, 0);
    const h = await handOver(pc.page, 'tb1.json');
    const id1 = (await st(pc.page)).P.id;
    await vis(pc.page, '[data-a=retomar]').click(); await W(pc.page);
    await shot(pc.page, 'desktop-05-dialog-take-back.png');
    await accept(pc.page);
    const r = await st(pc.page);
    check('Take back: the PC works again with a new inventory id', !r.entregue && r.P.id !== id1 && r.P.versao === 0 && r.counted === 1, { r, id1 });
    await countNth(pc.page, 1);
    const ph = await device(PHONE); await setName(ph.page, 'Rui'); await load(ph.page, h.file); await accept(ph.page); await countNth(ph.page, 2);
    const h2 = await handOver(ph.page, 'tb2.json');
    await load(pc.page, h2.file);
    const late = await pc.page.evaluate(() => ({ dlg: window.__S.dlg, baixar: !!document.querySelector('#dlgBaixar') }));
    check('Take back: the late file from the other device asks before replacing', late.dlg === 'receber' && late.baixar, late);
    check('No page errors (replace / take back)', o.page._errs.length === 0 && pc.page._errs.length === 0 && ph.page._errs.length === 0, { o: o.page._errs, pc: pc.page._errs, ph: ph.page._errs });
    await o.ctx.close(); await pc.ctx.close(); await ph.ctx.close();
  });

  await scenario('qr_open_on_phone', async () => {
    const pc = await device(PC), ph = await device(PHONE);
    for (const d of [pc, ph]) { await setName(d.page, 'Ana'); await imp(d.page, MB); }
    await openDef(ph.page); const onPhone = await ph.page.locator('[data-a=qrAbrir] >> visible=true').count(); await ph.page.keyboard.press('Escape');
    await goto(ph.page, 'acertos'); const onPhoneCard = await ph.page.locator('[data-a=qrAbrir] >> visible=true').count();
    await goto(pc.page, 'acertos'); const onPcCard = await pc.page.locator('[data-a=qrAbrir] >> visible=true').count();
    await openDef(pc.page); await vis(pc.page, '.menuC [data-a=qrAbrir]').click(); await W(pc.page, 400);
    const r = await pc.page.evaluate(() => ({ dlg: window.__S.dlg, menu: window.__S.menu, svg: !!document.querySelector('.qrW svg path'), url: (document.querySelector('#qrU') || {}).textContent,
      want: location.origin + location.pathname.replace(/index\.html$/, ''), warn: /só funciona neste computador/.test((document.querySelector('#dX') || {}).innerText || '') }));
    await shot(pc.page, 'desktop-07-dialog-qr.png');
    await pc.page.keyboard.press('Escape'); await W(pc.page);
    const closed = await pc.page.evaluate(() => window.__S.dlg);
    check('QR: on the PC (Definições and Acertos) it shows the app address, with the local-address warning on localhost; not offered on the phone',
      onPhone === 0 && onPhoneCard === 0 && onPcCard === 1 && r.dlg === 'qr' && !r.menu && r.svg && r.url === r.want && r.warn && !closed && pc.page._errs.length === 0, { onPhone, onPhoneCard, onPcCard, r, closed, errs: pc.page._errs });
    await pc.ctx.close(); await ph.ctx.close();
  });

  await scenario('english', async () => {
    const pc = await device(PC); await setName(pc.page, 'Ana'); await imp(pc.page, MB);
    await pc.page.evaluate(() => { window.__S.idioma = 'en'; aplicaIdioma(); _cam = ''; render(); renderCamadas(); }); await goto(pc.page, 'acertos');
    const card = await pc.page.evaluate(() => (document.querySelector('#entreT') || {}).textContent);
    await openDef(pc.page);
    const def = await pc.page.evaluate(() => (document.querySelector('.menuC') || {}).innerText || '');
    await handOver(pc.page, 'en.json');
    const hold = await pc.page.evaluate(() => (document.querySelector('#entT') || {}).textContent);
    await shot(pc.page, 'desktop-06-on-hold-en.png', true);
    check('English: Acertos card, Definições section and on-hold screen are translated', card === 'Counts between devices' && /Switch device/.test(def) && /Hand the inventory over to another device/.test(def) && hold === 'This inventory was handed over to another device', { card, hold });
    await pc.ctx.close();
  });

  await browser.close();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.writeFileSync(path.join(D, 'handoff-results.json'), JSON.stringify(R, null, 1));
  console.log(fails ? fails + ' FAIL' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
