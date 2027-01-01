import {readPanelSweep,panelSweepFields,panelSweepDefaults,panelSweepPoint,finishPanelSweep,panelSweepSeries,panelSweepNotes,panelSweepTable,panelSweepSVG,panelSweepCSV,PANEL_SWEEP_LIMIT} from './calc-panel-sweep.js';
// "Sensitivity study" block inside a generic calculator panel form. Its inputs are
// ordinary workspace fields, so projects, share links and reports carry the study.
function calcPanelSweepHTML(cfg){
 const p=cfg.prefix,s=(k,v)=>escapeHTML(uiTranslator.t('calcPanel.sweep.'+k,v));
 return `<details id="${p}-sweep" class="calc-panel-sweep"><summary>${s('title')}</summary><div class="calc-panel-sweep-intro">${s('intro',{max:PANEL_SWEEP_LIMIT})}</div><div class="process-grid"><label>${s('param')}<select id="${p}-swParam"></select></label><label>${s('from')}<input id="${p}-swFrom" inputmode="decimal"></label><label>${s('to')}<input id="${p}-swTo" inputmode="decimal"></label><label>${s('count')}<input id="${p}-swCount" inputmode="numeric" value="11"></label></div><input type="hidden" id="${p}-swOn" value="off"><input type="hidden" id="${p}-swMetric" value=""><div class="calc-panel-actions"><button type="button" id="${p}-sweep-run">${s('run')}</button> <button type="button" id="${p}-sweep-stop" hidden>${s('stop')}</button> <button type="button" id="${p}-sweep-range">${s('typical')}</button> <span id="${p}-sweep-status" role="status"></span></div><p id="${p}-sweep-error" role="alert" hidden></p><div id="${p}-sweep-results"></div></details>`;
}
function calcPanelMountSweep(cfg,{form,raw,calcId}){
 const p=cfg.prefix,el=k=>$(p+'-'+k),s=(k,v)=>uiTranslator.t('calcPanel.sweep.'+k,v),details=el('sweep'),rangeInputs=[el('swFrom'),el('swTo')];
 let job=0,result=null,lastCalc=null;
 const label=(key,unit)=>calcPanelText(cfg,key)+(unit?', '+calcPanelText(cfg,unit):'');
 const paramLabel=param=>{const [id,unit]=cfg.fields[param];return label(cfg.i18n+'.f.'+id,unit);};
 const message=error=>calcPanelText(cfg,error);
 const numbers=()=>{const r=raw(),out={};for(const k of cfg.calcs[calcId()].fields){if(cfg.fields[k][3])out[k]=r[k];else try{out[k]=parseNumber(String(r[k]??''));}catch{out[k]=NaN;}}return out;};
 const persist=()=>{if(!restoringWorkspace){capturePanel();saveProject();}};
 function clear(){job++;result=null;el('sweep-results').replaceChildren();el('sweep-status').textContent='';el('sweep-error').hidden=true;el('sweep-stop').hidden=true;el('sweep-run').disabled=false;}
 // The range inputs take the quantity of the selected parameter. Detach the previous
 // local unit first: the new numbers are in the new parameter's base unit.
 function setRange(d){
  const [,unit,,,group,base]=cfg.fields[d.param];
  rangeInputs.forEach((input,i)=>{
   const meta=uiInputUnits.get(input);if(meta){meta.select.value=meta.base();meta.select.dataset.previous=meta.select.value;}
   if(group){input.dataset.uiGroup=group;input.dataset.uiBase=base;}else{delete input.dataset.uiGroup;delete input.dataset.uiBase;}
   input.value=String(i?d.max:d.min);
   // A new node: the localizer remembers the source text of an existing one.
   input.closest('label').firstChild.replaceWith(document.createTextNode(s(i?'to':'from')+(unit&&!group?', '+calcPanelText(cfg,unit):'')));
  });
  uiArrangeForm();
 }
 function sync(){
  const calc=calcId(),values=numbers(),fields=panelSweepFields(cfg,calc,values),select=el('swParam'),changed=calc!==lastCalc,previous=select.value;lastCalc=calc;
  if([...select.options].map(o=>o.value).join()!==fields.join())select.replaceChildren(...fields.map(k=>new Option(calcPanelText(cfg,cfg.i18n+'.f.'+cfg.fields[k][0]),k)));
  if(!changed&&fields.includes(previous)){select.value=previous;return;}
  clear();el('swOn').value='off';const d=panelSweepDefaults(cfg,calc,values);select.value=d.param;el('swMetric').value=d.metric;el('swCount').value=String(d.count);setRange(d);
 }
 function render(){
  const q=result,host=el('sweep-results'),esc=escapeHTML,fmt=v=>typeof v==='string'?v:v==null?'—':format(v),unit=q.metrics.find(m=>m.key===q.metric)?.unit,xLabel=paramLabel(q.param),yLabel=label(q.metric,unit);
  if(!q.metrics.length){host.textContent=s('noPoints');return;}
  const series=panelSweepSeries(q),valid=q.points.filter(pt=>pt.valid).length,xUnit=calcPanelText(cfg,cfg.fields[q.param][1]),at=pt=>s('at',{value:format(pt.y),x:format(pt.x)+(xUnit?' '+xUnit:'')});
  const table=panelSweepTable(q,q.metric,{number:'№',param:xLabel,value:yLabel,delta:s('delta'),pct:'Δ, %',status:s('status')},{valid:s('valid'),message});
  const cells=table.rows.map(row=>row.map((v,i)=>i===3?calcPanelSigned(v):i===4?calcPanelSigned(v,'%'):i===0?String(v):fmt(v)));
  const svg=panelSweepSVG(q,q.metric,{xLabel,yLabel,pointsLabel:s('points'),baseLabel:s('current')});
  host.innerHTML=`<p class="calc-panel-sweep-summary">${esc(s('summary',{valid,total:q.points.length}))} ${esc(s('lowest'))}: ${esc(at(series.lowest))}; ${esc(s('highest'))}: ${esc(at(series.highest))}.</p><div class="calc-panel-actions"><label>${esc(s('metric'))} <select data-sweep-metric>${q.metrics.map(m=>`<option value="${esc(m.key)}"${m.key===q.metric?' selected':''}>${esc(label(m.key,m.unit))}</option>`).join('')}</select></label> <button type="button" data-sweep-action="copy">${esc(s('copy'))}</button> <button type="button" data-sweep-action="svg">${esc(uiTranslator.t('report.downloadSvg'))}</button> <button type="button" data-sweep-action="csv">${esc(s('csv'))}</button></div><figure class="calc-panel-chart">${svg}</figure><div class="calc-panel-table" tabindex="0" role="group" aria-label="${esc(s('title'))}"><table class="sat-table"><thead><tr>${table.headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${cells.map(row=>`<tr>${row.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${notes(panelSweepNotes(q).map(n=>esc(s('notePoints',{points:n.points})+' '+message(n.note))))}`;
  host.querySelector('[data-sweep-action=copy]').onclick=()=>{
   const border='style="border:1px solid #889ab0;padding:4px 6px"';
   copyTableRich([table.headers,...cells].map(r=>r.join('\t')).join('\n'),`<table border="1" style="border-collapse:collapse"><thead><tr>${table.headers.map(h=>`<th ${border}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${cells.map(r=>`<tr>${r.map(v=>`<td ${border}>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,el('sweep-status'));
  };
  const name=`${cfg.action}-${q.calc}-sensitivity`;
  host.querySelector('[data-sweep-action=svg]').onclick=()=>downloadFile(svg,name+'.svg','image/svg+xml;charset=utf-8',{model:'IF97'});
  host.querySelector('[data-sweep-action=csv]').onclick=()=>downloadFile(panelSweepCSV(q,{title:s('title')+': '+calcPanelText(cfg,cfg.i18n+'.calc.'+q.calc),fixed:panelSweepFields(cfg,q.calc,q.values).filter(k=>k!==q.param).map(k=>[paramLabel(k),q.values[k]]),paramLabel:xLabel,statusLabel:s('status'),validLabel:s('valid'),label,message}),name+'.csv','text/csv;charset=utf-8',{model:'IF97'});
 }
 // Points run in short slices so that the page stays responsive and can be stopped.
 async function run(){
  clear();details.open=true;const token=job,calc=calcId();
  if(!calcPanelResults.has(cfg.action)){el('swOn').value='on';form.requestSubmit();if(!calcPanelResults.has(cfg.action))el('swOn').value='off';return;}
  const current=()=>token===job&&form.isConnected;
  try{
   const values=calcPanelValues(cfg,calc,raw()),tr=uiTranslator.t.bind(uiTranslator),number=(input,key)=>{try{return input();}catch{throw Error('calcPanel.sweep.error.'+key);}};
   const plan=readPanelSweep(cfg,calc,values,{param:el('swParam').value,min:number(()=>uiNumber(el('swFrom')),'range'),max:number(()=>uiNumber(el('swTo')),'range'),count:number(()=>parseNumber(el('swCount').value),'count')});
   const points=[];el('sweep-run').disabled=true;el('sweep-stop').hidden=false;let slice=performance.now();
   const base=panelSweepPoint(cfg,calc,values,plan.param,values[plan.param],tr);
   for(const x of plan.xs){
    points.push(panelSweepPoint(cfg,calc,values,plan.param,x,tr));
    if(performance.now()-slice>40){el('sweep-status').textContent=s('progress',{done:points.length,total:plan.xs.length});await new Promise(resolve=>setTimeout(resolve));if(!current())return;slice=performance.now();}
   }
   result={...finishPanelSweep(cfg,plan,points,base,el('swMetric').value),values};el('swMetric').value=result.metric;el('swOn').value='on';el('sweep-status').textContent='';render();persist();
  }catch(error){if(!current())return;el('swOn').value='off';el('sweep-error').textContent=error.message.startsWith('calcPanel.')?uiTranslator.t(error.message,{max:PANEL_SWEEP_LIMIT}):message(error.message);el('sweep-error').hidden=false;persist();}
  finally{if(current()){el('sweep-run').disabled=false;el('sweep-stop').hidden=true;}}
 }
 el('sweep-run').onclick=run;
 el('sweep-stop').onclick=()=>{clear();el('swOn').value='off';el('sweep-status').textContent=s('stopped');persist();};
 el('sweep-range').onclick=()=>{clear();el('swOn').value='off';setRange(panelSweepDefaults(cfg,calcId(),numbers(),el('swParam').value));persist();};
 // A collapsed block must not block the main calculation with its own field errors.
 const enable=()=>{for(const input of rangeInputs)input.disabled=!details.open;};details.addEventListener('toggle',enable);enable();
 details.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();run();}});
 return {
  sync,clear,
  owns:target=>details.contains(target),
  changed(target){
   if(target.id.startsWith('ui-unit-')){persist();return;}
   if(target.matches('[data-sweep-metric]')){el('swMetric').value=target.value;result.metric=target.value;render();details.querySelector('[data-sweep-metric]').focus();persist();return;}
   clear();el('swOn').value='off';if(target===el('swParam'))setRange(panelSweepDefaults(cfg,calcId(),numbers(),target.value));persist();
  },
  afterBase(){if(el('swOn').value==='on')run();}
 };
}
