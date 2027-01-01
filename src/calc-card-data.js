import {ppcSteamGenerator} from './pp-ccgt.js';
import {ppkCondenser,ppkPsat} from './pp-condenser.js';
import {chSaturation,chDittusBoelter,chWallSuperheat,chChen} from './channel-th.js';
import {CARD_K,cardSym} from './calc-card.js';
import {CARDS_NUCLEAR} from './calc-card-nuclear.js';
import {CARDS_CHANNEL} from './calc-card-channel.js';
import {CARDS_TURBINE} from './calc-card-turbine.js';
import {CARDS_SCHEME} from './calc-card-scheme.js';
// Reference cards of individual calculations. Numbers come from the same model functions
// as the results; nameplate data and validity ranges carry their source in the card.
// Nameplate data. PGV-1000M: N. Trunov et al. (OKB Gidropress), 5th CNS International
// Steam Generator Conference, Toronto, 2006, Table 1. K-33160: published characteristics
// of the condensers of the K-1000-60/1500-2 turbine, one of three shells (3457 t/h of
// steam, 169 800 m³/h of water, 15 °C, 33 160 m², 0.04 kgf/cm²).
export const CARD_PGV1000M={p1sg:15.7,t1in:320,t1out:289,gprim:4410,p2sg:6.27,tfwsg:220};
export const CARD_K33160={cD:320,cW:15700,tw1:15,cF:33160};

const CARD_STEAM_GENERATOR={
 symbols:{
  G1:cardSym(['G','1'],'pp.f.gprim','кг/с'),h1i:cardSym(['h','1','@in'],'card.sg.h1in','кДж/кг'),h1o:cardSym(['h','1','@out'],'card.sg.h1out','кДж/кг'),
  Q:cardSym('Q','pp.r.Qsg','кВт'),D:cardSym('D','pp.r.D','кг/с'),Gw:cardSym(['G','@fw'],'card.sg.Gfw','кг/с'),b:cardSym('b','card.sg.b'),
  hx:cardSym(['h','x'],'card.sg.hx','кДж/кг'),hs:cardSym('h′','card.sg.hs','кДж/кг'),hw:cardSym(['h','@fw'],'card.sg.hw','кДж/кг'),
  Qe:cardSym(['Q','@eco'],'card.sg.Qeco','кВт'),Qv:cardSym(['Q','@ev'],'card.sg.Qev','кВт'),hp:cardSym(['h','1','@pinch'],'card.sg.hp','кДж/кг'),
  dA:cardSym(['Δt','@in'],'card.sg.dA','K'),dP:cardSym(['Δt','@pinch'],'card.sg.dP','K'),dB:cardSym(['Δt','@out'],'card.sg.dB','K'),
  me:cardSym(['Δt','@eco'],'card.sg.me','K'),mv:cardSym(['Δt','@ev'],'card.sg.mv','K'),UA:cardSym('kF','card.sg.UA','кВт/K'),k:cardSym('k','pp.f.U','кВт/(м²·K)'),F:cardSym('F','pp.r.area','м²')
 },
 values:v=>{
  const r=ppcSteamGenerator({p1:v.p1sg,T1in:v.t1in+CARD_K,T1out:v.t1out+CARD_K,primaryFlow:v.gprim,p2:v.p2sg,Tfw:v.tfwsg+CARD_K,x2:v.x2,blowdown:v.blowdown/100,U:v.U});
  return {G1:v.gprim,h1i:r.h1in,h1o:r.h1out,Q:r.Q,D:r.D,Gw:r.Gfw,b:v.blowdown/100,hx:r.hSteam,hs:r.hSat,hw:r.hFw,Qe:r.Qeco,Qv:r.Qev,hp:r.hPinch,dA:r.dHot,dP:r.dPinch,dB:r.dCold,me:r.lmEco,mv:r.lmEv,UA:r.UA,k:v.U,F:r.area};
 },
 steps:[
  {title:'card.sg.s.Q',sym:'Q',expr:'G1*(h1i-h1o)',also:['МВт',1e-3]},
  {title:'card.sg.s.D',sym:'D',expr:'Q/(hx-hw+b*(hs-hw))',also:['т/год',3.6]},
  {title:'card.sg.s.Gw',sym:'Gw',expr:'D*(1+b)'},
  {title:'card.sg.s.Qe',sym:'Qe',expr:'Gw*(hs-hw)',also:['МВт',1e-3]},
  {title:'card.sg.s.Qv',sym:'Qv',expr:'Q-Qe',also:['МВт',1e-3]},
  {title:'card.sg.s.hp',sym:'hp',expr:'h1o+Qe/G1'},
  {title:'card.sg.s.mv',sym:'mv',expr:'(dA-dP)/ln(dA/dP)'},
  {title:'card.sg.s.me',sym:'me',expr:'(dP-dB)/ln(dP/dB)'},
  {title:'card.sg.s.UA',sym:'UA',expr:'Qe/me+Qv/mv'},
  {title:'card.sg.s.F',sym:'F',expr:'UA/k'}
 ],
 notes:['card.sg.n.if97','card.sg.n.differences'],
 compare:{title:'card.sg.compare',column:'card.sg.column',rows:[
  {label:'pp.f.t1in',now:x=>x.inputs.t1in,ref:320,unit:'°C'},{label:'pp.f.t1out',now:x=>x.inputs.t1out,ref:289,unit:'°C'},{label:'pp.f.p1sg',now:x=>x.inputs.p1sg,ref:15.7,unit:'МПа'},
  {sym:'G1',now:x=>x.G1,ref:4410,unit:'кг/с'},{label:'pp.f.p2sg',now:x=>x.inputs.p2sg,ref:6.27,unit:'МПа'},{label:'pp.f.tfwsg',now:x=>x.inputs.tfwsg,ref:[164,220],unit:'°C'},
  {sym:'Q',now:x=>x.Q/1e3,ref:750,unit:'МВт'},{sym:'D',now:x=>x.D*3.6,ref:1470,unit:'т/год'},{sym:'F',now:x=>x.F,ref:6115,unit:'м²'}],notes:['card.sg.compareFlow','card.sg.compareArea']},
 assumptions:['card.sg.a.k','card.sg.a.eco','card.sg.a.loss'],
 sources:['card.sg.src.book','card.sg.src.plate','card.src.if97']
};

const CARD_CONDENSER={
 symbols:{
  D:cardSym('D','pp.f.cD','кг/с'),x:cardSym('x','pp.f.cx'),r:cardSym('r','card.cond.r','кДж/кг'),Q:cardSym('Q','pp.r.Qcond','кВт'),W:cardSym('W','pp.f.cW','кг/с'),cw:cardSym(['c','w'],'card.cond.cw','кДж/(кг·K)'),
  dw:cardSym(['Δt','w'],'card.cond.dw','K'),k:cardSym('k','card.cond.k','кВт/(м²·K)'),F:cardSym('F','pp.f.cF','м²'),dt:cardSym('δt','card.cond.dt','K'),t1:cardSym(['t','w1'],'pp.f.tw1','°C'),
  ts:cardSym(['t','s'],'card.cond.ts','°C'),pk:cardSym(['p','k'],'card.cond.pk','МПа'),m:cardSym('m','card.cond.m')
 },
 functions:{ps:{m:['p','s'],run:ppkPsat}},
 values:v=>{const r=ppkCondenser({D:v.cD,x:v.cx,W:v.cW,tw1:v.tw1,k:v.ck,F:v.cF});return {D:v.cD,x:v.cx,r:r.latent,Q:r.Q,W:v.cW,cw:r.cw,dw:r.dtw,k:v.ck,F:v.cF,dt:r.dt,t1:v.tw1,ts:r.ts,pk:r.pk,m:r.m};},
 steps:[
  {title:'card.cond.s.Q',sym:'Q',expr:'D*x*r',also:['МВт',1e-3]},
  {title:'card.cond.s.dw',sym:'dw',expr:'Q/(W*cw)'},
  {title:'card.cond.s.dt',sym:'dt',expr:'dw/(exp(k*F/(W*cw))-1)'},
  {title:'card.cond.s.ts',sym:'ts',expr:'t1+dw+dt'},
  {title:'card.cond.s.pk',sym:'pk',expr:'ps(ts)',also:['кПа',1e3]},
  {title:'card.cond.s.m',sym:'m',expr:'W/D'}
 ],
 notes:['card.cond.n.iterate'],
 compare:{title:'card.cond.compare',column:'card.cond.column',rows:[
  {sym:'D',now:x=>x.D,ref:320,unit:'кг/с'},{sym:'W',now:x=>x.W,ref:15700,unit:'кг/с'},{sym:'t1',now:x=>x.t1,ref:15,unit:'°C'},{sym:'F',now:x=>x.F,ref:33160,unit:'м²'},{sym:'m',now:x=>x.m,ref:49.1,unit:''},{sym:'pk',now:x=>x.pk*1e3,ref:3.92,unit:'кПа'}],notes:['card.cond.compareShell']},
 assumptions:['card.cond.a.k','card.cond.a.air','card.cond.a.cw'],
 sources:['card.cond.src.book','card.cond.src.plate','card.src.if97']
};

const cardTwoPhase=x=>Number.isFinite(x.h);
const CARD_BOILING={
 symbols:{
  p:cardSym('p','ch.f.p','МПа'),G:cardSym('G','card.boil.G','кг/(м²·с)'),d:cardSym('d','ch.f.D','м'),x:cardSym('x','card.boil.x'),q:cardSym('q','card.boil.q','МВт/м²'),
  mu:cardSym(['μ','l'],'card.boil.mu','Па·с'),lam:cardSym(['λ','l'],'card.boil.lam','Вт/(м·K)'),Pr:cardSym(['Pr','l'],'card.boil.Pr'),cp:cardSym(['c','pl'],'card.boil.cp','Дж/(кг·K)'),rl:cardSym(['ρ','l'],'card.boil.rl','кг/м³'),rg:cardSym(['ρ','g'],'card.boil.rg','кг/м³'),
  mg:cardSym(['μ','g'],'card.boil.mg','Па·с'),sg:cardSym('σ','card.boil.sg','Н/м'),r:cardSym('r','card.cond.r','Дж/кг'),
  Re:cardSym('Re','card.boil.Re'),hDB:cardSym(['h','DB'],'card.boil.hDB','Вт/(м²·K)'),tJL:cardSym(['Δt','JL'],'ch.r.dT.jens-lottes','K'),tT:cardSym(['Δt','Thom'],'ch.r.dT.thom','K'),
  Rl:cardSym(['Re','l'],'card.boil.Rl'),hl:cardSym(['h','l'],'card.boil.hl','Вт/(м²·K)'),X:cardSym(['X','tt'],'card.boil.X'),F:cardSym('F','card.boil.F'),S:cardSym('S','card.boil.S'),
  dps:cardSym(['Δp','s'],'card.boil.dps','Па'),hFZ:cardSym(['h','FZ'],'card.boil.hFZ','Вт/(м²·K)'),h:cardSym('h','ch.r.hChen','Вт/(м²·K)'),dT:cardSym(['Δt','s'],'ch.r.dTChen','K')
 },
 values:v=>{
  const s=chSaturation(v.p),d=v.D/1000,db=chDittusBoelter({G:v.G,D:d,mu:s.mul,k:s.kl,Pr:s.Prl});
  const out={p:v.p,G:v.G,d,x:v.x,q:v.q/1e3,mu:s.mul,lam:s.kl,Pr:s.Prl,cp:s.cpl,rl:s.rhol,rg:s.rhog,mg:s.mug,sg:s.sigma,r:s.hfg,Re:db.Re,hDB:db.h,tJL:chWallSuperheat('jens-lottes',v.q*1e3,v.p),tT:chWallSuperheat('thom',v.q*1e3,v.p)};
  if(!(v.x>0&&v.x<1))return out;
  const c=chChen({G:v.G,x:v.x,D:d,sat:s,q:v.q*1e3});
  return {...out,Rl:c.Rel,hl:c.hl,X:c.Xtt,F:c.F,S:c.S,dps:c.dPsat,hFZ:c.hFZ,h:c.h,dT:c.Te};
 },
 steps:[
  {title:'card.boil.s.Re',sym:'Re',expr:'G*d/mu'},
  {title:'card.boil.s.hDB',sym:'hDB',expr:'0.023*Re^0.8*Pr^0.4*lam/d',also:['кВт/(м²·K)',1e-3]},
  {title:'card.boil.s.JL',sym:'tJL',expr:'25*q^0.25*exp(-(p/6.2))'},
  {title:'card.boil.s.Thom',sym:'tT',expr:'22.5*q^0.5*exp(-(p/8.7))'},
  {title:'card.boil.s.Rl',sym:'Rl',expr:'G*(1-x)*d/mu',when:cardTwoPhase},
  {title:'card.boil.s.hl',sym:'hl',expr:'0.023*Rl^0.8*Pr^0.4*lam/d',when:cardTwoPhase},
  {title:'card.boil.s.X',sym:'X',expr:'((1-x)/x)^0.9*(rg/rl)^0.5*(mu/mg)^0.1',when:cardTwoPhase},
  {title:'card.boil.s.F',sym:'F',expr:'(1+X^(-0.5))^1.78',when:cardTwoPhase},
  {title:'card.boil.s.S',sym:'S',expr:'0.9622-0.5822*arctg(Rl*F^1.25/61800)',when:cardTwoPhase},
  {title:'card.boil.s.hFZ',sym:'hFZ',expr:'0.00122*(lam^0.79*cp^0.45*rl^0.49)/(sg^0.5*mu^0.29*r^0.24*rg^0.24)*dT^0.24*dps^0.75',when:cardTwoPhase},
  {title:'card.boil.s.h',sym:'h',expr:'F*hl+S*hFZ',also:['кВт/(м²·K)',1e-3],when:cardTwoPhase},
  {title:'card.boil.s.dT',sym:'dT',expr:'10^6*q/h',when:cardTwoPhase}
 ],
 notes:['card.boil.n.liquid','card.boil.n.iterate'],
 compare:{title:'card.boil.compare',column:'card.boil.column',rows:[{sym:'hDB',label:'card.boil.typLiquid',now:x=>x.hDB/1e3,ref:[.1,20],unit:'кВт/(м²·K)'},{sym:'h',label:'card.boil.typBoiling',now:x=>x.h/1e3,ref:[2.5,100],unit:'кВт/(м²·K)'}]},
 limits:[
  {title:'card.boil.l.DB',rows:[{sym:'Re',min:1e4},{sym:'Pr',min:.6,max:160}],note:'card.boil.l.DBnote'},
  {title:'card.boil.l.JL',rows:[{sym:'p',min:.59,max:17.24},{sym:'G',min:11,max:10400},{sym:'d',min:.00363,max:.0057,scale:1e3,unit:'мм'},{sym:'q',min:.8,max:7.8}]},
  {title:'card.boil.l.Thom',rows:[{sym:'p',min:5.17,max:13.78},{sym:'q',min:.284,max:1.58}],note:'card.boil.l.ThomNote'},
  {title:'card.boil.l.Chen',rows:[{sym:'p',min:.055,max:3.48},{sym:'x',min:.01,max:.7}]}
 ],
 assumptions:['card.boil.a.regime','card.boil.a.chf'],
 sources:['card.boil.src.DB','card.boil.src.JL','card.boil.src.Thom','card.boil.src.range','card.boil.src.Chen','card.boil.src.Edelstein','card.boil.src.typ','card.src.if97']
};
export const CALC_CARDS={'power-plant':{'steam-generator':CARD_STEAM_GENERATOR,condenser:CARD_CONDENSER,...CARDS_TURBINE,...CARDS_SCHEME,...CARDS_NUCLEAR},channel:{boiling:CARD_BOILING,...CARDS_CHANNEL}};
export function calcCardFor(action,calc){return CALC_CARDS[action]?.[calc]||null;}
// Symbols of the card plus the panel inputs, which the comparison also shows.
export function calcCardValues(card,inputs){return {...card.values(inputs),inputs};}
