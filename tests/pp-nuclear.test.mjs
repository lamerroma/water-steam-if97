import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {initialize,calculate} from '../src/engine.js';
import {ppnDecayFraction,ppnDecayHeat,ppnPressurizer,ppnWaterChemistry,ppnXenon,ppnNaturalCirc} from '../src/pp-nuclear.js';
await initialize(fs.readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));
const close=(a,b,rel=1e-4)=>assert.ok(Math.abs(a-b)<=rel*Math.max(1,Math.abs(b)),`${a} vs ${b}`);
const integrate=(model,P0,T0,opts,a,b)=>{
 const n=400,h=(b-a)/n;let s=0;
 for(let i=0;i<=n;i++){const w=i===0||i===n?1:i%2===0?2:4;s+=w*ppnDecayFraction(model,a+i*h,T0,opts).total;}
 return P0*s*h/3;
};
test('Decay heat: ANS-5.1 + actinides, Way–Wigner and spent-fuel pool boil-off',()=>{
 const r=ppnDecayHeat({model:'ans51',P0:3000,tOpDays:365,tCoolHours:24,safetyFactor:1,poolVolume:1000,poolT0:313.15,poolP:.101325,poolArea:100,boilDepth:5});
 close(r.Pnow,16.48,.01);close(r.fracNow,.00549,.01);
 assert.ok(r.dtBoil>3*3600&&r.dtBoil<6*3600);assert.ok(r.dtUncover>15*3600&&r.dtUncover<30*3600);
 close(r.dtTotal,r.dtBoil+r.dtUncover,1e-9);
 // Verify numerical energy integral matches QboilMJ.
 close(integrate('ans51',3000,365*86400,{safetyFactor:1,R:.7},24*3600,24*3600+r.dtBoil),r.QboilMJ,5e-4);
 const sf=ppnDecayHeat({model:'ans51',P0:3000,tOpDays:365,tCoolHours:24,safetyFactor:1.2,poolVolume:1000,poolT0:313.15,poolP:.101325,poolArea:100,boilDepth:5});
 assert.ok(sf.Pnow>r.Pnow&&sf.dtBoil<r.dtBoil&&sf.notes.includes('pp.note.decaySafetyFactor'));
 const ww=ppnDecayHeat({model:'way-wigner',P0:3000,tOpDays:365,tCoolHours:24,safetyFactor:1,poolVolume:1000,poolT0:313.15,poolP:.101325,poolArea:100,boilDepth:5});
 assert.ok(ww.Pnow>0&&ww.milestones[0].P>ww.milestones.at(-1).P);
 assert.throws(()=>ppnDecayHeat({model:'ans51',P0:3000,tOpDays:365,tCoolHours:24,poolVolume:100,poolT0:313.15,poolP:.101325,poolArea:100,boilDepth:5}),/poolVolume/);
 assert.throws(()=>ppnDecayHeat({model:'ans51',P0:3000,tOpDays:365,tCoolHours:24,poolVolume:1000,poolT0:390,poolP:.101325,poolArea:100,boilDepth:1}),/poolSubcooled/);
});
test('Pressurizer: insurge, outsurge, temperature swing and volume/energy conservation',()=>{
 const ins=ppnPressurizer({p1:15.7,Vtot:79,Vw1:55,surgeMode:'volume',dV:4,Tspray:563.15});
 assert.ok(ins.pIsen>ins.pEq&&ins.pEq>15.7);assert.ok(ins.mSpray>0&&ins.dmSteam<0&&ins.Qheater===0);
 assert.equal(ins.curve.length,25);assert.ok(ins.curve.every(pt=>Number.isFinite(pt.pIsen)&&Number.isFinite(pt.pEq)));
 // Verify spray mass closes constant-volume + enthalpy balance at p = p1.
 const w1=calculate('px',15.7,0).state,g1=calculate('px',15.7,1).state,sp=calculate('pt',15.7,563.15).state;
 close(ins.mCondSpray*(g1.h-w1.h),ins.mSpray*(w1.h-sp.h),1e-9);
 close(4+(ins.mSpray+ins.mCondSpray)*w1.v,ins.mCondSpray*g1.v,1e-9);
 const out=ppnPressurizer({p1:15.7,Vtot:79,Vw1:55,surgeMode:'volume',dV:-4,Tspray:563.15});
 assert.ok(out.pIsen<out.pEq&&out.pEq<15.7);assert.ok(out.Qheater>0&&out.dmSteam>0&&out.mSpray===0);
 const tm=ppnPressurizer({p1:15.7,Vtot:79,Vw1:55,surgeMode:'temp',Vloop:370,Tavg1:578.15,Tavg2:588.15,Tspray:563.15});
 assert.ok(tm.surgeV>8&&tm.surgeV<16&&tm.pEq>15.7);
 assert.throws(()=>ppnPressurizer({p1:15.7,Vtot:79,Vw1:55,surgeMode:'volume',dV:30,Tspray:563.15}),/pzrVolume/);
 assert.throws(()=>ppnPressurizer({p1:15.7,Vtot:79,Vw1:55,surgeMode:'volume',dV:4,Tspray:630}),/pzrSpray/);
});
test('Primary coolant pH_T: pure water, Mesmer pKa, VVER and PWR charge balance',()=>{
 const pure=ppnWaterChemistry({mode:'vver',p:.101325,T:298.15,h3bo3Gkg:0,kMgkg:0});
 close(pure.op.pH,pure.op.pHn,1e-8);close(pure.op.pKaB,9.237,.005);
 const vver=ppnWaterChemistry({mode:'vver',p:15.7,T:573.15,h3bo3Gkg:3,kMgkg:10});
 assert.ok(vver.op.pH>6.8&&vver.op.pH<7.2);assert.ok(vver.op.pH>vver.op.pHn);
 assert.ok(Math.abs(vver.op.chargeBalance)<1e-10);
 assert.ok(vver.curve.length>=20);
 const pwr=ppnWaterChemistry({mode:'pwr',p:15.7,T:573.15,bPpm:524,liPpm:1.8});
 close(pwr.op.pH,vver.op.pH,.05);assert.ok(Math.abs(pwr.op.chargeBalance)<1e-10);
 const highT=ppnWaterChemistry({mode:'vver',p:15.7,T:593.15,h3bo3Gkg:3,kMgkg:10});
 assert.ok(highT.notes.includes('pp.note.chemHighT'));
 assert.throws(()=>ppnWaterChemistry({mode:'vver',p:15.7,T:623.15,h3bo3Gkg:3,kMgkg:10}),/chemState/);
});
test('Xenon-135 iodine pit: scram peak, dead-time window, steady state and degenerate mu1 === lambda_I',()=>{
 const scram=ppnXenon({phi0:3e13,powerFinalPct:0,sigmaXMb:2,sfSa:.6,rhoMarginPct:4,hours:72});
 close(scram.rhoEq0,2.943,.01);close(scram.rhoPeakPct,4.821,.01);close(scram.tPeakH,7.75,.02);
 assert.ok(scram.deadHours>12&&scram.deadHours<16&&scram.tEnterH>1&&scram.tExitH>scram.tPeakH);
 assert.ok(scram.notes.includes('pp.note.xenonDeadTime'));
 const step50=ppnXenon({phi0:3e13,powerFinalPct:50,sigmaXMb:2,sfSa:.6,rhoMarginPct:4,hours:72});
 assert.ok(step50.rhoPeakPct<scram.rhoPeakPct&&step50.rhoPeakPct>step50.rhoEq0&&step50.deadHours===0);
 const steady=ppnXenon({phi0:3e13,powerFinalPct:100,sigmaXMb:2,sfSa:.6,rhoMarginPct:4,hours:72});
 close(steady.rhoPeakPct,steady.rhoEq0,1e-6);close(steady.rhoEq1,steady.rhoEq0,1e-9);
 // Degenerate case: mu1 === lambda_I => phi1 = (lambda_I - lambda_X)/sigma_X.
 const phiDeg=(Math.LN2/(6.57*3600)-Math.LN2/(9.14*3600))/2e-18;
 const deg=ppnXenon({phi0:3e13,powerFinalPct:100*phiDeg/3e13,sigmaXMb:2,sfSa:.6,rhoMarginPct:4,hours:48});
 assert.ok(Number.isFinite(deg.rhoPeakPct)&&deg.rhoPeakPct>deg.rhoEq0);
});
test('Natural circulation: VVER-1000/440/AP1000 force balance and boiling limit',()=>{
 const v1000=ppnNaturalCirc({p:15.7,Tcold:558.15,dH:7.5,Gnom:17600,dpNom:.65,Qcore:60});
 assert.equal(v1000.boiling,false);
 assert.ok(v1000.op.flowPct>4&&v1000.op.flowPct<7);
 close(v1000.op.dpDrive,v1000.op.dpLoss,1e-2);
 assert.ok(v1000.Qmax>500&&v1000.curve.length===20);
 const v440=ppnNaturalCirc({p:12.26,Tcold:540.15,dH:6.5,Gnom:9800,dpNom:.45,Qcore:28});
 assert.equal(v440.boiling,false);assert.ok(v440.op.flowPct>4&&v440.op.flowPct<7);
 const ap=ppnNaturalCirc({p:15.51,Tcold:554.15,dH:8.2,Gnom:14500,dpNom:.7,Qcore:68});
 assert.equal(ap.boiling,false);assert.ok(ap.op.flowPct>4&&ap.op.flowPct<7);
 const boil=ppnNaturalCirc({p:15.7,Tcold:558.15,dH:7.5,Gnom:17600,dpNom:.65,Qcore:1000});
 assert.equal(boil.boiling,true);assert.ok(boil.notes.includes('pp.note.ncBoiling'));
 assert.throws(()=>ppnNaturalCirc({p:15.7,Tcold:620,dH:7.5,Gnom:17600,dpNom:.65,Qcore:60}),/ncSubcooled/);
});
