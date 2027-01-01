import {WATER_MODELS} from './water-models.js';
import {readRankineSweepInput,solveRankineSweep,rankineSweepTable,rankineSweepNotes,rankineSweepSVG,rankineSweepInputRows} from './rankine-sweep.js';
import {rankineCycleTables} from './rankine-library.js';
import {readCycleComparisonInput,compareLibraryCycles,cycleComparisonTable,cycleComparisonSVG,cycleComparisonNotes} from './cycle-library.js';
import {readCycleChartView} from './cycle-chart.js';
import {readCustomCycleInput,solveCustomCycle,customCycleSVG,customCycleRows,customCycleTables,customCycleNotes} from './custom-cycle.js';
import {PROCESS_MODELS} from './process-gas.js';
import {readWaterProcessInput,solveWaterProcess,waterProcessSteps,waterProcessRows,waterProcessSVG} from './water-process.js';
import {readStateComparison,compareHistoryStates,stateComparisonTable,stateComparisonInputRows,stateComparisonReportTables} from './state-comparison.js';
import {readWorkspace} from './workspace.js';
import {solveCycle} from './cycle-study.js';
import {exchangerDesign} from './exchanger-design.js';
import {researchSeries,researchUnit,solveStudyModule} from './research.js';
import {calculate} from './engine.js';
import {turbine,flash,throttle} from './processes.js';
import {compression,heatExchanger} from './engineering.js';
import {pipeFlow,pipeHydraulics} from './flow.js';
import {PP_PANEL} from './power-plant-spec.js';
import {CH_PANEL} from './channel-th-spec.js';
import {STEAM_SYS_FIELDS,STEAM_SYS_CALCS,steamSysValues,steamSysVisible,steamSysRun} from './steam-system-spec.js';
import {calcPanelValues,calcPanelVisible,calcPanelCheck} from './calc-panel-core.js';
import {storedPanelSweep,readPanelSweep,runPanelSweep,panelSweepTable,panelSweepNotes,panelSweepSVG} from './calc-panel-sweep.js';
import {parseNumber} from './units.js';
import {evaluateFnProgram,fnSeriesChartSVG} from './water-functions.js';
import {encodeShareLink} from './share-link.js';
import {batchUnits} from './batch.js';
export const reportEscape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function boundedText(v,max){if(typeof v!=='string'||v.length>max)throw Error('Некоректний текст звіту розрахунку.');return v;}
const REMOVED_REPORT_KINDS=['npp','laboratory','coursework'];
// Panels whose result is stored as the shown table: some need a WASM core that is
// not available when a report is exported. The inputs travel with the table, so
// the source calculation and the verification link recompute everything.
export const SNAPSHOT_REPORT_PANELS=['gases','humid','ice','d2o','seawater','boundaries','comparison','satgrid','batch'];
export function readPanelTable(value){
 const list=(v,max)=>{if(!Array.isArray(v)||v.length>max)throw Error('Некоректна таблиця звіту.');return v;},text=(v,max=600)=>boundedText(v,max);
 if(!value||!SNAPSHOT_REPORT_PANELS.includes(value.panel))throw Error('Некоректна таблиця звіту.');
 const origin=readWorkspace({active:value.panel,panels:{[value.panel]:value.origin}}).panels[value.panel];
 if(!origin)throw Error('Немає входів блоку звіту.');
 return {panel:value.panel,origin:{...origin,calculated:true},method:text(value.method??'',200),given:list(value.given??[],40).map(row=>list(row,3).map(v=>text(v))),notes:list(value.notes??[],30).map(v=>text(v,1500)),
  tables:list(value.tables,6).map(t=>({title:text(t?.title??''),headers:list(t?.headers,15).map(v=>text(v)),rows:list(t?.rows,501).map(row=>list(row,15).map(v=>text(v)))}))};
}
const PANEL_REPORT_KINDS=['power-plant','channel','steam-system','functions'];
const REPORT_KEY_PREFIX=/^(?:pp|ch|steam|fn)\./;
const canonicalStateModes=['pt','ph','ps','satp','satt','px','tx','hs','th','ts','prho','trho','pv','tv','pu','tu','us','vs','hv','uv'];
function reportInterpolate(text,params){return String(text).replace(/\{([a-zA-Z][\w]*)\}/g,(m,name)=>params&&Object.prototype.hasOwnProperty.call(params,name)?String(params[name]):m);}
function makeReportTranslator(options={}){
 if(typeof options.translate==='function')return options.translate;
 const dict=options.labels&&typeof options.labels==='object'?options.labels:globalThis.LOCALIZATION_CATALOGS?.[options.language||'uk'];
 if(dict&&typeof dict==='object')return (key,params)=>Object.prototype.hasOwnProperty.call(dict,key)?reportInterpolate(dict[key],params):key;
 return (key,params)=>reportInterpolate(key,params);
}
const REPORT_UNIT_EN={'МПа':'MPa','кПа':'kPa','Па':'Pa','кПа/м':'kPa/m','кг/с':'kg/s','кг/(м²·с)':'kg/(m²·s)','кг/м³':'kg/m³','т/год':'t/h','кВт':'kW','МВт':'MW','кВт/м²':'kW/m²','кВт/(м²·K)':'kW/(m²·K)','МВт/K':'MW/K','кДж/кг':'kJ/kg','кДж/(кг·K)':'kJ/(kg·K)','кг/(кВт·год)':'kg/(kW·h)','кДж/(кВт·год)':'kJ/(kW·h)','мН/м':'mN/m','мм':'mm','см²':'cm²','м':'m','м²':'m²','м³':'m³','м/с':'m/s','об/хв':'rpm','діб':'d','год':'h','г/кг':'g/kg','мг/кг':'mg/kg','МДж':'MJ','кДж':'kJ','кг':'kg','т':'t','ммоль/кг':'mmol/kg','кДж/моль':'kJ/mol'};
const reportKeyText=(value,t,english=false)=>{if(typeof value!=='string')return value;if(REPORT_KEY_PREFIX.test(value))return t(value);return english&&Object.prototype.hasOwnProperty.call(REPORT_UNIT_EN,value)?REPORT_UNIT_EN[value]:value;};
const reportFnMessage=(t,error)=>!error?'':error.code==='engine'?String(error.params?.message??''):t('fn.error.'+error.code,error.params);
function panelRawFromInputs(fields,prefix,input,defaultsFallback=true){
 const out={};
 for(const [key,[id,,def,opts]] of Object.entries(fields)){
  const full=prefix+'-'+id;
  out[key]=Object.prototype.hasOwnProperty.call(input,full)?String(input[full]):defaultsFallback?(opts?opts[0][0]:String(def)):'';
 }
 return out;
}
export function reportEntryShareLink(entry,baseUrl){
 if(typeof baseUrl!=='string'||!/^https?:\/\//.test(baseUrl)||!entry||entry.kind==='diagram')return null;
 try{
  let payload=null;
  if(PANEL_REPORT_KINDS.includes(entry.kind))payload={module:entry.kind,inputs:entry.input,model:entry.model};
  else if(entry.kind==='panel-table')payload={module:entry.input.panel,inputs:entry.input.origin.inputs,model:entry.input.origin.model||entry.model,source:entry.input.origin.source};
  else if(entry.kind==='state'){
   const mode=entry.input.mode,units=batchUnits(mode),isSat=mode.startsWith('sat');
   payload={module:'general',form:{model:entry.model,mode,a:String(entry.input.a),b:isSat?'':String(entry.input.b),ua:units.a[0],ub:isSat?'':(units.b.includes('K')?'K':units.b[0])}};
  }else if(entry.kind==='flow'&&entry.origin){
   payload={module:'flow',inputs:entry.origin.inputs,model:entry.origin.model||entry.model};
  }else if(entry.kind==='exchanger'){
   const a=entry.input,inputs={};
   for(const k of ['arrangement','hotIn','hotOut','coldIn','coldOut','heatKW','U'])if(a[k]!=null)inputs['hx-'+k]=String(a[k]);
   payload={module:'exchanger',inputs,model:'IF97'};
  }else if(entry.kind==='cycle'){
   const a=entry.input,map={type:'cycle-kind',pLow:'cycle-low',pHigh:'cycle-high',pMid:'cycle-mid',Tmin:'cycle-tmin',Tmax:'cycle-tmax',Tmid:'cycle-tmid',etaT:'cycle-et',etaC:'cycle-ec',flow:'cycle-flow'},inputs={};
   for(const [k,id] of Object.entries(map))if(a[k]!=null)inputs[id]=String(a[k]);
   payload={module:'cycles',inputs,model:entry.model};
  }
  return payload?encodeShareLink(payload,baseUrl):null;
 }catch{return null;}
}
export const reportHasPanelSweep=e=>e.input?.['pp-swOn']==='on'&&e.kind==='power-plant'||e.input?.['ch-swOn']==='on'&&e.kind==='channel';
export function readStudyReport(value){
 if(value==null)return {author:'',assignment:'',intro:'',entries:[]};
 if(!value||typeof value!=='object'||!Array.isArray(value.entries)||value.entries.length>20||JSON.stringify(value).length>1000000)throw Error('Звіт: максимум 20 блоків і 1 МБ.');
 const out={author:boundedText(value.author??'',120),assignment:boundedText(value.assignment??'',200),intro:boundedText(value.intro??'',3000),entries:[]};
 for(const e of value.entries){
  // Reports saved before the learning section was removed may contain its blocks; drop them.
  if(REMOVED_REPORT_KINDS.includes(e?.kind))continue;
  if(!e||!['rankine-sweep','cycle-comparison','custom-cycle','water-process','comparison','state','process','flow','diagram','cycle','exchanger','research','panel-table',...PANEL_REPORT_KINDS].includes(e.kind)||!(['water-process','custom-cycle','cycle-comparison'].includes(e.kind)?PROCESS_MODELS:WATER_MODELS).includes(e.model||'IF97'))throw Error('Некоректний блок звіту.');
  const entry={kind:e.kind,model:e.model||'IF97',title:boundedText(e.title??'',120),comment:boundedText(e.comment??'',3000)};
  if(e.kind==='diagram'){
   const image=boundedText(e.image,300000);if(!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))throw Error('Діаграма має бути PNG.');
   const bytes=atob(image.slice(22));if(bytes.length<24||!bytes.startsWith('\x89PNG\r\n\x1a\n')||bytes.slice(12,16)!=='IHDR')throw Error('Некоректний PNG.');
   const size=offset=>Array.from(bytes.slice(offset,offset+4)).reduce((n,c)=>n*256+c.charCodeAt(0),0);if(size(16)<=0||size(20)<=0||size(16)>5000||size(20)>5000)throw Error('Завелика діаграма.');
   entry.image=image;entry.caption=boundedText(e.caption??'',2000);
  }else{
   if(!e.input||typeof e.input!=='object'||Array.isArray(e.input))throw Error('Немає входів блоку звіту.');
   if(PANEL_REPORT_KINDS.includes(e.kind)){
    const checked=readWorkspace({active:e.kind,panels:{[e.kind]:{inputs:e.input,calculated:true,model:entry.model}}}).panels[e.kind];
    entry.input=checked.inputs;
    if(e.kind==='functions'){
     const fnModel=entry.input['fn-model']||entry.model;
     if(!['IF97','IAPWS-95'].includes(fnModel))throw Error('Невідома формуляція для функцій води й пари.');
     if(!String(entry.input['fn-text']||'').trim())throw Error('Програма функцій порожня.');
     entry.model=fnModel;
    }else entry.model='IF97';
   }else{
    entry.input=e.kind==='rankine-sweep'?readRankineSweepInput(e.input):e.kind==='cycle-comparison'?readCycleComparisonInput(e.input):e.kind==='custom-cycle'?readCustomCycleInput(e.input):e.kind==='water-process'?readWaterProcessInput(e.input):e.kind==='comparison'?readStateComparison(e.input):e.kind==='panel-table'?readPanelTable(e.input):JSON.parse(JSON.stringify(e.input));
   }
   if(e.kind==='state'&&(!canonicalStateModes.includes(entry.input.mode)||!Number.isFinite(entry.input.a)||!Number.isFinite(entry.input.b)))throw Error('Некоректний стан звіту.');
   if(e.kind==='process'&&(!['turbine','flash','throttle','pump','compressor','heat-exchanger'].includes(entry.input.type)||!Array.isArray(entry.input.args)||!entry.input.args.every(Number.isFinite)))throw Error('Некоректний процес звіту.');
   if(e.kind==='flow'&&entry.input.fluidModel!=null)boundedText(entry.input.fluidModel,120);
   if(e.kind==='rankine-sweep'&&entry.model!==entry.input.config.model)throw Error('Study model mismatch.');
   if(e.kind!=='rankine-sweep')evaluateReportEntry(entry); // Imported results and arbitrary HTML are never accepted.
  }
  if(e.kind==='custom-cycle'&&e.view!=null)entry.view=readCycleChartView(e.view);
  if(e.origin&&e.kind==='flow')entry.origin=readWorkspace({active:'flow',panels:{flow:e.origin}}).panels.flow;
  out.entries.push(entry);
 }
 return out;
}
export function evaluateReportEntry(e,options={}){
 const a=e.input,t=makeReportTranslator(options);
 if(e.kind==='power-plant'||e.kind==='channel'){
  const cfg=e.kind==='power-plant'?PP_PANEL:CH_PANEL,prefix=cfg.prefix,calc=a[prefix+'-calc']||Object.keys(cfg.calcs)[0];
  if(!Object.hasOwn(cfg.calcs,calc))throw Error('Невідомий розрахунок панелі '+e.kind+'.');
  const raw=panelRawFromInputs(cfg.fields,prefix,a),values=calcPanelValues(cfg,calc,raw),bad=calcPanelCheck(cfg,calc,values);
  if(bad)throw Error(t(cfg.i18n+'.error.number',{field:t(cfg.i18n+'.f.'+bad.field)}));
  const r=cfg.calcs[calc].run(values,t);
  // Validation alone is cheap; only the exported document recomputes every point.
  const study=storedPanelSweep(cfg,a,parseNumber);if(study)readPanelSweep(cfg,calc,values,study);
  return {model:'IF97',calc,sweep:study&&options.sweep?runPanelSweep(cfg,calc,values,study,t):null,formulaKey:`${cfg.i18n}.formula.${calc}`,panelConfig:cfg,panelValues:values,rows:r.rows,table:r.table||null,extraTables:r.extraTables||[],svg:r.svg||'',extraSvgs:r.extraSvgs||[],notes:r.notes||[],states:[],input:a};
 }
 if(e.kind==='steam-system'){
  const calc=a['steam-calc']||Object.keys(STEAM_SYS_CALCS)[0];
  if(!Object.hasOwn(STEAM_SYS_CALCS,calc))throw Error('Невідомий розрахунок паросистем.');
  const raw=panelRawFromInputs(STEAM_SYS_FIELDS,'steam',a),values=steamSysValues(calc,raw),visible=steamSysVisible(calc,values);
  for(const k of visible){const [id,,,opts]=STEAM_SYS_FIELDS[k];if(!opts&&!Number.isFinite(values[k]))throw Error(t('steam.error.number',{field:t('steam.f.'+id)}));}
  const r=steamSysRun(calc,values,t);
  return {model:'IF97',calc,formulaKey:`steam.formula.${calc==='condensate-load'?'load.'+values.loadKind:calc}`,panelValues:values,rows:r.rows,notes:r.notes||[],states:[],input:a};
 }
 if(e.kind==='functions'){
  const model=a['fn-model']||e.model||'IF97',text=String(a['fn-text']||'');
  if(!['IF97','IAPWS-95'].includes(model))throw Error('Невідома формуляція для функцій води й пари.');
  const fn=evaluateFnProgram(text,{model});
  if(!fn.lines.length)throw Error('Програма функцій порожня.');
  return {model:fn.model,fnResult:fn,rows:[],tables:[],notes:[],states:[],input:a};
 }
 if(e.kind==='rankine-sweep'){const q=solveRankineSweep(a);return {rankineSweep:q,model:q.input.config.model,states:[],rows:[],tables:[rankineSweepTable(q)],notes:rankineSweepNotes(),input:q.input};}
 if(e.kind==='cycle-comparison'){const q=compareLibraryCycles(a);return {cycleComparison:q,model:q.results.map(r=>r.model).join(' / '),states:q.results.flatMap((r,i)=>r.states.map(s=>({...s,name:(i?'B:':'A:')+s.name}))),rows:[],tables:[cycleComparisonTable(q),...q.results.flatMap((r,i)=>rankineCycleTables(r).map(t=>({...t,title:(i?'B: ':'A: ')+t.title})))],notes:cycleComparisonNotes(q),input:q.input};}
 if(e.kind==='custom-cycle'){const q=solveCustomCycle(a,e.model);return {customCycle:q,model:q.model,states:q.states,rows:customCycleRows(q),notes:customCycleNotes(q),tables:customCycleTables(q),input:q.input};}
 if(e.kind==='water-process'){const q=solveWaterProcess(a,e.model);return {waterProcess:q,model:q.model,input:q.input,states:q.states,rows:waterProcessRows(q),notes:waterProcessSteps(q)};}
 if(e.kind==='panel-table')return {states:[],rows:[],tables:a.tables,notes:a.notes,model:a.method,input:a};
 if(e.kind==='comparison'){const c=compareHistoryStates(a);return {states:[],rows:[],tables:[stateComparisonTable(a)],model:[...new Set(c.states.map(q=>q.model))].join(' / '),input:c.input,notes:['Δ = state − reference; % = 100(state − reference)/|reference|. Percent uses Kelvin and absolute pressure, independent of displayed units. Missing or zero reference: no percentage.']};}
 if(e.kind==='state'){const r=calculate(a.mode,a.a,a.mode.startsWith('sat')?undefined:a.b,e.model);return {states:r.state?[r.state]:[r.saturation.liquid,r.saturation.vapor],rows:[],notes:[...((r.state?.notes)||[]),'Canonical inputs: MPa (absolute), K, kJ/kg, kJ/(kg K), fraction according to mode.','ρ = 1/v; u = h − 1000pv.'],input:a};}
 if(e.kind==='process'){
  const expected={turbine:[5],flash:[4,5],throttle:[3],pump:[5],compressor:[5],'heat-exchanger':[9]};if(!expected[a.type]?.includes(a.args.length))throw Error('Некоректна кількість аргументів процесу.');
  const r=a.type==='turbine'?turbine(...a.args,e.model):a.type==='flash'?flash(...a.args,...(a.args.length===4?[0]:[]),e.model):a.type==='throttle'?throttle(...a.args,e.model):a.type==='heat-exchanger'?heatExchanger(...a.args,e.model):compression(a.type,...a.args,e.model);
  return {states:[r.inlet,r.ideal,r.outlet,r.coldInlet,r.coldOutlet].filter(Boolean),rows:Object.entries(r).filter(([,v])=>typeof v==='number').map(([k,v])=>[k,v,k==='eta'?'-':k.toLowerCase().includes('flow')?'kg/s':['work','hotDrop','coldRise'].includes(k)?'kJ/kg':['power','heat'].includes(k)?'kW':'-']),notes:['P: MPa absolute; T: K; η: fraction; flow: kg/s; heat/power: kW.',a.type==='flash'?'Adiabatic flash: h₂ = h₁; ṁvapor = x₂ṁ; ṁliquid = (1−x₂)ṁ. Saturated inlet flag 1 specifies liquid (x₁ = 0), ignoring T₁.':a.type==='throttle'?'Adiabatic throttling: h₂ = h₁; no shaft work.':a.type==='heat-exchanger'?'Adiabatic two-stream exchanger: Q = ṁhot(hhot,in−hhot,out) = ṁcold(hcold,out−hcold,in).':'Steady adiabatic turbomachinery: wt = η(h₁−h₂s); wp = (h₂s−h₁)/η; power = ṁw.'],input:a};
 }
 if(e.kind==='flow'){
  const r=pipeFlow(a.flow),h=a.hydraulics?pipeHydraulics(r,a.hydraulics):null;
  const units={area:'m²',mu:'Pa·s',nu:'m²/s',mass:'kg/s',volume:'m³/s',velocity:'m/s',rho:'kg/m³',diameter:'m',standardVolume:'m³/s',length:'m',roughness:'m',heightDifference:'m',pressureDifference:'Pa',dynamicPressure:'Pa',frictionPressure:'Pa',localPressure:'Pa',lossPressure:'Pa',lossHead:'m',requiredHead:'m',pumpHead:'m',hydraulicPower:'W',shaftPower:'W'};
  return {states:[],rows:Object.entries({...r,...h}).filter(([,v])=>typeof v==='number'||v===null).map(([k,v])=>[k,v,units[k]||'-']),notes:h?['Fluid properties are fixed input values; the original property source is recorded in the model label.','ΔP = (λL/D + Σζ)ρw²/2; λDarcy = 4λFanning; Re = ρwD/μ.','H = max(0, ΔP/(ρg) + Δz + ΔPboundary/(ρg)); Pshaft = ρgQH/η; g = 9.80665 m/s².','Single-phase incompressible liquid, constant properties, developed round-pipe flow. Transitional Re: 2300…4000, no unique friction/power.']:r.notes,input:a};
 }
 if(e.kind==='cycle'){const q=solveCycle(a,e.model);return {states:q.states,rows:['turbine','compressor','heat','rejected','net','efficiency','power','flow','balanceResidual','extractionFraction'].map(k=>[k==='heat'?'heatInSpecific':k,q[k]??null,k==='power'?'kW':k==='flow'?'kg/s':['efficiency','extractionFraction'].includes(k)?'-':'kJ/kg']),notes:[...q.assumptions,'qᵢₙ − qₒᵤₜ = wₙₑₜ; η = wₙₑₜ/qᵢₙ; N = ṁwₙₑₜ.'],model:q.model,input:a};}
 if(e.kind==='exchanger'){const q=exchangerDesign(a);return {states:[],rows:['heatKW','U','delta1','delta2','lmtd','UA','area'].map(k=>[k==='heatKW'?'heat':k==='area'?'heatTransferArea':k,q[k],{heatKW:'kW',U:'W/(m² K)',area:'m²',UA:'W/K'}[k]||'K']),notes:q.assumptions,model:'LMTD',input:a};}
 if(e.kind==='research'){const rows=researchSeries(a),keys=a.module==='exchanger'?['area','lmtd']:['netKW','efficiency','outletX'];return {states:[],rows:[],tables:[{headers:[a.parameter+' ['+researchUnit(a.parameter)+']',...keys.map(k=>k+' ['+researchUnit(k)+']'),'Status'],rows:rows.map(q=>[q.value,...keys.map(k=>q[k]??null),q.error||'OK'])}],model:solveStudyModule(a.module,a.base,a.model).model,notes:['Один параметр змінюється; інші входи та модель зафіксовані. Неприпустимі точки показано з причиною; лінія графіка на них розривається.'],input:a};}
 return {states:[],rows:[],notes:[],input:{}};
}
function panelReportInputRows(kind,r,tKey,english=false){
 const isSteam=kind==='steam-system',fields=isSteam?STEAM_SYS_FIELDS:r.panelConfig.fields,i18n=isSteam?'steam':r.panelConfig.i18n;
 const visible=isSteam?steamSysVisible(r.calc,r.panelValues):calcPanelVisible(r.panelConfig,r.calc,r.panelValues);
 const rows=[[tKey(i18n+'.f.calc'),tKey(i18n+'.calc.'+r.calc),'']];
 for(const k of visible){
  const [id,unit,,opts]=fields[k],val=r.panelValues[k];
  const shown=opts?reportKeyText(opts.find(([v])=>v===val)?.[1]??val,tKey,english):val;
  rows.push([tKey(i18n+'.f.'+id),shown,reportKeyText(unit,tKey,english)]);
 }
 return rows;
}
function panelSweepReportHTML(r,tKey,esc,num,table,english){
 const q=r.sweep,s=(k,v)=>tKey('calcPanel.sweep.'+k,v),label=(key,unit)=>tKey(key)+(unit?', '+reportKeyText(unit,tKey,english):''),[id,unit]=r.panelConfig.fields[q.param];
 if(!q.metrics.length)return `<h3>${esc(s('title'))}</h3><p>${esc(s('noPoints'))}</p>`;
 const xLabel=label(r.panelConfig.i18n+'.f.'+id,unit),yLabel=label(q.metric,q.metrics.find(m=>m.key===q.metric).unit);
 const tbl=panelSweepTable(q,q.metric,{number:'№',param:xLabel,value:yLabel,delta:s('delta'),pct:'Δ, %',status:s('status')},{valid:s('valid'),message:m=>REPORT_KEY_PREFIX.test(m)?tKey(m):s('invalid')});
 return `<h3>${esc(s('title'))}: ${esc(xLabel)}</h3>${panelSweepSVG(q,q.metric,{xLabel,yLabel,pointsLabel:s('points'),baseLabel:s('current')})}${table(tbl.headers,tbl.rows.map(row=>row.map(v=>v==null?'—':typeof v==='string'?v:num(v))))}${panelSweepNotes(q).map(n=>`<p>${esc(s('notePoints',{points:n.points})+' '+reportKeyText(n.note,tKey,english))}</p>`).join('')}`;
}
function functionsReportBlockHTML(r,tKey,esc,num,t,english=false){
 const lines=r.fnResult.lines,charts=[];
 const body=lines.map(l=>{
  const noteHTML=(l.notes||[]).map(n=>`<div class="fn-note">${esc(tKey('fn.note.'+n))}</div>`).join('');
  if(l.error)return `<tr><td>${l.line}</td><td><code>${esc(l.source)}</code></td><td colspan="2">${esc(reportFnMessage(tKey,l.error))}</td></tr>`;
  if(l.rows){
   const au=reportKeyText(l.argumentUnit||'',tKey,english),vu=reportKeyText(l.unit||'',tKey,english);
   const svg=fnSeriesChartSVG(l,{argUnit:au,valUnit:vu});if(svg)charts.push(svg);
   const inner=l.rows.map(pt=>`<tr><td>${esc(num(pt.argument))}</td><td>${pt.error?esc(reportFnMessage(tKey,pt.error)):esc(num(pt.value))}</td></tr>`).join('');
   return `<tr><td>${l.line}</td><td><code>${esc(l.source)}</code>${noteHTML}</td><td colspan="2"><table><thead><tr><th>${esc(l.argument)}${au?', '+esc(au):''}</th><th>${esc(t('Значення','Value'))}${vu?', '+esc(vu):''}</th></tr></thead><tbody>${inner}</tbody></table></td></tr>`;
  }
  return `<tr><td>${l.line}</td><td><code>${esc(l.source)}</code>${noteHTML}</td><td>${esc(num(l.value))}</td><td>${esc(reportKeyText(l.unit||'',tKey,english))}</td></tr>`;
 }).join('');
 return `<table><thead><tr><th>№</th><th>${esc(t('Формула','Formula'))}</th><th>${esc(t('Значення','Value'))}</th><th>${esc(t('Одиниця','Unit'))}</th></tr></thead><tbody>${body}</tbody></table>${charts.join('')}`;
}
export function studyReportHTML(title,report,{language='uk',version='',build='',translate,labels,baseUrl}={}){
 const english=language==='en',esc=reportEscape,num=v=>Number.isFinite(v)?String(Number(v.toPrecision(10))):'—',t=(uk,en)=>english?en:uk;
 const tKey=makeReportTranslator({language,translate,labels});
 const table=(headers,rows,className='')=>`<table${className?` class="${esc(className)}"`:''}><thead><tr>${headers.map(v=>`<th>${esc(v)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
 const blocks=report.entries.map((e,i)=>{
  const isPanelCalc=e.kind==='power-plant'||e.kind==='channel'||e.kind==='steam-system';
  const r=e.kind==='diagram'?null:evaluateReportEntry(e,{language,translate:tKey,sweep:true});
  const shareUrl=reportEntryShareLink(e,baseUrl);
  const verifyHTML=shareUrl?`<p class="verify-link">${esc(t('Посилання для перевірки','Verification link'))}: <a href="${esc(shareUrl)}">${esc(t('Відкрити розрахунок у калькуляторі','Open calculation in calculator'))}</a></p>`:'';
  if(e.kind==='diagram')return `<section><h2>${i+1}. ${esc(e.title)}</h2><p>${esc(t('Модель','Model'))}: ${esc(e.model)} · ${esc(reportKindLabel(e.kind,language))}</p><img src="${e.image}" alt="${esc(e.title)}"><p>${esc(e.caption)}</p><p class="comment" data-i18n-ignore>${esc(e.comment)}</p></section>`;
  if(e.kind==='panel-table')return `<section><h2>${i+1}. ${esc(e.title)}</h2><p>${esc(t('Модель','Model'))}: ${esc(r.model||'—')}</p>${r.input.given.length?`<h3>${t('Вихідні дані','Inputs')}</h3>${table([t('Параметр','Parameter'),t('Задано','Given'),t('Одиниця','Unit')],r.input.given)}`:''}<h3>${t('Результат','Result')}</h3>${r.tables.map(q=>(q.title?`<p>${esc(q.title)}</p>`:'')+table(q.headers,q.rows)).join('')}${r.notes.length?`<h3>${t('Формули та припущення','Formulas and assumptions')}</h3>${r.notes.map(v=>`<p>${esc(v)}</p>`).join('')}`:''}<p>${esc(t('Таблицю збережено в момент додавання до звіту.','The table was stored when it was added to the report.'))}</p><p class="comment" data-i18n-ignore>${esc(e.comment)}</p>${verifyHTML}</section>`;
  if(isPanelCalc){
   const inputs=panelReportInputRows(e.kind,r,tKey,english).map(([k,v,u])=>[k,typeof v==='number'?num(v):v,u]);
   const resultRows=r.rows.map(([k,v,u])=>[tKey(k),v==null?'—':typeof v==='string'?reportKeyText(v,tKey,english):num(v),reportKeyText(u,tKey,english)]);
   const renderTbl=tbl=>(tbl.title?`<h3>${esc(reportKeyText(tbl.title,tKey,english))}</h3>`:'')+table(tbl.columns.map(([k,u])=>tKey(k)+(u?', '+reportKeyText(u,tKey,english):'')),tbl.rows.map(row=>row.map(v=>v==null?'—':typeof v==='string'?reportKeyText(v,tKey,english):num(v))));
   const extraTable=(r.table?renderTbl(r.table):'')+(r.extraTables||[]).map(renderTbl).join('');
   const extraSvgHTML=(r.extraSvgs||[]).map(x=>(x.title?`<h3>${esc(reportKeyText(x.title,tKey,english))}</h3>`:'')+x.svg).join('');
   const noteList=[tKey(r.formulaKey),...r.notes.map(n=>reportKeyText(n,tKey,english))];
   return `<section><h2>${i+1}. ${esc(e.title)}</h2><p>${esc(t('Модель','Model'))}: ${esc(r.model)} · ${esc(reportKindLabel(e.kind,language))}</p><h3>${t('Вихідні дані (канонічні SI)','Inputs (canonical SI)')}</h3>${table([t('Параметр','Parameter'),t('Задано','Given'),t('Одиниця','Unit')],inputs)}${r.svg||''}${extraSvgHTML}${table([t('Величина','Quantity'),t('Значення','Value'),t('Одиниця','Unit')],resultRows)}${extraTable}${r.sweep?panelSweepReportHTML(r,tKey,esc,num,table,english):''}<h3>${t('Формули та припущення','Formulas and assumptions')}</h3>${noteList.map(v=>`<p>${esc(v)}</p>`).join('')}<p class="comment" data-i18n-ignore>${esc(e.comment)}</p>${verifyHTML}</section>`;
  }
  if(e.kind==='functions'){
   const modelRow=[[t('Формуляція','Formulation'),r.model,'—']];
   return `<section><h2>${i+1}. ${esc(e.title)}</h2><p>${esc(t('Модель','Model'))}: ${esc(r.model)} · ${esc(reportKindLabel(e.kind,language))}</p><h3>${t('Вихідні дані (канонічні SI)','Inputs (canonical SI)')}</h3>${table([t('Параметр','Parameter'),t('Задано','Given'),t('Одиниця','Unit')],modelRow)}${functionsReportBlockHTML(r,tKey,esc,num,t,english)}<h3>${t('Формули та припущення','Formulas and assumptions')}</h3><p>${esc(t('Базові одиниці: МПа, °C для t, K для T, кДж/кг, кДж/(кг·K), кг/м³, м³/кг.','Base units: MPa, °C for t, K for T, kJ/kg, kJ/(kg·K), kg/m³, m³/kg.'))}</p><p class="comment" data-i18n-ignore>${esc(e.comment)}</p>${verifyHTML}</section>`;
  }
  return `<section><h2>${i+1}. ${esc(e.title)}</h2><p>${esc(t('Модель','Model'))}: ${esc(e.kind==='flow'?(e.input.fluidModel||t('Задані властивості','Specified properties')):(r?.model||e.model))} · ${esc(reportKindLabel(e.kind,language))}</p>${e.kind==='rankine-sweep'?['efficiency','work','y','moisture'].map(k=>rankineSweepSVG(r.rankineSweep,k,english)).join('')+`<p>${r.rankineSweep.bestIndex===null?t('Допустимих точок немає','No valid points'):t('Найбільший ККД серед розрахованих точок:','Largest efficiency among sampled points:')+' '+(r.rankineSweep.bestIndex+1)}</p>`:''}${e.kind==='cycle-comparison'?cycleComparisonSVG(r.cycleComparison,e.input.kind,english)+`<p>${e.input.slots.map((v,i)=>`${i?'B':'A'}: ${esc(v.name)} · ${v.model} · ${esc(v.input.fluid)}`).join('; ')}</p>`:''}${e.kind==='custom-cycle'?(e.view?[e.view.kind]:['ts','hs','pv']).map(k=>customCycleSVG(r.customCycle,k,english,-1,{range:e.view?.ranges[k],guides:e.view?.guides})).join('')+`<p>${r.customCycle.converged?t('Точність підтверджено','Accuracy verified'):t('Допуск не досягнуто','Tolerance not achieved')} · ${r.customCycle.input.closed?t('Замкнений цикл','Closed cycle'):t('Відкритий шлях','Open path')}</p>`:''}${e.kind==='water-process'?waterProcessSVG(r.waterProcess,'ts',english)+waterProcessSVG(r.waterProcess,'hs',english)+`<p>${r.waterProcess.converged?t('Точність підтверджено','Accuracy verified'):t('УВАГА: допуск не досягнуто','WARNING: tolerance not achieved')}</p>`:''}<h3>${t('Вихідні дані (канонічні SI)','Inputs (canonical SI)')}</h3>${e.kind==='comparison'?'<div data-i18n-ignore>':''}${table([t('Параметр','Parameter'),t('Задано','Given'),t('Одиниця','Unit')],reportInputRows(e,english),e.kind==='comparison'?'comparison-inputs':'')}${e.kind==='comparison'?'</div>':''}${r.states.length?table(['ID','p [MPa abs]','T [K]','h [kJ/kg]','s [kJ/(kg K)]','x [-]'],r.states.map((q,j)=>[q.name||String(j+1),num(q.p),num(q.T),num(q.h),num(q.s),num(q.x)])):''}${e.kind==='state'?r.states.map((q,j)=>`<h3>${esc(q.phase||String(j+1))}</h3>${table([t('Властивість','Property'),t('Значення','Value'),t('Одиниця','Unit')],[['rho','kg/m³'],['v','m³/kg'],['u','kJ/kg'],['cp','kJ/(kg K)'],['cv','kJ/(kg K)'],['w','m/s'],['mu','Pa·s'],['lambda','W/(m K)']].map(([key,unit])=>[key,num(q[key]),unit]))}`).join(''):''}${r.rows.length?table([t('Величина','Quantity'),t('Значення','Value'),t('Одиниця','Unit')],(e.kind==='custom-cycle'?customCycleRows(r.customCycle,english):e.kind==='water-process'?waterProcessRows(r.waterProcess,english):r.rows).map(([k,v,u])=>[reportMetricLabel(k,language),num(v),u])):''}${(e.kind==='rankine-sweep'?[rankineSweepTable(r.rankineSweep,english)]:e.kind==='cycle-comparison'?[cycleComparisonTable(r.cycleComparison,english),...r.cycleComparison.results.flatMap((q,i)=>rankineCycleTables(q,english).map(t=>({...t,title:(i?'B: ':'A: ')+t.title})))]:e.kind==='custom-cycle'?customCycleTables(r.customCycle,english):e.kind==='comparison'?stateComparisonReportTables(e.input,language):(r.tables||[])).map(q=>(q.title?`<h3${e.kind==='comparison'?' data-i18n-ignore':''}>${esc(q.title)}</h3>`:'')+table(q.headers,q.rows.map(row=>row.map(v=>typeof v==='number'?num(v):v??'—')),q.className||'')).join('')}<h3>${t('Формули та припущення','Formulas and assumptions')}</h3>${(e.kind==='rankine-sweep'?rankineSweepNotes(english):e.kind==='cycle-comparison'?cycleComparisonNotes(r.cycleComparison,english):e.kind==='custom-cycle'?customCycleNotes(r.customCycle,english):e.kind==='water-process'?waterProcessSteps(r.waterProcess,english):r.notes).map(v=>`<p>${esc(english?reportNoteEnglish(v):(REPORT_NOTE_UK[v]||v))}</p>`).join('')}<p class="comment" data-i18n-ignore>${esc(e.comment)}</p>${verifyHTML}</section>`;
 }).join('');
 return `<!doctype html><html lang="${english?'en':'uk'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; object-src 'none'"><title>${esc(title)}</title><style>body{font:15px Arial;color:#18364e;max-width:1000px;margin:24px auto;padding:0 16px}table{border-collapse:collapse;width:100%;font-size:12px;margin:8px 0}td,th{border:1px solid #aac;padding:6px;text-align:left}.comparison-report,.comparison-inputs{table-layout:fixed}.comparison-report td,.comparison-report th,.comparison-inputs td,.comparison-inputs th{overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere}code{font-family:ui-monospace,Consolas,monospace;font-size:12px;overflow-wrap:anywhere}.comment{white-space:pre-wrap}.verify-link{font-size:12px;color:#355678;overflow-wrap:anywhere}img,svg{max-width:100%;height:auto}section{margin:32px 0}tr{break-inside:avoid}h2,h3{break-after:avoid}@page{size:A4;margin:15mm}@media print{body{margin:0;max-width:none}section{break-before:auto}}</style></head><body><h1>${esc(title)}</h1><p data-i18n-ignore>${esc(report.author)} · ${esc(report.assignment)}</p><p class="comment" data-i18n-ignore>${esc(report.intro)}</p><p>${t('Версія програми','Application version')}: ${esc(version)} · ${esc(build)}. ${t('Тиски абсолютні, якщо таблиця явно не вказує манометричний тиск; одиниці наведено в таблицях.','Pressures are absolute unless a table explicitly indicates gauge pressure; units are listed in the tables.')}</p>${blocks}<p>${t('Числова точність відображення не є фізичною невизначеністю. Звіряйте припущення з умовою задачі.','Displayed precision is not physical uncertainty. Check assumptions against the problem statement.')}</p></body></html>`;
}

const REPORT_METRICS={heatKW:['Теплова потужність','Heat rate'],netKW:['Потужність циклу (без генератора)','Net cycle power (without generator)'],efficiency:['ККД циклу / насоса','Cycle / pump efficiency'],mass:['Масова витрата','Mass flow'],volume:['Об’ємна витрата','Volume flow'],velocity:['Швидкість','Velocity'],rho:['Густина','Density'],mu:['Динамічна в’язкість','Dynamic viscosity'],nu:['Кінематична в’язкість','Kinematic viscosity'],diameter:['Діаметр','Diameter'],length:['Довжина','Length'],roughness:['Шорсткість','Roughness'],localK:['Сума місцевих опор','Local loss coefficients'],factor:['Коефіцієнт Darcy','Darcy friction factor'],fanningFactor:['Коефіцієнт Fanning','Fanning friction factor'],frictionPressure:['Втрати тиску на тертя','Friction pressure loss'],localPressure:['Місцеві втрати тиску','Local pressure loss'],lossPressure:['Сумарні втрати тиску','Total pressure loss'],lossHead:['Втрати напору','Head loss'],requiredHead:['Баланс напору','Head balance'],pumpHead:['Напір насоса','Pump head'],hydraulicPower:['Гідравлічна потужність','Hydraulic power'],shaftPower:['Потужність на валу','Shaft power'],power:['Потужність','Power'],work:['Питома робота','Specific work'],heat:['Теплова потужність','Heat rate'],eta:['ККД','Efficiency'],flow:['Масова витрата','Mass flow'],heightDifference:['Різниця висот','Elevation difference'],pressureDifference:['Різниця тисків на межах','Boundary pressure difference'],standardVolume:['Стандартна об’ємна витрата','Standard volume flow'],area:['Площа перерізу','Area'],relativeRoughness:['Відносна шорсткість','Relative roughness'],dynamicPressure:['Динамічний тиск','Dynamic pressure']};
export function reportKindLabel(kind,language='uk'){return {'power-plant':['Енергоблок','Power plant'],'channel':['Теплогідравліка каналу','Channel thermal hydraulics'],'steam-system':['Паросистеми','Steam systems'],'functions':['Функції води й пари','Water and steam functions'],'rankine-sweep':['Вплив тиску відбору','Extraction pressure study'],'cycle-comparison':['Порівняння циклів','Cycle comparison'],'custom-cycle':['Довільний цикл','Custom cycle'],'water-process':['Прості термодинамічні процеси','Simple thermodynamic processes'],comparison:['Порівняння станів','State comparison'],state:['Стан','State'],process:['Процес','Process'],flow:['Потік і гідравліка','Flow and hydraulics'],diagram:['Діаграма','Diagram'],'panel-table':['Таблиця властивостей','Property table'],cycle:['Цикл','Cycle'],exchanger:['Теплообмінник','Heat exchanger'],research:['Дослідження','Parameter study']}[kind]?.[language==='en'?1:0]||kind;}
export function reportMetricLabel(key,language='uk'){return ({heatInSpecific:['Підведене питоме тепло','Specific heat input'],lmtd:['Середній логарифмічний напір','Log mean temperature difference'],heatTransferArea:['Площа теплообміну','Heat transfer area'],delta1:['ΔT₁','ΔT₁'],delta2:['ΔT₂','ΔT₂'],turbine:['Питома робота турбіни','Specific turbine work'],compressor:['Питома робота насоса / компресора','Specific pump / compressor work'],net:['Корисна питома робота','Net specific work'],rejected:['Відведене питоме тепло','Specific heat rejection'],balanceResidual:['Нев’язка балансу','Balance residual'],extractionFraction:['Частка витяжки','Extraction fraction'],vaporFlow:['Витрата пари','Vapor flow'],liquidFlow:['Витрата рідини','Liquid flow']}[key]||REPORT_METRICS[key])?.[language==='en'?1:0]||key;}
function reportInputRows(entry,english){
 const t=(uk,en)=>english?en:uk,a=entry.input;
 if(entry.kind==='rankine-sweep')return rankineSweepInputRows(a);
 if(entry.kind==='cycle-comparison')return a.slots.flatMap((v,i)=>[[i?'B':'A',v.name,v.model],['fluid',v.input.fluid,'–'],['mass',v.input.mass,'kg'],...(v.input.topology?[['topology',v.input.topology,'2 + 6 → 3; kg boiler steam']]:[]),...v.input.points.map(p=>[(i?'B:':'A:')+p.name,`${p.mode}: ${p.a}; ${p.b}; ${p.kind}${p.kind==='polytropic'?'; n='+p.n:p.kind==='adiabatic'?'; eta_s='+p.eta:''}`,'MPa abs; K / kJ/kg / kJ/(kg K) by mode'])]);
 if(entry.kind==='custom-cycle')return [['fluid',a.fluid,'–'],['mass',a.mass,'kg'],['closed',String(a.closed),'–'],...(a.topology?[['topology',a.topology,'2 + 6 → 3; kg boiler steam']]:[]),...a.points.map(p=>[p.name,`${p.mode}: ${p.a}; ${p.b}; ${p.kind}${p.kind==='polytropic'?'; n='+p.n:p.kind==='adiabatic'?'; eta_s='+p.eta:''}`,'MPa abs; K / kJ/kg / kJ/(kg K) / fraction by mode'])];
 if(entry.kind==='water-process')return [['fluid',a.fluid||'water','–'],...(a.kind==='polytropic'?[['n',a.n,'–']]:[]),['process',a.kind,'–'],['mode',a.mode,'–'],['a',a.a,'MPa abs'],['b',a.b,{pt:'K',ph:'kJ/kg',ps:'kJ/(kg K)',px:'fraction'}[a.mode]],['end',a.end,'–'],['value',a.value,{T:'K',h:'kJ/kg',x:'fraction',v:'m³/kg',p:'MPa abs'}[a.end]],['mass',a.mass,'kg']];
 if(entry.kind==='research')return [['module',a.module,'-'],['parameter',a.parameter,researchUnit(a.parameter)],['start',a.start,researchUnit(a.parameter)],['end',a.end,researchUnit(a.parameter)],['count',a.count,'-'],...Object.entries(a.base).map(([k,v])=>[k,v,researchUnit(k)])];
 if(['cycle','exchanger'].includes(entry.kind))return Object.entries(a).map(([k,v])=>[reportMetricLabel(k,english?'en':'uk'),v,researchUnit(k)]);
 if(entry.kind==='comparison')return stateComparisonInputRows(a);
 if(entry.kind==='state'){
  const pairs={pt:['p','T'],ph:['p','h'],ps:['p','s'],px:['p','x'],tx:['T','x'],hs:['h','s'],satp:['p'],satt:['T'],th:['T','h'],ts:['T','s'],prho:['p','rho'],trho:['T','rho'],pv:['p','v'],tv:['T','v'],pu:['p','u'],tu:['T','u'],us:['u','s'],vs:['v','s'],hv:['h','v'],uv:['u','v']},units={p:'MPa abs',T:'K',h:'kJ/kg',s:'kJ/(kg K)',x:'-',rho:'kg/m³',v:'m³/kg',u:'kJ/kg'};
  return pairs[a.mode].map((k,i)=>[k,i===0?a.a:a.b,units[k]]);
 }
 if(entry.kind==='process'){
  const fields=a.type==='heat-exchanger'?['pHot','THot','pHotOut','flowHot','pCold','TCold','pColdOut','flowCold','heat']:a.type==='throttle'?['p1','x1','p2']:a.type==='flash'?['p1','T1','p2','flow','saturatedLiquidInlet']:['p1','T1','p2','eta','flow'];
  return fields.slice(0,a.args.length).map((k,i)=>[k,a.args[i],k.startsWith('p')?'MPa abs':k.startsWith('T')?'K':k.startsWith('flow')?'kg/s':k==='heat'?'kW':'-']);
 }
 if(entry.kind==='flow')return [...Object.entries(a.flow).filter(([,v])=>typeof v==='number'||typeof v==='string'),...Object.entries(a.hydraulics||{})].map(([k,v])=>[reportMetricLabel(k,english?'en':'uk'),v,{diameter:'m',rho:'kg/m³',viscosity:a.flow.viscosityKind==='kinematic'?'m²/s':'Pa·s',length:'m',roughness:'m',heightDifference:'m',pressureDifference:'Pa',standardDensity:'kg/m³',soundSpeed:'m/s',value:{mass:'kg/s',volume:'m³/s',velocity:'m/s',standard:'m³/s'}[a.flow.kind]}[k]||'-']);
 return Object.entries(a).map(([k,v])=>[k,v,'-']);
}
const REPORT_NOTE_UK={
 'Δ = state − reference; % = 100(state − reference)/|reference|. Percent uses Kelvin and absolute pressure, independent of displayed units. Missing or zero reference: no percentage.':'Δ = стан − базовий; % = 100(стан − базовий)/|базовий|. Відсотки використовують K та абсолютний тиск незалежно від показаних одиниць. Для відсутньої або нульової бази відсоток не визначено.',
 'Adiabatic throttling: h₂ = h₁; no shaft work.':'Адіабатичне дроселювання: h₂ = h₁; робота на валу відсутня.',
 'Adiabatic two-stream exchanger: Q = ṁhot(hhot,in−hhot,out) = ṁcold(hcold,out−hcold,in).':'Адіабатичний двопотоковий теплообмінник: Q = ṁгар(hгар,вх−hгар,вих) = ṁхол(hхол,вих−hхол,вх).',
 'Steady adiabatic turbomachinery: wt = η(h₁−h₂s); wp = (h₂s−h₁)/η; power = ṁw.':'Усталений адіабатичний процес: робота турбіни wt = η(h₁−h₂s); насоса/компресора wp = (h₂s−h₁)/η; потужність = ṁw.',
 'Fluid properties are fixed input values; the original property source is recorded in the model label.':'Властивості потоку зафіксовані як вихідні дані; джерело властивостей зазначено у назві моделі.',
 'Canonical inputs: MPa (absolute), K, kJ/kg, kJ/(kg K), fraction according to mode.':'Входи: MPa (абсолютний тиск), K, kJ/kg, kJ/(kg K), частка відповідно до параметра.',
 'P: MPa absolute; T: K; η: fraction; flow: kg/s; heat/power: kW.':'P: MPa (абс.); T: K; η: частка; витрата: kg/s; теплова потужність: kW.',
 'Steady adiabatic turbomachinery; η = actual/ideal turbine work; pump/compressor η = ideal/actual work. Heat exchanger: Q = ṁ(hin−hout).':'Усталений адіабатичний процес турбомашини; ККД турбіни — дійсна/ідеальна робота, насоса — ідеальна/дійсна. Теплообмінник: Q = ṁ(hin−hout).',
 'Single-phase incompressible liquid, constant properties, developed round-pipe flow. Transitional Re: 2300…4000, no unique friction/power.':'Однофазна нестислива рідина, сталі властивості, розвинена течія у круглій трубі. Перехідна область Re: 2300…4000 — немає однозначного тертя/потужності.',
};


const REPORT_NOTE_EN={"Ідеальна прямотечія або протитечія, F = 1, сталий U і сталі теплоємності потоків. Температури кінців задані; внутрішній профіль не розраховується.": "Ideal parallel or counter flow, F = 1, constant U and stream heat capacities. End temperatures are given; internal profiles are not calculated.", "U задається користувачем; геометрія, забруднення та кореляції тепловіддачі не визначаються.": "U is supplied by the user; geometry, fouling and heat transfer correlations are not calculated.", "Один параметр змінюється; інші входи та модель зафіксовані. Неприпустимі точки показано з причиною; лінія графіка на них розривається.": "One parameter varies; other inputs and the model are fixed. Invalid points show their reason and break the chart line.", "Простий цикл Ренкіна без регенерації та проміжного перегріву.": "Simple Rankine cycle without regeneration or reheat.", "Без втрат тиску і тепла в трубопроводах; насос і турбіна задаються ізоентропними ККД.": "No pipe pressure or heat losses; pump and turbine use isentropic efficiencies.", "Цикл Ренкіна з одним проміжним перегрівом між циліндрами високого й низького тиску.": "Rankine cycle with one reheat stage between HP and LP turbines.", "Без втрат тиску й тепла в трубопроводах; насос і обидва ступені турбіни — ізоентропні ККД.": "No pipe pressure or heat losses; pump and both turbine stages use isentropic efficiencies.", "Замкнений цикл Брайтона, ідеальний газ зі сталим складом і змінною Cp(T).": "Closed Brayton cycle, ideal gas with fixed composition and variable Cp(T).", "Підігрів моделюється підведенням тепла; горіння, реакції й дисоціація не моделюються.": "Heating supplies heat; combustion, reactions and dissociation are not modelled."};

function reportNoteEnglish(value){if(REPORT_NOTE_EN[value])return REPORT_NOTE_EN[value];if(value.startsWith('Цикл Ренкіна з одним відкритим регенеративним підігрівачем'))return 'Rankine cycle with one open feedwater heater; extraction fraction y='+value.split('y=')[1].replace('% маси потоку при p=','% at p=').replace(' МПа.',' MPa.');if(value.startsWith('Підігрівач виводить насичену рідину'))return 'The heater discharges saturated liquid. No pipe pressure or heat losses; pumps and turbine use isentropic efficiencies.';return value;}
