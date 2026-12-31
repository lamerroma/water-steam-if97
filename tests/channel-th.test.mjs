import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {initialize} from '../src/engine.js';
import {chSaturation,chVoidFraction,chFrictionGradient,chChen,chBiasi,chZuber,chWallSuperheat,chHeatFluxShape,chChannel,CH_VOID_METHODS,chBundleGeometry,chBezrukovAstakhov,chW3,chSubcooledBoiling,chCladConductivity,chUo2Conductivity,chFuelRod,chCoupledPin,CH_UO2_TMELT,chCriticalFlow} from '../src/channel-th.js';
import {readWorkspace,WORKSPACE_PANELS} from '../src/workspace.js';
await initialize(fs.readFileSync(new URL('../vendor/seuif97_bg.wasm',import.meta.url)));
const close=(a,b,rel=1e-6)=>assert.ok(Math.abs(a-b)<=rel*Math.abs(b),`${a} vs ${b}`);
// Reference values: fluids 1.3.1 / ht 1.2.0 (vendored wheels) with the same
// IF97 saturation properties at 7 MPa, G = 1500 kg/(m²·s), D = 12.5 mm.
const sat=chSaturation(7),D=.0125,G=1500;
test('Saturation properties at 7 MPa come from IF97',()=>{close(sat.Tsat,558.9800228057516,1e-9);close(sat.rhol,739.7236643757099,1e-9);close(sat.hfg,1505132.020955599,1e-9);assert.ok(sat.sigma>.017&&sat.sigma<.018);});
test('Void fraction models match fluids',()=>{
 const ref={.05:[.515964,.281124,.418722,.432104],.2:[.835074,.650048,.702964,.696876],.5:[.952949,.881378,.882196,.86136]};
 for(const [x,values] of Object.entries(ref))CH_VOID_METHODS.forEach((m,i)=>close(chVoidFraction(m,+x,sat),values[i],2e-6));
 assert.equal(chVoidFraction('zivi',0,sat),0);assert.equal(chVoidFraction('zivi',1,sat),1);assert.throws(()=>chVoidFraction('bad',.5,sat),/ch.error.method/);
});
test('Frictional gradients match fluids Lockhart_Martinelli and Friedel',()=>{
 const ref={.05:[11499.535114312606,5195.38482078448],.2:[31522.156244453297,11008.429248095947],.5:[51586.70443588742,22068.43523662716]};
 for(const [x,[lm,fr]] of Object.entries(ref)){close(chFrictionGradient('lockhart-martinelli',{G,x:+x,D,sat}).gradient,lm,1e-9);close(chFrictionGradient('friedel',{G,x:+x,D,sat}).gradient,fr,1e-6);}
 const h=chFrictionGradient('homogeneous',{G,x:0,D,sat});assert.ok(h.gradient>0&&h.Re>1e5);
});
test('Chen flow boiling matches ht Chen_Edelstein; heat-flux form inverts it',()=>{
 close(chChen({G,x:.2,D,sat,Te:8}).h,59427.27779363528,1e-9);
 const r=chChen({G,x:.2,D,sat,q:5e5});close(r.h*r.Te,5e5,1e-6);
});
test('Zuber pool CHF matches ht; wall superheat formulas',()=>{
 close(chZuber({hfg:2256.4e3,rhog:.5904,rhol:958.35,sigma:.0589}),1101497.9219275073,1e-9);
 close(chWallSuperheat('jens-lottes',1e6,6.2),25*Math.exp(-1),1e-12);close(chWallSuperheat('thom',4e6,8.7),45*Math.exp(-1),1e-12);
});
test('Biasi CHF: published functions, low/high-quality branches and range notes',()=>{
 // F(70 bar) and H(70 bar) by hand from the Biasi functions.
 const b=chBiasi({p:7,G:2000,D:.01,x:.2});close(b.F,.7249+.099*70*Math.exp(-.032*70),1e-12);close(b.H,-1.159+.149*70*Math.exp(-.019*70)+8.99*70/(10+4900),1e-12);
 close(b.q1,1.883e3/(1**.4*200**(1/6))*(b.F/200**(1/6)-.2)*1e4,1e-12);assert.equal(b.q,Math.max(b.q1,b.q2));assert.deepEqual(b.notes,[]);
 const low=chBiasi({p:7,G:250,D:.01,x:.3});assert.equal(low.q,low.q2);
 assert.ok(chBiasi({p:7,G:2000,D:.01,x:.2}).q>chBiasi({p:7,G:2000,D:.01,x:.6}).q,'CHF falls with quality');
 assert.deepEqual(chBiasi({p:16,G:50,D:.05,x:-.1}).notes,['ch.note.biasiPressure','ch.note.biasiMassFlux','ch.note.biasiDiameter','ch.note.biasiSubcooled']);
});
test('Chopped cosine shape: peaking factor and symmetry',()=>{
 const s=chHeatFluxShape('cosine',3.7,3.7);close(s.peaking,Math.PI/2,1e-12);close(s.f(0),s.f(3.7),1e-12);
 close(chHeatFluxShape('cosine',3.7,4.2).peaking,1/(2*Math.sin(Math.PI*3.7/8.4)/(Math.PI*3.7/4.2)),1e-12);assert.throws(()=>chHeatFluxShape('cosine',3.7,3),/extrapolated/);
});
test('Heated channel: energy balance, boiling onset order, DNBR and pressure drop',()=>{
 const r=chChannel({p:7,Tin:543.15,G,D,L:3.7,qAvg:5e5,shape:'cosine',Le:4.2,nodes:40});
 const last=r.nodes.at(-1),first=r.nodes[0];
 close((last.h-first.h)*1e3*r.massFlow,r.power,2e-3);
 assert.ok(r.zBoil<r.zSat&&r.zSat<3.7);assert.ok(r.xOut>.15&&r.xOut<.25);assert.equal(r.Tout,r.sat.Tsat);
 assert.ok(r.minDNBR>1&&r.zMin>r.zSat);assert.equal(r.minDNBR,Math.min(...r.nodes.map(n=>n.dnbr)));
 assert.ok(r.dpFric>0&&r.dpAcc>0&&r.dpGrav>0);close(r.dpTotal,r.dpFric+r.dpAcc+r.dpGrav,1e-12);
 const u=chChannel({p:7,Tin:543.15,G,D,L:3.7,qAvg:5e5,shape:'uniform',nodes:10});assert.equal(u.peaking,1);close(u.xOut,r.xOut,1e-3);
 assert.throws(()=>chChannel({p:7,Tin:600,G,D,L:3.7,qAvg:5e5}),/inletSubcooled/);
 const dry=chChannel({p:7,Tin:543.15,G:300,D,L:3.7,qAvg:8e5,shape:'uniform',nodes:20});assert.ok(dry.notes.includes('ch.note.dryout'));
});
test('Channel panel inputs are kept by the project workspace',()=>{
 assert.ok(WORKSPACE_PANELS.includes('channel'));
 const w=readWorkspace({active:'channel',panels:{channel:{inputs:{'ch-calc':'channel','ch-p':'7','ch-shape':'cosine','ch-frictionMethod':'friedel','ui-unit-ch-p':'bar'},calculated:true}}});
 assert.equal(w.panels.channel.inputs['ch-calc'],'channel');
 assert.throws(()=>readWorkspace({active:'channel',panels:{channel:{inputs:{'ch-calc':'evil'},calculated:false}}}),/Невідомий режим/);
});
test('Rod-bundle geometry: VVER-1000, VVER-440 triangular and AP1000 square lattices',()=>{
 const v1000=chBundleGeometry({geometry:'triangular',rodD:.0091,pitch:.01275});
 close(v1000.Dh,.0105978909,1e-6);
 close(chBundleGeometry({geometry:'triangular',rodD:.0091,pitch:.0122}).Dh,.0089351193,1e-6);
 close(chBundleGeometry({geometry:'square',rodD:.0095,pitch:.0126}).Dh,.0117778432,1e-6);
 assert.throws(()=>chBundleGeometry({geometry:'triangular',rodD:.01,pitch:.01}),/ch.error.pitch/);
 assert.throws(()=>chBundleGeometry({geometry:'unknown',D:.01}),/ch.error.method/);
});
test('Bundle CHF: Bezrukov–Astakhov (OKB Gidropress) and Westinghouse W-3 (Tong)',()=>{
 const okb=chBezrukovAstakhov({p:15.7,G:3500,x:0});
 close(okb.q,2.53197e6,1e-4);assert.deepEqual(okb.notes,[]);
 assert.ok(chBezrukovAstakhov({p:15.7,G:3500,x:-.05}).q>okb.q);
 assert.ok(chBezrukovAstakhov({p:15.7,G:3500,x:.1}).q<okb.q);
 assert.deepEqual(chBezrukovAstakhov({p:18,G:500,x:.5}).notes,['ch.note.okbPressure','ch.note.okbMassFlux','ch.note.okbQuality']);
 const s155=chSaturation(15.5);
 const w3=chW3({p:15.5,G:3500,D:.0118,x:0,hin:s155.hl-300e3,sat:s155});
 close(w3.q,2.22446e6,1e-4);assert.deepEqual(w3.notes,[]);
 assert.deepEqual(chW3({p:4,G:1000,D:.025,x:.3}).notes,['ch.note.w3Pressure','ch.note.w3MassFlux','ch.note.w3Diameter','ch.note.w3Quality','ch.note.w3InletSaturated']);
});
test('Subcooled boiling Saha–Zuber OSV and Levy true vapor quality',()=>{
 const s157=chSaturation(15.7);
 // Exact continuity at Pe = 70000 (455/70000 === 0.0065).
 const Gcont=70000*s157.kl/(s157.cpl*.01);
 const th=chSubcooledBoiling({q:8e5,G:Gcont*(1-1e-9),D:.01,xe:-.02,sat:s157});
 const hy=chSubcooledBoiling({q:8e5,G:Gcont*(1+1e-9),D:.01,xe:-.02,sat:s157});
 assert.equal(th.regime,'thermal');assert.equal(hy.regime,'hydrodynamic');close(th.xd,hy.xd,1e-7);
 const before=chSubcooledBoiling({q:8e5,G:3500,D:.0106,xe:th.xd-.05,sat:s157});
 assert.equal(before.osv,false);assert.equal(before.xTrue,0);
 const sub=chSubcooledBoiling({q:1.2e6,G:3500,D:.0106,xe:-.01,sat:s157});
 assert.equal(sub.osv,true);assert.ok(sub.xTrue>0&&sub.xTrue<.05);
 const hi=chSubcooledBoiling({q:8e5,G:3500,D:.0106,xe:.4,sat:s157});
 assert.ok(hi.xTrue>=.4&&hi.xTrue<.41);
});
test('VVER-1000 bundle channel: Bezrukov–Astakhov, Saha–Zuber–Levy and spacer grids',()=>{
 const base=chChannel({p:15.7,Tin:563.15,G:3500,geometry:'triangular',rodD:.0091,pitch:.01275,L:3.53,Le:4.1,qAvg:6e5,shape:'cosine',chfMethod:'bezrukov-astakhov',subcooledVoid:'saha-zuber-levy',nodes:40});
 const withGrids=chChannel({p:15.7,Tin:563.15,G:3500,geometry:'triangular',rodD:.0091,pitch:.01275,L:3.53,Le:4.1,qAvg:6e5,shape:'cosine',chfMethod:'bezrukov-astakhov',subcooledVoid:'saha-zuber-levy',gridCount:15,gridK:.8,nodes:40});
 close(base.Dh,.0105978909,1e-6);
 assert.ok(base.minDNBR>1);assert.ok(base.notes.includes('ch.note.subcooledVoid'));
 assert.ok(withGrids.dpGrid>0);close(withGrids.dpTotal,base.dpTotal+withGrids.dpGrid,1e-6);
 const w3ch=chChannel({p:15.5,Tin:563.15,G:3500,geometry:'square',rodD:.0095,pitch:.0126,L:3.66,qAvg:6e5,shape:'cosine',chfMethod:'w3',nodes:20});
 assert.ok(w3ch.notes.includes('ch.note.w3Uniform'));
 assert.throws(()=>chChannel({p:15.7,Tin:563.15,G:3500,D:.01,L:3,qAvg:5e5,gridCount:-1}),/ch.error.grid/);
});
test('Fuel rod radial conduction: analytical limit, Fink 2000 and VVER central hole',()=>{
 // Exact analytical constant-k check (solid and hollow).
 const solidK=chFuelRod({qLinear:20000,Tf:570,hCoolant:40000,dOut:.0091,cladThickness:.00065,gapH:6000,dPellet:.00757,dHole:0,cladConductivityFn:()=>20,uo2ConductivityFn:()=>3});
 const rCo=.00455,rCi=.0039,rFo=.003785,rFi=.0007;
 close(solidK.Tco,570+20000/(2*Math.PI*rCo*40000),1e-9);
 close(solidK.dTclad,20000/(2*Math.PI*20)*Math.log(rCo/rCi),1e-9);
 close(solidK.dTgap,20000/(2*Math.PI*rFo*6000),1e-9);
 close(solidK.dTfuel,20000/(4*Math.PI*3),1e-9);
 const hollowK=chFuelRod({qLinear:20000,Tf:570,hCoolant:40000,dOut:.0091,cladThickness:.00065,gapH:6000,dPellet:.00757,dHole:.0014,cladConductivityFn:()=>20,uo2ConductivityFn:()=>3});
 const fHole=(rFo*rFo-rFi*rFi-2*rFi*rFi*Math.log(rFo/rFi))/(rFo*rFo-rFi*rFi);
 close(hollowK.dTfuel,20000/(4*Math.PI*3)*fHole,1e-9);
 // Fink 2000 spot checks and E110/Zry-4 conductivity.
 close(chUo2Conductivity(600),5.140,1e-2);close(chUo2Conductivity(1000),3.467,1e-2);close(chUo2Conductivity(2000),2.061,1e-2);
 assert.ok(chCladConductivity('e110',600)>15&&chCladConductivity('zry4',600)>12);
 const vverSolid=chFuelRod({qLinear:17500,Tf:578.15,hCoolant:35000,dOut:.0091,cladThickness:.00065,gapH:6000,dPellet:.00757,dHole:0,cladMaterial:'e110',densityTD:.95});
 const vverHole=chFuelRod({qLinear:17500,Tf:578.15,hCoolant:35000,dOut:.0091,cladThickness:.00065,gapH:6000,dPellet:.00757,dHole:.0014,cladMaterial:'e110',densityTD:.95});
 assert.ok(vverHole.Tmax<vverSolid.Tmax);assert.ok(vverHole.meltingMargin>0&&vverHole.Tmelt===CH_UO2_TMELT);
 const melt=chFuelRod({qLinear:65000,Tf:578.15,hCoolant:35000,dOut:.0091,cladThickness:.00065,gapH:6000,dPellet:.00757,dHole:0,cladMaterial:'e110',densityTD:.95});
 assert.ok(melt.notes.includes('ch.note.fuelMelting'));
 assert.throws(()=>chFuelRod({qLinear:17500,Tf:578.15,hCoolant:35000,dOut:.0091,cladThickness:.00065,gapH:6000,dPellet:.0085,dHole:0}),/ch.error.fuelGeometry/);
});
test('Critical two-phase flow: HEM, Moody (1965) and Henry–Fauske (1971)',()=>{
 const sub=chCriticalFlow({inletKind:'subcooled',p0:15.7,T0:563.15,area:.01});
 assert.ok(sub.hem.G>90000&&sub.moody.G>=sub.hem.G&&sub.henryFauske.G>sub.hem.G);
 close(sub.mHem,sub.hem.G*.01,1e-9);close(sub.mMoody,sub.moody.G*.01,1e-9);close(sub.mHf,sub.henryFauske.G*.01,1e-9);
 assert.ok(sub.henryFauske.N>0&&sub.henryFauske.N<1&&sub.hem.curve.length>50);
 const tpLow=chCriticalFlow({inletKind:'two-phase',p0:7,x0:.05,area:.01});
 assert.ok(tpLow.moody.G>tpLow.hem.G&&tpLow.henryFauske.G>tpLow.hem.G&&tpLow.moody.slip>1);
 const tpMid=chCriticalFlow({inletKind:'two-phase',p0:7,x0:.5,area:.01});
 assert.ok(tpMid.moody.G>tpMid.hem.G&&tpMid.hem.G<tpLow.hem.G&&tpMid.henryFauske.N===1);
 assert.throws(()=>chCriticalFlow({inletKind:'subcooled',p0:7,T0:600,area:.01}),/inletSubcooled/);
 assert.throws(()=>chCriticalFlow({inletKind:'two-phase',p0:7,x0:1.2,area:.01}),/quality/);
});
test('Coupled 2D fuel pin: shifted axial peaks, hollow vs solid, hot pin melting and dryout',()=>{
 const base={p:15.7,Tin:563.15,G:3500,geometry:'triangular',rodD:.0091,pitch:.01275,L:3.53,Le:4.1,qAvg:6e5,shape:'cosine',chfMethod:'bezrukov-astakhov',subcooledVoid:'saha-zuber-levy',gridCount:15,gridK:.8,cladThickness:.00065,gapH:6000,dPellet:.00757,cladMaterial:'e110',densityTD:.95,nodes:100};
 const hollow=chCoupledPin({...base,dHole:.0014});
 const solid=chCoupledPin({...base,dHole:0});
 const L=hollow.nodes.at(-1).z;
 assert.ok(hollow.zMaxTfuel>L/2,'fuel peak shifted above midplane: '+hollow.zMaxTfuel);
 assert.ok(hollow.zMaxTcladOut>hollow.zMaxTfuel,'clad outer peak above fuel peak: '+hollow.zMaxTcladOut);
 assert.ok(hollow.maxTfuel<solid.maxTfuel,'hollow pellet lowers peak UO2 temperature');
 assert.ok(hollow.minMeltingMargin>0&&hollow.maxTfuel<CH_UO2_TMELT);
 assert.ok(hollow.maxQLinear>23000&&hollow.maxQLinear<25000&&hollow.maxTcladIn>hollow.maxTcladOut);
 assert.ok(hollow.notes.includes('ch.note.fuelModel'));
 const hot=chCoupledPin({...base,qAvg:1.9e6,dHole:0,nodes:40});
 assert.ok(hot.notes.includes('ch.note.fuelMelting'));
 const dry=chCoupledPin({p:7,Tin:543.15,G:300,geometry:'square',rodD:.0095,pitch:.0126,L:3.7,qAvg:8e5,shape:'uniform',nodes:20,cladThickness:.00057,gapH:6000,dPellet:.00819,dHole:0,cladMaterial:'zry4'});
 assert.ok(dry.notes.includes('ch.note.dryout'));
 assert.ok(dry.nodes.some(n=>n.Tw==null&&n.TfuelMax==null));
 assert.ok(dry.maxTfuel!=null&&Number.isFinite(dry.maxTfuel));
 assert.throws(()=>chCoupledPin({...base,geometry:'tube'}),/fuelGeometry/);
});
