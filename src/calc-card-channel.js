import {calculate} from './engine.js';
import {CARD_K,cardSym} from './calc-card.js';
import {CH_BIASI_RANGE,CH_OKB_RANGE,CH_W3_RANGE,CH_UO2_TMELT,chSaturation,chVoidFraction,chDensities,chFrictionGradient,chDarcy,chBiasi,chBezrukovAstakhov,chW3,chZuber,chChannel,chCoupledPin,chFuelRod,chRadialFromTco,chSatDerivs,chCriticalFlow} from './channel-th.js';
// Reference cards of the channel thermal hydraulics panel (boiling is in calc-card-data.js).
const cardMixed=x=>x.x>0&&x.x<1;
// Colebrook equation solved for f: the value stands on both sides, as it is found by iteration.
const cardColebrook=(f,Re,e)=>`(2*lg(${e}/3.7+2.51/(${Re}*${f}^0.5)))^(-2)`;
const cardFriction=(title,f,Re)=>[{title,sym:f,expr:cardColebrook(f,Re,'e'),when:x=>x[Re]>=2040},{title,sym:f,expr:`64/${Re}`,when:x=>x[Re]<2040}];
const CARD_TWO_PHASE={
 symbols:{
  G:cardSym('G','card.boil.G','кг/(м²·с)'),d:cardSym('d','ch.f.D','м'),x:cardSym('x','card.boil.x'),e:cardSym('ε','card.tp.e'),
  rl:cardSym(['ρ','l'],'card.boil.rl','кг/м³'),rg:cardSym(['ρ','g'],'card.boil.rg','кг/м³'),mu:cardSym(['μ','l'],'card.boil.mu','Па·с'),mg:cardSym(['μ','g'],'card.boil.mg','Па·с'),sg:cardSym('σ','card.boil.sg','Н/м'),
  aH:cardSym(['α','@hom'],'ch.r.alpha.homogeneous'),aZ:cardSym(['α','Zivi'],'ch.r.alpha.zivi'),SS:cardSym(['S','Smith'],'card.tp.SS'),aS:cardSym(['α','Smith'],'ch.r.alpha.smith'),SC:cardSym(['S','Ch'],'card.tp.SC'),aC:cardSym(['α','Ch'],'ch.r.alpha.chisholm'),
  rm:cardSym(['ρ','@mix'],'ch.r.rhoMix','кг/м³'),ri:cardSym(['ρ','@mom'],'ch.r.rhoMomentum','кг/м³'),
  rh:cardSym(['ρ','@hom'],'card.tp.rh','кг/м³'),mh:cardSym(['μ','@hom'],'card.tp.mh','Па·с'),Rh:cardSym(['Re','@hom'],'card.tp.Rh'),fh:cardSym(['f','@hom'],'card.tp.fh'),pH:cardSym(['p′','@hom'],'ch.r.dpdz.homogeneous','кПа/м'),
  Rl:cardSym(['Re','l'],'card.boil.Rl'),Rv:cardSym(['Re','g'],'card.tp.Rv'),fl:cardSym(['f','l'],'card.tp.fl'),fv:cardSym(['f','g'],'card.tp.fv'),pl:cardSym(['p′','l'],'card.tp.pl','Па/м'),pv:cardSym(['p′','g'],'card.tp.pv','Па/м'),X:cardSym('X','ch.r.X'),C:cardSym('C','card.tp.C'),phL:cardSym(['Φ','LM'],'ch.r.phi2.lockhart-martinelli'),pL:cardSym(['p′','LM'],'ch.r.dpdz.lockhart-martinelli','кПа/м'),
  Ro:cardSym(['Re','lo'],'card.boil.Re'),fo:cardSym(['f','lo'],'card.tp.fo'),Rg:cardSym(['Re','go'],'card.tp.Rgo'),fg:cardSym(['f','go'],'card.tp.fgo'),E:cardSym('E','card.tp.E'),F:cardSym('F','card.tp.F'),mr:cardSym('m','card.tp.mr'),H:cardSym('H','card.tp.H'),Fr:cardSym('Fr','card.tp.Fr'),We:cardSym('We','card.tp.We'),phF:cardSym(['Φ','Fr'],'ch.r.phi2.friedel'),pF:cardSym(['p′','Fr'],'ch.r.dpdz.friedel','кПа/м')
 },
 values:v=>{
  const s=chSaturation(v.p),d=v.D/1e3,G=v.G,x=v.x,rough=v.roughness/1e3,e=rough/d,f=m=>chFrictionGradient(m,{G,x,D:d,roughness:rough,sat:s}),h=f('homogeneous'),fr=f('friedel'),Ro=G*d/s.mul,Rg=G*d/s.mug;
  const out={G,d,x,e,rl:s.rhol,rg:s.rhog,mu:s.mul,mg:s.mug,sg:s.sigma,rh:1/(x/s.rhog+(1-x)/s.rhol),mh:1/(x/s.mug+(1-x)/s.mul),Rh:h.Re,fh:h.f,pH:h.gradient/1e3,Ro,Rg,fo:chDarcy(Ro,e),fg:chDarcy(Rg,e),mr:s.mul/s.mug,F:x**.78*(1-x)**.224,Fr:fr.Fr,We:fr.We,phF:fr.phi2,pF:fr.gradient/1e3};
  out.E=(1-x)**2+x*x*s.rhol*out.fg/(s.rhog*out.fo);out.H=(s.rhol/s.rhog)**.91*out.mr**-.19*(1-1/out.mr)**.7;
  if(!cardMixed(out))return out;
  const a=m=>chVoidFraction(m,x,s),aS=a('smith'),r=s.rhog/s.rhol,xr=(1-x)/x,den=chDensities(aS,x,s),l=f('lockhart-martinelli'),blasius=Re=>Re<2000?64/Re:.184*Re**-.2;
  const fl=blasius(l.Rel),fv=blasius(l.Reg);
  return {...out,aH:a('homogeneous'),aZ:a('zivi'),aS,SS:(1/aS-1)/(xr*r),aC:a('chisholm'),SC:Math.sqrt(1-x*(1-1/r)),rm:den.mixture,ri:den.momentum,Rl:l.Rel,Rv:l.Reg,fl,fv,pl:fl/d*(G*(1-x))**2/(2*s.rhol),pv:fv/d*(G*x)**2/(2*s.rhog),X:l.X,C:l.C,phL:l.phi2,pL:l.gradient/1e3};
 },
 steps:[
  {title:'card.tp.s.aH',sym:'aH',expr:'1/(1+(1-x)/x*rg/rl)',when:cardMixed},
  {title:'card.tp.s.aZ',sym:'aZ',expr:'1/(1+(1-x)/x*(rg/rl)^(2/3))',when:cardMixed},
  {title:'card.tp.s.SS',sym:'SS',expr:'0.4+0.6*((rl/rg+0.4*(1-x)/x)/(1+0.4*(1-x)/x))^0.5',when:cardMixed},
  {title:'card.tp.s.aS',sym:'aS',expr:'1/(1+(1-x)/x*rg/rl*SS)',when:cardMixed},
  {title:'card.tp.s.SC',sym:'SC',expr:'(1-x*(1-rl/rg))^0.5',when:cardMixed},
  {title:'card.tp.s.aC',sym:'aC',expr:'1/(1+(1-x)/x*rg/rl*SC)',when:cardMixed},
  {title:'card.tp.s.rm',sym:'rm',expr:'aS*rg+(1-aS)*rl',when:cardMixed},
  {title:'card.tp.s.ri',sym:'ri',expr:'1/(x^2/(aS*rg)+(1-x)^2/((1-aS)*rl))',when:cardMixed},
  {title:'card.tp.s.rh',sym:'rh',expr:'1/(x/rg+(1-x)/rl)'},
  {title:'card.tp.s.mh',sym:'mh',expr:'1/(x/mg+(1-x)/mu)'},
  {title:'card.tp.s.Rh',sym:'Rh',expr:'G*d/mh'},
  ...cardFriction('card.tp.s.fh','fh','Rh'),
  {title:'card.tp.s.pH',sym:'pH',expr:'fh/d*G^2/(2*rh)/1000'},
  {title:'card.tp.s.Rl',sym:'Rl',expr:'G*(1-x)*d/mu',when:cardMixed},
  {title:'card.tp.s.fl',sym:'fl',expr:'0.184*Rl^(-0.2)',when:x=>cardMixed(x)&&x.Rl>=2000},
  {title:'card.tp.s.fl',sym:'fl',expr:'64/Rl',when:x=>cardMixed(x)&&x.Rl<2000},
  {title:'card.tp.s.pl',sym:'pl',expr:'fl/d*(G*(1-x))^2/(2*rl)',when:cardMixed},
  {title:'card.tp.s.Rv',sym:'Rv',expr:'G*x*d/mg',when:cardMixed},
  {title:'card.tp.s.fv',sym:'fv',expr:'0.184*Rv^(-0.2)',when:x=>cardMixed(x)&&x.Rv>=2000},
  {title:'card.tp.s.fv',sym:'fv',expr:'64/Rv',when:x=>cardMixed(x)&&x.Rv<2000},
  {title:'card.tp.s.pv',sym:'pv',expr:'fv/d*(G*x)^2/(2*rg)',when:cardMixed},
  {title:'card.tp.s.X',sym:'X',expr:'(pl/pv)^0.5',when:cardMixed},
  {title:'card.tp.s.phL',sym:'phL',expr:'1+C/X+1/X^2',when:cardMixed},
  {title:'card.tp.s.pL',sym:'pL',expr:'phL*pl/1000',when:cardMixed},
  {title:'card.tp.s.Ro',sym:'Ro',expr:'G*d/mu'},...cardFriction('card.tp.s.fo','fo','Ro'),
  {title:'card.tp.s.Rg',sym:'Rg',expr:'G*d/mg'},...cardFriction('card.tp.s.fg','fg','Rg'),
  {title:'card.tp.s.E',sym:'E',expr:'(1-x)^2+x^2*rl*fg/(rg*fo)'},
  {title:'card.tp.s.F',sym:'F',expr:'x^0.78*(1-x)^0.224'},
  {title:'card.tp.s.mr',sym:'mr',expr:'mu/mg'},
  {title:'card.tp.s.H',sym:'H',expr:'(rl/rg)^0.91*mr^(-0.19)*(1-1/mr)^0.7'},
  {title:'card.tp.s.Fr',sym:'Fr',expr:'G^2/(9.80665*d*rh^2)'},
  {title:'card.tp.s.We',sym:'We',expr:'G^2*d/(rh*sg)'},
  {title:'card.tp.s.phF',sym:'phF',expr:'E+3.24*F*H/(Fr^0.0454*We^0.035)'},
  {title:'card.tp.s.pF',sym:'pF',expr:'phF*fo/d*G^2/(2*rl)/1000'}
 ],
 notes:['card.boil.n.liquid','card.tp.n.slip','card.tp.n.C','card.tp.n.colebrook'],
 limits:[{title:'card.tp.l.friedel',rows:[{sym:'mr',max:1000}],note:'card.tp.l.note'}],
 assumptions:['card.tp.a.density','card.tp.a.adiabatic','card.tp.a.accuracy'],
 sources:['card.tp.src.void','card.tp.src.hom','card.tp.src.LM','card.tp.src.friedel','card.src.if97']
};

const cardAbove=k=>x=>x[k]>0;
const CARD_CHF={
 symbols:{
  p:cardSym('p','ch.f.p','МПа'),G:cardSym('G','card.boil.G','кг/(м²·с)'),d:cardSym('d','ch.f.D','м'),x:cardSym('x','card.boil.x'),q:cardSym('q','card.boil.q','кВт/м²'),
  P:cardSym('P','card.chf.P','ch.u.bar'),g:cardSym('g','card.chf.g','ch.u.gcm2s'),D:cardSym('D','card.chf.D','ch.u.cm'),n:cardSym('n','card.chf.n'),F:cardSym('F','card.chf.F'),H:cardSym('H','card.chf.H'),
  q1:cardSym(['q','B1'],'ch.r.biasi1','кВт/м²'),q2:cardSym(['q','B2'],'ch.r.biasi2','кВт/м²'),qB:cardSym(['q','Biasi'],'ch.r.qchf','кВт/м²'),nB:cardSym(['n','Biasi'],'ch.r.dnbr'),
  qO:cardSym(['q','@gp'],'ch.r.okb','кВт/м²'),nO:cardSym(['n','@gp'],'ch.r.dnbrOkb'),
  f1:cardSym(['f','1'],'card.chf.f1'),f2:cardSym(['f','2'],'card.chf.f2'),f3:cardSym(['f','3'],'card.chf.f3'),f4:cardSym(['f','4'],'card.chf.f4'),qW:cardSym(['q','W-3'],'ch.r.w3','кВт/м²'),nW:cardSym(['n','W-3'],'ch.r.dnbrW3'),
  r:cardSym('r','card.cond.r','кДж/кг'),rl:cardSym(['ρ','l'],'card.boil.rl','кг/м³'),rg:cardSym(['ρ','g'],'card.boil.rg','кг/м³'),sg:cardSym('σ','card.boil.sg','Н/м'),qZ:cardSym(['q','Zuber'],'ch.r.zuber','кВт/м²')
 },
 values:v=>{
  const s=chSaturation(v.p),p=v.p,G=v.G,x=v.x,d=v.D/1e3,q=v.q,b=chBiasi({p,G,D:d,x}),o=chBezrukovAstakhov({p,G,x}).q/1e3,w=chW3({p,G,D:d,x,sat:s}).q/1e3,qB=b.q/1e3,ratio=a=>q>0&&a>0?a/q:undefined;
  return {p,G,d,x,q,P:10*p,g:G/10,D:100*d,n:100*d>=1?.4:.6,F:b.F,H:b.H,q1:b.q1/1e3,q2:b.q2/1e3,qB,nB:ratio(qB),qO:o,nO:ratio(o),f1:(2.022-.06238*p)+(.1722-.01427*p)*Math.exp((18.177-.5987*p)*x),f2:(.1484-1.596*x+.1729*x*Math.abs(x))*2.326*G+3271,f3:1.157-.869*x,f4:.2664+.8357*Math.exp(-124.1*d),qW:w,nW:ratio(w),r:s.hfg/1e3,rl:s.rhol,rg:s.rhog,sg:s.sigma,qZ:chZuber(s)/1e3};
 },
 steps:[
  {title:'card.chf.s.P',sym:'P',expr:'10*p'},{title:'card.chf.s.g',sym:'g',expr:'G/10'},{title:'card.chf.s.D',sym:'D',expr:'100*d'},
  {title:'card.chf.s.F',sym:'F',expr:'0.7249+0.099*P*exp(-(0.032*P))'},
  {title:'card.chf.s.H',sym:'H',expr:'-1.159+0.149*P*exp(-(0.019*P))+8.99*P/(10+P^2)'},
  {title:'card.chf.s.q1',sym:'q1',expr:'18830/(D^n*g^(1/6))*(F/g^(1/6)-x)'},
  {title:'card.chf.s.q2',sym:'q2',expr:'37800*H/(D^n*g^0.6)*(1-x)'},
  {title:'card.chf.s.qB',sym:'qB',expr:'max(q1,q2)',when:x=>x.qB>0&&x.G>=300},{title:'card.chf.s.qBlow',sym:'qB',expr:'q2',when:x=>x.qB>0&&x.G<300},
  {title:'card.chf.s.n',sym:'nB',expr:'qB/q',when:cardAbove('nB')},
  {title:'card.chf.s.qO',sym:'qO',expr:'795*(1-x)^(0.105*p-0.5)*G^(0.184-0.311*x)*(1-0.0185*p)',when:cardAbove('qO')},
  {title:'card.chf.s.n',sym:'nO',expr:'qO/q',when:cardAbove('nO')},
  {title:'card.chf.s.f1',sym:'f1',expr:'2.022-0.06238*p+(0.1722-0.01427*p)*exp((18.177-0.5987*p)*x)'},
  {title:'card.chf.s.f2',sym:'f2',expr:'(0.1484-1.596*x+0.1729*x*abs(x))*2.326*G+3271'},
  {title:'card.chf.s.f3',sym:'f3',expr:'1.157-0.869*x'},
  {title:'card.chf.s.f4',sym:'f4',expr:'0.2664+0.8357*exp(-(124.1*d))'},
  {title:'card.chf.s.qW',sym:'qW',expr:'f1*f2*f3*f4*0.8258',when:cardAbove('qW')},
  {title:'card.chf.s.n',sym:'nW',expr:'qW/q',when:cardAbove('nW')},
  {title:'card.chf.s.qZ',sym:'qZ',expr:'0.131*r*rg^0.5*(9.80665*sg*(rl-rg))^0.25'}
 ],
 notes:['card.chf.n.n','card.chf.n.zero','card.chf.n.margin'],
 limits:[
  {title:'card.chf.l.biasi',rows:[{sym:'p',min:CH_BIASI_RANGE.p[0],max:CH_BIASI_RANGE.p[1]},{sym:'G',min:CH_BIASI_RANGE.G[0],max:CH_BIASI_RANGE.G[1]},{sym:'d',min:CH_BIASI_RANGE.D[0],max:CH_BIASI_RANGE.D[1],scale:1e3,unit:'мм'}],note:'card.chf.l.biasiNote'},
  {title:'card.chf.l.okb',rows:[{sym:'p',min:CH_OKB_RANGE.p[0],max:CH_OKB_RANGE.p[1]},{sym:'G',min:CH_OKB_RANGE.G[0],max:CH_OKB_RANGE.G[1]},{sym:'x',min:CH_OKB_RANGE.x[0],max:CH_OKB_RANGE.x[1]}],note:'card.chf.l.okbNote'},
  {title:'card.chf.l.w3',rows:[{sym:'p',min:CH_W3_RANGE.p[0],max:CH_W3_RANGE.p[1]},{sym:'G',min:CH_W3_RANGE.G[0],max:CH_W3_RANGE.G[1]},{sym:'d',min:CH_W3_RANGE.D[0],max:CH_W3_RANGE.D[1],scale:1e3,unit:'мм'},{sym:'x',min:CH_W3_RANGE.x[0],max:CH_W3_RANGE.x[1]}]}
 ],
 assumptions:['card.chf.a.local','card.chf.a.w3','card.chf.a.zuber','card.chf.a.use'],
 sources:['card.chf.src.biasi','card.chf.src.okb','card.chf.src.w3','card.chf.src.zuber','card.src.if97']
};

// Shared part of the channel and the coupled fuel pin: geometry, heat balance, DNBR.
const CARD_CHANNEL_SYMBOLS={
 dr:cardSym(['d','@rod'],'ch.f.rodD','м'),S:cardSym('s','ch.f.pitch','м'),d:cardSym('d','ch.f.D','м'),A:cardSym('A','card.ch.A','м²'),P:cardSym('Π','card.ch.P','м'),dh:cardSym(['d','@hyd'],'ch.r.Dh','м'),
 G:cardSym('G','card.boil.G','кг/(м²·с)'),m:cardSym('m','ch.r.massFlow','кг/с'),qa:cardSym(['q','@mean'],'ch.f.qAvg','кВт/м²'),L:cardSym('L','ch.f.L','м'),Le:cardSym(['L','@eff'],'ch.f.Le','м'),Q:cardSym('Q','ch.r.power','кВт'),kz:cardSym(['k','z'],'ch.r.peaking'),qm:cardSym(['q','max'],'ch.r.qMax','кВт/м²'),
 hi:cardSym(['h','@in'],'card.ch.hi','кДж/кг'),ho:cardSym(['h','@out'],'card.ch.ho','кДж/кг'),hs:cardSym('h′','card.sg.hs','кДж/кг'),r:cardSym('r','card.cond.r','кДж/кг'),xo:cardSym(['x','@out'],'ch.r.xOut'),
 zm:cardSym(['z','@crit'],'ch.r.zMin','м'),q:cardSym(['q','@crit'],'card.ch.q','кВт/м²'),h:cardSym(['h','@crit'],'card.ch.h','кДж/кг'),x:cardSym(['x','@crit'],'card.ch.x'),qk:cardSym(['q','@chf'],'card.ch.qk','кВт/м²'),DN:cardSym('n','ch.r.minDNBR')
};
const cardCosine=x=>x.Le!=null;
const CARD_CHANNEL_STEPS=[
 {tube:true,title:'card.ch.s.Atube',sym:'A',expr:'pi*d^2/4',when:x=>x.geometry==='tube'},{title:'card.ch.s.Atri',sym:'A',expr:'3^0.5/2*S^2-pi*dr^2/4',when:x=>x.geometry==='triangular'},{title:'card.ch.s.Asq',sym:'A',expr:'S^2-pi*dr^2/4',when:x=>x.geometry==='square'},
 {tube:true,title:'card.ch.s.P',sym:'P',expr:'pi*d',when:x=>x.geometry==='tube'},{title:'card.ch.s.P',sym:'P',expr:'pi*dr',when:x=>x.geometry!=='tube'},
 {title:'card.ch.s.dh',sym:'dh',expr:'4*A/P',also:['мм',1e3]},{title:'card.ch.s.m',sym:'m',expr:'G*A'},{title:'card.ch.s.Q',sym:'Q',expr:'qa*P*L'},
 {title:'card.ch.s.kz',sym:'kz',expr:'pi*L/(2*Le*sin(pi*L/(2*Le)))',when:cardCosine},{title:'card.ch.s.qm',sym:'qm',expr:'kz*qa',when:cardCosine},
 {title:'card.ch.s.ho',sym:'ho',expr:'hi+Q/m'},{title:'card.ch.s.xo',sym:'xo',expr:'(ho-hs)/r'},
 {title:'card.ch.s.q',sym:'q',expr:'qm*cos(pi*(zm-L/2)/Le)',when:cardCosine},
 {title:'card.ch.s.h',sym:'h',expr:'hi+kz*qa*P*Le/(pi*m)*(sin(pi*(zm-L/2)/Le)+sin(pi*L/(2*Le)))',when:cardCosine},{title:'card.ch.s.h',sym:'h',expr:'hi+qa*P*zm/m',when:x=>!cardCosine(x)},
 {title:'card.ch.s.x',sym:'x',expr:'(h-hs)/r'},{title:'card.ch.s.DN',sym:'DN',expr:'qk/q'}
];
function cardChannelValues(r,o){
 const n=r.nodes.find(k=>k.z===r.zMin),rod=o.geometry!=='tube',out={geometry:o.geometry,chf:o.chfMethod,p:o.p,A:r.area,P:r.geometry.heatedPerimeter,dh:r.Dh,G:o.G,m:r.massFlow,qa:o.qAvg/1e3,L:o.L,Q:r.power/1e3,hi:r.nodes[0].h,ho:r.hout,hs:r.sat.hl/1e3,r:r.sat.hfg/1e3,xo:r.xOut,zm:r.zMin,q:n.q/1e3,h:n.h,x:n.xe,qk:n.qchf/1e3,DN:r.minDNBR};
 if(rod)Object.assign(out,{dr:o.rodD,S:o.pitch});else out.d=o.D;
 if(o.shape==='cosine')Object.assign(out,{Le:o.Le,kz:r.peaking,qm:r.qMax/1e3});
 return out;
}
const CARD_CHANNEL_LIMITS=[
 {title:'card.chf.l.biasi',when:x=>x.chf==='biasi',rows:[{sym:'p',min:CH_BIASI_RANGE.p[0],max:CH_BIASI_RANGE.p[1]},{sym:'G',min:CH_BIASI_RANGE.G[0],max:CH_BIASI_RANGE.G[1]},{sym:'dh',min:CH_BIASI_RANGE.D[0],max:CH_BIASI_RANGE.D[1],scale:1e3,unit:'мм'}],note:'card.chf.l.biasiNote'},
 {title:'card.chf.l.okb',when:x=>x.chf==='bezrukov-astakhov',rows:[{sym:'p',min:CH_OKB_RANGE.p[0],max:CH_OKB_RANGE.p[1]},{sym:'G',min:CH_OKB_RANGE.G[0],max:CH_OKB_RANGE.G[1]},{sym:'x',min:CH_OKB_RANGE.x[0],max:CH_OKB_RANGE.x[1]}],note:'card.chf.l.okbNote'},
 {title:'card.chf.l.w3',when:x=>x.chf==='w3',rows:[{sym:'p',min:CH_W3_RANGE.p[0],max:CH_W3_RANGE.p[1]},{sym:'G',min:CH_W3_RANGE.G[0],max:CH_W3_RANGE.G[1]},{sym:'dh',min:CH_W3_RANGE.D[0],max:CH_W3_RANGE.D[1],scale:1e3,unit:'мм'},{sym:'x',min:CH_W3_RANGE.x[0],max:CH_W3_RANGE.x[1]}]}
];
const cardPositive=v=>parseFloat(String(v??'0').replace(',','.'))>0;
const CARD_CHANNEL={
 symbols:{p:cardSym('p','ch.f.p','МПа'),...CARD_CHANNEL_SYMBOLS,
  zw:{...cardSym(['z','w'],'card.ch.zw','м'),info:true},qw:cardSym(['q','w'],'card.ch.qw','кВт/м²'),tb:cardSym(['t','@flow'],'card.ch.tb','°C'),aw:cardSym('α','card.ch.aw','кВт/(м²·K)'),ts:cardSym(['t','s'],'ch.r.Tsat','°C'),dT:cardSym(['Δt','s'],'card.ch.dT','K'),tw:cardSym(['t','w'],'ch.r.maxTw','°C'),
  zo:{...cardSym(['z','@osv'],'ch.r.zOsv','м'),info:true},qo:cardSym(['q','@osv'],'card.ch.qo','кВт/м²'),cp:cardSym(['c','pl'],'card.boil.cp','кДж/(кг·K)'),lam:cardSym(['λ','l'],'card.boil.lam','Вт/(м·K)'),Pe:cardSym('Pe','card.ch.Pe'),dS:cardSym(['Δt','@osv'],'card.ch.dS','K'),xd:cardSym(['x','@osv'],'card.ch.xd'),
  gf:cardSym(['p′','@fr'],'card.ch.gf','кПа/м'),pf:cardSym(['Δp','@fr'],'ch.r.dpFric','кПа'),r1:cardSym(['ρ','@mom','1'],'card.ch.r1','кг/м³'),r2:cardSym(['ρ','@mom','2'],'card.ch.r2','кг/м³'),pa:cardSym(['Δp','@acc'],'ch.r.dpAcc','кПа'),rm:cardSym(['ρ','@mean'],'card.ch.rm','кг/м³'),pg:cardSym(['Δp','@grav'],'ch.r.dpGrav','кПа'),
  N:cardSym('N','ch.f.gridCount'),K:cardSym('ζ','ch.f.gridK'),rs:cardSym(['ρ','@grid'],'card.ch.rs','кг/м³'),pd:cardSym(['Δp','@grid'],'ch.r.dpGrid','кПа'),pt:cardSym('Δp','ch.r.dpTotal','кПа')
 },
 values:v=>{
  const geometry=v.geometry||'tube',o={p:v.p,Tin:v.tin+CARD_K,G:v.G,D:v.D/1e3,geometry,rodD:v.rodD/1e3,pitch:v.pitch/1e3,L:v.L,Le:v.shape==='cosine'?v.Le:v.L,qAvg:v.qAvg*1e3,shape:v.shape,nodes:v.nodes,roughness:v.roughness/1e3,voidMethod:v.voidMethod,frictionMethod:v.frictionMethod,boilingMethod:v.boilingMethod,chfMethod:v.chfMethod||'biasi',subcooledVoid:v.subcooledVoid||'off',gridCount:v.gridCount??0,gridK:cardPositive(v.gridCount)?v.gridK:0};
  const r=chChannel(o),s=r.sat,first=r.nodes[0],last=r.nodes.at(-1),w=r.nodes.find(k=>k.Tw===r.maxTw),N=Math.round(o.gridCount);
  const out={...cardChannelValues(r,o),boiling:o.boilingMethod,ts:s.Tsat-CARD_K,gf:r.dpFric/o.L/1e3,pf:r.dpFric/1e3,r1:first.rhoMomentum,r2:last.rhoMomentum,pa:r.dpAcc/1e3,rm:r.dpGrav/(9.80665*o.L),pg:r.dpGrav/1e3,pt:r.dpTotal/1e3};
  out.pd=r.dpGrid/1e3;if(r.dpGrid>0)Object.assign(out,{N,K:o.gridK,rs:N*o.gridK*o.G**2/(2*r.dpGrid)});
  if(w){Object.assign(out,{zw:w.z,qw:w.q/1e3,tw:w.Tw-CARD_K,regime:w.regime});if(w.regime==='single')Object.assign(out,{tb:w.Tb-CARD_K,aw:w.q/1e3/(w.Tw-w.Tb)});else out.dT=w.Tw-s.Tsat;}
  const k=r.zOsv==null?null:r.nodes.find(k=>k.z===r.zOsv);
  if(k&&k.q>0){const Pe=o.G*r.Dh*s.cpl/s.kl,dS=Pe<=70000?k.q*r.Dh/(455*s.kl):k.q/(.0065*o.G*s.cpl);Object.assign(out,{zo:k.z,qo:k.q/1e3,cp:s.cpl/1e3,lam:s.kl,Pe,dS,xd:-s.cpl*dS/s.hfg});}
  return out;
 },
 steps:[...CARD_CHANNEL_STEPS,
  {title:'card.ch.s.JL',sym:'dT',expr:'25*(qw/1000)^0.25*exp(-(p/6.2))',when:x=>x.regime==='subcooled'&&x.boiling==='jens-lottes'},{title:'card.ch.s.Thom',sym:'dT',expr:'22.5*(qw/1000)^0.5*exp(-(p/8.7))',when:x=>x.regime==='subcooled'&&x.boiling==='thom'},
  {title:'card.ch.s.twBoil',sym:'tw',expr:'ts+dT',when:x=>x.dT!=null},{title:'card.ch.s.twLiq',sym:'tw',expr:'tb+qw/aw',when:x=>x.regime==='single'},
  {title:'card.ch.s.Pe',sym:'Pe',expr:'1000*G*dh*cp/lam',when:x=>x.zo!=null},{title:'card.ch.s.dSlow',sym:'dS',expr:'1000*qo*dh/(455*lam)',when:x=>x.zo!=null&&x.Pe<=70000},{title:'card.ch.s.dS',sym:'dS',expr:'qo/(0.0065*G*cp)',when:x=>x.zo!=null&&x.Pe>70000},{title:'card.ch.s.xd',sym:'xd',expr:'-cp*dS/r',when:x=>x.zo!=null},
  {title:'card.ch.s.pf',sym:'pf',expr:'gf*L'},{title:'card.ch.s.pa',sym:'pa',expr:'G^2*(1/r2-1/r1)/1000'},{title:'card.ch.s.pg',sym:'pg',expr:'rm*9.80665*L/1000'},{title:'card.ch.s.pd',sym:'pd',expr:'N*K*G^2/(2*rs)/1000',when:x=>x.N>0},{title:'card.ch.s.pt',sym:'pt',expr:'pf+pa+pg+pd'}
 ],
 notes:['card.ch.n.march','card.ch.n.chf','card.ch.n.wall','card.ch.n.osv','card.ch.n.mean'],
 limits:CARD_CHANNEL_LIMITS,
 assumptions:['card.ch.a.pressure','card.ch.a.single','card.ch.a.w3','card.ch.a.margin'],
 sources:['card.ch.src.cell','card.ch.src.chf','card.ch.src.wall','card.ch.src.osv','card.ch.src.fric','card.src.if97']
};

const CARD_ROD_SYMBOLS={
 ql:cardSym(['q','l'],'card.fr.ql','кВт/м'),dr:cardSym(['d','@rod'],'ch.f.rodD','м'),dc:cardSym(['d','@clad'],'card.fr.dc','м'),th:cardSym('δ','ch.f.cladThick','м'),dp:cardSym(['d','@pel'],'ch.f.dPellet','м'),d0:cardSym(['d','0'],'ch.f.dHole','м'),
 tco:cardSym(['t','@clad','@outer'],'ch.r.Tco','°C'),lc:cardSym(['λ','@clad'],'ch.r.kCladAvg','Вт/(м·K)'),tci:cardSym(['t','@clad','@inner'],'ch.r.Tci','°C'),hg:cardSym(['h','@gap'],'ch.f.gapH','кВт/(м²·K)'),tfo:cardSym(['t','@pel'],'ch.r.Tfo','°C'),B:cardSym('B','card.fr.B'),lf:cardSym(['λ','UO₂'],'ch.r.kFuelAvg','Вт/(м·K)'),tm:cardSym(['t','max'],'ch.r.Tmax','°C'),mm:cardSym('Δt','ch.r.meltingMargin','K')
};
const cardHole=x=>x.d0>0;
const CARD_ROD_STEPS=[
 {title:'card.fr.s.dc',sym:'dc',expr:'dr-2*th',also:['мм',1e3]},
 {title:'card.fr.s.tci',sym:'tci',expr:'tco+1000*ql/(2*pi*lc)*ln(dr/dc)'},
 {title:'card.fr.s.tfo',sym:'tfo',expr:'tci+ql/(pi*dp*hg)'},
 {title:'card.fr.s.B',sym:'B',expr:'1-2*d0^2*ln(dp/d0)/(dp^2-d0^2)',when:cardHole},
 {title:'card.fr.s.tm',sym:'tm',expr:'tfo+1000*ql/(4*pi*lf)*B',when:cardHole},{title:'card.fr.s.tmSolid',sym:'tm',expr:'tfo+1000*ql/(4*pi*lf)',when:x=>!cardHole(x)},
 {title:'card.fr.s.mm',sym:'mm',expr:'2846.85-tm'}
];
const cardRodValues=(r,o)=>({ql:r.qLinear/1e3,dr:o.dOut,dc:2*r.rCi,th:o.cladThickness,dp:o.dPellet,d0:o.dHole,hg:o.gapH/1e3,tco:r.Tco-CARD_K,lc:r.kCladAvg,tci:r.Tci-CARD_K,tfo:r.Tfo-CARD_K,...(o.dHole>0?{B:1-r.holeReduction}:{}),lf:r.kFuelAvg,tm:r.Tmax-CARD_K,mm:r.meltingMargin});
const CARD_ROD_LIMITS=[{title:'card.fr.l.title',rows:[{sym:'tci',max:1150-CARD_K},{sym:'tm',max:CH_UO2_TMELT-CARD_K}],note:'card.fr.l.note'}];
const CARD_FUEL_ROD={
 symbols:{tf:cardSym(['t','@flow'],'ch.f.tf','°C'),h:cardSym('α','ch.f.hCoolant','кВт/(м²·K)'),q:cardSym('q','ch.r.qFluxOuter','кВт/м²'),qv:cardSym(['q','v'],'ch.r.qVol','ch.u.mwm3'),...CARD_ROD_SYMBOLS},
 values:v=>{
  const o={qLinear:v.qLinear*1e3,Tf:v.tf+CARD_K,hCoolant:v.hCoolant*1e3,dOut:v.rodD/1e3,cladThickness:v.cladThick/1e3,gapH:v.gapH*1e3,dPellet:v.dPellet/1e3,dHole:v.dHole/1e3,cladMaterial:v.cladMat,densityTD:v.densityTD/100},r=chFuelRod(o);
  return {...cardRodValues(r,o),tf:v.tf,h:v.hCoolant,q:r.qFluxOuter/1e3,qv:r.qVol/1e6};
 },
 steps:[
  {title:'card.fr.s.q',sym:'q',expr:'ql/(pi*dr)'},{title:'card.fr.s.qv',sym:'qv',expr:'4*ql/(pi*(dp^2-d0^2))/1000'},{title:'card.fr.s.tco',sym:'tco',expr:'tf+q/h'},...CARD_ROD_STEPS
 ],
 notes:['card.fr.n.mean','card.fr.n.clad','card.fr.n.fuel'],
 limits:CARD_ROD_LIMITS,
 assumptions:['card.fr.a.fresh','card.fr.a.gap','card.fr.a.axial'],
 sources:['card.fr.src.fink','card.fr.src.iaea','card.fr.src.tk']
};
const CARD_COUPLED_PIN={
 symbols:{p:cardSym('p','ch.f.p','МПа'),...Object.fromEntries(Object.entries(CARD_CHANNEL_SYMBOLS).filter(([k])=>k!=='d')),
  zf:cardSym(['z','max'],'ch.r.zMaxTfuel','м'),hf:cardSym(['h','max'],'card.cp.hf','кДж/кг'),tb:cardSym(['t','@flow'],'card.cp.tb','°C'),aw:cardSym('α','card.ch.aw','кВт/(м²·K)'),ts:cardSym(['t','s'],'ch.r.Tsat','°C'),dT:cardSym(['Δt','s'],'card.cp.dT','K'),...CARD_ROD_SYMBOLS},
 functions:{tph:{m:['t'],run:(h,p)=>calculate('ph',p,h).state.T-CARD_K}},
 values:v=>{
  const geometry=v.pinGeom||'triangular',o={geometry,p:v.pinP,Tin:v.pinTin+CARD_K,G:v.pinG,rodD:v.rodD/1e3,pitch:v.pitch/1e3,L:v.pinL,Le:v.shape==='cosine'?v.pinLe:v.pinL,qAvg:v.pinQavg*1e3,shape:v.shape,nodes:v.nodes,voidMethod:v.voidMethod,frictionMethod:v.frictionMethod,boilingMethod:v.boilingMethod,chfMethod:v.chfMethod||'biasi',subcooledVoid:v.subcooledVoid||'off',gridCount:v.gridCount??0,gridK:cardPositive(v.gridCount)?v.gridK:0,cladThickness:v.cladThick/1e3,gapH:v.gapH*1e3,dPellet:v.dPellet/1e3,dHole:v.dHole/1e3,cladMaterial:v.cladMat,densityTD:v.densityTD/100};
  const r=chCoupledPin(o),out=cardChannelValues(r,o),n=r.nodes.find(k=>k.z===r.zMaxTfuel);if(!n)return out;
  const rod={...o,dOut:o.rodD},q=chRadialFromTco({...rod,qLinear:n.qLinear,Tco:n.Tco,nodes:4});
  return {...out,...cardRodValues(q,rod),boiling:o.boilingMethod,regime:n.regime,zf:n.z,hf:n.h,ts:r.sat.Tsat-CARD_K,...(n.regime==='single'?{tb:n.Tb-CARD_K,aw:n.q/1e3/(n.Tw-n.Tb)}:{dT:n.Tw-r.sat.Tsat})};
 },
 steps:[...CARD_CHANNEL_STEPS.filter(s=>!s.tube),
  {title:'card.cp.s.ql',sym:'ql',expr:'kz*qa*pi*dr*cos(pi*(zf-L/2)/Le)',when:cardCosine},{title:'card.cp.s.ql',sym:'ql',expr:'qa*pi*dr',when:x=>!cardCosine(x)},
  {title:'card.cp.s.hf',sym:'hf',expr:'hi+kz*qa*P*Le/(pi*m)*(sin(pi*(zf-L/2)/Le)+sin(pi*L/(2*Le)))',when:cardCosine},{title:'card.cp.s.hf',sym:'hf',expr:'hi+qa*P*zf/m',when:x=>!cardCosine(x)},
  {title:'card.cp.s.tb',sym:'tb',expr:'tph(hf,p)',when:x=>x.regime==='single'},{title:'card.cp.s.tcoLiq',sym:'tco',expr:'tb+ql/(pi*dr*aw)',when:x=>x.regime==='single'},
  {title:'card.ch.s.JL',sym:'dT',expr:'25*(ql/(1000*pi*dr))^0.25*exp(-(p/6.2))',when:x=>x.regime==='subcooled'&&x.boiling==='jens-lottes'},{title:'card.ch.s.Thom',sym:'dT',expr:'22.5*(ql/(1000*pi*dr))^0.5*exp(-(p/8.7))',when:x=>x.regime==='subcooled'&&x.boiling==='thom'},
  {title:'card.cp.s.tcoBoil',sym:'tco',expr:'ts+dT',when:x=>x.dT!=null},...CARD_ROD_STEPS],
 notes:['card.ch.n.march','card.cp.n.sections','card.ch.n.chf','card.ch.n.wall','card.fr.n.mean','card.fr.n.clad','card.fr.n.fuel'],
 limits:[...CARD_CHANNEL_LIMITS,...CARD_ROD_LIMITS],
 assumptions:['card.ch.a.pressure','card.ch.a.single','card.cp.a.axial','card.fr.a.fresh','card.fr.a.gap'],
 sources:['card.ch.src.cell','card.ch.src.chf','card.ch.src.wall','card.fr.src.fink','card.fr.src.iaea','card.src.if97']
};

const cardSubcooled=x=>x.x0==null,cardWetInlet=x=>x.x0!=null;
const CARD_CRITICAL_FLOW={
 symbols:{
  p0:cardSym(['p','0'],'ch.f.cfP0','МПа'),h0:cardSym(['h','0'],'ch.r.h0','кДж/кг'),s0:cardSym(['s','0'],'ch.r.s0','кДж/(кг·K)'),A:cardSym('A','card.cf.A','м²'),
  pH:cardSym(['p','HEM'],'ch.r.hemP','МПа'),hH:cardSym(['h','HEM'],'card.cf.h','кДж/кг'),vH:cardSym(['v','HEM'],'card.cf.v','м³/кг'),GH:cardSym(['G','HEM'],'ch.r.hemG','кг/(м²·с)'),mH:cardSym(['m','HEM'],'ch.r.hemM','кг/с'),
  pM:cardSym(['p','M'],'ch.r.moodyP','МПа'),hM:cardSym(['h','M'],'card.cf.h','кДж/кг'),vM:cardSym(['v','M'],'card.cf.v','м³/кг'),xM:cardSym(['x','M'],'card.cf.xM'),vl:cardSym('v′','card.cf.vl','м³/кг'),vg:cardSym('v″','card.cf.vg','м³/кг'),S:cardSym('S','ch.r.moodySlip'),GM:cardSym(['G','M'],'ch.r.moodyG','кг/(м²·с)'),mM:cardSym(['m','M'],'ch.r.moodyM','кг/с'),
  pF:cardSym(['p','HF'],'ch.r.hfP','МПа'),v0:cardSym(['v','0'],'card.cf.v0','м³/кг'),sl:cardSym('s′','card.cf.sl','кДж/(кг·K)'),sg:cardSym('s″','card.cf.sg','кДж/(кг·K)'),xE:cardSym(['x','@eq'],'card.cf.xE'),N:cardSym('N','ch.r.hfN'),
  x0:cardSym(['x','0'],'ch.f.cfX0'),wl:cardSym(['v′','0'],'card.cf.wl','м³/кг'),wg:cardSym(['v″','0'],'card.cf.wg','м³/кг'),g:cardSym('γ','card.cf.g'),vt:cardSym(['v″','HF'],'card.cf.vt','м³/кг'),vx:cardSym(['v','HF'],'card.cf.vx','м³/кг'),
  GF:cardSym(['G','HF'],'ch.r.hfG','кг/(м²·с)'),mF:cardSym(['m','HF'],'ch.r.hfM','кг/с')
 },
 functions:{hs:{m:['h'],run:(p,s)=>calculate('ps',p,s).state.h},vs:{m:['v'],run:(p,s)=>calculate('ps',p,s).state.v},xs:{m:['x'],run:(p,s)=>calculate('ps',p,s).state.x}},
 values:v=>{
  const wet=v.cfInlet==='two-phase',r=chCriticalFlow({inletKind:wet?'two-phase':'subcooled',p0:v.cfP0,T0:v.cfT0+CARD_K,x0:v.cfX0,area:v.cfArea/1e4}),at=p=>calculate('ps',p,r.st0.s).state,H=at(r.hem.pCrit),M=at(r.moody.pCrit),F=r.henryFauske,{l,g}=chSatDerivs(F.pCrit);
  const out={p0:v.cfP0,h0:r.st0.h,s0:r.st0.s,A:r.area,pH:r.hem.pCrit,hH:H.h,vH:H.v,GH:r.hem.G,pM:r.moody.pCrit,hM:M.h,GM:r.moody.G,pF:F.pCrit,sl:l.s,sg:g.s,xE:F.xE,N:F.N,GF:F.G};
  if(r.area>0)Object.assign(out,{mH:r.mHem,mM:r.mMoody,mF:r.mHf});
  if(M.x>0&&M.x<1)Object.assign(out,{xM:M.x,vl:calculate('px',M.p,0).state.v,vg:calculate('px',M.p,1).state.v,S:r.moody.slip});else out.vM=M.v;
  if(!wet||v.cfX0===0)return {...out,v0:r.st0.v};
  const a=cardSatState(v.cfP0,0),b=cardSatState(v.cfP0,1),gamma=Math.max(1.05,Math.min(1.4,b.isentropic||1.3)),vt=b.v*(v.cfP0/F.pCrit)**(1/gamma);
  return {...out,x0:v.cfX0,wl:a.v,wg:b.v,g:gamma,vt,vx:(1-v.cfX0)*a.v+v.cfX0*vt};
 },
 steps:[
  {title:'card.cf.s.hH',sym:'hH',expr:'hs(pH,s0)'},{title:'card.cf.s.vH',sym:'vH',expr:'vs(pH,s0)'},{title:'card.cf.s.GH',sym:'GH',expr:'(2000*(h0-hH))^0.5/vH'},{title:'card.cf.s.m',sym:'mH',expr:'GH*A',when:x=>x.mH!=null},
  {title:'card.cf.s.hH',sym:'hM',expr:'hs(pM,s0)'},
  {title:'card.cf.s.xM',sym:'xM',expr:'xs(pM,s0)',when:x=>x.S!=null},{title:'card.cf.s.S',sym:'S',expr:'(vg/vl)^(1/3)',when:x=>x.S!=null},{title:'card.cf.s.GM',sym:'GM',expr:'(2000*(h0-hM))^0.5/((xM*vg+(1-xM)*vl*S)*(xM+(1-xM)/S^2)^0.5)',when:x=>x.S!=null},
  {title:'card.cf.s.vH',sym:'vM',expr:'vs(pM,s0)',when:x=>x.S==null},{title:'card.cf.s.GMliq',sym:'GM',expr:'(2000*(h0-hM))^0.5/vM',when:x=>x.S==null},{title:'card.cf.s.m',sym:'mM',expr:'GM*A',when:x=>x.mM!=null},
  {title:'card.cf.s.xE',sym:'xE',expr:'max((s0-sl)/(sg-sl),0)'},{title:'card.cf.s.N',sym:'N',expr:'min(1,xE/0.14)'},
  {title:'card.cf.s.GF',sym:'GF',expr:'(2*10^6*(p0-pF)/v0)^0.5',when:cardSubcooled},
  {title:'card.cf.s.vt',sym:'vt',expr:'wg*(p0/pF)^(1/g)',when:cardWetInlet},{title:'card.cf.s.vx',sym:'vx',expr:'(1-x0)*wl+x0*vt',when:cardWetInlet},{title:'card.cf.s.GFwet',sym:'GF',expr:'(2*10^6*((1-x0)*wl*(p0-pF)+x0*g/(g-1)*(p0*wg-pF*vt)))^0.5/vx',when:cardWetInlet},
  {title:'card.cf.s.m',sym:'mF',expr:'GF*A',when:x=>x.mF!=null}
 ],
 notes:['card.cf.n.search','card.cf.n.hf','card.cf.n.choice'],
 assumptions:['card.cf.a.friction','card.cf.a.length','card.cf.a.cd'],
 sources:['card.cf.src.hem','card.cf.src.moody','card.cf.src.hf','card.cf.src.length','card.src.if97']
};
const cardSatState=(p,x)=>calculate('px',p,x).state;
export const CARDS_CHANNEL={'two-phase':CARD_TWO_PHASE,chf:CARD_CHF,channel:CARD_CHANNEL,'fuel-rod':CARD_FUEL_ROD,'coupled-pin':CARD_COUPLED_PIN,'critical-flow':CARD_CRITICAL_FLOW};
