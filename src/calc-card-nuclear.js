import {calculate} from './engine.js';
import {CARD_K,cardSym} from './calc-card.js';
import {PPN_LU,PPN_LNP,ppnAns51Coef,ppnDecayFraction,ppnDecayHeat,ppnIntegrateEnergy,ppnPressurizer,ppnWaterChemistry,ppnXenon,ppnNaturalCirc,ppnContainment,ppnHydroAccum,ppnSamarium} from './pp-nuclear.js';
// Reference cards of the nuclear safety and water chemistry group. Typical values were
// checked against the publications named in the card, not taken from memory.
const cardSat=(p,x)=>calculate('px',p,x).state,cardHour=['год',1/3600];

// ANS reference curve (infinite operation), time s -> P/P0: McMaster Nuclear Reactor
// Technical Report 1998-03, appendix 2.
export const CARD_ANS_CURVE=[[1,.0625],[10,.05],[100,.0331],[1e3,.0185],[1e4,.00965],[1e5,.00475],[1e6,.00267],[1e7,.00117]];
const cardAnsRow=([t,f])=>({label:'card.dh.c.'+t,now:x=>100*(x.R==null?.0622*t**-.2:ppnAns51Coef(t)[0]*t**-ppnAns51Coef(t)[1]),ref:100*f,unit:'%'});
const CARD_DECAY_HEAT={
 symbols:{
  t:cardSym('t','card.dh.t','pp.u.sec'),T:cardSym(['T','0'],'card.dh.T','pp.u.sec'),k:cardSym('k','card.dh.k'),
  a1:cardSym(['a','1'],'card.dh.a1'),b1:cardSym(['b','1'],'card.dh.b1'),a2:cardSym(['a','2'],'card.dh.a2'),b2:cardSym(['b','2'],'card.dh.b2'),
  fp:cardSym(['f','@fp'],'card.dh.fp'),R:cardSym('R','card.dh.R'),lU:cardSym(['λ','U'],'card.dh.lU','1/с'),lN:cardSym(['λ','Np'],'card.dh.lN','1/с'),
  sU:cardSym(['s','U'],'card.dh.sU'),sN:cardSym(['s','Np'],'card.dh.sN'),y:cardSym('y','card.dh.y'),U:cardSym(['f','U'],'card.dh.U'),Np:cardSym(['f','Np'],'card.dh.Np'),
  f:cardSym('f','card.dh.f'),P0:cardSym(['P','0'],'pp.f.dhP0','МВт'),P:cardSym('P','card.dh.P','МВт'),
  V:cardSym('V','card.dh.V','м³'),r0:cardSym(['ρ','0'],'card.dh.r0','кг/м³'),m:cardSym('m','pp.r.dhMwater','кг'),h0:cardSym(['h','0'],'card.dh.h0','кДж/кг'),hs:cardSym('h′','card.sg.hs','кДж/кг'),hv:cardSym('h″','card.n.hv','кДж/кг'),
  Qh:cardSym(['Q','@heat'],'card.dh.Qh','МДж'),Pm:cardSym(['P','@mean','1'],'card.dh.Pm','МВт'),tb:cardSym(['Δt','@boil'],'card.dh.tb','pp.u.sec'),
  A:cardSym('A','card.dh.A','м²'),H:cardSym('ΔH','card.dh.H','м'),rs:cardSym('ρ′','card.dh.rs','кг/м³'),mB:cardSym(['m','@ev'],'card.dh.mB','кг'),Qv:cardSym(['Q','@ev'],'card.dh.Qv','МДж'),
  Pn:cardSym(['P','@mean','2'],'card.dh.Pn','МВт'),tu:cardSym(['Δt','@ev'],'card.dh.tu','pp.u.sec'),tt:cardSym('Δt','pp.r.dhDtTotal','pp.u.sec'),Pb:cardSym(['P','@boil'],'pp.r.dhPboil','МВт'),G:cardSym('G','card.dh.G','кг/с')
 },
 values:v=>{
  const model=v.dhModel||'ans51',ans=model==='ans51',r=ppnDecayHeat({model,P0:v.dhP0,tOpDays:v.dhTop,tCoolHours:v.dhTcool,safetyFactor:v.dhSf,poolVolume:v.dhVol,poolT0:v.dhT0+CARD_K,poolP:v.dhP,poolArea:v.dhArea,boilDepth:v.dhDepth});
  const t=r.t0,T=r.T0,opts={safetyFactor:v.dhSf},d=ppnDecayFraction(model,t,T,opts),[a1,b1]=ans?ppnAns51Coef(t):[.0622,.2],[a2,b2]=ans?ppnAns51Coef(t+T):[.0622,.2];
  const w=calculate('pt',v.dhP,v.dhT0+CARD_K).state,l=cardSat(v.dhP,0),g=cardSat(v.dhP,1),mean=(a,dt)=>dt>0?ppnIntegrateEnergy(model,v.dhP0,T,opts,a,a+dt)/dt:undefined;
  const out={t,T,k:v.dhSf,a1,b1,a2,b2,fp:d.fp,U:d.u239,Np:d.np239,f:d.total,P0:v.dhP0,P:r.Pnow,V:v.dhVol,r0:w.rho,m:r.mWater,h0:w.h,hs:l.h,hv:g.h,Qh:r.QboilMJ,A:v.dhArea,H:v.dhDepth,rs:l.rho,mB:r.mBoil,Qv:r.QuncoverMJ};
  if(ans){const lU=PPN_LU,lN=PPN_LNP,eU=Math.exp(-lU*T),eN=Math.exp(-lN*T),sU=1-eU,sN=1-(lN*eU-lU*eN)/(lN-lU);Object.assign(out,{R:.7,lU,lN,sU,sN,y:d.np239/(.419/200*.7)});}
  if(r.dtBoil!=null)Object.assign(out,{tb:r.dtBoil,Pm:mean(t,r.dtBoil),Pb:r.Pboil,G:r.evapRateBoil});
  if(r.dtTotal!=null)Object.assign(out,{tu:r.dtUncover,Pn:mean(t+r.dtBoil,r.dtUncover),tt:r.dtTotal});
  return out;
 },
 steps:[
  {title:'card.dh.s.fp',sym:'fp',expr:'k*(a1*t^(-b1)-a2*(t+T)^(-b2))'},
  {title:'card.dh.s.sU',sym:'sU',expr:'1-exp(-(lU*T))',when:x=>x.R!=null},
  {title:'card.dh.s.U',sym:'U',expr:'0.474/200*R*sU*exp(-(lU*t))',when:x=>x.R!=null},
  {title:'card.dh.s.sN',sym:'sN',expr:'1-(lN*exp(-(lU*T))-lU*exp(-(lN*T)))/(lN-lU)',when:x=>x.R!=null},
  {title:'card.dh.s.y',sym:'y',expr:'sN*exp(-(lN*t))+sU*lN/(lU-lN)*(exp(-(lN*t))-exp(-(lU*t)))',when:x=>x.R!=null},
  {title:'card.dh.s.Np',sym:'Np',expr:'0.419/200*R*y',when:x=>x.R!=null},
  {title:'card.dh.s.f',sym:'f',expr:'fp+U+Np'},
  {title:'card.dh.s.P',sym:'P',expr:'P0*f'},
  {title:'card.dh.s.m',sym:'m',expr:'V*r0'},
  {title:'card.dh.s.Qh',sym:'Qh',expr:'m*(hs-h0)/1000'},
  {title:'card.dh.s.tb',sym:'tb',expr:'Qh/Pm',also:cardHour,when:x=>x.tb>0},
  {title:'card.dh.s.G',sym:'G',expr:'1000*Pb/(hv-hs)',when:x=>x.tb>0},
  {title:'card.dh.s.mB',sym:'mB',expr:'A*H*rs'},
  {title:'card.dh.s.Qv',sym:'Qv',expr:'mB*(hv-hs)/1000'},
  {title:'card.dh.s.tu',sym:'tu',expr:'Qv/Pn',also:cardHour,when:x=>x.tu>0},
  {title:'card.dh.s.tt',sym:'tt',expr:'tb+tu',also:cardHour,when:x=>x.tt>0}
 ],
 notes:['card.dh.n.coef','card.dh.n.mean'],
 compare:{title:'card.dh.compare',column:'card.dh.column',rows:CARD_ANS_CURVE.slice(2).map(cardAnsRow),notes:['card.dh.compareNote']},
 assumptions:['card.dh.a.pool','card.dh.a.core','card.dh.a.accuracy'],
 sources:['card.dh.src.ans','card.dh.src.table','card.dh.src.ww','card.src.if97']
};

const CARD_PRESSURIZER={
 symbols:{
  VL:cardSym(['V','@loop'],'card.pzr.VL','м³'),w1:cardSym(['v','1'],'card.pzr.w1','м³/кг'),w2:cardSym(['v','2'],'card.pzr.w2','м³/кг'),dV:cardSym('ΔV','card.pzr.dV','м³'),
  V:cardSym('V','card.pzr.V','м³'),Vw:cardSym(['V','@wat'],'card.pzr.Vw','м³'),Vg:cardSym(['V','@st'],'card.pzr.Vg','м³'),
  vl:cardSym('v′','card.pzr.vl','м³/кг'),vg:cardSym('v″','card.pzr.vg','м³/кг'),hl:cardSym('h′','card.sg.hs','кДж/кг'),hg:cardSym('h″','card.n.hv','кДж/кг'),ul:cardSym('u′','card.n.ul','кДж/кг'),ug:cardSym('u″','card.n.ug','кДж/кг'),sg:cardSym('s″','card.pzr.sg','кДж/(кг·K)'),
  mw:cardSym(['m','@wat'],'card.pzr.mw','кг'),mg:cardSym(['m','@st'],'card.pzr.mg','кг'),vq:cardSym(['v','@st'],'card.pzr.vq','м³/кг'),ps:cardSym(['p','s'],'card.pzr.ps','МПа'),
  M:cardSym('M','card.pzr.M','кг'),vm:cardSym('v','card.pzr.vm','м³/кг'),um:cardSym('u','card.pzr.um','кДж/кг'),pe:cardSym(['p','@eq'],'card.pzr.pe','МПа'),
  hq:cardSym(['h','@spr'],'card.pzr.hq','кДж/кг'),z:cardSym('z','card.pzr.z'),ms:cardSym(['m','@spr'],'card.pzr.ms','кг'),mc:cardSym(['m','@cond'],'card.pzr.mc','кг'),me:cardSym(['m','@ev'],'card.pzr.me','кг'),Q:cardSym('Q','card.pzr.Q','кДж')
 },
 functions:{pis:{m:['p'],run:(s,v)=>calculate('vs',v,s).state.p},puv:{m:['p'],run:(u,v)=>calculate('uv',u,v).state.p}},
 values:v=>{
  const mode=v.pzrMode||'volume',r=ppnPressurizer({p1:v.pzrP1,Vtot:v.pzrVtot,Vw1:v.pzrVw1,surgeMode:mode,dV:v.pzrDv,Vloop:v.pzrVloop,Tavg1:v.pzrT1+CARD_K,Tavg2:v.pzrT2+CARD_K,Tspray:v.pzrTspray+CARD_K,profile:false});
  const l=cardSat(v.pzrP1,0),g=cardSat(v.pzrP1,1),q=calculate('pt',v.pzrP1,v.pzrTspray+CARD_K).state,dV=r.surgeV,M=r.mw1+r.mg1+dV/l.v;
  const out={dV,V:r.Vtot,Vw:r.Vw1,Vg:r.Vg1,p1:r.p1,tsat:r.Tsat1-CARD_K,vl:l.v,vg:g.v,hl:l.h,hg:g.h,ul:l.u,ug:g.u,sg:g.s,mw:r.mw1,mg:r.mg1,vq:(r.Vg1-dV)/r.mg1,ps:r.pIsen,M,vm:r.Vtot/M,um:(r.mw1*l.u+r.mg1*g.u+dV/l.v*l.h)/M,pe:r.pEq};
  if(mode==='temp')Object.assign(out,{VL:v.pzrVloop,w1:calculate('pt',v.pzrP1,v.pzrT1+CARD_K).state.v,w2:calculate('pt',v.pzrP1,v.pzrT2+CARD_K).state.v});
  if(dV>0&&r.mSpray!=null)Object.assign(out,{hq:q.h,z:(l.h-q.h)/(g.h-l.h),ms:r.mSpray,mc:r.mCondSpray});
  if(dV<0)Object.assign(out,{me:r.mEvapHeater,Q:r.Qheater});
  return out;
 },
 steps:[
  {title:'card.pzr.s.dV',sym:'dV',expr:'VL*(w2/w1-1)',when:x=>x.VL!=null},
  {title:'card.pzr.s.Vg',sym:'Vg',expr:'V-Vw'},
  {title:'card.pzr.s.mg',sym:'mg',expr:'Vg/vg'},
  {title:'card.pzr.s.mw',sym:'mw',expr:'Vw/vl'},
  {title:'card.pzr.s.vq',sym:'vq',expr:'(Vg-dV)/mg'},
  {title:'card.pzr.s.ps',sym:'ps',expr:'pis(sg,vq)'},
  {title:'card.pzr.s.M',sym:'M',expr:'mw+mg+dV/vl'},
  {title:'card.pzr.s.vm',sym:'vm',expr:'V/M'},
  {title:'card.pzr.s.um',sym:'um',expr:'(mw*ul+mg*ug+dV/vl*hl)/M'},
  {title:'card.pzr.s.pe',sym:'pe',expr:'puv(um,vm)'},
  {title:'card.pzr.s.z',sym:'z',expr:'(hl-hq)/(hg-hl)',when:x=>x.ms!=null},
  {title:'card.pzr.s.ms',sym:'ms',expr:'dV/(z*(vg-vl)-vl)',when:x=>x.ms!=null},
  {title:'card.pzr.s.mc',sym:'mc',expr:'z*ms',when:x=>x.ms!=null},
  {title:'card.pzr.s.me',sym:'me',expr:'-dV/(vg-vl)',when:x=>x.Q!=null},
  {title:'card.pzr.s.Q',sym:'Q',expr:'me*(hg-hl)',also:['МДж',1e-3],when:x=>x.Q!=null}
 ],
 notes:['card.pzr.n.two','card.pzr.n.surge'],
 compare:{title:'card.pzr.compare',column:'card.n.vver1000',rows:[{sym:'V',now:x=>x.V,ref:79,unit:'м³'},{sym:'Vw',now:x=>x.Vw,ref:55,unit:'м³'},{sym:'Vg',now:x=>x.Vg,ref:24,unit:'м³'},{label:'card.pzr.p1',now:x=>x.p1,ref:15.7,unit:'МПа'},{label:'pp.r.pzrTsat1',now:x=>x.tsat,ref:346,unit:'°C'}],notes:['card.pzr.compareNote']},
 assumptions:['card.pzr.a.wall','card.pzr.a.valve','card.pzr.a.mix'],
 sources:['card.pzr.src.model','card.n.src.vver','card.pzr.src.wiki','card.src.if97']
};

const CARD_CHEMISTRY={
 symbols:{
  g:cardSym(['C','@acid'],'pp.f.chH3bo3','г/кг'),K:cardSym(['C','K'],'pp.f.chK','мг/кг'),B:cardSym(['C','B'],'pp.f.chB','ppm'),L:cardSym(['C','Li'],'pp.f.chLi','ppm'),
  cB:cardSym(['c','B'],'card.chem.cB','моль/кг'),cA:cardSym(['c','@alk'],'card.chem.cA','моль/кг'),t:cardSym('t','card.chem.t','°C'),T:cardSym('T','card.chem.T','K'),
  rho:cardSym('ρ','card.chem.rho','кг/м³'),eps:cardSym('ε','card.chem.eps'),pw:cardSym(['pK','w'],'card.chem.pw'),AD:cardSym('A','card.chem.AD'),I:cardSym('I','card.chem.I','моль/кг'),g1:cardSym('γ','card.chem.g1'),
  lQ:cardSym(['lg Q','11'],'card.chem.lQ'),mH:cardSym(['m','H'],'card.chem.mH','моль/кг'),mO:cardSym(['m','OH'],'card.chem.mO','моль/кг'),mB:cardSym(['m','@borate'],'card.chem.mB','моль/кг'),
  pH:cardSym(['pH','T'],'card.chem.pH'),pn:cardSym(['pH','n'],'card.chem.pn'),dp:cardSym('ΔpH','card.chem.dp')
 },
 values:v=>{
  const mode=v.chMode||'vver',r=ppnWaterChemistry({mode,p:v.chP,T:v.chT+CARD_K,h3bo3Gkg:v.chH3bo3,kMgkg:v.chK,bPpm:v.chB,liPpm:v.chLi}),o=r.op;
  return {...(mode==='vver'?{g:v.chH3bo3,K:v.chK}:{B:v.chB,L:v.chLi}),cB:r.cB,cA:r.cAlk,t:v.chT,T:o.T,rho:o.rho,eps:o.eps,pw:o.pKw,AD:o.adh,I:o.I,g1:o.gamma1,lQ:o.logQ11,mH:o.mH,mO:o.mOH,mB:o.mBorate,pH:o.pH,pn:o.pHn,dp:o.dpH};
 },
 steps:[
  {title:'card.chem.s.cBv',sym:'cB',expr:'g/61.833',when:x=>x.g!=null},
  {title:'card.chem.s.cAv',sym:'cA',expr:'K/(1000*39.0983)',when:x=>x.K!=null},
  {title:'card.chem.s.cBp',sym:'cB',expr:'B/(1000*10.811)',when:x=>x.B!=null},
  {title:'card.chem.s.cAp',sym:'cA',expr:'L/(1000*6.941)',when:x=>x.L!=null},
  {title:'card.chem.s.T',sym:'T',expr:'t+273.15'},
  {title:'card.chem.s.AD',sym:'AD',expr:'1824829.238*(rho/1000)^0.5/(eps*T)^1.5'},
  {title:'card.chem.s.I',sym:'I',expr:'0.5*(mH+cA+mO+mB)'},
  {title:'card.chem.s.g1',sym:'g1',expr:'10^(-(AD*I^0.5/(1+1.5*I^0.5)))'},
  {title:'card.chem.s.lQ',sym:'lQ',expr:'1573.21/T+28.6059+0.012078*T-13.2258*lg(T)+(0.325-0.00033*T)*I-0.0912*I^1.5'},
  {title:'card.chem.s.mB',sym:'mB',expr:'cB*10^lQ*mO/(1+10^lQ*mO)'},
  {title:'card.chem.s.mO',sym:'mO',expr:'mH+cA-mB'},
  {title:'card.chem.s.mH',sym:'mH',expr:'10^(-pw)/(g1^2*mO)'},
  {title:'card.chem.s.pH',sym:'pH',expr:'-lg(g1*mH)'},
  {title:'card.chem.s.pn',sym:'pn',expr:'pw/2'},
  {title:'card.chem.s.dp',sym:'dp',expr:'pH-pn'}
 ],
 notes:['card.chem.n.iterate','card.chem.n.props'],
 compare:{title:'card.chem.compare',column:'card.chem.column',rows:[{label:'card.chem.c.wwer',now:x=>x.pH,ref:[7.15,7.35],unit:''},{label:'card.chem.c.pwr',now:x=>x.pH,ref:[6.9,7.4],unit:''}],notes:['card.chem.compareNote']},
 limits:[{title:'card.chem.l.Q',rows:[{sym:'t',min:50,max:290},{sym:'cB',min:null,max:.05}],note:'card.chem.l.note'}],
 assumptions:['card.chem.a.ammonia','card.chem.a.poly','card.chem.a.pure'],
 sources:['card.chem.src.mesmer','card.chem.src.formula','card.chem.src.iaea','card.chem.src.iapws']
};

const cardXeDrop=x=>x.tm!=null&&!(x.n>0),cardXePart=x=>x.tm!=null&&x.n>0;
const CARD_XENON={
 symbols:{
  f0:cardSym(['φ','0'],'card.n.phi0','pp.u.flux'),n:cardSym('n','card.n.n','%'),f1:cardSym(['φ','1'],'card.n.phi1','pp.u.flux'),sM:cardSym('σ','card.xe.sM','pp.u.mbarn'),s:cardSym(['σ','X'],'card.xe.s','см²'),r:cardSym('r','card.n.r'),
  lI:cardSym(['λ','I'],'card.xe.lI','1/с'),lX:cardSym(['λ','X'],'card.xe.lX','1/с'),I0:cardSym(['I','0'],'card.xe.I0','1/см²'),X0:cardSym(['X','0'],'card.xe.X0','1/см²'),r0:cardSym(['ρ','0'],'card.xe.r0','%'),
  m:cardSym(['μ','1'],'card.xe.m','1/с'),I1:cardSym(['I','1'],'card.xe.I1','1/см²'),X1:cardSym(['X','1'],'card.xe.X1','1/см²'),ri:cardSym(['ρ','1'],'card.xe.ri','%'),
  tm:cardSym(['t','max'],'card.xe.tm','pp.u.sec'),Xm:cardSym(['X','max'],'card.xe.Xm','1/см²'),rm:cardSym(['ρ','max'],'card.xe.rm','%')
 },
 values:v=>{
  const x=ppnXenon({phi0:v.xePhi0,powerFinalPct:v.xePfinal,sigmaXMb:v.xeSigma,sfSa:v.xeSfSa,rhoMarginPct:v.xeMargin,hours:v.xeHours}),s=v.xeSigma*1e-18,lI=Math.LN2/(6.57*3600),lX=Math.LN2/(9.14*3600),yI=.0639,y=.0639+.00237,n=v.xePfinal;
  const out={f0:x.phi0,n,sM:v.xeSigma,s,r:v.xeSfSa,lI,lX,I0:yI*x.phi0/lI,X0:y*x.phi0/(lX+s*x.phi0),r0:x.rhoEq0};
  if(n>0)Object.assign(out,{f1:x.phi1,m:lX+s*x.phi1,I1:yI*x.phi1/lI,X1:y*x.phi1/(lX+s*x.phi1),ri:x.rhoEq1});
  // A maximum exists only after a power decrease and inside the calculated period.
  if(n<100&&x.tPeakH>.01&&x.tPeakH<.999*v.xeHours)Object.assign(out,{tm:x.tPeakH*3600,Xm:x.rhoPeakPct/(100*v.xeSfSa*s),rm:x.rhoPeakPct});
  return out;
 },
 steps:[
  {title:'card.xe.s.lI',sym:'lI',expr:'ln(2)/(3600*6.57)'},
  {title:'card.xe.s.lX',sym:'lX',expr:'ln(2)/(3600*9.14)'},
  {title:'card.xe.s.s',sym:'s',expr:'sM*10^(-18)'},
  {title:'card.xe.s.I0',sym:'I0',expr:'0.0639*f0/lI'},
  {title:'card.xe.s.X0',sym:'X0',expr:'(0.0639+0.00237)*f0/(lX+s*f0)'},
  {title:'card.xe.s.r0',sym:'r0',expr:'100*r*s*X0'},
  {title:'card.xe.s.tm0',sym:'tm',expr:'ln(lI/(lX*(1+X0*(lI-lX)/(lI*I0))))/(lI-lX)',also:cardHour,when:cardXeDrop},
  {title:'card.xe.s.Xm0',sym:'Xm',expr:'X0*exp(-(lX*tm))+lI*I0/(lI-lX)*(exp(-(lX*tm))-exp(-(lI*tm)))',when:cardXeDrop},
  {title:'card.n.s.phi1',sym:'f1',expr:'f0*n/100',when:x=>x.n>0},
  {title:'card.xe.s.m',sym:'m',expr:'lX+s*f1',when:x=>x.n>0},
  {title:'card.xe.s.I1',sym:'I1',expr:'0.0639*f1/lI',when:x=>x.n>0},
  {title:'card.xe.s.X1',sym:'X1',expr:'(0.0639+0.00237)*f1/m',when:x=>x.n>0},
  {title:'card.xe.s.ri',sym:'ri',expr:'100*r*s*X1',when:x=>x.n>0},
  {title:'card.xe.s.tm1',sym:'tm',expr:'ln(m/lI*(1-(X0-X1)*(m-lI)/(lI*(I0-I1))))/(m-lI)',also:cardHour,when:cardXePart},
  {title:'card.xe.s.Xm1',sym:'Xm',expr:'X1+(X0-X1)*exp(-(m*tm))+lI*(I0-I1)/(m-lI)*(exp(-(lI*tm))-exp(-(m*tm)))',when:cardXePart},
  {title:'card.xe.s.rm',sym:'rm',expr:'100*r*s*Xm',when:x=>x.tm!=null}
 ],
 notes:['card.n.n.perSf','card.xe.n.pit'],
 compare:{title:'card.xe.compare',column:'card.n.typical',rows:[{sym:'r0',now:x=>x.r0,ref:[null,2.5],unit:'%'},{label:'card.xe.c.peak',now:x=>x.tm/3600,ref:[null,11.3],unit:'год'},{sym:'sM',now:x=>x.sM,ref:2.6,unit:'pp.u.mbarn'}],notes:['card.xe.compareNote']},
 assumptions:['card.n.a.point','card.n.a.fuel','card.xe.a.long'],
 sources:['card.xe.src.model','card.xe.src.data']
};

const cardCirc=x=>x.G!=null;
const CARD_NATURAL_CIRC={
 symbols:{
  p:cardSym('p','card.nc.p','МПа'),G0:cardSym(['G','@nom'],'card.nc.G0','кг/с'),dp0:cardSym(['Δp','@nom'],'card.nc.dp0','МПа'),rc:cardSym(['ρ','@cold'],'card.nc.rc','кг/м³'),K:cardSym('K','card.nc.K','1/м⁴'),H:cardSym('ΔH','card.nc.H','м'),
  hc:cardSym(['h','@cold'],'card.nc.hc','кДж/кг'),Q:cardSym('Q','card.nc.Q','МВт'),hh:cardSym(['h','@hot'],'card.nc.hh','кДж/кг'),rh:cardSym(['ρ','@hot'],'card.nc.rh','кг/м³'),pd:cardSym(['Δp','@drive'],'card.nc.pd','Па'),G:cardSym('G','card.nc.G','кг/с'),n:cardSym('n','pp.r.ncFlowPct','%'),
  hs:cardSym('h′','card.sg.hs','кДж/кг'),rs:cardSym('ρ′','card.nc.rs','кг/м³'),pm:cardSym(['Δp','max'],'card.nc.pm','Па'),Gm:cardSym(['G','max'],'card.nc.Gm','кг/с'),Qm:cardSym(['Q','max'],'card.nc.Qm','МВт')
 },
 functions:{ro:{m:['ρ'],run:(p,h)=>calculate('ph',p,h).state.rho}},
 values:v=>{
  const r=ppnNaturalCirc({p:v.ncP,Tcold:v.ncTcold+CARD_K,dH:v.ncDh,Gnom:v.ncGnom,dpNom:v.ncDpNom,Qcore:v.ncQ,profile:false}),c=calculate('pt',v.ncP,v.ncTcold+CARD_K).state,l=cardSat(v.ncP,0),o=r.op;
  return {p:v.ncP,G0:v.ncGnom,dp0:v.ncDpNom,rc:c.rho,K:r.Kloop,H:v.ncDh,hc:c.h,Q:v.ncQ,hs:l.h,rs:l.rho,pm:(c.rho-l.rho)*9.80665*v.ncDh,Gm:r.Gmax,Qm:r.Qmax,...(o?{hh:c.h+1e3*v.ncQ/o.G,rh:o.rhoHot,pd:o.dpDrive,G:o.G,n:o.flowPct}:{})};
 },
 steps:[
  {title:'card.nc.s.K',sym:'K',expr:'2*rc*dp0*10^6/G0^2'},
  {title:'card.nc.s.hh',sym:'hh',expr:'hc+1000*Q/G',when:cardCirc},
  {title:'card.nc.s.rh',sym:'rh',expr:'ro(p,hh)',when:cardCirc},
  {title:'card.nc.s.pd',sym:'pd',expr:'(rc-rh)*9.80665*H',when:cardCirc},
  {title:'card.nc.s.G',sym:'G',expr:'((rc+rh)*pd/K)^0.5',when:cardCirc},
  {title:'card.nc.s.n',sym:'n',expr:'100*G/G0',when:cardCirc},
  {title:'card.nc.s.pm',sym:'pm',expr:'(rc-rs)*9.80665*H'},
  {title:'card.nc.s.Gm',sym:'Gm',expr:'((rc+rs)*pm/K)^0.5'},
  {title:'card.nc.s.Qm',sym:'Qm',expr:'Gm*(hs-hc)/1000'}
 ],
 notes:['card.nc.n.iterate'],
 compare:{title:'card.nc.compare',column:'card.n.vver1000',rows:[{sym:'G0',now:x=>x.G0,ref:17696,unit:'кг/с'},{label:'pp.f.ncTcold',now:x=>x.inputs.ncTcold,ref:284.4,unit:'°C'},{label:'card.nc.c.Q',now:x=>x.Qm,ref:300,unit:'МВт'}],notes:['card.nc.compareNote']},
 assumptions:['card.nc.a.K','card.nc.a.phase','card.nc.a.sink'],
 sources:['card.nc.src.model','card.nc.src.gidropress','card.nc.src.bnl','card.src.if97']
};

const cardWet=x=>x.vl!=null,cardDry=x=>x.ux!=null;
const CARD_CONTAINMENT={
 symbols:{
  fi:cardSym(['φ','0'],'card.cnt.fi'),ps0:cardSym(['p','s0'],'card.cnt.ps0','МПа'),pv0:cardSym(['p','@st','0'],'card.cnt.pv0','МПа'),p0:cardSym(['p','0'],'card.cnt.p0','МПа'),V:cardSym('V','card.cnt.V','м³'),t0:cardSym(['t','0'],'card.cnt.t0','°C'),
  ma:cardSym(['m','@air'],'card.cnt.ma','кг'),vv:cardSym(['v','@st','0'],'card.cnt.vv','м³/кг'),mv:cardSym(['m','@st','0'],'card.cnt.mv','кг'),m1:cardSym(['m','1'],'card.cnt.m1','кг'),mq:cardSym(['m','@spr'],'card.cnt.mq','кг'),M:cardSym('M','card.cnt.M','кг'),
  uv:cardSym(['u','@st','0'],'card.cnt.uv','кДж/кг'),u1:cardSym(['u','1'],'card.cnt.u1','кДж/кг'),uq:cardSym(['u','@spr'],'card.cnt.uq','кДж/кг'),Qd:cardSym(['Q','@add'],'card.cnt.Qd','pp.u.gj'),U:cardSym('U','card.cnt.U','кДж'),
  t:cardSym('t','card.cnt.t','°C'),vl:cardSym('v′','card.cnt.vl','м³/кг'),vg:cardSym('v″','card.cnt.vg','м³/кг'),ul:cardSym('u′','card.n.ul','кДж/кг'),ug:cardSym('u″','card.n.ug','кДж/кг'),mg:cardSym(['m','@st'],'card.cnt.mg','кг'),
  ux:cardSym(['u','@st'],'card.cnt.ux','кДж/кг'),Vg:cardSym(['V','@gas'],'card.cnt.Vg','м³'),pa:cardSym(['p','@air'],'card.cnt.pa','МПа'),pp:cardSym(['p','@st'],'card.cnt.pp','МПа'),p:cardSym('p','card.cnt.p','МПа'),pd:cardSym(['p','@des'],'card.cnt.pd','МПа'),dp:cardSym('Δp','card.cnt.dp','МПа')
 },
 values:v=>{
  const K=CARD_K,r=ppnContainment({Vc:v.cntVc,m1:v.cntM1*1e3,p1:v.cntP1,T1:v.cntT1+K,p0:v.cntP0,T0:v.cntT0+K,rh0:v.cntRh0/100,QaddGJ:v.cntQadd,mSpray:v.cntMspray*1e3,Tspray:v.cntTspray+K,pDesign:v.cntPdes,profile:false}),c=r.cur;
  const ps0=calculate('satt',v.cntT0+K).saturation.p,pv0=v.cntRh0/100*ps0,w=pv0>0?calculate('pt',pv0,v.cntT0+K).state:null;
  const out={fi:v.cntRh0/100,ps0,pv0,p0:v.cntP0,V:v.cntVc,t0:v.cntT0,ma:r.ma,mv:r.mv0,m1:v.cntM1*1e3,mq:v.cntMspray*1e3,M:r.mw,uv:w?w.u:0,u1:calculate('pt',v.cntP1,v.cntT1+K).state.u,uq:calculate('pt',Math.max(v.cntP0,.101325),v.cntTspray+K).state.u,Qd:v.cntQadd,U:c.Utot,t:c.T-K,mg:c.mg,pa:c.pAir,pp:c.pSteam,p:c.pTot,pd:r.pDesign,dp:r.margin};
  if(w)out.vv=w.v;
  if(c.superheated)out.ux=calculate('tv',c.T,v.cntVc/r.mw).state.u;
  else{const l=calculate('tx',c.T,0).state,g=calculate('tx',c.T,1).state;Object.assign(out,{vl:l.v,vg:g.v,ul:l.u,ug:g.u,Vg:v.cntVc-c.ml*l.v});}
  return out;
 },
 steps:[
  {title:'card.cnt.s.pv0',sym:'pv0',expr:'fi*ps0'},
  {title:'card.cnt.s.ma',sym:'ma',expr:'10^6*(p0-pv0)*V/(287.058*(t0+273.15))'},
  {title:'card.cnt.s.mv',sym:'mv',expr:'V/vv',when:x=>x.vv!=null},
  {title:'card.cnt.s.M',sym:'M',expr:'mv+m1+mq'},
  {title:'card.cnt.s.U',sym:'U',expr:'0.718*ma*t0+mv*uv+m1*u1+mq*uq+10^6*Qd',also:['pp.u.gj',1e-6]},
  {title:'card.cnt.s.mg',sym:'mg',expr:'(V-M*vl)/(vg-vl)',when:cardWet},
  {title:'card.cnt.s.U2',sym:'U',expr:'0.718*ma*t+(M-mg)*ul+mg*ug',when:cardWet},
  {title:'card.cnt.s.Vg',sym:'Vg',expr:'V-(M-mg)*vl',when:cardWet},
  {title:'card.cnt.s.pa',sym:'pa',expr:'287.058*ma*(t+273.15)/(10^6*Vg)',when:cardWet},
  {title:'card.cnt.s.U3',sym:'U',expr:'0.718*ma*t+M*ux',when:cardDry},
  {title:'card.cnt.s.pa2',sym:'pa',expr:'287.058*ma*(t+273.15)/(10^6*V)',when:cardDry},
  {title:'card.cnt.s.p',sym:'p',expr:'pa+pp'},
  {title:'card.cnt.s.dp',sym:'dp',expr:'pd-p'}
 ],
 notes:['card.cnt.n.search'],
 compare:{title:'card.cnt.compare',column:'card.n.vver1000',rows:[{sym:'V',now:x=>x.V,ref:60000,unit:'м³'},{sym:'pd',now:x=>x.pd,ref:.49,unit:'МПа'}],notes:['card.cnt.compareNote']},
 assumptions:['card.cnt.a.adiabatic','card.cnt.a.node','card.cnt.a.mass'],
 sources:['card.cnt.src.model','card.cnt.src.volume','card.pzr.src.wiki','card.src.if97']
};

const CARD_ACCUMULATOR={
 symbols:{
  N:cardSym('N','card.ha.N'),V:cardSym('V','card.ha.V','м³'),Vw:cardSym(['V','@wat'],'card.ha.Vw','м³'),Vg:cardSym(['V','@gas'],'card.ha.Vg','м³'),p0:cardSym(['p','0'],'card.ha.p0','МПа'),pI:cardSym(['p','@rcs'],'card.ha.pI','МПа'),n:cardSym('n','card.ha.n'),t0:cardSym(['t','0'],'card.ha.t0','°C'),
  pe:cardSym(['p','@empty'],'card.ha.pe','МПа'),Ve:cardSym(['V','@eq'],'card.ha.Ve','м³'),dV:cardSym('ΔV','card.ha.dV','м³'),pf:cardSym(['p','@fin'],'card.ha.pf','МПа'),tf:cardSym(['t','@fin'],'card.ha.tf','°C'),rho:cardSym('ρ','card.ha.rho','кг/м³'),m:cardSym('m','card.ha.m','кг'),
  d:cardSym('d','card.ha.d','м'),A:cardSym('A','card.ha.A','м²'),z:cardSym('ζ','card.ha.z'),G0:cardSym(['G','0'],'card.ha.G0','кг/с'),tau:cardSym('τ','card.ha.tau','pp.u.sec'),G:cardSym(['G','@mean'],'card.ha.G','кг/с')
 },
 values:v=>{
  const N=Math.round(v.haTanks),d=v.haDline/1e3,r=ppnHydroAccum({tanks:N,Vtot:v.haVtot,Vw0:v.haVw0,p0:v.haP0,T0:v.haT0+CARD_K,pRcs:v.haPrcs,n:v.haN,dLine:d,Kline:v.haK}),a=r.main;
  return {N,V:v.haVtot,Vw:v.haVw0,Vg:r.Vg0,p0:v.haP0,pI:v.haPrcs,n:v.haN,t0:v.haT0,pe:a.pEmpty,...(a.empty?{}:{Ve:a.VgEnd}),dV:a.Vinj,pf:a.pFinal,tf:a.TgasFinal-CARD_K,rho:r.rho,m:1e3*r.mInjTotalT,d,A:Math.PI*d*d/4,z:v.haK,G0:r.mDotInitTot,tau:a.tBlowdown,G:r.mDotAvgTot};
 },
 steps:[
  {title:'card.ha.s.Vg',sym:'Vg',expr:'V-Vw'},
  {title:'card.ha.s.pe',sym:'pe',expr:'p0*(Vg/V)^n'},
  {title:'card.ha.s.dV0',sym:'dV',expr:'V-Vg',when:x=>x.pI<=x.pe},
  {title:'card.ha.s.Ve',sym:'Ve',expr:'Vg*(p0/pI)^(1/n)',when:x=>x.Ve!=null},
  {title:'card.ha.s.dV1',sym:'dV',expr:'Ve-Vg',when:x=>x.Ve!=null},
  {title:'card.ha.s.pf',sym:'pf',expr:'p0*(Vg/(Vg+dV))^n'},
  {title:'card.ha.s.tf',sym:'tf',expr:'(t0+273.15)*(Vg/(Vg+dV))^(n-1)-273.15'},
  {title:'card.ha.s.m',sym:'m',expr:'N*rho*dV',also:['т',1e-3]},
  {title:'card.ha.s.A',sym:'A',expr:'pi*d^2/4'},
  {title:'card.ha.s.G0',sym:'G0',expr:'N*rho*A*(2*10^6*(p0-pI)/(rho*z))^0.5'},
  {title:'card.ha.s.G',sym:'G',expr:'m/tau'}
 ],
 notes:['card.ha.n.time'],
 compare:{title:'card.ha.compare',column:'card.n.vver1000',rows:[{sym:'N',now:x=>x.N,ref:4,unit:''},{sym:'V',now:x=>x.V,ref:60,unit:'м³'},{sym:'Vw',now:x=>x.Vw,ref:50,unit:'м³'},{sym:'p0',now:x=>x.p0,ref:5.88,unit:'МПа'},{sym:'t0',now:x=>x.t0,ref:[40,60],unit:'°C'}],notes:['card.ha.compareNote']},
 assumptions:['card.ha.a.n','card.ha.a.back','card.ha.a.line'],
 sources:['card.ha.src.model','card.n.src.vver','card.ha.src.iop','card.src.if97']
};

const cardSmDrop=x=>x.t9!=null,cardSmPart=x=>x.tm!=null;
const CARD_SAMARIUM={
 symbols:{
  f0:cardSym(['φ','0'],'card.n.phi0','pp.u.flux'),sM:cardSym('σ','card.sm.sM','pp.u.kbarn'),s:cardSym(['σ','Sm'],'card.sm.s','см²'),r:cardSym('r','card.n.r'),l:cardSym(['λ','Pm'],'card.sm.l','1/с'),
  P0:cardSym(['P','0'],'card.sm.P0','1/см²'),S0:cardSym(['S','0'],'card.sm.S0','1/см²'),r0:cardSym(['ρ','0'],'card.xe.r0','%'),ri:cardSym(['ρ','∞'],'card.sm.ri','%'),t9:cardSym(['t','90'],'card.sm.t9','pp.u.sec'),
  n:cardSym('n','card.n.n','%'),f1:cardSym(['φ','1'],'card.n.phi1','pp.u.flux'),m:cardSym(['μ','1'],'card.sm.m','1/с'),P1:cardSym(['P','1'],'card.sm.P1','1/см²'),tm:cardSym(['t','max'],'card.xe.tm','pp.u.sec'),Sm:cardSym(['S','max'],'card.sm.Sm','1/см²'),
  rm:cardSym(['ρ','max'],'card.xe.rm','%'),dr:cardSym('Δρ','card.sm.dr','%')
 },
 values:v=>{
  const x=ppnSamarium({phi0:v.smPhi0,powerFinalPct:v.smPfinal,sigmaSm4:v.smSigma,sfSa:v.smSfSa,hours:v.smHours}),s=v.smSigma*1e-20,l=Math.LN2/(53.08*3600),y=.01071,n=v.smPfinal;
  const out={f0:x.phi0,sM:v.smSigma,s,r:v.smSfSa,l,P0:y*x.phi0/l,S0:y/s,r0:x.rhoEq0,n,rm:x.rhoMaxPct,dr:x.deltaRhoMax};
  if(!(n>0))Object.assign(out,{ri:x.rhoInf,t9:x.t90H*3600});else Object.assign(out,{f1:x.phi1,m:s*x.phi1,P1:y*x.phi1/l});
  if(x.tPeakH!=null)Object.assign(out,{tm:x.tPeakH*3600,Sm:x.rhoMaxPct/(100*v.smSfSa*s)});
  return out;
 },
 steps:[
  {title:'card.sm.s.l',sym:'l',expr:'ln(2)/(3600*53.08)'},
  {title:'card.sm.s.s',sym:'s',expr:'sM*10^(-20)'},
  {title:'card.sm.s.P0',sym:'P0',expr:'0.01071*f0/l'},
  {title:'card.sm.s.S0',sym:'S0',expr:'0.01071/s'},
  {title:'card.sm.s.r0',sym:'r0',expr:'100*r*s*S0'},
  {title:'card.sm.s.ri',sym:'ri',expr:'100*r*s*(S0+P0)',when:cardSmDrop},
  {title:'card.sm.s.t9',sym:'t9',expr:'ln(10)/l',also:cardHour,when:cardSmDrop},
  {title:'card.n.s.phi1',sym:'f1',expr:'f0*n/100',when:x=>x.n>0},
  {title:'card.sm.s.m',sym:'m',expr:'s*f1',when:x=>x.n>0},
  {title:'card.sm.s.P1',sym:'P1',expr:'0.01071*f1/l',when:x=>x.n>0},
  {title:'card.sm.s.tm',sym:'tm',expr:'ln(m/l)/(m-l)',also:cardHour,when:cardSmPart},
  {title:'card.sm.s.Sm',sym:'Sm',expr:'S0+l*(P0-P1)/(m-l)*(exp(-(l*tm))-exp(-(m*tm)))',when:cardSmPart},
  {title:'card.sm.s.rm',sym:'rm',expr:'100*r*s*Sm',when:cardSmPart},
  {title:'card.sm.s.dr',sym:'dr',expr:'rm-r0'}
 ],
 notes:['card.n.n.perSf','card.sm.n.flux'],
 compare:{title:'card.sm.compare',column:'card.n.typical',rows:[{sym:'r0',now:x=>x.r0,ref:.6,unit:'%'},{sym:'sM',now:x=>x.sM,ref:4.2,unit:'pp.u.kbarn'}],notes:['card.sm.compareNote']},
 assumptions:['card.n.a.point','card.n.a.fuel','card.sm.a.long'],
 sources:['card.xe.src.model','card.sm.src.data']
};
export const CARDS_NUCLEAR={'decay-heat':CARD_DECAY_HEAT,pressurizer:CARD_PRESSURIZER,'water-chemistry':CARD_CHEMISTRY,xenon:CARD_XENON,'natural-circ':CARD_NATURAL_CIRC,containment:CARD_CONTAINMENT,hydroaccum:CARD_ACCUMULATOR,samarium:CARD_SAMARIUM};
