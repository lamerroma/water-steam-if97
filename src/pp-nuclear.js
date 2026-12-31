// Nuclear safety and primary-coolant chemistry modules for PWR/VVER coursework:
//  - Residual decay heat (ANSI/ANS-5.1-1971/1973 piecewise + U-239/Np-239 actinides;
//    Way–Wigner 1948) and spent-fuel pool heat-up / boil-off time using IF97.
//  - Pressurizer adiabatic/isentropic pressure response to surge (in/out) with
//    spray condensation and heater evaporation energy balances using IF97.
//  - High-temperature primary coolant pH_T for VVER (H3BO3 + KOH) and PWR
//    (B + LiOH) using IAPWS R11-07 ionization pKw, IAPWS R8-97 dielectric
//    constant, Debye–Hückel activity and Mesmer–Baes–Sweeton (1972) log Q11.
// Units inside formulas: MPa (abs), K, kJ/kg, m³/kg, m³, s, MW, mol/kg.
import {calculate} from './engine.js';
import {ionizationPKw} from './water-extra-properties.js';
import {dielectric} from './dielectric.js';

export const PPN_DECAY_MODELS=['ans51','way-wigner'];
export const PPN_PZR_MODES=['volume','temp'];
export const PPN_CHEM_MODES=['vver','pwr'];

const PPN_LN2=Math.LN2;
const PPN_LU=PPN_LN2/(23.45*60);
const PPN_LNP=PPN_LN2/(2.3565*86400);
const PPN_M_H3BO3=61.833;
const PPN_M_B=10.811;
const PPN_M_K=39.0983;
const PPN_M_LI=6.941;

function ppnAns51Inf(t){
 if(t<=0)return 0;
 if(t<=10)return .0603*Math.pow(t,-.0639);
 if(t<=150)return .0766*Math.pow(t,-.181);
 if(t<=4e6)return .130*Math.pow(t,-.283);
 return .266*Math.pow(t,-.335);
}

// Decay heat fraction P(t)/P0 after shutdown time t (s) and operating time T0 (s).
export function ppnDecayFraction(model,t,T0,{safetyFactor=1,R=.7}={}){
 if(!PPN_DECAY_MODELS.includes(model))throw Error('pp.error.method');
 const ts=Math.max(t,1e-3),T=Math.max(T0,1);
 if(model==='way-wigner'){
  const fp=Math.max(0,.0622*(Math.pow(ts,-.2)-Math.pow(ts+T,-.2)))*safetyFactor;
  return {total:fp,fp,act:0,u239:0,np239:0};
 }
 const fp=Math.max(0,ppnAns51Inf(ts)-ppnAns51Inf(ts+T))*safetyFactor;
 const buildupU=1-Math.exp(-PPN_LU*T);
 const u239=(.474/200)*R*buildupU*Math.exp(-PPN_LU*ts);
 const buildupNp=1-(PPN_LNP*Math.exp(-PPN_LU*T)-PPN_LU*Math.exp(-PPN_LNP*T))/(PPN_LNP-PPN_LU);
 const nNp=buildupNp*Math.exp(-PPN_LNP*ts)+buildupU*(PPN_LNP/(PPN_LNP-PPN_LU))*(Math.exp(-PPN_LU*ts)-Math.exp(-PPN_LNP*ts));
 const np239=(.419/200)*R*Math.max(0,nNp);
 return {total:fp+u239+np239,fp,act:u239+np239,u239,np239};
}

function ppnIntegrateEnergy(model,P0,T0,opts,tStart,tEnd){
 if(!(tEnd>tStart))return 0;
 const segments=16,nSub=4;
 const aLog=Math.log(Math.max(tStart,1e-3)),bLog=Math.log(tEnd);
 const useLog=tEnd/Math.max(tStart,1e-3)>1.5;
 let total=0;
 for(let s=0;s<segments;s++){
  const a=useLog?Math.exp(aLog+(bLog-aLog)*s/segments):tStart+(tEnd-tStart)*s/segments;
  const b=useLog?Math.exp(aLog+(bLog-aLog)*(s+1)/segments):tStart+(tEnd-tStart)*(s+1)/segments;
  const h=(b-a)/nSub;
  let sum=ppnDecayFraction(model,a,T0,opts).total+ppnDecayFraction(model,b,T0,opts).total;
  for(let k=1;k<nSub;k++)sum+=(k%2===0?2:4)*ppnDecayFraction(model,a+k*h,T0,opts).total;
  total+=sum*h/3;
 }
 return P0*total;
}

function ppnSolveTimeForEnergy(model,P0,T0,opts,tStart,targetMJ){
 if(!(targetMJ>0))return 0;
 const maxDt=3.1536e8; // 10 years
 let hi=60;
 while(hi<maxDt&&ppnIntegrateEnergy(model,P0,T0,opts,tStart,tStart+hi)<targetMJ)hi=Math.min(hi*2,maxDt);
 if(ppnIntegrateEnergy(model,P0,T0,opts,tStart,tStart+hi)<targetMJ)return null;
 let lo=0;
 for(let i=0;i<50;i++){
  const mid=(lo+hi)/2;
  if(ppnIntegrateEnergy(model,P0,T0,opts,tStart,tStart+mid)<targetMJ)lo=mid;else hi=mid;
  if(hi-lo<Math.max(1e-2,1e-6*mid))break;
 }
 return (lo+hi)/2;
}

// Residual decay heat and spent-fuel pool heat-up / boil-off calculation.
// Units: P0 MW, tOpDays days, tCoolHours h, poolVolume m³, poolT0 K, poolP MPa, poolArea m², boilDepth m.
export function ppnDecayHeat({model='ans51',P0,tOpDays,tCoolHours,safetyFactor=1,R=.7,poolVolume,poolT0,poolP=.101325,poolArea,boilDepth}){
 for(const [k,v] of [['power',P0],['pressure',poolP],['temperature',poolT0]])if(!Number.isFinite(v)||v<=0)throw Error('pp.error.'+k);
 if(!PPN_DECAY_MODELS.includes(model))throw Error('pp.error.method');
 if(!(tOpDays>0&&Number.isFinite(tOpDays))||!(tCoolHours>0&&Number.isFinite(tCoolHours)))throw Error('pp.error.time');
 if(!(safetyFactor>=1&&safetyFactor<=2)||!(R>=0&&R<=2))throw Error('pp.error.coefficient');
 if(!(poolVolume>0&&poolArea>0&&boilDepth>=0)||poolP>=22||poolArea*boilDepth>poolVolume)throw Error('pp.error.poolVolume');
 const satL=calculate('px',poolP,0).state,satV=calculate('px',poolP,1).state,init=calculate('pt',poolP,poolT0).state;
 if(!init||!satL||!satV||init.T>=satL.T)throw Error('pp.error.poolSubcooled');
 const hfg=satV.h-satL.h,T0=tOpDays*86400,t0=tCoolHours*3600,opts={safetyFactor,R};
 const frac=ppnDecayFraction(model,t0,T0,opts),Pnow=P0*frac.total;
 const mWater=poolVolume*init.rho,QboilMJ=mWater*(satL.h-init.h)/1e3;
 const mBoil=poolArea*boilDepth*satL.rho,QuncoverMJ=mBoil*hfg/1e3;
 const dtBoil=ppnSolveTimeForEnergy(model,P0,T0,opts,t0,QboilMJ);
 const Pboil=dtBoil!=null?P0*ppnDecayFraction(model,t0+dtBoil,T0,opts).total:null;
 const evapRateBoil=Pboil!=null?Pboil*1e3/hfg:null;
 const dtUncover=dtBoil!=null&&QuncoverMJ>0?ppnSolveTimeForEnergy(model,P0,T0,opts,t0+dtBoil,QuncoverMJ):dtBoil!=null&&boilDepth===0?0:null;
 const dtTotal=dtBoil!=null&&dtUncover!=null?dtBoil+dtUncover:null;
 const baseTimes=[t0,3600,6*3600,24*3600,72*3600,7*86400,30*86400,365*86400].filter(t=>t>=t0);
 if(dtBoil!=null)baseTimes.push(t0+dtBoil);
 if(dtTotal!=null)baseTimes.push(t0+dtTotal);
 const sorted=[...new Set(baseTimes.map(v=>+v.toPrecision(8)))].sort((a,b)=>a-b);
 const milestones=sorted.map(t=>{const f=ppnDecayFraction(model,t,T0,opts);return {tHours:t/3600,P:P0*f.total,frac:f.total,fp:f.fp,act:f.act};});
 const tEnd=Math.max(t0+24*3600,dtTotal!=null?t0+dtTotal*1.2:dtBoil!=null?t0+dtBoil*2:t0*10);
 const logA=Math.log(t0),logB=Math.log(tEnd),curve=[];
 for(let i=0;i<=40;i++){const t=Math.exp(logA+(logB-logA)*i/40);curve.push([t/3600,P0*ppnDecayFraction(model,t,T0,opts).total]);}
 const notes=['pp.note.decayHeat'];
 if(model==='ans51'&&safetyFactor>1)notes.push('pp.note.decaySafetyFactor');
 if(dtBoil==null)notes.push('pp.note.poolNoBoil');
 return {model,P0,T0,t0,Tsat:satL.T,hfg,mWater,QboilMJ,mBoil,QuncoverMJ,fracNow:frac.total,Pnow,Pboil,evapRateBoil,dtBoil,dtUncover,dtTotal,milestones,curve,notes};
}

// VVER/PWR pressurizer surge response: isentropic steam compression/expansion
// vs adiabatic thermodynamic equilibrium, plus spray/heater control requirements.
// Units: p1 MPa, Vtot/Vw1/dV/Vloop m³, T K, Qheater kJ, m kg.
export function ppnPressurizer({p1=15.7,Vtot=79,Vw1=55,surgeMode='volume',dV=0,Vloop=370,Tavg1=578.15,Tavg2=588.15,Tspray=563.15}){
 if(!(p1>=.5&&p1<=21.5))throw Error('pp.error.pressure');
 if(!(Vtot>0&&Vw1>0&&Vw1<Vtot))throw Error('pp.error.pzrVolume');
 if(!PPN_PZR_MODES.includes(surgeMode))throw Error('pp.error.method');
 const w1=calculate('px',p1,0).state,g1=calculate('px',p1,1).state;
 if(!(Tspray>273.15&&Tspray<w1.T))throw Error('pp.error.pzrSpray');
 let surgeV=dV;
 if(surgeMode==='temp'){
  if(!(Vloop>0&&Tavg1>273.15&&Tavg2>273.15&&Tavg1<w1.T&&Tavg2<w1.T))throw Error('pp.error.temperature');
  const s1=calculate('pt',p1,Tavg1).state,s2=calculate('pt',p1,Tavg2).state;
  surgeV=Vloop*(s2.v/s1.v-1);
 }else if(!Number.isFinite(dV))throw Error('pp.error.pzrVolume');
 const Vw2=Vw1+surgeV;
 if(!(Vw2>0&&Vw2<Vtot))throw Error('pp.error.pzrVolume');
 const Vg1=Vtot-Vw1,mw1=Vw1/w1.v,mg1=Vg1/g1.v,mTot1=mw1+mg1,U1=mw1*w1.u+mg1*g1.u;
 const pzrPoint=dv=>{
  const Vg2=Vg1-dv,vg2=Vg2/mg1;
  const g2s=calculate('vs',vg2,g1.s).state;
  const mIn=dv/w1.v,mTot2=mTot1+mIn,U2=U1+mIn*w1.h,v2=Vtot/mTot2,u2=U2/mTot2;
  const uSatRes=p=>{const l=calculate('px',p,0).state,g=calculate('px',p,1).state;return l.u+((v2-l.v)/(g.v-l.v))*(g.u-l.u)-u2;};
  let pEq,TEq,xEq;
  const fLo=uSatRes(.05),fHi=uSatRes(22.02);
  if(fLo*fHi<=0){
   let lo=.05,hi=22.02;
   for(let i=0;i<50;i++){const mid=(lo+hi)/2;if(uSatRes(mid)*fLo<=0)hi=mid;else lo=mid;if(hi-lo<1e-6)break;}
   pEq=(lo+hi)/2;const l=calculate('px',pEq,0).state,g=calculate('px',pEq,1).state;
   TEq=l.T;xEq=Math.min(Math.max((v2-l.v)/(g.v-l.v),0),1);
  }else{
   const eq=calculate('uv',u2,v2).state;
   pEq=eq.p;TEq=eq.T;xEq=eq.x??(eq.T>calculate('px',eq.p,0).state.T?1:0);
  }
  return {dv,pIsen:g2s.p,TgIsen:g2s.T,pEq,TEq,xEq,dmSteam:mTot2*xEq-mg1};
 };
 const point=pzrPoint(surgeV);
 let mSpray=0,mCondSpray=0,mEvapHeater=0,Qheater=0;
 if(surgeV>0){
  const sprayState=calculate('pt',p1,Tspray).state;
  const denom=((w1.h-sprayState.h)/(g1.h-w1.h))*(g1.v-w1.v)-w1.v;
  mSpray=denom>0?surgeV/denom:null;
  mCondSpray=mSpray!=null?mSpray*(w1.h-sprayState.h)/(g1.h-w1.h):null;
 }else if(surgeV<0){
  mEvapHeater=Math.abs(surgeV)/(g1.v-w1.v);
  Qheater=mEvapHeater*(g1.h-w1.h);
 }
 const maxSpan=Math.max(Math.abs(surgeV)*1.4,.25*Math.min(Vw1,Vg1));
 const dvMin=-Math.min(.6*Vw1,maxSpan),dvMax=Math.min(.6*Vg1,maxSpan),curve=[];
 for(let i=0;i<=24;i++){
  const dv=dvMin+(dvMax-dvMin)*i/24,pt=pzrPoint(dv);
  curve.push({dv,pIsen:pt.pIsen,pEq:pt.pEq});
 }
 const notes=['pp.note.pressurizer'];
 return {p1,Tsat1:w1.T,Vtot,Vw1,Vg1,mw1,mg1,surgeV,Vw2,pIsen:point.pIsen,TgIsen:point.TgIsen,pEq:point.pEq,TEq:point.TEq,xEq:point.xEq,dmSteam:point.dmSteam,mSpray,mCondSpray,mEvapHeater,Qheater,curve,notes};
}

function ppnSolvePhAt(p,T,cB,cAlk){
 const st=calculate('pt',p,T).state,sat=calculate('px',p,0).state;
 if(!st||!sat||T>=sat.T)return null;
 const pKw=ionizationPKw(T,st.rho,p),eps=dielectric(T,st.rho);
 if(pKw==null||eps==null)return null;
 const Kw=Math.pow(10,-pKw),ADH=1.824829238e6*Math.sqrt(st.rho/1000)/Math.pow(eps*T,1.5);
 let I=Math.max(cAlk,1e-7),gamma1=1,logQ11=0,pH=7,mH=1e-7,mOH=1e-7,mBorate=0;
 for(let iter=0;iter<14;iter++){
  const rtI=Math.sqrt(Math.max(I,0));
  gamma1=Math.pow(10,-(ADH*rtI)/(1+1.5*rtI));
  logQ11=1573.21/T+28.6059+.012078*T-13.2258*Math.log10(T)+(.3250-.00033*T)*I-.0912*Math.pow(I,1.5);
  const Q11=Math.pow(10,logQ11);
  const bal=ph=>{const h=Math.pow(10,-ph)/gamma1,oh=Kw/(gamma1*gamma1*h),b=cB*(Q11*oh)/(1+Q11*oh);return h+cAlk-oh-b;};
  let lo=.5,hi=13.5;
  for(let k=0;k<60;k++){const mid=(lo+hi)/2;if(bal(mid)>0)lo=mid;else hi=mid;}
  pH=(lo+hi)/2;mH=Math.pow(10,-pH)/gamma1;mOH=Kw/(gamma1*gamma1*mH);mBorate=cB*(Q11*mOH)/(1+Q11*mOH);
  const nextI=.5*(mH+cAlk+mOH+mBorate);
  if(Math.abs(nextI-I)<1e-12){I=nextI;break;}
  I=nextI;
 }
 return {T,p,rho:st.rho,pKw,pHn:.5*pKw,eps,pH,dpH:pH-.5*pKw,pKaB:pKw-logQ11,gamma1,I,mH,mOH,mBorate,chargeBalance:mH+cAlk-mOH-mBorate,borateShare:cB>0?mBorate/cB:0};
}

// High-temperature primary coolant pH_T for VVER (H3BO3 + KOH) or PWR (B + LiOH).
export function ppnWaterChemistry({mode='vver',p=15.7,T=573.15,h3bo3Gkg=3,kMgkg=10,bPpm=524,liPpm=1.8}){
 if(!PPN_CHEM_MODES.includes(mode))throw Error('pp.error.method');
 if(!(p>0&&p<22))throw Error('pp.error.pressure');
 if(!(T>=293.15&&T<=623.15))throw Error('pp.error.temperature');
 let cB,cAlk,bPpmVal,h3bo3Val;
 if(mode==='vver'){
  if(!(h3bo3Gkg>=0&&kMgkg>=0&&Number.isFinite(h3bo3Gkg)&&Number.isFinite(kMgkg)))throw Error('pp.error.coefficient');
  cB=h3bo3Gkg/PPN_M_H3BO3;cAlk=(kMgkg*1e-3)/PPN_M_K;bPpmVal=cB*PPN_M_B*1e3;h3bo3Val=h3bo3Gkg;
 }else{
  if(!(bPpm>=0&&liPpm>=0&&Number.isFinite(bPpm)&&Number.isFinite(liPpm)))throw Error('pp.error.coefficient');
  cB=(bPpm*1e-3)/PPN_M_B;cAlk=(liPpm*1e-3)/PPN_M_LI;bPpmVal=bPpm;h3bo3Val=cB*PPN_M_H3BO3;
 }
 const op=ppnSolvePhAt(p,T,cB,cAlk);
 if(!op)throw Error('pp.error.chemState');
 const ref25=ppnSolvePhAt(.101325,298.15,cB,cAlk);
 const satT=calculate('px',p,0).state.T,tMax=Math.min(340,satT-273.15-2),curve=[];
 for(let i=0;i<=24;i++){
  const tC=25+(tMax-25)*i/24,pt=ppnSolvePhAt(Math.max(p,.101325),tC+273.15,cB,cAlk);
  if(pt)curve.push({tC,pH:pt.pH,pHn:pt.pHn});
 }
 const notes=['pp.note.chemModel'];
 if(T>573.15)notes.push('pp.note.chemHighT');
 if(cB>.05)notes.push('pp.note.chemPolyborate');
 return {mode,op,ref25,bPpm:bPpmVal,h3bo3Gkg:h3bo3Val,cB,cAlk,curve,notes};
}

const PPN_GAMMA_I=.0639;
const PPN_GAMMA_X=.00237;
const PPN_LI=Math.LN2/(6.57*3600);
const PPN_LX=Math.LN2/(9.14*3600);

// Xenon-135 / Iodine-135 transient poisoning (U-235 thermal fission; Lamarsh / Duderstadt & Hamilton).
// Concentrations are normalized by macroscopic fission cross-section Σf (I/Σf, X/Σf).
export function ppnXenon({phi0=3e13,powerFinalPct=0,sigmaXMb=2,sfSa=.6,rhoMarginPct=4,hours=72}={}){
 if(!(phi0>0&&Number.isFinite(phi0)))throw Error('pp.error.coefficient');
 if(!(powerFinalPct>=0&&powerFinalPct<=150&&Number.isFinite(powerFinalPct)))throw Error('pp.error.coefficient');
 if(!(sigmaXMb>0&&Number.isFinite(sigmaXMb))||!(sfSa>=.1&&sfSa<=1&&Number.isFinite(sfSa)))throw Error('pp.error.coefficient');
 if(!(rhoMarginPct>=0&&Number.isFinite(rhoMarginPct))||!(hours>=1&&hours<=240&&Number.isFinite(hours)))throw Error('pp.error.time');
 const sigmaX=sigmaXMb*1e-18,phi1=phi0*(powerFinalPct/100);
 const mu0=PPN_LX+sigmaX*phi0,mu1=PPN_LX+sigmaX*phi1;
 const I0=PPN_GAMMA_I*phi0/PPN_LI,X0=(PPN_GAMMA_I+PPN_GAMMA_X)*phi0/mu0;
 const I1=PPN_GAMMA_I*phi1/PPN_LI,X1=(PPN_GAMMA_I+PPN_GAMMA_X)*phi1/mu1;
 const xeAt=tSec=>{
  const dI=I0-I1,dMu=mu1-PPN_LI;
  const transfer=Math.abs(dMu)<1e-11?PPN_LI*dI*tSec*Math.exp(-PPN_LI*tSec):(PPN_LI*dI/dMu)*(Math.exp(-PPN_LI*tSec)-Math.exp(-mu1*tSec));
  const X=X1+(X0-X1)*Math.exp(-mu1*tSec)+transfer;
  const I=I1+dI*Math.exp(-PPN_LI*tSec);
  const rhoPct=100*sfSa*sigmaX*Math.max(X,0);
  return {tSec,I,X,rhoPct};
 };
 const rhoEq0=xeAt(0).rhoPct,rhoEq1=100*sfSa*sigmaX*X1,tMax=hours*3600;
 let bestIdx=0,bestRho=-1;
 const scanN=240,step=tMax/scanN;
 for(let i=0;i<=scanN;i++){const v=xeAt(i*step).rhoPct;if(v>bestRho){bestRho=v;bestIdx=i;}}
 let ga=Math.max(0,(bestIdx-1)*step),gb=Math.min(tMax,(bestIdx+1)*step);
 const phiG=(Math.sqrt(5)-1)/2;
 let gc=gb-phiG*(gb-ga),gd=ga+phiG*(gb-ga),fc=xeAt(gc).rhoPct,fd=xeAt(gd).rhoPct;
 for(let i=0;i<30;i++){if(fc<fd){ga=gc;gc=gd;fc=fd;gd=ga+phiG*(gb-ga);fd=xeAt(gd).rhoPct;}else{gb=gd;gd=gc;fd=fc;gc=gb-phiG*(gb-ga);fc=xeAt(gc).rhoPct;}}
 const tPeakSec=(ga+gb)/2,rhoPeakPct=xeAt(tPeakSec).rhoPct;
 let tEnter=null,tExit=null,deadHours=0;
 if(rhoMarginPct>0&&rhoPeakPct>rhoMarginPct){
  if(rhoEq0>=rhoMarginPct)tEnter=0;
  else{
   let lo=0,hi=tPeakSec;
   for(let i=0;i<50;i++){const mid=(lo+hi)/2;if(xeAt(mid).rhoPct<rhoMarginPct)lo=mid;else hi=mid;}
   tEnter=(lo+hi)/2;
  }
  const tExitLimit=Math.max(tMax,140*3600);
  if(xeAt(tExitLimit).rhoPct<rhoMarginPct){
   let lo=tPeakSec,hi=tExitLimit;
   for(let i=0;i<55;i++){const mid=(lo+hi)/2;if(xeAt(mid).rhoPct>rhoMarginPct)lo=mid;else hi=mid;}
   tExit=(lo+hi)/2;
   deadHours=(tExit-tEnter)/3600;
  }else deadHours=null;
 }
 const curve=[];
 for(let i=0;i<=60;i++){const h=hours*i/60,pt=xeAt(h*3600);curve.push({h,rhoPct:pt.rhoPct,margin:rhoMarginPct});}
 const rawMilestones=[0,2,4,6,8,10,12,16,24,36,48,72,96,120,168,240].filter(h=>h<=hours);
 const tPeakH=tPeakSec/3600;
 rawMilestones.push(+tPeakH.toFixed(2));
 const milestones=[...new Set(rawMilestones)].sort((a,b)=>a-b).map(h=>{const pt=xeAt(h*3600);return {h,rhoPct:pt.rhoPct,relX:X0>0?pt.X/X0:0,relI:I0>0?pt.I/I0:0};});
 const notes=['pp.note.xenon'];
 if(rhoMarginPct>0&&rhoPeakPct>rhoMarginPct)notes.push('pp.note.xenonDeadTime');
 return {phi0,phi1,powerFinalPct,sigmaXMb,sfSa,rhoMarginPct,hours,rhoEq0,rhoEq1,tPeakH,rhoPeakPct,tEnterH:tEnter==null?null:tEnter/3600,tExitH:tExit==null?null:tExit/3600,deadHours,curve,milestones,notes};
}

// Single-phase natural circulation loop steady-state balance on IF97 properties.
// Driving head Δρ·g·ΔH balanced against loop hydraulic resistance calibrated at (Gnom, dpNom).
export function ppnNaturalCirc({p=15.7,Tcold=558.15,dH=7.5,Gnom=17600,dpNom=.65,Qcore=60}={}){
 if(!(p>=.1&&p<22&&Number.isFinite(p)))throw Error('pp.error.pressure');
 if(!(Tcold>273.15&&Number.isFinite(Tcold)))throw Error('pp.error.temperature');
 if(!(dH>0&&Number.isFinite(dH))||!(Gnom>0&&Number.isFinite(Gnom))||!(dpNom>0&&Number.isFinite(dpNom))||!(Qcore>0&&Number.isFinite(Qcore)))throw Error('pp.error.coefficient');
 const sat=calculate('px',p,0).state,cold=calculate('pt',p,Tcold).state;
 if(!sat||!cold||cold.T>=sat.T-1)throw Error('pp.error.ncSubcooled');
 const Kloop=2*cold.rho*(dpNom*1e6)/(Gnom*Gnom);
 const dpDriveMax=Math.max(cold.rho-sat.rho,0)*9.80665*dH;
 const Gmax=Math.sqrt((cold.rho+sat.rho)*dpDriveMax/Kloop);
 const Qmax=Gmax*(sat.h-cold.h)/1e3;
 const solveAtQ=qMW=>{
  if(qMW>=Qmax*.9999)return null;
  const Gmin=(qMW*1e3)/(sat.h-cold.h);
  const evalG=G=>{
   const hHot=cold.h+(qMW*1e3)/G,hot=calculate('ph',p,hHot).state;
   const dpDrive=Math.max(cold.rho-hot.rho,0)*9.80665*dH;
   const dpLoss=Kloop*G*G/(cold.rho+hot.rho);
   return {val:dpDrive-dpLoss,hot,dpDrive,dpLoss};
  };
  let lo=Gmin*1.0001,hi=Math.max(Gmax*1.1,Gmin*4);
  let rLo=evalG(lo),rHi=evalG(hi);
  if(rLo.val<0)return null;
  while(rHi.val>0&&hi<Gnom){hi*=2;rHi=evalG(hi);}
  if(rHi.val>0)return null;
  for(let i=0;i<55;i++){
   const mid=(lo+hi)/2,rm=evalG(mid);
   if(rm.val>0)lo=mid;else hi=mid;
   if(hi-lo<1e-6*Math.max(1,mid))break;
  }
  const G=(lo+hi)/2,fin=evalG(G);
  return {Q:qMW,G,flowPct:100*G/Gnom,Thot:fin.hot.T,dT:fin.hot.T-cold.T,subcooling:sat.T-fin.hot.T,dpDrive:fin.dpDrive,dpLoss:fin.dpLoss,rhoHot:fin.hot.rho};
 };
 const op=solveAtQ(Qcore),curve=[],tableRows=[];
 for(let i=1;i<=20;i++){
  const q=Qmax*(.05+.90*(i-1)/19),pt=solveAtQ(q);
  if(pt){curve.push({Q:pt.Q,ThotC:pt.Thot-273.15,TsatC:sat.T-273.15});if(i%2===1||i===20)tableRows.push(pt);}
 }
 const notes=['pp.note.naturalCirc'];
 if(!op)notes.push('pp.note.ncBoiling');
 return {p,Tcold,Tsat:sat.T,dH,Gnom,dpNom,Qcore,Kloop,Qmax,Gmax,boiling:!op,op,curve,tableRows,notes};
}
