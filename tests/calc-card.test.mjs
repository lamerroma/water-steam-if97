import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calcCardParse,calcCardEvaluate,calcCardMath,calcCardHTML,calcCardLimitState,calcCardNumber} from '../src/calc-card.js';
import {CALC_CARDS,calcCardFor,calcCardValues,CARD_K33160,CARD_PGV1000M} from '../src/calc-card-data.js';
import {PP_PANEL} from '../src/power-plant-spec.js';
import {CH_PANEL} from '../src/channel-th-spec.js';
import {CARD_ANS_CURVE} from '../src/calc-card-nuclear.js';
import {ppnDecayFraction} from '../src/pp-nuclear.js';
import {initialize,calculate} from '../src/engine.js';
import {createTranslator} from '../src/i18n.js';

await initialize(readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));
const catalogs=Object.fromEntries(['uk','en'].map(l=>[l,JSON.parse(readFileSync(new URL(`../src/locales/${l}.json`,import.meta.url),'utf8'))]));
const panels={'power-plant':PP_PANEL,channel:CH_PANEL};
const cards=Object.entries(CALC_CARDS).flatMap(([a,list])=>Object.entries(list).map(([c,card])=>({a,c,card,cfg:panels[a]})));
const base=(cfg,c)=>Object.fromEntries(cfg.calcs[c].fields.map(k=>[k,cfg.fields[k][2]]));
const near=(a,b,tol,m)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1e-30,Math.abs(b)),`${m}: ${a} ≠ ${b}`);
// Nearby operating points, so a formula cannot agree with the model by coincidence.
const variants={'steam-generator':[{},CARD_PGV1000M,{t1in:325,tfwsg:164,x2:1,blowdown:0,U:4}],condenser:[{},CARD_K33160,{cD:90,cx:1,tw1:28,ck:2}],boiling:[{},{p:1.5,G:400,D:5,x:.6,q:900},{x:0},{p:13,x:.05}],
 'decay-heat':[{},{dhModel:'way-wigner'},{dhTcool:.001,dhTop:20,dhSf:1.2},{dhTcool:.02,dhT0:60,dhDepth:3},{dhTcool:2000,dhTop:1500,dhP0:1375},{dhDepth:0}],
 pressurizer:[{},{pzrDv:-4},{pzrDv:0},{pzrMode:'temp'},{pzrMode:'temp',pzrT2:300},{pzrP1:12.26,pzrVtot:44,pzrVw1:28,pzrDv:2.5,pzrTspray:267}],
 'water-chemistry':[{},{chMode:'pwr'},{chH3bo3:8,chK:18,chT:280},{chMode:'pwr',chB:0,chLi:2,chT:150}],
 xenon:[{},{xePfinal:50},{xePfinal:100},{xePfinal:120},{xePhi0:2e14,xeSigma:2.6},{xePhi0:1e14,xePfinal:20,xeSfSa:.5}],
 'natural-circ':[{},{ncQ:28,ncP:12.26,ncTcold:267,ncDh:6.5,ncGnom:9800,ncDpNom:.45},{ncQ:900},{ncP:2,ncTcold:150,ncQ:20}],
 containment:[{},{cntQadd:50,cntMspray:300},{cntRh0:0},{cntM1:20,cntQadd:80},{cntVc:30000,cntM1:60,cntT0:45}],
 hydroaccum:[{},{haPrcs:1.5},{haN:1,haTanks:2},{haN:1.4,haPrcs:3,haDline:250,haK:12}],
 samarium:[{},{smPfinal:50},{smPfinal:100},{smPfinal:110},{smPhi0:1e14}]};
// Values which the model finds by a numerical search with its own stopping criterion.
const searched={'decay-heat':{tb:1e-5,tu:1e-5,G:1e-8},pressurizer:{pe:1e-5},xenon:{tm:1e-5},'natural-circ':{G:1e-5},containment:{U:1e-6}};

test('expressions: precedence, powers, unary minus, errors',()=>{
 const ev=(s,v={})=>calcCardEvaluate(calcCardParse(s),v);
 assert.equal(ev('2+3*4'),14);assert.equal(ev('2^3^2'),512);assert.equal(ev('10-4-3'),3);assert.equal(ev('8/4/2'),1);assert.equal(ev('-a^2',{a:3}),-9);near(ev('exp(ln(a))',{a:5}),5,1e-12,'exp ln');
 for(const bad of ['2+','(1','a $ b','f(',''])assert.throws(()=>calcCardParse(bad),undefined,bad);
 assert.throws(()=>ev('x'),/Unknown card symbol/);assert.throws(()=>ev('foo(1)'),/Unknown card function/);
});
test('every displayed formula gives the value of the calculation model',()=>{
 for(const {c,card,cfg} of cards)for(const change of variants[c]){
  const v=calcCardValues(card,{...base(cfg,c),...change});let checked=0;
  for(const s of card.steps){if(s.when&&!s.when(v))continue;near(calcCardEvaluate(calcCardParse(s.expr),v,card.functions),v[s.sym],searched[c]?.[s.sym]||1e-8,`${c} ${JSON.stringify(change)} ${s.sym}`);checked++;}
  assert.ok(checked>=4,c);
 }
});
test('card values agree with the result table of the panel',()=>{
 const map={'steam-generator':[['Q','pp.r.Qsg',1e-3],['D','pp.r.D',1],['Gw','pp.r.Gfw',1],['F','pp.r.area',1],['dP','pp.r.dPinch',1]],condenser:[['pk','pp.r.pkCond',1e3],['ts','pp.r.tsCond',1],['dt','pp.r.dtTerminal',1],['m','pp.r.multiplicity',1]],boiling:[['Re','ch.r.ReLiquid',1],['hDB','ch.r.hDB',1e-3],['tT','ch.r.dT.thom',1],['h','ch.r.hChen',1e-3],['dT','ch.r.dTChen',1],['S','ch.r.chenS',1]],
 'decay-heat':[['P','pp.r.dhPnow',1],['f','pp.r.dhFrac',100],['m','pp.r.dhMwater',1e-3],['Qh','pp.r.dhQboil',1],['tb','pp.r.dhDtBoil',1/3600],['Pb','pp.r.dhPboil',1],['G','pp.r.dhEvap',1],['Qv','pp.r.dhQuncover',1],['tu','pp.r.dhDtUncover',1/3600],['tt','pp.r.dhDtTotal',1/3600]],
 pressurizer:[['dV','pp.r.pzrSurgeV',1],['ps','pp.r.pzrPisen',1],['pe','pp.r.pzrPeq',1],['ms','pp.r.pzrMspray',1],['mc','pp.r.pzrMcond',1]],
 'water-chemistry':[['pH','pp.r.chPht',1],['pn','pp.r.chPhn',1],['dp','pp.r.chDph',1],['pw','pp.r.chPkw',1],['eps','pp.r.chEps',1],['I','pp.r.chIonic',1e3],['g1','pp.r.chGamma1',1]],
 xenon:[['r0','pp.r.xeRho0',1],['rm','pp.r.xeRhoPeak',1],['tm','pp.r.xeTpeak',1/3600]],
 'natural-circ':[['G','pp.r.ncG',1],['n','pp.r.ncFlowPct',1],['Qm','pp.r.ncQmax',1],['Gm','pp.r.ncGmax',1],['pd','pp.r.ncDpDrive',1e-3]],
 containment:[['p','pp.r.cntPtot',1],['pp','pp.r.cntPsteam',1],['pa','pp.r.cntPair',1],['dp','pp.r.cntMargin',1],['ma','pp.r.cntMair',1e-3]],
 hydroaccum:[['pe','pp.r.haPempty',1],['pf','pp.r.haPfinal',1],['dV','pp.r.haVinjOne',1],['m','pp.r.haMinjTot',1e-3],['G0','pp.r.haMdotInit',1],['G','pp.r.haMdotAvg',1],['tau','pp.r.haTblow',1]],
 samarium:[['r0','pp.r.smRho0',1],['ri','pp.r.smRhoInf',1],['rm','pp.r.smRhoMax',1],['dr','pp.r.smDeltaMax',1],['t9','pp.r.smT90',1/3600]]};
 for(const {c,card,cfg} of cards){const input=base(cfg,c),rows=Object.fromEntries(cfg.calcs[c].run(input).rows),v=calcCardValues(card,input);for(const [sym,key,k] of map[c])near(v[sym]*k,rows[key],1e-10,key);}
});
test('nameplate data are reproduced within the stated accuracy',()=>{
 const sg=calcCardValues(CALC_CARDS['power-plant']['steam-generator'],{...base(PP_PANEL,'steam-generator'),...CARD_PGV1000M});
 near(sg.Q/1e3,750,.03,'PGV-1000M power');near(sg.D*3.6,1470,.03,'PGV-1000M steam');assert.ok(sg.F<6115);
 near(CARD_PGV1000M.gprim,21200/3600*calculate('pt',15.7,289+273.15).state.rho,.002,'coolant flow');
 const k=calcCardValues(CALC_CARDS['power-plant'].condenser,{...base(PP_PANEL,'condenser'),...CARD_K33160});near(k.pk*1e3,3.92,.02,'K-33160 pressure');
 near(CARD_K33160.cD,3457/3/3.6,.002,'steam per shell');near(CARD_K33160.cW,169800/3/3600*calculate('pt',.2,288.15).state.rho,.002,'water per shell');
});
test('decay heat: the curve agrees with the tabulated ANS curve, the maximum of xenon with the known limit',()=>{
 for(const [t,f] of CARD_ANS_CURVE)near(ppnDecayFraction('ans51',t,1e30).fp,f,.06,'ANS curve at '+t);
 const card=CALC_CARDS['power-plant'].xenon,v=calcCardValues(card,{...base(PP_PANEL,'xenon'),xePhi0:1e17});near(v.tm/3600,11.3,.02,'xenon maximum for a very large flux');
});
test('expressions: two arguments, lg and pi',()=>{
 const card={symbols:{a:{m:['a']}},functions:{g:{m:['g'],run:(a,b)=>a-b}}};
 assert.equal(calcCardEvaluate(calcCardParse('g(5,a)'),{a:3},card.functions),2);assert.equal(calcCardEvaluate(calcCardParse('lg(100)'),{}),2);assert.equal(calcCardEvaluate(calcCardParse('pi'),{}),Math.PI);
 assert.match(calcCardMath(calcCardParse('g(5,a)*pi'),card,{translate:k=>k,locale:'en-US'}),/<mn>5<\/mn><mo>;<\/mo><mi>a<\/mi>.*<mi>π<\/mi>/);assert.throws(()=>calcCardParse('g(1,2,3)'));
});
test('limits mark values outside the tested range, without values there is no mark',()=>{
 const r={sym:'p',min:1,max:2};assert.equal(calcCardLimitState(r,{p:1}),true);assert.equal(calcCardLimitState(r,{p:2.01}),false);assert.equal(calcCardLimitState(r,null),null);
 assert.equal(calcCardLimitState({sym:'p',min:1},{p:1e9}),true);
 const card=CALC_CARDS.channel.boiling,render=p=>calcCardHTML(card,{translate:createTranslator(catalogs,'uk').t,values:calcCardValues(card,{...base(CH_PANEL,'boiling'),p})});
 assert.match(render(7),/поза межами: 3/);assert.match(render(3),/поза межами: 3/);assert.doesNotMatch(calcCardHTML(card,{translate:createTranslator(catalogs,'uk').t}),/calc-card-badge/);
});
test('both languages: complete texts, no raw keys, balanced markup',()=>{
 for(const language of ['uk','en']){
  const tr=createTranslator(catalogs,language),t=tr.t.bind(tr),unitText=u=>u.startsWith('ch.')||u.startsWith('pp.')?t(u):tr.text(u);
  for(const {c,card,cfg} of cards)for(const change of [null,...variants[c]]){
   const html=calcCardHTML(card,{translate:t,unitText,locale:tr.numberLocale,values:change&&calcCardValues(card,{...base(cfg,c),...change})}),text=html.replace(/<[^>]+>/g,' ');
   assert.doesNotMatch(text,/\b(?:card|pp|ch|ux)\.[a-z]/i,c+' '+language);assert.doesNotMatch(text,/NaN|undefined|Infinity|\[object/,c);
   if(language==='en')assert.equal(text.match(/.{0,30}[а-яіїєґ].{0,20}/i)?.[0],undefined,c);
   for(const tag of ['math','mrow','mfrac','msup','msub','table','details','ul','ol','li'])assert.equal((html.match(new RegExp(`<${tag}[ >]`,'g'))||[]).length,(html.match(new RegExp(`</${tag}>`,'g'))||[]).length,c+' '+tag);
   if(!change)assert.doesNotMatch(html,/<math[^>]*>(?:(?!<\/math>).)*<mtext>—/);
  }
 }
});
test('a negative result has no parentheses, a negative operand has',()=>{
 const card=CALC_CARDS['power-plant'],show=(c,x)=>calcCardHTML(card[c],{translate:createTranslator(catalogs,'uk').t,values:calcCardValues(card[c],{...base(PP_PANEL,c),...x})});
 assert.match(show('hydroaccum',{}),/<mo>=<\/mo><mn>-43,8/);assert.match(show('pressurizer',{pzrDv:-4}),/<mo>\(<\/mo><mn>-4<\/mn><mo>\)<\/mo>/);
});
test('number and formula notation',()=>{
 assert.equal(calcCardNumber(9.1266e-5),'9,127·10⁻⁵');assert.equal(calcCardNumber(10.6549),'10,65');assert.equal(calcCardNumber(205443.4).replace(/\s/g,''),'205443');
 assert.match(calcCardMath({type:'sym',name:'q'},{symbols:{q:{m:['q']}}},{translate:k=>k,locale:'en-US',values:{q:10.65493}}),/10\.6549</);assert.equal(calcCardNumber(null),'—');assert.equal(calcCardNumber(.5,'en-US'),'0.5');
 const card={symbols:{m:{m:['μ','l']},q:{m:['q']},k:{m:['kF']},h:{m:['h′']}}},o={translate:k=>k,locale:'en-US'};
 // A number written as a·10ⁿ needs parentheses under a power.
 assert.match(calcCardMath(calcCardParse('m^0.29'),card,{...o,values:{m:9e-5}}),/<msup><mrow><mo>\(<\/mo>/);
 assert.doesNotMatch(calcCardMath(calcCardParse('exp(-(q/6.2))'),card,o),/mfrac/);
 assert.match(calcCardMath(calcCardParse('h'),card,o),/<msup><mi>h<\/mi><mo>′/);assert.match(calcCardMath(calcCardParse('k'),card,o),/<mi>k<\/mi><mi>F<\/mi>/);
});
test('card definitions: known symbols only, every symbol used, presets and sources',()=>{
 for(const {a,c,card,cfg} of cards){
  const used=new Set();
  const walk=n=>{if(!n||typeof n!=='object')return;if(n.type==='sym'){assert.ok(card.symbols[n.name],c+' '+n.name);used.add(n.name);}walk(n.a);walk(n.b);};
  // A symbol of a conditional step has a value in the variant that needs it.
  const all=variants[c].map(x=>calcCardValues(card,{...base(cfg,c),...x}));
  for(const s of card.steps){used.add(s.sym);walk(calcCardParse(s.expr));}
  assert.deepEqual(Object.keys(card.symbols).filter(k=>!used.has(k)),[],c);for(const k of Object.keys(card.symbols))assert.ok(all.some(x=>Number.isFinite(x[k])),c+' '+k);
  for(const x of all)for(const s of card.steps){if(s.when&&!s.when(x))continue;const need=n=>{if(!n)return;if(n.type==='sym')assert.ok(Number.isFinite(x[n.name]),`${c} ${s.sym}: ${n.name}`);need(n.a);need(n.b);};need(calcCardParse(s.expr));}
  assert.ok(card.sources.length>=2&&card.assumptions.length>=2);assert.equal(calcCardFor(a,c),card);
 }
 assert.equal(calcCardFor('power-plant','nozzle'),null);assert.equal(calcCardFor('steam-system','x'),null);
});
