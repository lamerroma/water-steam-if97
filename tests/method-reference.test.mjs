import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {METHOD_REFERENCES,METHOD_SOURCE_LINKS,METHOD_UNVERIFIED,methodReference} from '../src/method-reference.js';
import {TOOL_CATALOG} from '../src/tool-catalog.js';
import {STEAM_SYS_CALCS,STEAM_SYS_FIELDS} from '../src/steam-system-ui.js';
import {PP_CALCS} from '../src/power-plant-ui.js';
import {CH_CALCS} from '../src/channel-th-ui.js';
const catalogs=['uk','en'].map(l=>JSON.parse(readFileSync(new URL(`../src/locales/${l}.json`,import.meta.url),'utf8')));
const text=(key)=>{for(const catalog of catalogs)assert.ok(catalog[key]?.trim(),key);assert.doesNotMatch(catalogs[1][key],/[а-яіїєґ]/i,key);};
const steam=Object.keys(STEAM_SYS_CALCS).flatMap(id=>id==='condensate-load'?STEAM_SYS_FIELDS.loadKind[3].map(([kind])=>id+'.'+kind):[id]);
test('Every calculation of the panels has a formula, limits and sources in both languages',()=>{
 for(const [tool,prefix,calcs] of [['steam-system','steam',steam],['power-plant','pp',Object.keys(PP_CALCS)],['channel','ch',Object.keys(CH_CALCS)]]){
  assert.deepEqual(Object.keys(METHOD_REFERENCES[tool]).sort(),[...calcs].sort());
  for(const calc of calcs){const reference=methodReference(tool,calc);assert.ok(reference.sources.length,calc);text(reference.key+'.limits');text(prefix+'.formula.'+calc.replace('condensate-load.','load.'));}
 }
});
test('Every other calculating tool has a formula, limits and sources',()=>{
 const workflow=['help','projects','study','research'];
 for(const tool of Object.keys(TOOL_CATALOG)){
  if(workflow.includes(tool)){assert.equal(methodReference(tool),null);continue;}
  if(!Array.isArray(METHOD_REFERENCES[tool])){assert.ok(METHOD_REFERENCES[tool],tool);assert.equal(methodReference(tool),null);continue;}
  const reference=methodReference(tool);assert.ok(reference.sources.length,tool);text(reference.key+'.formula');text(`tool.${tool}.limits`);
 }
});
test('Sources are named in both languages, link over http(s) and none is unused',()=>{
 const used=new Set(Object.values(METHOD_REFERENCES).flatMap(entry=>Array.isArray(entry)?entry:Object.values(entry).flat()));
 for(const id of used)text('ref.src.'+id);for(const id of METHOD_UNVERIFIED)assert.ok(used.has(id),id);
 for(const key of Object.keys(catalogs[0]))if(key.startsWith('ref.src.'))assert.ok(used.has(key.slice(8)),key);
 for(const url of Object.values(METHOD_SOURCE_LINKS))assert.match(url,/^https?:\/\//);
 assert.equal(methodReference('power-plant','constructor'),null);assert.equal(methodReference('unknown'),null);
});
