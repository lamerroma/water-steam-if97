import {SNAPSHOT_REPORT_PANELS,reportHasPanelSweep,readStudyReport,studyReportHTML,reportKindLabel,evaluateReportEntry,reportMetricLabel} from './study-report.js';
let studyReport=readStudyReport(null),flowReportInput=null;
const studyMessage=message=>{if($('ui-report-status'))$('ui-report-status').textContent=uiTranslator.text(message);if($('study-status'))$('study-status').textContent=message;else $('result-status').textContent=message;};
function appendStudyEntry(entry){if(entry.kind==='flow'&&activeSection==='flow'&&panelForm()?.dataset.calculated==='true')entry={...entry,origin:{inputs:panelInputs(panelForm()),calculated:true,model:modelValue()}};try{studyReport=readStudyReport({...studyReport,entries:[...studyReport.entries,{title:'',comment:'',model:modelValue(),...entry}]});saveProject();studyMessage(uiTranslator.t('report.added'));}catch(e){studyMessage(e.message);}}
// The shown result of a property panel: inputs with their units, notes and tables.
const PANEL_TABLE_HOSTS={boundaries:'scientific-output',comparison:'scientific-output',satgrid:'satgrid-results',batch:'batch-results'};
function panelTableEntry(){
 const form=panelForm(),host=$(PANEL_TABLE_HOSTS[activeSection]||'learn-output');capturePanel();
 const shown=el=>!el.closest('[hidden]')&&el.getClientRects().length>0;
 const clean=el=>{const copy=el.cloneNode(true);copy.querySelectorAll('[data-satgrid-open],svg,[hidden],select,input').forEach(x=>x.remove());return copy.textContent.replace(/\s+/g,' ').trim();};
 const given=[];
 for(const el of form.querySelectorAll('input,select')){
  if(el.disabled||el.type==='file'||el.type==='submit'||!el.id||el.id.startsWith('ui-unit-')||!shown(el))continue;
  const label=el.closest('label')||document.querySelector('label[for="'+el.id+'"]'),unit=$('ui-unit-'+el.id);if(!label)continue;
  given.push([clean(label).slice(0,600),el.tagName==='SELECT'?el.selectedOptions[0]?.textContent.trim()||'':el.value,unit?unit.selectedOptions[0]?.textContent.trim()||'':'']);
 }
 const tables=[],titles=new Set();
 for(const table of host.querySelectorAll('table')){
  const before=table.previousElementSibling,title=before?.matches('p,h3')&&clean(before).length<200?clean(before):'';if(title)titles.add(before);
  const headers=[...table.querySelectorAll('thead th')].map(clean),rows=[...table.querySelectorAll('tbody tr')].filter(row=>shown(row)&&!row.hidden).map(row=>[...row.cells].map(clean));
  const last=headers.length-1;if(rows.length&&rows.every(row=>row.length<=last||!row[last])){headers.pop();for(const row of rows)if(row.length>last)row.pop();}
  tables.push({title,headers,rows});
 }
 const notes=[...new Set([...host.querySelectorAll('p,li')].filter(el=>!titles.has(el)&&!el.closest('table')&&!el.querySelector('button')&&!el.querySelector('p,li')).map(clean).filter(Boolean))].slice(0,30).map(v=>v.slice(0,1500));
 const method=['gases','humid','ice','d2o','seawater','boundaries'].includes(activeSection)?notes.shift()||'':activeSection==='comparison'?'IF97 / IAPWS-95':form.dataset.model||modelValue();
 return {kind:'panel-table',title:uiTranslator.t('tool.'+activeSection+'.name'),input:{panel:activeSection,origin:panelRecords[activeSection],method:method.slice(0,200),given,tables,notes}};
}
function captureStudyCalculation(){
 if(['custom-cycle','water-process','turbine','flash','engineering','flow','cycles','exchanger','power-plant','channel','steam-system','functions',...SNAPSHOT_REPORT_PANELS].includes(activeSection)&&panelForm()?.dataset.calculated!=='true'){studyMessage(uiTranslator.t('workflow.stale'));return;}
 if(activeSection==='power-plant'||activeSection==='channel'||activeSection==='steam-system'){const prefix=activeSection==='power-plant'?'pp':activeSection==='channel'?'ch':'steam';const calc=$(prefix+'-calc').value;appendStudyEntry({kind:activeSection,title:uiTranslator.t(prefix+'.title')+': '+uiTranslator.t(prefix+'.calc.'+calc),input:panelInputs(panelForm()),model:'IF97'});return;}
 if(SNAPSHOT_REPORT_PANELS.includes(activeSection)){appendStudyEntry(panelTableEntry());return;}
 if(['projects','study','help','research','libraries'].includes(activeSection)){studyMessage(uiTranslator.t('report.notHere'));return;}
 if(activeSection==='functions'){appendStudyEntry({kind:'functions',title:uiTranslator.t('fn.title'),input:panelInputs(panelForm()),model:$('fn-model').value});return;}
 if(activeSection==='custom-cycle'&&customCycleResult){addCustomCycleReport();return;}
 if(activeSection==='water-process'&&waterProcessResult){addWaterProcessReport();return;}
 if($('steam-diagram')&&!$('process-view').hidden){const canvas=$('steam-diagram');if($('diagram-png')?.disabled){studyMessage('Дочекайтеся завершення побудови діаграми');return;}appendStudyEntry({kind:'diagram',title:document.querySelector('.diagram-heading h2')?.textContent||activeSection,image:canvas.toDataURL('image/png'),caption:document.querySelector('.diagram-path-note')?.textContent||'Схематичне з’єднання станів; координати осей і одиниці показано на діаграмі.'});return;}
 if(activeSection==='cycles'&&learningResult&&panelForm()?.dataset.calculated==='true'){appendStudyEntry({kind:'cycle',title:'Цикл '+learningResult.input.type,input:learningResult.input});return;}
 if(activeSection==='exchanger'&&exchangerResult){appendStudyEntry({kind:'exchanger',title:'Теплообмінник: LMTD та площа',input:exchangerResult.input});return;}
 if(activeSection==='flow'&&flowResult&&flowReportInput){appendStudyEntry({kind:'flow',title:'Витрати та гідравліка',input:flowReportInput});return;}
 if(panelForm()?.dataset.calculated==='true'&&storedProcess&&['turbine','flash','engineering'].includes(activeSection)){appendStudyEntry({kind:'process',title:processLabel(storedProcess.type),input:{type:storedProcess.type,args:storedProcess.args},model:storedProcess.model});return;}
 if(['general','saturation'].includes(activeSection)&&last){const val=calculatorValidation();if(!val.ok&&Object.keys(val.errors||{}).length){studyMessage('Перевірте введені дані');return;}const mode=$('mode').value,a=pressureInput(parseNumber($('input-a').value),$('unit-a').value,pressureSettings),b=mode.startsWith('sat')?0:pressureInput(parseNumber($('input-b').value),$('unit-b').value,pressureSettings);appendStudyEntry({kind:'state',title:'Стан води та пари',input:{mode,a,b}});return;}
 studyMessage('Спочатку розрахуйте стан, процес або гідравліку');
}
var studyRenderRunner,studyRenderRevision=0;
function reportLabelSubset(language){
 const catalog=LOCALIZATION_CATALOGS?.[language]||LOCALIZATION_CATALOGS?.uk||{};
 return Object.fromEntries(Object.entries(catalog).filter(([k])=>/^(?:pp|ch|steam|fn|calcPanel)\./.test(k)));
}
function cancelStudyRender(){studyRenderRevision++;studyRenderRunner?.cancel();for(const id of ['study-export','study-preview','study-print'])if($(id))$(id).disabled=false;if($('study-render-cancel'))$('study-render-cancel').hidden=true;}
async function studyRender(action){
 cancelStudyRender();workflowReportReview();const revision=studyRenderRevision,snapshot=JSON.stringify(studyReport),section=activeSection,language=uiTranslator.language,baseUrl=/^https?:\/\//.test(location.href)?location.href.replace(/#.*$/,''):'',options={language,version:APP_BUILD.version,build:APP_BUILD.id,baseUrl},title=$('project-title').value;
 const current=()=>revision===studyRenderRevision&&section===activeSection&&snapshot===JSON.stringify(studyReport)&&language===uiTranslator.language&&title===$('project-title').value;
 try{
  let html;
  if(studyReport.entries.some(e=>e.kind==='rankine-sweep'||reportHasPanelSweep(e))){
   studyRenderRunner??=createAppCalculationRunner(120000);for(const id of ['study-export','study-preview','study-print'])if($(id))$(id).disabled=true;if($('study-render-cancel'))$('study-render-cancel').hidden=false;studyMessage(language==='en'?'Calculating report in background…':'Фоновий розрахунок звіту…');
   html=await studyRenderRunner.studyReport(title,studyReport,{...options,labels:reportLabelSubset(language)});
  }else{
   const tr=createTranslator(LOCALIZATION_CATALOGS,language);
   html=studyReportHTML(title,studyReport,{...options,translate:(k,p)=>tr.t(k,p)});
  }
  if(current()){action(html);studyMessage(language==='en'?'Report ready.':'Звіт готовий.');}
 }catch(error){if(current())studyMessage(error.message);}
 finally{if(revision===studyRenderRevision)cancelStudyRender();}
}
function studyExport(){return studyRender(html=>downloadFile(html,'study-report.html','text/html;charset=utf-8'));}
function studyPreview(print=false){return studyRender(html=>{const frame=document.createElement('iframe');frame.title='Звіт розрахунку';frame.sandbox='allow-same-origin allow-modals';frame.style.cssText='width:100%;height:70vh;border:1px solid #aac';$('study-preview-frame')?.remove();frame.id='study-preview-frame';if(print)frame.onload=()=>frame.contentWindow.print();frame.srcdoc=localizedDocument(html);$('study-list').after(frame);});}
window.addEventListener('pagehide',cancelStudyRender);
document.addEventListener('languagechange',cancelStudyRender);
document.addEventListener('input',e=>{if(e.target.id==='project-title')cancelStudyRender();});

function showStudyReport(){selectView('panel');activeSection='study';$('calculator-view').hidden=true;$('process-view').hidden=false;document.querySelector('[data-action=study][role=tab]').setAttribute('aria-selected','true');
 $('process-view').innerHTML=`<section class="method"><h2>Звіт розрахунку</h2><p>На потрібній вкладці виконайте розрахунок і натисніть «Додати до звіту» на панелі інструментів. Блоки зберігають вихідні дані; результати перераховуються при експорті. Діаграма зберігається як знімок поточного вигляду.</p><label>Автор<input id="study-author" maxlength="120"></label><label>Назва роботи<input id="study-assignment" maxlength="200"></label><label>Умова та мета<textarea id="study-intro" maxlength="3000" rows="3"></textarea></label><p>HTML-звіт відкривається автономно. Для PDF відкрийте його та оберіть друк → зберегти як PDF.</p><button id="study-export">Експорт звіту HTML</button><button id="study-preview">Переглянути звіт</button><button id="study-print">Друк / PDF</button><button id="study-render-cancel" hidden data-i18n-ignore>${uiTranslator.language==='en'?'Cancel report':'Скасувати звіт'}</button><p id="study-status" role="status"></p><section id="study-review" data-i18n-ignore></section><nav id="study-outline" data-i18n-ignore aria-label="Зміст звіту"></nav><div id="study-list"></div></section>`;
 for(const key of ['author','assignment','intro']){$('study-'+key).value=studyReport[key];$('study-'+key).oninput=()=>{studyReport[key]=$('study-'+key).value;workflowReportReview();saveProject();};}
 function list(){const container=$('study-list');container.replaceChildren();if(!studyReport.entries.length){const empty=document.createElement('p');empty.className='ui-empty-state';empty.dataset.i18nIgnore='';empty.textContent=uiTranslator.language==='en'?'Your report is empty. Calculate a state or process and choose “Add to report”.':'Звіт порожній. Розрахуйте стан або процес і натисніть «Додати до звіту».';container.append(empty);}studyReport.entries.forEach((entry,index)=>{const section=document.createElement('fieldset'),legend=document.createElement('legend');section.id='study-block-'+index;legend.textContent=String(index+1)+'. '+reportKindLabel(entry.kind,uiTranslator.language);section.append(legend);const preview=document.createElement('p');preview.dataset.i18nIgnore='';if(entry.kind==='rankine-sweep')preview.textContent=`${entry.input.config.model} · p: ${entry.input.min} → ${entry.input.max} MPa abs · ${entry.input.count}`;else if(entry.kind==='diagram')preview.textContent=entry.caption;else if(entry.kind==='functions'){const r=evaluateReportEntry(entry,{translate:(k,p)=>uiTranslator.t(k,p)});preview.textContent=`${r.model} · ${uiTranslator.t('fn.summary',{lines:r.fnResult.lines.length,errors:r.fnResult.lines.filter(l=>l.error).length})}`;}else if(['power-plant','channel','steam-system'].includes(entry.kind)){const r=evaluateReportEntry(entry,{translate:(k,p)=>uiTranslator.t(k,p)}),prefix=entry.kind==='power-plant'?'pp':entry.kind==='channel'?'ch':'steam';preview.textContent=uiTranslator.t(prefix+'.calc.'+r.calc)+' · '+r.rows.slice(0,3).map(([k,v,u])=>uiTranslator.t(k)+' = '+(typeof v==='number'?format(v):typeof v==='string'&&/^(?:pp|ch|steam)\./.test(v)?uiTranslator.t(v):v??'—')+(u?' '+(/^(?:pp|ch|steam|fn)\./.test(u)?uiTranslator.t(u):u):'')).join('; ');}else{const r=evaluateReportEntry(entry);const keyOrder={cycle:['power','efficiency','net'],exchanger:['heatTransferArea','lmtd','heat','U'],flow:['mass','Re','lossPressure','shaftPower']}[entry.kind];const shortRows=keyOrder?r.rows.filter(([k])=>keyOrder.includes(k)):r.rows.slice(0,4);preview.textContent=shortRows.map(([k,v,u])=>reportMetricLabel(k,uiTranslator.language)+' = '+format(v)+' '+u).join('; ')||r.states.map(q=>'p = '+format(q.p)+' MPa; h = '+format(q.h)+' kJ/kg').join(' · ');}if(entry.kind==='panel-table')preview.textContent=(entry.input.tables[0]?.rows||[]).slice(0,4).map(row=>row.length===3?row[0]+' = '+row[1]+' '+row[2]:row.slice(0,4).join(' · ')).join('; ');if(entry.kind==='comparison')preview.textContent=entry.input.states.map(q=>(q.name||'—')+' · '+q.model).join(' ↔ ');if(entry.kind==='research')preview.textContent=entry.input.parameter+' · '+entry.input.start+' → '+entry.input.end+' · '+entry.input.count+' '+featureText('точок','points');section.append(preview);if(entry.kind!=='diagram'){const open=document.createElement('button');open.textContent='Відкрити вихідний розрахунок';open.onclick=()=>openReportCalculation(entry);section.append(open);}for(const [key,label,max] of [['title','Назва блоку',120],['comment','Пояснення та висновок',3000]]){const l=document.createElement('label');l.append(document.createTextNode(label));const el=document.createElement(key==='comment'?'textarea':'input');el.value=entry[key];el.maxLength=max;el.dataset.i18nIgnore='';el.oninput=()=>{entry[key]=el.value;workflowReportReview();saveProject();};l.append(el);section.append(l);}for(const [name,fn,disabled] of [['Вище',()=>{[studyReport.entries[index-1],studyReport.entries[index]]=[studyReport.entries[index],studyReport.entries[index-1]];},index===0],['Нижче',()=>{[studyReport.entries[index+1],studyReport.entries[index]]=[studyReport.entries[index],studyReport.entries[index+1]];},index===studyReport.entries.length-1],['Видалити блок',()=>studyReport.entries.splice(index,1),false]]){const b=document.createElement('button');b.textContent=name;b.disabled=disabled;b.onclick=()=>{fn();list();saveProject();};section.append(b);}container.append(section);});translateUI(container);workflowReportReview();}
 list();$('study-export').onclick=studyExport;$('study-preview').onclick=()=>studyPreview();$('study-print').onclick=()=>studyPreview(true);$('study-render-cancel').onclick=()=>{cancelStudyRender();studyMessage(uiTranslator.language==='en'?'Report cancelled.':'Формування звіту скасовано.');};
 $('study-list').addEventListener('input',cancelStudyRender);$('study-list').addEventListener('click',cancelStudyRender);for(const key of ['author','assignment','intro'])$('study-'+key).addEventListener('input',cancelStudyRender);
}
const studyButton=document.createElement('button');studyButton.id='study-add-current';studyButton.textContent='Додати до звіту';studyButton.onclick=captureStudyCalculation;document.querySelector('.toolbar').insertBefore(studyButton,document.querySelector('.toolbar span'));
