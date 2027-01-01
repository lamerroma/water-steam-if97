import {calcPanelValues,calcPanelVisible,calcPanelCheck,calcPanelLineChart,calcPanelDiffRows} from './calc-panel-core.js';
import {calcCardHTML} from './calc-card.js';
import {calcCardFor,calcCardValues} from './calc-card-data.js';
export {calcPanelValues,calcPanelVisible,calcPanelCheck,calcPanelLineChart,calcPanelDiffRows};
// Generic calculator panel: one selector of related calculations, each with its
// visible inputs, formula, result rows, optional node table and inline SVG chart.
// Used by the channel thermal-hydraulics and power-plant sections; the Steam
// systems panel keeps its own older copy of the same pattern.
//
// Config: {action, prefix, i18n, fields, calcs, groups}
//  fields: key -> [id, unit label, default, options?, uiGroup?, uiBase?]
//  calcs:  id  -> {group, fields, visible?(values) -> keys, run(values) -> result}
//  result: {rows:[[labelKey, value, unit]], notes:[key|text], table?:{columns:[[key,unit]], rows:[[...]]}, svg?:string}
// Inputs, local units and the calculated flag are stored in the project workspace.
const calcPanelResults=new Map();
const calcPanelBaselines=new Map();
function calcPanelText(cfg,key,parameters){return typeof key==='string'&&key.startsWith(cfg.i18n+'.')?uiTranslator.t(key,parameters):uiTranslator.text(String(key));}
function calcPanelFormat(cfg,value){if(value==null)return '—';if(typeof value==='string')return calcPanelText(cfg,value);return format(value);}
function calcPanelSigned(v,suffix=''){if(v==null||!Number.isFinite(v))return '—';return (v>0?'+':'')+format(v)+suffix;}
function calcPanelFieldHTML(cfg,key){
 const [id,unit,def,opts,group,base]=cfg.fields[key],p=cfg.prefix,label=escapeHTML(calcPanelText(cfg,cfg.i18n+'.f.'+id))+(unit?', '+escapeHTML(calcPanelText(cfg,unit)):'');
 if(opts)return `<label data-calc-field="${key}">${label}<select id="${p}-${id}">${opts.map(([v,l])=>`<option value="${v}">${escapeHTML(calcPanelText(cfg,l))}</option>`).join('')}</select></label>`;
 return `<label data-calc-field="${key}">${label}<input id="${p}-${id}" value="${def}" inputmode="decimal"${group?` data-ui-group="${group}" data-ui-base="${base}"`:''}></label>`;
}
function calcPanelTableHTML(cfg,tbl){
 const t=k=>escapeHTML(calcPanelText(cfg,k));
 return `<div class="calc-panel-table">${tbl.title?`<h3>${t(tbl.title)}</h3>`:''}<table class="sat-table"><thead><tr>${tbl.columns.map(([k,u])=>`<th>${t(k)}${u?', '+t(u):''}</th>`).join('')}</tr></thead><tbody>${tbl.rows.map(row=>`<tr>${row.map(v=>`<td>${escapeHTML(calcPanelFormat(cfg,v))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function calcPanelResultHTML(cfg,r,baseRows){
 const t=k=>escapeHTML(calcPanelText(cfg,k));
 let html;
 if(baseRows){
  const diffs=calcPanelDiffRows(r.rows,baseRows);
  const body=diffs.map(d=>`<tr${d.unit==='K'?' data-difference="true"':''}><td>${t(d.key)}</td><td>${escapeHTML(calcPanelFormat(cfg,d.base))}</td><td>${escapeHTML(calcPanelFormat(cfg,d.value))}</td><td>${escapeHTML(calcPanelSigned(d.delta))}</td><td>${escapeHTML(d.pct==null?'—':calcPanelSigned(d.pct,'%'))}</td><td>${escapeHTML(d.unit?calcPanelText(cfg,d.unit):'')}</td></tr>`).join('');
  html=`<table class="sat-table"><thead><tr><th>${t(cfg.i18n+'.r.name')}</th><th>${escapeHTML(uiTranslator.t('calcPanel.baseCol'))}</th><th>${escapeHTML(uiTranslator.t('calcPanel.variantCol'))}</th><th>${escapeHTML(uiTranslator.t('calcPanel.deltaCol'))}</th><th>${escapeHTML(uiTranslator.t('calcPanel.deltaPctCol'))}</th><th>${t(cfg.i18n+'.r.unit')}</th></tr></thead><tbody>${body}</tbody></table>`;
 }else{
  const rows=r.rows.map(([k,v,u])=>`<tr${u==='K'?' data-difference="true"':''}><td>${t(k)}</td><td>${escapeHTML(calcPanelFormat(cfg,v))}</td><td>${escapeHTML(u?calcPanelText(cfg,u):'')}</td></tr>`).join('');
  html=`<table class="sat-table"><thead><tr><th>${t(cfg.i18n+'.r.name')}</th><th>${t(cfg.i18n+'.r.value')}</th><th>${t(cfg.i18n+'.r.unit')}</th></tr></thead><tbody>${rows}</tbody></table>`;
 }
 if(r.svg)html+=`<figure class="calc-panel-chart">${r.svg}</figure>`;
 if(r.extraSvgs?.length)html+=r.extraSvgs.map((item,i)=>`<figure class="calc-panel-chart">${item.title?`<figcaption>${t(item.title)} <button type="button" class="calc-panel-extra-svg" data-extra-svg="${i}">${escapeHTML(uiTranslator.t('report.downloadSvg'))}</button></figcaption>`:''}${item.svg}</figure>`).join('');
 if(r.table)html+=calcPanelTableHTML(cfg,r.table);
 if(r.extraTables?.length)html+=r.extraTables.map(tbl=>calcPanelTableHTML(cfg,tbl)).join('');
 return html+notes((r.notes||[]).map(n=>escapeHTML(calcPanelText(cfg,n))));
}
function calcPanelCopyText(cfg,r,baseRows){
 const lines=baseRows
  ?[
   [calcPanelText(cfg,cfg.i18n+'.r.name'),uiTranslator.t('calcPanel.baseCol'),uiTranslator.t('calcPanel.variantCol'),uiTranslator.t('calcPanel.deltaCol'),uiTranslator.t('calcPanel.deltaPctCol'),calcPanelText(cfg,cfg.i18n+'.r.unit')].join('\t'),
   ...calcPanelDiffRows(r.rows,baseRows).map(d=>[calcPanelText(cfg,d.key),calcPanelFormat(cfg,d.base),calcPanelFormat(cfg,d.value),calcPanelSigned(d.delta),d.pct==null?'—':calcPanelSigned(d.pct,'%'),d.unit?calcPanelText(cfg,d.unit):''].join('\t'))
  ]
  :r.rows.map(([k,v,u])=>[calcPanelText(cfg,k),calcPanelFormat(cfg,v),u?calcPanelText(cfg,u):''].join('\t'));
 const addTbl=tbl=>{if(tbl.title)lines.push('',calcPanelText(cfg,tbl.title));else lines.push('');lines.push(tbl.columns.map(([k,u])=>calcPanelText(cfg,k)+(u?', '+calcPanelText(cfg,u):'')).join('\t'),...tbl.rows.map(row=>row.map(v=>calcPanelFormat(cfg,v)).join('\t')));};
 if(r.table)addTbl(r.table);
 if(r.extraTables?.length)for(const tbl of r.extraTables)addTbl(tbl);
 return lines.join('\n');
}
function calcPanelCopyHTML(cfg,r,baseRows){
 const t=k=>escapeHTML(calcPanelText(cfg,k));
 const cell='style="border:1px solid #889ab0;padding:4px 6px"';
 let html;
 if(baseRows){
  const diffs=calcPanelDiffRows(r.rows,baseRows);
  html=`<table border="1" style="border-collapse:collapse"><thead><tr><th ${cell}>${t(cfg.i18n+'.r.name')}</th><th ${cell}>${escapeHTML(uiTranslator.t('calcPanel.baseCol'))}</th><th ${cell}>${escapeHTML(uiTranslator.t('calcPanel.variantCol'))}</th><th ${cell}>${escapeHTML(uiTranslator.t('calcPanel.deltaCol'))}</th><th ${cell}>${escapeHTML(uiTranslator.t('calcPanel.deltaPctCol'))}</th><th ${cell}>${t(cfg.i18n+'.r.unit')}</th></tr></thead><tbody>${diffs.map(d=>`<tr><td ${cell}>${t(d.key)}</td><td ${cell}>${escapeHTML(calcPanelFormat(cfg,d.base))}</td><td ${cell}>${escapeHTML(calcPanelFormat(cfg,d.value))}</td><td ${cell}>${escapeHTML(calcPanelSigned(d.delta))}</td><td ${cell}>${escapeHTML(d.pct==null?'—':calcPanelSigned(d.pct,'%'))}</td><td ${cell}>${escapeHTML(d.unit?calcPanelText(cfg,d.unit):'')}</td></tr>`).join('')}</tbody></table>`;
 }else{
  html=`<table border="1" style="border-collapse:collapse"><thead><tr><th ${cell}>${t(cfg.i18n+'.r.name')}</th><th ${cell}>${t(cfg.i18n+'.r.value')}</th><th ${cell}>${t(cfg.i18n+'.r.unit')}</th></tr></thead><tbody>${r.rows.map(([k,v,u])=>`<tr><td ${cell}>${t(k)}</td><td ${cell}>${escapeHTML(calcPanelFormat(cfg,v))}</td><td ${cell}>${escapeHTML(u?calcPanelText(cfg,u):'')}</td></tr>`).join('')}</tbody></table>`;
 }
 const addTbl=tbl=>{html+=`${tbl.title?`<h3>${t(tbl.title)}</h3>`:'<br>'}<table border="1" style="border-collapse:collapse"><thead><tr>${tbl.columns.map(([k,u])=>`<th ${cell}>${t(k)}${u?', '+t(u):''}</th>`).join('')}</tr></thead><tbody>${tbl.rows.map(row=>`<tr>${row.map(v=>`<td ${cell}>${escapeHTML(calcPanelFormat(cfg,v))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;};
 if(r.table)addTbl(r.table);
 if(r.extraTables?.length)for(const tbl of r.extraTables)addTbl(tbl);
 return html;
}
async function copyTableRich(plainText,htmlContent,statusTarget){
 try{
  if(navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'){
   await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([plainText],{type:'text/plain'}),'text/html':new Blob([htmlContent],{type:'text/html'})})]);
  }else if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(plainText);
  else throw Error('clipboard unavailable');
  if(statusTarget)statusTarget.textContent=uiTranslator.t('report.tableCopied');
 }catch{
  calculatorManualCopy(plainText);
 }
}
function calcPanelStyle(){
 if($('calc-panel-style'))return;const style=document.createElement('style');style.id='calc-panel-style';
 style.textContent='.calc-panel-chart{margin:1rem 0;max-width:760px}.calc-panel-chart figcaption{display:flex;align-items:center;gap:.6rem;font-weight:600;margin-bottom:.35rem}.calc-panel-chart svg{width:100%;height:auto;display:block}.calc-panel-table{overflow-x:auto;margin-top:1rem}.calc-panel-table table{min-width:640px}.calc-panel-table h3{margin:.2rem 0 .4rem;font-size:1rem}.calc-panel-presets{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin:.5rem 0 .75rem}.calc-panel-presets .calc-presets-label{font-weight:600;margin-right:.2rem}';
 document.head.append(style);
}
function calcPanelShow(cfg){
 const p=cfg.prefix,t=k=>escapeHTML(calcPanelText(cfg,k));calcPanelStyle();
 selectView('panel');activeSection=cfg.action;calcPanelResults.delete(cfg.action);$('calculator-view').hidden=true;$('process-view').hidden=false;document.querySelector(`[role=tab][data-action=${cfg.action}]`)?.setAttribute('aria-selected','true');
 const calcOptions=cfg.groups.map(g=>`<optgroup label="${t(cfg.i18n+'.group.'+g)}">${Object.entries(cfg.calcs).filter(([,c])=>c.group===g).map(([id])=>`<option value="${id}">${t(cfg.i18n+'.calc.'+id)}</option>`).join('')}</optgroup>`).join('');
 $('process-view').innerHTML=`<section class="method"><h2>${t(cfg.i18n+'.title')}</h2><p>${t(cfg.i18n+'.intro')}</p><div id="${p}-presets" class="calc-panel-presets" hidden></div><form id="${p}-form" novalidate><div class="process-grid"><label>${t(cfg.i18n+'.f.calc')}<select id="${p}-calc">${calcOptions}</select></label>${Object.keys(cfg.fields).map(k=>calcPanelFieldHTML(cfg,k)).join('')}</div><details class="steam-formula" id="${p}-formula" open><summary>${t(cfg.i18n+'.formula')}</summary><p id="${p}-formula-text"></p></details><div class="calc-panel-actions"><button type="submit" id="${p}-calculate">${t(cfg.i18n+'.calculate')}</button> <button type="button" id="${p}-pin-base" disabled>${escapeHTML(uiTranslator.t('calcPanel.pinBase'))}</button> <button type="button" id="${p}-clear-base" hidden>${escapeHTML(uiTranslator.t('calcPanel.clearBase'))}</button> <button type="button" id="${p}-copy" disabled>${t(cfg.i18n+'.copy')}</button> <button type="button" id="${p}-svg" disabled>${escapeHTML(uiTranslator.t('report.downloadSvg'))}</button> <button type="button" id="${p}-report" disabled>${escapeHTML(uiTranslator.t('workflow.toReport'))}</button> <button type="button" id="${p}-open-report">${escapeHTML(uiTranslator.t('calculator.openReport'))}</button> <button type="button" id="${p}-to-card" hidden>${escapeHTML(uiTranslator.t('card.open'))}</button> <span id="${p}-status" role="status"></span></div><p id="${p}-error" role="alert" hidden></p>${calcPanelSweepHTML(cfg)}</form><div id="${p}-results" aria-live="polite"></div><section id="${p}-card" class="calc-card" data-i18n-ignore tabindex="-1" hidden></section></section>`;
 const form=$(p+'-form');
 const raw=()=>Object.fromEntries(Object.entries(cfg.fields).map(([k,[id]])=>[k,uiStoredValue($(p+'-'+id))]));
 const sweep=calcPanelMountSweep(cfg,{form,raw,calcId:()=>$(p+'-calc').value});
 const baseKey=()=>`${cfg.action}:${$(p+'-calc').value}`;
 const syncBaseButtons=()=>{$(p+'-pin-base').disabled=!calcPanelResults.has(cfg.action);$(p+'-clear-base').hidden=!calcPanelBaselines.has(baseKey());};
 const renderResult=r=>{$(p+'-results').innerHTML=calcPanelResultHTML(cfg,r,calcPanelBaselines.get(baseKey())||null);syncBaseButtons();};
 // The reference card replaces the plain formula paragraph where a card exists.
 let cardCalc=null;
 function renderCard(values=null){
  const calc=$(p+'-calc').value,card=calcCardFor(cfg.action,calc),host=$(p+'-card');
  host.hidden=!card;$(p+'-formula').hidden=!!card;$(p+'-to-card').hidden=!card;if(!card){cardCalc=null;host.replaceChildren();return;}
  const kept=cardCalc===calc?new Map([...host.querySelectorAll('[data-card-section]')].map(d=>[d.dataset.cardSection,d.open])):new Map();cardCalc=calc;
  host.innerHTML=`<h3>${escapeHTML(uiTranslator.t('card.title'))}</h3>`+calcCardHTML(card,{translate:uiTranslator.t.bind(uiTranslator),unitText:u=>calcPanelText(cfg,u),locale:uiTranslator.numberLocale,values:values&&calcCardValues(card,values)});
  for(const d of host.querySelectorAll('[data-card-section]'))if(kept.has(d.dataset.cardSection))d.open=kept.get(d.dataset.cardSection);
 }
 function layout(){
  const calc=$(p+'-calc').value,visible=calcPanelVisible(cfg,calc,raw());
  for(const label of form.querySelectorAll('[data-calc-field]')){const show=visible.includes(label.dataset.calcField);label.hidden=!show;label.querySelector('input,select').disabled=!show;}
  $(p+'-formula-text').textContent=calcPanelText(cfg,cfg.i18n+'.formula.'+calc);
  const presetBox=$(p+'-presets'),presets=cfg.calcs[calc]?.presets||[];
  if(presets.length){presetBox.hidden=false;presetBox.innerHTML=`<span class="calc-presets-label">${t(cfg.i18n+'.presets')}:</span>`+presets.map((pr,i)=>`<button type="button" data-preset="${i}">${t(pr.label)}</button>`).join('');}
  else{presetBox.hidden=true;presetBox.replaceChildren();}
  if(cardCalc!==calc||!calcCardFor(cfg.action,calc))renderCard();
  syncBaseButtons();sweep.sync();
 }
 $(p+'-presets').onclick=e=>{
  const btn=e.target.closest?.('[data-preset]');if(!btn)return;
  const calc=$(p+'-calc').value,preset=cfg.calcs[calc]?.presets?.[Number(btn.dataset.preset)];if(!preset)return;
  for(const [k,val] of Object.entries(preset.values)){
   const spec=cfg.fields[k];if(!spec)continue;
   const [id,,,, ,base]=spec,el=$(p+'-'+id),unitEl=$('ui-unit-'+p+'-'+id);
   if(unitEl&&base&&unitEl.value!==base){unitEl.value=base;unitEl.dispatchEvent(new Event('change',{bubbles:true}));}
   if(el)el.value=String(val);
  }
  layout();edited();$(p+'-calculate').click();
 };
 function clear(){sweep.clear();if(calcPanelResults.delete(cfg.action))renderCard();$(p+'-results').replaceChildren();$(p+'-copy').disabled=true;$(p+'-svg').disabled=true;$(p+'-report').disabled=true;$(p+'-status').textContent='';$(p+'-error').hidden=true;syncBaseButtons();}
 function edited(){clear();if(!restoringWorkspace){panelEdited(form);capturePanel();saveProject();}}
 form.addEventListener('change',e=>{if(sweep.owns(e.target)){sweep.changed(e.target);return;}layout();if(e.target.id.startsWith('ui-unit-')){if(!restoringWorkspace){capturePanel();saveProject();}}else edited();});
 form.addEventListener('input',e=>{if(e.target.tagName==='SELECT'||!e.isTrusted)return;if(sweep.owns(e.target))sweep.changed(e.target);else edited();});
 form.onsubmit=e=>{e.preventDefault();clear();const calc=$(p+'-calc').value;
  try{const values=calcPanelValues(cfg,calc,raw()),bad=calcPanelCheck(cfg,calc,values);
   if(bad)throw Error(uiTranslator.t(cfg.i18n+'.error.number',{field:calcPanelText(cfg,cfg.i18n+'.f.'+bad.field)}));
   const r=cfg.calcs[calc].run(values,uiTranslator.t.bind(uiTranslator));calcPanelResults.set(cfg.action,r);
   renderResult(r);renderCard(values);$(p+'-copy').disabled=false;$(p+'-svg').disabled=!r.svg;$(p+'-report').disabled=false;panelCalculated(form);sweep.afterBase();
  }catch(err){$(p+'-error').textContent=calcPanelText(cfg,err.message);$(p+'-error').hidden=false;}
 };
 $(p+'-pin-base').onclick=()=>{const r=calcPanelResults.get(cfg.action);if(!r)return;calcPanelBaselines.set(baseKey(),r.rows.map(row=>row.slice()));renderResult(r);$(p+'-status').textContent=uiTranslator.t('calcPanel.basePinned');};
 $(p+'-clear-base').onclick=()=>{calcPanelBaselines.delete(baseKey());const r=calcPanelResults.get(cfg.action);if(r)renderResult(r);else syncBaseButtons();$(p+'-status').textContent=uiTranslator.t('calcPanel.baseCleared');};
 $(p+'-results').onclick=e=>{const btn=e.target.closest?.('.calc-panel-extra-svg');if(!btn)return;const r=calcPanelResults.get(cfg.action),item=r?.extraSvgs?.[Number(btn.dataset.extraSvg)];if(item?.svg)downloadFile(item.svg,`${cfg.action}-${$(p+'-calc').value}-${item.suffix||'chart'}.svg`,'image/svg+xml;charset=utf-8',{model:'IF97'});};
 $(p+'-copy').onclick=()=>{const r=calcPanelResults.get(cfg.action);if(!r)return;const base=calcPanelBaselines.get(baseKey())||null;copyTableRich(calcPanelCopyText(cfg,r,base),calcPanelCopyHTML(cfg,r,base),$(p+'-status'));};
 $(p+'-svg').onclick=()=>{const r=calcPanelResults.get(cfg.action);if(r?.svg)downloadFile(r.svg,`${cfg.action}-${$(p+'-calc').value}.svg`,'image/svg+xml;charset=utf-8',{model:'IF97'});};
 $(p+'-report').onclick=()=>{captureStudyCalculation();$(p+'-status').textContent=$('ui-report-status')?.textContent||uiTranslator.t('report.added');};
 $(p+'-to-card').onclick=()=>{const card=$(p+'-card');card.scrollIntoView({block:'start'});card.focus({preventScroll:true});};
 $(p+'-open-report').onclick=()=>showStudyReport();
 restorePanelInputs(cfg.action,form);layout();restorePanelResult(cfg.action,form);
}
