// Thermal scheme of a condensing power unit with regenerative feedwater heating:
// closed HP heaters with drains cascaded to the deaerator, an open deaerator
// (fed from either the HP or LP cylinder), closed LP heaters with drains cascaded
// to the condenser, and either steam reheat (fossil unit) or a 1- or 2-stage
// moisture separator–reheater (nuclear unit with saturated live steam).
// Includes component-level physical flow exergy destruction using src/exergy.js.
// Units: p MPa, T K, h kJ/kg; flows per kg of live steam, then scaled to power.
//
// Method: Рыжкин В.Я. «Тепловые электрические станции» (1987), гл. 4–5;
// Маргулова Т.Х. «Атомные электрические станции» (1994), гл. 5 (К-1000-60, К-220-44);
// Westinghouse AP1000 Design Control Document (secondary cycle order of magnitude).
// Extraction pressures are published chamber pressures (rated load):
//  k300       К-300-240-3 ЛМЗ, table of extractions (UrFU course materials);
//  k220       К-220-44, «Эксплуатация паротурбинных установок АЭС», table 8.2;
//  k1000      К-1000-60/3000 ЛМЗ, description of the turbine: 23.3; 14.4; 5.5; 2.55; 1.27; 0.64;
//             0.26 kgf/cm² (the deaerator extraction is not given there);
//  k1000_1500 К-1000-60/1500-2 ХТГЗ: extractions I and III and the HP exhaust 30.4; 12.3; 11.6 kgf/cm²;
//             the others from published heat balance calculations of К-1000-60/1500-1;
//  ap1000     assumed: the DCD gives the scheme, the feedwater temperature and the power, not a table of pressures.
import {calculate} from './engine.js';
import {referenceState,flowExergy} from './exergy.js';

const PPS_DRAIN_COOLER=10;
function ppsState(mode,a,b){const s=calculate(mode,a,b).state;if(!Number.isFinite(s?.h))throw Error('pp.error.state');return s;}

// Templates: heaters from the highest pressure down: [name, kind, chamber pressure, deaerator pressure].
// 'exhaust' is the HP cylinder exhaust, so it follows the pressure chosen by the user.
// feedDrain: condensate of the live-steam reheater is pumped into the feedwater line after the HP heaters.
export const PP_SCHEME_TEMPLATES={
 k1000:{nuclear:true,msrStages:1,feedDrain:true,heaters:[['ПВД-7','hp',2.285],['ПВД-6','hp',1.412],['Д','deaerator',.69,.69],['ПНД-5','lp','exhaust'],['ПНД-4','lp',.25],['ПНД-3','lp',.1245],['ПНД-2','lp',.0628],['ПНД-1','lp',.0255]],pFeed:8,pCondensate:1.6},
 k300:{nuclear:false,msrStages:0,heaters:[['ПВД-8','hp',6.25],['ПВД-7','hp','exhaust'],['ПВД-6','hp',1.56],['Д','deaerator',1.03,.7],['ПНД-4','lp',.5],['ПНД-3','lp',.23],['ПНД-2','lp',.085],['ПНД-1','lp',.015]],pFeed:30,pCondensate:1.5},
 k220:{nuclear:true,msrStages:2,heaters:[['ПВД-8','hp',2.82],['ПВД-7','hp',1.95],['ПВД-6','hp',1.31],['Д','deaerator',1.31,.59],['ПНД-5','lp',.51],['ПНД-4','lp','exhaust'],['ПНД-3','lp',.13],['ПНД-2','lp',.06],['ПНД-1','lp',.02]],pFeed:6.5,pCondensate:1.4},
 k1000_1500:{nuclear:true,msrStages:2,heaters:[['ПВД-7','hp',2.98],['ПВД-6','hp',1.82],['Д','deaerator',1.21,.69],['ПНД-4','lp',.582],['ПНД-3','lp',.312],['ПНД-2','lp',.08],['ПНД-1','lp',.021]],pFeed:8,pCondensate:1.6},
 ap1000:{nuclear:true,msrStages:2,heaters:[['ПВД-7','hp',2.9],['ПВД-6','hp',1.8],['Д','deaerator',.76,.72],['ПНД-4','lp',.45],['ПНД-3','lp',.22],['ПНД-2','lp',.1],['ПНД-1','lp',.038]],pFeed:7.8,pCondensate:1.6}
};

// o: {template, p0, T0 | x0, pRh, Trh, pk, power (kW), etaHP, etaLP, etaEM, etaPump, etaPump, ttd, dpExt, dpRh, p0ref, T0ref}
export function ppsScheme(o){
 const tpl=PP_SCHEME_TEMPLATES[o.template];if(!tpl)throw Error('pp.error.template');
 const {p0,pRh,Trh,pk,power,etaHP=.85,etaLP=.85,etaEM=.98,etaPump=.8,ttd=3,dpExt=.05,dpRh=.07,xSep=.995,p0ref=.101325,T0ref=298.15}=o;
 for(const [k,v] of [['pressure',p0],['pressure',pRh],['temperature',Trh],['pressure',pk],['power',power]])if(!Number.isFinite(v)||v<=0)throw Error('pp.error.'+k);
 for(const e of [etaHP,etaLP,etaEM,etaPump])if(!(e>0&&e<=1))throw Error('pp.error.coefficient');
 if(!(dpExt>=0&&dpExt<.5)||!(dpRh>=0&&dpRh<.5))throw Error('pp.error.coefficient');
 if(!(ttd>=0&&ttd<30)||!(xSep>.9&&xSep<=1))throw Error('pp.error.coefficient');
 // p: extraction chamber; ph: inside the heater, after the steam line (and the control valve of the deaerator).
 const heaters=tpl.heaters.map(([name,kind,chamber,deaerator])=>{const p=chamber==='exhaust'?pRh:chamber;return {name,kind,p,ph:deaerator||p*(1-dpExt)};}),pHot=pRh*(1-dpRh);
 if(!(p0>heaters[0].p))throw Error('pp.error.schemeP0');
 if(heaters.some((h,i)=>i&&h.p>heaters[i-1].p)||!(heaters.at(-1).p>pk))throw Error('pp.error.schemeOrder');
 const hp=heaters.filter(h=>h.kind==='hp'),lp=heaters.filter(h=>h.kind==='lp'),dea=heaters.find(h=>h.kind==='deaerator');
 const hpHeaters=heaters.filter(h=>h.p>=pRh),lpHeaters=heaters.filter(h=>h.p<pHot),deaAboveRh=dea.p>=pRh;
 if(!hpHeaters.length||!hp.length||!lp.length||hpHeaters.length+lpHeaters.length!==heaters.length)throw Error('pp.error.schemeReheat');
 const live=tpl.nuclear?ppsState('px',p0,o.x0??.995):ppsState('pt',p0,o.T0);
 if(!tpl.nuclear&&!(Trh>ppsState('px',pHot,1).T))throw Error('pp.error.steamT');
 // Expansion line: segment efficiencies between successive extraction pressures.
 const expand=(st,p,eta)=>ppsState('ph',p,st.h-eta*(st.h-ppsState('ps',p,st.s).h));
 const line=[[live.s,live.h]];let st=live;
 for(const h of hpHeaters){if(h.p<st.p){st=expand(st,h.p,etaHP);line.push([st.s,st.h]);}h.ext=st;}
 if(st.p>pRh){st=expand(st,pRh,etaHP);line.push([st.s,st.h]);}
 const hpExhaust=st;let sep=null,afterSep=st,rh;
 if(tpl.nuclear){
  const x=st.x??1;if(x<xSep){sep={water:(xSep-x)/xSep};afterSep=ppsState('px',pRh,xSep);}
  if(!(Trh>afterSep.T))throw Error('pp.error.steamT');
 }
 rh=ppsState('pt',pHot,Trh);line.push([rh.s,rh.h]);st=rh;
 for(const h of lpHeaters){st=expand(st,h.p,etaLP);line.push([st.s,st.h]);h.ext=st;}
 const exhaust=expand(st,pk,etaLP);line.push([exhaust.s,exhaust.h]);
 // Water side: condensate pump to pCondensate, feed pump after the deaerator.
 const cond=ppsState('px',pk,0),deaSat=ppsState('px',dea.ph,0);
 const pump=(s,p)=>{const w=s.v*(p-s.p)*1e3/etaPump,h=s.h+w;return {h,w,state:ppsState('ph',p,h)};};
 const cp=pump(cond,tpl.pCondensate),fp=pump(deaSat,tpl.pFeed);
 if(!(tpl.pFeed>p0)||!(tpl.pCondensate>dea.ph))throw Error('pp.error.schemePumps');
 for(const h of heaters){
  h.sat=ppsState('px',h.ph,0);h.drain=h.sat.h;h.drainState=h.sat;
  if(h.kind==='deaerator'){h.out=deaSat.h;h.Tout=deaSat.T;h.outState=deaSat;continue;}
  const pw=h.kind==='hp'?tpl.pFeed:tpl.pCondensate,Tout=h.sat.T-ttd;
  h.outState=ppsState('pt',pw,Tout);h.out=h.outState.h;h.Tout=Tout;
 }
 // Inlet water enthalpy of each heater: outlet of the next heater down its line.
 hp.forEach((h,i)=>h.in=i<hp.length-1?hp[i+1].out:fp.h);
 lp.forEach((h,i)=>h.in=i<lp.length-1?lp[i+1].out:cp.h);
 for(const h of [...hp,...lp])if(!(h.out>h.in))throw Error('pp.error.schemeHeater');
 // HP heaters have built-in drain coolers: drain leaves 10 K above the inlet water.
 for(const h of hp){const Tin=ppsState('ph',tpl.pFeed,h.in).T,Td=Tin+PPS_DRAIN_COOLER;if(Td<h.sat.T){h.drainState=ppsState('pt',h.ph,Td);h.drain=h.drainState.h;}}
 // Reheater of a nuclear unit: 1-stage (live steam) or 2-stage (top HP extraction + live steam).
 const liveSat=tpl.nuclear?ppsState('px',p0,0):null;
 const sepSat=sep?ppsState('px',pRh,0):null;
 const sepPump=sep&&dea.ph>pRh?pump(sepSat,dea.ph):{h:sepSat?sepSat.h:0,w:0,state:sepSat||deaSat};
 const msrStages=tpl.nuclear?(tpl.msrStages||1):0;
 let rh1=afterSep,activeStage1=false;
 if(tpl.nuclear&&msrStages===2){
  const tMsr1Target=Math.min(Trh-1,hp[0].sat.T-12);
  if(tMsr1Target>afterSep.T+1){rh1=ppsState('pt',pHot,tMsr1Target);activeStage1=true;}
 }
 const feedDrain=!!tpl.feedDrain&&tpl.nuclear,msrPump=feedDrain?pump(liveSat,tpl.pFeed):null;
 for(const h of heaters)h.alpha=0;
 let alphaRh1=0,alphaRh2=0,gFeed=1,drainIn=0,drainH=0,result;
 for(let iter=0;iter<200;iter++){
  const flowHP=1-alphaRh2;gFeed=feedDrain?1-alphaRh2:1;
  // Top HP heater receives live-steam reheater drain (stage 2) and HP-extraction reheater drain (stage 1).
  drainIn=tpl.nuclear&&!feedDrain?alphaRh2:0;drainH=tpl.nuclear?liveSat.h:0;
  const before=heaters.map(h=>h.alpha);
  for(let i=0;i<hp.length;i++){
   const h=hp[i];
   const extra=i===0&&alphaRh1>0?alphaRh1*(h.sat.h-h.drain):0;
   const a=(gFeed*(h.out-h.in)-drainIn*(drainH-h.drain)-extra)/(h.ext.h-h.drain);
   h.alpha=a;drainIn+=a+(i===0?alphaRh1:0);drainH=h.drain;
  }
  const hpDrains=drainIn,hpDrainH=drainH;
  const hpExtSum=hpHeaters.reduce((s,h)=>s+h.alpha,0)+alphaRh1;
  const flowAtSep=flowHP-hpExtSum;
  const sepWater=sep?flowAtSep*sep.water:0,flowRh=flowAtSep-sepWater;
  const newAlphaRh1=activeStage1?flowRh*(rh1.h-afterSep.h)/(hp[0].ext.h-hp[0].sat.h):0;
  const newAlphaRh2=tpl.nuclear?flowRh*(rh.h-rh1.h)/(live.h-liveSat.h):0;
  const lpIn=lp.length?lp[0].out:cp.h,sepH=sep?sepPump.h:0;
  const rest=gFeed-hpDrains-sepWater,ad=(gFeed*deaSat.h-rest*lpIn-hpDrains*hpDrainH-sepWater*sepH)/(dea.ext.h-lpIn);
  dea.alpha=ad;const Gc=rest-ad;
  let dIn=0,dH=0;for(const h of lp){const a=(Gc*(h.out-h.in)-dIn*(dH-h.drain))/(h.ext.h-h.drain);h.alpha=a;dIn+=a;dH=h.drain;}
  result={flowHP,flowAtSep,sepWater,flowRh,Gc,hpDrains,hpDrainH,lpDrains:dIn,lpDrainH:dH};
  const err=Math.max(Math.abs(newAlphaRh1-alphaRh1),Math.abs(newAlphaRh2-alphaRh2),...heaters.map((h,i)=>Math.abs(h.alpha-before[i])));
  alphaRh1=newAlphaRh1;alphaRh2=newAlphaRh2;
  if(err<1e-12)break;
 }
 const alphaRh=alphaRh1+alphaRh2;
 if(heaters.some(h=>!(h.alpha>=0)))throw Error('pp.error.schemeHeater');
 // Turbine work per kg live steam, section by section.
 let flow=result.flowHP,workHP=0,prev=live;
 for(const h of hpHeaters){workHP+=flow*(prev.h-h.ext.h);prev=h.ext;flow-=h.alpha+(h===hp[0]?alphaRh1:0);}
 workHP+=flow*(prev.h-hpExhaust.h);
 prev=rh;flow=result.flowRh;let workLP=0;
 for(const h of lpHeaters){workLP+=flow*(prev.h-h.ext.h);prev=h.ext;flow-=h.alpha;}
 workLP+=flow*(prev.h-exhaust.h);const condFlow=flow,work=workHP+workLP;
 const pumpWork=result.Gc*cp.w+gFeed*fp.w+(feedDrain?alphaRh2*msrPump.w:0)+result.sepWater*sepPump.w,net=work*etaEM-pumpWork;
 const feedOut=feedDrain?gFeed*hp[0].out+alphaRh2*msrPump.h:hp[0].out,feedState=feedDrain?ppsState('ph',tpl.pFeed,feedOut):hp[0].outState,qIn=(live.h-feedOut)+(tpl.nuclear?0:result.flowRh*(rh.h-hpExhaust.h));
 const eta=net/qIn,D0=power/net;
 // First-law balance check: heat in = net work + condenser loss + generator loss.
 const qCond=condFlow*(exhaust.h-cond.h)+result.lpDrains*(result.lpDrainH-cond.h);
 // Component-level physical flow exergy balance (kJ/kg live steam).
 const ref=referenceState(p0ref,T0ref),ex=s=>flowExergy(s,ref);
 const hpLastDrainState=hp.at(-1).drainState,lpLastDrainState=lp.length?lp.at(-1).drainState:cond,lpOutState=lp.length?lp[0].outState:cp.state;
 const exIn=(ex(live)-ex(feedState))+(tpl.nuclear?0:result.flowRh*(ex(rh)-ex(hpExhaust)));
 const I_hp=result.flowHP*ex(live)-hpHeaters.reduce((s,h)=>s+h.alpha*ex(h.ext),0)-alphaRh1*ex(hp[0].ext)-result.flowAtSep*ex(hpExhaust)-workHP;
 const I_msr=tpl.nuclear?result.flowAtSep*ex(hpExhaust)+alphaRh2*ex(live)+alphaRh1*ex(hp[0].ext)-result.flowRh*ex(rh)-(sep?result.sepWater*ex(sepSat):0)-alphaRh2*ex(liveSat)-alphaRh1*ex(hp[0].sat):0;
 const I_lp=result.flowRh*ex(rh)-lpHeaters.reduce((s,h)=>s+h.alpha*ex(h.ext),0)-condFlow*ex(exhaust)-workLP;
 const I_cond=condFlow*(ex(exhaust)-ex(cond))+result.lpDrains*(ex(lpLastDrainState)-ex(cond));
 const I_hph=hp.reduce((s,h)=>s+h.alpha*ex(h.ext),0)+(tpl.nuclear?(feedDrain?0:alphaRh2*ex(liveSat))+alphaRh1*ex(hp[0].sat):0)-result.hpDrains*ex(hpLastDrainState)-gFeed*(ex(hp[0].outState)-ex(fp.state))+(feedDrain?gFeed*ex(hp[0].outState)+alphaRh2*ex(msrPump.state)-ex(feedState):0);
 const I_dea=dea.alpha*ex(dea.ext)+result.hpDrains*ex(hpLastDrainState)+(sep?result.sepWater*ex(sepPump.state):0)+result.Gc*ex(lpOutState)-gFeed*ex(deaSat);
 const I_lph=lp.reduce((s,h)=>s+h.alpha*ex(h.ext),0)-result.lpDrains*ex(lpLastDrainState)-result.Gc*(ex(lpOutState)-ex(cp.state));
 const I_pumps=pumpWork-(result.Gc*(ex(cp.state)-ex(cond))+gFeed*(ex(fp.state)-ex(deaSat))+(feedDrain?alphaRh2*(ex(msrPump.state)-ex(liveSat)):0)+(sep?result.sepWater*(ex(sepPump.state)-ex(sepSat)):0));
 const I_gen=work*(1-etaEM);
 const compList=[['hpTurbine',I_hp],...(tpl.nuclear?[['msr',I_msr]]:[]),['lpTurbine',I_lp],['condenser',I_cond],['hpHeaters',I_hph],['deaerator',I_dea],['lpHeaters',I_lph],['pumps',I_pumps],['generator',I_gen]];
 const exLoss=compList.reduce((s,[,v])=>s+v,0);
 const exergy={ref:{p:p0ref,T:T0ref},exIn,exLoss,etaEx:net/exIn,balance:exIn-net-exLoss,components:compList.map(([id,loss])=>({id,loss,share:exIn>0?loss/exIn:0}))};
 const notes=[];if(exhaust.x!=null&&exhaust.x<.86)notes.push('pp.note.exhaustMoisture');
 return {template:o.template,nuclear:tpl.nuclear,msrStages,deaAboveRh,live,hpExhaust,afterSep,rh1,rh,exhaust,feedOut,TfeedOut:feedState.T,gFeed,feedDrain,msrPump,liveSat,cond,deaSat,cp,fp,sepPump,sepState:sepSat,hpDrains:result.hpDrains,hpDrainH:result.hpDrainH,lpDrains:result.lpDrains,lpDrainH:result.lpDrainH,
  alphaRh,alphaRh1,alphaRh2,sepWater:result.sepWater,sepShare:sep?sep.water:0,flowAtSep:result.flowAtSep,flowRh:result.flowRh,heaters,dea,Gc:result.Gc,workHP,workLP,work,pumpWork,net,qIn,eta,D0,Q:D0*qIn,condFlow,qCond,
  balance:qIn-net-qCond-work*(1-etaEM),exergy,line,notes};
}
