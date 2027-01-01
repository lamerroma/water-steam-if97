import {calcPanelVisible,calcPanelLineChart} from './calc-panel-core.js';
// Pure (DOM-free) one-parameter sensitivity study of a generic calculator panel,
// shared by the panel UI and the report engine. Exactly one numeric input varies;
// all other inputs stay at their current values. Every point is a full calculation
// by the panel's own model, in the base units declared by the panel fields.
export const PANEL_SWEEP_LIMIT=41;
export const PANEL_SWEEP_INPUTS=['swOn','swParam','swFrom','swTo','swCount','swMetric'];
// Counts: a fractional value has no meaning, so samples are rounded and deduplicated.
const PANEL_SWEEP_INTEGERS=['steps','nodes','gridCount','haTanks'];
const PANEL_SWEEP_COLORS={line:'#365e90',base:'#c0392b'};
// Typical study of each calculation: [parameter, from, to, result]. The range is used
// only while it contains the current input value (see panelSweepDefaults).
const PANEL_SWEEP_TYPICAL={
 'power-plant':{nozzle:['p1',1,8,'c1'],stage:['n',1500,4500,'etaU'],baumann:['pk',.003,.02,'xk'],hrsg:['ps',3,12,'etaHrsg'],combined:['ratio',6,20,'etaCC'],'steam-generator':['p2sg',5.5,7,'area'],
  'heating-graph':['tau3',80,110,'mixing'],'chp-turbine':['gt',0,90,'Ne'],condenser:['tw1',5,30,'pkCond'],'cooling-tower':['cta',15,30,'merkel'],
  k1000:['kpk',.003,.012,'etaScheme'],k220:['v2pk',.003,.012,'etaScheme'],k1000_1500:['m1pk',.003,.012,'etaScheme'],ap1000:['apk',.003,.012,'etaScheme'],k300:['fpk',.003,.007,'etaScheme'],
  'hph-design':['hphTtd',-2,-.5,'hphAtot'],'decay-heat':['dhTcool',24,720,'dhDtBoil'],pressurizer:['pzrDv',-5,8,'pzrPisen'],'water-chemistry':['chT',250,325,'chPht'],xenon:['xePhi0',5e12,6e13,'xeRhoPeak'],
  'natural-circ':['ncQ',20,140,'ncThot'],containment:['cntM1',100,350,'cntPtot'],hydroaccum:['haPrcs',.2,3,'haVinjTot'],samarium:['smPhi0',1e13,1e14,'smRhoMax']},
 channel:{'two-phase':['x',.02,.9,'alpha.smith'],boiling:['q',100,1500,'dT.jens-lottes'],chf:['x',0,.5,'dnbr'],channel:['G',1000,3000,'minDNBR'],'fuel-rod':['qLinear',10,45,'Tmax'],'coupled-pin':['pinQavg',300,1200,'maxTfuel'],'critical-flow':['cfT0',200,330,'hemG']}
};
const panelSweepRound=v=>Number(v.toPrecision(12));
export function panelSweepFields(cfg,calc,values){return calcPanelVisible(cfg,calc,values).filter(k=>!cfg.fields[k][3]);}
export function panelSweepDefaults(cfg,calc,values,param=null){
 const fields=panelSweepFields(cfg,calc,values),typical=PANEL_SWEEP_TYPICAL[cfg.action]?.[calc],own=typical&&fields.includes(typical[0])?typical:null;
 const key=param&&fields.includes(param)?param:own?.[0]??fields[0],value=values[key];
 const metric=typical?cfg.i18n+'.r.'+typical[3]:'';
 if(own&&key===own[0]&&!(value<own[1])&&!(value>own[2]))return {param:key,min:own[1],max:own[2],count:11,metric};
 const x=Number.isFinite(value)?value:Number(cfg.fields[key][2])||1;
 // ±20 % around the current value; zero has no relative range.
 let min=x===0?0:x-.2*Math.abs(x),max=x===0?1:x+.2*Math.abs(x);
 if(!cfg.fields[key][1]&&x>0&&x<=1&&max>1)max=1; // efficiencies, fractions and quality
 return {param:key,min:panelSweepRound(min),max:panelSweepRound(max),count:11,metric};
}
export function readPanelSweep(cfg,calc,values,{param,min,max,count}={}){
 if(!panelSweepFields(cfg,calc,values).includes(param))throw Error('calcPanel.sweep.error.param');
 if(!Number.isFinite(min)||!Number.isFinite(max)||!(max>min))throw Error('calcPanel.sweep.error.range');
 if(!Number.isInteger(count)||count<2||count>PANEL_SWEEP_LIMIT)throw Error('calcPanel.sweep.error.count');
 const integer=PANEL_SWEEP_INTEGERS.includes(param),xs=[];
 for(let i=0;i<count;i++){
  const raw=i===count-1?max:min+(max-min)*i/(count-1),x=integer?Math.round(raw):panelSweepRound(raw);
  if(!xs.length||x>xs.at(-1))xs.push(x);
 }
 if(xs.length<2)throw Error('calcPanel.sweep.error.range');
 return {calc,param,min,max,count,xs};
}
// rowsOnly lets heavy calculations skip their own charts and milestone tables.
export function panelSweepPoint(cfg,calc,values,param,x,translate){
 try{
  const r=cfg.calcs[calc].run({...values,[param]:x},translate,{rowsOnly:true}),rows=new Map();
  for(const [key,value,unit] of r.rows)if(!rows.has(key)&&(value==null||typeof value==='number'))rows.set(key,{value:Number.isFinite(value)?value:null,unit});
  return {x,valid:true,rows,notes:r.notes||[],error:''};
 }catch(error){return {x,valid:false,rows:new Map(),notes:[],error:error.message};}
}
// base is the result of the unmodified inputs (row arrays or an evaluated point).
export function finishPanelSweep(cfg,plan,points,base,metric=''){
 const metrics=new Map();
 for(const p of points)for(const [key,{value,unit}] of p.rows)if(value!=null&&!metrics.has(key))metrics.set(key,unit);
 // Keep the order of the panel's result table instead of the order of first appearance.
 const order=[...(base?.valid?base.rows.keys():[])],keys=[...metrics.keys()].sort((a,b)=>{const i=order.indexOf(a),j=order.indexOf(b);return (i<0?1e9:i)-(j<0?1e9:j);});
 return {...plan,points,base,metrics:keys.map(key=>({key,unit:metrics.get(key)})),metric:metrics.has(metric)?metric:keys[0]??''};
}
export function runPanelSweep(cfg,calc,values,config,translate){
 const plan=readPanelSweep(cfg,calc,values,config);
 return finishPanelSweep(cfg,plan,plan.xs.map(x=>panelSweepPoint(cfg,calc,values,plan.param,x,translate)),panelSweepPoint(cfg,calc,values,plan.param,values[plan.param],translate),config.metric);
}
export function panelSweepSeries(q,metric=q.metric){
 const unit=q.metrics.find(m=>m.key===metric)?.unit??'',value=p=>p?.rows.get(metric)?.value??null,base=value(q.base);
 const points=q.points.map((p,i)=>{const y=value(p),delta=y!=null&&base!=null?y-base:null;return {index:i,x:p.x,y,delta,pct:delta!=null&&Math.abs(base)>1e-12?100*delta/Math.abs(base):null,valid:p.valid,error:p.error};});
 const known=points.filter(p=>p.y!=null),pick=better=>known.reduce((a,p)=>!a||better(p.y,a.y)?p:a,null);
 return {metric,unit,base:base==null?null:{x:q.base.x,y:base},points,lowest:pick((a,b)=>a<b),highest:pick((a,b)=>a>b)};
}
// Notes that are not common to every valid point, with the 1-based points they apply to:
// this is where a correlation leaves its range or a flow regime changes.
export function panelSweepNotes(q){
 const valid=q.points.map((p,i)=>[p,i+1]).filter(([p])=>p.valid),seen=new Map();
 for(const [p,n] of valid)for(const note of new Set(p.notes))seen.set(note,[...(seen.get(note)||[]),n]);
 const ranges=list=>{const out=[];for(const n of list){const last=out.at(-1);if(last&&last[1]===n-1)last[1]=n;else out.push([n,n]);}return out.map(([a,b])=>a===b?String(a):`${a}–${b}`).join(', ');};
 return [...seen].filter(([,list])=>list.length<valid.length).map(([note,list])=>({note,points:ranges(list)}));
}
export function panelSweepSVG(q,metric,{xLabel,yLabel,pointsLabel,baseLabel}){
 const s=panelSweepSeries(q,metric);
 return calcPanelLineChart({series:[{label:pointsLabel,color:PANEL_SWEEP_COLORS.line,points:s.points.map(p=>[p.x,p.y??NaN]),gaps:true,dots:true},
  ...(s.base?[{label:baseLabel,color:PANEL_SWEEP_COLORS.base,points:[[s.base.x,s.base.y]],dots:true}]:[])],xLabel,yLabel,yFromZero:false});
}
// Full-precision table of every numeric result, independent of the displayed metric.
export function panelSweepCSV(q,{title,fixed=[],paramLabel,statusLabel,validLabel,label,message}){
 const cell=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 const rows=[[title],...fixed,[],['№',paramLabel,...q.metrics.map(m=>label(m.key,m.unit)),statusLabel],...q.points.map((p,i)=>[i+1,p.x,...q.metrics.map(m=>p.rows.get(m.key)?.value??null),p.valid?validLabel:message(p.error)])];
 return '\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
}
// Table of the displayed metric. The status column appears only when it says something.
export function panelSweepTable(q,metric,{number,param,value,delta,pct,status},{valid,message}){
 const s=panelSweepSeries(q,metric),failed=s.points.some(p=>!p.valid);
 return {headers:[number,param,value,delta,pct,...(failed?[status]:[])],rows:s.points.map(p=>[p.index+1,p.x,p.y,p.delta,p.pct,...(failed?[p.valid?valid:message(p.error)]:[])])};
}
// Stored panel inputs -> sweep configuration, or null when no study was made.
export function storedPanelSweep(cfg,inputs,parse){
 const get=k=>inputs[cfg.prefix+'-'+k];
 return get('swOn')==='on'?{param:get('swParam'),min:parse(get('swFrom')??''),max:parse(get('swTo')??''),count:parse(get('swCount')??''),metric:get('swMetric')??''}:null;
}
