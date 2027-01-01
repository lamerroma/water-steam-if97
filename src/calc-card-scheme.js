import {calculate} from './engine.js';
import {CARD_K,cardSym} from './calc-card.js';
import {ppsScheme,PP_SCHEME_TEMPLATES} from './pp-scheme.js';
// Reference cards of the thermal schemes, built from the scheme template: one heat
// balance per heater, flows as shares of the live steam flow. Heaters are numbered from
// the highest pressure, as in the result table.
const cardSchemeName=([name,kind])=>kind==='deaerator'?['pp.heater.deaerator']:['pp.heater.'+kind,{n:name.replace(/\D/g,'')}];
const cardSchemeSum=(list,sign='+')=>list.join(sign);
function cardScheme(template,names,compare,source){
 const tpl=PP_SCHEME_TEMPLATES[template],all=tpl.heaters,n=all.length,nuclear=tpl.nuclear,two=tpl.msrStages===2,feed=!!tpl.feedDrain,kj='кДж/кг',mw=['МВт',1e-3];
 const hp=all.map((h,i)=>i).filter(i=>all[i][1]==='hp'),lp=all.map((h,i)=>i).filter(i=>all[i][1]==='lp'),de=all.findIndex(h=>h[1]==='deaerator');
 const S={},steps=[],add=(sym,title,expr,more)=>steps.push({title,sym,expr,...more});
 const sym=(k,m,label,unit)=>{S[k]=cardSym(m,label,unit);};
 sym('h0',['h','0'],'card.sch.h0',kj);sym('s1',['h','1t'],['card.sch.s1',cardSchemeName(all[0])],kj);sym('e1',['η','1'],'pp.f.ketaHP');sym('e2',['η','2'],'pp.f.ketaLP');sym('s2',['h','2t'],'card.sch.s2',kj);
 all.forEach((h,i)=>{const k=i+1,name=cardSchemeName(h);
  sym('a'+k,['α',String(k)],['card.sch.a',name]);sym('h'+k,['h',String(k)],['card.sch.h',name],kj);
  sym('w'+k,['h','@wat',String(k)],[h[1]==='deaerator'?'card.sch.wd':'card.sch.w',name],kj);if(h[1]!=='deaerator')sym('d'+k,['h','@dr',String(k)],['card.sch.d',name],kj);});
 sym('hx',['h','@hpx'],'card.sch.hx',kj);sym('hr',['h','@rh'],'card.sch.hr',kj);sym('hk',['h','k'],'card.sch.hk',kj);sym('hc',['h′','k'],'card.chp.hc',kj);
 // Number of extractions of the HP cylinder: fixed when one of the heaters takes the exhaust.
 const exhaust=all.findIndex(h=>h[2]==='exhaust'),counts=exhaust>=0?[exhaust+1]:Array.from({length:n-1},(_,i)=>i+1);
 const when=c=>counts.length>1?{when:x=>x.count===c}:{},shares=(from,to)=>Array.from({length:to-from},(_,i)=>'a'+(from+i+1)),energy=(from,to)=>Array.from({length:to-from},(_,i)=>`a${from+i+1}*h${from+i+1}`);
 const wp=(k,title,v,p1,p2)=>add(k,title,`1000*${v}*(${p2}-${p1})/ep`);
 sym('vk',['v′','k'],'card.sch.vk','м³/кг');sym('vd',['v′','@dea'],'card.sch.vd','м³/кг');sym('pk',['p','k'],'card.cond.pk','МПа');sym('pd',['p','@dea'],'card.sch.pd','МПа');sym('pc',['p','@cp'],'card.sch.pc','МПа');sym('pf',['p','@fp2'],'card.sch.pf','МПа');sym('ep',['η','@pu'],'pp.f.etaPump');
 sym('lc',['l','@cp'],'card.sch.lc',kj);sym('lf',['l','@fp2'],'card.sch.lf',kj);sym('wc',['h','@cp'],'card.sch.wc',kj);sym('wf',['h','@fp2'],'card.sch.wf',kj);
 add('h1',['card.sch.s.h1',cardSchemeName(all[0])],'h0-e1*(h0-s1)');
 for(const c of counts)if(c<n)add('h'+(c+1),['card.sch.s.h2',cardSchemeName(all[c])],'hr-e2*(hr-s2)',when(c));
 wp('lc','card.sch.s.lc','vk','pk','pc');add('wc','card.sch.s.wc','hc+lc');wp('lf','card.sch.s.lf','vd','pd','pf');add('wf','card.sch.s.wf',`w${de+1}+lf`);
 sym('rh',['α','@rh'],'card.sch.rh');
 if(nuclear){
  sym('x',['x','@hpx'],'card.sch.x');sym('xs',['x','@sep'],'card.sch.xs');sym('b',['β'],'card.sch.b');sym('sep',['α','@sep'],'card.sch.sep');sym('sw',['α','@wat'],'card.sch.sw');sym('hs',['h','@sep'],'card.sch.hs',kj);sym('hq',['h′','@sep'],'card.sch.hq',kj);
  sym('r2',['α','@live'],two?'card.sch.r2':'card.sch.r1');sym('hl',['h′','0'],'card.sch.hl',kj);
  if(two){sym('r1',['α','@ext1'],'card.sch.r21');sym('hi',['h','@rh','1'],'card.sch.hi',kj);sym('c1',['h′','1'],['card.sch.c1',cardSchemeName(all[0])],kj);}
  add('b','card.sch.s.b','(xs-x)/xs');
  for(const c of counts)add('sep','card.sch.s.sep','1-r2-'+(two?'r1-':'')+cardSchemeSum(shares(0,c),'-'),when(c));
  add('sw','card.sch.s.sw','sep*b');add('rh','card.sch.s.rh','sep-sw');
  if(two)add('r1',['card.sch.s.r1',cardSchemeName(all[0])],'rh*(hi-hs)/(h1-c1)');
  add('r2','card.sch.s.r2',`rh*(hr-${two?'hi':'hs'})/(h0-hl)`);
 }else for(const c of counts)add('rh','card.sch.s.rhf','1-'+cardSchemeSum(shares(0,c),'-'),when(c));
 const g=feed?'g*':'',one=feed?'g':'1';
 if(feed){sym('g',['α','@fw'],'card.sch.g');sym('vl',['v′','0'],'card.sch.vl','м³/кг');sym('p0',['p','0'],'card.sch.p0','МПа');sym('lm',['l','@dp'],'card.sch.lm',kj);sym('wl',['h','@dp'],'card.sch.wl',kj);sym('wz',['h','@fw'],'card.sch.wz',kj);
  add('g','card.sch.s.g','1-r2');}
 // HP heaters: drains cascade, the reheater condensate enters the first heater.
 sym('sd',['α','@dr'],'card.sch.sd');
 hp.forEach((i,j)=>{const k=i+1,inlet=j<hp.length-1?'w'+(k+1):'wf',into=shares(0,i);
  const extra=j===0?(nuclear&&!feed?`-r2*(hl-d${k})`:'')+(two?`-r1*(c1-d${k})`:''):`-(${cardSchemeSum([...into,...(two?['r1']:[]),...(nuclear&&!feed?['r2']:[])])})*(d${k-1}-d${k})`;
  add('a'+k,['card.sch.s.a',cardSchemeName(all[i])],extra?`(${g}(w${k}-${inlet})${extra})/(h${k}-d${k})`:`${g}(w${k}-${inlet})/(h${k}-d${k})`);});
 add('sd','card.sch.s.sd',cardSchemeSum([...hp.map(i=>'a'+(i+1)),...(two?['r1']:[]),...(nuclear&&!feed?['r2']:[])]));
 const D=de+1,L=lp[0]+1,last=hp.at(-1)+1;
 add('a'+D,'card.sch.s.ad',`(${g}w${D}-(${one}-sd${nuclear?'-sw':''})*w${L}-sd*d${last}${nuclear?'-sw*hq':''})/(h${D}-w${L})`);
 sym('gc',['α','@cp'],'card.sch.gc');add('gc','card.sch.s.gc',`${one}-sd${nuclear?'-sw':''}-a${D}`);
 lp.forEach((i,j)=>{const k=i+1,inlet=j<lp.length-1?'w'+(k+1):'wc',into=lp.slice(0,j).map(x=>'a'+(x+1));
  add('a'+k,['card.sch.s.a',cardSchemeName(all[i])],into.length?`(gc*(w${k}-${inlet})-(${cardSchemeSum(into)})*(d${k-1}-d${k}))/(h${k}-d${k})`:`gc*(w${k}-${inlet})/(h${k}-d${k})`);});
 sym('ak',['α','k'],'card.sch.ak');sym('LH',['l','@hpx'],'card.sch.LH',kj);sym('LL',['l','@lpx'],'card.sch.LL',kj);sym('lp',['l','@pu'],'card.sch.lp',kj);sym('em',['η','@em'],'pp.f.etaEM');sym('l',['l'],'pp.r.netWork',kj);sym('q',['q'],'card.sch.q',kj);sym('e',['η'],'pp.r.etaScheme');
 sym('N',['N'],'card.sch.N','кВт');sym('D',['D','0'],'pp.r.D0','кг/с');sym('Q',['Q'],'pp.r.Qscheme','кВт');
 for(const c of counts)add('ak','card.sch.s.ak','rh-'+cardSchemeSum(shares(c,n),'-'),when(c));
 for(const c of counts)add('LH','card.sch.s.LH',(nuclear?'(1-r2)*h0':'h0')+'-'+cardSchemeSum(energy(0,c),'-')+(two?'-r1*h1':'')+`-${nuclear?'sep':'rh'}*hx`,when(c));
 for(const c of counts)add('LL','card.sch.s.LL','rh*hr-'+cardSchemeSum(energy(c,n),'-')+'-ak*hk',when(c));
 if(nuclear){sym('ls',['l','@sep'],'card.sch.ls',kj);}
 if(feed){wp('lm','card.sch.s.lm','vl','p0','pf');add('wl','card.sch.s.wl','hl+lm');add('wz','card.sch.s.wz','g*w1+r2*wl');}
 add('lp','card.sch.s.lp',`gc*lc+${g}lf${feed?'+r2*lm':''}${nuclear?'+sw*ls':''}`);
 add('l','card.sch.s.l','(LH+LL)*em-lp');
 add('q',nuclear?'card.sch.s.q':'card.sch.s.qf',`h0-${feed?'wz':'w1'}${nuclear?'':'+rh*(hr-hx)'}`);
 add('e','card.sch.s.e','l/q');add('D','card.sch.s.D','N/l',{also:['т/год',3.6]});add('Q','card.sch.s.Q','D*q',{also:mw});
 const values=v=>{
  const f=k=>v[names[k]],r=ppsScheme({template,p0:f('p0'),...(nuclear?{x0:f('x0')}:{T0:f('x0')+CARD_K}),pRh:f('pRh'),dpRh:f('dRh')/100,dpExt:v.kdpx/100,Trh:f('tRh')+CARD_K,pk:f('pk'),power:f('N')*1e3,etaHP:f('e1'),etaLP:f('e2'),etaEM:v.etaEM,etaPump:v.etaPump,ttd:v[names.ttd]});
  const o={h0:r.live.h,s1:calculate('ps',r.heaters[0].p,r.live.s).state.h,s2:0,e1:f('e1'),e2:f('e2'),hx:r.hpExhaust.h,hr:r.rh.h,hk:r.exhaust.h,hc:r.cond.h,vk:r.cond.v,vd:r.deaSat.v,pk:f('pk'),pd:r.dea.ph,pc:tpl.pCondensate,pf:tpl.pFeed,ep:v.etaPump,lc:r.cp.w,lf:r.fp.w,wc:r.cp.h,wf:r.fp.h,rh:r.flowRh,sd:r.hpDrains,gc:r.Gc,ak:r.condFlow,LH:r.workHP,LL:r.workLP,lp:r.pumpWork,em:v.etaEM,l:r.net,q:r.qIn,e:r.eta,N:f('N')*1e3,D:r.D0,Q:r.Q,count:r.heaters.filter(h=>h.p>=f('pRh')).length};
  r.heaters.forEach((h,i)=>Object.assign(o,{['a'+(i+1)]:h.alpha,['h'+(i+1)]:h.ext.h,['w'+(i+1)]:h.out,['d'+(i+1)]:h.drain,['t'+(i+1)]:h.ext.T-CARD_K,['y'+(i+1)]:h.ext.x!=null&&h.ext.x<1?100*(1-h.ext.x):NaN}));
  const next=r.heaters[o.count];o.s2=calculate('ps',next.p,r.rh.s).state.h;
  o.tfw=r.TfeedOut-CARD_K;o.yx=r.hpExhaust.x!=null&&r.hpExhaust.x<1?100*(1-r.hpExhaust.x):NaN;
  if(nuclear)Object.assign(o,{x:r.hpExhaust.x??1,xs:.995,b:r.sepShare,sep:r.flowAtSep,sw:r.sepWater,hs:r.afterSep.h,hq:r.sepPump.h,ls:r.sepPump.w,r2:r.alphaRh2,hl:r.liveSat.h});
  if(two)Object.assign(o,{r1:r.alphaRh1,hi:r.rh1.h,c1:r.heaters[0].sat.h});
  if(feed)Object.assign(o,{g:r.gFeed,vl:r.liveSat.v,p0:f('p0'),lm:r.msrPump.w,wl:r.msrPump.h,wz:r.feedOut});
  return o;
 };
 // A heater without published data has no row.
 const rows=(list,key,make)=>list.flatMap((ref,i)=>ref==null?[]:[{label:[key,cardSchemeName(all[i])],...make(i+1,ref)}]);
 const c=compare&&{title:'card.sch.compare',column:compare.column,notes:compare.notes,rows:[
  ...rows(compare.t||[],'card.sch.c.t',(k,ref)=>({now:x=>x['t'+k],ref,unit:'°C'})),
  ...rows(compare.y||[],'card.sch.c.y',(k,ref)=>({now:x=>x['y'+k],ref,unit:'%'})),
  ...rows(compare.flow||[],'card.sch.c.D',(k,ref)=>({now:x=>x['a'+k]*x.D*3.6,ref,unit:'т/год'})),
  ...(compare.yx?[{label:'card.sch.c.yx',now:x=>x.yx,ref:compare.yx,unit:'%'}]:[]),
  ...(compare.tfw?[{label:'pp.r.tfwScheme',now:x=>x.tfw,ref:compare.tfw,unit:'°C'}]:[]),
  ...(compare.D0?[{label:'pp.r.D0t',now:x=>x.D*3.6,ref:compare.D0,unit:'т/год'}]:[]),
  ...(compare.Q?[{label:'pp.r.Qscheme',now:x=>x.Q/1e3,ref:compare.Q,unit:'МВт'}]:[])]};
 if(nuclear)S.ls.info=true;
 return {symbols:S,values,steps,notes:['card.sch.n.shares','card.sch.n.line','card.sch.n.water',...(nuclear?['card.sch.n.iterate']:[])],...(c?{compare:c}:{}),
  assumptions:['card.sch.a.leak','card.sch.a.set',...(nuclear?['card.sch.a.sep']:['card.sch.a.boiler']),'card.sch.a.cooler'],sources:[...source,'card.sch.src.method','card.src.if97']};
}
const cardSchemeFields=(a,ttd='kttd',x0='x0')=>({p0:a+'p0',x0:a+x0,pRh:a+'psep',dRh:a+'drh',tRh:a+'trh',pk:a+'pk',N:a+'N',e1:a+'etaHP',e2:a+'etaLP',ttd});
export const CARDS_SCHEME={
 // Published data: see the sources of each card.
 k1000:cardScheme('k1000',cardSchemeFields('k'),{column:'card.sch.col.turbine',y:[8,10.7],yx:14.5,tfw:[214,220],D0:5870,notes:['card.sch.cn.k1000']},['card.sch.src.k1000']),
 k220:cardScheme('k220',cardSchemeFields('v2'),{column:'card.sch.col.table',t:[229,210,191,191,152,134,166,97,63],flow:[66.1,65.6,59.1,44.3,42.8,58.2,24,23.5,35.5],tfw:225,notes:['card.sch.cn.k220']},['card.sch.src.k220']),
 k1000_1500:cardScheme('k1000_1500',cardSchemeFields('m1'),{column:'card.sch.col.turbine',t:[233.5],yx:12,tfw:[222.7,225],D0:5938,notes:['card.sch.cn.k1500']},['card.sch.src.k1500']),
 ap1000:cardScheme('ap1000',{...cardSchemeFields('a'),p0:'ap0',x0:'ax0'},{column:'card.sch.col.dcd',tfw:226.7,Q:3415,notes:['card.sch.cn.ap1000']},['card.sch.src.ap1000']),
 k300:cardScheme('k300',{p0:'fp0',x0:'ft0',pRh:'fprh',dRh:'fdrh',tRh:'ftrh',pk:'fpk',N:'fN',e1:'fetaHP',e2:'fetaLP',ttd:'fttd'},{column:'card.sch.col.table',t:[349,293,422,366,276,230,114,56],flow:[64.9,95.1,38.8,14.4,37.9,23,45.6,26.5],tfw:275,notes:['card.sch.cn.k300']},['card.sch.src.k300'])
};
