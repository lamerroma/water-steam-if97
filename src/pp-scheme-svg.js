// Pure (DOM-free) engineering schematic SVG for condensing NPP/TPP thermal schemes.
// All text comes through the translator callback t() so EN mode has zero Cyrillic.
const ppSchEsc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ppSchNum=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—';

export function ppSchemeDiagramSVG(r,translate){
 const t=typeof translate==='function'?translate:(k,p)=>globalThis.uiTranslator?globalThis.uiTranslator.t(k,p):k;
 const K=273.15,kgs=r.D0,N=r.net*kgs/1e3,Q=r.Q/1e3,Qk=r.qCond*kgs/1e3;
 const N_hp=r.workHP*kgs/1e3,N_lp=r.workLP*kgs/1e3,N_p=r.pumpWork*kgs/1e3;
 const hpList=r.heaters.filter(h=>h.kind==='hp'),lpList=r.heaters.filter(h=>h.kind==='lp');
 const dea=r.dea||r.heaters.find(h=>h.kind==='deaerator');
 const hpFlow=hpList.reduce((s,h)=>s+h.alpha,0)*kgs;
 const lpFlow=lpList.reduce((s,h)=>s+h.alpha,0)*kgs;
 const lpOutT=lpList.length?lpList[0].Tout-K:dea.sat.T-K;
 const liveState=r.live.x!=null&&r.live.x<1?`x=${ppSchNum(r.live.x,3)}`:`${ppSchNum(r.live.T-K,0)} °C`;
 const exX=r.exhaust.x!=null&&r.exhaust.x<1?`x=${ppSchNum(r.exhaust.x,3)}`:`${ppSchNum(r.exhaust.T-K,0)} °C`;
 const title=t('pp.calc.'+r.template);
 const msrLabel=r.nuclear?(r.msrStages===2?t('pp.sch.msr2'):t('pp.sch.msr1')):t('pp.sch.reheater');
 const msrLine2=`${ppSchNum(r.rh.p,2)} MPa, ${ppSchNum(r.rh.T-K,0)} °C`;
 const msrExtra=r.nuclear?`${t('pp.sch.heat')}: ${ppSchNum(r.alphaRh*kgs,1)} ${t('pp.sch.kgs')}`:`${t('pp.sch.flow')}: ${ppSchNum(r.condFlow*kgs+lpFlow,0)} ${t('pp.sch.kgs')}`;
 const etaExTxt=r.exergy?` · η_ex=${ppSchNum(r.exergy.etaEx*100,1)}%`:'';
 const box=(x,y,w,h,fill,stroke,lines)=>{
  const text=lines.map((ln,i)=>`<text x="${x+w/2}" y="${y+h/2+(i-(lines.length-1)/2)*15+4}" text-anchor="middle" font-size="${i===0?12:10.5}" font-weight="${i===0?'600':'400'}" fill="#18364e">${ppSchEsc(ln)}</text>`).join('');
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>${text}`;
 };
 const steam='#c0392b',water='#2b5c8f',drain='#7f6a2a',shaft='#465768';
 const mid='pps-'+ppSchEsc(r.template);
 let svg=`<svg viewBox="0 0 880 432" role="img" aria-label="${ppSchEsc(title)}" font-family="inherit"><defs>`;
 for(const [id,col] of [['s',steam],['w',water],['d',drain]])svg+=`<marker id="${mid}-${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="${col}"/></marker>`;
 svg+=`</defs><rect class="calc-chart-bg" x="1" y="1" width="878" height="430" rx="6" fill="#ffffff" stroke="#c3d0df"/>`;
 // Header strip
 svg+=`<text class="calc-chart-label" x="20" y="26" font-size="14" font-weight="700" fill="#18364e">${ppSchEsc(title)}</text>`;
 svg+=`<text class="calc-chart-axis" x="860" y="26" text-anchor="end" font-size="12" fill="#415870">N=${ppSchNum(N,1)} MW · Q=${ppSchNum(Q,1)} MW · η=${ppSchNum(r.eta*100,2)}%${ppSchEsc(etaExTxt)}</text>`;
 svg+=`<line class="calc-chart-grid" x1="16" y1="36" x2="864" y2="36" stroke="#dde5ef"/>`;

 // === Top steam loop ===
 // SG / Boiler
 svg+=box(28,108,118,90,'#fdeee9',steam,[r.nuclear?t('pp.sch.sg'):t('pp.sch.boiler'),`Q = ${ppSchNum(Q,0)} MW`,liveState]);
 // Live steam line SG -> HPC
 svg+=`<line x1="146" y1="138" x2="226" y2="138" stroke="${steam}" stroke-width="2.2" marker-end="url(#${mid}-s)"/>`;
 svg+=`<text class="calc-chart-label" x="186" y="121" text-anchor="middle" font-size="10.5" fill="#7d2318">${ppSchNum(kgs,1)} ${ppSchEsc(t('pp.sch.kgs'))}</text>`;
 svg+=`<text class="calc-chart-label" x="186" y="132" text-anchor="middle" font-size="10" fill="#7d2318">${ppSchNum(r.live.p,2)} MPa</text>`;
 // HP cylinder
 svg+=`<polygon points="228,112 318,98 318,178 228,164" fill="#f7eef0" stroke="${steam}" stroke-width="1.8"/>`;
 svg+=`<text x="273" y="134" text-anchor="middle" font-size="12" font-weight="600" fill="#18364e">${ppSchEsc(t('pp.sch.hpc'))}</text>`;
 svg+=`<text x="273" y="150" text-anchor="middle" font-size="10.5" fill="#415870">${ppSchNum(N_hp,0)} MW</text>`;
 // HPC -> MSR / Reheater
 svg+=`<line x1="318" y1="138" x2="366" y2="138" stroke="${steam}" stroke-width="2" marker-end="url(#${mid}-s)"/>`;
 // MSR / Reheater box
 svg+=box(368,100,136,76,'#fff6e5','#b7791f',[msrLabel,msrLine2,msrExtra]);
 // Nuclear live-steam heating tap & separator drain
 if(r.nuclear){
  svg+=`<path d="M186 138 V72 H436 V98" fill="none" stroke="${steam}" stroke-width="1.3" stroke-dasharray="5 3" marker-end="url(#${mid}-s)"/>`;
  svg+=`<text class="calc-chart-axis" x="311" y="65" text-anchor="middle" font-size="10" fill="#7d2318">${ppSchEsc(t('pp.sch.msrTap'))}: ${ppSchNum(r.alphaRh2*kgs,1)} ${ppSchEsc(t('pp.sch.kgs'))}</text>`;
  if(r.msrStages===2&&r.alphaRh1>0){
   svg+=`<path d="M273 105 V86 H402 V98" fill="none" stroke="${steam}" stroke-width="1.2" stroke-dasharray="4 3" marker-end="url(#${mid}-s)"/>`;
   svg+=`<text class="calc-chart-axis" x="338" y="82" text-anchor="middle" font-size="9.5" fill="#7d2318">I: ${ppSchNum(r.alphaRh1*kgs,1)} ${ppSchEsc(t('pp.sch.kgs'))}</text>`;
  }
  if(r.sepWater>0){
   svg+=`<path d="M418 176 V258" fill="none" stroke="${drain}" stroke-width="1.4" stroke-dasharray="4 3" marker-end="url(#${mid}-d)"/>`;
   svg+=`<text class="calc-chart-axis" x="425" y="218" font-size="9.5" fill="#6b581e">${ppSchEsc(t('pp.sch.sep'))}: ${ppSchNum(r.sepWater*kgs,1)}</text>`;
  }
 }
 // MSR -> LPC
 svg+=`<line x1="504" y1="138" x2="554" y2="138" stroke="${steam}" stroke-width="2" marker-end="url(#${mid}-s)"/>`;
 // LP cylinder
 svg+=`<polygon points="556,108 696,86 696,190 556,168" fill="#f7eef0" stroke="${steam}" stroke-width="1.8"/>`;
 svg+=`<text x="626" y="134" text-anchor="middle" font-size="12" font-weight="600" fill="#18364e">${ppSchEsc(t('pp.sch.lpc'))}</text>`;
 svg+=`<text x="626" y="150" text-anchor="middle" font-size="10.5" fill="#415870">${ppSchNum(N_lp,0)} MW</text>`;
 // Shaft & Generator
 svg+=`<line x1="696" y1="138" x2="758" y2="138" stroke="${shaft}" stroke-width="3"/>`;
 svg+=`<circle cx="792" cy="138" r="32" fill="#e9f3ee" stroke="#2c7a5b" stroke-width="2"/>`;
 svg+=`<text x="792" y="134" text-anchor="middle" font-size="13" font-weight="700" fill="#1c5c43">${ppSchEsc(t('pp.sch.gen'))}</text>`;
 svg+=`<text x="792" y="150" text-anchor="middle" font-size="10.5" fill="#1c5c43">${ppSchNum(N,0)} MW</text>`;
 // Exhaust LPC -> Condenser
 svg+=`<line x1="687" y1="189" x2="687" y2="256" stroke="${steam}" stroke-width="2.2" marker-end="url(#${mid}-s)"/>`;
 svg+=`<text class="calc-chart-label" x="695" y="216" font-size="10" fill="#7d2318">${ppSchNum(r.exhaust.p*1e3,1)} kPa · ${ppSchEsc(exX)}</text>`;
 svg+=`<text class="calc-chart-label" x="695" y="230" font-size="10" fill="#7d2318">${ppSchNum(r.condFlow*kgs,1)} ${ppSchEsc(t('pp.sch.kgs'))}</text>`;

 // === Bottom feedwater regenerative loop ===
 svg+=box(612,258,150,74,'#e8f1fa',water,[t('pp.sch.condenser'),`Q_k = ${ppSchNum(Qk,0)} MW`,`${ppSchNum(r.exhaust.T-K,1)} °C`]);
 svg+=`<path d="M687 332 V376 H630" fill="none" stroke="${water}" stroke-width="2.2" marker-end="url(#${mid}-w)"/>`;
 svg+=`<circle cx="610" cy="376" r="18" fill="#e8f1fa" stroke="${water}" stroke-width="1.6"/>`;
 svg+=`<text x="610" y="380" text-anchor="middle" font-size="10" font-weight="600" fill="#18364e">${ppSchEsc(t('pp.sch.cp'))}</text>`;
 svg+=`<line x1="592" y1="376" x2="574" y2="376" stroke="${water}" stroke-width="2.2" marker-end="url(#${mid}-w)"/>`;
 svg+=box(450,348,122,56,'#e8f1fa',water,[`${t('pp.sch.lph')} (×${lpList.length})`,`${ppSchNum(lpOutT,0)} °C`,`Σ${ppSchNum(lpFlow,1)} ${t('pp.sch.kgs')}`]);
 svg+=`<path d="M450 376 H412 V320" fill="none" stroke="${water}" stroke-width="2.2" marker-end="url(#${mid}-w)"/>`;
 svg+=box(360,260,104,58,'#eef5e8','#4f772d',[t('pp.sch.dea'),`${ppSchNum(dea.ph,2)} MPa`,`${ppSchNum(dea.sat.T-K,0)} °C`]);
 svg+=`<path d="M360 289 H318 V356" fill="none" stroke="${water}" stroke-width="2.2" marker-end="url(#${mid}-w)"/>`;
 svg+=`<circle cx="318" cy="376" r="18" fill="#e8f1fa" stroke="${water}" stroke-width="1.6"/>`;
 svg+=`<text x="318" y="380" text-anchor="middle" font-size="10" font-weight="600" fill="#18364e">${ppSchEsc(t('pp.sch.fp'))}</text>`;
 svg+=`<line x1="300" y1="376" x2="278" y2="376" stroke="${water}" stroke-width="2.2" marker-end="url(#${mid}-w)"/>`;
 svg+=box(144,348,132,56,'#e8f1fa',water,[`${t('pp.sch.hph')} (×${hpList.length})`,`${ppSchNum(r.TfeedOut-K,0)} °C`,`Σ${ppSchNum(hpFlow,1)} ${t('pp.sch.kgs')}`]);
 svg+=`<path d="M144 376 H86 V200" fill="none" stroke="${water}" stroke-width="2.2" marker-end="url(#${mid}-w)"/>`;
 svg+=`<text class="calc-chart-axis" x="318" y="406" text-anchor="middle" font-size="9.5" fill="#415870">N_p=${ppSchNum(N_p,1)} MW</text>`;
 svg+=`<text class="calc-chart-label" x="78" y="280" text-anchor="end" font-size="10" fill="#2b5c8f">${ppSchNum(r.TfeedOut-K,0)} °C</text>`;
 svg+=`<text class="calc-chart-label" x="78" y="294" text-anchor="end" font-size="10" fill="#2b5c8f">${ppSchNum(kgs,0)} ${ppSchEsc(t('pp.sch.kgs'))}</text>`;

 // === Extraction lines & drain cascades ===
 svg+=`<path d="M254 168 V346" fill="none" stroke="${steam}" stroke-width="1.4" stroke-dasharray="5 3" marker-end="url(#${mid}-s)"/>`;
 if(r.deaAboveRh){
  svg+=`<path d="M294 174 V236 H386 V258" fill="none" stroke="${steam}" stroke-width="1.4" stroke-dasharray="5 3" marker-end="url(#${mid}-s)"/>`;
 }else{
  svg+=`<path d="M582 172 V236 H448 V258" fill="none" stroke="${steam}" stroke-width="1.4" stroke-dasharray="5 3" marker-end="url(#${mid}-s)"/>`;
 }
 svg+=`<path d="M602 176 V250 H528 V346" fill="none" stroke="${steam}" stroke-width="1.4" stroke-dasharray="5 3" marker-end="url(#${mid}-s)"/>`;
 // Drain cascades: HPH -> D and LPH -> Condenser
 svg+=`<path d="M276 360 H342 V304 H358" fill="none" stroke="${drain}" stroke-width="1.3" stroke-dasharray="3 3" marker-end="url(#${mid}-d)"/>`;
 svg+=`<path d="M572 362 H646 V334" fill="none" stroke="${drain}" stroke-width="1.3" stroke-dasharray="3 3" marker-end="url(#${mid}-d)"/>`;

 // Legend strip
 svg+=`<line x1="20" y1="420" x2="42" y2="420" stroke="${steam}" stroke-width="2"/><text class="calc-chart-axis" x="48" y="424" font-size="10" fill="#415870">${ppSchEsc(t('pp.sch.legendSteam'))}</text>`;
 svg+=`<line x1="170" y1="420" x2="192" y2="420" stroke="${water}" stroke-width="2"/><text class="calc-chart-axis" x="198" y="424" font-size="10" fill="#415870">${ppSchEsc(t('pp.sch.legendWater'))}</text>`;
 svg+=`<line x1="340" y1="420" x2="362" y2="420" stroke="${drain}" stroke-width="1.5" stroke-dasharray="4 3"/><text class="calc-chart-axis" x="368" y="424" font-size="10" fill="#415870">${ppSchEsc(t('pp.sch.legendDrain'))}</text>`;
 svg+=`</svg>`;
 return svg;
}

const PP_EXERGY_COLORS={condenser:'#c0392b',lpTurbine:'#d97706',hpTurbine:'#e67e22',msr:'#8e44ad',hpHeaters:'#2b6cb0',deaerator:'#319795',lpHeaters:'#4a90c2',pumps:'#6c7a89',generator:'#7f6a2a'};

export function ppExergyChartSVG(r,translate){
 if(!r?.exergy||!(r.exergy.exIn>0))return '';
 const t=typeof translate==='function'?translate:(k,p)=>globalThis.uiTranslator?globalThis.uiTranslator.t(k,p):k;
 const kgs=r.D0,exInMW=r.exergy.exIn*kgs/1e3,netMW=r.net*kgs/1e3,lossMW=r.exergy.exLoss*kgs/1e3;
 const title=t('pp.exergy.chartTitle');
 const comps=(r.exergy.components||[]).map(c=>({id:c.id,label:t('pp.exergy.'+c.id),lossMW:Math.max(0,c.loss*kgs/1e3),share:Math.max(0,c.share||0),color:PP_EXERGY_COLORS[c.id]||'#5b7083'})).sort((a,b)=>b.lossMW-a.lossMW);
 const barX=24,barW=832,barY=56,barH=38;
 const totalSeg=Math.max(exInMW,netMW+comps.reduce((s,c)=>s+c.lossMW,0),1e-9);
 let svg=`<svg viewBox="0 0 880 356" role="img" aria-label="${ppSchEsc(title)}" font-family="inherit">`;
 svg+=`<rect class="calc-chart-bg" x="1" y="1" width="878" height="354" rx="6" fill="#ffffff" stroke="#c3d0df"/>`;
 svg+=`<text class="calc-chart-label" x="24" y="26" font-size="14" font-weight="700" fill="#18364e">${ppSchEsc(title)}</text>`;
 svg+=`<text class="calc-chart-axis" x="856" y="26" text-anchor="end" font-size="11.5" fill="#415870">E_in=${ppSchNum(exInMW,1)} MW · N=${ppSchNum(netMW,1)} MW · ΣI=${ppSchNum(lossMW,1)} MW · η_ex=${ppSchNum(r.exergy.etaEx*100,1)}%</text>`;
 svg+=`<line class="calc-chart-grid" x1="16" y1="36" x2="864" y2="36" stroke="#dde5ef"/>`;
 // Stacked Grassmann bar (Net work + component destructions)
 const segs=[{label:t('pp.exergy.netWork'),mw:Math.max(0,netMW),share:Math.max(0,netMW/totalSeg),color:'#2c7a5b'},...comps.filter(c=>c.lossMW>0).map(c=>({label:c.label,mw:c.lossMW,share:c.lossMW/totalSeg,color:c.color}))];
 let curX=barX;
 for(const seg of segs){
  const w=seg.mw/totalSeg*barW;if(w<=0.3)continue;
  svg+=`<rect x="${curX.toFixed(1)}" y="${barY}" width="${w.toFixed(1)}" height="${barH}" fill="${seg.color}" stroke="#ffffff" stroke-width="0.8"><title>${ppSchEsc(`${seg.label}: ${ppSchNum(seg.mw,2)} MW (${ppSchNum(seg.share*100,1)}%)`)}</title></rect>`;
  if(w>44)svg+=`<text x="${(curX+w/2).toFixed(1)}" y="${barY+23}" text-anchor="middle" font-size="11" font-weight="600" fill="#ffffff">${ppSchNum(seg.share*100,1)}%</text>`;
  curX+=w;
 }
 svg+=`<rect x="${barX}" y="${barY+52}" width="12" height="10" rx="2" fill="#2c7a5b"/>`;
 svg+=`<text class="calc-chart-axis" x="${barX+18}" y="${barY+61}" font-size="10.5" fill="#415870">${ppSchEsc(t('pp.exergy.netWork'))} (${ppSchNum(netMW/totalSeg*100,1)}%)</text>`;
 // Ranked horizontal bars for component exergy destruction
 const maxLoss=Math.max(...comps.map(c=>c.lossMW),1e-9);
 const listX=252,listMaxW=456,rowY0=132,rowStep=23;
 svg+=`<line class="calc-chart-grid" x1="${listX}" y1="${rowY0-6}" x2="${listX}" y2="${rowY0+comps.length*rowStep-4}" stroke="#a5bad4"/>`;
 comps.forEach((c,i)=>{
  const y=rowY0+i*rowStep,w=c.lossMW/maxLoss*listMaxW;
  svg+=`<text class="calc-chart-label" x="${listX-10}" y="${y+13}" text-anchor="end" font-size="11" fill="#18364e">${ppSchEsc(c.label)}</text>`;
  svg+=`<rect x="${listX}" y="${y+2}" width="${Math.max(w,1).toFixed(1)}" height="14" rx="2" fill="${c.color}"/>`;
  svg+=`<text class="calc-chart-axis" x="${(listX+Math.max(w,1)+8).toFixed(1)}" y="${y+13}" font-size="10.5" fill="#415870">${ppSchNum(c.lossMW,1)} MW (${ppSchNum(c.share*100,1)}%)</text>`;
 });
 svg+=`</svg>`;
 return svg;
}
