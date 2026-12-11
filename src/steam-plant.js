// Steam-plant balances in the style of steam-system engineering calculators:
// condensate loads, separator dryness, air in steam and steam economics.
// Water/steam states from IF97. Energy in kJ, power in kW, mass flow in kg/s,
// pressure absolute in MPa, temperature in K.
//
// Sources: first-law energy balances; Fourier conduction through a cylindrical
// insulation layer (Incropera, Fundamentals of Heat and Mass Transfer, §3.3);
// Dalton's law for steam–air mixtures; boiler efficiency by the direct
// (input–output) method of ASME PTC 4 / EN 12952-15. Desuperheating by water
// spray and direct steam injection are adiabatic mixing balances. Safety-valve
// sizing: API 520 Part I (10th ed., 2020) — direct integration of the
// isentropic nozzle flow (Annex B, homogeneous equilibrium on the IF97
// isentrope) and, for comparison, the Napier steam equation
// A = 190.5·W/(P1·Kd·Kb·Kc·Kn·Ksh) with Kn = (0.02764·P1 − 1000)/(0.03324·P1 − 1061)
// above 10 339 kPa; effective orifice areas D…T of API 526.
import {calculate} from './engine.js';

function spPositive(n,label){if(!Number.isFinite(n)||n<=0)throw Error(label+' має бути додатним скінченним числом.');return n;}
function spNonNegative(n,label){if(!Number.isFinite(n)||n<0)throw Error(label+' має бути невід’ємним скінченним числом.');return n;}
function spFraction(n,label,allowZero=true){if(!Number.isFinite(n)||n<0||n>1||(!allowZero&&n===0))throw Error(label+' має бути в межах 0…1.');return n;}
function spState(mode,a,b){const r=calculate(mode,a,b);if(!r.state||r.alternatives?.length)throw Error('Не вдалося однозначно визначити стан води/пари.');return r.state;}

// Heat released per kg of steam: from the supply state down to the condensate
// leaving the equipment (saturated at the steam pressure unless subcooled).
export function steamHeat({p,T=null,x=1,subcooling=0}){
 spPositive(p,'Тиск пари');spNonNegative(subcooling,'Переохолодження конденсату');
 const supply=T==null?spState('px',p,spFraction(x,'Сухість')):spState('pt',p,spPositive(T,'Температура пари'));
 if(supply.x==null&&supply.region===1)throw Error('За цих P і T середовище рідке, а не пара.');
 const sat=spState('px',p,0),condensate=subcooling>0?spState('pt',p,sat.T-subcooling):sat;
 const q=supply.h-condensate.h;spPositive(q,'Теплота, що віддає пара');
 return {supply,condensate,q,Tsat:sat.T};
}

const SP_STEEL_CP=0.49; // kJ/(kg·K), carbon steel near 100–200 °C

// kind:
//  'warmup'   — pipe start-up: pipe mass per metre, length, start temperature, time.
//  'pipe-loss' — running loss of a (possibly insulated) pipe at ambient temperature.
//  'tank'     — batch heating of a liquid mass in a given time.
//  'exchanger' — continuous heating of a liquid flow.
//  'air-heater' — heating an air flow (volume at the inlet temperature).
//  'duty'     — known heat duty.
export function condensateLoad(kind,input){
 const steam=steamHeat(input.steam||{});let heat,detail={};
 const safety=input.safetyFactor==null?1:input.safetyFactor;if(!Number.isFinite(safety)||safety<1)throw Error('Коефіцієнт запасу має бути ≥ 1.');
 if(kind==='warmup'){
  const {massPerMetre,length,T0,time,cp=SP_STEEL_CP}=input;spPositive(massPerMetre,'Маса 1 м труби');spPositive(length,'Довжина');spPositive(time,'Час прогріву');spPositive(cp,'Теплоємність металу');
  if(!Number.isFinite(T0)||T0>=steam.Tsat)throw Error('Початкова температура має бути нижчою за температуру насичення.');
  const energy=massPerMetre*length*cp*(steam.Tsat-T0);heat=energy/time;detail={energy,mass:massPerMetre*length};
 }else if(kind==='pipe-loss'){
  const {outerDiameter,length,Tamb,insulationThickness=0,insulationConductivity=0.04,surfaceCoefficient=10}=input;
  spPositive(outerDiameter,'Зовнішній діаметр труби');spPositive(length,'Довжина');spPositive(surfaceCoefficient,'Коефіцієнт тепловіддачі поверхні');spNonNegative(insulationThickness,'Товщина ізоляції');
  if(!Number.isFinite(Tamb)||Tamb>=steam.Tsat)throw Error('Температура довкілля має бути нижчою за температуру пари.');
  const r1=outerDiameter/2,r2=r1+insulationThickness;
  const resistance=(insulationThickness>0?Math.log(r2/r1)/(2*Math.PI*spPositive(insulationConductivity,'Теплопровідність ізоляції')):0)+1/(2*Math.PI*r2*surfaceCoefficient);
  const perMetre=(steam.Tsat-Tamb)/resistance/1000; // kW/m
  heat=perMetre*length;detail={perMetre,surfaceTemperature:steam.Tsat-(steam.Tsat-Tamb)*(insulationThickness>0?Math.log(r2/r1)/(2*Math.PI*insulationConductivity)/resistance:0)};
 }else if(kind==='tank'){
  const {mass,cp=4.19,T1,T2,time}=input;spPositive(mass,'Маса рідини');spPositive(cp,'Теплоємність рідини');spPositive(time,'Час нагріву');
  if(!(Number.isFinite(T1)&&Number.isFinite(T2)&&T2>T1))throw Error('Кінцева температура має бути вищою за початкову.');
  if(T2>=steam.Tsat)throw Error('Кінцева температура рідини має бути нижчою за температуру насичення пари.');
  heat=mass*cp*(T2-T1)/time;detail={energy:mass*cp*(T2-T1)};
 }else if(kind==='exchanger'){
  const {flow,cp=4.19,T1,T2}=input;spPositive(flow,'Витрата рідини');spPositive(cp,'Теплоємність рідини');
  if(!(Number.isFinite(T1)&&Number.isFinite(T2)&&T2>T1))throw Error('Температура на виході має бути вищою за температуру на вході.');
  if(T2>=steam.Tsat)throw Error('Температура на виході має бути нижчою за температуру насичення пари.');
  heat=flow*cp*(T2-T1);
 }else if(kind==='air-heater'){
  const {volumeFlow,T1,T2,p=0.101325}=input;spPositive(volumeFlow,'Об’ємна витрата повітря');spPositive(p,'Тиск повітря');
  if(!(Number.isFinite(T1)&&Number.isFinite(T2)&&T2>T1))throw Error('Температура на виході має бути вищою за температуру на вході.');
  if(T2>=steam.Tsat)throw Error('Температура повітря на виході має бути нижчою за температуру насичення пари.');
  const R=0.287047,rho=p*1000/(R*T1),cp=1.006,mass=volumeFlow*rho;heat=mass*cp*(T2-T1);detail={airDensity:rho,airMass:mass};
 }else if(kind==='duty'){heat=spPositive(input.heat,'Теплове навантаження');}
 else throw Error('Невідомий тип конденсатного навантаження.');
 const condensate=heat/steam.q;
 return {kind,heat,condensate,design:condensate*safety,safetyFactor:safety,q:steam.q,Tsat:steam.Tsat,steam:steam.supply,...detail};
}

// Separator: removes a fraction η of the entrained water.
export function separatorDryness({p,x,efficiency,massFlow=1}){
 spPositive(p,'Тиск');spFraction(x,'Сухість на вході');spFraction(efficiency,'Ефективність сепаратора');spPositive(massFlow,'Витрата');
 const water=(1-x)*massFlow,removed=water*efficiency,outFlow=massFlow-removed,x2=(x*massFlow)/outFlow;
 const before=spState('px',p,x),after=spState('px',p,x2),liquid=spState('px',p,0);
 return {x1:x,x2,removed,outFlow,h1:before.h,h2:after.h,heatGainPerKg:after.h-before.h,liquid};
}

// Air in steam: Dalton's law. airFraction is the volume (mole) fraction of air.
export function airInSteam({p,airFraction}){
 spPositive(p,'Загальний тиск');spFraction(airFraction,'Об’ємна частка повітря');if(airFraction>=1)throw Error('Частка повітря має бути меншою за 1.');
 const ps=p*(1-airFraction),pure=spState('px',p,1),mix=spState('px',ps,1);
 const Ma=28.965,Mw=18.015,massFractionAir=airFraction*Ma/(airFraction*Ma+(1-airFraction)*Mw);
 return {steamPartialPressure:ps,Tpure:pure.T,Tmix:mix.T,temperatureDrop:pure.T-mix.T,massFractionAir,
  notes:['Температура суміші дорівнює температурі насичення за парціальним тиском пари (закон Дальтона). Повітря також погіршує тепловіддачу при конденсації.']};
}

// Steam cost per tonne: fuel to raise the enthalpy from feedwater to steam,
// plus water/treatment cost. fuelPrice per unit of fuel; lhv in kJ per unit.
export function steamCost({p,T=null,feedT,efficiency,fuelPrice,lhv,waterCost=0}){
 spPositive(p,'Тиск пари');spFraction(efficiency,'ККД котла',false);spPositive(fuelPrice,'Ціна палива');spPositive(lhv,'Нижча теплота згоряння');spNonNegative(waterCost,'Вартість води');
 const steam=T==null?spState('px',p,1):spState('pt',p,spPositive(T,'Температура пари')),fw=spState('pt',p,spPositive(feedT,'Температура живильної води'));
 if(fw.region!==1)throw Error('Живильна вода має бути рідкою за тиску котла.');
 const dh=steam.h-fw.h;spPositive(dh,'Приріст ентальпії');
 const fuelPerTonne=1000*dh/(efficiency*lhv),cost=fuelPerTonne*fuelPrice+waterCost;
 return {dh,fuelPerTonne,fuelCostPerTonne:fuelPerTonne*fuelPrice,costPerTonne:cost,energyCostPerGJ:fuelPrice/(lhv/1e6)/efficiency};
}

// Boiler efficiency, direct method: η = ṁs·(hs − hfw) / (ṁf·LHV).
export function boilerEfficiency({p,T=null,feedT,steamFlow,fuelFlow,lhv,blowdown=0}){
 spPositive(p,'Тиск пари');spPositive(steamFlow,'Витрата пари');spPositive(fuelFlow,'Витрата палива');spPositive(lhv,'Нижча теплота згоряння');spFraction(blowdown,'Частка продувки');
 if(blowdown>=1)throw Error('Частка продувки має бути меншою за 1.');
 const steam=T==null?spState('px',p,1):spState('pt',p,spPositive(T,'Температура пари')),fw=spState('pt',p,spPositive(feedT,'Температура живильної води')),bd=spState('px',p,0);
 const feedFlow=steamFlow/(1-blowdown),blowFlow=feedFlow-steamFlow;
 const useful=steamFlow*(steam.h-fw.h)+blowFlow*(bd.h-fw.h),input=fuelFlow*lhv,eta=useful/input;
 if(eta>1)throw Error('ККД більший за 100 %: перевірте витрати й теплоту згоряння.');
 return {efficiency:eta,useful,input,feedFlow,blowdownFlow:blowFlow};
}

// Condensate recovery: saves make-up water and the fuel for heating it.
export function condensateRecovery({p,condensateFlow,condensateT,makeupT,efficiency,fuelPrice,lhv,waterCost=0,hours=8000,investment=0}){
 spPositive(p,'Тиск котла');spPositive(condensateFlow,'Витрата конденсату');spFraction(efficiency,'ККД котла',false);spPositive(fuelPrice,'Ціна палива');spPositive(lhv,'Нижча теплота згоряння');
 spNonNegative(waterCost,'Вартість води');spPositive(hours,'Годин роботи на рік');spNonNegative(investment,'Інвестиції');
 if(!(Number.isFinite(condensateT)&&Number.isFinite(makeupT)&&condensateT>makeupT))throw Error('Температура конденсату має бути вищою за температуру підживлення.');
 const pc=Math.max(p,.101325),c=spState('pt',pc,condensateT),m=spState('pt',pc,makeupT);
 if(c.region!==1||m.region!==1)throw Error('Конденсат і підживлювальна вода мають бути рідкими.');
 const tonnes=condensateFlow*3600*hours/1000,heat=condensateFlow*(c.h-m.h)*3600*hours; // kJ/yr
 const fuel=heat/(efficiency*lhv),saving=fuel*fuelPrice+tonnes*waterCost;
 return {tonnesPerYear:tonnes,heatPerYear:heat,fuelPerYear:fuel,fuelSaving:fuel*fuelPrice,waterSaving:tonnes*waterCost,annualSaving:saving,paybackYears:investment>0?investment/saving:null};
}

// Spray desuperheater: steam (p, T) cooled to T2 by water at Tw; the water is
// taken at the steam pressure (its enthalpy hardly depends on the pressure).
export function desuperheater({p,T,massFlow,T2,Tw}){
 spPositive(p,'Тиск пари');spPositive(massFlow,'Витрата пари');
 const steam=spState('pt',p,spPositive(T,'Температура пари')),sat=spState('px',p,1);
 if(steam.x!=null||steam.T<=sat.T)throw Error('Пара на вході має бути перегрітою.');
 if(!(T2>sat.T))throw Error('Температура після охолоджувача має бути вищою за температуру насичення.');
 if(!(T2<steam.T))throw Error('Температура після охолоджувача має бути нижчою за температуру пари на вході.');
 const water=spState('pt',p,spPositive(Tw,'Температура води'));
 if(water.region!==1||water.T>=sat.T)throw Error('Вода для впорскування має бути недогрітою при тиску пари.');
 const out=spState('pt',p,T2),spray=massFlow*(steam.h-out.h)/(out.h-water.h);
 return {steam,water,outlet:out,Tsat:sat.T,spray,outFlow:massFlow+spray,ratio:spray/massFlow,superheat:T2-sat.T,heat:massFlow*(steam.h-out.h)};
}

// Direct steam injection: water flow heated from T1 to T2 at pressure pw by
// steam (p, T or saturated) that condenses completely in the water.
export function steamInjection({p,T=null,waterFlow,T1,T2,pw}){
 spPositive(p,'Тиск пари');spPositive(waterFlow,'Витрата води');spPositive(pw,'Тиск води');
 const steam=T==null?spState('px',p,1):spState('pt',p,spPositive(T,'Температура пари'));
 if(steam.x==null&&steam.region===1)throw Error('За цих P і T середовище рідке, а не пара.');
 if(!(T2>T1))throw Error('Кінцева температура води має бути вищою за початкову.');
 const satW=spState('px',pw,0);if(!(T2<satW.T))throw Error('Кінцева температура має бути нижчою за температуру насичення при тиску води.');
 const w1=spState('pt',pw,spPositive(T1,'Початкова температура')),w2=spState('pt',pw,T2);
 const steamFlow=waterFlow*(w2.h-w1.h)/(steam.h-w2.h);
 return {steam,w1,w2,TsatWater:satW.T,steamFlow,outFlow:waterFlow+steamFlow,heat:waterFlow*(w2.h-w1.h),ratio:steamFlow/waterFlow,notes:p<pw?['Тиск пари нижчий за тиск води: інжектор не подасть пару без додаткового напору.']:[]};
}

export const SP_API526=[['D',71],['E',126.5],['F',198.1],['G',324.5],['H',506.5],['J',830.3],['K',1185.8],['L',1840.6],['M',2322.6],['N',2800],['P',4116],['Q',7129],['R',10322.6],['T',16774]];
// Isentropic nozzle mass flux G(pt) = ρt·sqrt(2(h0 − ht)), kg/(m²·s), along the
// IF97 isentrope from the relieving state; the throat pressure is the larger of
// the choking pressure (maximum G) and the back pressure.
function spNozzleFlux(s0,p){const st=spState('ps',p,s0.s),c=Math.sqrt(Math.max(0,2000*(s0.h-st.h)));return {p,st,c,G:st.rho*c};}
export function safetyValve({p,T=null,massFlow,p2,Kd=.975,Kb=1,Kc=1}){
 spPositive(p,'Тиск скидання');spPositive(massFlow,'Витрата скидання');spPositive(p2,'Протитиск');
 for(const [k,v] of [['Kd',Kd],['Kb',Kb],['Kc',Kc]])if(!(v>0&&v<=1))throw Error(`Коефіцієнт ${k} має бути в межах 0…1.`);
 if(p2>=p)throw Error('Протитиск має бути нижчим за тиск скидання.');
 const s0=T==null?spState('px',p,1):spState('pt',p,spPositive(T,'Температура пари'));
 if(s0.x==null&&s0.region===1)throw Error('За цих P і T середовище рідке, а не пара.');
 let lo=p*.2,hi=p*.995;const g=(Math.sqrt(5)-1)/2;
 let a=hi-g*(hi-lo),b=lo+g*(hi-lo),fa=spNozzleFlux(s0,a),fb=spNozzleFlux(s0,b);
 for(let i=0;i<60;i++){if(fa.G>fb.G){hi=b;b=a;fb=fa;a=hi-g*(hi-lo);fa=spNozzleFlux(s0,a);}else{lo=a;a=b;fa=fb;b=lo+g*(hi-lo);fb=spNozzleFlux(s0,b);}}
 const crit=spNozzleFlux(s0,(lo+hi)/2),choked=p2<=crit.p,throat=choked?crit:spNozzleFlux(s0,p2);
 const W=massFlow*3600,area=massFlow/(Kd*Kb*Kc*throat.G)*1e6; // mm²
 const P1=p*1e3,Kn=P1>10339?(.02764*P1-1000)/(.03324*P1-1061):1;
 const napier=s0.x!=null?190.5*W/(P1*Kd*Kb*Kc*Kn):null;
 const orifice=SP_API526.find(([,A])=>A>=area)??null;
 const notes=[];if(!choked)notes.push('Докритичне витікання: площа залежить від протитиску; для звичайного клапана перевірте Kb за даними виробника.');
 if(s0.x==null)notes.push('Перегріта пара: формула Napier потребує поправки Ksh з таблиці API 520, тому тут лише прямий розрахунок.');
 if(!orifice)notes.push('Потрібна площа більша за отвір T (16 774 мм²): кілька клапанів.');
 return {inlet:s0,critical:{p:crit.p,ratio:crit.p/p,G:crit.G,c:crit.c,x:crit.st.x},choked,flux:throat.G,area,diameter:Math.sqrt(4*area/Math.PI),napier,Kn,orifice,notes};
}
