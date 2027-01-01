// Two-phase thermal hydraulics of a heated channel (reactor coolant channel,
// boiler or steam-generator tube). Saturation properties come from the IF97
// engine at the system pressure; SI units: p MPa, T K, G kg/(m²·s), D and z m,
// q W/m², h J/kg inside the formulas.
//
// Sources (formulas follow the cited originals; the open-source fluids 1.3.1 and
// ht 1.2.0 implementations were used as numerical cross-checks in the tests):
//  - Void fraction: homogeneous; Zivi S.M., J. Heat Transfer 86 (1964) 247;
//    Smith S.L., Proc. IMechE 184 (1969) 647, K = 0.4; Chisholm D., Int. J. Heat
//    Mass Transfer 16 (1973) 347, S = sqrt(1 − x(1 − ρl/ρg)).
//  - Frictional pressure gradient: homogeneous model with McAdams mixture
//    viscosity 1/μ = x/μg + (1 − x)/μl; Lockhart R.W., Martinelli R.C., Chem.
//    Eng. Prog. 45 (1949) 39 with Chisholm's C = 5/10/12/20 and Blasius f;
//    Friedel L., European Two-Phase Flow Group Meeting, Ispra (1979), paper E2.
//  - Heat transfer: Dittus F.W., Boelter L.M.K. (1930), Nu = 0.023 Re^0.8 Pr^0.4;
//    Chen J.C., Ind. Eng. Chem. Process Des. Dev. 5 (1966) 322 with Edelstein's
//    fits for F and S and the Forster–Zuber nucleate term (AIChE J. 1 (1955) 531);
//    Jens W.H., Lottes P.A., ANL-4627 (1951): ΔTsat = 25 q^0.25 exp(−p/6.2);
//    Thom J.R.S. et al., Proc. IMechE 180 (1965): ΔTsat = 22.5 q^0.5 exp(−p/8.7),
//    q in MW/m², p in MPa, ΔT in K (Todreas & Kazimi, Nuclear Systems I, ch. 12).
//  - Critical heat flux: Biasi L. et al., Energia Nucleare 14 (1967) 530, in the
//    form used by RELAP5 and TRACE; Zuber N., AECU-4439 (1959) pool CHF, K = 0.131
//    (Kutateladze–Zuber; 0.149 per Lienhard–Dhir is an option); Bezrukov Yu.A.,
//    Astakhov V.I. et al. (OKB Gidropress, 1976), Teploenergetika 23(2) 80–82, for
//    VVER hexagonal rod bundles; Tong L.S. (1967), W-3 uniform-flux correlation in
//    SI units (Todreas & Kazimi, Nuclear Systems I, ch. 13).
//  - Subcooled boiling OSV/NVG & true quality: Saha P., Zuber N. (1974), Proc. 5th
//    Int. Heat Transfer Conf. B4.7; Levy S. (1967), Int. J. Heat Mass Transfer 10, 951.
//  - Fuel rod conduction: Fink J.K. (2000), J. Nucl. Mater. 279, 1–18;
//    IAEA-TECDOC-1496 (2006) UO₂ (95% TD, Maxwell–Eucken porosity scaling),
//    Zr-1%Nb (E110) and Zircaloy-4 (MATPRO) thermal conductivities.
//  - Two-phase critical (choked) flow: Homogeneous Equilibrium Model (HEM),
//    Moody F.J. (1965), J. Heat Transfer 87, 134–142, S = (vg/vl)^(1/3),
//    and Henry R.E., Fauske H.K. (1971), J. Heat Transfer 93, 179–187.
import {calculate} from './engine.js';

const CH_G=9.80665;
// Darcy factor: laminar 64/Re below Re = 2040, Colebrook–White above (as fluids'
// friction_factor; no separate transition model).
export function chDarcy(Re,eD=0){
 if(!(Re>0))throw Error('ch.error.massFlux');
 if(Re<2040)return 64/Re;
 const residual=y=>y+2*Math.log10(eD/3.7+2.51*y/Re);let lo=1e-8,hi=1000;
 for(let i=0;i<100;i++){const mid=(lo+hi)/2;if(residual(mid)>0)hi=mid;else lo=mid;}
 return 1/((lo+hi)/2)**2;
}
export const CH_VOID_METHODS=['homogeneous','zivi','smith','chisholm'];
export const CH_FRICTION_METHODS=['homogeneous','lockhart-martinelli','friedel'];
export const CH_BOILING_METHODS=['jens-lottes','thom'];
export const CH_GEOMETRIES=['tube','triangular','square'];
export const CH_CHF_METHODS=['biasi','bezrukov-astakhov','w3'];
export const CH_SUBCOOLED_METHODS=['off','saha-zuber-levy'];
export const CH_CLAD_MATERIALS=['e110','zry4'];
export const CH_UO2_TMELT=3120;
export const CH_CF_INLETS=['subcooled','two-phase'];

function chFinite(name,value,positive=true){
 if(!Number.isFinite(value)||(positive&&value<=0))throw Error('ch.error.'+name);
 return value;
}

// Saturated liquid and vapor at pressure p (MPa). SI units: J/kg, W/(m·K), Pa·s, N/m.
export function chSaturation(p){
 chFinite('pressure',p);
 if(p>=22.064)throw Error('ch.error.supercritical');
 const l=calculate('px',p,0).state,g=calculate('px',p,1).state;
 return {p,Tsat:l.T,rhol:l.rho,rhog:g.rho,hl:l.h*1e3,hg:g.h*1e3,hfg:(g.h-l.h)*1e3,mul:l.mu,mug:g.mu,kl:l.lambda,kg:g.lambda,cpl:l.cp*1e3,cpg:g.cp*1e3,sigma:l.sigma,Prl:l.mu*l.cp*1e3/l.lambda};
}

export function chVoidFraction(method,x,sat){
 if(x<=0)return 0;if(x>=1)return 1;
 const r=sat.rhog/sat.rhol,xr=(1-x)/x;
 if(method==='homogeneous')return 1/(1+xr*r);
 if(method==='zivi')return 1/(1+xr*r**(2/3));
 if(method==='smith'){const K=.4,root=Math.sqrt((1/r+K*xr)/(1+K*xr));return 1/(1+xr*r*(K+(1-K)*root));}
 if(method==='chisholm'){const S=Math.sqrt(1-x*(1-sat.rhol/sat.rhog));return 1/(1+xr*r*S);}
 throw Error('ch.error.method');
}

// Mixture density from void fraction (used for gravity) and the momentum density
// 1/ρ' = x²/(αρg) + (1−x)²/((1−α)ρl) (used for acceleration).
export function chDensities(alpha,x,sat){
 const mixture=alpha*sat.rhog+(1-alpha)*sat.rhol;
 const momentum=x<=0?sat.rhol:x>=1?sat.rhog:1/(x*x/(alpha*sat.rhog)+(1-x)**2/((1-alpha)*sat.rhol));
 return {mixture,momentum};
}

// Frictional pressure gradient, Pa/m, for mass flux G in a tube of diameter D.
export function chFrictionGradient(method,{G,x,D,roughness=0,sat}){
 chFinite('massFlux',G);chFinite('diameter',D);
 const {rhol,rhog,mul,mug,sigma}=sat;
 if(method==='homogeneous'){
  const rho=1/(x/rhog+(1-x)/rhol),mu=1/(x/mug+(1-x)/mul),Re=G*D/mu,f=chDarcy(Re,roughness/D);
  return {gradient:f/D*G*G/(2*rho),Re,f};
 }
 if(method==='lockhart-martinelli'){
  const blasius=Re=>Re<2000?64/Re:.184*Re**-.2;
  const Gl=G*(1-x),Gg=G*x,Rel=Gl*D/mul,Reg=Gg*D/mug;
  const dPl=Gl>0?blasius(Rel)/D*Gl*Gl/(2*rhol):0,dPg=Gg>0?blasius(Reg)/D*Gg*Gg/(2*rhog):0;
  if(x<=0)return {gradient:dPl,X:Infinity,phi2:1};
  if(x>=1)return {gradient:dPg,X:0,phi2:null};
  const C=Rel<2000?(Reg<2000?5:12):(Reg<2000?10:20),X=Math.sqrt(dPl/dPg),phi2=1+C/X+1/(X*X);
  return {gradient:dPl*phi2,X,C,phi2,Rel,Reg};
 }
 if(method==='friedel'){
  const Relo=G*D/mul,Rego=G*D/mug,flo=chDarcy(Relo,roughness/D),fgo=chDarcy(Rego,roughness/D);
  const dPlo=flo/D*G*G/(2*rhol);
  const F=x**.78*(1-x)**.224,H=(rhol/rhog)**.91*(mug/mul)**.19*(1-mug/mul)**.7,E=(1-x)**2+x*x*rhol*fgo/(rhog*flo);
  const rhoH=1/(x/rhog+(1-x)/rhol),v=G/rhoH,Fr=v*v/(CH_G*D),We=v*v*D*rhoH/sigma;
  const phi2=E+3.24*F*H/(Fr**.0454*We**.035);
  return {gradient:phi2*dPlo,phi2,Fr,We};
 }
 throw Error('ch.error.method');
}

// Single-phase liquid heat transfer coefficient, W/(m²·K).
export function chDittusBoelter({G,D,mu,k,Pr}){const Re=G*D/mu;return {h:.023*Re**.8*Pr**.4*k/D,Re};}

// Wall superheat in subcooled/nucleate boiling, K; q in W/m², p in MPa.
export function chWallSuperheat(method,q,p){
 const qm=q/1e6;
 if(method==='jens-lottes')return 25*qm**.25*Math.exp(-p/6.2);
 if(method==='thom')return 22.5*qm**.5*Math.exp(-p/8.7);
 throw Error('ch.error.method');
}

// Chen flow-boiling coefficient (Edelstein fits) at wall superheat Te; with
// heat flux q instead, the superheat is solved from q = h(Te)·Te.
export function chChen({G,x,D,sat,Te,q}){
 const {rhol,rhog,mul,mug,kl,cpl,hfg,sigma,Tsat,p}=sat;
 const Rel=G*(1-x)*D/mul,hl=.023*Rel**.8*sat.Prl**.4*kl/D;
 const Xtt=((1-x)/x)**.9*(rhog/rhol)**.5*(mul/mug)**.1,F=(1+Xtt**-.5)**1.78,S=.9622-.5822*Math.atan(Rel*F**1.25/61800);
 const group=.00122*kl**.79*cpl**.45*rhol**.49/sigma**.5/mul**.29/hfg**.24/rhog**.24;
 const dPAt=t=>Math.max(t>0?(calculate('tx',Math.min(Tsat+t,647.095),0).state.p-p)*1e6:0,0),hFZAt=t=>group*t**.24*dPAt(t)**.75;
 const hAt=t=>hFZAt(t)*S+hl*F;
 if(Te==null){
  chFinite('heatFlux',q);let lo=1e-6,hi=1;while(hAt(hi)*hi<q&&hi<200)hi*=2;
  if(hAt(hi)*hi<q)throw Error('ch.error.chen');
  for(let i=0;i<80;i++){const mid=(lo+hi)/2;if(hAt(mid)*mid<q)lo=mid;else hi=mid;}
  Te=(lo+hi)/2;
 }
 return {h:hAt(Te),Te,F,S,Xtt,hl,Rel,hFZ:hFZAt(Te),dPsat:dPAt(Te)};
}

// Biasi CHF, W/m². Original units: D cm, G g/(cm²·s), p bar, q W/cm².
export const CH_BIASI_RANGE={p:[.27,14],G:[100,6000],D:[.003,.0375]};
export function chBiasi({p,G,D,x}){
 chFinite('pressure',p);chFinite('massFlux',G);chFinite('diameter',D);
 const P=p*10,Gc=G/10,Dc=D*100,n=Dc>=1?.4:.6;
 const F=.7249+.099*P*Math.exp(-.032*P),H=-1.159+.149*P*Math.exp(-.019*P)+8.99*P/(10+P*P);
 const q1=1.883e3/(Dc**n*Gc**(1/6))*(F/Gc**(1/6)-x),q2=3.78e3*H/(Dc**n*Gc**.6)*(1-x);
 const q=(G<300?q2:Math.max(q1,q2))*1e4;
 const notes=[];
 if(p<CH_BIASI_RANGE.p[0]||p>CH_BIASI_RANGE.p[1])notes.push('ch.note.biasiPressure');
 if(G<CH_BIASI_RANGE.G[0]||G>CH_BIASI_RANGE.G[1])notes.push('ch.note.biasiMassFlux');
 if(D<CH_BIASI_RANGE.D[0]||D>CH_BIASI_RANGE.D[1])notes.push('ch.note.biasiDiameter');
 if(x<0)notes.push('ch.note.biasiSubcooled');
 return {q:Math.max(q,0),q1:q1*1e4,q2:q2*1e4,F,H,notes};
}

// Pool-boiling CHF on a large horizontal surface, W/m².
export function chZuber(sat,K=.131){return K*sat.hfg*Math.sqrt(sat.rhog)*(CH_G*sat.sigma*(sat.rhol-sat.rhog))**.25;}

// Axial heat-flux shape: uniform, or chopped cosine q(z) = qmax·cos(π(z − L/2)/Le)
// with extrapolated length Le ≥ L. Returns the peak-to-average ratio as well.
export function chHeatFluxShape(shape,L,Le){
 if(shape==='uniform')return {f:()=>1,average:()=>1,peaking:1};
 chFinite('length',L);if(!(Le>=L))throw Error('ch.error.extrapolated');
 const a=Math.PI/Le,mean=2*Math.sin(a*L/2)/(a*L);
 return {f:z=>Math.cos(a*(z-L/2)),average:(z1,z2)=>(Math.sin(a*(z2-L/2))-Math.sin(a*(z1-L/2)))/(a*(z2-z1)),peaking:1/mean};
}

// Rod-bundle unit-cell geometry (per one heated rod) or round tube.
export function chBundleGeometry({geometry='tube',D,pitch,rodD}={}){
 if(geometry==='tube'){
  chFinite('diameter',D);
  return {geometry:'tube',Dh:D,area:Math.PI*D*D/4,perimeter:Math.PI*D,heatedPerimeter:Math.PI*D,pitchRatio:null};
 }
 if(geometry==='triangular'||geometry==='square'){
  chFinite('diameter',rodD);chFinite('pitch',pitch);
  if(!(pitch>rodD))throw Error('ch.error.pitch');
  const cellArea=geometry==='triangular'?Math.sqrt(3)/2*pitch*pitch:pitch*pitch;
  const area=cellArea-Math.PI*rodD*rodD/4,perimeter=Math.PI*rodD;
  return {geometry,Dh:4*area/perimeter,area,perimeter,heatedPerimeter:perimeter,pitchRatio:pitch/rodD};
 }
 throw Error('ch.error.method');
}

// OKB Gidropress / Bezrukov–Astakhov (1976) bundle CHF for VVER hexagonal lattices, W/m².
// Original formula yields MW/m² with p in MPa, G in kg/(m²·s), x = equilibrium quality.
export const CH_OKB_RANGE={p:[7.45,16.7],G:[700,3800],x:[-.07,.4]};
export function chBezrukovAstakhov({p,G,x}){
 chFinite('pressure',p);chFinite('massFlux',G);
 if(!Number.isFinite(x))throw Error('ch.error.quality');
 const pTerm=1-.0185*p;
 let q=0;
 if(x<1&&pTerm>0){
  const qRaw=.795*Math.pow(1-x,.105*p-.5)*Math.pow(G,.184-.311*x)*pTerm*1e6;
  q=Number.isFinite(qRaw)&&qRaw>0?qRaw:0;
 }
 const notes=[];
 if(p<CH_OKB_RANGE.p[0]||p>CH_OKB_RANGE.p[1])notes.push('ch.note.okbPressure');
 if(G<CH_OKB_RANGE.G[0]||G>CH_OKB_RANGE.G[1])notes.push('ch.note.okbMassFlux');
 if(x<CH_OKB_RANGE.x[0]||x>CH_OKB_RANGE.x[1])notes.push('ch.note.okbQuality');
 return {q,notes};
}

// Westinghouse W-3 (Tong, 1967) uniform-flux CHF in SI units, W/m².
// p in MPa, G in kg/(m²·s), D in m, x = equilibrium quality, hin in J/kg.
export const CH_W3_RANGE={p:[5.5,16],G:[1356,6780],D:[.005,.018],x:[-.15,.15]};
export function chW3({p,G,D,x,hin,sat}){
 chFinite('pressure',p);chFinite('massFlux',G);chFinite('diameter',D);
 if(!Number.isFinite(x))throw Error('ch.error.quality');
 const s=sat||chSaturation(p),hasHin=Number.isFinite(hin),dHsub=hasHin?Math.max((s.hl-hin)/1e3,0):0;
 const f1=(2.022-.06238*p)+(.1722-.01427*p)*Math.exp((18.177-.5987*p)*x);
 const f2=(.1484-1.596*x+.1729*x*Math.abs(x))*2.326*G+3271;
 const f3=1.157-.869*x;
 const f4=.2664+.8357*Math.exp(-124.1*D);
 const f5=.8258+.0003413*dHsub;
 let q=0;
 if(f1>0&&f2>0&&f3>0){
  const qRaw=f1*f2*f3*f4*f5*1e3;
  q=Number.isFinite(qRaw)&&qRaw>0?qRaw:0;
 }
 const notes=[];
 if(p<CH_W3_RANGE.p[0]||p>CH_W3_RANGE.p[1])notes.push('ch.note.w3Pressure');
 if(G<CH_W3_RANGE.G[0]||G>CH_W3_RANGE.G[1])notes.push('ch.note.w3MassFlux');
 if(D<CH_W3_RANGE.D[0]||D>CH_W3_RANGE.D[1])notes.push('ch.note.w3Diameter');
 if(x<CH_W3_RANGE.x[0]||x>CH_W3_RANGE.x[1])notes.push('ch.note.w3Quality');
 if(!hasHin)notes.push('ch.note.w3InletSaturated');
 return {q,notes};
}

// Saha–Zuber (1974) OSV/NVG criterion and Levy (1967) true vapor quality profile fit.
export function chSubcooledBoiling({q,G,D,xe,sat}){
 chFinite('massFlux',G);chFinite('diameter',D);
 if(!Number.isFinite(q)||q<0)throw Error('ch.error.heatFlux');
 if(!Number.isFinite(xe))throw Error('ch.error.quality');
 const Pe=G*D*sat.cpl/sat.kl,regime=Pe<=70000?'thermal':'hydrodynamic';
 if(q===0)return {Pe,regime,dTsubOsv:0,xd:0,xTrue:Math.min(Math.max(xe,0),1),osv:xe>0};
 const dTsubOsv=Pe<=70000?(q*D)/(455*sat.kl):q/(.0065*G*sat.cpl);
 const xd=-sat.cpl*dTsubOsv/sat.hfg;
 const xTrue=xe<=xd||xd>=0?Math.min(Math.max(xe,0),1):Math.min(Math.max(xe-xd*Math.exp(xe/xd-1),0),1);
 return {Pe,regime,dTsubOsv,xd,xTrue,osv:xe>xd};
}

// Cladding thermal conductivity, W/(m·K), T in K (IAEA-TECDOC-1496 / MATPRO).
export function chCladConductivity(material,T){
 chFinite('temperature',T);
 if(material==='e110')return T<=1150?(23.48-1.93e-2*T+1.68e-5*T*T):(1.51+.020*T);
 if(material==='zry4')return 7.511+2.088e-2*T-1.45e-5*T*T+7.67e-9*T*T*T;
 throw Error('ch.error.method');
}

// UO₂ thermal conductivity, W/(m·K), T in K (Fink 2000 / IAEA-TECDOC-1496),
// scaled by Maxwell–Eucken porosity factor normalized to 95% TD.
export function chUo2Conductivity(T,densityTD=.95){
 chFinite('temperature',T);
 const t=Math.max(T,250)/1000;
 const k95=100/(7.5408+17.692*t+3.6142*t*t)+(6400/Math.pow(t,2.5))*Math.exp(-16.35/t);
 const P=1-densityTD,porosityFactor=((1-P)/(1+.5*P))/(.95/1.025);
 return k95*porosityFactor;
}

function chIntegrateSimpson(fn,a,b,n=20){
 if(b<=a)return 0;
 const steps=n%2===0?n:n+1,h=(b-a)/steps;
 let sum=fn(a)+fn(b);
 for(let i=1;i<steps;i++)sum+=(i%2===0?2:4)*fn(a+i*h);
 return sum*h/3;
}

function chSolveConductivityIntegral(kFn,T0,targetIntegral){
 if(targetIntegral<=0)return T0;
 const maxT=6000;
 let lo=T0,hi=Math.min(T0+100,maxT);
 while(chIntegrateSimpson(kFn,T0,hi)<targetIntegral&&hi<maxT)hi=Math.min(T0+(hi-T0)*2,maxT);
 if(chIntegrateSimpson(kFn,T0,hi)<targetIntegral)throw Error('ch.error.fuelTemperature');
 for(let i=0;i<60;i++){
  const mid=(lo+hi)/2;
  if(chIntegrateSimpson(kFn,T0,mid)<targetIntegral)lo=mid;else hi=mid;
  if(hi-lo<1e-9)break;
 }
 return (lo+hi)/2;
}

function chValidateFuelGeom({dOut,cladThickness,dPellet,dHole=0,densityTD=.95}){
 for(const [k,v] of [['diameter',dOut],['diameter',cladThickness],['diameter',dPellet]])chFinite(k,v);
 if(!Number.isFinite(dHole)||dHole<0||!Number.isFinite(densityTD)||densityTD<.85||densityTD>1)throw Error('ch.error.fuelGeometry');
 const rCo=dOut/2,rCi=rCo-cladThickness,rFo=dPellet/2,rFi=dHole/2;
 if(!(rCo>rCi&&rCi>=rFo&&rFo>rFi&&rFi>=0))throw Error('ch.error.fuelGeometry');
 return {rCo,rCi,rFo,rFi};
}

export function chRadialFromTco(o){
 const {qLinear,Tco,dOut,cladThickness,gapH,dPellet,dHole=0,cladMaterial='e110',densityTD=.95,nodes=24,cladConductivityFn,uo2ConductivityFn}=o;
 for(const [k,v] of [['heatFlux',qLinear],['temperature',Tco],['heatFlux',gapH]])chFinite(k,v);
 const {rCo,rCi,rFo,rFi}=chValidateFuelGeom({dOut,cladThickness,dPellet,dHole,densityTD});
 const kClad=typeof cladConductivityFn==='function'?cladConductivityFn:T=>chCladConductivity(cladMaterial,T);
 const kUo2=typeof uo2ConductivityFn==='function'?uo2ConductivityFn:T=>chUo2Conductivity(T,densityTD);
 const qFluxOuter=qLinear/(2*Math.PI*rCo),qFluxPellet=qLinear/(2*Math.PI*rFo);
 const denom=rFo*rFo-rFi*rFi,qVol=qLinear/(Math.PI*denom),deltaGap=rCi-rFo;
 const Iclad=(qLinear/(2*Math.PI))*Math.log(rCo/rCi);
 const Tci=chSolveConductivityIntegral(kClad,Tco,Iclad);
 const Tfo=Tci+qFluxPellet/gapH;
 const geomFactor=r=>(rFo*rFo-r*r-(rFi>0?2*rFi*rFi*Math.log(rFo/r):0))/denom;
 const N=Math.max(4,Math.min(100,Math.round(nodes)));
 const fuelProfile=[];
 for(let j=0;j<=N;j++){
  const r=rFi+(rFo-rFi)*j/N,Ifuel=(qLinear/(4*Math.PI))*geomFactor(r);
  const T=chSolveConductivityIntegral(kUo2,Tfo,Ifuel);
  fuelProfile.push({r,T,k:kUo2(T)});
 }
 const cladProfile=[];
 for(let j=0;j<=8;j++){
  const r=rCi+(rCo-rCi)*j/8,Ir=(qLinear/(2*Math.PI))*Math.log(rCo/r);
  const T=chSolveConductivityIntegral(kClad,Tco,Ir);
  cladProfile.push({r,T,k:kClad(T)});
 }
 const Tmax=fuelProfile[0].T,holeReduction=1-geomFactor(rFi);
 const kCladAvg=Iclad/Math.max(Tci-Tco,1e-12),kFuelAvg=((qLinear/(4*Math.PI))*geomFactor(rFi))/Math.max(Tmax-Tfo,1e-12);
 const meltingMargin=CH_UO2_TMELT-Tmax;
 const notes=['ch.note.fuelModel'];
 if(Tmax>=CH_UO2_TMELT)notes.push('ch.note.fuelMelting');
 if(Tci>1150)notes.push('ch.note.cladHighT');
 return {qLinear,qFluxOuter,qFluxPellet,qVol,rCo,rCi,rFo,rFi,deltaGap,Tco,Tci,Tfo,Tmax,
  dTclad:Tci-Tco,dTgap:Tfo-Tci,dTfuel:Tmax-Tfo,
  kCladAvg,kFuelAvg,holeReduction,meltingMargin,Tmelt:CH_UO2_TMELT,fuelProfile,cladProfile,notes};
}

// Radial steady-state temperature profile of a cylindrical UO₂ fuel rod (optional central hole).
// SI units: qLinear W/m, T K, hCoolant/gapH W/(m²·K), diameters/thickness m, densityTD fraction.
export function chFuelRod(o){
 const {qLinear,Tf,hCoolant,dOut}=o;
 for(const [k,v] of [['heatFlux',qLinear],['temperature',Tf],['heatFlux',hCoolant],['diameter',dOut]])chFinite(k,v);
 const Tco=Tf+qLinear/(Math.PI*dOut*hCoolant);
 const r=chRadialFromTco({...o,Tco});
 return {...r,Tf,dTfilm:Tco-Tf};
}

// Coupled 2D axial+radial steady-state fuel pin profile along a rod-bundle subchannel.
export function chCoupledPin(o){
 const {geometry='triangular',rodD=.0091,pitch=.01275,cladThickness=.00065,gapH=6000,dPellet=.00757,dHole=.0014,cladMaterial='e110',densityTD=.95,cladConductivityFn,uo2ConductivityFn,...chOpts}=o;
 if(geometry!=='triangular'&&geometry!=='square')throw Error('ch.error.fuelGeometry');
 chFinite('heatFlux',gapH);
 chValidateFuelGeom({dOut:rodD,cladThickness,dPellet,dHole,densityTD});
 const ch=chChannel({...chOpts,geometry,rodD,pitch});
 let maxTfuel=-Infinity,zMaxTfuel=null,maxTcladOut=-Infinity,zMaxTcladOut=null,maxTcladIn=-Infinity,maxQLinear=-Infinity,minMeltingMargin=Infinity;
 const nodes=ch.nodes.map(n=>{
  const qLinear=n.q*Math.PI*rodD;
  if(qLinear>maxQLinear)maxQLinear=qLinear;
  if(n.Tw==null)return {...n,qLinear,Tco:null,Tci:null,Tfo:null,TfuelMax:null,meltingMargin:null};
  const rad=qLinear>0
   ?chRadialFromTco({qLinear,Tco:n.Tw,dOut:rodD,cladThickness,gapH,dPellet,dHole,cladMaterial,densityTD,nodes:12,cladConductivityFn,uo2ConductivityFn})
   :{Tco:n.Tw,Tci:n.Tw,Tfo:n.Tw,Tmax:n.Tw,meltingMargin:CH_UO2_TMELT-n.Tw};
  if(rad.Tmax>maxTfuel){maxTfuel=rad.Tmax;zMaxTfuel=n.z;}
  if(rad.Tco>maxTcladOut){maxTcladOut=rad.Tco;zMaxTcladOut=n.z;}
  if(rad.Tci>maxTcladIn)maxTcladIn=rad.Tci;
  if(rad.meltingMargin<minMeltingMargin)minMeltingMargin=rad.meltingMargin;
  return {...n,qLinear,Tco:rad.Tco,Tci:rad.Tci,Tfo:rad.Tfo,TfuelMax:rad.Tmax,meltingMargin:rad.meltingMargin};
 });
 const hasWet=Number.isFinite(maxTfuel);
 const notes=[...new Set([...ch.notes,'ch.note.fuelModel',...(hasWet&&maxTfuel>=CH_UO2_TMELT?['ch.note.fuelMelting']:[]),...(Number.isFinite(maxTcladIn)&&maxTcladIn>1150?['ch.note.cladHighT']:[])])];
 return {...ch,nodes,
  maxTfuel:hasWet?maxTfuel:null,zMaxTfuel,
  maxTcladOut:Number.isFinite(maxTcladOut)?maxTcladOut:null,zMaxTcladOut,
  maxTcladIn:Number.isFinite(maxTcladIn)?maxTcladIn:null,
  maxQLinear:Number.isFinite(maxQLinear)?maxQLinear:null,
  minMeltingMargin:Number.isFinite(minMeltingMargin)?minMeltingMargin:null,
  Tmelt:CH_UO2_TMELT,notes};
}

// March along a uniformly cooled round channel or rod-bundle subchannel. Inputs: p (MPa),
// Tin (K), G, D (tube) or geometry + pitch + rodD (bundle), L, qAvg (W/m²), shape, Le,
// nodes, methods, optional chfMethod, subcooledVoid, gridCount and gridK.
export function chChannel(o){
 const {p,Tin,G,D,L,qAvg,shape='cosine',Le=L,nodes=40,roughness=0,voidMethod='homogeneous',frictionMethod='friedel',boilingMethod='jens-lottes',inclination=90,geometry='tube',pitch,rodD,chfMethod='biasi',subcooledVoid='off',gridCount=0,gridK=0}=o;
 for(const [k,v] of [['massFlux',G],['length',L],['heatFlux',qAvg],['temperature',Tin]])chFinite(k,v);
 if(!CH_CHF_METHODS.includes(chfMethod)||!CH_SUBCOOLED_METHODS.includes(subcooledVoid))throw Error('ch.error.method');
 if(!Number.isFinite(gridCount)||gridCount<0||!Number.isFinite(gridK)||gridK<0)throw Error('ch.error.grid');
 const geom=chBundleGeometry({geometry,D,pitch,rodD}),Dh=geom.Dh,area=geom.area,perimeter=geom.heatedPerimeter;
 const N=Math.max(4,Math.min(400,Math.round(nodes)));
 const sat=chSaturation(p),inlet=calculate('pt',p,Tin).state;
 if(inlet.T>=sat.Tsat||inlet.x!=null&&inlet.x>0)throw Error('ch.error.inletSubcooled');
 const shapeFn=chHeatFluxShape(shape,L,Le),qMax=qAvg*shapeFn.peaking;
 const q=z=>shape==='uniform'?qAvg:qMax*shapeFn.f(z);
 const hin=inlet.h*1e3,sinA=Math.sin(inclination*Math.PI/180),out=[];
 const chfAt=xe=>chfMethod==='biasi'?chBiasi({p,G,D:Dh,x:xe}):chfMethod==='bezrukov-astakhov'?chBezrukovAstakhov({p,G,x:xe}):chW3({p,G,D:Dh,x:xe,hin,sat});
 let h=hin,dpFric=0,dpGrav=0,prev=null,minDNBR=Infinity,zMin=null,minIdx=0,zSat=null,zBoil=null,zOsv=null;
 const dz=L/N;
 for(let i=0;i<=N;i++){
  const z=i*dz;
  // Exact heat input of the step, so that the heat balance of the channel closes.
  if(i>0)h+=(shape==='uniform'?qAvg:qMax*shapeFn.average(z-dz,z))*perimeter*dz/(G*area);
  const xe=(h-sat.hl)/sat.hfg,x=Math.min(Math.max(xe,0),1),qz=q(z);
  let Tb,Tw,regime,rhoLiquid=null;
  if(xe<0){
   Tb=calculate('ph',p,h/1e3).state.T;
   const liq=calculate('pt',p,Math.min(Tb,sat.Tsat-1e-6)).state;rhoLiquid=liq.rho;
   const hsp=chDittusBoelter({G,D:Dh,mu:liq.mu,k:liq.lambda,Pr:liq.mu*liq.cp*1e3/liq.lambda}).h,Tsp=Tb+qz/hsp,Tnb=sat.Tsat+chWallSuperheat(boilingMethod,qz,p);
   if(Tsp<=Tnb){Tw=Tsp;regime='single';}else{Tw=Tnb;regime='subcooled';if(zBoil==null)zBoil=z;}
  }else{
   Tb=sat.Tsat;if(zSat==null)zSat=z;
   if(x>=1){Tw=null;regime='dry';}
   else{const c=chChen({G,x:Math.max(x,1e-6),D:Dh,sat,q:Math.max(qz,1)});Tw=sat.Tsat+c.Te;regime='saturated';}
  }
  let xVoid=x;
  if(subcooledVoid==='saha-zuber-levy'){
   const sb=chSubcooledBoiling({q:Math.max(qz,0),G,D:Dh,xe,sat});
   if(sb.osv&&zOsv==null)zOsv=z;
   xVoid=sb.xTrue;
  }
  const alpha=chVoidFraction(voidMethod,xVoid,sat);
  const dens=xVoid<=0&&rhoLiquid?{mixture:rhoLiquid,momentum:rhoLiquid}:xe<0&&xVoid>0&&rhoLiquid?{mixture:alpha*sat.rhog+(1-alpha)*rhoLiquid,momentum:1/(xVoid*xVoid/(alpha*sat.rhog)+(1-xVoid)**2/((1-alpha)*rhoLiquid))}:chDensities(alpha,xVoid,sat);
  const rhoHom=1/(xVoid/sat.rhog+(1-xVoid)/(rhoLiquid??sat.rhol));
  const fric=chFrictionGradient(frictionMethod,{G,x:Math.min(Math.max(xVoid,0),.999999),D:Dh,roughness,sat}).gradient;
  const chf=chfAt(xe),dnbr=qz>0?chf.q/qz:Infinity;
  if(dnbr<minDNBR){minDNBR=dnbr;zMin=z;minIdx=i;}
  if(prev){dpFric+=(prev.fric+fric)/2*dz;dpGrav+=(prev.rho+dens.mixture)/2*CH_G*sinA*dz;}
  prev={fric,rho:dens.mixture};
  out.push({z,q:qz,h:h/1e3,xe,x,xTrue:xVoid,alpha,Tb,Tw,regime,qchf:chf.q,dnbr,rho:dens.mixture,rhoMomentum:dens.momentum,rhoHom,fric});
 }
 const first=out[0],last=out.at(-1);
 const dpAcc=G*G*(1/last.rhoMomentum-1/first.rhoMomentum);
 let dpGrid=0;const Ng=Math.round(gridCount);
 if(Ng>0&&gridK>0){
  for(let j=1;j<=Ng;j++){
   const zj=L*j/(Ng+1),pos=zj/dz,idx=Math.min(Math.floor(pos),N-1),frac=pos-idx;
   const rhoG=out[idx].rhoHom+(out[idx+1].rhoHom-out[idx].rhoHom)*frac;
   dpGrid+=gridK*G*G/(2*rhoG);
  }
 }
 let notes;
 if(chfMethod==='biasi'){
  notes=[...new Set(out.flatMap((n,i)=>i===0||i===out.length-1?chBiasi({p,G,D:Dh,x:n.xe}).notes.filter(k=>k!=='ch.note.biasiSubcooled'):[]))];
  if(out.some(n=>n.xe<0))notes.push('ch.note.biasiSubcooled');
 }else{
  const picks=[...new Set([0,minIdx,out.length-1])];
  notes=[...new Set(picks.flatMap(i=>chfAt(out[i].xe).notes))];
  if(chfMethod==='w3'&&shape!=='uniform')notes.push('ch.note.w3Uniform');
 }
 if(subcooledVoid==='saha-zuber-levy')notes.push('ch.note.subcooledVoid');
 if(last.xe>=1)notes.push('ch.note.dryout');
 return {sat,nodes:out,peaking:shapeFn.peaking,qMax,power:qAvg*perimeter*L,massFlow:G*area,
  geometry:geom,Dh,area,zOsv,chfMethod,subcooledVoid,
  Tout:last.Tb,hout:last.h,xOut:last.xe,minDNBR,zMin,zSat,zBoil,maxTw:Math.max(...out.map(n=>n.Tw??-Infinity)),
  dpFric,dpAcc,dpGrav,dpGrid,dpTotal:dpFric+dpAcc+dpGrav+dpGrid,notes};
}

export function chSatDerivs(p){
 const dp=Math.max(1e-5,1e-4*p),pLo=Math.max(.002,p-dp),pHi=Math.min(22,p+dp),span=(pHi-pLo)*1e6;
 const l=calculate('px',p,0).state,g=calculate('px',p,1).state;
 const lLo=calculate('px',pLo,0).state,lHi=calculate('px',pHi,0).state;
 const gLo=calculate('px',pLo,1).state,gHi=calculate('px',pHi,1).state;
 return {l,g,dsfDp:(lHi.s-lLo.s)/span,dsgDp:(gHi.s-gLo.s)/span};
}

function chMaximizeFlux(fn,pLo,pHi,samples=60){
 const grid=[];let bestIdx=0,bestG=-1;
 for(let i=0;i<=samples;i++){
  const p=pLo+(pHi-pLo)*i/samples,G=fn(p);
  grid.push([p,G]);
  if(G>bestG){bestG=G;bestIdx=i;}
 }
 let a=grid[Math.max(0,bestIdx-1)][0],b=grid[Math.min(samples,bestIdx+1)][0];
 const phi=(Math.sqrt(5)-1)/2;
 let c=b-phi*(b-a),d=a+phi*(b-a),fc=fn(c),fd=fn(d);
 for(let i=0;i<30;i++){
  if(fc<fd){a=c;c=d;fc=fd;d=a+phi*(b-a);fd=fn(d);}
  else{b=d;d=c;fd=fc;c=b-phi*(b-a);fc=fn(c);}
 }
 const pCrit=(a+b)/2,G=fn(pCrit);
 return {pCrit,G,curve:grid};
}

// Two-phase critical (choked) flow: HEM, Moody (1965) and Henry–Fauske (1971).
// Inputs: inletKind ('subcooled'|'two-phase'), p0 (MPa), T0 (K), x0 (0..1), area (m²).
export function chCriticalFlow({inletKind='subcooled',p0,T0,x0=0,area=0}={}){
 chFinite('pressure',p0);
 if(p0>=22.064)throw Error('ch.error.supercritical');
 if(!Number.isFinite(area)||area<0)throw Error('ch.error.diameter');
 let st0,xIn=0;
 if(inletKind==='subcooled'){
  chFinite('temperature',T0);
  if(T0<=273.15)throw Error('ch.error.temperature');
  const sat0=chSaturation(p0);
  if(T0>=sat0.Tsat)throw Error('ch.error.inletSubcooled');
  st0=calculate('pt',p0,T0).state;
 }else if(inletKind==='two-phase'){
  if(!Number.isFinite(x0)||x0<0||x0>1)throw Error('ch.error.quality');
  st0=calculate('px',p0,x0).state;xIn=x0;
 }else throw Error('ch.error.method');
 const h0=st0.h,s0=st0.s,v0=st0.v,notes=[];
 const pLo=Math.max(.005,.05*p0),pHi=.995*p0;
 const Ghem=p=>{const q=calculate('ps',p,s0).state;if(!q||!(q.h<h0)||!(q.v>0))return 0;return Math.sqrt(2000*(h0-q.h))/q.v;};
 const Gmoody=p=>{
  const q=calculate('ps',p,s0).state;if(!q||!(q.h<h0)||!(q.v>0))return 0;
  if(q.x==null||q.x<=0||q.x>=1)return Math.sqrt(2000*(h0-q.h))/q.v;
  const l=calculate('px',p,0).state,g=calculate('px',p,1).state,x=q.x,S=Math.cbrt(g.v/l.v);
  const denom=(x*g.v+(1-x)*l.v*S)*Math.sqrt(x+(1-x)/(S*S));
  return denom>0?Math.sqrt(2000*(h0-q.h))/denom:0;
 };
 const hemPeak=chMaximizeFlux(Ghem,pLo,pHi,60);
 const hemState=calculate('ps',hemPeak.pCrit,s0).state;
 const hem={pCrit:hemPeak.pCrit,G:hemPeak.G,xCrit:hemState.x??0,ratio:hemPeak.pCrit/p0,curve:hemPeak.curve};
 const moodyPeak=chMaximizeFlux(Gmoody,pLo,pHi,60);
 const moodyState=calculate('ps',moodyPeak.pCrit,s0).state;
 let moodySlip=1;
 if(moodyState.x!=null&&moodyState.x>0&&moodyState.x<1){
  const l=calculate('px',moodyPeak.pCrit,0).state,g=calculate('px',moodyPeak.pCrit,1).state;
  moodySlip=Math.cbrt(g.v/l.v);
 }
 const moody={pCrit:moodyPeak.pCrit,G:moodyPeak.G,xCrit:moodyState.x??0,slip:moodySlip,ratio:moodyPeak.pCrit/p0,curve:moodyPeak.curve};
 // Henry–Fauske (1971) non-equilibrium model.
 let hf;
 if(inletKind==='subcooled'||xIn===0){
  const pSat0=inletKind==='subcooled'?calculate('satt',st0.T).saturation.p:p0;
  const hfLo=Math.max(.005,.05*pSat0),hfHi=pSat0*.9999;
  const evalSub=pt=>{
   const {l,g,dsfDp}=chSatDerivs(pt);
   const xE=Math.max((s0-l.s)/(g.s-l.s),0),N=Math.min(1,xE/.14);
   const Gmom2=Math.max(2*(p0-pt)*1e6/v0,0);
   const invGth2=(g.v-v0)*(N/(g.s-l.s))*dsfDp;
   return {res:Gmom2*invGth2-1,Gmom2,xE,N};
  };
  let pCrit=hfLo;
  const rLo=evalSub(hfLo),rHi=evalSub(hfHi);
  if(rLo.res>=0&&rHi.res<=0){
   let a=hfLo,b=hfHi;
   for(let i=0;i<50;i++){const mid=(a+b)/2;if(evalSub(mid).res>=0)a=mid;else b=mid;if(b-a<1e-6)break;}
   pCrit=(a+b)/2;
  }else if(rLo.res<0){
   notes.push('ch.note.hfLimit');
   pCrit=hfLo;
  }else{
   pCrit=hfHi;
  }
  const fin=evalSub(pCrit);
  hf={pCrit,G:Math.sqrt(fin.Gmom2),N:fin.N,xE:fin.xE,ratio:pCrit/p0};
 }else{
  const l0=calculate('px',p0,0).state,g0=calculate('px',p0,1).state,vf0=l0.v,vg0=g0.v;
  const gamma=Math.max(1.05,Math.min(1.4,g0.isentropic||1.3));
  const cRatio=(1-xIn)*l0.cp/g0.cp;
  const n=(cRatio+1)/(cRatio+1/gamma);
  const hfLo=Math.max(.005,.1*p0),hfHi=.995*p0;
  const evalTwo=pt=>{
   const vgt=vg0*Math.pow(p0/pt,1/gamma);
   const mix=Math.pow((1-xIn)*vf0+xIn*vgt,2);
   const Gmom2=Math.max(2*((1-xIn)*vf0*(p0-pt)*1e6+xIn*(gamma/(gamma-1))*(p0*1e6*vg0-pt*1e6*vgt))/mix,0);
   const {l,g,dsfDp,dsgDp}=chSatDerivs(pt);
   const xE=Math.min(Math.max((s0-l.s)/(g.s-l.s),0),1),N=Math.min(1,xE/.14);
   const dxeTerm=Math.max(((1-xE)*dsfDp+xE*dsgDp)/(g.s-l.s),0);
   const invGth2=(xIn*vgt)/(n*pt*1e6)+(vgt-vf0)*N*dxeTerm;
   return {res:Gmom2*invGth2-1,Gmom2,xE,N};
  };
  let pCrit=hfLo;
  const rLo=evalTwo(hfLo),rHi=evalTwo(hfHi);
  if(rLo.res>=0&&rHi.res<=0){
   let a=hfLo,b=hfHi;
   for(let i=0;i<50;i++){const mid=(a+b)/2;if(evalTwo(mid).res>=0)a=mid;else b=mid;if(b-a<1e-6)break;}
   pCrit=(a+b)/2;
  }else if(rLo.res<0){
   // Fallback scan for peak / closest crossing.
   notes.push('ch.note.hfLimit');
   let bestP=hfLo,bestAbs=Math.abs(rLo.res);
   for(let i=1;i<=40;i++){const p=hfLo+(hfHi-hfLo)*i/40,ev=evalTwo(p);if(Math.abs(ev.res)<bestAbs){bestAbs=Math.abs(ev.res);bestP=p;}}
   pCrit=bestP;
  }else{
   pCrit=hfHi;
  }
  const fin=evalTwo(pCrit);
  hf={pCrit,G:Math.sqrt(fin.Gmom2),N:fin.N,xE:fin.xE,ratio:pCrit/p0};
 }
 return {inletKind,st0,hem,moody,henryFauske:hf,area,mHem:hem.G*area,mMoody:moody.G*area,mHf:hf.G*area,notes};
}
