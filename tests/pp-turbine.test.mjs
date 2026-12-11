import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {initialize,calculate} from '../src/engine.js';
import {pptStagnation,pptNozzle,pptStage,pptStageSweep,pptBaumann} from '../src/pp-turbine.js';
await initialize(fs.readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));
const close=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b}`);
test('Stagnation state adds c0²/2 at constant entropy',()=>{const s=pptStagnation(9,808.15,200);close(s.h-s.static.h,20,1e-9);assert.ok(s.p>9&&s.T>808.15);});
test('Critical pressure ratio: ≈0.546 superheated, ≈0.58 dry saturated (equilibrium)',()=>{
 const sh=pptNozzle({p0:9,T0:808.15,p1:3,m:10});close(sh.critical.ratio,.546,.006);
 const Ts=calculate('px',1,1).state.T,sat=pptNozzle({p0:1,T0:Ts+.01,p1:.2,m:1});close(sat.critical.ratio,.577,.01);
 // The critical velocity equals the local speed of sound for superheated steam.
 const st=calculate('pt',sh.critical.p,sh.critical.T).state;close(sh.critical.c,st.w,st.w*.005);
});
test('Nozzle type, continuity and losses',()=>{
 const lav=pptNozzle({p0:9,T0:808.15,p1:3,m:10,phi:.97,mu:1});assert.equal(lav.converging,false);assert.ok(lav.areaRatio>1);assert.ok(lav.notes.includes('pp.note.laval'));
 close(lav.throatArea*lav.critical.G,10,1e-9);close(lav.exitArea*lav.exit.rho*lav.exit.c,10,1e-9);close(lav.exit.c,.97*lav.exit.cIdeal,1e-9);close(lav.loss,(1-.97**2)*lav.exit.cIdeal**2/2000,1e-9);
 const conv=pptNozzle({p0:9,T0:808.15,p1:6,m:10});assert.equal(conv.converging,true);close(conv.areaRatio,1,1e-12);
 assert.throws(()=>pptNozzle({p0:9,T0:808.15,p1:10,m:10}),/backPressure/);
});
test('Stage: Euler work equals the kinetic-energy balance; efficiency peaks near the optimum u/cf',()=>{
 const input={p0:9,T0:808.15,p2:7.5,reaction:.05,alpha1:13,d:1,n:3000,phi:.96,psi:.92,dBeta:3},r=pptStage(input);
 close(r.work*1e3,(r.c1**2-r.c2**2)/2+(r.w2**2-r.w1**2)/2,1e-6);
 close(r.c1u,r.c1*Math.cos(13*Math.PI/180),1e-9);close(r.u,Math.PI*3000/60,1e-9);
 assert.ok(Math.abs(r.balance)<.05*r.H0,'losses + work ≈ H0');assert.ok(r.efficiency>.8&&r.efficiency<.9);
 const sweep=pptStageSweep(input),best=sweep.reduce((a,b)=>b[1]>a[1]?b:a);close(best[0],r.uRatioOpt,.05);
 const impulse=pptStage({...input,reaction:0});close(impulse.p1,7.5,1e-12);close(impulse.w2,.92*impulse.w1,1e-9);
 assert.throws(()=>pptStage({...input,reaction:1}),/reaction/);
});
test('Baumann: a = 0 reproduces the uncorrected line; moisture lowers the efficiency',()=>{
 const T=calculate('px',6.3,1).state.T+.01,base={p0:6.3,T0:T,pk:.005,eta:.85,steps:30};
 const zero=pptBaumann({...base,a:0});close(zero.work,zero.workDry,1e-9);assert.ok(zero.etaDryOverall>.85,'reheat factor > 1');
 const wet=pptBaumann({...base,a:1});assert.ok(wet.work<wet.workDry&&wet.xk>wet.xks);close(wet.etaOverall,wet.work/wet.Hs,1e-12);
 const sh=pptBaumann({p0:9,T0:808.15,pk:1,eta:.85,a:1,steps:20});close(sh.work,sh.workDry,1e-9);
});
import {ppcHrsg,ppcCombined,ppcSteamGenerator} from '../src/pp-ccgt.js';
test('HRSG: pinch definition, energy balances on gas and water sides',()=>{
 const h=ppcHrsg({gasFlow:500,gasT:873.15,cpGas:1.1,p:8,steamT:813.15,feedT:333.15,pinch:10,approach:5});
 close(h.Tpinch-h.Ts,10,1e-9);close(h.Q,500*1.1*(873.15-h.stackT),1e-6);close(h.Qsh+h.Qev,500*1.1*(873.15-h.Tpinch),1e-6);
 close(h.Q,h.steamFlow*(h.steam.h-h.feed.h),1e-6);assert.equal(h.water.at(-1)[1],813.15);assert.ok(h.stackT>333.15);
 assert.throws(()=>ppcHrsg({gasFlow:500,gasT:800,p:8,steamT:813.15,feedT:333.15}),/gasT/);
});
test('Combined cycle: Brayton temperatures and overall balance',()=>{
 const r=ppcCombined({ambientT:288.15,ratio:17,etaC:.88,etaT:.9,tit:1573.15,airFlow:500,p:8,steamT:813.15,pk:.005});
 close(r.T2,288.15*(1+(17**(.4/1.4)-1)/.88),1e-9);close(r.etaGT,r.Ngt/r.Q1,1e-12);close(r.eta,(r.Ngt+r.Nst)/r.Q1,1e-12);
 assert.ok(r.eta>r.etaGT&&r.eta>.5&&r.eta<.65);close(r.hrsg.Q,r.Nst+r.condenser,1e-6);
});
test('VVER-1000 steam generator: about 750 MW and 1470 t/h',()=>{
 const r=ppcSteamGenerator({p1:15.7,T1in:593.15,T1out:563.15,primaryFlow:4400,p2:6.27,Tfw:493.15,x2:.998,blowdown:.005,U:5});
 close(r.Q,750e3,25e3);close(r.D*3.6,1460,60);close(r.Qeco+r.Qev,r.Q,1e-6);assert.ok(r.dPinch>0&&r.dPinch<r.dHot&&r.dPinch<r.dCold);close(r.area,r.UA/5,1e-9);
 assert.throws(()=>ppcSteamGenerator({T1in:553.15,T1out:548.15}),/pinchNegative/);
});
import {ppdHeatingGraph,ppdChpTurbine} from '../src/pp-chp.js';
test('Heating graph: design point, monotonic temperatures and the break point',()=>{
 const g=ppdHeatingGraph({ti:20,toDesign:-22,tau1:150,tau2:70,tau3:95,n:.25,tBreak:70,toStart:8,step:2}),d=g.rows.at(-1);
 assert.equal(d.to,-22);close(d.tau1,150,1e-9);close(d.tau2,70,1e-9);close(d.tau3,95,1e-9);close(g.mixing,2.2,1e-12);
 for(let i=1;i<g.rows.length;i++)assert.ok(g.rows[i].tau1>g.rows[i-1].tau1&&g.rows[i].tau2>g.rows[i-1].tau2);
 assert.ok(g.toBreak>4&&g.toBreak<6);assert.equal(g.rows[0].supply,70);assert.ok(g.rows[0].broken);
 // At 0 °C a 150/70 graph with 95 °C radiators gives about 87 / 49 °C.
 const zero=g.rows.find(r=>r.to===0);close(zero.tau1,86.7,.2);close(zero.tau2,48.6,.2);
});
test('CHP turbine: power and heat balances, W and physical method',()=>{
 const r=ppdChpTurbine({p0:12.75,T0:828.15,G0:130,pt:.15,Gt:60,pk:.005,tSupply:373.15,tReturn:333.15});
 close(r.N,r.Nhp+r.Nlp,1e-9);close(r.W,r.Nt/r.Qt,1e-12);assert.ok(r.utilization>r.etaE&&r.etaEPhysical>r.etaE);
 // Energy balance of the plant: fuel heat = power/ηem + heat + condenser + boiler loss.
 close(r.Qfuel*.92,r.N/.98+r.Qt+r.Qk,r.Qfuel*1e-9);assert.deepEqual(r.notes,[]);
 const none=ppdChpTurbine({p0:12.75,T0:828.15,G0:130,pt:.15,Gt:0,pk:.005,tSupply:373.15,tReturn:333.15});assert.equal(none.Qt,0);assert.equal(none.W,null);
 assert.throws(()=>ppdChpTurbine({p0:12.75,T0:828.15,G0:130,pt:.15,Gt:140,pk:.005,tSupply:373.15,tReturn:333.15}),/extraction/);
});
import {ppkCondenser,ppkCoolingTower,ppkSatEnthalpy,ppkHumidity} from '../src/pp-condenser.js';
test('Psychrometrics: saturated air at 20 °C matches ASHRAE (57.5 kJ/kg, 14.7 g/kg)',()=>{close(ppkSatEnthalpy(20,.101325),57.55,.3);close(ppkHumidity(20,.101325,1),.01475,.0002);});
test('Condenser: heat balance and terminal difference',()=>{
 const r=ppkCondenser({D:140,x:.9,W:8000,tw1:15,k:3,F:15000});
 close(r.Q,8000*r.cw*r.dtw,1e-6);close(r.ts,15+r.dtw+r.dt,1e-6);close(r.Q,r.NTU*8000*r.cw*r.lmtd,1e-3);
 close(calculate('px',r.pk,0).state.T-273.15,r.ts,1e-6);assert.ok(r.pk>.003&&r.pk<.0045);
 const more=ppkCondenser({D:140,x:.9,W:12000,tw1:15,k:3,F:15000});assert.ok(more.pk<r.pk,'more cooling water lowers the pressure');
});
test('Cooling tower: Merkel number grows with closer approach; operating-line check',()=>{
 const base={L:1000,t1:40,G:900,ta:25,phi:.6},r=ppkCoolingTower({...base,t2:28});
 close(r.twb,19.5,.3);close(r.hout-r.hin,r.ratio*4.186*12,1e-9);assert.ok(r.merkel>.8&&r.merkel<2);close(r.evaporationShare,.017,.004);
 assert.ok(ppkCoolingTower({...base,t2:25}).merkel>r.merkel);
 assert.throws(()=>ppkCoolingTower({...base,t2:19}),/approach/);assert.throws(()=>ppkCoolingTower({...base,t2:28,G:200}),/airLine/);
});

import {ppsScheme} from '../src/pp-scheme.js';
const ppsK1000={template:'k1000',p0:5.88,x0:.995,pRh:1.2,Trh:523.15,pk:.004,power:1e6,etaHP:.82,etaLP:.85};
const ppsK300={template:'k300',p0:23.5,T0:813.15,pRh:3.9,Trh:813.15,pk:.0034,power:3e5,etaHP:.84,etaLP:.88};
test('K-1000-60 scheme closes its energy balance and gives VVER-1000 scale numbers',()=>{
 const r=ppsScheme(ppsK1000);
 assert.ok(Math.abs(r.balance)<1e-6*r.qIn,'balance '+r.balance);
 assert.ok(r.eta>.33&&r.eta<.38,'eta '+r.eta);assert.ok(r.D0*3.6>5000&&r.D0*3.6<6200,'D0 '+r.D0);
 assert.ok(r.Q>2600e3&&r.Q<3100e3,'Q '+r.Q);assert.ok(r.TfeedOut-273.15>215&&r.TfeedOut-273.15<235);
 assert.ok(r.alphaRh>0&&r.sepWater>0);assert.ok(r.heaters.every(h=>h.alpha>=0));assert.equal(r.heaters.length,7);
});
test('K-300-240 scheme closes its balance with reheat',()=>{
 const r=ppsScheme(ppsK300);
 assert.ok(Math.abs(r.balance)<1e-6*r.qIn,'balance '+r.balance);
 assert.ok(r.eta>.44&&r.eta<.50,'eta '+r.eta);assert.ok(r.D0*3.6>800&&r.D0*3.6<950,'D0 '+r.D0);
 assert.ok(r.TfeedOut-273.15>260&&r.TfeedOut-273.15<285);assert.equal(r.alphaRh,0);
 // Higher condenser pressure lowers efficiency.
 assert.ok(ppsScheme({...ppsK300,pk:.008}).eta<r.eta);
});
test('Scheme rejects inconsistent pressures',()=>{
 assert.throws(()=>ppsScheme({...ppsK300,template:'x'}),/pp.error.template/);
 assert.throws(()=>ppsScheme({...ppsK300,p0:5}),/pp.error.schemeP0/);
 assert.throws(()=>ppsScheme({...ppsK300,pk:.03}),/pp.error.schemeOrder/);
 assert.throws(()=>ppsScheme({...ppsK1000,pRh:.5}),/pp.error.schemeReheat/);
 assert.throws(()=>ppsScheme({...ppsK300,power:0}),/pp.error.power/);
});

// Reference cases from student work of the NPP department (Odesa Polytechnic,
// 2026, variant 2): РГР «перший ступінь ЦВТ К-1000-60/3000» and МК1 (nozzle).
import {pptStageDesign,pptNozzleExergy} from '../src/pp-turbine.js';
test('Stage design reproduces the K-1000-60 first HP stage (wet steam, ρ = 0.224)',()=>{
 const r=pptStageDesign({pv:6,xv:.995,p0:5.76,p2:3.816,reaction:.224,alpha1e:14,d:1.303,n:50,G:743,phi:.978,psi:.944,mu1:.989,mu2:Math.sqrt(1-.75*.0688),
  b1:.15,t1:.76,b2:.0254,t2:.6,shroudGap:.5,discLambda:1.3});
 const near=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg}: ${a} vs ${b}`);
 near(r.h0,2776.71,.02,'h0');near(r.s0,5.89022,2e-5,'s0');near(r.H0,78.632,.005,'H0');near(r.p1,4.19,.001,'p1');
 near(r.c1t,349.34,.05,'c1t');near(r.F1,.0971,1e-4,'F1');near(r.F2,.156,6e-4,'F2');near(r.l1*1e3,98.07,.02,'l1');
 near(r.delta1*1e3,2.40,.01,'Δ1');near(r.delta2*1e3,3.83,.01,'Δ2');near(r.l2*1e3,104.30,.02,'l2');
 near(r.alpha1,14.2,.05,'α1');near(r.beta1,33.5,.05,'β1');near(r.w1,151.745,.01,'w1');near(r.w2t,241.47,.01,'w2t');near(r.beta2e,21.4,.05,'β2e');near(r.beta2,22.1,.05,'β2');
 near(r.c2,86.1,.05,'c2');near(r.alpha2,94.3,.05,'α2');near(r.Lu,69.12,.01,'Lu');assert.equal(r.z1,36);assert.equal(r.z2,268);
 near(r.mach1,.755,.001,'M1');near(r.mach2,.524,.001,'M2');
 near(r.lossNozzle,2.66,.01,'nozzle');near(r.lossRotor,3.17,.01,'rotor');near(r.dh2,5.80,.01,'h2−h2s');near(r.lossLeaving,3.71,.01,'c2²/2');
 near(r.extra.shroud,2.48,.01,'shroud');near(r.extra.moisture,1.90,.01,'moisture');near(r.extra.disc,.578,.002,'disc');near(r.discPower,429.3,.2,'Nдт');
 near(r.states.s2.x,.9434,1e-4,'x2');near(r.balance,0,1e-9,'balance');
});
test('Diaphragm seal leakage: subcritical Stodola formula in SI units',()=>{
 const base={pv:6,xv:.995,p0:5.76,p2:3.816,reaction:.224,alpha1e:14,d:1.303,n:50,G:743,phi:.978,psi:.944,mu1:.989,mu2:.974};
 const r=pptStageDesign({...base,seal:{dv:.9,gap:.75,z:6,mu:.975}});
 assert.ok(Math.abs(r.sealCritical-1.788)<.002);assert.equal(r.sealChoked,false);
 const P0=5.76e6,P1=r.p1*1e6,expect=.975*Math.PI*.9*.00075*Math.sqrt((P0*P0-P1*P1)/(6*P0*r.inlet.v));
 assert.ok(Math.abs(r.sealFlow-expect)<1e-9);assert.ok(Math.abs(r.extra.seal-r.H0*r.sealFlow/743)<1e-12);
});
test('Nozzle exergy: MK1 variant 2 (10 MPa, 593 K → 0.1 MPa, φ = 0.95, T₀ = 290.15 K)',()=>{
 const r=pptNozzle({p0:10,T0:593,p1:.1,m:1,phi:.95,mu:1}),ex=pptNozzleExergy(r,290.15);
 assert.ok(Math.abs(r.exit.c-1140.67)<.05,r.exit.c);assert.ok(Math.abs(r.exit.x-.75915)<1e-4);assert.ok(Math.abs(r.critical.p-5.92)<.02,r.critical.p);
 assert.ok(Math.abs(ex.eD-54.71)<.02,ex.eD);assert.ok(Math.abs(ex.gain-650.57)<.05);assert.ok(Math.abs(ex.efficiency-.922)<.0005);
});
import {ppcPoolBoiling,ppcBlowdown} from '../src/pp-ccgt.js';
test('Pool boiling: CKTI example (q = 1e5 W/m², Ts = 551 K) and Labuntsov regime',()=>{
 const p=calculate('tx',551,0).state.p,r=ppcPoolBoiling({p,q:1e5});
 assert.ok(Math.abs(r.alphaCkti-2.56e4)<60,r.alphaCkti);assert.equal(r.C,.0625);assert.ok(r.Re<.01);
 assert.ok(Math.abs(r.dTCkti*r.alphaCkti-1e5)<1e-6);assert.ok(r.alphaLabuntsov>1e4&&r.alphaLabuntsov<1e5);
});
test('Blowdown salt balance: (1 + b)/b without carry-over',()=>{
 const r=ppcBlowdown({D:407,share:.005,Cfw:1});assert.ok(Math.abs(r.Cbw-201)<1e-9);assert.ok(Math.abs(r.P-2.035)<1e-12);
 const k=ppcBlowdown({D:407,share:.005,Cfw:1,K:.001});assert.ok(k.Cbw<201&&Math.abs(k.Cs-k.Cbw*.001)<1e-12);
});
