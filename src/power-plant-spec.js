import {pptNozzle,pptStage,pptStageSweep,pptBaumann} from './pp-turbine.js';
import {PPC_HPH_MODES,ppcHrsg,ppcCombined,ppcSteamGenerator,ppcHphDesign} from './pp-ccgt.js';
import {ppdHeatingGraph,ppdChpTurbine} from './pp-chp.js';
import {ppkCondenser,ppkCoolingTower} from './pp-condenser.js';
import {CARD_PGV1000M,CARD_K33160} from './calc-card-data.js';
import {ppsScheme} from './pp-scheme.js';
import {ppSchemeDiagramSVG,ppExergyChartSVG} from './pp-scheme-svg.js';
import {PPN_DECAY_MODELS,PPN_PZR_MODES,PPN_CHEM_MODES,ppnDecayHeat,ppnPressurizer,ppnWaterChemistry,ppnXenon,ppnNaturalCirc,ppnContainment,ppnHydroAccum,ppnSamarium} from './pp-nuclear.js';
import {calcPanelLineChart} from './calc-panel-core.js';
// Pure (DOM-free) power-plant specification shared by the UI panel and report engine.
// Base units: pressure MPa (abs), temperature °C, mass flow kg/s, length m.
const PP_SPEC_K=273.15;
const ppSpecTr=translate=>typeof translate==='function'?translate:(k,p)=>globalThis.uiTranslator?globalThis.uiTranslator.t(k,p):k;
export const PP_FIELDS={
 p0:['p0','МПа',9,null,'pressure','MPa'],t0:['t0','°C',535,null,'temperature','C'],c0:['c0','м/с',0],
 p1:['p1','МПа',3,null,'pressure','MPa'],m:['m','кг/с',100,null,'mass','kgs'],phi:['phi','',.97],mu:['mu','',.97],
 p2:['p2','МПа',7.5,null,'pressure','MPa'],reaction:['reaction','',.05],alpha1:['alpha1','°',13],d:['d','м',1,null,'length','m'],n:['n','об/хв',3000],psi:['psi','',.92],dBeta:['dBeta','°',3],
 pk:['pk','МПа',.005,null,'pressure','MPa'],eta:['eta','',.85],a:['a','',1],steps:['steps','',40],
 gasFlow:['gasFlow','кг/с',500,null,'mass','kgs'],gasT:['gasT','°C',600,null,'temperature','C'],cpGas:['cpGas','кДж/(кг·K)',1.1],ps:['ps','МПа',8,null,'pressure','MPa'],ts:['ts','°C',540,null,'temperature','C'],tfw:['tfw','°C',60,null,'temperature','C'],
 pinch:['pinch','K',10],approach:['approach','K',5],tamb:['tamb','°C',15,null,'temperature','C'],
 ratio:['ratio','',17],etaC:['etaC','',.88],etaT:['etaT','',.9],tit:['tit','°C',1300,null,'temperature','C'],airFlow:['airFlow','кг/с',500,null,'mass','kgs'],cpAir:['cpAir','кДж/(кг·K)',1.005],kAir:['kAir','',1.4],kGas:['kGas','',1.33],etaST:['etaST','',.88],etaPump:['etaPump','',.8],
 p1sg:['p1sg','МПа',15.7,null,'pressure','MPa'],t1in:['t1in','°C',320,null,'temperature','C'],t1out:['t1out','°C',290,null,'temperature','C'],gprim:['gprim','кг/с',4400,null,'mass','kgs'],p2sg:['p2sg','МПа',6.27,null,'pressure','MPa'],tfwsg:['tfwsg','°C',220,null,'temperature','C'],x2:['x2','',.998],blowdown:['blowdown','%',.5],U:['U','кВт/(м²·K)',5],
 ti:['ti','°C',20],toDesign:['toDesign','°C',-22],tau1:['tau1','°C',150],tau2:['tau2','°C',70],tau3:['tau3','°C',95],nRad:['nRad','',.25],tBreak:['tBreak','°C',70],toStart:['toStart','°C',8],stepT:['stepT','K',2],
 pt:['pt','МПа',.15,null,'pressure','MPa'],gt:['gt','кг/с',50,null,'mass','kgs'],etaHP:['etaHP','',.85],etaLP:['etaLP','',.8],etaEM:['etaEM','',.98],tsup:['tsup','°C',100,null,'temperature','C'],tret:['tret','°C',60,null,'temperature','C'],pnet:['pnet','МПа',1.6,null,'pressure','MPa'],etaB:['etaB','',.92],
 cD:['cD','кг/с',140,null,'mass','kgs'],cx:['cx','',.9],cW:['cW','кг/с',8000,null,'mass','kgs'],tw1:['tw1','°C',15],ck:['ck','кВт/(м²·K)',3],cF:['cF','м²',15000],
 ctL:['ctL','кг/с',1000,null,'mass','kgs'],ct1:['ct1','°C',40],ct2:['ct2','°C',28],ctG:['ctG','кг/с',900,null,'mass','kgs'],cta:['cta','°C',25],cphi:['cphi','%',60],cpa:['cpa','МПа',.101325,null,'pressure','MPa'],
 kp0:['kp0','МПа',5.88,null,'pressure','MPa'],kx0:['kx0','',.995],kpsep:['kpsep','МПа',.54,null,'pressure','MPa'],ktrh:['ktrh','°C',250,null,'temperature','C'],kpk:['kpk','МПа',.004,null,'pressure','MPa'],kN:['kN','МВт',1000],ketaHP:['ketaHP','',.82],ketaLP:['ketaLP','',.85],kttd:['kttd','K',3],kdpx:['kdpx','%',5],kdrh:['kdrh','%',7],
 v2p0:['v2p0','МПа',4.32,null,'pressure','MPa'],v2x0:['v2x0','',.995],v2psep:['v2psep','МПа',.3,null,'pressure','MPa'],v2trh:['v2trh','°C',241,null,'temperature','C'],v2pk:['v2pk','МПа',.0051,null,'pressure','MPa'],v2N:['v2N','МВт',220],v2etaHP:['v2etaHP','',.82],v2etaLP:['v2etaLP','',.85],v2drh:['v2drh','%',10],
 m1p0:['m1p0','МПа',5.88,null,'pressure','MPa'],m1x0:['m1x0','',.995],m1psep:['m1psep','МПа',1.14,null,'pressure','MPa'],m1trh:['m1trh','°C',250,null,'temperature','C'],m1pk:['m1pk','МПа',.0039,null,'pressure','MPa'],m1N:['m1N','МВт',1000],m1etaHP:['m1etaHP','',.84],m1etaLP:['m1etaLP','',.86],m1drh:['m1drh','%',7],
 ap0:['ap0','МПа',5.66,null,'pressure','MPa'],ax0:['ax0','',.9975],apsep:['apsep','МПа',1.1,null,'pressure','MPa'],atrh:['atrh','°C',252,null,'temperature','C'],apk:['apk','МПа',.0045,null,'pressure','MPa'],aN:['aN','МВт',1200],aetaHP:['aetaHP','',.85],aetaLP:['aetaLP','',.87],adrh:['adrh','%',7],
 fp0:['fp0','МПа',23.5,null,'pressure','MPa'],ft0:['ft0','°C',540,null,'temperature','C'],fprh:['fprh','МПа',4,null,'pressure','MPa'],ftrh:['ftrh','°C',540,null,'temperature','C'],fpk:['fpk','МПа',.0034,null,'pressure','MPa'],fN:['fN','МВт',300],fetaHP:['fetaHP','',.84],fetaLP:['fetaLP','',.88],fttd:['fttd','K',3],fdrh:['fdrh','%',8.75],
 dhModel:['dhModel','',null,PPN_DECAY_MODELS.map(v=>[v,'pp.dhModel.'+v])],
 dhP0:['dhP0','МВт',3000],dhTop:['dhTop','діб',365],dhTcool:['dhTcool','год',72],dhSf:['dhSf','',1],
 dhVol:['dhVol','м³',1000],dhT0:['dhT0','°C',40,null,'temperature','C'],dhP:['dhP','МПа',.101325,null,'pressure','MPa'],dhArea:['dhArea','м²',100],dhDepth:['dhDepth','м',5,null,'length','m'],
 pzrP1:['pzrP1','МПа',15.7,null,'pressure','MPa'],pzrVtot:['pzrVtot','м³',79],pzrVw1:['pzrVw1','м³',55],
 pzrMode:['pzrMode','',null,PPN_PZR_MODES.map(v=>[v,'pp.pzrMode.'+v])],
 pzrDv:['pzrDv','м³',4],pzrVloop:['pzrVloop','м³',370],pzrT1:['pzrT1','°C',305,null,'temperature','C'],pzrT2:['pzrT2','°C',315,null,'temperature','C'],pzrTspray:['pzrTspray','°C',290,null,'temperature','C'],
 chMode:['chMode','',null,PPN_CHEM_MODES.map(v=>[v,'pp.chMode.'+v])],
 chP:['chP','МПа',15.7,null,'pressure','MPa'],chT:['chT','°C',300,null,'temperature','C'],
 chH3bo3:['chH3bo3','г/кг',3],chK:['chK','мг/кг',10],chB:['chB','ppm',524],chLi:['chLi','ppm',1.8],
 xePhi0:['xePhi0','pp.u.flux',3e13],xePfinal:['xePfinal','%',0],xeSigma:['xeSigma','pp.u.mbarn',2],xeSfSa:['xeSfSa','',.6],xeMargin:['xeMargin','%',4],xeHours:['xeHours','год',72],
 ncP:['ncP','МПа',15.7,null,'pressure','MPa'],ncTcold:['ncTcold','°C',285,null,'temperature','C'],ncDh:['ncDh','м',7.5,null,'length','m'],ncGnom:['ncGnom','кг/с',17600],ncDpNom:['ncDpNom','МПа',.65,null,'pressure','MPa'],ncQ:['ncQ','МВт',60],
 hphMode:['hphMode','',null,PPC_HPH_MODES.map(v=>[v,'pp.hphMode.'+v])],
 hphPs:['hphPs','МПа',3.9,null,'pressure','MPa'],hphTs:['hphTs','°C',315,null,'temperature','C'],hphXs:['hphXs','',.94],
 hphPfw:['hphPfw','МПа',28,null,'pressure','MPa'],hphGfw:['hphGfw','кг/с',240,null,'mass','kgs'],hphTfwin:['hphTfwin','°C',205,null,'temperature','C'],
 hphTtd:['hphTtd','K',-1.5],hphDca:['hphDca','K',6],hphUds:['hphUds','кВт/(м²·K)',.8],hphUcond:['hphUcond','кВт/(м²·K)',4.2],hphUdc:['hphUdc','кВт/(м²·K)',2.0],
 cntVc:['cntVc','м³',60000],cntM1:['cntM1','т',250],cntP1:['cntP1','МПа',15.7,null,'pressure','MPa'],cntT1:['cntT1','°C',305,null,'temperature','C'],
 cntP0:['cntP0','МПа',.101325,null,'pressure','MPa'],cntT0:['cntT0','°C',30,null,'temperature','C'],cntRh0:['cntRh0','%',50],
 cntQadd:['cntQadd','pp.u.gj',0],cntMspray:['cntMspray','т',0],cntTspray:['cntTspray','°C',40,null,'temperature','C'],cntPdes:['cntPdes','МПа',.5,null,'pressure','MPa'],
 haTanks:['haTanks','',4],haVtot:['haVtot','м³',60],haVw0:['haVw0','м³',50],haP0:['haP0','МПа',5.9,null,'pressure','MPa'],
 haT0:['haT0','°C',55,null,'temperature','C'],haPrcs:['haPrcs','МПа',.4,null,'pressure','MPa'],haN:['haN','',1.2],haDline:['haDline','мм',279,null,'length','mm'],haK:['haK','',25],
 smPhi0:['smPhi0','pp.u.flux',3e13],smPfinal:['smPfinal','%',0],smSigma:['smSigma','pp.u.kbarn',4.1],smSfSa:['smSfSa','',.6],smHours:['smHours','год',240]
};
const ppSpecRow=(k,v,u='')=>['pp.r.'+k,v,u];
const ppSpecQuality=x=>x!=null&&x<1?x:null;
const ppSpecTQ=(hot,cold,hotLabel,coldLabel,t)=>calcPanelLineChart({series:[{label:t(hotLabel),color:'#c0392b',points:hot.map(([q,T])=>[q/1e3,T-PP_SPEC_K])},{label:t(coldLabel),color:'#365e90',points:cold.map(([q,T])=>[q/1e3,T-PP_SPEC_K])}],xLabel:t('pp.chart.Q'),yLabel:t('pp.chart.T'),yFromZero:false});
const ppSpecHrsgRows=h=>[ppSpecRow('Ts',h.Ts-PP_SPEC_K,'°C'),ppSpecRow('steamFlow',h.steamFlow,'кг/с'),ppSpecRow('Qsh',h.Qsh/1e3,'МВт'),ppSpecRow('Qev',h.Qev/1e3,'МВт'),ppSpecRow('Qeco',h.Qeco/1e3,'МВт'),ppSpecRow('Qhrsg',h.Q/1e3,'МВт'),ppSpecRow('TgSh',h.TgSh-PP_SPEC_K,'°C'),ppSpecRow('Tpinch',h.Tpinch-PP_SPEC_K,'°C'),ppSpecRow('stackT',h.stackT-PP_SPEC_K,'°C'),ppSpecRow('approachHot',h.approachHot,'K'),ppSpecRow('etaHrsg',h.efficiency)];
function ppSpecSchemeResult(r,t){
 const kgs=r.D0,rows=[ppSpecRow('etaScheme',r.eta),ppSpecRow('etaExergy',r.exergy.etaEx),ppSpecRow('exergyIn',r.exergy.exIn*kgs/1e3,'МВт'),ppSpecRow('exergyLoss',r.exergy.exLoss*kgs/1e3,'МВт'),
  ppSpecRow('D0',kgs,'кг/с'),ppSpecRow('D0t',kgs*3.6,'т/год'),ppSpecRow('Qscheme',r.Q/1e3,'МВт'),ppSpecRow('netWork',r.net,'кДж/кг'),ppSpecRow('steamRate',3600/r.net,'кг/(кВт·год)'),ppSpecRow('heatRate',3600/r.eta,'кДж/(кВт·год)'),
  ppSpecRow('tfwScheme',r.TfeedOut-PP_SPEC_K,'°C'),ppSpecRow('xExhaust',ppSpecQuality(r.exhaust.x)),ppSpecRow('condFlow',r.condFlow*kgs,'кг/с'),ppSpecRow('pumpWork',r.pumpWork*kgs/1e3,'МВт')];
 if(r.nuclear){
  rows.push(ppSpecRow('msrSteam',r.alphaRh*kgs,'кг/с'));
  if(r.msrStages===2)rows.push(ppSpecRow('msrStage1',r.alphaRh1*kgs,'кг/с'),ppSpecRow('msrStage2',r.alphaRh2*kgs,'кг/с'));
  rows.push(ppSpecRow('sepWater',r.sepWater*kgs,'кг/с'),ppSpecRow('xHpExhaust',ppSpecQuality(r.hpExhaust.x)));
 }
 const label=h=>h.kind==='deaerator'?t('pp.heater.deaerator'):t('pp.heater.'+h.kind,{n:h.name.replace(/\D/g,'')});
 const table={columns:[['pp.c.heater',''],['pp.c.p','МПа'],['pp.c.ph','МПа'],['pp.c.tsat','°C'],['pp.c.tout','°C'],['pp.c.alpha',''],['pp.c.flow','кг/с'],['pp.c.xExt','']],
  rows:r.heaters.map(h=>[label(h),h.p,h.ph,h.sat.T-PP_SPEC_K,h.Tout-PP_SPEC_K,h.alpha,h.alpha*kgs,ppSpecQuality(h.ext.x)])};
 const extraTables=[{title:'pp.exergy.title',columns:[['pp.exergy.component',''],['pp.exergy.loss','МВт'],['pp.exergy.share','%']],
  rows:r.exergy.components.map(c=>['pp.exergy.'+c.id,c.loss*kgs/1e3,c.share*100])}];
 const svg=ppSchemeDiagramSVG(r,t);
 const hsSvg=calcPanelLineChart({series:[{label:t('pp.chart.expansion'),color:'#365e90',points:r.line}],xLabel:t('pp.chart.s'),yLabel:t('pp.chart.h'),yFromZero:false});
 const extraSvgs=[{title:'pp.exergy.chartTitle',suffix:'exergy',svg:ppExergyChartSVG(r,t)},{title:'pp.chart.hsExpansion',suffix:'hs',svg:hsSvg}];
 return {rows,table,extraTables,svg,extraSvgs,notes:[...r.notes,'pp.note.scheme']};
}
export const PP_CALCS={
 nozzle:{group:'turbine',fields:['p0','t0','c0','p1','m','phi','mu'],run:v=>{
  const r=pptNozzle({p0:v.p0,T0:v.t0+PP_SPEC_K,c0:v.c0,p1:v.p1,m:v.m,phi:v.phi,mu:v.mu});
  return {rows:[ppSpecRow('p0star',r.stagnation.p,'МПа'),ppSpecRow('h0star',r.stagnation.h,'кДж/кг'),ppSpecRow('ratio',r.critical.ratio),ppSpecRow('pCrit',r.critical.p,'МПа'),ppSpecRow('tCrit',r.critical.T-PP_SPEC_K,'°C'),ppSpecRow('cCrit',r.critical.c,'м/с'),ppSpecRow('gCrit',r.critical.G,'кг/(м²·с)'),
   ppSpecRow('type',r.converging?'pp.type.converging':'pp.type.laval'),ppSpecRow('throatArea',r.throatArea*1e4,'см²'),ppSpecRow('throatD',r.throatDiameter*1e3,'мм'),ppSpecRow('exitArea',r.exitArea*1e4,'см²'),ppSpecRow('exitD',r.exitDiameter*1e3,'мм'),ppSpecRow('areaRatio',r.areaRatio),
   ppSpecRow('c1t',r.exit.cIdeal,'м/с'),ppSpecRow('c1',r.exit.c,'м/с'),ppSpecRow('mach',r.mach),ppSpecRow('t1',r.exit.T-PP_SPEC_K,'°C'),ppSpecRow('x1',ppSpecQuality(r.exit.x)),ppSpecRow('lossNozzle',r.loss,'кДж/кг')],notes:r.notes};}},
 stage:{group:'turbine',fields:['p0','t0','c0','p2','reaction','alpha1','d','n','phi','psi','dBeta'],run:(v,translate)=>{
  const t=ppSpecTr(translate),input={p0:v.p0,T0:v.t0+PP_SPEC_K,c0:v.c0,p2:v.p2,reaction:v.reaction,alpha1:v.alpha1,d:v.d,n:v.n,phi:v.phi,psi:v.psi,dBeta:v.dBeta},r=pptStage(input);
  const sweep=pptStageSweep(input);
  const svg=calcPanelLineChart({series:[{label:t('pp.chart.etaU'),color:'#365e90',points:sweep},{label:t('pp.chart.design'),color:'#c0392b',dash:true,points:[[r.uRatio,0],[r.uRatio,r.efficiency]]}],xLabel:'u/cf',yLabel:t('pp.chart.etaU')});
  return {rows:[ppSpecRow('H0',r.H0,'кДж/кг'),ppSpecRow('cf',r.cf,'м/с'),ppSpecRow('u',r.u,'м/с'),ppSpecRow('uRatio',r.uRatio),ppSpecRow('uRatioOpt',r.uRatioOpt),ppSpecRow('p1stage',r.p1,'МПа'),
   ppSpecRow('c1',r.c1,'м/с'),ppSpecRow('w1',r.w1,'м/с'),ppSpecRow('beta1',r.beta1,'°'),ppSpecRow('w2',r.w2,'м/с'),ppSpecRow('beta2',r.beta2,'°'),ppSpecRow('c2',r.c2,'м/с'),ppSpecRow('alpha2',r.alpha2,'°'),
   ppSpecRow('lossNozzle',r.lossNozzle,'кДж/кг'),ppSpecRow('lossBlade',r.lossBlade,'кДж/кг'),ppSpecRow('lossLeaving',r.lossLeaving,'кДж/кг'),ppSpecRow('work',r.work,'кДж/кг'),ppSpecRow('etaU',r.efficiency),ppSpecRow('t2',r.exit.T-PP_SPEC_K,'°C'),ppSpecRow('x2',ppSpecQuality(r.exit.x))],svg,notes:r.notes};}},
 baumann:{group:'turbine',fields:['p0','t0','pk','eta','a','steps'],run:(v,translate)=>{
  const t=ppSpecTr(translate),r=pptBaumann({p0:v.p0,T0:v.t0+PP_SPEC_K,pk:v.pk,eta:v.eta,a:v.a,steps:v.steps});
  const svg=calcPanelLineChart({series:[{label:t('pp.chart.baumann'),color:'#365e90',points:r.line},{label:t('pp.chart.dry'),color:'#7f8c8d',dash:true,points:r.dryLine},{label:t('pp.chart.isentrope'),color:'#c0392b',dash:true,points:r.isentrope}],xLabel:t('pp.chart.s'),yLabel:t('pp.chart.h'),yFromZero:false});
  return {rows:[ppSpecRow('Hs',r.Hs,'кДж/кг'),ppSpecRow('workWet',r.work,'кДж/кг'),ppSpecRow('workDry',r.workDry,'кДж/кг'),ppSpecRow('etaWet',r.etaOverall),ppSpecRow('etaDry',r.etaDryOverall),ppSpecRow('hk',r.hk,'кДж/кг'),ppSpecRow('tk',r.Tk-PP_SPEC_K,'°C'),ppSpecRow('xk',ppSpecQuality(r.xk)),ppSpecRow('xks',ppSpecQuality(r.xks))],svg,notes:['pp.note.reheat']};}},
 hrsg:{group:'ccgt',fields:['gasFlow','gasT','cpGas','ps','ts','tfw','pinch','approach','tamb'],run:(v,translate)=>{
  const t=ppSpecTr(translate),h=ppcHrsg({gasFlow:v.gasFlow,gasT:v.gasT+PP_SPEC_K,cpGas:v.cpGas,p:v.ps,steamT:v.ts+PP_SPEC_K,feedT:v.tfw+PP_SPEC_K,pinch:v.pinch,approach:v.approach,ambientT:v.tamb+PP_SPEC_K});
  return {rows:ppSpecHrsgRows(h),svg:ppSpecTQ(h.gas,h.water,'pp.chart.gas','pp.chart.water',t),notes:h.notes};}},
 combined:{group:'ccgt',fields:['tamb','ratio','etaC','etaT','tit','airFlow','cpAir','kAir','cpGas','kGas','ps','ts','pinch','approach','pk','etaST','etaPump'],run:(v,translate)=>{
  const t=ppSpecTr(translate),r=ppcCombined({ambientT:v.tamb+PP_SPEC_K,ratio:v.ratio,etaC:v.etaC,etaT:v.etaT,tit:v.tit+PP_SPEC_K,airFlow:v.airFlow,cpAir:v.cpAir,kAir:v.kAir,cpGas:v.cpGas,kGas:v.kGas,p:v.ps,steamT:v.ts+PP_SPEC_K,pinch:v.pinch,approach:v.approach,pk:v.pk,etaST:v.etaST,etaPump:v.etaPump});
  return {rows:[ppSpecRow('T2',r.T2-PP_SPEC_K,'°C'),ppSpecRow('T4',r.T4-PP_SPEC_K,'°C'),ppSpecRow('Q1',r.Q1/1e3,'МВт'),ppSpecRow('Ngt',r.Ngt/1e3,'МВт'),ppSpecRow('etaGT',r.etaGT),...ppSpecHrsgRows(r.hrsg),ppSpecRow('x2st',ppSpecQuality(r.x2)),ppSpecRow('Nst',r.Nst/1e3,'МВт'),ppSpecRow('etaSteam',r.etaSteam),ppSpecRow('condenserQ',r.condenser/1e3,'МВт'),ppSpecRow('Ncc',r.N/1e3,'МВт'),ppSpecRow('etaCC',r.eta)],
   svg:ppSpecTQ(r.hrsg.gas,r.hrsg.water,'pp.chart.gas','pp.chart.water',t),notes:[...r.notes,'pp.note.airStandard']};}},
 'steam-generator':{group:'ccgt',fields:['p1sg','t1in','t1out','gprim','p2sg','tfwsg','x2','blowdown','U'],presets:[{label:'pp.preset.pgv1000m',values:CARD_PGV1000M}],run:(v,translate)=>{
  const t=ppSpecTr(translate),r=ppcSteamGenerator({p1:v.p1sg,T1in:v.t1in+PP_SPEC_K,T1out:v.t1out+PP_SPEC_K,primaryFlow:v.gprim,p2:v.p2sg,Tfw:v.tfwsg+PP_SPEC_K,x2:v.x2,blowdown:v.blowdown/100,U:v.U});
  return {rows:[ppSpecRow('Qsg',r.Q/1e3,'МВт'),ppSpecRow('D',r.D,'кг/с'),ppSpecRow('Dt',r.D*3.6,'т/год'),ppSpecRow('Gfw',r.Gfw,'кг/с'),ppSpecRow('Ts',r.Ts-PP_SPEC_K,'°C'),ppSpecRow('Tp',r.Tp-PP_SPEC_K,'°C'),ppSpecRow('dHot',r.dHot,'K'),ppSpecRow('dPinch',r.dPinch,'K'),ppSpecRow('dCold',r.dCold,'K'),ppSpecRow('Qeco',r.Qeco/1e3,'МВт'),ppSpecRow('Qev',r.Qev/1e3,'МВт'),ppSpecRow('lmtd',r.lmtd,'K'),ppSpecRow('UA',r.UA/1e3,'МВт/K'),ppSpecRow('area',r.area,'м²')],
   svg:ppSpecTQ(r.primary,r.secondary,'pp.chart.primary','pp.chart.secondary',t),notes:['pp.note.sgSections']};}},
 'heating-graph':{group:'chp',fields:['ti','toDesign','tau1','tau2','tau3','nRad','tBreak','toStart','stepT'],run:(v,translate)=>{
  const t=ppSpecTr(translate),g=ppdHeatingGraph({ti:v.ti,toDesign:v.toDesign,tau1:v.tau1,tau2:v.tau2,tau3:v.tau3,n:v.nRad,tBreak:v.tBreak,toStart:v.toStart,step:v.stepT});
  const svg=calcPanelLineChart({series:[{label:'τ₁',color:'#c0392b',points:g.rows.map(r=>[r.to,r.supply])},{label:'τ₃',color:'#e67e22',dash:true,points:g.rows.map(r=>[r.to,r.tau3])},{label:'τ₂',color:'#365e90',points:g.rows.map(r=>[r.to,r.tau2])}],xLabel:t('pp.chart.outdoor'),yLabel:t('pp.chart.T'),yFromZero:false});
  return {rows:[ppSpecRow('dtRad',g.dt,'K'),ppSpecRow('dTau',g.dTau,'K'),ppSpecRow('theta',g.theta,'K'),ppSpecRow('mixing',g.mixing),ppSpecRow('toBreak',g.toBreak,'°C')],
   table:{columns:[['pp.c.to','°C'],['pp.c.Q',''],['pp.c.tau1','°C'],['pp.c.tau1q','°C'],['pp.c.tau3','°C'],['pp.c.tau2','°C']],rows:g.rows.map(r=>[r.to,r.Q,r.supply,r.tau1,r.tau3,r.tau2])},svg,notes:['pp.note.break']};}},
 'chp-turbine':{group:'chp',fields:['p0','t0','m','pt','gt','pk','etaHP','etaLP','etaEM','tsup','tret','pnet','etaB'],run:v=>{
  const r=ppdChpTurbine({p0:v.p0,T0:v.t0+PP_SPEC_K,G0:v.m,pt:v.pt,Gt:v.gt,pk:v.pk,etaHP:v.etaHP,etaLP:v.etaLP,etaEM:v.etaEM,tSupply:v.tsup+PP_SPEC_K,tReturn:v.tret+PP_SPEC_K,pNet:v.pnet,etaBoiler:v.etaB});
  return {rows:[ppSpecRow('tt',r.Tt-PP_SPEC_K,'°C'),ppSpecRow('xt',ppSpecQuality(r.xt)),ppSpecRow('xk',ppSpecQuality(r.xk)),ppSpecRow('gk',r.Gk,'кг/с'),ppSpecRow('Nhp',r.Nhp/1e3,'МВт'),ppSpecRow('Nlp',r.Nlp/1e3,'МВт'),ppSpecRow('Ne',r.N/1e3,'МВт'),ppSpecRow('Qt',r.Qt/1e3,'МВт'),ppSpecRow('Qk',r.Qk/1e3,'МВт'),
   ppSpecRow('Nt',r.Nt/1e3,'МВт'),ppSpecRow('W',r.W),ppSpecRow('Gnet',r.Gnet,'кг/с'),ppSpecRow('Qfuel',r.Qfuel/1e3,'МВт'),ppSpecRow('etaE',r.etaE),ppSpecRow('etaEPhys',r.etaEPhysical),ppSpecRow('utilization',r.utilization)],notes:r.notes};}},
 condenser:{group:'cooling',fields:['cD','cx','cW','tw1','ck','cF'],presets:[{label:'pp.preset.k33160',values:CARD_K33160}],run:v=>{
  const r=ppkCondenser({D:v.cD,x:v.cx,W:v.cW,tw1:v.tw1,k:v.ck,F:v.cF});
  return {rows:[ppSpecRow('pkCond',r.pk*1e3,'кПа'),ppSpecRow('tsCond',r.ts,'°C'),ppSpecRow('Qcond',r.Q/1e3,'МВт'),ppSpecRow('dtw',r.dtw,'K'),ppSpecRow('tw2',r.tw2,'°C'),ppSpecRow('dtTerminal',r.dt,'K'),ppSpecRow('lmtdCond',r.lmtd,'K'),ppSpecRow('multiplicity',r.m),ppSpecRow('ntu',r.NTU)],notes:['pp.note.condenser']};}},
 'cooling-tower':{group:'cooling',fields:['ctL','ct1','ct2','ctG','cta','cphi','cpa'],run:(v,translate)=>{
  const t=ppSpecTr(translate),r=ppkCoolingTower({L:v.ctL,t1:v.ct1,t2:v.ct2,G:v.ctG,ta:v.cta,phi:v.cphi/100,p:v.cpa});
  const svg=calcPanelLineChart({series:[{label:t('pp.chart.saturated'),color:'#c0392b',points:r.curve},{label:t('pp.chart.airLine'),color:'#365e90',points:r.line}],xLabel:t('pp.chart.waterT'),yLabel:t('pp.chart.hAir'),yFromZero:false});
  return {rows:[ppSpecRow('merkel',r.merkel),ppSpecRow('range',r.range,'K'),ppSpecRow('twb',r.twb,'°C'),ppSpecRow('approachTower',r.approach,'K'),ppSpecRow('ratioLG',r.ratio),ppSpecRow('hin',r.hin,'кДж/кг'),ppSpecRow('hout',r.hout,'кДж/кг'),ppSpecRow('tout',r.tout,'°C'),ppSpecRow('evaporation',r.evaporation,'кг/с'),ppSpecRow('evaporationShare',r.evaporationShare*100,'%'),ppSpecRow('Qtower',r.Q/1e3,'МВт')],svg,notes:['pp.note.merkel']};}},
 k1000:{group:'schemes',fields:['kp0','kx0','kpsep','kdrh','ktrh','kpk','kN','ketaHP','ketaLP','etaEM','etaPump','kttd','kdpx'],run:(v,translate)=>ppSpecSchemeResult(ppsScheme({template:'k1000',p0:v.kp0,x0:v.kx0,pRh:v.kpsep,dpRh:v.kdrh/100,dpExt:v.kdpx/100,Trh:v.ktrh+PP_SPEC_K,pk:v.kpk,power:v.kN*1e3,etaHP:v.ketaHP,etaLP:v.ketaLP,etaEM:v.etaEM,etaPump:v.etaPump,ttd:v.kttd}),ppSpecTr(translate))},
 k220:{group:'schemes',fields:['v2p0','v2x0','v2psep','v2drh','v2trh','v2pk','v2N','v2etaHP','v2etaLP','etaEM','etaPump','kttd','kdpx'],run:(v,translate)=>ppSpecSchemeResult(ppsScheme({template:'k220',p0:v.v2p0,x0:v.v2x0,pRh:v.v2psep,dpRh:v.v2drh/100,dpExt:v.kdpx/100,Trh:v.v2trh+PP_SPEC_K,pk:v.v2pk,power:v.v2N*1e3,etaHP:v.v2etaHP,etaLP:v.v2etaLP,etaEM:v.etaEM,etaPump:v.etaPump,ttd:v.kttd}),ppSpecTr(translate))},
 k1000_1500:{group:'schemes',fields:['m1p0','m1x0','m1psep','m1drh','m1trh','m1pk','m1N','m1etaHP','m1etaLP','etaEM','etaPump','kttd','kdpx'],run:(v,translate)=>ppSpecSchemeResult(ppsScheme({template:'k1000_1500',p0:v.m1p0,x0:v.m1x0,pRh:v.m1psep,dpRh:v.m1drh/100,dpExt:v.kdpx/100,Trh:v.m1trh+PP_SPEC_K,pk:v.m1pk,power:v.m1N*1e3,etaHP:v.m1etaHP,etaLP:v.m1etaLP,etaEM:v.etaEM,etaPump:v.etaPump,ttd:v.kttd}),ppSpecTr(translate))},
 ap1000:{group:'schemes',fields:['ap0','ax0','apsep','adrh','atrh','apk','aN','aetaHP','aetaLP','etaEM','etaPump','kttd','kdpx'],run:(v,translate)=>ppSpecSchemeResult(ppsScheme({template:'ap1000',p0:v.ap0,x0:v.ax0,pRh:v.apsep,dpRh:v.adrh/100,dpExt:v.kdpx/100,Trh:v.atrh+PP_SPEC_K,pk:v.apk,power:v.aN*1e3,etaHP:v.aetaHP,etaLP:v.aetaLP,etaEM:v.etaEM,etaPump:v.etaPump,ttd:v.kttd}),ppSpecTr(translate))},
 k300:{group:'schemes',fields:['fp0','ft0','fprh','fdrh','ftrh','fpk','fN','fetaHP','fetaLP','etaEM','etaPump','fttd','kdpx'],run:(v,translate)=>ppSpecSchemeResult(ppsScheme({template:'k300',p0:v.fp0,T0:v.ft0+PP_SPEC_K,pRh:v.fprh,dpRh:v.fdrh/100,dpExt:v.kdpx/100,Trh:v.ftrh+PP_SPEC_K,pk:v.fpk,power:v.fN*1e3,etaHP:v.fetaHP,etaLP:v.fetaLP,etaEM:v.etaEM,etaPump:v.etaPump,ttd:v.fttd}),ppSpecTr(translate))},
 'decay-heat':{group:'nuclear',fields:['dhModel','dhP0','dhTop','dhTcool','dhSf','dhVol','dhT0','dhP','dhArea','dhDepth'],run:(v,translate)=>{
  const t=ppSpecTr(translate),r=ppnDecayHeat({model:v.dhModel||'ans51',P0:v.dhP0,tOpDays:v.dhTop,tCoolHours:v.dhTcool,safetyFactor:v.dhSf,poolVolume:v.dhVol,poolT0:v.dhT0+PP_SPEC_K,poolP:v.dhP,poolArea:v.dhArea,boilDepth:v.dhDepth});
  const rows=[ppSpecRow('dhPnow',r.Pnow,'МВт'),ppSpecRow('dhFrac',r.fracNow*100,'%'),ppSpecRow('dhTsat',r.Tsat-PP_SPEC_K,'°C'),ppSpecRow('dhMwater',r.mWater/1e3,'т'),
   ppSpecRow('dhQboil',r.QboilMJ,'МДж'),ppSpecRow('dhDtBoil',r.dtBoil==null?null:r.dtBoil/3600,'год'),ppSpecRow('dhPboil',r.Pboil,'МВт'),ppSpecRow('dhEvap',r.evapRateBoil,'кг/с'),
   ppSpecRow('dhQuncover',r.QuncoverMJ,'МДж'),ppSpecRow('dhDtUncover',r.dtUncover==null?null:r.dtUncover/3600,'год'),ppSpecRow('dhDtTotal',r.dtTotal==null?null:r.dtTotal/3600,'год')];
  const table={columns:[['pp.c.tCool','год'],['pp.c.Pdec','МВт'],['pp.c.fracDec','%'],['pp.c.fpShare','%'],['pp.c.actShare','%']],
   rows:r.milestones.map(m=>[m.tHours,m.P,m.frac*100,m.fp*100,m.act*100])};
  const svg=calcPanelLineChart({series:[{label:t('pp.chart.decayP'),color:'#c0392b',points:r.curve}],xLabel:t('pp.chart.tHours'),yLabel:t('pp.chart.powerMW')});
  return {rows,table,svg,notes:r.notes};}},
 pressurizer:{group:'nuclear',fields:['pzrP1','pzrVtot','pzrVw1','pzrMode','pzrDv','pzrVloop','pzrT1','pzrT2','pzrTspray'],
  presets:[
   {label:'pp.preset.pzrVverIn',values:{pzrP1:15.7,pzrVtot:79,pzrVw1:55,pzrMode:'volume',pzrDv:4,pzrTspray:290}},
   {label:'pp.preset.pzrVverOut',values:{pzrP1:15.7,pzrVtot:79,pzrVw1:55,pzrMode:'volume',pzrDv:-4,pzrTspray:290}},
   {label:'pp.preset.pzrVver440',values:{pzrP1:12.26,pzrVtot:44,pzrVw1:28,pzrMode:'volume',pzrDv:2.5,pzrTspray:267}},
   {label:'pp.preset.pzrAp1000',values:{pzrP1:15.51,pzrVtot:59.5,pzrVw1:36,pzrMode:'volume',pzrDv:3,pzrTspray:281}}
  ],
  visible:v=>PP_CALCS.pressurizer.fields.filter(k=>{
   const mode=v.pzrMode||'volume';
   if(k==='pzrDv')return mode==='volume';
   if(['pzrVloop','pzrT1','pzrT2'].includes(k))return mode==='temp';
   return true;
  }),
  run:(v,translate,{rowsOnly=false}={})=>{
   const t=ppSpecTr(translate),r=ppnPressurizer({p1:v.pzrP1,Vtot:v.pzrVtot,Vw1:v.pzrVw1,surgeMode:v.pzrMode||'volume',dV:v.pzrDv,Vloop:v.pzrVloop,Tavg1:v.pzrT1+PP_SPEC_K,Tavg2:v.pzrT2+PP_SPEC_K,Tspray:v.pzrTspray+PP_SPEC_K,profile:!rowsOnly});
   const rows=[ppSpecRow('pzrTsat1',r.Tsat1-PP_SPEC_K,'°C'),ppSpecRow('pzrSurgeV',r.surgeV,'м³'),ppSpecRow('pzrVw2',r.Vw2,'м³'),
    ppSpecRow('pzrPisen',r.pIsen,'МПа'),ppSpecRow('pzrTgIsen',r.TgIsen-PP_SPEC_K,'°C'),ppSpecRow('pzrPeq',r.pEq,'МПа'),ppSpecRow('pzrTeq',r.TEq-PP_SPEC_K,'°C'),
    ppSpecRow('pzrDmSteam',r.dmSteam,'кг'),ppSpecRow('pzrMspray',r.mSpray,'кг'),ppSpecRow('pzrMcond',r.mCondSpray,'кг'),ppSpecRow('pzrQheater',r.Qheater/1e3,'МДж')];
   const svg=calcPanelLineChart({series:[{label:t('pp.chart.pIsen'),color:'#c0392b',dash:true,points:r.curve.map(pt=>[pt.dv,pt.pIsen])},{label:t('pp.chart.pEq'),color:'#365e90',points:r.curve.map(pt=>[pt.dv,pt.pEq])}],xLabel:t('pp.chart.dv'),yLabel:t('pp.chart.pMPa'),yFromZero:false});
   return {rows,svg,notes:r.notes};}},
 'water-chemistry':{group:'nuclear',fields:['chMode','chP','chT','chH3bo3','chK','chB','chLi'],
  presets:[
   {label:'pp.preset.chemBoc',values:{chMode:'vver',chP:15.7,chT:300,chH3bo3:8,chK:18}},
   {label:'pp.preset.chemMoc',values:{chMode:'vver',chP:15.7,chT:300,chH3bo3:3,chK:10}},
   {label:'pp.preset.chemEoc',values:{chMode:'vver',chP:15.7,chT:300,chH3bo3:.2,chK:2}},
   {label:'pp.preset.chemAp1000',values:{chMode:'pwr',chP:15.51,chT:300,chB:524,chLi:1.8}}
  ],
  visible:v=>PP_CALCS['water-chemistry'].fields.filter(k=>{
   const mode=v.chMode||'vver';
   if(k==='chH3bo3'||k==='chK')return mode==='vver';
   if(k==='chB'||k==='chLi')return mode==='pwr';
   return true;
  }),
  run:(v,translate)=>{
   const t=ppSpecTr(translate),r=ppnWaterChemistry({mode:v.chMode||'vver',p:v.chP,T:v.chT+PP_SPEC_K,h3bo3Gkg:v.chH3bo3,kMgkg:v.chK,bPpm:v.chB,liPpm:v.chLi});
   const rows=[ppSpecRow('chPht',r.op.pH),ppSpecRow('chPhn',r.op.pHn),ppSpecRow('chDph',r.op.dpH),ppSpecRow('chPh25',r.ref25?r.ref25.pH:null),
    ppSpecRow('chPkw',r.op.pKw),ppSpecRow('chEps',r.op.eps),ppSpecRow('chPkaB',r.op.pKaB),ppSpecRow('chBppm',r.bPpm,'ppm'),ppSpecRow('chH3bo3',r.h3bo3Gkg,'г/кг'),
    ppSpecRow('chBorate',r.op.borateShare*100,'%'),ppSpecRow('chIonic',r.op.I*1e3,'ммоль/кг'),ppSpecRow('chGamma1',r.op.gamma1)];
   const svg=calcPanelLineChart({series:[{label:'pH_T',color:'#365e90',points:r.curve.map(pt=>[pt.tC,pt.pH])},{label:'pH_n',color:'#7f8c8d',dash:true,points:r.curve.map(pt=>[pt.tC,pt.pHn])}],xLabel:t('pp.chart.tempC'),yLabel:'pH',yFromZero:false});
   return {rows,svg,notes:r.notes};}},
 xenon:{group:'nuclear',fields:['xePhi0','xePfinal','xeSigma','xeSfSa','xeMargin','xeHours'],
  presets:[
   {label:'pp.preset.xeVverScram',values:{xePhi0:3e13,xePfinal:0,xeSigma:2,xeSfSa:.6,xeMargin:4,xeHours:72}},
   {label:'pp.preset.xeVver50',values:{xePhi0:3e13,xePfinal:50,xeSigma:2,xeSfSa:.6,xeMargin:4,xeHours:72}},
   {label:'pp.preset.xeVver440',values:{xePhi0:2.2e13,xePfinal:0,xeSigma:2,xeSfSa:.58,xeMargin:3.5,xeHours:72}}
  ],
  run:(v,translate)=>{
   const t=ppSpecTr(translate),r=ppnXenon({phi0:v.xePhi0,powerFinalPct:v.xePfinal,sigmaXMb:v.xeSigma,sfSa:v.xeSfSa,rhoMarginPct:v.xeMargin,hours:v.xeHours});
   const rows=[ppSpecRow('xeRho0',r.rhoEq0,'%'),ppSpecRow('xeRhoPeak',r.rhoPeakPct,'%'),ppSpecRow('xeTpeak',r.tPeakH,'год'),ppSpecRow('xeRhoInf',r.rhoEq1,'%'),
    ppSpecRow('xeTenter',r.tEnterH,'год'),ppSpecRow('xeTexit',r.tExitH,'год'),ppSpecRow('xeDeadTime',r.deadHours,'год')];
   const table={columns:[['pp.c.tCool','год'],['pp.c.xeRho','%'],['pp.c.xeRelX',''],['pp.c.xeRelI','']],
    rows:r.milestones.map(m=>[m.h,m.rhoPct,m.relX,m.relI])};
   const svg=calcPanelLineChart({series:[{label:t('pp.chart.xeRho'),color:'#c0392b',points:r.curve.map(pt=>[pt.h,pt.rhoPct])},{label:t('pp.chart.xeMargin'),color:'#365e90',dash:true,points:r.curve.map(pt=>[pt.h,pt.margin])}],xLabel:t('pp.chart.tHours'),yLabel:t('pp.chart.xePct')});
   return {rows,table,svg,notes:r.notes};}},
 'natural-circ':{group:'nuclear',fields:['ncP','ncTcold','ncDh','ncGnom','ncDpNom','ncQ'],
  presets:[
   {label:'pp.preset.ncVver1000',values:{ncP:15.7,ncTcold:285,ncDh:7.5,ncGnom:17600,ncDpNom:.65,ncQ:60}},
   {label:'pp.preset.ncVver440',values:{ncP:12.26,ncTcold:267,ncDh:6.5,ncGnom:9800,ncDpNom:.45,ncQ:28}},
   {label:'pp.preset.ncAp1000',values:{ncP:15.51,ncTcold:281,ncDh:8.2,ncGnom:14500,ncDpNom:.7,ncQ:68}}
  ],
  run:(v,translate,{rowsOnly=false}={})=>{
   const t=ppSpecTr(translate),r=ppnNaturalCirc({p:v.ncP,Tcold:v.ncTcold+PP_SPEC_K,dH:v.ncDh,Gnom:v.ncGnom,dpNom:v.ncDpNom,Qcore:v.ncQ,profile:!rowsOnly});
   const rows=[ppSpecRow('ncTsat',r.Tsat-PP_SPEC_K,'°C'),ppSpecRow('ncQmax',r.Qmax,'МВт'),ppSpecRow('ncGmax',r.Gmax,'кг/с'),
    ppSpecRow('ncG',r.op?r.op.G:null,'кг/с'),ppSpecRow('ncFlowPct',r.op?r.op.flowPct:null,'%'),
    ppSpecRow('ncThot',r.op?r.op.Thot-PP_SPEC_K:null,'°C'),ppSpecRow('ncDt',r.op?r.op.dT:null,'K'),
    ppSpecRow('ncSubcool',r.op?r.op.subcooling:null,'K'),ppSpecRow('ncDpDrive',r.op?r.op.dpDrive/1e3:null,'кПа')];
   const table={columns:[['pp.c.ncQ','МВт'],['pp.c.ncG','кг/с'],['pp.c.ncPct','%'],['pp.c.ncThot','°C'],['pp.c.ncSubcool','K']],
    rows:r.tableRows.map(pt=>[pt.Q,pt.G,pt.flowPct,pt.Thot-PP_SPEC_K,pt.subcooling])};
   const svg=calcPanelLineChart({series:[{label:t('pp.chart.ncThot'),color:'#c0392b',points:r.curve.map(pt=>[pt.Q,pt.ThotC])},{label:t('pp.chart.ncTsat'),color:'#365e90',dash:true,points:r.curve.map(pt=>[pt.Q,pt.TsatC])}],xLabel:t('pp.chart.powerMW'),yLabel:t('pp.chart.tempC'),yFromZero:false});
   return {rows,table,svg,notes:r.notes};}},
 'hph-design':{group:'schemes',fields:['hphMode','hphPs','hphTs','hphXs','hphPfw','hphGfw','hphTfwin','hphTtd','hphDca','hphUds','hphUcond','hphUdc'],
  presets:[
   {label:'pp.preset.hphK300',values:{hphMode:'superheated',hphPs:3.9,hphTs:315,hphPfw:28,hphGfw:240,hphTfwin:205,hphTtd:-1.5,hphDca:6,hphUds:.8,hphUcond:4.2,hphUdc:2.0}},
   {label:'pp.preset.hphVver7',values:{hphMode:'wet',hphPs:2.8,hphXs:.94,hphPfw:8.5,hphGfw:770,hphTfwin:200,hphTtd:3,hphDca:10,hphUcond:4.2,hphUdc:2.0}},
   {label:'pp.preset.hphVver6',values:{hphMode:'wet',hphPs:1.8,hphXs:.95,hphPfw:8.5,hphGfw:770,hphTfwin:165,hphTtd:3,hphDca:10,hphUcond:4.0,hphUdc:2.0}}
  ],
  visible:v=>PP_CALCS['hph-design'].fields.filter(k=>{
   const mode=v.hphMode||'superheated';
   if(k==='hphTs'||k==='hphUds')return mode==='superheated';
   if(k==='hphXs')return mode==='wet';
   return true;
  }),
  run:(v,translate)=>{
   const t=ppSpecTr(translate),r=ppcHphDesign({steamMode:v.hphMode||'superheated',pSteam:v.hphPs,Tsteam:v.hphTs+PP_SPEC_K,xSteam:v.hphXs,pFw:v.hphPfw,Gfw:v.hphGfw,TfwIn:v.hphTfwin+PP_SPEC_K,ttd:v.hphTtd,dca:v.hphDca,Uds:v.hphUds,Ucond:v.hphUcond,Udc:v.hphUdc});
   const rows=[ppSpecRow('hphTs',r.Ts-PP_SPEC_K,'°C'),ppSpecRow('hphTfwOut',r.TfwOut-PP_SPEC_K,'°C'),ppSpecRow('hphTdrOut',r.TdrOut-PP_SPEC_K,'°C'),
    ppSpecRow('hphQ',r.Q/1e3,'МВт'),ppSpecRow('hphDs',r.Ds,'кг/с'),ppSpecRow('hphDpinch',r.dPinch,'K'),ppSpecRow('hphLmtdEff',r.lmtdEff,'K'),
    ppSpecRow('hphAds',r.Ads,'м²'),ppSpecRow('hphAcond',r.Acond,'м²'),ppSpecRow('hphAdc',r.Adc,'м²'),ppSpecRow('hphAtot',r.Atot,'м²')];
   const table={columns:[['pp.c.zone',''],['pp.c.zoneQ','МВт'],['pp.c.zoneShare','%'],['pp.c.zoneLmtd','K'],['pp.c.zoneU','кВт/(м²·K)'],['pp.c.zoneArea','м²'],['pp.c.zoneAreaShare','%']],
    rows:r.zones.map(z=>['pp.zone.'+z.id,z.Q/1e3,z.share*100,z.lmtd,z.U,z.area,z.areaShare*100])};
   const svg=ppSpecTQ(r.hot,r.cold,'pp.chart.hphHot','pp.chart.hphCold',t);
   return {rows,table,svg,notes:r.notes};}},
 containment:{group:'nuclear',fields:['cntVc','cntM1','cntP1','cntT1','cntP0','cntT0','cntRh0','cntQadd','cntMspray','cntTspray','cntPdes'],
  presets:[
   {label:'pp.preset.cntVver1000',values:{cntVc:60000,cntM1:250,cntP1:15.7,cntT1:305,cntP0:.101325,cntT0:30,cntRh0:50,cntQadd:0,cntMspray:0,cntTspray:40,cntPdes:.5}},
   {label:'pp.preset.cntVverSpray',values:{cntVc:60000,cntM1:250,cntP1:15.7,cntT1:305,cntP0:.101325,cntT0:30,cntRh0:50,cntQadd:50,cntMspray:300,cntTspray:40,cntPdes:.5}},
   {label:'pp.preset.cntAp1000',values:{cntVc:58300,cntM1:240,cntP1:15.51,cntT1:300,cntP0:.101325,cntT0:35,cntRh0:50,cntQadd:0,cntMspray:0,cntTspray:40,cntPdes:.5}}
  ],
  run:(v,translate,{rowsOnly=false}={})=>{
   const t=ppSpecTr(translate),r=ppnContainment({Vc:v.cntVc,m1:v.cntM1*1e3,p1:v.cntP1,T1:v.cntT1+PP_SPEC_K,p0:v.cntP0,T0:v.cntT0+PP_SPEC_K,rh0:v.cntRh0/100,QaddGJ:v.cntQadd,mSpray:v.cntMspray*1e3,Tspray:v.cntTspray+PP_SPEC_K,pDesign:v.cntPdes,profile:!rowsOnly});
   const rows=[ppSpecRow('cntPtot',r.cur.pTot,'МПа'),ppSpecRow('cntPsteam',r.cur.pSteam,'МПа'),ppSpecRow('cntPair',r.cur.pAir,'МПа'),
    ppSpecRow('cntTemp',r.cur.T-PP_SPEC_K,'°C'),ppSpecRow('cntX',r.cur.xSteam),ppSpecRow('cntPnoSpray',r.noSpray.pTot,'МПа'),
    ppSpecRow('cntDpSpray',r.dpSpray,'МПа'),ppSpecRow('cntMargin',r.margin,'МПа'),ppSpecRow('cntQrel',r.QrelGJ,'pp.u.gj'),
    ppSpecRow('cntMair',r.ma/1e3,'т'),ppSpecRow('cntBal',r.cur.balanceRel)];
   const table={columns:[['pp.c.cntSpr','т'],['pp.c.cntPtot','МПа'],['pp.c.cntPsteam','МПа'],['pp.c.cntPair','МПа'],['pp.c.cntT','°C'],['pp.c.cntX','']],
    rows:r.milestones.map(m=>[m.mSprTon,m.pTot,m.pSteam,m.pAir,m.TC,m.xSteam])};
   const svg=calcPanelLineChart({series:[{label:t('pp.chart.cntPtot'),color:'#c0392b',points:r.curve.map(pt=>[pt.mSprTon,pt.pTot])},{label:t('pp.chart.cntPdes'),color:'#365e90',dash:true,points:r.curve.map(pt=>[pt.mSprTon,pt.pDesign])}],xLabel:t('pp.chart.cntSpray'),yLabel:t('pp.chart.pMPa')});
   return {rows,table,svg,notes:r.notes};}},
 hydroaccum:{group:'nuclear',fields:['haTanks','haVtot','haVw0','haP0','haT0','haPrcs','haN','haDline','haK'],
  presets:[
   {label:'pp.preset.haVver1000',values:{haTanks:4,haVtot:60,haVw0:50,haP0:5.9,haT0:55,haPrcs:.4,haN:1.2,haDline:279,haK:25}},
   {label:'pp.preset.haVverMid',values:{haTanks:4,haVtot:60,haVw0:50,haP0:5.9,haT0:55,haPrcs:1.5,haN:1.2,haDline:279,haK:25}},
   {label:'pp.preset.haAp1000',values:{haTanks:2,haVtot:56.6,haVw0:48.1,haP0:4.93,haT0:49,haPrcs:.4,haN:1.2,haDline:250,haK:25}}
  ],
  run:(v,translate)=>{
   const t=ppSpecTr(translate),r=ppnHydroAccum({tanks:Math.round(v.haTanks),Vtot:v.haVtot,Vw0:v.haVw0,p0:v.haP0,T0:v.haT0+PP_SPEC_K,pRcs:v.haPrcs,n:v.haN,dLine:v.haDline/1e3,Kline:v.haK});
   const rows=[ppSpecRow('haPempty',r.main.pEmpty,'МПа'),ppSpecRow('haPfinal',r.main.pFinal,'МПа'),ppSpecRow('haTfinal',r.main.TgasFinal-PP_SPEC_K,'°C'),
    ppSpecRow('haVinjOne',r.main.Vinj,'м³'),ppSpecRow('haVinjTot',r.vInjTotal,'м³'),ppSpecRow('haMinjTot',r.mInjTotalT,'т'),
    ppSpecRow('haVwRem',r.main.VwRem,'м³'),ppSpecRow('haMdotInit',r.mDotInitTot,'кг/с'),ppSpecRow('haMdotAvg',r.mDotAvgTot,'кг/с'),ppSpecRow('haTblow',r.main.tBlowdown,'pp.u.sec')];
   const table={columns:[['pp.c.haTime','pp.u.sec'],['pp.c.haP','МПа'],['pp.c.haTgas','°C'],['pp.c.haVinj','м³'],['pp.c.haMdot','кг/с']],
    rows:r.main.milestones.map(m=>[m.t,m.p,m.TC,m.Vinj,m.mDotTot])};
   const svg=calcPanelLineChart({series:[
    {label:`n = ${r.n}`,color:'#365e90',points:r.main.curve.map(pt=>[pt.t,pt.p])},
    {label:t('pp.chart.haIso'),color:'#2e7d32',dash:true,points:r.iso.curve.map(pt=>[pt.t,pt.p])},
    {label:t('pp.chart.haIsen'),color:'#c0392b',dash:true,points:r.isen.curve.map(pt=>[pt.t,pt.p])}
   ],xLabel:t('pp.chart.timeS'),yLabel:t('pp.chart.pMPa')});
   return {rows,table,svg,notes:r.notes};}},
 samarium:{group:'nuclear',fields:['smPhi0','smPfinal','smSigma','smSfSa','smHours'],
  presets:[
   {label:'pp.preset.smVverScram',values:{smPhi0:3e13,smPfinal:0,smSigma:4.1,smSfSa:.6,smHours:240}},
   {label:'pp.preset.smVver50',values:{smPhi0:3e13,smPfinal:50,smSigma:4.1,smSfSa:.6,smHours:240}},
   {label:'pp.preset.smVver440',values:{smPhi0:2.2e13,smPfinal:0,smSigma:4.1,smSfSa:.58,smHours:240}},
   {label:'pp.preset.smHighFlux',values:{smPhi0:1e14,smPfinal:0,smSigma:4.1,smSfSa:.6,smHours:240}}
  ],
  run:(v,translate)=>{
   const t=ppSpecTr(translate),r=ppnSamarium({phi0:v.smPhi0,powerFinalPct:v.smPfinal,sigmaSm4:v.smSigma,sfSa:v.smSfSa,hours:v.smHours});
   const rows=[ppSpecRow('smRho0',r.rhoEq0,'%'),ppSpecRow('smRhoInf',r.rhoInf,'%'),ppSpecRow('smRhoMax',r.rhoMaxPct,'%'),
    ppSpecRow('smDeltaMax',r.deltaRhoMax,'%'),ppSpecRow('smRhoEnd',r.rhoEndPct,'%'),ppSpecRow('smTpeak',r.tPeakH,'год'),ppSpecRow('smT90',r.t90H,'год')];
   const table={columns:[['pp.c.tCool','год'],['pp.c.smRho','%'],['pp.c.smDelta','%'],['pp.c.smRelS',''],['pp.c.smRelP','']],
    rows:r.milestones.map(m=>[m.h,m.rhoPct,m.deltaRhoPct,m.relS,m.relP])};
   const svg=calcPanelLineChart({series:[{label:t('pp.chart.smRho'),color:'#c0392b',points:r.curve.map(pt=>[pt.h,pt.rhoPct])},{label:t('pp.chart.smEq'),color:'#365e90',dash:true,points:r.curve.map(pt=>[pt.h,pt.eq])}],xLabel:t('pp.chart.tHours'),yLabel:t('pp.chart.smPct'),yFromZero:false});
   return {rows,table,svg,notes:r.notes};}}
};
export const PP_GROUPS=['turbine','ccgt','chp','cooling','schemes','nuclear'];
export const PP_PANEL={action:'power-plant',prefix:'pp',i18n:'pp',fields:PP_FIELDS,calcs:PP_CALCS,groups:PP_GROUPS};
