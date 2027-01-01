import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialize} from '../src/engine.js';
import {parseNumber} from '../src/units.js';
import {createTranslator} from '../src/i18n.js';
import {PP_PANEL} from '../src/power-plant-spec.js';
import {CH_PANEL} from '../src/channel-th-spec.js';
import {STEAM_SYS_FIELDS,STEAM_SYS_CALCS} from '../src/steam-system-spec.js';
import {calcPanelValues} from '../src/calc-panel-core.js';

const root=new URL('../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
await initialize(fs.readFileSync(new URL('vendor/seuif97_bg.wasm',root)));
globalThis.parseNumber=parseNumber;
const catalogs={
 uk:JSON.parse(read('src/locales/uk.json')),
 en:JSON.parse(read('src/locales/en.json'))
};
const RAW_KEY_RE=/\b(?:pp|ch|steam|fn)\.(?:sch|chart|exergy|heater|calc|c|r|u|f|note|preset|type|error)\.[a-zA-Z0-9_]+/g;

function parseHex(hex){
 const h=hex.replace('#','');
 const full=h.length===3?h.split('').map(c=>c+c).join(''):h;
 return {r:parseInt(full.slice(0,2),16),g:parseInt(full.slice(2,4),16),b:parseInt(full.slice(4,6),16)};
}
function relLum({r,g,b}){
 const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};
 return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b);
}
function contrastRatio(fgHex,bgHex){
 const l1=relLum(parseHex(fgHex)),l2=relLum(parseHex(bgHex));
 return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
}

test('calc-panel-ui passes active translator and i18n-ui exposes globals for bundled fallbacks',()=>{
 const panelUi=read('src/calc-panel-ui.js');
 assert.match(panelUi,/cfg\.calcs\[calc\]\.run\(values,\s*uiTranslator\.t\.bind\(uiTranslator\)\)/);
 const i18nUi=read('src/i18n-ui.js');
 assert.match(i18nUi,/globalThis\.uiTranslator\s*=\s*uiTranslator/);
 assert.match(i18nUi,/globalThis\.LOCALIZATION_CATALOGS\s*=\s*LOCALIZATION_CATALOGS/);
});

test('ALL panel SVGs and tables contain zero raw i18n keys, zero EN Cyrillic, and zero NaN/undefined without globalThis.uiTranslator',()=>{
 const prev=globalThis.uiTranslator;
 delete globalThis.uiTranslator;
 try{
  const defaultRaw=cfg=>Object.fromEntries(Object.entries(cfg.fields).map(([k,[,,def,opts]])=>[k,opts?opts[0][0]:String(def)]));
  const STEAM_PANEL={action:'steam-system',fields:STEAM_SYS_FIELDS,calcs:STEAM_SYS_CALCS};
  const allCases=[
   ...Object.keys(PP_PANEL.calcs).map(c=>[PP_PANEL,c]),
   ...Object.keys(CH_PANEL.calcs).map(c=>[CH_PANEL,c]),
   ...Object.keys(STEAM_PANEL.calcs).map(c=>[STEAM_PANEL,c])
  ];
  assert.ok(allCases.length>=35,`Expected >=35 panel calcs, got ${allCases.length}`);
  for(const lang of ['uk','en']){
   const tr=createTranslator(catalogs,lang);
   const t=tr.t.bind(tr);
   for(const [cfg,calc] of allCases){
    const values=calcPanelValues(cfg,calc,defaultRaw(cfg));
    const r=cfg.calcs[calc].run(values,t);
    const svgText=[r.svg||'',...(r.extraSvgs||[]).map(x=>x.svg||'')].join('\n');
    const rowStrings=[
     ...(r.rows||[]).flatMap(([k,v,u])=>[t(k),typeof v==='string'?t(v):String(v??''),u?t(u):'']),
     ...(r.table?.rows||[]).flat().filter(x=>typeof x==='string').map(s=>/^(?:pp|ch|steam)\./.test(s)?t(s):s)
    ].join('\n');
    const combined=svgText+'\n'+rowStrings;
    const leaked=combined.match(RAW_KEY_RE)||[];
    assert.deepEqual(leaked,[],`${lang} ${cfg.action}/${calc} leaked raw keys: ${leaked.join(', ')}`);
    assert.doesNotMatch(svgText,/\b(?:NaN|undefined|Infinity)\b/,`${lang} ${cfg.action}/${calc} SVG contains NaN/undefined/Infinity`);
    if(lang==='en'){
     // Allow Cyrillic only inside deliberate proper-noun abbreviations if any (currently none expected).
     const cyr=svgText.match(/[А-Яа-яІіЇїЄєҐґ]+/g)||[];
     assert.deepEqual(cyr,[],`en ${cfg.action}/${calc} SVG leaked Cyrillic: ${cyr.join(', ')}`);
    }
   }
  }
 }finally{
  if(prev!==undefined)globalThis.uiTranslator=prev;
 }
});

test('styles.css has no dead body.dark descendant selectors and preserves dark contrast & reduced motion',()=>{
 const css=read('src/styles.css');
 assert.doesNotMatch(css,/body\.dark\s+\.(?:ui-task-layout|gray)\b/);
 assert.match(css,/body\.dark\.ui-task-layout\s+\.output-pane\s+h2\s+\.ui-history-title/);
 assert.match(css,/body\.dark\.ui-task-layout\s+\.ui-method-notes\s+summary/);
 assert.match(css,/body\.dark\s+\.compact-constants\s+summary/);
 assert.match(css,/prefers-reduced-motion:\s*reduce/);
 // Verify key dark-mode text colors against dark surfaces (WCAG AA >= 4.5:1)
 assert.ok(contrastRatio('#9cc4f0','#1a283a')>=4.5,'dark summary heading contrast');
 assert.ok(contrastRatio('#9cc4f0','#162130')>=4.5,'dark history title contrast');
 assert.ok(contrastRatio('#e6eef8','#1b2c40')>=4.5,'dark method notes summary contrast');
 assert.ok(contrastRatio('#9eb3cc','#162130')>=4.5,'dark muted text contrast');
});

test('built dist/index.html meets baseline accessibility and icon requirements',()=>{
 const html=read('dist/index.html');
 assert.match(html,/<html lang="uk">/);
 assert.match(html,/<link rel="icon" type="image\/png" href="assets\/icon-192\.png">/);
 assert.match(html,/<a class="skip-link" href="#main-content" data-i18n="a11y\.skipToMain">/);
 assert.match(html,/<main class="desktop" id="main-content" tabindex="-1">/);
 assert.match(html,/<h1 class="sr-only" data-i18n="app\.title">/);
 assert.match(html,/<nav class="site-nav" aria-label="/);
 const tabs=[...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map(m=>m[0]);
 assert.ok(tabs.length>=31);
 for(const tab of tabs){
  const m=tab.match(/aria-controls="([^"]+)"/);
  assert.ok(m,`Tab missing aria-controls: ${tab}`);
  assert.ok(html.includes(`id="${m[1]}"`),`Missing target panel #${m[1]}`);
 }
});

test('file inputs in src carry explicit accessible labels',()=>{
 assert.match(read('src/app.js'),/projectFile\.id='project-import-file';[^;]*;projectFile\.setAttribute\('aria-label'/);
 assert.match(read('src/python-library-recipes-ui.js'),/<input type="file" id="py-recipe-file"[^>]*aria-label=/);
});

test('every unit of panel inputs, results and tables has an English form',()=>{
 const en=createTranslator(catalogs,'en'),units=new Map();
 const add=(unit,where)=>{if(unit)units.set(unit,where);};
 for(const cfg of [PP_PANEL,CH_PANEL])for(const calc of Object.keys(cfg.calcs)){
  for(const k of cfg.calcs[calc].fields)add(cfg.fields[k][1],calc+' '+k);
  const r=cfg.calcs[calc].run(calcPanelValues(cfg,calc,Object.fromEntries(Object.entries(cfg.fields).map(([k,[,,def,opts]])=>[k,opts?opts[0][0]:String(def)]))),en.t);
  for(const [k,,u] of r.rows)add(u,calc+' '+k);
  for(const tbl of [r.table,...(r.extraTables||[])].filter(Boolean))for(const [k,u] of tbl.columns)add(u,calc+' '+k);
 }
 for(const [unit,where] of units){const shown=/^(?:pp|ch)\./.test(unit)?en.t(unit):en.text(unit);assert.doesNotMatch(shown,/[а-яіїєґ]/i,where+': '+unit);}
});

test('panel templates send only their own keys through the panel-scoped text helper',()=>{
 // calcPanelText() resolves keys with the panel prefix; any other key would be shown raw.
 for(const file of fs.readdirSync(new URL('src/',root)).filter(name=>/(?:^calc-panel.*|-ui)\.js$/.test(name))){
  const source=read('src/'+file);if(!/const t=k=>escapeHTML\((?:calcPanelText|steamSysText)/.test(source))continue;
  assert.deepEqual(source.match(/\$\{t\('(?:report|workflow|calculator|calcPanel|share|ux)\.[^']*'\)\}/g)||[],[],file);
 }
});
