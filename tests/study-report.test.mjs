import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {initialize} from '../src/engine.js';
import {createTranslator} from '../src/i18n.js';
import {decodeShareLink} from '../src/share-link.js';
import {readStudyReport,studyReportHTML,evaluateReportEntry,reportEntryShareLink} from '../src/study-report.js';import {readProject} from '../src/project.js';
await initialize(fs.readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));
const catalogs=Object.fromEntries(['uk','en'].map(l=>[l,JSON.parse(fs.readFileSync(new URL(`../src/locales/${l}.json`,import.meta.url),'utf8'))]));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),`${a} != ${b}`);
const state={kind:'state',model:'IF97',title:'Example',comment:'',input:{mode:'pt',a:3,b:373.15}};
test('report recomputes states, process and hydraulics instead of trusting imported results',()=>{
 const r=readStudyReport({entries:[{...state,result:{h:999}},{kind:'process',input:{type:'turbine',args:[3,673.15,.1,.85,1]}},{kind:'flow',input:{fluidModel:'Manual values',flow:{kind:'velocity',value:2,diameter:.05,rho:1000,viscosity:.001},hydraulics:{length:100,roughness:.00005,localK:3,efficiency:.8}}},{kind:'npp',input:{thermalMW:3000}},{kind:'coursework',input:{}},{kind:'laboratory',input:{}}]});assert.equal(r.entries.length,3);assert.equal(r.entries[0].result,undefined);assert.ok(evaluateReportEntry(r.entries[0]).states[0].h<500);const h=evaluateReportEntry(r.entries[2]);near(h.rows.find(row=>row[0]==='lossPressure')[1],94698.14377806);
 const html=studyReportHTML('Lab',r,{language:'en',version:'1.9.0'});assert.ok(!html.includes('Steam generator'));assert.ok(html.includes('Manual values'));assert.ok(html.includes('Darcy friction factor'));assert.ok(html.includes('canonical SI'));assert.ok(!html.includes('<pre>'));
});
test('text and diagrams cannot inject executable HTML into a report',()=>{
 const r=readStudyReport({author:'<script>alert(1)</script>',entries:[{...state,title:'<img src=x onerror=alert(1)>',comment:'</p><script>alert(1)</script>'}]});const html=studyReportHTML('<svg onload=alert(1)>',r);assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<img src=x'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes("default-src 'none'"));
 for(const image of ['data:image/svg+xml;base64,PHN2Zz4=','data:image/png;base64,PHN2Zz4=','javascript:alert(1)'])assert.throws(()=>readStudyReport({entries:[{kind:'diagram',image}]}));
 const png='data:image/png;base64,'+fs.readFileSync(new URL('../src/icons/icon-192.png',import.meta.url)).toString('base64');assert.ok(readStudyReport({entries:[{kind:'diagram',image:png}]}).entries[0].image);
 assert.throws(()=>readStudyReport({entries:Array(21).fill(state)}));assert.throws(()=>readStudyReport({entries:[{kind:'process',input:{type:'turbine',args:[1,2]}}]}));
});
test('old projects gain an empty report; report composition round-trips and removed NPP tab falls back',()=>{
 const base={format:'water-steam-if97',version:1,history:[],form:{mode:'pt',a:'3',b:'100',ua:'MPa',ub:'C',calculated:false}};assert.deepEqual(readProject(JSON.stringify(base)).study.entries,[]);
 const study=readStudyReport({author:'Student',assignment:'Lab',intro:'Given',entries:[state]});const workspace={active:'npp',panels:{npp:{inputs:{'npp-thermalMW':'3000'},calculated:true}}};const parsed=readProject(JSON.stringify({...base,study,workspace}));assert.deepEqual(parsed.study,study);assert.equal(parsed.workspace.active,'general');assert.deepEqual(parsed.workspace.panels,{});
 assert.equal(readProject(JSON.stringify({...base,workspace:{active:'study',panels:{}}})).workspace.active,'study');
});
test('report supports power-plant, channel, steam-system and functions with SVG, localization, escaping and #calc= links',()=>{
 const entries=[
  {kind:'power-plant',model:'IF97',title:'К-1000',comment:'<b>ok</b>',result:{fake:999},input:{'pp-calc':'k1000'}},
  {kind:'power-plant',model:'IF97',title:'Stage',comment:'',input:{'pp-calc':'stage'}},
  {kind:'channel',model:'IF97',title:'VVER channel',comment:'',input:{'ch-calc':'channel','ch-p':'7','ch-G':'1500','ch-D':'12.5','ch-qAvg':'500'}},
  {kind:'steam-system',model:'IF97',title:'Control valve',comment:'',input:{'steam-calc':'valve','steam-fluid':'steam-sat','steam-p':'1','steam-valveMode':'kv','steam-dp':'200','steam-flow':'3600'}},
  {kind:'functions',model:'IAPWS-95',title:'Formulas',comment:'',input:{'fn-model':'IAPWS-95','fn-text':'h0 = h(p=10; t=550)\ncp(p=1; t=100..200 step 50)\n# skipped comment\n<script>bad</script>'}}
 ];
 const report=readStudyReport({author:'Student',assignment:'NPP',intro:'Checks',entries});
 assert.equal(report.entries.length,5);
 assert.equal(report.entries[0].result,undefined);
 assert.equal(report.entries[4].model,'IAPWS-95');
 for(const lang of ['uk','en']){
  const tr=createTranslator(catalogs,lang);
  const html=studyReportHTML('NPP report',report,{language:lang,version:'1.41.1',build:'abc123def456',translate:(k,p)=>tr.t(k,p),baseUrl:'https://example.org/water-steam-if97/'});
  assert.ok(!html.includes('<pre>'));
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;b&gt;ok&lt;/b&gt;'));
  assert.ok(html.includes('&lt;script&gt;bad&lt;/script&gt;'));
  assert.ok(html.includes('<svg viewBox='));
  assert.ok(html.includes('#calc='));
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(html.includes(lang==='en'?'Power plant':'Енергоблок'));
  assert.ok(html.includes(lang==='en'?'Channel thermal hydraulics':'Теплогідравліка каналу'));
  assert.ok(html.includes(lang==='en'?'Steam systems':'Паросистеми'));
  assert.ok(html.includes(lang==='en'?'Water and steam functions':'Функції води й пари'));
  assert.ok(html.includes(lang==='en'?'Verification link':'Посилання для перевірки'));
  assert.ok(!/\bpp\.r\.\w+/.test(html));
  assert.ok(!/\bch\.r\.\w+/.test(html));
  assert.ok(!/\bsteam\.r\.\w+/.test(html));
 }
 // Verification link round-trips through decodeShareLink.
 const link=reportEntryShareLink(report.entries[2],'https://example.org/water-steam-if97/');
 assert.ok(link.startsWith('https://example.org/water-steam-if97/#calc='));
 const decoded=decodeShareLink(new URL(link).hash);
 assert.equal(decoded.module,'channel');
 assert.equal(decoded.record.inputs['ch-calc'],'channel');
 // Non-HTTP base URLs never emit verification links.
 assert.equal(reportEntryShareLink(report.entries[0],'javascript:alert(1)'),null);
 assert.equal(reportEntryShareLink(report.entries[0],'file:///tmp/index.html'),null);
 assert.equal(reportEntryShareLink(state,'https://example.org/water-steam-if97/')?.includes('#calc='),true);
 // Invalid panel inputs are rejected.
 assert.throws(()=>readStudyReport({entries:[{kind:'power-plant',model:'IF97',input:{'pp-calc':'unknown'}}]}));
 assert.throws(()=>readStudyReport({entries:[{kind:'channel',model:'IF97',input:{'ch-calc':'two-phase','ch-x':'2.5'}}]}));
 assert.throws(()=>readStudyReport({entries:[{kind:'steam-system',model:'IF97',input:{'steam-calc':'valve','steam-result':'1'}}]}));
 assert.throws(()=>readStudyReport({entries:[{kind:'functions',model:'IF97',input:{'fn-model':'IF97','fn-text':'   '}}]}));
});
test('report embeds Stage 2 fuel-rod chart and NPP schematic SVG + h-s + exergy table',()=>{
 const report=readStudyReport({author:'ONPU',entries:[
  {kind:'channel',model:'IF97',title:'Fuel rod',comment:'',input:{'ch-calc':'fuel-rod','ch-qLinear':'17.5','ch-dHole':'1.4'}},
  {kind:'power-plant',model:'IF97',title:'AP1000',comment:'',input:{'pp-calc':'ap1000'}}
 ]});
 for(const lang of ['uk','en']){
  const tr=createTranslator(catalogs,lang);
  const html=studyReportHTML('Stage 2',report,{language:lang,translate:(k,p)=>tr.t(k,p)});
  assert.ok((html.match(/<svg viewBox=/g)||[]).length>=3);
  assert.ok(html.includes(lang==='en'?'Component exergy destruction':'Ексергетичний баланс за вузлами'));
  assert.ok(html.includes(lang==='en'?'Steam expansion line in h–s':'Лінія розширення пари в h–s'));
  assert.ok(html.includes(lang==='en'?'Peak fuel temperature':'Максимальна температура палива'));
  assert.ok(!/\bpp\.exergy\.\w+/.test(html));
  assert.ok(!/\bch\.zone\.\w+/.test(html));
  assert.ok(html.includes("default-src 'none'"));
  if(lang==='en')assert.doesNotMatch(html.replace(/<title>.*?<\/title>/,''),/[а-яіїєґ]{3,}/i);
 }
});
test('report renders Stage 3 safety, chemistry, critical-flow and solve/chart functions',()=>{
 const report=readStudyReport({author:'ONPU',entries:[
  {kind:'channel',model:'IF97',title:'LOCA',comment:'',input:{'ch-calc':'critical-flow','ch-cfInlet':'subcooled','ch-cfP0':'15.7','ch-cfT0':'290','ch-cfArea':'100'}},
  {kind:'power-plant',model:'IF97',title:'SFP',comment:'',input:{'pp-calc':'decay-heat'}},
  {kind:'power-plant',model:'IF97',title:'PZR',comment:'',input:{'pp-calc':'pressurizer'}},
  {kind:'power-plant',model:'IF97',title:'pH_T',comment:'',input:{'pp-calc':'water-chemistry'}},
  {kind:'functions',model:'IF97',title:'Solve',comment:'',input:{'fn-model':'IF97','fn-text':'tx = solve(h(p=1; t=t0) = 2943.222; t0 = 100..400)\ncp(p=1; t=100..200 step 50)'}}
 ]});
 for(const lang of ['uk','en']){
  const tr=createTranslator(catalogs,lang);
  const html=studyReportHTML('Stage 3',report,{language:lang,translate:(k,p)=>tr.t(k,p)});
  assert.ok((html.match(/<svg viewBox=/g)||[]).length>=5);
  assert.ok(html.includes(lang==='en'?'Time to boiling':'Час до закипання'));
  assert.ok(html.includes(lang==='en'?'Operating pH_T':'Робочий pH_T'));
  assert.ok(html.includes(lang==='en'?'Henry–Fauske critical mass flux':'Критична масова швидкість Henry–Fauske'));
  assert.ok(html.includes("default-src 'none'"));
  if(lang==='en')assert.doesNotMatch(html.replace(/<title>.*?<\/title>/,''),/[а-яіїєґ]{3,}/i);
 }
});
test('report renders Stage 4 xenon and natural-circulation blocks cleanly',()=>{
 const report=readStudyReport({author:'ONPU',entries:[
  {kind:'power-plant',model:'IF97',title:'Xe-135',comment:'',input:{'pp-calc':'xenon'}},
  {kind:'power-plant',model:'IF97',title:'NC',comment:'',input:{'pp-calc':'natural-circ'}}
 ]});
 for(const lang of ['uk','en']){
  const tr=createTranslator(catalogs,lang);
  const html=studyReportHTML('Stage 4',report,{language:lang,translate:(k,p)=>tr.t(k,p)});
  assert.ok((html.match(/<svg viewBox=/g)||[]).length>=2);
  assert.ok(html.includes(lang==='en'?'Peak poisoning':'Максимум отруєння'));
  assert.ok(html.includes(lang==='en'?'Natural circulation flow':'Витрата природної циркуляції'));
  assert.ok(html.includes("default-src 'none'"));
  if(lang==='en')assert.doesNotMatch(html.replace(/<title>.*?<\/title>/,''),/[а-яіїєґ]{3,}/i);
 }
});
test('report embeds Stage 5 coupled-pin chart and AP1000 Grassmann exergy SVG',()=>{
 const report=readStudyReport({author:'ONPU',entries:[
  {kind:'channel',model:'IF97',title:'2D pin',comment:'',input:{'ch-calc':'coupled-pin','ch-pinGeom':'triangular','ch-pinP':'15.7','ch-pinTin':'290','ch-pinG':'3500','ch-chfMethod':'bezrukov-astakhov'}},
  {kind:'power-plant',model:'IF97',title:'AP1000',comment:'',input:{'pp-calc':'ap1000'}}
 ]});
 for(const lang of ['uk','en']){
  const tr=createTranslator(catalogs,lang);
  const html=studyReportHTML('Stage 5',report,{language:lang,translate:(k,p)=>tr.t(k,p)});
  assert.ok((html.match(/<svg viewBox=/g)||[]).length>=4);
  assert.ok(html.includes(lang==='en'?'Peak fuel centerline temperature':'Максимальна температура палива'));
  assert.ok(html.includes(lang==='en'?'Exergy balance chart':'Діаграма ексергетичного балансу'));
  assert.ok(!/\bpp\.exergy\.\w+/.test(html));
  assert.ok(!/\bch\.r\.\w+/.test(html));
  assert.ok(html.includes("default-src 'none'"));
  if(lang==='en')assert.doesNotMatch(html.replace(/<title>.*?<\/title>/,''),/[а-яіїєґ]{3,}/i);
 }
});
test('report embeds Stage 6 HPH, containment, hydroaccumulator and samarium blocks cleanly',()=>{
 const report=readStudyReport({author:'ONPU',entries:[
  {kind:'power-plant',model:'IF97',title:'HPH-7',comment:'',input:{'pp-calc':'hph-design'}},
  {kind:'power-plant',model:'IF97',title:'LOCA',comment:'',input:{'pp-calc':'containment'}},
  {kind:'power-plant',model:'IF97',title:'SIT',comment:'',input:{'pp-calc':'hydroaccum'}},
  {kind:'power-plant',model:'IF97',title:'Sm-149',comment:'',input:{'pp-calc':'samarium'}}
 ]});
 for(const lang of ['uk','en']){
  const tr=createTranslator(catalogs,lang);
  const html=studyReportHTML('Stage 6',report,{language:lang,translate:(k,p)=>tr.t(k,p)});
  assert.ok((html.match(/<svg viewBox=/g)||[]).length>=4);
  assert.ok(html.includes(lang==='en'?'Total heat-transfer area':'Сумарна площа теплообміну'));
  assert.ok(html.includes(lang==='en'?'Equilibrium pressure':'Рівноважний тиск'));
  assert.ok(html.includes(lang==='en'?'Empty-tank pressure':'Тиск при повному спорожненні'));
  assert.ok(html.includes(lang==='en'?'Asymptotic poisoning':'Асимптотичне отруєння'));
  assert.ok(!/\bpp\.(?:r|c|zone|u)\.\w+/.test(html));
  assert.ok(html.includes("default-src 'none'"));
  if(lang==='en')assert.doesNotMatch(html.replace(/<title>.*?<\/title>/,''),/[а-яіїєґ]{3,}/i);
 }
});
