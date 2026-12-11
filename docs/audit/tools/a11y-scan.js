const { chromium } = require('playwright');const fs=require('fs');
const AXE=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8');
(async()=>{const b=await chromium.launch();const out={};
for(const [tag,vp] of [['mobile',{width:390,height:844}],['desktop',{width:1280,height:800}]]){
const p=await b.newPage({viewport:vp});await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(600);
const scan=async(n)=>{await p.addScriptTag({content:AXE});const r=await p.evaluate(async()=>{const r=await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa']});return r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,help:v.help,t:v.nodes.slice(0,3).map(x=>x.target.join(' '))}))});out[tag+':'+n]=r};
const small=async(n)=>{const r=await p.evaluate(()=>{const s=[];document.querySelectorAll('fluent-button,fluent-toggle-button,fluent-tab,fluent-checkbox,button,fluent-dropdown,fluent-text-input,.navb button').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&r.height&&(r.height<44||r.width<44))s.push((e.dataset.a||e.id||e.tagName.toLowerCase())+' '+Math.round(r.width)+'x'+Math.round(r.height))});return [...new Set(s)]});out[tag+':small:'+n]=r};
await scan('start');await small('start');
await p.locator('#nome1').click();await p.keyboard.type('Ana');await p.locator('[data-a=nome1Ok] >> visible=true').click();await p.waitForTimeout(300);
await p.setInputFiles('#fMB52','MB52_test.xlsx');await p.waitForTimeout(900);await scan('import');
await p.locator('[data-a=ir][data-v=contar] >> visible=true').first().click();await p.waitForTimeout(400);await scan('countList');await small('countList');
await p.locator('[data-a=abrir] >> visible=true').first().click();await p.waitForTimeout(400);await scan('detail');await small('detail');
await p.locator('[data-a=ir][data-v=acertos] >> visible=true').first().click().catch(()=>{});await p.waitForTimeout(400);await scan('adjust');await small('adjust');
await p.close()}
fs.writeFileSync('a11y.json',JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,0).slice(0,6000));await b.close()})();
