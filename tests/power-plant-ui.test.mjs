import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {initialize} from '../src/engine.js';
import {createTranslator} from '../src/i18n.js';
import {PP_PANEL,PP_FIELDS,PP_CALCS} from '../src/power-plant-ui.js';
import {calcPanelValues,calcPanelCheck} from '../src/calc-panel-ui.js';
import {readWorkspace} from '../src/workspace.js';
await initialize(fs.readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));
const catalogs=Object.fromEntries(['uk','en'].map(l=>[l,JSON.parse(fs.readFileSync(new URL(`../src/locales/${l}.json`,import.meta.url),'utf8'))]));
globalThis.uiTranslator=createTranslator(catalogs,'uk');globalThis.parseNumber=(await import('../src/units.js')).parseNumber;
const defaults=Object.fromEntries(Object.entries(PP_FIELDS).map(([k,[,,def,opts]])=>[k,opts?opts[0][0]:String(def)]));
test('Every power-plant calculation runs with defaults; labels exist in both languages',()=>{
 for(const calc of Object.keys(PP_CALCS)){
  const values=calcPanelValues(PP_PANEL,calc,defaults);assert.equal(calcPanelCheck(PP_PANEL,calc,values),null,calc);
  const r=PP_CALCS[calc].run(values);assert.ok(r.rows.length>3,calc);
  for(const [k,v] of r.rows){for(const l of ['uk','en'])assert.ok(catalogs[l][k],l+' '+k);assert.ok(v==null||typeof v==='string'&&catalogs.en[v]||Number.isFinite(v),calc+' '+k+' '+v);}
  for(const n of r.notes)assert.ok(catalogs.en[n],n);
  for(const key of ['calc.','formula.'])assert.ok(catalogs.en['pp.'+key+calc],calc);
  if(r.svg)assert.match(r.svg,/^<svg/);
 }
 for(const [id,, ,opts] of Object.values(PP_FIELDS)){for(const l of ['uk','en'])assert.ok(catalogs[l]['pp.f.'+id],id);for(const [,label] of opts||[])assert.ok(catalogs.en[label],label);}
});
test('Workspace accepts every power-plant field and calculation',()=>{
 const inputs=Object.fromEntries(Object.values(PP_FIELDS).map(([id,, ,opts])=>['pp-'+id,opts?opts[0][0]:'1']));
 for(const calc of Object.keys(PP_CALCS))assert.equal(readWorkspace({active:'power-plant',panels:{'power-plant':{inputs:{...inputs,'pp-calc':calc},calculated:true}}}).panels['power-plant'].inputs['pp-calc'],calc);
});
test('Thermal schemes include schematic SVG, h–s extraSvg, exergy table and zero EN Cyrillic',()=>{
 const enTr=createTranslator(catalogs,'en');
 for(const calc of ['k1000','k220','k1000_1500','ap1000','k300']){
  const r=PP_CALCS[calc].run(calcPanelValues(PP_PANEL,calc,defaults),(k,p)=>enTr.t(k,p));
  assert.match(r.svg,/^<svg[^>]+viewBox/);
  assert.equal(r.extraSvgs.length,2);
  for(const extra of r.extraSvgs){assert.match(extra.svg,/^<svg[^>]+viewBox/);assert.doesNotMatch(extra.svg,/[а-яіїєґ]{3,}/i,calc+' '+extra.suffix+': '+extra.svg);assert.doesNotMatch(enTr.t(extra.title),/[а-яіїєґ]{3,}/i,calc+' '+extra.title);}
  assert.equal(r.extraTables.length,1);assert.ok(r.extraTables[0].rows.length>=8);
  for(const text of [r.svg,enTr.t(r.extraTables[0].title),...r.extraTables[0].rows.map(([k])=>enTr.t(k)),...r.rows.map(([k])=>enTr.t(k))])assert.doesNotMatch(text,/[а-яіїєґ]{3,}/i,calc+': '+text);
 }
});
test('Stage 3 nuclear safety and chemistry panels render SVGs with zero EN Cyrillic',()=>{
 const enTr=createTranslator(catalogs,'en');
 for(const calc of ['decay-heat','pressurizer','water-chemistry','xenon','natural-circ','hph-design','containment','hydroaccum','samarium']){
  const r=PP_CALCS[calc].run(calcPanelValues(PP_PANEL,calc,defaults),(k,p)=>enTr.t(k,p));
  assert.match(r.svg,/^<svg[^>]+viewBox/);
  for(const text of [r.svg,...r.rows.map(([k])=>enTr.t(k)),...r.notes.map(n=>enTr.t(n))])assert.doesNotMatch(text,/[а-яіїєґ]{3,}/i,calc+': '+text);
 }
});
test('All power-plant reactor presets translate, validate and run cleanly',()=>{
 const enTr=createTranslator(catalogs,'en');
 for(const [calc,spec] of Object.entries(PP_CALCS)){
  for(const pr of spec.presets||[]){
   for(const l of ['uk','en'])assert.ok(catalogs[l][pr.label],l+' '+pr.label);
   assert.doesNotMatch(enTr.t(pr.label),/[а-яіїєґ]{3,}/i,pr.label);
   const raw={...defaults,...Object.fromEntries(Object.entries(pr.values).map(([k,v])=>[k,String(v)]))};
   const values=calcPanelValues(PP_PANEL,calc,raw);
   assert.equal(calcPanelCheck(PP_PANEL,calc,values),null,calc+' '+pr.label);
   assert.ok(spec.run(values,(k,p)=>enTr.t(k,p)).rows.length>3,calc+' '+pr.label);
  }
 }
});
