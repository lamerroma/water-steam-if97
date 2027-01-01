import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calcCardParse,calcCardEvaluate,calcCardMath,calcCardHTML,calcCardLimitState,calcCardNumber} from '../src/calc-card.js';
import {CALC_CARDS,calcCardFor,calcCardValues as cardValues,CARD_K33160,CARD_PGV1000M} from '../src/calc-card-data.js';
import {PP_PANEL,PP_CALCS} from '../src/power-plant-spec.js';
import {CH_PANEL,CH_CALCS} from '../src/channel-th-spec.js';
import {CARD_ANS_CURVE} from '../src/calc-card-nuclear.js';
import {ppnDecayFraction} from '../src/pp-nuclear.js';
import {initialize,calculate} from '../src/engine.js';
import {createTranslator} from '../src/i18n.js';

await initialize(readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));
const catalogs=Object.fromEntries(['uk','en'].map(l=>[l,JSON.parse(readFileSync(new URL(`../src/locales/${l}.json`,import.meta.url),'utf8'))]));
const panels={'power-plant':PP_PANEL,channel:CH_PANEL};
const cards=Object.entries(CALC_CARDS).flatMap(([a,list])=>Object.entries(list).map(([c,card])=>({a,c,card,cfg:panels[a]})));
const base=(cfg,c)=>Object.fromEntries(cfg.calcs[c].fields.map(k=>[k,cfg.fields[k][2]]));
// A choice left out means its first option, as on the panel.
const input=(cfg,c,change={})=>({...base(cfg,c),...Object.fromEntries(cfg.calcs[c].fields.filter(k=>cfg.fields[k][3]).map(k=>[k,cfg.fields[k][3][0][0]])),...change});
// The same point is used by several tests; the channel models are slow enough to keep it.
const known=new Map(),calcCardValues=(card,inputs)=>{const key=cards.findIndex(x=>x.card===card)+JSON.stringify(inputs);if(!known.has(key))known.set(key,cardValues(card,inputs));return known.get(key);};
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
 nozzle:[{},{p1:1.5},{p0:6,t0:276,p1:4.5,c0:80},{p0:.5,t0:160,p1:.1,phi:.95,mu:.98},{p1:7}],
 stage:[{},{reaction:.5,c0:60,alpha1:20,d:1.4},{reaction:0,psi:.88},{n:1500,d:1.2,reaction:.2}],
 baumann:[{},{a:0},{a:1.2,steps:12,eta:.8},{p0:5.9,t0:275,pk:.004}],
 hrsg:[{},{approach:0,pinch:15},{ps:4,ts:450,gasT:520,cpGas:1.07}],
 combined:[{},{ratio:12,tit:1100,ps:5,ts:480},{approach:0,tamb:30,etaPump:.7}],
 'heating-graph':[{},{tau1:130,toDesign:-25,nRad:.3},{tBreak:30},{toStart:10,tau1:95}],
 'chp-turbine':[{},{gt:0},{pt:.25,tsup:120,gt:80,etaLP:.7}],
 'cooling-tower':[{},{ct1:36,ct2:26,cta:20,cphi:70},{cpa:.095,ctG:1200}],
 'hph-design':[{},...PP_CALCS['hph-design'].presets.map(p=>p.values),{hphTtd:2,hphDca:12}],
 k1000:[{},{kpsep:.6,ktrh:240,kpk:.006,kdpx:3},{kx0:1,kN:800}],k220:[{},{v2psep:.25,v2trh:230},{v2N:150,kttd:5}],k1000_1500:[{},{m1psep:1.35},{m1psep:.9,m1trh:240},{m1psep:2},{m1psep:.63}],ap1000:[{},{apsep:.7},{apsep:2,atrh:240},{apk:.007}],k300:[{},{fprh:3.6,ftrh:530},{fpk:.006,fttd:5,fN:250}],
 samarium:[{},{smPfinal:50},{smPfinal:100},{smPfinal:110},{smPhi0:1e14}],
 'two-phase':[{},{p:2,G:150,D:8,x:.03,roughness:.05},{p:1,G:60,D:10,x:.004},{x:0},{x:1},{p:15,G:3000,x:.7},{p:1,G:40,D:4,x:.9}],
 chf:[{},{p:15.7,G:3500,D:10.6,x:.05,q:600},{p:7,G:200,D:8,x:.6},{p:10,G:2500,x:-.05},{x:.95}],
 channel:[{},...CH_CALCS.channel.presets.map(p=>p.values),{shape:'uniform'},{tin:150,qAvg:100,G:3000},{boilingMethod:'thom',subcooledVoid:'saha-zuber-levy',G:900,tin:200,qAvg:400},{boilingMethod:'thom',tin:265,qAvg:300},{gridCount:8,chfMethod:'w3',geometry:'square'}],
 'fuel-rod':[{},...CH_CALCS['fuel-rod'].presets.map(p=>p.values),{dHole:2.3,qLinear:30,densityTD:92}],
 'coupled-pin':[{},...CH_CALCS['coupled-pin'].presets.map(p=>p.values),{shape:'uniform',boilingMethod:'thom'},{pinP:7,pinTin:270,pinG:1500,boilingMethod:'thom'},{pinQavg:1300,pinG:2500}],
 'critical-flow':[{},...CH_CALCS['critical-flow'].presets.map(p=>p.values),{cfP0:2,cfT0:100,cfArea:0},{cfInlet:'two-phase',cfX0:0},{cfInlet:'two-phase',cfX0:1,cfP0:5},{cfInlet:'two-phase',cfX0:.4,cfP0:12}]};
// Values which the model finds by a numerical search with its own stopping criterion.
const searched={'heating-graph':{tb:1e-7},'decay-heat':{tb:1e-5,tu:1e-5,G:1e-8},pressurizer:{pe:1e-5},xenon:{tm:1e-5},'natural-circ':{G:1e-5},containment:{U:1e-6}};

test('expressions: precedence, powers, unary minus, errors',()=>{
 const ev=(s,v={})=>calcCardEvaluate(calcCardParse(s),v);
 assert.equal(ev('2+3*4'),14);assert.equal(ev('2^3^2'),512);assert.equal(ev('10-4-3'),3);assert.equal(ev('8/4/2'),1);assert.equal(ev('-a^2',{a:3}),-9);near(ev('exp(ln(a))',{a:5}),5,1e-12,'exp ln');
 for(const bad of ['2+','(1','a $ b','f(',''])assert.throws(()=>calcCardParse(bad),undefined,bad);
 assert.throws(()=>ev('x'),/Unknown card symbol/);assert.throws(()=>ev('foo(1)'),/Unknown card function/);
});
test('every displayed formula gives the value of the calculation model',()=>{
 for(const {c,card,cfg} of cards)for(const change of variants[c]){
  const v=calcCardValues(card,input(cfg,c,change));let checked=0;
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
 nozzle:[['hs','pp.r.h0star',1],['e','pp.r.ratio',1],['gc','pp.r.gCrit',1],['c1','pp.r.c1',1],['M','pp.r.mach',1],['dh','pp.r.lossNozzle',1]],
 stage:[['H','pp.r.H0',1],['u','pp.r.u',1],['w1','pp.r.w1',1],['b2','pp.r.beta2',1],['c2','pp.r.c2',1],['L','pp.r.work',1],['e','pp.r.etaU',1],['l3','pp.r.lossLeaving',1],['xo','pp.r.uRatioOpt',1]],
 baumann:[['H','pp.r.Hs',1],['hk','pp.r.hk',1],['ew','pp.r.etaWet',1],['ed','pp.r.etaDry',1]],
 hrsg:[['D','pp.r.steamFlow',1],['Q','pp.r.Qhrsg',1e-3],['tx','pp.r.stackT',1],['e','pp.r.etaHrsg',1]],
 combined:[['Ng','pp.r.Ngt',1e-3],['eg','pp.r.etaGT',1],['Ns','pp.r.Nst',1e-3],['D','pp.r.steamFlow',1],['N','pp.r.Ncc',1e-3],['n','pp.r.etaCC',1],['Qk','pp.r.condenserQ',1e-3]],
 'heating-graph':[['dt','pp.r.dtRad',1],['u','pp.r.mixing',1],['ob','pp.r.toBreak',1]],
 'chp-turbine':[['N','pp.r.Ne',1e-3],['Qt','pp.r.Qt',1e-3],['W','pp.r.W',1],['Gn','pp.r.Gnet',1],['ep','pp.r.etaEPhys',1],['K','pp.r.utilization',1]],
 'cooling-tower':[['M','pp.r.merkel',1],['tw','pp.r.twb',1],['E','pp.r.evaporation',1],['eE','pp.r.evaporationShare',100],['Q','pp.r.Qtower',1e-3]],
 'hph-design':[['Q','pp.r.hphQ',1e-3],['D','pp.r.hphDs',1],['Fa','pp.r.hphAds',1],['Fb','pp.r.hphAcond',1],['Fc','pp.r.hphAdc',1],['F','pp.r.hphAtot',1]],
 ...Object.fromEntries(['k1000','k220','k1000_1500','ap1000','k300'].map(c=>[c,[['e','pp.r.etaScheme',1],['D','pp.r.D0',1],['Q','pp.r.Qscheme',1e-3],['l','pp.r.netWork',1],['tfw','pp.r.tfwScheme',1]]])),
 samarium:[['r0','pp.r.smRho0',1],['ri','pp.r.smRhoInf',1],['rm','pp.r.smRhoMax',1],['dr','pp.r.smDeltaMax',1],['t9','pp.r.smT90',1/3600]],
 'two-phase':[['aH','ch.r.alpha.homogeneous',1],['aZ','ch.r.alpha.zivi',1],['aS','ch.r.alpha.smith',1],['aC','ch.r.alpha.chisholm',1],['rm','ch.r.rhoMix',1],['ri','ch.r.rhoMomentum',1],['pH','ch.r.dpdz.homogeneous',1],['pL','ch.r.dpdz.lockhart-martinelli',1],['pF','ch.r.dpdz.friedel',1],['phF','ch.r.phi2.friedel',1],['X','ch.r.X',1]],
 chf:[['q1','ch.r.biasi1',1],['q2','ch.r.biasi2',1],['qB','ch.r.qchf',1],['nB','ch.r.dnbr',1],['qO','ch.r.okb',1],['nO','ch.r.dnbrOkb',1],['qW','ch.r.w3',1],['nW','ch.r.dnbrW3',1],['qZ','ch.r.zuber',1]],
 channel:[['A','ch.r.flowArea',1e6],['dh','ch.r.Dh',1e3],['Q','ch.r.power',1],['m','ch.r.massFlow',1],['kz','ch.r.peaking',1],['qm','ch.r.qMax',1],['xo','ch.r.xOut',1],['tw','ch.r.maxTw',1],['DN','ch.r.minDNBR',1],['zm','ch.r.zMin',1],['pf','ch.r.dpFric',1],['pa','ch.r.dpAcc',1],['pg','ch.r.dpGrav',1],['pt','ch.r.dpTotal',1]],
 'fuel-rod':[['q','ch.r.qFluxOuter',1],['qv','ch.r.qVol',1],['tco','ch.r.Tco',1],['tci','ch.r.Tci',1],['tfo','ch.r.Tfo',1],['tm','ch.r.Tmax',1],['lc','ch.r.kCladAvg',1],['lf','ch.r.kFuelAvg',1],['mm','ch.r.meltingMargin',1]],
 'coupled-pin':[['dh','ch.r.Dh',1e3],['m','ch.r.massFlow',1],['kz','ch.r.peaking',1],['xo','ch.r.xOut',1],['tm','ch.r.maxTfuel',1],['zf','ch.r.zMaxTfuel',1],['mm','ch.r.meltingMargin',1],['DN','ch.r.minDNBR',1]],
 'critical-flow':[['h0','ch.r.h0',1],['GH','ch.r.hemG',1],['pH','ch.r.hemP',1],['mH','ch.r.hemM',1],['GM','ch.r.moodyG',1],['GF','ch.r.hfG',1],['pF','ch.r.hfP',1],['N','ch.r.hfN',1],['mF','ch.r.hfM',1]]};
 for(const {c,card,cfg} of cards){const given=input(cfg,c),rows=Object.fromEntries(cfg.calcs[c].run(given).rows),v=calcCardValues(card,given);for(const [sym,key,k] of map[c])near(v[sym]*k,rows[key],1e-10,key);}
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
   const html=calcCardHTML(card,{translate:t,unitText,locale:tr.numberLocale,values:change&&calcCardValues(card,input(cfg,c,change))}),text=html.replace(/<[^>]+>/g,' ');
   assert.doesNotMatch(text,/\b(?:card|pp|ch|ux)\.[a-z]/i,c+' '+language);assert.doesNotMatch(text,/NaN|undefined|Infinity|\[object/,c);
   if(language==='en')assert.equal(text.match(/.{0,30}[а-яіїєґ].{0,20}/i)?.[0],undefined,c);
   for(const tag of ['math','mrow','mfrac','msup','msub','msqrt','table','details','ul','ol','li'])assert.equal((html.match(new RegExp(`<${tag}[ >]`,'g'))||[]).length,(html.match(new RegExp(`</${tag}>`,'g'))||[]).length,c+' '+tag);
   if(!change)assert.doesNotMatch(html,/<math[^>]*>(?:(?!<\/math>).)*<mtext>—/);
  }
 }
});
test('a negative result has no parentheses, a negative operand has',()=>{
 const card=CALC_CARDS['power-plant'],show=(c,x)=>calcCardHTML(card[c],{translate:createTranslator(catalogs,'uk').t,values:calcCardValues(card[c],{...base(PP_PANEL,c),...x})});
 assert.match(show('hydroaccum',{}),/<mo>=<\/mo><mn>-43,8/);assert.match(show('pressurizer',{pzrDv:-4}),/<mo>\(<\/mo><mn>-4<\/mn><mo>\)<\/mo>/);
});
test('every calculation of both panels has a card',()=>{
 for(const [action,cfg] of Object.entries(panels))assert.deepEqual(Object.keys(cfg.calcs).filter(c=>!calcCardFor(action,c)),[],action);
});
test('thermal schemes reproduce published extraction temperatures, feedwater and steam flow',()=>{
 const load=c=>{const card=CALC_CARDS['power-plant'][c];return {card,v:calcCardValues(card,input(PP_PANEL,c))};};
 for(const c of ['k1000','k220','k1000_1500','ap1000','k300']){
  const {card,v}=load(c);
  for(const r of card.compare.rows){
   const now=r.now(v),[key]=Array.isArray(r.label)?r.label:[r.label],[lo,hi]=Array.isArray(r.ref)?r.ref:[r.ref,r.ref];
   // The 230 °C of К-300-240-3 is off the expansion line of its neighbours (see the card note).
   if(c==='k300'&&r.ref===230)continue;
   if(key==='card.sch.c.t')assert.ok(Math.abs(now-r.ref)<=10.5,`${c} t ${now} ${r.ref}`);
   if(key==='pp.r.tfwScheme')assert.ok(now>=lo-4&&now<=hi+4,`${c} tfw ${now}`);
   if(key==='card.sch.c.y'||key==='card.sch.c.yx')assert.ok(Math.abs(now-r.ref)<=1.2,`${c} y ${now}`);
   if(key==='pp.r.D0t'||key==='pp.r.Qscheme')assert.ok(Math.abs(now/r.ref-1)<=.1,`${c} ${key} ${now}`);
  }
 }
});
test('number and formula notation',()=>{
 assert.equal(calcCardNumber(9.1266e-5),'9,127·10⁻⁵');assert.equal(calcCardNumber(10.6549),'10,65');assert.equal(calcCardNumber(205443.4).replace(/\s/g,''),'205443');
 assert.match(calcCardMath({type:'sym',name:'q'},{symbols:{q:{m:['q']}}},{translate:k=>k,locale:'en-US',values:{q:10.65493}}),/10\.6549</);assert.equal(calcCardNumber(null),'—');assert.equal(calcCardNumber(.5,'en-US'),'0.5');
 const card={symbols:{m:{m:['μ','l']},q:{m:['q']},k:{m:['kF']},h:{m:['h′']}}},o={translate:k=>k,locale:'en-US'};
 // A number written as a·10ⁿ needs parentheses under a power.
 assert.match(calcCardMath(calcCardParse('m^0.29'),card,{...o,values:{m:9e-5}}),/<msup><mrow><mo>\(<\/mo>/);
 assert.match(calcCardMath(calcCardParse('(2*q)^0.5'),card,o),/^<msqrt>.*<\/msqrt>$/);assert.match(calcCardMath(calcCardParse('q^0.5'),card,o),/^<msup>/);
 assert.doesNotMatch(calcCardMath(calcCardParse('exp(-(q/6.2))'),card,o),/mfrac/);
 assert.match(calcCardMath(calcCardParse('h'),card,o),/<msup><mi>h<\/mi><mo>′/);assert.match(calcCardMath(calcCardParse('k'),card,o),/<mi>k<\/mi><mi>F<\/mi>/);
});
test('card definitions: known symbols only, every symbol used, presets and sources',()=>{
 for(const {a,c,card,cfg} of cards){
  const used=new Set();
  const walk=n=>{if(!n||typeof n!=='object')return;if(n.type==='sym'){assert.ok(card.symbols[n.name],c+' '+n.name);used.add(n.name);}walk(n.a);walk(n.b);};
  // A symbol of a conditional step has a value in the variant that needs it.
  const all=variants[c].map(x=>calcCardValues(card,input(cfg,c,x)));
  for(const s of card.steps){used.add(s.sym);walk(calcCardParse(s.expr));}
  assert.deepEqual(Object.keys(card.symbols).filter(k=>!used.has(k)&&!card.symbols[k].info),[],c);for(const k of Object.keys(card.symbols))assert.ok(all.some(x=>Number.isFinite(x[k])),c+' '+k);
  for(const x of all)for(const s of card.steps){if(s.when&&!s.when(x))continue;const need=n=>{if(!n)return;if(n.type==='sym')assert.ok(Number.isFinite(x[n.name]),`${c} ${s.sym}: ${n.name}`);need(n.a);need(n.b);};need(calcCardParse(s.expr));}
  assert.ok(card.sources.length>=2&&card.assumptions.length>=2);assert.equal(calcCardFor(a,c),card);
 }
 assert.equal(calcCardFor('power-plant','unknown'),null);assert.equal(calcCardFor('steam-system','x'),null);
});
