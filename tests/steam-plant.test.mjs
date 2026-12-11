import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialize,calculate} from '../src/engine.js';
import {steamHeat,condensateLoad,separatorDryness,airInSteam,steamCost,boilerEfficiency,condensateRecovery,desuperheater,steamInjection,safetyValve,SP_API526} from '../src/steam-plant.js';
await initialize(fs.readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));
const rel=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),`${a} vs ${b}`);
const sat=(p,x)=>calculate('px',p,x).state;

test('dry saturated steam gives up its latent heat; superheat and subcooling add heat',()=>{
 const a=steamHeat({p:1});rel(a.q,sat(1,1).h-sat(1,0).h);assert.ok(a.q>2000&&a.q<2020);
 assert.ok(steamHeat({p:1,T:523.15}).q>a.q);assert.ok(steamHeat({p:1,subcooling:20}).q>a.q);
 assert.ok(steamHeat({p:1,x:.95}).q<a.q);assert.throws(()=>steamHeat({p:1,T:300}));
});

test('condensate loads follow the energy balances',()=>{
 const steam={p:.5},q=steamHeat(steam).q,Ts=steamHeat(steam).Tsat;
 rel(condensateLoad('duty',{steam,heat:100}).condensate,100/q);
 rel(condensateLoad('exchanger',{steam,flow:2,T1:283.15,T2:333.15}).heat,2*4.19*50);
 rel(condensateLoad('tank',{steam,mass:1000,T1:283.15,T2:343.15,time:3600}).heat,1000*4.19*60/3600);
 const w=condensateLoad('warmup',{steam,massPerMetre:10,length:100,T0:283.15,time:1800});rel(w.energy,10*100*.49*(Ts-283.15));rel(w.condensate,w.energy/1800/q);
 const air=condensateLoad('air-heater',{steam,volumeFlow:1,T1:273.15,T2:313.15});rel(air.airDensity,101.325/(.287047*273.15));
 const d=condensateLoad('duty',{steam,heat:100,safetyFactor:2});rel(d.design,2*d.condensate);
 assert.throws(()=>condensateLoad('tank',{steam,mass:1,T1:300,T2:Ts+1,time:1}));assert.throws(()=>condensateLoad('duty',{steam,heat:1,safetyFactor:.5}));
});

test('insulation cuts pipe heat loss and matches the cylindrical resistance',()=>{
 const steam={p:1},Ts=steamHeat(steam).Tsat,D=.1143,L=100;
 const bare=condensateLoad('pipe-loss',{steam,outerDiameter:D,length:L,Tamb:293.15,surfaceCoefficient:12});
 rel(bare.perMetre,(Ts-293.15)*Math.PI*D*12/1000);
 const ins=condensateLoad('pipe-loss',{steam,outerDiameter:D,length:L,Tamb:293.15,insulationThickness:.05,insulationConductivity:.04,surfaceCoefficient:10});
 const r1=D/2,r2=r1+.05,R=Math.log(r2/r1)/(2*Math.PI*.04)+1/(2*Math.PI*r2*10);rel(ins.perMetre,(Ts-293.15)/R/1000);
 assert.ok(ins.heat<bare.heat/5);assert.ok(ins.surfaceTemperature>293.15&&ins.surfaceTemperature<313.15);
});

test('separator raises dryness and conserves steam',()=>{
 const r=separatorDryness({p:1,x:.95,efficiency:.9,massFlow:1});rel(r.removed,.045);rel(r.x2*r.outFlow,.95);assert.ok(r.x2>.99&&r.x2<1);assert.ok(r.heatGainPerKg>0);
 rel(separatorDryness({p:1,x:.9,efficiency:1}).x2,1);
});

test('air in steam lowers the condensing temperature by Dalton law',()=>{
 const r=airInSteam({p:.2,airFraction:.1});rel(r.steamPartialPressure,.18);rel(r.Tmix,sat(.18,1).T);assert.ok(r.temperatureDrop>2&&r.temperatureDrop<5);
 rel(airInSteam({p:.2,airFraction:0}).temperatureDrop,0);
});

test('steam cost, boiler efficiency and condensate recovery are mutually consistent',()=>{
 const base={p:1,feedT:353.15,efficiency:.85,fuelPrice:.4,lhv:35000};
 const c=steamCost(base),dh=sat(1,1).h-calculate('pt',1,353.15).state.h;rel(c.dh,dh);rel(c.fuelPerTonne,1000*dh/(.85*35000));
 const b=boilerEfficiency({p:1,feedT:353.15,steamFlow:1,fuelFlow:dh/(.85*35000),lhv:35000});rel(b.efficiency,.85);
 assert.ok(boilerEfficiency({p:1,feedT:353.15,steamFlow:1,fuelFlow:dh/(.85*35000),lhv:35000,blowdown:.05}).efficiency>.85);
 assert.throws(()=>boilerEfficiency({p:1,feedT:353.15,steamFlow:1,fuelFlow:.001,lhv:35000}));
 const r=condensateRecovery({p:1,condensateFlow:1,condensateT:363.15,makeupT:288.15,efficiency:.85,fuelPrice:.4,lhv:35000,waterCost:2,hours:8000,investment:10000});
 rel(r.tonnesPerYear,28800);rel(r.annualSaving,r.fuelSaving+r.waterSaving);rel(r.paybackYears,10000/r.annualSaving);
});

test('desuperheater: mixing balance closes and the outlet stays superheated',()=>{
 const r=desuperheater({p:1,T:573.15,massFlow:1,T2:473.15,Tw:303.15});
 rel(r.steam.h*1+r.spray*r.water.h,r.outFlow*r.outlet.h,1e-12);assert.ok(r.spray>.08&&r.spray<.085);rel(r.superheat,473.15-r.Tsat,1e-12);
 assert.throws(()=>desuperheater({p:1,T:573.15,massFlow:1,T2:450,Tw:303.15}),/насичення/);
 assert.throws(()=>desuperheater({p:1,T:450,massFlow:1,T2:460,Tw:303.15}),/перегрітою/);
});
test('direct steam injection: steam condenses fully in the water',()=>{
 const r=steamInjection({p:.5,waterFlow:1,T1:283.15,T2:333.15,pw:.101325});
 rel(r.steamFlow*r.steam.h+r.w1.h,r.outFlow*r.w2.h,1e-12);rel(r.heat,r.w2.h-r.w1.h,1e-12);assert.deepEqual(r.notes,[]);
 assert.ok(steamInjection({p:.5,T:523.15,waterFlow:1,T1:283.15,T2:333.15,pw:.101325}).steamFlow<r.steamFlow,'superheated steam needs less flow');
 assert.throws(()=>steamInjection({p:.5,waterFlow:1,T1:283.15,T2:380,pw:.101325}),/насичення/);
 assert.equal(steamInjection({p:.2,waterFlow:1,T1:283.15,T2:333.15,pw:.3}).notes.length,1);
});
test('safety valve: IF97 nozzle integration agrees with the API 520 Napier equation',()=>{
 // 1 in² at 100 psia passes 5150 lb/h by Napier (51.5·A·P): 2336 kg/h through 645.16 mm² at 689.48 kPa.
 for(const p of [.68948,1,5,12,18]){
  const r=safetyValve({p,massFlow:2336/3600,p2:.101325});assert.ok(r.choked);
  assert.ok(Math.abs(r.area/r.napier-1)<.035,`${p}: ${r.area} vs ${r.napier}`);
  assert.ok(r.critical.ratio>.57&&r.critical.ratio<.62);
 }
 rel(safetyValve({p:.68948,massFlow:2336/3600,p2:.101325}).napier,190.5*2336/(689.48*.975),1e-12);
 rel(safetyValve({p:12,massFlow:1,p2:.1}).Kn,(.02764*12000-1000)/(.03324*12000-1061),1e-12);assert.equal(safetyValve({p:10,massFlow:1,p2:.1}).Kn,1);
 const r=safetyValve({p:1,massFlow:2336/3600,p2:.101325});assert.equal(r.orifice[0],'H');assert.ok(SP_API526.every(([,A],i)=>i===0||A>SP_API526[i-1][1]));
 const sub=safetyValve({p:1,massFlow:2336/3600,p2:.8});assert.ok(!sub.choked&&sub.area>r.area);
 const sh=safetyValve({p:1,T:573.15,massFlow:1,p2:.101325});assert.equal(sh.napier,null);assert.ok(sh.notes.some(n=>/Ksh/.test(n)));
 assert.throws(()=>safetyValve({p:1,massFlow:1,p2:1.2}),/Протитиск/);assert.throws(()=>safetyValve({p:1,massFlow:1,p2:.1,Kd:1.2}),/Kd/);
});
