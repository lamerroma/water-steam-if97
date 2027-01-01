import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {initialize} from '../src/engine.js';
import {createTranslator} from '../src/i18n.js';
import {PP_PANEL} from '../src/power-plant-spec.js';
import {CH_PANEL} from '../src/channel-th-spec.js';
import {calcPanelValues,calcPanelLineChart} from '../src/calc-panel-core.js';
import {PANEL_SWEEP_LIMIT,PANEL_SWEEP_INPUTS,panelSweepFields,panelSweepDefaults,readPanelSweep,runPanelSweep,panelSweepSeries,panelSweepNotes,panelSweepTable,panelSweepSVG,panelSweepCSV} from '../src/calc-panel-sweep.js';
import {readWorkspace} from '../src/workspace.js';
import {encodeShareLink,decodeShareLink} from '../src/share-link.js';
import {readStudyReport,studyReportHTML,evaluateReportEntry} from '../src/study-report.js';
await initialize(fs.readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));
const catalogs=Object.fromEntries(['uk','en'].map(l=>[l,JSON.parse(fs.readFileSync(new URL(`../src/locales/${l}.json`,import.meta.url),'utf8'))]));
const values=(cfg,calc,changes={})=>calcPanelValues(cfg,calc,{...Object.fromEntries(Object.entries(cfg.fields).map(([k,[,,def,opts]])=>[k,opts?opts[0][0]:String(def)])),...changes});
const near=(a,b,rel=1e-12)=>assert.ok(Math.abs(a-b)<=rel*Math.max(1,Math.abs(b)),`${a} != ${b}`);
test('Typical study of every calculation is fully valid, contains the current input and its metric',()=>{
 for(const cfg of [PP_PANEL,CH_PANEL])for(const calc of Object.keys(cfg.calcs)){
  const v=values(cfg,calc),d=panelSweepDefaults(cfg,calc,v),q=runPanelSweep(cfg,calc,v,d,k=>k);
  assert.ok(panelSweepFields(cfg,calc,v).includes(d.param),calc);assert.ok(d.min<=v[d.param]&&v[d.param]<=d.max,calc+' range');
  assert.equal(q.metric,d.metric,calc);assert.ok(q.points.every(p=>p.valid&&p.rows.get(q.metric).value!=null),calc);assert.ok(panelSweepSeries(q).base,calc);
 }
});
test('Every sampled value equals a separate full calculation, including fast rows-only mode',()=>{
 for(const [cfg,calc,param,min,max] of [[PP_PANEL,'k1000','kpk',.003,.012],[PP_PANEL,'pressurizer','pzrDv',-3,6],[PP_PANEL,'natural-circ','ncQ',20,140],[PP_PANEL,'containment','cntMspray',0,400],[CH_PANEL,'channel','G',1000,3000],[CH_PANEL,'coupled-pin','pinQavg',300,1200]]){
  const v=values(cfg,calc),q=runPanelSweep(cfg,calc,v,{param,min,max,count:3},k=>k);
  for(const p of q.points){const direct=cfg.calcs[calc].run({...v,[param]:p.x},k=>k);for(const [k,value] of direct.rows)if(typeof value==='number')near(p.rows.get(k).value,value);}
 }
});
test('Grid includes both ends, counts are whole numbers, limits are enforced',()=>{
 const v=values(PP_PANEL,'k1000');assert.deepEqual(readPanelSweep(PP_PANEL,'k1000',v,{param:'kpk',min:.003,max:.006,count:4}).xs,[.003,.004,.005,.006]);
 const ha=values(PP_PANEL,'hydroaccum');assert.deepEqual(readPanelSweep(PP_PANEL,'hydroaccum',ha,{param:'haTanks',min:1,max:4,count:11}).xs,[1,2,3,4]);
 const bad=(change,error)=>assert.throws(()=>readPanelSweep(PP_PANEL,'k1000',v,{param:'kpk',min:.003,max:.006,count:4,...change}),{message:'calcPanel.sweep.error.'+error});
 bad({param:'pk'},'param');bad({param:'__proto__'},'param');bad({min:.006},'range');bad({max:NaN},'range');bad({max:Infinity},'range');bad({count:1},'count');bad({count:2.5},'count');bad({count:PANEL_SWEEP_LIMIT+1},'count');
 // Hidden and option fields cannot be varied.
 assert.ok(!panelSweepFields(CH_PANEL,'channel',values(CH_PANEL,'channel',{geometry:'triangular'})).includes('D'));assert.ok(!panelSweepFields(CH_PANEL,'channel',values(CH_PANEL,'channel')).includes('shape'));
});
test('Automatic range is ±20 % and keeps fractions at or below one',()=>{
 const v=values(PP_PANEL,'k1000');assert.deepEqual(panelSweepDefaults(PP_PANEL,'k1000',v,'kN'),{param:'kN',min:800,max:1200,count:11,metric:'pp.r.etaScheme'});
 assert.equal(panelSweepDefaults(PP_PANEL,'k1000',v,'kx0').max,1);
 // The typical range is replaced when it does not contain the current value.
 assert.equal(panelSweepDefaults(PP_PANEL,'k1000',{...v,kpk:.05}).max,.06);
 const zero=panelSweepDefaults(PP_PANEL,'nozzle',values(PP_PANEL,'nozzle'),'c0');assert.ok(zero.min===0&&zero.max>0);
 const negative=panelSweepDefaults(PP_PANEL,'heating-graph',values(PP_PANEL,'heating-graph'),'toDesign');assert.ok(negative.min<-22&&negative.max>-22);
});
test('Physical trends: condenser vacuum, steam demand and fuel temperature',()=>{
 const series=(cfg,calc,param,min,max,metric)=>panelSweepSeries(runPanelSweep(cfg,calc,values(cfg,calc),{param,min,max,count:9,metric},k=>k)).points.map(p=>p.y);
 const rising=a=>a.every((y,i)=>!i||y>a[i-1]),falling=a=>a.every((y,i)=>!i||y<a[i-1]);
 assert.ok(falling(series(PP_PANEL,'k1000','kpk',.003,.012,'pp.r.etaScheme')));assert.ok(rising(series(PP_PANEL,'k1000','kpk',.003,.012,'pp.r.D0')));
 const D=series(PP_PANEL,'k1000','kN',500,1000,'pp.r.D0');near(D.at(-1)/D[0],2,1e-9);
 assert.ok(rising(series(CH_PANEL,'fuel-rod','qLinear',10,45,'ch.r.Tmax')));assert.ok(rising(series(PP_PANEL,'condenser','tw1',5,30,'pp.r.pkCond')));
});
test('Invalid points keep their reason, break the curve and never become extrema',()=>{
 const q=runPanelSweep(PP_PANEL,'combined',values(PP_PANEL,'combined'),{param:'ratio',min:6,max:30,count:11,metric:'pp.r.etaCC'},k=>k),s=panelSweepSeries(q),bad=s.points.filter(p=>!p.valid);
 assert.ok(bad.length&&bad.every(p=>p.y===null&&p.error==='pp.error.gasT'));assert.ok(s.highest.valid&&s.lowest.valid);near(s.highest.y,Math.max(...s.points.filter(p=>p.valid).map(p=>p.y)));
 const labels={number:'№',param:'x',value:'y',delta:'Δ',pct:'%',status:'S'},text={valid:'ok',message:m=>m};
 assert.equal(panelSweepTable(q,q.metric,labels,text).headers.length,6);assert.equal(panelSweepTable(q,q.metric,labels,text).rows.at(-1)[5],'pp.error.gasT');
 const none=runPanelSweep(PP_PANEL,'combined',values(PP_PANEL,'combined'),{param:'ratio',min:60,max:90,count:3,metric:'pp.r.etaCC'},k=>k);assert.deepEqual(none.metrics,[]);assert.equal(panelSweepSVG(none,'',{xLabel:'x',yLabel:'y',pointsLabel:'a',baseLabel:'b'}).includes('NaN'),false);
 const svg=calcPanelLineChart({series:[{label:'a',color:'#000',gaps:true,dots:true,points:[[0,1],[1,2],[2,NaN],[3,1],[4,2]]}],xLabel:'x',yLabel:'y'});assert.equal(svg.match(/<path d="([^"]+)"/)[1].match(/M/g).length,2);assert.equal(svg.match(/<circle/g).length,4);
 assert.equal(calcPanelLineChart({series:[{label:'a',color:'#000',points:[[0,1],[1,NaN],[2,2]]}],xLabel:'x',yLabel:'y'}).match(/<path d="([^"]+)"/)[1].match(/M/g).length,1);
});
test('Range notes name the points they apply to',()=>{
 const q=runPanelSweep(CH_PANEL,'chf',values(CH_PANEL,'chf'),{param:'x',min:0,max:.5,count:11,metric:'ch.r.dnbr'},k=>k),notes=panelSweepNotes(q);
 for(const {note,points} of notes){const [a,b=a]=points.split(', ')[0].split('–').map(Number);assert.ok(q.points[a-1].notes.includes(note)&&q.points[b-1].notes.includes(note));if(a>1)assert.ok(!q.points[a-2].notes.includes(note));}
 assert.ok(notes.length);
});
test('CSV carries every numeric result at full precision and escapes text',()=>{
 const q=runPanelSweep(PP_PANEL,'condenser',values(PP_PANEL,'condenser'),{param:'tw1',min:5,max:30,count:6},k=>k),csv=panelSweepCSV(q,{title:'a"b',fixed:[['D',140]],paramLabel:'tw1',statusLabel:'S',validLabel:'ok',label:k=>k,message:m=>m}),lines=csv.slice(1).trim().split('\r\n');
 assert.equal(lines[0],'"a""b"');assert.equal(lines.length,3+1+6);assert.equal(lines[3].split(',').length,3+q.metrics.length);assert.ok(csv.includes(String(q.points[0].rows.get('pp.r.pkCond').value)));
});
const inputs={'pp-calc':'k1000','pp-swOn':'on','pp-swParam':'kpk','pp-swFrom':'0.003','pp-swTo':'0.009','pp-swCount':'4','pp-swMetric':'pp.r.etaScheme','ui-unit-pp-swFrom':'kPa'};
test('Projects and links keep the study; unknown switch values are refused',()=>{
 for(const [action,p] of [['power-plant','pp'],['channel','ch']])assert.doesNotThrow(()=>readWorkspace({active:action,panels:{[action]:{inputs:Object.fromEntries(PANEL_SWEEP_INPUTS.map(k=>[p+'-'+k,k==='swOn'?'off':''])),calculated:false}}}));
 assert.throws(()=>readWorkspace({active:'power-plant',panels:{'power-plant':{inputs:{'pp-swOn':'1'},calculated:true}}}));
 const link=encodeShareLink({module:'power-plant',inputs,model:'IF97'},'https://example.org/');assert.deepEqual(decodeShareLink(link.slice(link.indexOf('#'))).record.inputs,inputs);
});
test('Report recomputes the study in both languages and refuses a broken one',()=>{
 const entry={kind:'power-plant',model:'IF97',title:'S',input:inputs},report=readStudyReport({entries:[entry]});
 assert.equal(evaluateReportEntry(report.entries[0]).sweep,null); // validation alone does not run the points
 const plain=studyReportHTML('t',readStudyReport({entries:[{...entry,input:{'pp-calc':'k1000'}}]}),{language:'uk',labels:catalogs.uk});assert.ok(!plain.includes('Аналіз чутливості'));
 for(const [language,title] of [['uk','Аналіз чутливості: Тиск у конденсаторі'],['en','Sensitivity study: ']]){
  const html=studyReportHTML('t',report,{language,labels:catalogs[language]});assert.ok(html.includes(title));assert.doesNotMatch(html,/\b(?:calcPanel|pp)\.[a-z]+\.|NaN|undefined/i);if(language==='en')assert.doesNotMatch(html.slice(html.indexOf(title)),/[а-яіїєґ]{3,}/i);
 }
 for(const change of [{'pp-swParam':'nope'},{'pp-swFrom':'1'},{'pp-swCount':'500'}])assert.throws(()=>readStudyReport({entries:[{...entry,input:{...inputs,...change}}]}));
});
test('Every study text exists in both languages and has no Cyrillic in English',()=>{
 const en=createTranslator(catalogs,'en'),keys=Object.keys(catalogs.uk).filter(k=>k.startsWith('calcPanel.sweep.'));
 const used=new Set([...['src/calc-panel-sweep-ui.js','src/study-report.js','src/calc-panel-sweep.js'].flatMap(f=>[...fs.readFileSync(new URL('../'+f,import.meta.url),'utf8').matchAll(/\bs\('([a-zA-Z]+)'|calcPanel\.sweep\.(error\.[a-z]+)/g)].map(m=>'calcPanel.sweep.'+(m[1]||m[2])))]);
 for(const k of used)assert.ok(keys.includes(k),k);for(const k of keys){assert.ok(catalogs.en[k],k);assert.doesNotMatch(en.t(k),/[а-яіїєґ]/i,k);}
});
