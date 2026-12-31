import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {initialize} from '../src/engine.js';
import {createTranslator} from '../src/i18n.js';
import {CH_PANEL,CH_FIELDS,CH_CALCS} from '../src/channel-th-ui.js';
import {calcPanelValues,calcPanelVisible,calcPanelCheck,calcPanelLineChart,calcPanelDiffRows} from '../src/calc-panel-ui.js';
import {readWorkspace} from '../src/workspace.js';
await initialize(fs.readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));
const catalogs=Object.fromEntries(['uk','en'].map(l=>[l,JSON.parse(fs.readFileSync(new URL(`../src/locales/${l}.json`,import.meta.url),'utf8'))]));
globalThis.uiTranslator=createTranslator(catalogs,'uk');
globalThis.parseNumber=(await import('../src/units.js')).parseNumber;
const defaults=Object.fromEntries(Object.entries(CH_FIELDS).map(([k,[,,def,opts]])=>[k,opts?opts[0][0]:String(def)]));
test('Every calculation runs with the default inputs and every label is translated',()=>{
 for(const calc of Object.keys(CH_CALCS)){
  const values=calcPanelValues(CH_PANEL,calc,defaults);assert.equal(calcPanelCheck(CH_PANEL,calc,values),null);
  const r=CH_CALCS[calc].run(values);assert.ok(r.rows.length>3);
  for(const [k,v] of r.rows){for(const l of ['uk','en'])assert.ok(catalogs[l][k],l+' '+k);assert.ok(v==null||typeof v==='string'||Number.isFinite(v),k);}
  for(const n of r.notes)assert.ok(catalogs.en[n],n);
  for(const key of ['calc.','formula.'])assert.ok(catalogs.en['ch.'+key+calc]);
 }
 for(const [id] of Object.values(CH_FIELDS))for(const l of ['uk','en'])assert.ok(catalogs[l]['ch.f.'+id],id);
 for(const [, , ,opts] of Object.values(CH_FIELDS))for(const [,label] of opts||[])assert.ok(catalogs.en[label],label);
});
test('Channel result has a node table, chart and DNBR above 1 for the default case',()=>{
 const r=CH_CALCS.channel.run(calcPanelValues(CH_PANEL,'channel',defaults));
 assert.ok(r.table.rows.length>=20);assert.match(r.svg,/^<svg[^>]+viewBox/);assert.equal((r.svg.match(/<path /g)||[]).length,2);
 assert.ok(r.rows.find(([k])=>k==='ch.r.minDNBR')[1]>1);
});
test('Visibility and validation follow the selected options',()=>{
 assert.ok(!calcPanelVisible(CH_PANEL,'channel',{...defaults,shape:'uniform'}).includes('Le'));
 assert.ok(calcPanelVisible(CH_PANEL,'channel',defaults).includes('Le'));
 assert.throws(()=>calcPanelValues(CH_PANEL,'two-phase',{...defaults,x:'abc'}));assert.deepEqual(calcPanelCheck(CH_PANEL,'two-phase',{...calcPanelValues(CH_PANEL,'two-phase',defaults),x:NaN}),{field:'x'});
 assert.throws(()=>CH_CALCS['two-phase'].run(calcPanelValues(CH_PANEL,'two-phase',{...defaults,x:'1.2'})),/ch.error.quality/);
});
test('Line chart escapes labels and skips non-finite points',()=>{
 const svg=calcPanelLineChart({series:[{label:'<a>',color:'#000',points:[[0,1],[1,NaN],[2,3]]}],xLabel:'x&y',yLabel:'q'});
 assert.ok(svg.includes('&lt;a&gt;')&&svg.includes('x&amp;y')&&!svg.includes('NaN'));
 assert.equal(calcPanelLineChart({series:[{label:'a',color:'#000',points:[]}],xLabel:'x',yLabel:'y'}),'');
});
test('Fuel-rod calc, bundle fields, workspace acceptance and English zero-Cyrillic check',()=>{
 const fr=CH_CALCS['fuel-rod'].run(calcPanelValues(CH_PANEL,'fuel-rod',defaults));
 assert.equal((fr.svg.match(/<path /g)||[]).length,4);assert.ok(fr.table.rows.length>=15);
 assert.ok(!calcPanelVisible(CH_PANEL,'channel',{...defaults,geometry:'triangular'}).includes('D'));
 assert.ok(calcPanelVisible(CH_PANEL,'channel',{...defaults,geometry:'triangular'}).includes('pitch'));
 assert.ok(!calcPanelVisible(CH_PANEL,'channel',{...defaults,gridCount:'0'}).includes('gridK'));
 assert.ok(calcPanelVisible(CH_PANEL,'channel',{...defaults,gridCount:'12'}).includes('gridK'));
 const inputs=Object.fromEntries(Object.values(CH_FIELDS).map(([id,,,opts])=>['ch-'+id,opts?opts[0][0]:'1']));
 for(const calc of Object.keys(CH_CALCS))assert.equal(readWorkspace({active:'channel',panels:{channel:{inputs:{...inputs,'ch-calc':calc},calculated:true}}}).panels.channel.inputs['ch-calc'],calc);
 const enTr=createTranslator(catalogs,'en');
 for(const calc of Object.keys(CH_CALCS)){
  const r=CH_CALCS[calc].run(calcPanelValues(CH_PANEL,calc,defaults),(k,p)=>enTr.t(k,p));
  const texts=[...r.rows.flatMap(([k,v,u])=>[enTr.t(k),typeof v==='string'?enTr.t(v):'',u?enTr.text(u):'']),...r.notes.map(n=>enTr.t(n)),r.svg||''];
  for(const s of texts)assert.doesNotMatch(s,/[а-яіїєґ]{3,}/i,calc+': '+s);
 }
 for(const [calc,spec] of Object.entries(CH_CALCS)){
  for(const pr of spec.presets||[]){
   for(const l of ['uk','en'])assert.ok(catalogs[l][pr.label],l+' '+pr.label);
   assert.doesNotMatch(enTr.t(pr.label),/[а-яіїєґ]{3,}/i,pr.label);
   const raw={...defaults,...Object.fromEntries(Object.entries(pr.values).map(([k,v])=>[k,String(v)]))};
   const values=calcPanelValues(CH_PANEL,calc,raw);
   assert.equal(calcPanelCheck(CH_PANEL,calc,values),null,calc+' '+pr.label);
   assert.ok(spec.run(values,(k,p)=>enTr.t(k,p)).rows.length>3,calc+' '+pr.label);
  }
 }
});
test('Coupled-pin UI output and calcPanelDiffRows baseline comparison',()=>{
 const cp=CH_CALCS['coupled-pin'].run(calcPanelValues(CH_PANEL,'coupled-pin',defaults));
 assert.equal((cp.svg.match(/<path /g)||[]).length,3);
 assert.ok(cp.table.rows.length>=15);
 assert.ok(!calcPanelVisible(CH_PANEL,'coupled-pin',{...defaults,shape:'uniform'}).includes('pinLe'));
 assert.ok(calcPanelVisible(CH_PANEL,'coupled-pin',defaults).includes('pinLe'));
 assert.ok(!calcPanelVisible(CH_PANEL,'coupled-pin',{...defaults,gridCount:'0'}).includes('gridK'));
 const base=[['k.a',100,'MW'],['k.b',0,'K'],['k.c',-50,'°C'],['k.str','ok','']];
 const cur=[['k.a',120,'MW'],['k.b',5,'K'],['k.c',-40,'°C'],['k.str','new',''],['k.extra',7,'']];
 const diff=calcPanelDiffRows(cur,base);
 assert.deepEqual(diff[0],{key:'k.a',unit:'MW',base:100,value:120,delta:20,pct:20});
 assert.deepEqual(diff[1],{key:'k.b',unit:'K',base:0,value:5,delta:5,pct:null});
 assert.deepEqual(diff[2],{key:'k.c',unit:'°C',base:-50,value:-40,delta:10,pct:20});
 assert.deepEqual(diff[3],{key:'k.str',unit:'',base:'ok',value:'new',delta:null,pct:null});
 assert.deepEqual(diff[4],{key:'k.extra',unit:'',base:null,value:7,delta:null,pct:null});
});
