// Pure (DOM-free) reference card of a panel calculation: formulas in MathML, the same
// formulas with substituted numbers, symbols, comparison data, validity limits, sources.
// A formula is written once as an expression, e.g. 'Q/(W*cw)'. It is rendered, filled
// with numbers and evaluated from that single text, so tests can prove that the formula
// shown to the reader gives the value returned by the calculation model.
//
// Card: {symbols, functions?, values(inputs), steps, notes, compare?, limits?, sources}
//  symbols:   name -> {m:[base, ...subscripts], label, unit, info?: a value without a formula}; subscript '@in' is translated
//  values:    panel inputs -> {symbol: number}, in the units declared by the symbols
//  steps:     [{title, sym, expr, also?:[unit, factor], when?(values)}]
//  A label or title is a key or [key, [name key, parameters]] for a text with {name}.
//  compare:   {title, rows:[{sym|label, now?(values), ref, unit}], note?, ref is a number or [min,max]}
//  limits:    [{title, when?(values), rows:[{sym, min?, max?, unit?, scale?}], note?}]
// Functions ln, lg, exp, arctg, sin, cos, arccos, max, min, abs and the constant pi are built in; card functions take one or two arguments.
const CALC_CARD_FUNCTIONS={exp:Math.exp,ln:Math.log,lg:Math.log10,arctg:Math.atan,sin:Math.sin,cos:Math.cos,arccos:Math.acos,max:Math.max,min:Math.min,abs:Math.abs};
export const CARD_K=273.15;
export const cardSym=(m,label,unit)=>({m:Array.isArray(m)?m:[m],label,unit:unit||''});
export function calcCardParse(text){
 const tokens=text.match(/\d+(?:\.\d+)?|[A-Za-z]\w*|[-+*/^(),]/g)||[];let i=0;
 if(tokens.join('')!==text.replace(/\s/g,''))throw Error('Invalid card expression: '+text);
 const take=t=>{if(tokens[i]!==t)throw Error('Expected '+t+' in '+text);i++;};
 const primary=()=>{
  const t=tokens[i++];
  if(t==='('){const e=sum();take(')');return e;}
  if(t==='-')return {type:'neg',a:power()};
  if(/^\d/.test(t))return {type:'num',text:t};
  if(!/^[A-Za-z]/.test(t||''))throw Error('Invalid card expression: '+text);
  if(tokens[i]==='('){i++;const a=sum(),n={type:'call',name:t,a};if(tokens[i]===','){i++;n.b=sum();}take(')');return n;}
  if(t==='pi')return {type:'pi'};
  return {type:'sym',name:t};
 };
 const power=()=>{const a=primary();if(tokens[i]!=='^')return a;i++;return {type:'pow',a,b:power()};};
 const product=()=>{let a=power();while(tokens[i]==='*'||tokens[i]==='/'){const type=tokens[i++];a={type,a,b:power()};}return a;};
 const sum=()=>{let a=product();while(tokens[i]==='+'||tokens[i]==='-'){const type=tokens[i++];a={type,a,b:product()};}return a;};
 const e=sum();if(i!==tokens.length)throw Error('Invalid card expression: '+text);return e;
}
export function calcCardEvaluate(node,values,functions={}){
 const ev=n=>calcCardEvaluate(n,values,functions);
 switch(node.type){
  case 'num':return Number(node.text);case 'pi':return Math.PI;
  case 'sym':if(!(node.name in values))throw Error('Unknown card symbol: '+node.name);return values[node.name];
  case 'neg':return -ev(node.a);
  case 'call':{const f=CALC_CARD_FUNCTIONS[node.name]||functions[node.name]?.run;if(!f)throw Error('Unknown card function: '+node.name);return node.b?f(ev(node.a),ev(node.b)):f(ev(node.a));}
  case 'pow':return ev(node.a)**ev(node.b);
  case '+':return ev(node.a)+ev(node.b);case '-':return ev(node.a)-ev(node.b);
  case '*':return ev(node.a)*ev(node.b);case '/':return ev(node.a)/ev(node.b);
 }
}
const calcCardEscape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Formulas show six significant digits, so the reader can repeat the arithmetic by hand;
// tables show four, but never round the integer part; very large and very small numbers as a·10ⁿ.
function calcCardParts(v,locale,digits=6){
 if(!Number.isFinite(v))return null;
 const a=Math.abs(v),scientific=a>=1e7||a>0&&a<1e-3,n=scientific?Math.floor(Math.log10(a)):0,places=scientific||a<1?digits:Math.max(digits,Math.floor(Math.log10(a))+1);
 return {mantissa:new Intl.NumberFormat(locale,{maximumSignificantDigits:places}).format(scientific?v/10**n:v),power:scientific?n:null};
}
export function calcCardNumber(v,locale='uk-UA'){
 const p=calcCardParts(v,locale,4);if(!p)return '—';
 return p.mantissa+(p.power==null?'':'·10'+[...String(p.power)].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]||'⁻').join(''));
}
// A negative operand needs parentheses, a negative result does not.
function calcCardNumberML(v,locale,result=false){
 const p=calcCardParts(v,locale);if(!p)return '<mtext>—</mtext>';
 const number=p.power==null?`<mn>${calcCardEscape(p.mantissa)}</mn>`:`<mrow><mn>${calcCardEscape(p.mantissa)}</mn><mo>·</mo><msup><mn>10</mn><mn>${String(p.power).replace('-','−')}</mn></msup></mrow>`;
 return v<0&&!result?`<mrow><mo>(</mo>${number}<mo>)</mo></mrow>`:number;
}
export function calcCardSymbol(m,translate){
 const [base,...subs]=m,letter=c=>`<mi${/[Δδ]/.test(c)?' mathvariant="normal"':''}>${calcCardEscape(c)}</mi>`;
 // Re, pH and lg Q are names; kF and Δt are separate letters; a prime is a superscript.
 const prime=base.match(/[′″]/)?.[0],letters=/^(?:[A-Z][a-z]|Δ?p[HK]|lg Q)$/.test(base)?[base]:[...base.replace(/[′″]/,'')],plain=letters.length>1?`<mrow>${letters.map(letter).join('')}</mrow>`:letter(letters[0]),b=prime?`<msup>${plain}<mo>${prime}</mo></msup>`:plain;
 if(!subs.length)return b;
 return `<msub>${b}<mtext>${calcCardEscape(subs.map(s=>s[0]==='@'?translate('card.i.'+s.slice(1)):s).join(','))}</mtext></msub>`;
}
// values == null draws the symbols, otherwise their numbers.
export function calcCardMath(node,card,{translate,locale='uk-UA',values=null}){
 const paren=x=>`<mrow><mo>(</mo>${x}<mo>)</mo></mrow>`,isSum=n=>n.type==='+'||n.type==='-'||n.type==='neg';
 // inline: fractions in exponents and function arguments are written with a slash.
 const scientific=n=>values&&n.type==='sym'&&calcCardParts(values[n.name],locale)?.power!=null;
 const draw=(n,inline=false)=>{
  switch(n.type){
   case 'num':return `<mn>${new Intl.NumberFormat(locale,{maximumFractionDigits:8,useGrouping:n.text.length>4&&!n.text.includes('.')}).format(Number(n.text))}</mn>`;
   case 'pi':return '<mi>π</mi>';
   case 'sym':return values?calcCardNumberML(values[n.name],locale):calcCardSymbol(card.symbols[n.name].m,translate);
   case 'neg':return `<mrow><mo>−</mo>${isSum(n.a)?paren(draw(n.a,inline)):draw(n.a,inline)}</mrow>`;
   case 'call':return n.name==='abs'?`<mrow><mo>|</mo>${draw(n.a,true)}<mo>|</mo></mrow>`:n.name==='exp'?`<msup><mi>e</mi><mrow>${draw(n.a,true)}</mrow></msup>`:`<mrow>${CALC_CARD_FUNCTIONS[n.name]?`<mi>${n.name}</mi>`:calcCardSymbol(card.functions[n.name].m,translate)}${paren(draw(n.a,true)+(n.b?'<mo>;</mo>'+draw(n.b,true):''))}</mrow>`;
   // A power of one half of an expression is a square root; correlations keep x^0.5 of a symbol.
   case 'pow':return n.b.type==='num'&&n.b.text==='0.5'&&n.a.type!=='sym'?`<msqrt>${draw(n.a,inline)}</msqrt>`:`<msup>${(n.a.type==='sym'||n.a.type==='num')&&!scientific(n.a)?`<mrow>${draw(n.a,inline)}</mrow>`:paren(draw(n.a,inline))}<mrow>${draw(n.b,true)}</mrow></msup>`;
   case '/':if(inline)return `<mrow>${isSum(n.a)?paren(draw(n.a,true)):draw(n.a,true)}<mo>/</mo>${isSum(n.b)||n.b.type==='*'||n.b.type==='/'||scientific(n.b)?paren(draw(n.b,true)):draw(n.b,true)}</mrow>`;
    return `<mfrac><mrow>${draw(n.a)}</mrow><mrow>${draw(n.b)}</mrow></mfrac>`;
   case '*':return `<mrow>${isSum(n.a)?paren(draw(n.a,inline)):draw(n.a,inline)}<mo>·</mo>${isSum(n.b)?paren(draw(n.b,inline)):draw(n.b,inline)}</mrow>`;
   default:return `<mrow>${draw(n.a,inline)}<mo>${n.type==='-'?'−':'+'}</mo>${n.type==='-'&&isSum(n.b)?paren(draw(n.b,inline)):draw(n.b,inline)}</mrow>`;
  }
 };
 return draw(node);
}
export function calcCardLimitState(row,values){
 const v=values?.[row.sym];if(!Number.isFinite(v))return null;
 return !(row.min!=null&&v<row.min||row.max!=null&&v>row.max);
}
// values == null: nothing calculated yet, symbols only.
export function calcCardHTML(card,{translate,unitText=u=>u,locale='uk-UA',values=null}){
 const esc=calcCardEscape,t=(k,p)=>esc(translate('card.'+k,p)),text=k=>Array.isArray(k)?translate(k[0],{name:translate(...k[1])}):translate(k),label=k=>esc(text(k)),unit=u=>u?esc(unitText(u)):'',num=v=>esc(calcCardNumber(v,locale));
 const math=(x,block)=>`<math${block?' display="block"':''}><mrow>${x}</mrow></math>`,sym=name=>calcCardSymbol(card.symbols[name].m,translate);
 const steps=card.steps.filter(s=>!values||!s.when||s.when(values)),open=new Set(['formulas']);
 const section=(id,title,body,badge='')=>`<details class="calc-card-section" data-card-section="${id}"${open.has(id)?' open':''}><summary>${title}${badge}</summary>${body}</details>`;
 const formula=s=>{
  const node=calcCardParse(s.expr),v=values?.[s.sym],u=card.symbols[s.sym].unit,gap='<mspace width="0.3em"></mspace>';
  const also=s.also&&Number.isFinite(v)?`<mo>=</mo>${calcCardNumberML(v*s.also[1],locale,true)}${gap}<mtext>${unit(s.also[0])}</mtext>`:'';
  return `<li><p>${label(s.title)}</p><div class="calc-card-math">${math(`${sym(s.sym)}<mo>=</mo>${calcCardMath(node,card,{translate,locale})}`,true)}${values?math(`${sym(s.sym)}<mo>=</mo>${calcCardMath(node,card,{translate,locale,values})}<mo>=</mo>${calcCardNumberML(v,locale,true)}${u?`${gap}<mtext>${unit(u)}</mtext>`:''}${also}`,true):''}</div></li>`;
 };
 const table=(heads,rows)=>`<div class="ui-table-scroll calc-card-table" tabindex="0" aria-label="${label('ux.tableScroll')}"><table data-canonical-units><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 const range=(min,max)=>min==null?'≤ '+num(max):max==null?'≥ '+num(min):num(min)+'…'+num(max);
 const named=(name,text)=>math(sym(name))+' — '+label(text||card.symbols[name].label);
 let html=section('formulas',t('formulas'),`<p class="calc-card-hint">${t(values?'formulasHint':'formulasBefore')}</p><ol class="calc-card-steps">${steps.map(formula).join('')}</ol>${(card.notes||[]).map(n=>`<p>${label(n)}</p>`).join('')}`);
 html+=section('symbols',t('symbols'),table([t('symbol'),t('meaning'),...(values?[t('value')]:[]),t('unit')],Object.entries(card.symbols).filter(([k])=>!values||Number.isFinite(values[k])).map(([k,s])=>[math(sym(k)),label(s.label),...(values?[num(values[k])]:[]),unit(s.unit)||'—'])));
 if(card.compare){
  const c=card.compare,ref=r=>Array.isArray(r.ref)?range(...r.ref):num(r.ref);
  html+=section('compare',label(c.title),table([t('quantity'),...(values?[t('now')]:[]),label(c.column),t('unit')],c.rows.filter(r=>!values||Number.isFinite(r.now(values))).map(r=>[r.sym?named(r.sym,r.label):label(r.label),...(values?[num(r.now(values))]:[]),ref(r),unit(r.unit)||'—']))+(c.notes||[]).map(n=>`<p>${label(n)}</p>`).join(''));
 }
 const cardLimits=(card.limits||[]).filter(l=>!values||!l.when||l.when(values)),states=cardLimits.flatMap(l=>l.rows.map(r=>calcCardLimitState(r,values))),outside=states.filter(s=>s===false).length;
 const limits=cardLimits.map(l=>`<h4>${label(l.title)}</h4>${table([t('quantity'),...(values?[t('now')]:[]),t('range'),t('unit'),...(values?[t('check')]:[])],l.rows.map(r=>{const k=r.scale||1,state=calcCardLimitState(r,values);return [named(r.sym),...(values?[num(values[r.sym]*k)]:[]),range(r.min==null?null:r.min*k,r.max==null?null:r.max*k),unit(r.unit||card.symbols[r.sym].unit)||'—',...(values?[state==null?'—':state?'✓ '+t('inside'):`<strong class="calc-card-outside">${t('outside')}</strong>`]:[])];}))}${l.note?`<p>${label(l.note)}</p>`:''}`).join('');
 html+=section('limits',t('limits'),limits+(outside?`<p>${t('outsideHint')}</p>`:'')+`<ul>${card.assumptions.map(a=>`<li>${label(a)}</li>`).join('')}</ul>`,outside?` <span class="calc-card-badge">${t('outsideCount',{count:outside})}</span>`:'');
 html+=section('sources',t('sources'),`<ul>${card.sources.map(s=>`<li>${label(s)}</li>`).join('')}</ul>`);
 return html;
}
