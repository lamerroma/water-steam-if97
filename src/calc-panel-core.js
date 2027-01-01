import {parseNumber} from './units.js';
// Pure (DOM-free) helpers shared by generic calculator panels and the report renderer.
export function calcPanelValues(cfg,calc,raw){
 const spec=cfg.calcs[calc],out={};
 for(const key of spec.fields){const [, , ,opts]=cfg.fields[key];out[key]=opts?raw[key]:parseNumber(String(raw[key]??''));}
 return out;
}
export function calcPanelVisible(cfg,calc,values){const spec=cfg.calcs[calc],extra=spec.visible?.(values);return extra?spec.fields.filter(k=>extra.includes(k)):spec.fields.slice();}
export function calcPanelCheck(cfg,calc,values){
 for(const k of calcPanelVisible(cfg,calc,values)){const [id,, ,opts]=cfg.fields[k];if(!opts&&!Number.isFinite(values[k]))return {field:id};}
 return null;
}
// Compare variant result rows (B) against pinned baseline rows (A).
// Returns [{key, unit, base, value, delta, pct}] with pct === null when |base| <= 1e-12 or non-finite.
export function calcPanelDiffRows(rows,baseRows){
 const map=new Map();
 for(const [k,v] of baseRows||[])if(!map.has(k))map.set(k,v);
 return (rows||[]).map(([key,value,unit])=>{
  const base=map.has(key)?map.get(key):null;
  const bothNum=typeof base==='number'&&Number.isFinite(base)&&typeof value==='number'&&Number.isFinite(value);
  const delta=bothNum?value-base:null;
  const pct=bothNum&&Math.abs(base)>1e-12?(delta/Math.abs(base))*100:null;
  return {key,unit,base,value,delta,pct};
 });
}
// Simple line chart: series [{label, color, points:[[x,y]], dash?, dots?, gaps?}], axis captions.
// Non-finite points are skipped; gaps:true breaks the line there instead of bridging it.
// Inline fills keep exported SVG and HTML reports readable on a white background,
// while CSS classes allow the dark theme to restyle on-screen plots cleanly.
export function calcPanelLineChart({series,xLabel,yLabel,width=720,height=320,yFromZero=true}){
 const pts=series.flatMap(s=>s.points).filter(([x,y])=>Number.isFinite(x)&&Number.isFinite(y));
 if(!pts.length)return '';
 const m={l:58,r:16,t:12,b:70},W=width-m.l-m.r,H=height-m.t-m.b;
 let [x0,x1]=[Math.min(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[0]))],[y0,y1]=[Math.min(...(yFromZero?[0]:[]),...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[1]))];
 if(!yFromZero){const pad=(y1-y0)*.06||1;y0-=pad;y1+=pad;}
 if(x1===x0)x1=x0+1;if(y1===y0)y1=y0+1;
 const nice=(a,b)=>{const span=b-a,step=10**Math.floor(Math.log10(span/5)),s=[1,2,5,10].map(k=>k*step).find(k=>span/k<=6)||step*10;const out=[];for(let v=Math.ceil(a/s)*s;v<=b+s*1e-9;v+=s)out.push(+v.toPrecision(12));return out;};
 const X=x=>m.l+(x-x0)/(x1-x0)*W,Y=y=>m.t+H-(y-y0)/(y1-y0)*H,esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const fmt=v=>Math.abs(v)>=1e4||Math.abs(v)>0&&Math.abs(v)<1e-3?v.toExponential(1):String(+v.toPrecision(4));
 // Long vertical captions shrink to stay inside the drawing.
 const ySize=Math.max(8,Math.min(12,2*(m.t+H/2-4)/(String(yLabel).length*.55)));
 let svg=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(yLabel)} — ${esc(xLabel)}" font-size="12" font-family="inherit"><rect class="calc-chart-bg" x="${m.l}" y="${m.t}" width="${W}" height="${H}" fill="#fff" stroke="#a5bad4"/>`;
 for(const v of nice(x0,x1))svg+=`<line class="calc-chart-grid" x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${m.t+H}" stroke="#e3e9f1"/><text class="calc-chart-axis" x="${X(v)}" y="${m.t+H+16}" text-anchor="middle" fill="#526780">${fmt(v)}</text>`;
 for(const v of nice(y0,y1))svg+=`<line class="calc-chart-grid" x1="${m.l}" x2="${m.l+W}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e9f1"/><text class="calc-chart-axis" x="${m.l-6}" y="${Y(v)+4}" text-anchor="end" fill="#526780">${fmt(v)}</text>`;
 svg+=`<text class="calc-chart-label" x="${m.l+W/2}" y="${m.t+H+36}" text-anchor="middle" fill="#1f2d3d">${esc(xLabel)}</text><text class="calc-chart-label" transform="translate(14 ${m.t+H/2}) rotate(-90)" text-anchor="middle"${ySize<12?` font-size="${ySize.toFixed(1)}"`:''} fill="#1f2d3d">${esc(yLabel)}</text>`;
 series.forEach((s,i)=>{let pen=false,d='',dots='';for(const [x,y] of s.points){if(!Number.isFinite(x)||!Number.isFinite(y)){if(s.gaps)pen=false;continue;}d+=(pen?'L':'M')+X(x).toFixed(1)+' '+Y(y).toFixed(1);pen=true;if(s.dots)dots+=`<circle cx="${X(x).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="3.5" fill="${s.color}"/>`;}svg+=`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2"${s.dash?' stroke-dasharray="6 4"':''}/>${dots}`;
  const lx=m.l+i*Math.min(240,W/series.length),ly=height-10;svg+=`<line x1="${lx}" x2="${lx+22}" y1="${ly-4}" y2="${ly-4}" stroke="${s.color}" stroke-width="2"${s.dash?' stroke-dasharray="6 4"':''}/><text class="calc-chart-label" x="${lx+28}" y="${ly}" fill="#1f2d3d">${esc(s.label)}</text>`;});
 return svg+'</svg>';
}
