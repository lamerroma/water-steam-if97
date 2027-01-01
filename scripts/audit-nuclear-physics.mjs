// Deep physical & numerical audit for KAES nuclear/power-plant/channel/steam-system modules.
// Checks 1st/2nd law closures, analytical limits, independent RK4/Simpson verification,
// mesh convergence, IF97 vs IAPWS-95 cross-model drift, and boundary fuzz stability.
import fs from 'node:fs';
import {initialize,calculate} from '../src/engine.js';
import {calculate95} from '../src/iapws95.js';
import {ppsScheme,PP_SCHEME_TEMPLATES} from '../src/pp-scheme.js';
import {ppcHrsg,ppcCombined,ppcSteamGenerator,ppcHphDesign} from '../src/pp-ccgt.js';
import {ppdChpTurbine} from '../src/pp-chp.js';
import {ppkCondenser,ppkCoolingTower} from '../src/pp-condenser.js';
import {ppnDecayFraction,ppnDecayHeat,ppnPressurizer,ppnWaterChemistry,ppnXenon,ppnNaturalCirc,ppnContainment,ppnHydroAccum,ppnSamarium} from '../src/pp-nuclear.js';
import {chBundleGeometry,chChannel,chFuelRod,chCoupledPin,chCriticalFlow,chBezrukovAstakhov,chW3,chSaturation} from '../src/channel-th.js';
import {pipeFluid,condensateReturn,valve,orificeFlow} from '../src/steam-system.js';

await initialize(fs.readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));

const checks=[];
function check(name,ok,detail=''){
 checks.push({name,status:ok?'PASS':'FAIL',detail});
 console.log(`${ok?'PASS':'FAIL'}  ${name}${detail?' — '+detail:''}`);
}
function near(a,b,relTol,absTol=1e-12){
 return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=Math.max(absTol,relTol*Math.abs(b));
}

// 1. Thermal schemes: mass, 1st law, 2nd law exergy closure, Carnot bound across parameter sweeps.
{
 const configs=[
  {template:'k1000',p0:6.28,x0:.995,pRh:.54,Trh:523.15,pk:.004,power:1e6},
  {template:'k220',p0:4.31,x0:.995,pRh:.3,dpRh:.1,Trh:514.15,pk:.0035,power:2.2e5},
  {template:'k1000_1500',p0:5.88,x0:.995,pRh:1.14,Trh:523.15,pk:.004,power:1e6},
  {template:'ap1000',p0:5.62,x0:.997,pRh:1.1,Trh:523.15,pk:.0045,power:1.15e6},
  {template:'k300',p0:23.5,T0:813.15,pRh:4,dpRh:.0875,Trh:813.15,pk:.0035,power:3e5}
 ];
 let maxEnergyErr=0,maxExergyErr=0,allNonNeg=true,allCarnot=true,runs=0;
 const bad=[];
 for(const base of configs){
  for(const pkScale of [0.9,1.0,1.25]){
   for(const ttd of [1.5,3,5]){
    const r=ppsScheme({...base,pk:base.pk*pkScale,ttd});runs++;
    // 1st law: qIn = net + pumpWork + qCond + mech/gen losses
    const genLoss=(r.workHP+r.workLP)*(1-.98);
    const eErr=Math.abs(r.Q/r.D0-(r.net+r.qCond+genLoss))/Math.max(1,r.Q/r.D0);
    maxEnergyErr=Math.max(maxEnergyErr,eErr);
    if(eErr>1e-5)bad.push(`${base.template}(pk=${pkScale},ttd=${ttd}) eErr=${eErr.toExponential(2)}`);
    // 2nd law exergy balance
    const sumComp=r.exergy.components.reduce((s,c)=>s+c.loss,0);
    const exErr=Math.abs(r.exergy.exIn-(r.net+sumComp))/Math.max(1,r.exergy.exIn);
    maxExergyErr=Math.max(maxExergyErr,exErr);
    if(exErr>1e-5)bad.push(`${base.template} exErr=${exErr.toExponential(2)}`);
    for(const c of r.exergy.components){
     if(!(c.loss>=-1e-6)){allNonNeg=false;bad.push(`${base.template} neg exergy ${c.id}=${c.loss}`);}
    }
    const Th=Math.max(r.live.T,r.rh.T),Tc=r.exhaust.T,carnot=1-Tc/Th;
    if(!(r.eta>0&&r.eta<carnot&&r.exergy.etaEx>0&&r.exergy.etaEx<1)){allCarnot=false;bad.push(`${base.template} carnot eta=${r.eta} vs ${carnot}`);}
   }
  }
 }
 check(`Schemes (5 templates × 9 sweep = ${runs}): 1st law closure`,maxEnergyErr<1e-5&&bad.filter(b=>b.includes('eErr')).length===0,`maxRel=${maxEnergyErr.toExponential(2)}`);
 check(`Schemes (${runs} runs): 2nd law exergy closure & I_j >= 0`,maxExergyErr<1e-5&&allNonNeg&&allCarnot,`maxExErr=${maxExergyErr.toExponential(2)}, nonNeg=${allNonNeg}, carnot=${allCarnot}${bad.length?' | '+bad.slice(0,3).join('; '):''}`);
}

// 2. Equipment heat balances: HPH 3-zone, SG, HRSG, Combined, CHP, Condenser, Cooling tower.
{
 for(const mode of ['superheated','wet']){
  const h=ppcHphDesign({steamMode:mode,pSteam:3.9,Tsteam:588.15,xSteam:.94,pFw:28,Gfw:240,TfwIn:478.15,ttd:mode==='superheated'?-1.5:3,dca:6});
  const qSum=h.zones.reduce((s,z)=>s+z.Q,0);
  const err=Math.abs(qSum-h.Q)/Math.max(1,h.Q);
  check(`HPH 3-zone (${mode}): Σzone.Q = Q & positive areas`,err<1e-9&&h.Atot>0&&h.Acond>0&&h.Adc>0,`relErr=${err.toExponential(2)}, A=${h.Atot.toFixed(1)} m²`);
 }
 const sg=ppcSteamGenerator({U:4.5});
 check('VVER SG: Q_eco+Q_ev = Q & positive pinch/LMTD/area',near(sg.Qeco+sg.Qev,sg.Q,1e-9)&&sg.dPinch>0&&sg.lmtd>0&&sg.area>0,`Q=${(sg.Q/1e3).toFixed(1)} MW, pinch=${sg.dPinch.toFixed(2)} K, A=${sg.area.toFixed(0)} m²`);
 const hrsg=ppcHrsg({gasFlow:650,gasT:873.15,p:6,steamT:793.15,feedT:373.15,pinch:10,approach:5});
 const hrsgErr=Math.abs((hrsg.Qsh+hrsg.Qev+hrsg.Qeco)-hrsg.Q)/hrsg.Q;
 check('HRSG: zone energy sum & stack/pinch bounds',hrsgErr<1e-9&&hrsg.stackT>288&&hrsg.Tpinch>=hrsg.Ts-1e-6,`relErr=${hrsgErr.toExponential(2)}, stack=${(hrsg.stackT-273.15).toFixed(1)} °C`);
 const cc=ppcCombined({p:6,steamT:793.15,pk:.004});
 check('CCGT: eta_cc in (0.4, 0.75)',cc.eta>0.4&&cc.eta<0.75,`eta=${(cc.eta*100).toFixed(2)}%`);
 const chp=ppdChpTurbine({p0:12.8,T0:828.15,G0:130,pt:.12,Gt:60,pk:.005,tSupply:383.15,tReturn:333.15});
 check('CHP turbine: finite power, Q_heat & utilization',Number.isFinite(chp.N)&&chp.N>0&&chp.Qt>0&&chp.utilization>0&&chp.utilization<1,`N=${(chp.N/1e3).toFixed(1)} MW, Q=${(chp.Qt/1e3).toFixed(1)} MW, util=${(chp.utilization*100).toFixed(1)}%`);
 const cond=ppkCondenser({D:500,x:.9,W:30000,tw1:20,k:3,F:30000});
 check('Condenser: positive heat load, tw2 > tw1, ts > tw2',cond.Q>0&&cond.tw2>20&&cond.ts>cond.tw2,`Q=${(cond.Q/1e3).toFixed(1)} MW, tw2=${cond.tw2.toFixed(2)} °C, ts=${cond.ts.toFixed(2)} °C`);
 const ct=ppkCoolingTower({L:1000,t1:42,t2:32,G:900,ta:20,phi:.6});
 check('Cooling tower (Merkel): positive KaV/L & evaporation',ct.merkel>0&&ct.evaporation>0,`KaV/L=${ct.merkel.toFixed(4)}, E=${ct.evaporation.toFixed(2)} kg/s`);
}

// 3. Fuel rod analytical check & Coupled 2D pin mesh convergence.
{
 const solid=chFuelRod({qLinear:35000,Tf:590,hCoolant:30000,dOut:.0091,cladThickness:.00065,gapH:5000,dPellet:.00757,dHole:0,cladMaterial:'e110',densityTD:.95});
 const hollow=chFuelRod({qLinear:35000,Tf:590,hCoolant:30000,dOut:.0091,cladThickness:.00065,gapH:5000,dPellet:.00757,dHole:.0014,cladMaterial:'e110',densityTD:.95});
 check('Fuel rod: solid T_max > hollow T_max & radial ordering',solid.Tmax>hollow.Tmax&&solid.Tmax>solid.Tfo&&solid.Tfo>solid.Tci&&solid.Tci>solid.Tco&&solid.Tco>590,`solid=${solid.Tmax.toFixed(1)} K, hollow=${hollow.Tmax.toFixed(1)} K`);
 // Coupled 2D pin mesh convergence & axial shift
 const pinBase={geometry:'triangular',p:15.7,Tin:563.15,G:3500,rodD:.0091,pitch:.01275,L:3.53,Le:4.1,qAvg:600e3,shape:'cosine',voidMethod:'zivi',frictionMethod:'friedel',boilingMethod:'thom',chfMethod:'bezrukov-astakhov',subcooledVoid:'saha-zuber-levy',gridCount:15,gridK:.8,cladThickness:.00065,gapH:6000,dPellet:.00757,dHole:.0014,cladMaterial:'e110',densityTD:.95};
 const c20=chCoupledPin({...pinBase,nodes:20}),c40=chCoupledPin({...pinBase,nodes:40}),c80=chCoupledPin({...pinBase,nodes:80});
 const d2040=Math.abs(c40.maxTfuel-c20.maxTfuel),d4080=Math.abs(c80.maxTfuel-c40.maxTfuel);
 check('Coupled 2D pin: axial peak shift (clad >= fuel > H/2)',c80.zMaxTcladOut>=c80.zMaxTfuel&&c80.zMaxTfuel>3.53/2,`zFuel=${c80.zMaxTfuel.toFixed(2)} m, zClad=${c80.zMaxTcladOut.toFixed(2)} m, H/2=1.77 m`);
 check('Coupled 2D pin: mesh convergence N=20→40→80',d4080<=Math.max(2,d2040+1e-6)&&d4080<15,`Δ(20→40)=${d2040.toFixed(2)} K, Δ(40→80)=${d4080.toFixed(2)} K`);
}

// 4. Heated channel energy balance, CHF monotonicity, critical flow ordering & bundle geometry.
{
 const v1000=chBundleGeometry({geometry:'triangular',pitch:.01275,rodD:.0091});
 const v440=chBundleGeometry({geometry:'triangular',pitch:.0122,rodD:.0091});
 const ap=chBundleGeometry({geometry:'square',pitch:.0126,rodD:.0095});
 check('Bundle geometry: hydraulic diameters VVER-1000/440/AP1000',near(v1000.Dh*1e3,10.60,0.01)&&near(v440.Dh*1e3,8.94,0.01)&&near(ap.Dh*1e3,11.78,0.01),`${(v1000.Dh*1e3).toFixed(2)} / ${(v440.Dh*1e3).toFixed(2)} / ${(ap.Dh*1e3).toFixed(2)} mm`);
 const chBase={geometry:'triangular',pitch:.01275,rodD:.0091,L:3.53,p:15.7,Tin:563.15,G:3500,qAvg:600e3,shape:'cosine',Le:4.1,chfMethod:'bezrukov-astakhov',subcooledVoid:'saha-zuber-levy',gridK:.8,gridCount:14};
 const ch20=chChannel({...chBase,nodes:20}),ch80=chChannel({...chBase,nodes:80});
 const hin=calculate('pt',15.7,563.15).state.h,hout=ch80.nodes.at(-1).h??calculate('pt',15.7,ch80.Tout).state.h;
 const qBal=(ch80.power/ch80.massFlow)/1e3,dhOut=hout-hin;
 check('Channel: 1st law enthalpy balance (N=80) & mesh convergence',near(qBal,dhOut,2e-3)&&near(ch20.minDNBR,ch80.minDNBR,0.05),`Q/m=${qBal.toFixed(2)} vs Δh=${dhOut.toFixed(2)} kJ/kg, DNBR(20/80)=${ch20.minDNBR.toFixed(3)}/${ch80.minDNBR.toFixed(3)}`);
 // CHF monotonicity with quality x
 const okb=[-.05,0,.1,.25].map(x=>chBezrukovAstakhov({p:15.7,G:3500,x}).q);
 const w3=[-.1,0,.05,.15].map(x=>chW3({p:15.5,G:3500,D:.0118,x,hin:1200,sat:chSaturation(15.5)}).q);
 check('CHF monotonicity in quality (OKB-Gidropress & W-3)',okb.every((v,i)=>!i||v<okb[i-1])&&w3.every((v,i)=>!i||v<w3[i-1]),`OKB=${okb.map(v=>(v/1e3).toFixed(2)).join('>')} MW/m²`);
 // Critical two-phase flow ordering HEM <= HF <= Moody
 const cf=chCriticalFlow({inletKind:'two-phase',p0:7,x0:.05,area:.01});
 check('Critical two-phase flow (7 MPa, x=0.05): HEM <= HF <= Moody',cf.hem.G<=cf.henryFauske.G&&cf.henryFauske.G<=cf.moody.G&&cf.hem.G>0,`HEM=${cf.hem.G.toFixed(0)} ≤ HF=${cf.henryFauske.G.toFixed(0)} ≤ Moody=${cf.moody.G.toFixed(0)}`);
}

// 5. Independent RK4 ODE check for Xe-135 & Sm-149 (including degenerate case μ1 ≈ λ_I).
{
 const lI=Math.LN2/(6.57*3600),lX=Math.LN2/(9.14*3600),yI=.0639,yX=.00228;
 function rk4Xe(phi0,phi1,sigmaCm2,hours,dt=60){
  const a0=lX+sigmaCm2*phi0,a1=lX+sigmaCm2*phi1;
  let I=yI*phi0/lI,X=(yI+yX)*phi0/a0;
  const steps=Math.round(hours*3600/dt);
  const fI=i=>yI*phi1-lI*i,fX=(i,x)=>yX*phi1+lI*i-a1*x;
  for(let k=0;k<steps;k++){
   const k1I=fI(I),k1X=fX(I,X);
   const k2I=fI(I+.5*dt*k1I),k2X=fX(I+.5*dt*k1I,X+.5*dt*k1X);
   const k3I=fI(I+.5*dt*k2I),k3X=fX(I+.5*dt*k2I,X+.5*dt*k2X);
   const k4I=fI(I+dt*k3I),k4X=fX(I+dt*k3I,X+dt*k3X);
   I+=dt*(k1I+2*k2I+2*k3I+k4I)/6;
   X+=dt*(k1X+2*k2X+2*k3X+k4X)/6;
  }
  return X;
 }
 const phi0=3e13,sigmaMb=2,sigmaCm2=sigmaMb*1e-18,sfSa=.6;
 // Case 1: full shutdown
 const xe=ppnXenon({phi0,powerFinalPct:0,sigmaXMb:sigmaMb,sfSa,hours:24});
 const row8=xe.milestones.find(r=>Math.abs(r.h-8)<=1)||xe.milestones[Math.floor(xe.milestones.length/2)];
 const xRk=rk4Xe(phi0,0,sigmaCm2,row8.h);
 const rhoRk=sfSa*sigmaCm2*xRk*100;
 check('Xe-135 shutdown vs independent RK4 ODE',near(row8.rhoPct,rhoRk,2e-3),`t=${row8.h}h: mod=${row8.rhoPct.toFixed(4)}% vs RK4=${rhoRk.toFixed(4)}%`);
 // Case 2: degenerate μ1 = λ_I (partial power step)
 const phiDeg=(lI-lX)/sigmaCm2,pctDeg=phiDeg/phi0*100;
 const xeDeg=ppnXenon({phi0,powerFinalPct:pctDeg,sigmaXMb:sigmaMb,sfSa,hours:24});
 const rowDeg=xeDeg.milestones[Math.floor(xeDeg.milestones.length/2)];
 const xRkDeg=rk4Xe(phi0,phiDeg,sigmaCm2,rowDeg.h);
 const rhoRkDeg=sfSa*sigmaCm2*xRkDeg*100;
 check('Xe-135 degenerate μ₁=λ_I vs independent RK4 ODE',near(rowDeg.rhoPct,rhoRkDeg,2e-3)&&Number.isFinite(xeDeg.rhoPeakPct),`t=${rowDeg.h}h: mod=${rowDeg.rhoPct.toFixed(4)}% vs RK4=${rhoRkDeg.toFixed(4)}%`);
 // Case 3: steady-state zero drift
 const xeSS=ppnXenon({phi0,powerFinalPct:100,sigmaXMb:sigmaMb,sfSa,hours:24});
 const drift=Math.max(...xeSS.curve.map(r=>Math.abs(r.rhoPct-xeSS.rhoEq0)));
 check('Xe-135 steady-state (100% power) zero drift',drift<1e-10,`maxDrift=${drift.toExponential(2)}%`);
 // Case 4: Sm-149 vs exact analytical Pm→Sm
 const lP=Math.LN2/(53.08*3600),yPm=.01071,sSm=4.1e-20;
 const sm=ppnSamarium({phi0,powerFinalPct:0,sigmaSm4:4.1,sfSa,hours:240});
 const P0=yPm*phi0/lP,S0=yPm/sSm;
 const S_end=S0+P0*(1-Math.exp(-lP*240*3600));
 const rhoSmAnal=sfSa*sSm*S_end*100;
 check('Sm-149 shutdown vs exact analytical Pm→Sm',near(sm.rhoEndPct,rhoSmAnal,1e-5)&&sm.rhoEndPct>sm.rhoEq0,`240h: mod=${sm.rhoEndPct.toFixed(4)}% vs exact=${rhoSmAnal.toFixed(4)}%`);
 const smSS=ppnSamarium({phi0,powerFinalPct:100,sigmaSm4:4.1,sfSa,hours:240});
 check('Sm-149 steady-state (100% power) zero drift',Math.max(...smSS.curve.map(r=>Math.abs(r.rhoPct-smSS.rhoEq0)))<1e-10);
}

// 6. Decay heat ordering & spent-fuel pool energy integration check.
{
 const fW=ppnDecayFraction('way-wigner',3600,365*86400).total;
 const fA=ppnDecayFraction('ans51',3600,365*86400,{safetyFactor:1}).total;
 const fAK=ppnDecayFraction('ans51',3600,365*86400,{safetyFactor:1.2}).total;
 check('Decay heat ordering: ANS×1.2 > ANS > Way–Wigner (1 h)',fAK>fA&&fA>fW,`WW=${(fW*100).toFixed(3)}%, ANS=${(fA*100).toFixed(3)}%, ANS×1.2=${(fAK*100).toFixed(3)}%`);
 const dh=ppnDecayHeat({model:'ans51',P0:3000,tOpDays:365,tCoolHours:24,poolVolume:1000,poolT0:313.15,poolP:.101325,poolArea:100,boilDepth:4});
 const t0=24*3600,tEnd=t0+dh.dtBoil,n=200,h=(tEnd-t0)/n;
 let eMJ=ppnDecayFraction('ans51',t0,365*86400).total+ppnDecayFraction('ans51',tEnd,365*86400).total;
 for(let i=1;i<n;i++)eMJ+=(i%2===0?2:4)*ppnDecayFraction('ans51',t0+i*h,365*86400).total;
 eMJ*=3000*h/3;
 const satL=calculate('px',.101325,0).state,init=calculate('pt',.101325,313.15).state;
 const qTarget=1000*init.rho*(satL.h-init.h)/1e3;
 check('Spent-fuel pool: independent Simpson boil-up energy closure',near(eMJ,qTarget,5e-4),`∫Pdt=${eMJ.toFixed(1)} MJ vs Q=${qTarget.toFixed(1)} MJ`);
}

// 7. Pressurizer, Containment, Hydroaccumulator conservation & polytropic laws.
{
 const pIn=ppnPressurizer({p1:15.7,Vtot:79,Vw1:55,surgeMode:'volume',dV:4,Tspray:563.15});
 const pOut=ppnPressurizer({p1:15.7,Vtot:79,Vw1:55,surgeMode:'volume',dV:-4,Tspray:563.15});
 check('Pressurizer surge-in: p1 < p_eq < p_iso & positive spray',pIn.pEq>15.7&&pIn.pEq<pIn.pIsen&&pIn.mSpray>0,`pEq=${pIn.pEq.toFixed(3)}, pIso=${pIn.pIsen.toFixed(3)} MPa`);
 check('Pressurizer surge-out: p_iso < p_eq < p1 & positive heaters',pOut.pEq<15.7&&pOut.pEq>pOut.pIsen&&pOut.Qheater>0,`pEq=${pOut.pEq.toFixed(3)}, pIso=${pOut.pIsen.toFixed(3)} MPa`);
 const cnt0=ppnContainment({Vc:60000,m1:250000,p1:15.7,T1:578.15,mSpray:0});
 const cntS=ppnContainment({Vc:60000,m1:250000,p1:15.7,T1:578.15,mSpray:150000,Tspray:313.15});
 check('Containment LOCA: spray reduces peak P & T & balance < 1e-6',cntS.cur.pTot<cnt0.cur.pTot&&cntS.cur.T<cnt0.cur.T&&Math.abs(cntS.cur.balanceRel)<1e-6,`noSpray=${cnt0.cur.pTot.toFixed(3)} MPa, spray=${cntS.cur.pTot.toFixed(3)} MPa, bal=${cntS.cur.balanceRel.toExponential(1)}`);
 const haIsoT=ppnHydroAccum({n:1.0}),haIsoS=ppnHydroAccum({n:1.4}),haPoly=ppnHydroAccum({n:1.2});
 check('Hydroaccumulator: polytropic p_end ordering & positive t_blowdown',haIsoT.main.pFinal>=haPoly.main.pFinal&&haPoly.main.pFinal>=haIsoS.main.pFinal&&haPoly.main.tBlowdown>0,`V_inj=${haPoly.main.Vinj.toFixed(2)} m³, t=${haPoly.main.tBlowdown.toFixed(1)} s`);
 const vg0=60-50,vg1=vg0+haPoly.main.Vinj;
 check('Hydroaccumulator: exact polytropic law p₀V₀ⁿ = p₁V₁ⁿ',near(5.9*vg0**1.2,haPoly.main.pFinal*vg1**1.2,1e-5),`Δ=${Math.abs(5.9*vg0**1.2-haPoly.main.pFinal*vg1**1.2).toExponential(2)}`);
}

// 8. Water chemistry pH_T electroneutrality & pure water check.
{
 const wcV=ppnWaterChemistry({mode:'vver',p:15.7,T:573.15,h3bo3Gkg:3,kMgkg:10});
 const wcHi=ppnWaterChemistry({mode:'vver',p:15.7,T:573.15,h3bo3Gkg:3,kMgkg:20});
 const wcB=ppnWaterChemistry({mode:'vver',p:15.7,T:573.15,h3bo3Gkg:8,kMgkg:10});
 const wcPure=ppnWaterChemistry({mode:'vver',p:15.7,T:573.15,h3bo3Gkg:0,kMgkg:0});
 check('Water chemistry pH_T: charge balance, monotonicity & pure water pH_n',Math.abs(wcV.op.chargeBalance)<1e-12&&wcHi.op.pH>wcV.op.pH&&wcB.op.pH<wcV.op.pH&&near(wcPure.op.pH,wcPure.op.pHn,1e-4),`pH=${wcV.op.pH.toFixed(3)}, res=${wcV.op.chargeBalance.toExponential(1)}, pure=${wcPure.op.pH.toFixed(3)} vs pHn=${wcPure.op.pHn.toFixed(3)}`);
}

// 9. Natural circulation driving-head balance & monotonicity.
{
 const nc1=ppnNaturalCirc({Qcore:30}),nc2=ppnNaturalCirc({Qcore:60}),nc3=ppnNaturalCirc({Qcore:120});
 check('Natural circulation: monotonic G(Q) & dT(Q) & positive margin',nc2.op.G>nc1.op.G&&nc3.op.G>nc2.op.G&&nc2.op.dT>nc1.op.dT&&nc2.op.subcooling>0,`G(60)=${nc2.op.G.toFixed(1)} kg/s, Qmax=${nc2.Qmax.toFixed(0)} MW`);
}

// 10. Steam systems sanity checks.
{
 const stSat=pipeFluid({kind:'steam',p:1});
 const fl=condensateReturn({p1:1,p2:.2,massFlow:1000});
 const vl=valve({fluid:stSat,mode:'kv',dp:.2,massFlow:1});
 const or=orificeFlow({fluid:stSat,d:.05,D:.1,dp:50e3});
 check('Steam systems: flash fraction (0..1), valve Kv>0, orifice flow>0',fl.flashFraction>0&&fl.flashFraction<1&&vl.kv>0&&or.massFlow>0,`flash=${(fl.flashFraction*100).toFixed(2)}%, Kv=${vl.kv.toFixed(2)}, m_or=${or.massFlow.toFixed(2)} kg/s`);
}

// 11. Cross-model IF97 vs IAPWS-95 at representative NPP operating states.
{
 const states=[
  ['VVER cold leg (15.7 MPa, 290 °C)',15.7,563.15],
  ['VVER hot leg (15.7 MPa, 322 °C)',15.7,595.15],
  ['SG secondary sat vapor (6.28 MPa, x=1)',6.28,null,1],
  ['Condenser sat liquid (4 kPa, x=0)',.004,null,0]
 ];
 let maxH=0,maxRho=0;
 const details=[];
 for(const [label,p,T,x] of states){
  const s97=x!=null?calculate('px',p,x).state:calculate('pt',p,T).state;
  const s95=x!=null?calculate95('px',p,x).state:calculate95('pt',p,T).state;
  const dh=Math.abs(s97.h-s95.h)/Math.max(1,Math.abs(s95.h));
  const dr=Math.abs(s97.rho-s95.rho)/Math.max(1e-9,Math.abs(s95.rho));
  maxH=Math.max(maxH,dh);maxRho=Math.max(maxRho,dr);
  details.push(`${label}: Δh=${(dh*100).toFixed(4)}%, Δρ=${(dr*100).toFixed(4)}%`);
 }
 check('Cross-model IF97 vs IAPWS-95 at NPP states (< 0.5%)',maxH<0.005&&maxRho<0.005,`maxΔh=${(maxH*100).toFixed(4)}%, maxΔρ=${(maxRho*100).toFixed(4)}%`);
}

// 12. Boundary/stress fuzz: verify zero silent NaN/Infinity (must return finite values or throw explicit Error).
{
 const cases=[
  ()=>chCriticalFlow({inletKind:'two-phase',p0:22.0,x0:.001}),
  ()=>chCriticalFlow({inletKind:'subcooled',p0:.5,T0:350}),
  ()=>chBezrukovAstakhov({p:7.45,G:700,x:.4}),
  ()=>chBezrukovAstakhov({p:16.7,G:3800,x:-.07}),
  ()=>ppnPressurizer({p1:15.7,Vtot:79,Vw1:55,surgeMode:'volume',dV:0}),
  ()=>ppnXenon({phi0:1e14,powerFinalPct:0,sigmaXMb:2,sfSa:.6,hours:96}),
  ()=>ppnSamarium({phi0:1e14,powerFinalPct:50,sigmaSm4:4.1,sfSa:.6,hours:500}),
  ()=>ppnContainment({Vc:60000,m1:100,p1:15.7,T1:578.15,mSpray:0}),
  ()=>ppnNaturalCirc({Qcore:0.5}),
  ()=>ppsScheme({template:'k1000',p0:6.28,x0:.995,pRh:.54,Trh:523.15,pk:.004,power:1e6,ttd:0})
 ];
 const bad=[];
 for(let i=0;i<cases.length;i++){
  try{
   const r=cases[i]();
   const json=JSON.stringify(r);
   if(/\b(?:NaN|Infinity)\b/.test(json))bad.push(`case#${i} produced NaN/Infinity`);
  }catch(e){
   if(!e?.message)bad.push(`case#${i} threw empty error`);
  }
 }
 check(`Boundary/stress fuzz (${cases.length} extreme cases): zero silent NaN/Infinity`,bad.length===0,bad.join('; '));
}

const failed=checks.filter(c=>c.status==='FAIL');
console.log(`\nNuclear physics audit: ${checks.length-failed.length}/${checks.length} PASS${failed.length?`, ${failed.length} FAIL`:''}.`);
if(failed.length)process.exitCode=1;
