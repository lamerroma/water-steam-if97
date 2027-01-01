import {calculate} from './engine.js';
import {CARD_K,cardSym} from './calc-card.js';
import {pptNozzle,pptStage,pptBaumann} from './pp-turbine.js';
import {ppcHrsg,ppcCombined,ppcHphDesign} from './pp-ccgt.js';
import {ppdHeatingGraph,ppdChpTurbine} from './pp-chp.js';
import {ppkCoolingTower,ppkPsat,ppkSatEnthalpy} from './pp-condenser.js';
// Reference cards: steam turbine elements, combined cycle, combined heat and power,
// wet cooling tower and the high-pressure heater.
const cardState=(mode,a,b)=>calculate(mode,a,b).state,cardKJ='кДж/кг',cardMW=['МВт',1e-3];

const CARD_NOZZLE={
 symbols:{
  h0:cardSym(['h','0'],'card.tb.h0',cardKJ),c0:cardSym(['c','0'],'pp.f.c0','м/с'),hs:cardSym(['h','0*'],'pp.r.h0star',cardKJ),
  pc:cardSym(['p','*'],'pp.r.pCrit','МПа'),ps:cardSym(['p','0*'],'pp.r.p0star','МПа'),e:cardSym(['ε','*'],'pp.r.ratio'),
  hc:cardSym(['h','*'],'card.noz.hc',cardKJ),cc:cardSym(['c','*'],'pp.r.cCrit','м/с'),rc:cardSym(['ρ','*'],'card.noz.rc','кг/м³'),gc:cardSym(['g','*'],'pp.r.gCrit','кг/(м²·с)'),
  ht:cardSym(['h','1t'],'card.noz.ht',cardKJ),ct:cardSym(['c','1t'],'pp.r.c1t','м/с'),f:cardSym('φ','pp.f.phi'),c1:cardSym(['c','1'],'pp.r.c1','м/с'),h1:cardSym(['h','1'],'card.noz.h1',cardKJ),dh:cardSym(['Δh','@nz'],'pp.r.lossNozzle',cardKJ),
  m:cardSym('G','pp.f.m','кг/с'),mu:cardSym('μ','pp.f.mu'),r1:cardSym(['ρ','1'],'card.noz.r1','кг/м³'),F1:cardSym(['F','1'],'pp.r.exitArea','м²'),Fm:cardSym(['F','min'],'pp.r.throatArea','м²'),d:cardSym(['d','min'],'pp.r.throatD','м'),
  a:cardSym(['a','1'],'card.noz.a','м/с'),M:cardSym(['M','1'],'pp.r.mach')
 },
 values:v=>{
  const r=pptNozzle({p0:v.p0,T0:v.t0+CARD_K,c0:v.c0,p1:v.p1,m:v.m,phi:v.phi,mu:v.mu}),s=r.stagnation,c=cardState('ps',r.critical.p,s.s);
  const out={h0:s.static.h,c0:v.c0,hs:s.h,pc:r.critical.p,ps:s.p,e:r.critical.ratio,hc:c.h,cc:r.critical.c,rc:c.rho,gc:r.critical.G,ht:cardState('ps',v.p1,s.s).h,ct:r.exit.cIdeal,f:v.phi,c1:r.exit.c,h1:r.exit.h,dh:r.loss,m:v.m,mu:v.mu,r1:r.exit.rho,F1:r.exitArea,Fm:r.throatArea,d:r.throatDiameter,converging:r.converging};
  // The whole expansion to the critical section lies in one phase region.
  const x=c.x!=null&&c.x<1,x0=s.static.x!=null&&s.static.x<1;out.eSuper=!x?r.critical.ratio:NaN;out.eWet=x&&x0?r.critical.ratio:NaN;
  if(r.mach)Object.assign(out,{a:r.exit.w,M:r.mach});return out;
 },
 steps:[
  {title:'card.tb.s.hs',sym:'hs',expr:'h0+c0^2/2000'},
  {title:'card.noz.s.e',sym:'e',expr:'pc/ps'},
  {title:'card.noz.s.cc',sym:'cc',expr:'(2000*(hs-hc))^0.5'},
  {title:'card.noz.s.gc',sym:'gc',expr:'rc*cc'},
  {title:'card.noz.s.ct',sym:'ct',expr:'(2000*(hs-ht))^0.5'},
  {title:'card.noz.s.c1',sym:'c1',expr:'f*ct'},
  {title:'card.noz.s.h1',sym:'h1',expr:'hs-c1^2/2000'},
  {title:'card.noz.s.dh',sym:'dh',expr:'(1-f^2)*ct^2/2000'},
  {title:'card.noz.s.F1',sym:'F1',expr:'m/(mu*r1*c1)',also:['мм²',1e6]},
  {title:'card.noz.s.Fm',sym:'Fm',expr:'m/(mu*gc)',also:['мм²',1e6],when:x=>!x.converging},
  {title:'card.noz.s.Fc',sym:'Fm',expr:'F1',also:['мм²',1e6],when:x=>x.converging},
  {title:'card.noz.s.d',sym:'d',expr:'(4*Fm/pi)^0.5',also:['мм',1e3]},
  {title:'card.noz.s.M',sym:'M',expr:'c1/a',when:x=>x.M!=null}
 ],
 notes:['card.noz.n.crit','card.noz.n.units'],
 compare:{title:'card.noz.compare',column:'card.noz.column',rows:[{label:'card.noz.super',now:x=>x.eSuper??NaN,ref:.546,unit:''},{label:'card.noz.sat',now:x=>x.eWet??NaN,ref:.577,unit:''}],notes:['card.noz.compareNote']},
 assumptions:['card.noz.a.eq','card.noz.a.coef'],
 sources:['card.tb.src.sch2','card.tb.src.dixon','card.src.if97']
};

const CARD_STAGE={
 symbols:{
  h0:cardSym(['h','0'],'card.tb.h0',cardKJ),c0:cardSym(['c','0'],'pp.f.c0','м/с'),hs:cardSym(['h','0*'],'pp.r.h0star',cardKJ),ht:cardSym(['h','2t'],'card.st.ht',cardKJ),H:cardSym(['H','0'],'pp.r.H0',cardKJ),
  cf:cardSym(['c','f'],'pp.r.cf','м/с'),d:cardSym('d','pp.f.d','м'),n:cardSym('n','pp.f.n','об/хв'),u:cardSym('u','pp.r.u','м/с'),
  r:cardSym('ρ','pp.f.reaction'),ct:cardSym(['c','1t'],'pp.r.c1t','м/с'),f:cardSym('φ','pp.f.phi'),c1:cardSym(['c','1'],'pp.r.c1','м/с'),a1:cardSym(['α','1'],'pp.f.alpha1','°'),
  cu:cardSym(['c','1u'],'card.st.cu','м/с'),ca:cardSym(['c','1a'],'card.st.ca','м/с'),w1:cardSym(['w','1'],'pp.r.w1','м/с'),b1:cardSym(['β','1'],'pp.r.beta1','°'),
  dr:cardSym(['Δh','@bl'],'card.st.dr',cardKJ),wt:cardSym(['w','2t'],'card.st.wt','м/с'),y:cardSym('ψ','pp.f.psi'),w2:cardSym(['w','2'],'pp.r.w2','м/с'),db:cardSym('Δβ','pp.f.dBeta','°'),b2:cardSym(['β','2'],'pp.r.beta2','°'),
  cv:cardSym(['c','2u'],'card.st.cv','м/с'),cb:cardSym(['c','2a'],'card.st.cb','м/с'),c2:cardSym(['c','2'],'pp.r.c2','м/с'),L:cardSym(['L','u'],'pp.r.work',cardKJ),
  l1:cardSym(['Δh','@nz'],'pp.r.lossNozzle',cardKJ),l2:cardSym(['Δh','@rb'],'pp.r.lossBlade',cardKJ),l3:cardSym(['Δh','@ex'],'pp.r.lossLeaving',cardKJ),e:cardSym(['η','u'],'pp.r.etaU'),xo:cardSym(['ν','opt'],'pp.r.uRatioOpt'),x:cardSym('ν','pp.r.uRatio')
 },
 values:v=>{
  const r=pptStage({p0:v.p0,T0:v.t0+CARD_K,c0:v.c0,p2:v.p2,reaction:v.reaction,alpha1:v.alpha1,d:v.d,n:v.n,phi:v.phi,psi:v.psi,dBeta:v.dBeta}),s=cardState('pt',v.p0,v.t0+CARD_K),hs=s.h+v.c0**2/2000;
  return {h0:s.h,c0:v.c0,hs,ht:cardState('ps',v.p2,s.s).h,H:r.H0,cf:r.cf,d:v.d,n:v.n,u:r.u,r:v.reaction,ct:r.c1t,f:v.phi,c1:r.c1,a1:v.alpha1,cu:r.c1u,ca:r.c1a,w1:r.w1,b1:r.beta1,dr:(r.w2t**2-r.w1**2)/2000,wt:r.w2t,y:v.psi,w2:r.w2,db:v.dBeta,b2:r.beta2,cv:r.c2u,cb:r.w2a,c2:r.c2,L:r.work,l1:r.lossNozzle,l2:r.lossBlade,l3:r.lossLeaving,e:r.efficiency,xo:r.uRatioOpt,x:r.uRatio};
 },
 steps:[
  {title:'card.tb.s.hs',sym:'hs',expr:'h0+c0^2/2000'},
  {title:'card.st.s.H',sym:'H',expr:'hs-ht'},
  {title:'card.st.s.cf',sym:'cf',expr:'(2000*H)^0.5'},
  {title:'card.st.s.u',sym:'u',expr:'pi*d*n/60'},
  {title:'card.st.s.x',sym:'x',expr:'u/cf'},
  {title:'card.st.s.ct',sym:'ct',expr:'(2000*(1-r)*H)^0.5'},
  {title:'card.noz.s.c1',sym:'c1',expr:'f*ct'},
  {title:'card.st.s.cu',sym:'cu',expr:'c1*cos(a1*pi/180)'},
  {title:'card.st.s.ca',sym:'ca',expr:'c1*sin(a1*pi/180)'},
  {title:'card.st.s.w1',sym:'w1',expr:'((cu-u)^2+ca^2)^0.5'},
  {title:'card.st.s.b1',sym:'b1',expr:'arccos((cu-u)/w1)*180/pi'},
  {title:'card.st.s.wt',sym:'wt',expr:'(w1^2+2000*dr)^0.5'},
  {title:'card.st.s.w2',sym:'w2',expr:'y*wt'},
  {title:'card.st.s.b2',sym:'b2',expr:'b1-db'},
  {title:'card.st.s.cv',sym:'cv',expr:'u-w2*cos(b2*pi/180)'},
  {title:'card.st.s.cb',sym:'cb',expr:'w2*sin(b2*pi/180)'},
  {title:'card.st.s.c2',sym:'c2',expr:'(cv^2+cb^2)^0.5'},
  {title:'card.st.s.L',sym:'L',expr:'u*(cu-cv)/1000'},
  {title:'card.st.s.e',sym:'e',expr:'L/H'},
  {title:'card.noz.s.dh',sym:'l1',expr:'(ct^2-c1^2)/2000'},
  {title:'card.st.s.l2',sym:'l2',expr:'(wt^2-w2^2)/2000'},
  {title:'card.st.s.l3',sym:'l3',expr:'c2^2/2000'},
  {title:'card.st.s.xo',sym:'xo',expr:'f*cos(a1*pi/180)/(2*(1-r)^0.5)'}
 ],
 notes:['card.st.n.sign','card.st.n.check'],
 assumptions:['card.st.a.mean','card.st.a.loss','card.st.a.opt'],
 sources:['card.tb.src.sch3','card.tb.src.dixon','card.src.if97']
};

const CARD_BAUMANN={
 symbols:{
  h0:cardSym(['h','0'],'card.tb.h0',cardKJ),hs:cardSym(['h','kt'],'card.bau.hs',cardKJ),H:cardSym(['H','0'],'pp.r.Hs',cardKJ),p0:cardSym(['p','0'],'pp.f.p0','МПа'),pk:cardSym(['p','k'],'pp.f.pk','МПа'),N:cardSym('N','pp.f.steps'),e:cardSym('ε','card.bau.e'),
  y1:cardSym(['y','1'],'card.bau.y1'),y2:cardSym(['y','2'],'card.bau.y2'),y:cardSym(['y','@mean'],'card.bau.y'),a:cardSym('a','pp.f.a'),n:cardSym('η','pp.f.eta'),nl:cardSym(['η','@loc'],'card.bau.nl'),
  ha:cardSym(['h','N−1'],'card.bau.ha',cardKJ),hb:cardSym(['h','Nt'],'card.bau.hb',cardKJ),hk:cardSym(['h','k'],'pp.r.hk',cardKJ),Hw:cardSym(['H','i'],'pp.r.workWet',cardKJ),ew:cardSym(['η','i'],'pp.r.etaWet'),
  hd:cardSym(['h','k','@dry'],'card.bau.hd',cardKJ),Hd:cardSym(['H','i','@dry'],'pp.r.workDry',cardKJ),ed:cardSym(['η','i','@dry'],'pp.r.etaDry')
 },
 values:v=>{
  const r=pptBaumann({p0:v.p0,T0:v.t0+CARD_K,pk:v.pk,eta:v.eta,a:v.a,steps:v.steps}),l=r.last;
  return {h0:r.h0,hs:r.isentrope[1][1],H:r.Hs,p0:v.p0,pk:v.pk,N:l.N,e:l.ratio,y1:l.y1,y2:l.y2,y:(l.y1+l.y2)/2,a:v.a,n:v.eta,nl:l.eta,ha:l.h,hb:l.hs,hk:r.hk,Hw:r.work,ew:r.etaOverall,hd:r.h0-r.workDry,Hd:r.workDry,ed:r.etaDryOverall};
 },
 steps:[
  {title:'card.bau.s.H',sym:'H',expr:'h0-hs'},
  {title:'card.bau.s.e',sym:'e',expr:'(pk/p0)^(1/N)'},
  {title:'card.bau.s.y',sym:'y',expr:'(y1+y2)/2'},
  {title:'card.bau.s.nl',sym:'nl',expr:'n*(1-a*y)'},
  {title:'card.bau.s.hk',sym:'hk',expr:'ha-nl*(ha-hb)'},
  {title:'card.bau.s.Hw',sym:'Hw',expr:'h0-hk'},
  {title:'card.bau.s.ew',sym:'ew',expr:'Hw/H'},
  {title:'card.bau.s.Hd',sym:'Hd',expr:'h0-hd'},
  {title:'card.bau.s.ed',sym:'ed',expr:'Hd/H'}
 ],
 notes:['card.bau.n.step','card.bau.n.reheat'],
 assumptions:['card.bau.a.a','card.bau.a.sep'],
 sources:['card.bau.src.baumann','card.tb.src.sch3','card.src.if97']
};

const CARD_HRSG_SYMBOLS={
 G:cardSym(['G','@gas'],'pp.f.gasFlow','кг/с'),cp:cardSym(['c','p','@gas'],'pp.f.cpGas','кДж/(кг·K)'),tg:cardSym(['t','@gas','1'],'card.hr.tg','°C'),ts:cardSym(['t','s'],'pp.r.Ts','°C'),dp:cardSym(['Δt','@pinch'],'pp.f.pinch','K'),tp:cardSym(['t','@gas','@pinch'],'pp.r.Tpinch','°C'),
 h1:cardSym(['h','@sh'],'card.hr.h1',cardKJ),h2:cardSym('h″','card.n.hv',cardKJ),he:cardSym(['h','@eco'],'card.hr.he',cardKJ),hw:cardSym(['h','@fw'],'card.hr.hw',cardKJ),D:cardSym('D','pp.r.steamFlow','кг/с'),
 Q1:cardSym(['Q','@sh'],'pp.r.Qsh','кВт'),Q2:cardSym(['Q','@ev'],'pp.r.Qev','кВт'),Q3:cardSym(['Q','@eco'],'pp.r.Qeco','кВт'),Q:cardSym('Q','pp.r.Qhrsg','кВт'),t3:cardSym(['t','@gas','2'],'pp.r.TgSh','°C'),tx:cardSym(['t','@gas','@out'],'pp.r.stackT','°C'),ta:cardSym(['t','@air'],'pp.f.tamb','°C'),e:cardSym(['η','@hr'],'pp.r.etaHrsg')
};
const CARD_HRSG_STEPS=[
 {title:'card.hr.s.tp',sym:'tp',expr:'ts+dp'},
 {title:'card.hr.s.D',sym:'D',expr:'G*cp*(tg-tp)/(h1-he)',also:['т/год',3.6]},
 {title:'card.hr.s.Q1',sym:'Q1',expr:'D*(h1-h2)',also:cardMW},
 {title:'card.hr.s.Q2',sym:'Q2',expr:'D*(h2-he)',also:cardMW},
 {title:'card.hr.s.Q3',sym:'Q3',expr:'D*(he-hw)',also:cardMW},
 {title:'card.hr.s.Q',sym:'Q',expr:'Q1+Q2+Q3',also:cardMW},
 {title:'card.hr.s.t3',sym:'t3',expr:'tg-Q1/(G*cp)'},
 {title:'card.hr.s.tx',sym:'tx',expr:'tp-Q3/(G*cp)'},
 {title:'card.hr.s.e',sym:'e',expr:'Q/(G*cp*(tg-ta))'}
];
const cardHrsgValues=(h,{G,cp,tg,p,pinch,approach,ta})=>({G,cp,tg,ts:h.Ts-CARD_K,dp:pinch,tp:h.Tpinch-CARD_K,h1:h.steam.h,h2:cardState('px',p,1).h,he:approach>0?cardState('pt',p,h.Ts-approach).h:cardState('px',p,0).h,hw:h.feed.h,D:h.steamFlow,Q1:h.Qsh,Q2:h.Qev,Q3:h.Qeco,Q:h.Q,t3:h.TgSh-CARD_K,tx:h.stackT-CARD_K,ta,e:h.efficiency});
const CARD_HRSG={
 symbols:CARD_HRSG_SYMBOLS,
 values:v=>cardHrsgValues(ppcHrsg({gasFlow:v.gasFlow,gasT:v.gasT+CARD_K,cpGas:v.cpGas,p:v.ps,steamT:v.ts+CARD_K,feedT:v.tfw+CARD_K,pinch:v.pinch,approach:v.approach,ambientT:v.tamb+CARD_K}),{G:v.gasFlow,cp:v.cpGas,tg:v.gasT,p:v.ps,pinch:v.pinch,approach:v.approach,ta:v.tamb}),
 steps:CARD_HRSG_STEPS,
 notes:['card.hr.n.he','card.hr.n.pinch'],
 assumptions:['card.hr.a.cp','card.hr.a.one','card.hr.a.area'],
 sources:['card.hr.src.keh','card.hr.src.gan','card.src.if97']
};

const CARD_COMBINED={
 symbols:{
  T1:cardSym(['T','1'],'card.cc.T1','K'),x:cardSym(['π','k'],'pp.f.ratio'),ka:cardSym(['k','@air'],'pp.f.kAir'),ec:cardSym(['η','k'],'pp.f.etaC'),T2:cardSym(['T','2'],'pp.r.T2','K'),T3:cardSym(['T','3'],'pp.f.tit','K'),kg:cardSym(['k','@gas'],'pp.f.kGas'),et:cardSym(['η','@gt'],'pp.f.etaT'),T4:cardSym(['T','4'],'pp.r.T4','K'),
  ca:cardSym(['c','p','@air'],'pp.f.cpAir','кДж/(кг·K)'),wc:cardSym(['l','k'],'card.cc.wc',cardKJ),wt:cardSym(['l','@gt'],'card.cc.wt',cardKJ),Qa:cardSym(['Q','1'],'pp.r.Q1','кВт'),Ng:cardSym(['N','@gt'],'pp.r.Ngt','кВт'),eg:cardSym(['η','@gtu'],'pp.r.etaGT'),
  ...CARD_HRSG_SYMBOLS,
  vk:cardSym('v′','card.cc.vk','м³/кг'),ps:cardSym(['p','@sh'],'pp.f.ps','МПа'),pk:cardSym(['p','k'],'card.cond.pk','МПа'),ep:cardSym(['η','@pu'],'pp.f.etaPump'),wp:cardSym(['l','@pu'],'card.cc.wp',cardKJ),
  hs:cardSym(['h','kt'],'card.cc.hs',cardKJ),es:cardSym(['η','@stt'],'pp.f.etaST'),hk:cardSym(['h','k'],'card.cc.hk',cardKJ),Ns:cardSym(['N','@stt'],'pp.r.Nst','кВт'),er:cardSym(['η','@stc'],'pp.r.etaSteam'),hc:cardSym('h′','card.cc.hc',cardKJ),Qk:cardSym(['Q','k'],'pp.r.condenserQ','кВт'),N:cardSym('N','pp.r.Ncc','кВт'),n:cardSym('η','pp.r.etaCC')
 },
 values:v=>{
  const r=ppcCombined({ambientT:v.tamb+CARD_K,ratio:v.ratio,etaC:v.etaC,etaT:v.etaT,tit:v.tit+CARD_K,airFlow:v.airFlow,cpAir:v.cpAir,kAir:v.kAir,cpGas:v.cpGas,kGas:v.kGas,p:v.ps,steamT:v.ts+CARD_K,pinch:v.pinch,approach:v.approach,pk:v.pk,etaST:v.etaST,etaPump:v.etaPump}),c=cardState('px',v.pk,0),hs=cardState('ps',v.pk,r.hrsg.steam.s).h,h1=r.hrsg.steam.h;
  return {...cardHrsgValues(r.hrsg,{G:v.airFlow,cp:v.cpGas,tg:r.T4-CARD_K,p:v.ps,pinch:v.pinch,approach:v.approach,ta:v.tamb}),T1:v.tamb+CARD_K,x:v.ratio,ka:v.kAir,ec:v.etaC,T2:r.T2,T3:v.tit+CARD_K,kg:v.kGas,et:v.etaT,T4:r.T4,ca:v.cpAir,wc:r.wC,wt:r.wT,Qa:r.Q1,Ng:r.Ngt,eg:r.etaGT,vk:c.v,ps:v.ps,pk:v.pk,ep:v.etaPump,wp:c.v*(v.ps-v.pk)*1e3/v.etaPump,hs,es:v.etaST,hk:h1-v.etaST*(h1-hs),Ns:r.Nst,er:r.etaSteam,hc:c.h,Qk:r.condenser,N:r.N,n:r.eta};
 },
 steps:[
  {title:'card.cc.s.T2',sym:'T2',expr:'T1*(1+(x^((ka-1)/ka)-1)/ec)'},
  {title:'card.cc.s.T4',sym:'T4',expr:'T3*(1-et*(1-x^(-((kg-1)/kg))))'},
  {title:'card.cc.s.wc',sym:'wc',expr:'ca*(T2-T1)'},
  {title:'card.cc.s.wt',sym:'wt',expr:'cp*(T3-T4)'},
  {title:'card.cc.s.Qa',sym:'Qa',expr:'G*cp*(T3-T2)',also:cardMW},
  {title:'card.cc.s.Ng',sym:'Ng',expr:'G*(wt-wc)',also:cardMW},
  {title:'card.cc.s.eg',sym:'eg',expr:'Ng/Qa'},
  ...CARD_HRSG_STEPS,
  {title:'card.cc.s.wp',sym:'wp',expr:'1000*vk*(ps-pk)/ep'},
  {title:'card.cc.s.hk',sym:'hk',expr:'h1-es*(h1-hs)'},
  {title:'card.cc.s.Ns',sym:'Ns',expr:'D*(h1-hk-wp)',also:cardMW},
  {title:'card.cc.s.er',sym:'er',expr:'Ns/Q'},
  {title:'card.cc.s.Qk',sym:'Qk',expr:'D*(hk-hc)',also:cardMW},
  {title:'card.cc.s.N',sym:'N',expr:'Ng+Ns',also:cardMW},
  {title:'card.cc.s.n',sym:'n',expr:'N/Qa'}
 ],
 notes:['card.cc.n.gas','card.hr.n.he'],
 assumptions:['card.cc.a.air','card.cc.a.loss','card.cc.a.one'],
 sources:['card.cc.src.cengel','card.hr.src.keh','card.src.if97']
};

const CARD_HEATING_GRAPH={
 symbols:{
  ti:cardSym(['t','@inner'],'pp.f.ti','°C'),td:cardSym(['t','@outer','@des'],'pp.f.toDesign','°C'),a:cardSym(['τ′','1'],'pp.f.tau1','°C'),b:cardSym(['τ′','2'],'pp.f.tau2','°C'),c:cardSym(['τ′','3'],'pp.f.tau3','°C'),
  dt:cardSym('Δt′','pp.r.dtRad','K'),dT:cardSym('δτ′','pp.r.dTau','K'),th:cardSym('θ′','pp.r.theta','K'),u:cardSym('u','pp.r.mixing'),n:cardSym('n','pp.f.nRad'),to:cardSym(['t','@outer'],'pp.f.toStart','°C'),
  q:cardSym('q','card.hg.q'),t1:cardSym(['τ','1'],'card.hg.t1','°C'),t2:cardSym(['τ','2'],'card.hg.t2','°C'),t3:cardSym(['τ','3'],'card.hg.t3','°C'),tb:cardSym(['τ','@br'],'pp.f.tBreak','°C'),tz:cardSym(['τ','1','@fact'],'card.hg.tz','°C'),
  ob:cardSym(['t','@outer','@br'],'pp.r.toBreak','°C'),qb:cardSym(['q','@br'],'card.hg.qb')
 },
 values:v=>{
  const g=ppdHeatingGraph({ti:v.ti,toDesign:v.toDesign,tau1:v.tau1,tau2:v.tau2,tau3:v.tau3,n:v.nRad,tBreak:v.tBreak,toStart:v.toStart,step:v.stepT}),r=g.rows[0];
  return {ti:v.ti,td:v.toDesign,a:v.tau1,b:v.tau2,c:v.tau3,dt:g.dt,dT:g.dTau,th:g.theta,u:g.mixing,n:v.nRad,to:r.to,q:r.Q,t1:r.tau1,t2:r.tau2,t3:r.tau3,tb:v.tBreak,tz:r.supply,...(g.toBreak==null?{}:{ob:g.toBreak,qb:(v.ti-g.toBreak)/(v.ti-v.toDesign)})};
 },
 steps:[
  {title:'card.hg.s.dt',sym:'dt',expr:'(c+b)/2-ti'},
  {title:'card.hg.s.dT',sym:'dT',expr:'a-b'},
  {title:'card.hg.s.th',sym:'th',expr:'c-b'},
  {title:'card.hg.s.u',sym:'u',expr:'(a-c)/(c-b)'},
  {title:'card.hg.s.q',sym:'q',expr:'(ti-to)/(ti-td)'},
  {title:'card.hg.s.t1',sym:'t1',expr:'ti+dt*q^(1/(1+n))+(dT-0.5*th)*q'},
  {title:'card.hg.s.t3',sym:'t3',expr:'ti+dt*q^(1/(1+n))+0.5*th*q'},
  {title:'card.hg.s.t2',sym:'t2',expr:'ti+dt*q^(1/(1+n))-0.5*th*q'},
  {title:'card.hg.s.tz',sym:'tz',expr:'max(t1,tb)'},
  {title:'card.hg.s.qb',sym:'qb',expr:'(ti-ob)/(ti-td)',when:x=>x.ob!=null},
  {title:'card.hg.s.tb',sym:'tb',expr:'ti+dt*qb^(1/(1+n))+(dT-0.5*th)*qb',when:x=>x.ob!=null}
 ],
 notes:['card.hg.n.point','card.hg.n.break'],
 assumptions:['card.hg.a.local','card.hg.a.n'],
 sources:['card.hg.src.sok','card.hg.src.meth']
};

const CARD_CHP={
 symbols:{
  h0:cardSym(['h','0'],'card.chp.h0',cardKJ),hr:cardSym(['h','@ext','t'],'card.chp.hr',cardKJ),e1:cardSym(['η','1'],'pp.f.etaHP'),he:cardSym(['h','@ext'],'card.chp.he',cardKJ),hq:cardSym(['h','kt'],'card.chp.hq',cardKJ),e2:cardSym(['η','2'],'pp.f.etaLP'),hk:cardSym(['h','k'],'card.chp.hk',cardKJ),
  G:cardSym(['G','0'],'pp.f.m','кг/с'),Ge:cardSym(['G','@ext'],'pp.f.gt','кг/с'),Gk:cardSym(['G','k'],'pp.r.gk','кг/с'),em:cardSym(['η','@em'],'pp.f.etaEM'),N1:cardSym(['N','1'],'pp.r.Nhp','кВт'),N2:cardSym(['N','2'],'pp.r.Nlp','кВт'),N:cardSym('N','pp.r.Ne','кВт'),
  hd:cardSym(['h′','@ext'],'card.chp.hd',cardKJ),hc:cardSym(['h′','k'],'card.chp.hc',cardKJ),Qt:cardSym(['Q','@ext'],'pp.r.Qt','кВт'),Qk:cardSym(['Q','k'],'pp.r.Qk','кВт'),Nt:cardSym(['N','@ext'],'pp.r.Nt','кВт'),W:cardSym('W','card.chp.W'),
  h1:cardSym(['h','@net','1'],'card.chp.h1',cardKJ),h2:cardSym(['h','@net','2'],'card.chp.h2',cardKJ),Gn:cardSym(['G','@net'],'pp.r.Gnet','кг/с'),hw:cardSym(['h','@fw'],'card.chp.hw',cardKJ),eb:cardSym(['η','@blr'],'pp.f.etaB'),Qf:cardSym(['Q','@fuel'],'pp.r.Qfuel','кВт'),
  e:cardSym(['η','e'],'pp.r.etaE'),ep:cardSym(['η','e','@phys'],'pp.r.etaEPhys'),K:cardSym('K','pp.r.utilization')
 },
 values:v=>{
  const r=ppdChpTurbine({p0:v.p0,T0:v.t0+CARD_K,G0:v.m,pt:v.pt,Gt:v.gt,pk:v.pk,etaHP:v.etaHP,etaLP:v.etaLP,etaEM:v.etaEM,tSupply:v.tsup+CARD_K,tReturn:v.tret+CARD_K,pNet:v.pnet,etaBoiler:v.etaB}),s=cardState('pt',v.p0,v.t0+CARD_K),e=cardState('ph',v.pt,r.ht);
  return {h0:s.h,hr:cardState('ps',v.pt,s.s).h,e1:v.etaHP,he:r.ht,hq:cardState('ps',v.pk,e.s).h,e2:v.etaLP,hk:r.hk,G:v.m,Ge:v.gt,Gk:r.Gk,em:v.etaEM,N1:r.Nhp,N2:r.Nlp,N:r.N,hd:cardState('px',v.pt,0).h,hc:cardState('px',v.pk,0).h,Qt:r.Qt,Qk:r.Qk,Nt:r.Nt,...(r.W==null?{}:{W:r.W}),h1:cardState('pt',v.pnet,v.tsup+CARD_K).h,h2:cardState('pt',v.pnet,v.tret+CARD_K).h,Gn:r.Gnet,hw:r.hfw,eb:v.etaB,Qf:r.Qfuel,e:r.etaE,ep:r.etaEPhysical,K:r.utilization};
 },
 steps:[
  {title:'card.chp.s.he',sym:'he',expr:'h0-e1*(h0-hr)'},
  {title:'card.chp.s.hk',sym:'hk',expr:'he-e2*(he-hq)'},
  {title:'card.chp.s.Gk',sym:'Gk',expr:'G-Ge'},
  {title:'card.chp.s.N1',sym:'N1',expr:'G*(h0-he)*em',also:cardMW},
  {title:'card.chp.s.N2',sym:'N2',expr:'Gk*(he-hk)*em',also:cardMW},
  {title:'card.chp.s.N',sym:'N',expr:'N1+N2',also:cardMW},
  {title:'card.chp.s.Qt',sym:'Qt',expr:'Ge*(he-hd)',also:cardMW},
  {title:'card.chp.s.Gn',sym:'Gn',expr:'Qt/(h1-h2)'},
  {title:'card.chp.s.Nt',sym:'Nt',expr:'Ge*(h0-he)*em',also:cardMW},
  {title:'card.chp.s.W',sym:'W',expr:'Nt/Qt',when:x=>x.W!=null},
  {title:'card.chp.s.Qk',sym:'Qk',expr:'Gk*(hk-hc)',also:cardMW},
  {title:'card.chp.s.hw',sym:'hw',expr:'(Gk*hc+Ge*hd)/G'},
  {title:'card.chp.s.Qf',sym:'Qf',expr:'G*(h0-hw)/eb',also:cardMW},
  {title:'card.chp.s.e',sym:'e',expr:'N/Qf'},
  {title:'card.chp.s.ep',sym:'ep',expr:'N/(Qf-Qt/eb)'},
  {title:'card.chp.s.K',sym:'K',expr:'(N+Qt)/Qf'}
 ],
 notes:['card.chp.n.phys'],
 assumptions:['card.chp.a.regen','card.chp.a.drain','card.chp.a.pump'],
 sources:['card.chp.src.ryz','card.chp.src.sok','card.src.if97']
};

const CARD_COOLING_TOWER={
 symbols:{
  L:cardSym('L','pp.f.ctL','кг/с'),G:cardSym('G','pp.f.ctG','кг/с'),t1:cardSym(['t','1'],'pp.f.ct1','°C'),t2:cardSym(['t','2'],'pp.f.ct2','°C'),cw:cardSym(['c','w'],'card.cond.cw','кДж/(кг·K)'),ta:cardSym(['t','@air'],'pp.f.cta','°C'),f:cardSym('φ','card.ct.f'),p:cardSym('p','pp.f.cpa','МПа'),
  Q:cardSym('Q','pp.r.Qtower','кВт'),pv:cardSym(['p','@st'],'card.ct.pv','МПа'),d1:cardSym(['d','1'],'card.ct.d1'),i1:cardSym(['h','1'],'pp.r.hin','кДж/кг'),l:cardSym('λ','pp.r.ratioLG'),i2:cardSym(['h','2'],'pp.r.hout','кДж/кг'),
  A:cardSym(['Δh','2'],'card.ct.A','кДж/кг'),B:cardSym(['Δh','1'],'card.ct.B','кДж/кг'),J:cardSym('J','card.ct.J','pp.u.merkelJ'),M:cardSym('Me','pp.r.merkel'),hm:cardSym(['Δh','@mean'],'card.ct.hm','кДж/кг'),
  tw:cardSym(['t','@wb'],'pp.r.twb','°C'),dt:cardSym('δt','pp.r.approachTower','K'),to:cardSym(['t','@out'],'pp.r.tout','°C'),d2:cardSym(['d','2'],'card.ct.d2'),E:cardSym(['G','@ev'],'pp.r.evaporation','кг/с'),eE:cardSym('e','pp.r.evaporationShare')
 },
 functions:{ps:{m:['p','s'],run:ppkPsat},hs:{m:['h″'],run:ppkSatEnthalpy}},
 values:v=>{
  const r=ppkCoolingTower({L:v.ctL,t1:v.ct1,t2:v.ct2,G:v.ctG,ta:v.cta,phi:v.cphi/100,p:v.cpa}),cw=4.186;
  return {L:v.ctL,G:v.ctG,t1:v.ct1,t2:v.ct2,cw,ta:v.cta,f:v.cphi/100,p:v.cpa,Q:r.Q,pv:v.cphi/100*ppkPsat(v.cta),d1:r.Win,i1:r.hin,l:r.ratio,i2:r.hout,A:r.curve[0][1]-r.line[0][1],B:r.curve.at(-1)[1]-r.line.at(-1)[1],J:r.merkel/cw,M:r.merkel,hm:cw*r.range/r.merkel,tw:r.twb,dt:r.approach,to:r.tout,d2:r.Wout,E:r.evaporation,eE:r.evaporationShare};
 },
 steps:[
  {title:'card.ct.s.Q',sym:'Q',expr:'L*cw*(t1-t2)',also:cardMW},
  {title:'card.ct.s.pv',sym:'pv',expr:'f*ps(ta)',also:['кПа',1e3]},
  {title:'card.ct.s.d1',sym:'d1',expr:'0.621945*pv/(p-pv)'},
  {title:'card.ct.s.i1',sym:'i1',expr:'1.006*ta+d1*(2501+1.86*ta)'},
  {title:'card.ct.s.l',sym:'l',expr:'L/G'},
  {title:'card.ct.s.i2',sym:'i2',expr:'i1+l*cw*(t1-t2)'},
  {title:'card.ct.s.A',sym:'A',expr:'hs(t2,p)-i1'},
  {title:'card.ct.s.B',sym:'B',expr:'hs(t1,p)-i2'},
  {title:'card.ct.s.M',sym:'M',expr:'cw*J'},
  {title:'card.ct.s.hm',sym:'hm',expr:'cw*(t1-t2)/M'},
  {title:'card.ct.s.dt',sym:'dt',expr:'t2-tw'},
  {title:'card.ct.s.d2',sym:'d2',expr:'0.621945*ps(to)/(p-ps(to))'},
  {title:'card.ct.s.E',sym:'E',expr:'G*(d2-d1)',also:['т/год',3.6]},
  {title:'card.ct.s.eE',sym:'eE',expr:'E/L',also:['%',100]}
 ],
 notes:['card.ct.n.J','card.ct.n.wb'],
 assumptions:['card.ct.a.merkel','card.ct.a.sat','card.ct.a.drift'],
 sources:['card.ct.src.merkel','card.ct.src.kroger','card.ct.src.ashrae','card.src.if97']
};

const cardHphDry=x=>x.Qa!=null,cardHphWet=x=>x.Qa==null;
const CARD_HPH={
 symbols:{
  ts:cardSym(['t','s'],'card.hp.ts','°C'),th:cardSym('Δ','card.hp.th','K'),t1:cardSym(['t','@fw','1'],'card.hp.t1','°C'),t2:cardSym(['t','@fw','2'],'card.hp.t2','°C'),dc:cardSym(['Δt','@dr'],'card.hp.dc','K'),td:cardSym(['t','@dr'],'card.hp.td','°C'),
  G:cardSym(['G','@fw'],'card.hp.G','кг/с'),w1:cardSym(['h','@fw','1'],'card.hp.w1',cardKJ),w2:cardSym(['h','@fw','2'],'card.hp.w2',cardKJ),Q:cardSym('Q','card.hp.Q','кВт'),
  hp:cardSym(['h','@st'],'card.hp.hp',cardKJ),hd:cardSym(['h','@dr'],'card.hp.hd',cardKJ),D:cardSym(['D','@st'],'card.hp.D','кг/с'),h2:cardSym('h″','card.n.hv',cardKJ),h1:cardSym('h′','card.sg.hs',cardKJ),
  Qa:cardSym(['Q','@zs'],'card.hp.Qa','кВт'),Qb:cardSym(['Q','@zc'],'card.hp.Qb','кВт'),Qc:cardSym(['Q','@zd'],'card.hp.Qc','кВт'),x1:cardSym(['h','@fw','a'],'card.hp.x1',cardKJ),x2:cardSym(['h','@fw','b'],'card.hp.x2',cardKJ),
  ta:cardSym(['t','@fw','a'],'card.hp.ta','°C'),tb:cardSym(['t','@fw','b'],'card.hp.tb','°C'),tp:cardSym(['t','@st'],'card.hp.tp','°C'),
  da:cardSym(['Δt','1'],'card.hp.da','K'),db:cardSym(['Δt','2'],'card.hp.db','K'),dd:cardSym(['Δt','3'],'card.hp.dd','K'),
  ma:cardSym(['Δt','@zs'],'card.hp.ma','K'),mb:cardSym(['Δt','@zc'],'card.hp.mb','K'),mc:cardSym(['Δt','@zd'],'card.hp.mc','K'),
  ka:cardSym(['k','@zs'],'card.hp.ka','кВт/(м²·K)'),kb:cardSym(['k','@zc'],'card.hp.kb','кВт/(м²·K)'),kc:cardSym(['k','@zd'],'card.hp.kc','кВт/(м²·K)'),
  Fa:cardSym(['F','@zs'],'card.hp.Fa','м²'),Fb:cardSym(['F','@zc'],'card.hp.Fb','м²'),Fc:cardSym(['F','@zd'],'card.hp.Fc','м²'),F:cardSym('F','card.hp.F','м²')
 },
 values:v=>{
  const mode=v.hphMode||'superheated',sh=mode==='superheated',r=ppcHphDesign({steamMode:mode,pSteam:v.hphPs,Tsteam:v.hphTs+CARD_K,xSteam:v.hphXs,pFw:v.hphPfw,Gfw:v.hphGfw,TfwIn:v.hphTfwin+CARD_K,ttd:v.hphTtd,dca:v.hphDca,Uds:v.hphUds,Ucond:v.hphUcond,Udc:v.hphUdc});
  const w1=cardState('pt',v.hphPfw,r.TfwIn).h,w2=cardState('pt',v.hphPfw,r.TfwOut).h,out={ts:r.Ts-CARD_K,th:v.hphTtd,t1:v.hphTfwin,t2:r.TfwOut-CARD_K,dc:v.hphDca,td:r.TdrOut-CARD_K,G:v.hphGfw,w1,w2,Q:r.Q,hp:(sh?cardState('pt',v.hphPs,v.hphTs+CARD_K):cardState('px',v.hphPs,v.hphXs)).h,hd:cardState('pt',v.hphPs,r.TdrOut).h,D:r.Ds,h1:cardState('px',v.hphPs,0).h,Qb:r.Qcond,Qc:r.Qdc,x1:w1+r.Qdc/v.hphGfw,x2:w1+(r.Qdc+r.Qcond)/v.hphGfw,ta:r.Ts-r.dMid-CARD_K,tb:r.Ts-r.dPinch-CARD_K,da:r.dMid,db:r.dPinch,mb:r.lmtdCond,mc:r.lmtdDc,kb:v.hphUcond,kc:v.hphUdc,Fb:r.Acond,Fc:r.Adc,F:r.Atot};
  return sh?{...out,h2:cardState('px',v.hphPs,1).h,Qa:r.Qds,tp:v.hphTs,dd:r.dHot,ma:r.lmtdDs,ka:v.hphUds,Fa:r.Ads}:out;
 },
 steps:[
  {title:'card.hp.s.t2',sym:'t2',expr:'ts-th'},
  {title:'card.hp.s.td',sym:'td',expr:'t1+dc'},
  {title:'card.hp.s.Q',sym:'Q',expr:'G*(w2-w1)',also:cardMW},
  {title:'card.hp.s.D',sym:'D',expr:'Q/(hp-hd)',also:['т/год',3.6]},
  {title:'card.hp.s.Qa',sym:'Qa',expr:'D*(hp-h2)',also:cardMW,when:cardHphDry},
  {title:'card.hp.s.Qb',sym:'Qb',expr:'D*(h2-h1)',also:cardMW,when:cardHphDry},
  {title:'card.hp.s.Qb',sym:'Qb',expr:'D*(hp-h1)',also:cardMW,when:cardHphWet},
  {title:'card.hp.s.Qc',sym:'Qc',expr:'D*(h1-hd)',also:cardMW},
  {title:'card.hp.s.x1',sym:'x1',expr:'w1+Qc/G'},
  {title:'card.hp.s.x2',sym:'x2',expr:'x1+Qb/G'},
  {title:'card.hp.s.da',sym:'da',expr:'ts-ta'},
  {title:'card.hp.s.db',sym:'db',expr:'ts-tb'},
  {title:'card.hp.s.dd',sym:'dd',expr:'tp-t2',when:cardHphDry},
  {title:'card.hp.s.mc',sym:'mc',expr:'(da-dc)/ln(da/dc)'},
  {title:'card.hp.s.mb',sym:'mb',expr:'(da-db)/ln(da/db)'},
  {title:'card.hp.s.ma',sym:'ma',expr:'(dd-db)/ln(dd/db)',when:cardHphDry},
  {title:'card.hp.s.Fc',sym:'Fc',expr:'Qc/(kc*mc)'},
  {title:'card.hp.s.Fb',sym:'Fb',expr:'Qb/(kb*mb)'},
  {title:'card.hp.s.Fa',sym:'Fa',expr:'Qa/(ka*ma)',when:cardHphDry},
  {title:'card.hp.s.F',sym:'F',expr:'Fa+Fb+Fc',when:cardHphDry},
  {title:'card.hp.s.F',sym:'F',expr:'Fb+Fc',when:cardHphWet}
 ],
 notes:['card.hp.n.temp','card.hp.n.ttd'],
 assumptions:['card.hp.a.k','card.hp.a.flow','card.hp.a.dp'],
 sources:['card.hp.src.ryz','card.hp.src.hei','card.src.if97']
};
export const CARDS_TURBINE={nozzle:CARD_NOZZLE,stage:CARD_STAGE,baumann:CARD_BAUMANN,hrsg:CARD_HRSG,combined:CARD_COMBINED,'heating-graph':CARD_HEATING_GRAPH,'chp-turbine':CARD_CHP,'cooling-tower':CARD_COOLING_TOWER,'hph-design':CARD_HPH};
