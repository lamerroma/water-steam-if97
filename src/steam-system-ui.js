import {STEAM_SYS_FIELDS,STEAM_SYS_CALCS,STEAM_SYS_GROUPS,steamSysValues,steamSysVisible,steamSysRun} from './steam-system-spec.js';
export {STEAM_SYS_FIELDS,STEAM_SYS_CALCS,STEAM_SYS_GROUPS,steamSysValues,steamSysVisible,steamSysRun};
// Steam-system calculator panel UI. Inputs, units and calculated flag are saved in the workspace.
let steamSysResult=null;
function steamSysFieldHTML(key){
 const [id,unit,def,opts]=STEAM_SYS_FIELDS[key],label=escapeHTML(uiTranslator.t('steam.f.'+id))+(unit?', '+escapeHTML(unit.startsWith('steam.')?uiTranslator.t(unit):unit):'');
 if(opts)return `<label data-steam-field="${key}">${label}<select id="steam-${id}">${opts.map(([v,l])=>`<option value="${v}">${escapeHTML(l.startsWith('steam.')?uiTranslator.t(l):l)}</option>`).join('')}</select></label>`;
 return `<label data-steam-field="${key}">${label}<input id="steam-${id}" value="${def}" inputmode="decimal"></label>`;
}
function steamSysFormat(value){if(value==null)return '—';if(typeof value==='string')return value.startsWith('steam.')?uiTranslator.t(value):value;return format(value);}
function showSteamSystem(){
 selectView('panel');activeSection='steam-system';steamSysResult=null;$('calculator-view').hidden=true;$('process-view').hidden=false;document.querySelector('[role=tab][data-action=steam-system]').setAttribute('aria-selected','true');
 const t=k=>escapeHTML(uiTranslator.t(k));
 const calcOptions=STEAM_SYS_GROUPS.map(g=>`<optgroup label="${t('steam.group.'+g)}">${Object.entries(STEAM_SYS_CALCS).filter(([,c])=>c.group===g).map(([id])=>`<option value="${id}">${t('steam.calc.'+id)}</option>`).join('')}</optgroup>`).join('');
 $('process-view').innerHTML=`<section class="method"><h2 data-i18n="steam.title">${t('steam.title')}</h2><p data-i18n="steam.intro">${t('steam.intro')}</p><form id="steam-form" novalidate><div class="process-grid"><label>${t('steam.f.calc')}<select id="steam-calc">${calcOptions}</select></label>${Object.keys(STEAM_SYS_FIELDS).map(steamSysFieldHTML).join('')}</div><details class="steam-formula" open><summary>${t('steam.formula')}</summary><p id="steam-formula-text"></p></details><div class="calc-panel-actions"><button type="submit" id="steam-calculate">${t('steam.calculate')}</button> <button type="button" id="steam-copy" disabled>${t('steam.copy')}</button> <button type="button" id="steam-report" disabled>${t('workflow.toReport')}</button> <button type="button" id="steam-open-report">${t('calculator.openReport')}</button> <span id="steam-status" role="status"></span></div><p id="steam-error" role="alert" hidden></p></form><div id="steam-results" aria-live="polite"></div></section>`;
 const form=$('steam-form');
 // uiStoredValue returns the value in the field's base unit whatever unit is selected.
 const raw=()=>Object.fromEntries(Object.entries(STEAM_SYS_FIELDS).map(([k,[id]])=>[k,uiStoredValue($('steam-'+id))]));
 function layout(){
  const calc=$('steam-calc').value,spec=STEAM_SYS_CALCS[calc],r=raw();
  const fluidSelect=$('steam-fluid');for(const o of fluidSelect.options)o.disabled=!!spec.steamOnly&&!o.value.startsWith('steam');if(fluidSelect.selectedOptions[0]?.disabled)fluidSelect.value='steam-sat';
  const visible=steamSysVisible(calc,{...r,fluid:fluidSelect.value});
  for(const label of form.querySelectorAll('[data-steam-field]')){const show=visible.includes(label.dataset.steamField);label.hidden=!show;label.querySelector('input,select').disabled=!show;}
  $('steam-formula-text').textContent=uiTranslator.t('steam.formula.'+(calc==='condensate-load'?'load.'+r.loadKind:calc));
 }
 function invalidate(){steamSysResult=null;$('steam-results').replaceChildren();$('steam-copy').disabled=true;$('steam-report').disabled=true;$('steam-status').textContent='';$('steam-error').hidden=true;}
 function edited(){invalidate();if(!restoringWorkspace){panelEdited(form);capturePanel();saveProject();}}
 // A unit change converts the shown number only: keep the result, save the unit.
 form.addEventListener('change',e=>{layout();if(e.target.id.startsWith('ui-unit-')){if(!restoringWorkspace){capturePanel();saveProject();}}else edited();});
 form.addEventListener('input',e=>{if(e.target.tagName!=='SELECT'&&e.isTrusted)edited();});
 form.onsubmit=e=>{e.preventDefault();invalidate();const calc=$('steam-calc').value;
  try{const values=steamSysValues(calc,raw()),visible=steamSysVisible(calc,values);for(const k of visible){const [, , ,opts]=STEAM_SYS_FIELDS[k];if(!opts&&!Number.isFinite(values[k]))throw Error(uiTranslator.t('steam.error.number',{field:uiTranslator.t('steam.f.'+STEAM_SYS_FIELDS[k][0])}));}
   const r=steamSysRun(calc,values);steamSysResult={calc,values,...r};
   const rows=r.rows.map(([k,v,u])=>`<tr><td>${t(k)}</td><td>${escapeHTML(steamSysFormat(v))}</td><td>${escapeHTML(u.startsWith('steam.')?uiTranslator.t(u):u)}</td></tr>`).join('');
   $('steam-results').innerHTML=`<table class="sat-table"><thead><tr><th>${t('steam.r.name')}</th><th>${t('steam.r.value')}</th><th>${t('steam.r.unit')}</th></tr></thead><tbody>${rows}</tbody></table>${notes(r.notes.map(escapeHTML))}`;
   $('steam-copy').disabled=false;$('steam-report').disabled=false;panelCalculated(form);
  }catch(err){$('steam-error').textContent=err.message;$('steam-error').hidden=false;}
 };
 $('steam-copy').onclick=()=>{if(!steamSysResult)return;const text=steamSysResult.rows.map(([k,v,u])=>[uiTranslator.t(k),steamSysFormat(v),u.startsWith('steam.')?uiTranslator.t(u):u].join('\t')).join('\n');const cell='style="border:1px solid #889ab0;padding:4px 6px"';const html=`<table border="1" style="border-collapse:collapse"><thead><tr><th ${cell}>${t('steam.r.name')}</th><th ${cell}>${t('steam.r.value')}</th><th ${cell}>${t('steam.r.unit')}</th></tr></thead><tbody>${steamSysResult.rows.map(([k,v,u])=>`<tr><td ${cell}>${t(k)}</td><td ${cell}>${escapeHTML(steamSysFormat(v))}</td><td ${cell}>${escapeHTML(u.startsWith('steam.')?uiTranslator.t(u):u)}</td></tr>`).join('')}</tbody></table>`;copyTableRich(text,html,$('steam-status'));};
 $('steam-report').onclick=()=>{captureStudyCalculation();$('steam-status').textContent=$('ui-report-status')?.textContent||uiTranslator.t('report.added');};
 $('steam-open-report').onclick=()=>showStudyReport();
 restorePanelInputs('steam-system',form);layout();restorePanelResult('steam-system',form);
}
globalThis.document?.addEventListener('languagechange',()=>{if(activeSection==='steam-system'){capturePanel();showSteamSystem();}});
