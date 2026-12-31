import {CH_VOID_METHODS,CH_FRICTION_METHODS,CH_BOILING_METHODS,CH_GEOMETRIES,CH_CHF_METHODS,CH_SUBCOOLED_METHODS,CH_CLAD_MATERIALS,CH_CF_INLETS,chSaturation,chVoidFraction,chDensities,chFrictionGradient,chDittusBoelter,chWallSuperheat,chChen,chBiasi,chBezrukovAstakhov,chW3,chZuber,chChannel,chFuelRod,chCoupledPin,chCriticalFlow} from './channel-th.js';
import {calcPanelLineChart} from './calc-panel-core.js';
// Pure (DOM-free) channel thermal-hydraulics specification shared by UI and reports.
// Base units: pressure MPa (abs), temperature °C, mass flux kg/(m²·s), diameter mm,
// length m, heat flux kW/m², linear heat rate kW/m, roughness mm.
const CH_SPEC_K=273.15;
const chSpecTr=translate=>typeof translate==='function'?translate:(k,p)=>globalThis.uiTranslator?globalThis.uiTranslator.t(k,p):k;
const chSpecOptions=(list,prefix)=>list.map(v=>[v,prefix+v]);
const chSpecPos=v=>parseFloat(String(v??'0').replace(',','.'))>0;
export const CH_FIELDS={
 p:['p','МПа',7,null,'pressure','MPa'],G:['G','кг/(м²·с)',1500],D:['D','мм',12.5,null,'length','mm'],x:['x','',.2],
 roughness:['roughness','мм',0,null,'length','mm'],q:['q','кВт/м²',500],tin:['tin','°C',270,null,'temperature','C'],
 L:['L','м',3.7,null,'length','m'],Le:['Le','м',4.2,null,'length','m'],qAvg:['qAvg','кВт/м²',500],
 shape:['shape','',null,[['cosine','ch.shape.cosine'],['uniform','ch.shape.uniform']]],nodes:['nodes','',40],
 voidMethod:['voidMethod','',null,chSpecOptions(CH_VOID_METHODS,'ch.void.')],frictionMethod:['frictionMethod','',null,chSpecOptions(['friedel','lockhart-martinelli','homogeneous'],'ch.friction.')],
 boilingMethod:['boilingMethod','',null,chSpecOptions(CH_BOILING_METHODS,'ch.boiling.')],
 geometry:['geometry','',null,chSpecOptions(CH_GEOMETRIES,'ch.geometry.')],
 rodD:['rodD','мм',9.1,null,'length','mm'],pitch:['pitch','мм',12.75,null,'length','mm'],
 chfMethod:['chfMethod','',null,chSpecOptions(CH_CHF_METHODS,'ch.chfMethod.')],
 subcooledVoid:['subcooledVoid','',null,chSpecOptions(CH_SUBCOOLED_METHODS,'ch.subcooled.')],
 gridCount:['gridCount','',0],gridK:['gridK','',.8],
 qLinear:['qLinear','ch.u.kwm',17.5],tf:['tf','°C',305,null,'temperature','C'],
 hCoolant:['hCoolant','ch.u.kwm2k',35],cladThick:['cladThick','мм',.65,null,'length','mm'],
 gapH:['gapH','ch.u.kwm2k',6],dPellet:['dPellet','мм',7.57,null,'length','mm'],
 dHole:['dHole','мм',1.4,null,'length','mm'],cladMat:['cladMat','',null,chSpecOptions(CH_CLAD_MATERIALS,'ch.clad.')],
 densityTD:['densityTD','%',95],
 pinGeom:['pinGeom','',null,chSpecOptions(['triangular','square'],'ch.geometry.')],
 pinP:['pinP','МПа',15.7,null,'pressure','MPa'],pinTin:['pinTin','°C',290,null,'temperature','C'],
 pinG:['pinG','кг/(м²·с)',3500],pinL:['pinL','м',3.53,null,'length','m'],pinLe:['pinLe','м',4.1,null,'length','m'],
 pinQavg:['pinQavg','кВт/м²',600],
 cfInlet:['cfInlet','',null,chSpecOptions(CH_CF_INLETS,'ch.cfInlet.')],
 cfP0:['cfP0','МПа',15.7,null,'pressure','MPa'],cfT0:['cfT0','°C',290,null,'temperature','C'],
 cfX0:['cfX0','',.05],cfArea:['cfArea','см²',100]
};
const chSpecSatRows=s=>[['ch.r.Tsat',s.Tsat-CH_SPEC_K,'°C'],['ch.r.rhol',s.rhol,'кг/м³'],['ch.r.rhog',s.rhog,'кг/м³'],['ch.r.hfg',s.hfg/1e3,'кДж/кг'],['ch.r.sigma',s.sigma*1e3,'мН/м']];
function chSpecCheckQuality(x){if(!(x>=0&&x<=1))throw Error('ch.error.quality');}
export const CH_CALCS={
 'two-phase':{group:'flow',fields:['p','G','D','x','roughness'],run:v=>{
  chSpecCheckQuality(v.x);const sat=chSaturation(v.p),D=v.D/1000,rows=chSpecSatRows(sat);
  for(const m of CH_VOID_METHODS)rows.push(['ch.r.alpha.'+m,chVoidFraction(m,v.x,sat),'']);
  const a=chVoidFraction('smith',v.x,sat),d=chDensities(a,v.x,sat);rows.push(['ch.r.rhoMix',d.mixture,'кг/м³'],['ch.r.rhoMomentum',d.momentum,'кг/м³']);
  for(const m of CH_FRICTION_METHODS){const r=chFrictionGradient(m,{G:v.G,x:v.x,D,roughness:v.roughness/1000,sat});rows.push(['ch.r.dpdz.'+m,r.gradient/1e3,'кПа/м']);if(r.phi2!=null&&m!=='homogeneous')rows.push(['ch.r.phi2.'+m,r.phi2,'']);if(m==='lockhart-martinelli'&&Number.isFinite(r.X))rows.push(['ch.r.X',r.X,'']);}
  return {rows,notes:['ch.note.adiabatic']};}},
 'boiling':{group:'heat',fields:['p','G','D','x','q'],run:v=>{
  chSpecCheckQuality(v.x);const sat=chSaturation(v.p),D=v.D/1000,q=v.q*1e3;
  const liq=chDittusBoelter({G:v.G,D,mu:sat.mul,k:sat.kl,Pr:sat.Prl}),rows=chSpecSatRows(sat);
  rows.push(['ch.r.ReLiquid',liq.Re,''],['ch.r.hDB',liq.h/1e3,'кВт/(м²·K)']);
  for(const m of CH_BOILING_METHODS)rows.push(['ch.r.dT.'+m,chWallSuperheat(m,q,v.p),'K']);
  if(v.x>0&&v.x<1){const c=chChen({G:v.G,x:v.x,D,sat,q});rows.push(['ch.r.hChen',c.h/1e3,'кВт/(м²·K)'],['ch.r.dTChen',c.Te,'K'],['ch.r.TwChen',sat.Tsat+c.Te-CH_SPEC_K,'°C'],['ch.r.chenF',c.F,''],['ch.r.chenS',c.S,''],['ch.r.Xtt',c.Xtt,'']);}
  return {rows,notes:v.x>0&&v.x<1?[]:['ch.note.chenQuality']};}},
 'chf':{group:'heat',fields:['p','G','D','x','q'],run:v=>{
  const sat=chSaturation(v.p),D=v.D/1000,b=chBiasi({p:v.p,G:v.G,D,x:v.x}),okb=chBezrukovAstakhov({p:v.p,G:v.G,x:v.x}),w3=chW3({p:v.p,G:v.G,D,x:v.x,sat}),z=chZuber(sat),rows=chSpecSatRows(sat);
  rows.push(['ch.r.biasi1',b.q1/1e3,'кВт/м²'],['ch.r.biasi2',b.q2/1e3,'кВт/м²'],['ch.r.qchf',b.q/1e3,'кВт/м²'],['ch.r.dnbr',v.q>0?b.q/(v.q*1e3):null,''],
   ['ch.r.okb',okb.q/1e3,'кВт/м²'],['ch.r.dnbrOkb',v.q>0?okb.q/(v.q*1e3):null,''],
   ['ch.r.w3',w3.q/1e3,'кВт/м²'],['ch.r.dnbrW3',v.q>0?w3.q/(v.q*1e3):null,''],['ch.r.zuber',z/1e3,'кВт/м²']);
  return {rows,notes:[...new Set([...b.notes,...okb.notes,...w3.notes])]};}},
 'channel':{group:'channel',fields:['p','tin','G','geometry','D','rodD','pitch','L','qAvg','shape','Le','roughness','nodes','voidMethod','frictionMethod','boilingMethod','chfMethod','subcooledVoid','gridCount','gridK'],
  presets:[
   {label:'ch.preset.vver1000',values:{p:15.7,tin:290,G:3500,geometry:'triangular',rodD:9.1,pitch:12.75,L:3.53,Le:4.1,qAvg:600,shape:'cosine',chfMethod:'bezrukov-astakhov',subcooledVoid:'saha-zuber-levy',gridCount:15,gridK:.8}},
   {label:'ch.preset.vver440',values:{p:12.26,tin:267,G:2600,geometry:'triangular',rodD:9.1,pitch:12.2,L:2.42,Le:2.8,qAvg:430,shape:'cosine',chfMethod:'bezrukov-astakhov',subcooledVoid:'saha-zuber-levy',gridCount:10,gridK:.8}},
   {label:'ch.preset.ap1000',values:{p:15.51,tin:280.7,G:3600,geometry:'square',rodD:9.5,pitch:12.6,L:4.27,Le:4.9,qAvg:580,shape:'cosine',chfMethod:'w3',subcooledVoid:'saha-zuber-levy',gridCount:10,gridK:.9}}
  ],
  visible:v=>CH_CALCS.channel.fields.filter(k=>{
   if(k==='Le')return v.shape==='cosine';
   if(k==='D')return (v.geometry||'tube')==='tube';
   if(k==='rodD'||k==='pitch')return (v.geometry||'tube')!=='tube';
   if(k==='gridK')return chSpecPos(v.gridCount);
   return true;
  }),
  run:(v,translate)=>{
  const t=chSpecTr(translate),geom=v.geometry||'tube';
  const r=chChannel({p:v.p,Tin:v.tin+CH_SPEC_K,G:v.G,D:v.D/1000,geometry:geom,rodD:v.rodD/1000,pitch:v.pitch/1000,L:v.L,Le:v.shape==='cosine'?v.Le:v.L,qAvg:v.qAvg*1e3,shape:v.shape,nodes:v.nodes,roughness:v.roughness/1000,voidMethod:v.voidMethod,frictionMethod:v.frictionMethod,boilingMethod:v.boilingMethod,chfMethod:v.chfMethod||'biasi',subcooledVoid:v.subcooledVoid||'off',gridCount:v.gridCount??0,gridK:chSpecPos(v.gridCount)?v.gridK:0});
  const rows=[['ch.r.Tsat',r.sat.Tsat-CH_SPEC_K,'°C'],['ch.r.Dh',r.Dh*1e3,'мм'],['ch.r.flowArea',r.area*1e6,'ch.u.mm2'],['ch.r.power',r.power/1e3,'кВт'],['ch.r.massFlow',r.massFlow,'кг/с'],['ch.r.peaking',r.peaking,''],['ch.r.qMax',r.qMax/1e3,'кВт/м²'],
   ['ch.r.Tout',r.Tout-CH_SPEC_K,'°C'],['ch.r.xOut',r.xOut,''],['ch.r.zBoil',r.zBoil,'м']];
  if((v.subcooledVoid||'off')!=='off')rows.push(['ch.r.zOsv',r.zOsv,'м']);
  rows.push(['ch.r.zSat',r.zSat,'м'],['ch.r.maxTw',Number.isFinite(r.maxTw)?r.maxTw-CH_SPEC_K:null,'°C'],
   ['ch.r.minDNBR',r.minDNBR,''],['ch.r.zMin',r.zMin,'м'],['ch.r.dpFric',r.dpFric/1e3,'кПа'],['ch.r.dpAcc',r.dpAcc/1e3,'кПа'],['ch.r.dpGrav',r.dpGrav/1e3,'кПа']);
  if(r.dpGrid>0)rows.push(['ch.r.dpGrid',r.dpGrid/1e3,'кПа']);
  rows.push(['ch.r.dpTotal',r.dpTotal/1e3,'кПа']);
  const step=Math.max(1,Math.round(r.nodes.length/20)),picked=r.nodes.filter((n,i)=>i%step===0||i===r.nodes.length-1);
  const table={columns:[['ch.c.z','м'],['ch.c.q','кВт/м²'],['ch.c.xe',''],['ch.c.alpha',''],['ch.c.Tb','°C'],['ch.c.Tw','°C'],['ch.c.regime',''],['ch.c.qchf','кВт/м²'],['ch.c.dnbr','']],
   rows:picked.map(n=>[n.z,n.q/1e3,n.xe,n.alpha,n.Tb-CH_SPEC_K,n.Tw==null?null:n.Tw-CH_SPEC_K,'ch.regime.'+n.regime,n.qchf/1e3,n.dnbr])};
  const svg=calcPanelLineChart({series:[{label:t('ch.chart.q'),color:'#365e90',points:r.nodes.map(n=>[n.z,n.q/1e3])},{label:t('ch.chart.qchf'),color:'#c0392b',dash:true,points:r.nodes.map(n=>[n.z,n.qchf/1e3])}],xLabel:t('ch.chart.z'),yLabel:t('ch.chart.flux')});
  return {rows,table,svg,notes:[...r.notes,'ch.note.constantPressure']};}},
 'fuel-rod':{group:'channel',fields:['qLinear','tf','hCoolant','rodD','cladThick','gapH','dPellet','dHole','cladMat','densityTD'],
  presets:[
   {label:'ch.preset.vver1000Avg',values:{qLinear:17.5,tf:305,hCoolant:35,rodD:9.1,cladThick:.65,gapH:6,dPellet:7.57,dHole:1.4,cladMat:'e110',densityTD:95}},
   {label:'ch.preset.vver1000Hot',values:{qLinear:42,tf:320,hCoolant:40,rodD:9.1,cladThick:.65,gapH:8,dPellet:7.57,dHole:1.4,cladMat:'e110',densityTD:95}},
   {label:'ch.preset.ap1000Rod',values:{qLinear:18.7,tf:300,hCoolant:35,rodD:9.5,cladThick:.57,gapH:6,dPellet:8.19,dHole:0,cladMat:'zry4',densityTD:95.5}}
  ],
  run:(v,translate)=>{
  const t=chSpecTr(translate);
  const r=chFuelRod({qLinear:v.qLinear*1e3,Tf:v.tf+CH_SPEC_K,hCoolant:v.hCoolant*1e3,dOut:v.rodD/1000,cladThickness:v.cladThick/1000,gapH:v.gapH*1e3,dPellet:v.dPellet/1000,dHole:v.dHole/1000,cladMaterial:v.cladMat,densityTD:v.densityTD/100});
  const rows=[['ch.r.qFluxOuter',r.qFluxOuter/1e3,'кВт/м²'],['ch.r.qVol',r.qVol/1e6,'ch.u.mwm3'],['ch.r.deltaGap',r.deltaGap*1e6,'ch.u.um'],
   ['ch.r.Tco',r.Tco-CH_SPEC_K,'°C'],['ch.r.Tci',r.Tci-CH_SPEC_K,'°C'],['ch.r.Tfo',r.Tfo-CH_SPEC_K,'°C'],['ch.r.Tmax',r.Tmax-CH_SPEC_K,'°C'],
   ['ch.r.dTfilm',r.dTfilm,'K'],['ch.r.dTclad',r.dTclad,'K'],['ch.r.dTgap',r.dTgap,'K'],['ch.r.dTfuel',r.dTfuel,'K'],
   ['ch.r.kCladAvg',r.kCladAvg,'ch.u.wmk'],['ch.r.kFuelAvg',r.kFuelAvg,'ch.u.wmk'],['ch.r.meltingMargin',r.meltingMargin,'K']];
  const fStep=Math.max(1,Math.round(r.fuelProfile.length/12)),fPicked=r.fuelProfile.filter((n,i)=>i%fStep===0||i===r.fuelProfile.length-1);
  const cPicked=r.cladProfile.filter((n,i)=>i%2===0||i===r.cladProfile.length-1);
  const table={columns:[['ch.c.zone',''],['ch.c.r','мм'],['ch.c.T','°C'],['ch.c.k','ch.u.wmk']],
   rows:[...fPicked.map(p=>['ch.zone.fuel',p.r*1e3,p.T-CH_SPEC_K,p.k]),
    ['ch.zone.gap',r.rFo*1e3,r.Tfo-CH_SPEC_K,null],['ch.zone.gap',r.rCi*1e3,r.Tci-CH_SPEC_K,null],
    ...cPicked.map(p=>['ch.zone.clad',p.r*1e3,p.T-CH_SPEC_K,p.k])]};
  const svg=calcPanelLineChart({series:[
   {label:t('ch.chart.fuel'),color:'#c0392b',points:r.fuelProfile.map(p=>[p.r*1e3,p.T-CH_SPEC_K])},
   {label:t('ch.chart.gap'),color:'#e67e22',dash:true,points:[[r.rFo*1e3,r.Tfo-CH_SPEC_K],[r.rCi*1e3,r.Tci-CH_SPEC_K]]},
   {label:t('ch.chart.clad'),color:'#365e90',points:r.cladProfile.map(p=>[p.r*1e3,p.T-CH_SPEC_K])},
   {label:t('ch.chart.coolant'),color:'#2e7d32',dash:true,points:[[r.rFi*1e3,r.Tf-CH_SPEC_K],[r.rCo*1e3,r.Tf-CH_SPEC_K]]}
  ],xLabel:t('ch.chart.r'),yLabel:t('ch.chart.T'),yFromZero:false});
  return {rows,table,svg,notes:r.notes};}},
 'coupled-pin':{group:'channel',fields:['pinGeom','pinP','pinTin','pinG','rodD','pitch','pinL','pinQavg','shape','pinLe','nodes','voidMethod','frictionMethod','boilingMethod','chfMethod','subcooledVoid','gridCount','gridK','cladThick','gapH','dPellet','dHole','cladMat','densityTD'],
  presets:[
   {label:'ch.preset.pinVver1000Avg',values:{pinGeom:'triangular',pinP:15.7,pinTin:290,pinG:3500,rodD:9.1,pitch:12.75,pinL:3.53,pinLe:4.1,pinQavg:600,shape:'cosine',chfMethod:'bezrukov-astakhov',subcooledVoid:'saha-zuber-levy',gridCount:15,gridK:.8,cladThick:.65,gapH:6,dPellet:7.57,dHole:1.4,cladMat:'e110',densityTD:95}},
   {label:'ch.preset.pinVver1000Hot',values:{pinGeom:'triangular',pinP:15.7,pinTin:290,pinG:3500,rodD:9.1,pitch:12.75,pinL:3.53,pinLe:4.1,pinQavg:1150,shape:'cosine',chfMethod:'bezrukov-astakhov',subcooledVoid:'saha-zuber-levy',gridCount:15,gridK:.8,cladThick:.65,gapH:8,dPellet:7.57,dHole:1.4,cladMat:'e110',densityTD:95}},
   {label:'ch.preset.pinVver440',values:{pinGeom:'triangular',pinP:12.26,pinTin:267,pinG:2600,rodD:9.1,pitch:12.2,pinL:2.42,pinLe:2.8,pinQavg:430,shape:'cosine',chfMethod:'bezrukov-astakhov',subcooledVoid:'saha-zuber-levy',gridCount:10,gridK:.8,cladThick:.65,gapH:6,dPellet:7.57,dHole:1.4,cladMat:'e110',densityTD:95}},
   {label:'ch.preset.pinAp1000',values:{pinGeom:'square',pinP:15.51,pinTin:280.7,pinG:3600,rodD:9.5,pitch:12.6,pinL:4.27,pinLe:4.9,pinQavg:580,shape:'cosine',chfMethod:'w3',subcooledVoid:'saha-zuber-levy',gridCount:10,gridK:.9,cladThick:.57,gapH:6,dPellet:8.19,dHole:0,cladMat:'zry4',densityTD:95.5}}
  ],
  visible:v=>CH_CALCS['coupled-pin'].fields.filter(k=>{
   if(k==='pinLe')return v.shape==='cosine';
   if(k==='gridK')return chSpecPos(v.gridCount);
   return true;
  }),
  run:(v,translate)=>{
   const t=chSpecTr(translate),geom=v.pinGeom||'triangular';
   const r=chCoupledPin({geometry:geom,p:v.pinP,Tin:v.pinTin+CH_SPEC_K,G:v.pinG,rodD:v.rodD/1000,pitch:v.pitch/1000,L:v.pinL,Le:v.shape==='cosine'?v.pinLe:v.pinL,qAvg:v.pinQavg*1e3,shape:v.shape,nodes:v.nodes,voidMethod:v.voidMethod,frictionMethod:v.frictionMethod,boilingMethod:v.boilingMethod,chfMethod:v.chfMethod||'biasi',subcooledVoid:v.subcooledVoid||'off',gridCount:v.gridCount??0,gridK:chSpecPos(v.gridCount)?v.gridK:0,cladThickness:v.cladThick/1000,gapH:v.gapH*1e3,dPellet:v.dPellet/1000,dHole:v.dHole/1000,cladMaterial:v.cladMat,densityTD:v.densityTD/100});
   const cVal=x=>x==null?null:x-CH_SPEC_K;
   const rows=[['ch.r.Tsat',cVal(r.sat.Tsat),'°C'],['ch.r.Dh',r.Dh*1e3,'мм'],['ch.r.power',r.power/1e3,'кВт'],['ch.r.massFlow',r.massFlow,'кг/с'],['ch.r.peaking',r.peaking,''],
    ['ch.r.maxQLinear',r.maxQLinear==null?null:r.maxQLinear/1e3,'ch.u.kwm'],['ch.r.Tout',cVal(r.Tout),'°C'],['ch.r.xOut',r.xOut,''],
    ['ch.r.maxTcladOut',cVal(r.maxTcladOut),'°C'],['ch.r.zMaxTcladOut',r.zMaxTcladOut,'м'],['ch.r.maxTcladIn',cVal(r.maxTcladIn),'°C'],
    ['ch.r.maxTfuel',cVal(r.maxTfuel),'°C'],['ch.r.zMaxTfuel',r.zMaxTfuel,'м'],['ch.r.meltingMargin',r.minMeltingMargin,'K'],
    ['ch.r.minDNBR',r.minDNBR,''],['ch.r.zMin',r.zMin,'м'],['ch.r.dpTotal',r.dpTotal/1e3,'кПа']];
   const step=Math.max(1,Math.round(r.nodes.length/16)),picked=r.nodes.filter((_,i)=>i%step===0||i===r.nodes.length-1);
   const table={columns:[['ch.c.z','м'],['ch.c.qLinear','ch.u.kwm'],['ch.c.xe',''],['ch.c.Tb','°C'],['ch.c.Tco','°C'],['ch.c.Tci','°C'],['ch.c.Tfo','°C'],['ch.c.TfuelMax','°C'],['ch.c.dnbr','']],
    rows:picked.map(n=>[n.z,n.qLinear/1e3,n.xe,cVal(n.Tb),cVal(n.Tco),cVal(n.Tci),cVal(n.Tfo),cVal(n.TfuelMax),n.dnbr])};
   const svg=calcPanelLineChart({series:[
    {label:t('ch.chart.TfuelMax'),color:'#c0392b',points:r.nodes.map(n=>[n.z,cVal(n.TfuelMax)])},
    {label:t('ch.chart.TcladOut'),color:'#e67e22',dash:true,points:r.nodes.map(n=>[n.z,cVal(n.Tco)])},
    {label:t('ch.chart.Tcool'),color:'#365e90',points:r.nodes.map(n=>[n.z,cVal(n.Tb)])}
   ],xLabel:t('ch.chart.z'),yLabel:t('ch.chart.T'),yFromZero:false});
   return {rows,table,svg,notes:[...r.notes,'ch.note.constantPressure']};}},
 'critical-flow':{group:'flow',fields:['cfInlet','cfP0','cfT0','cfX0','cfArea'],
  presets:[
   {label:'ch.preset.vverCold',values:{cfInlet:'subcooled',cfP0:15.7,cfT0:290,cfArea:100}},
   {label:'ch.preset.vverHot',values:{cfInlet:'subcooled',cfP0:15.7,cfT0:320,cfArea:100}},
   {label:'ch.preset.vverSg',values:{cfInlet:'two-phase',cfP0:6.27,cfX0:.05,cfArea:100}}
  ],
  visible:v=>CH_CALCS['critical-flow'].fields.filter(k=>(k!=='cfT0'||(v.cfInlet||'subcooled')==='subcooled')&&(k!=='cfX0'||v.cfInlet==='two-phase')),
  run:(v,translate)=>{
  const t=chSpecTr(translate),inletKind=v.cfInlet||'subcooled';
  const r=chCriticalFlow({inletKind,p0:v.cfP0,T0:v.cfT0+CH_SPEC_K,x0:v.cfX0,area:v.cfArea/1e4});
  const rows=[['ch.r.h0',r.st0.h,'кДж/кг'],['ch.r.s0',r.st0.s,'кДж/(кг·K)'],
   ['ch.r.hemG',r.hem.G,'кг/(м²·с)'],['ch.r.hemP',r.hem.pCrit,'МПа'],['ch.r.hemM',r.mHem,'кг/с'],
   ['ch.r.moodyG',r.moody.G,'кг/(м²·с)'],['ch.r.moodyP',r.moody.pCrit,'МПа'],['ch.r.moodySlip',r.moody.slip,''],['ch.r.moodyM',r.mMoody,'кг/с'],
   ['ch.r.hfG',r.henryFauske.G,'кг/(м²·с)'],['ch.r.hfP',r.henryFauske.pCrit,'МПа'],['ch.r.hfN',r.henryFauske.N,''],['ch.r.hfM',r.mHf,'кг/с']];
  const svg=calcPanelLineChart({series:[{label:'HEM',color:'#365e90',points:r.hem.curve},{label:'Moody (1965)',color:'#c0392b',dash:true,points:r.moody.curve}],xLabel:t('ch.chart.pt'),yLabel:t('ch.chart.G')});
  return {rows,svg,notes:['ch.note.criticalFlow',...r.notes]};}}
};
export const CH_PANEL={action:'channel',prefix:'ch',i18n:'ch',fields:CH_FIELDS,calcs:CH_CALCS,groups:['flow','heat','channel']};
