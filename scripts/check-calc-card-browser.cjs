// Browser check of the reference cards of every calculation in both panels:
// symbols before and numbers after the calculation, local units, limits, language,
// keyboard jump, dark theme and mobile layout. The parts run at the same time.
const playwright=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright'),name=process.env.BROWSER_NAME||'chromium',assert=require('node:assert/strict');
const {openTool}=require('./browser-tools.cjs'),url=process.env.CALCULATOR_URL||'http://localhost:8080/',shots=process.env.CALC_CARD_EVIDENCE;
const PANELS={'power-plant':['pp',['steam-generator','condenser','nozzle','stage','baumann','hrsg','combined','heating-graph','chp-turbine','cooling-tower','hph-design','k1000','k220','k1000_1500','ap1000','k300','decay-heat','pressurizer','water-chemistry','xenon','natural-circ','containment','hydroaccum','samarium']],channel:['ch',['boiling','two-phase','chf','channel','fuel-rod','coupled-pin','critical-flow']]};
const CARDS=Object.entries(PANELS).flatMap(([action,[id,list]])=>list.map(calc=>[action,id,calc])),RAW=/\b(?:card|pp|ch|ux)\.[a-z][\w.-]*/i;
const text=(p,id)=>p.$eval(`#${id}-card`,e=>e.textContent.replace(/\s+/g,' ')),maths=(p,id)=>p.locator(`#${id}-card .calc-card-steps math`).count(),steps=(p,id)=>p.locator(`#${id}-card .calc-card-steps li`).count();
const openAll=(p,id)=>p.$$eval(`#${id}-card details`,d=>d.forEach(x=>x.open=true));
async function everyCard(p,language){
 if(language==='en')await p.selectOption('#language-select','en');
 for(const [action,[id,list]] of Object.entries(PANELS)){await openTool(p,action);assert.deepEqual((await p.$$eval(`#${id}-calc option`,o=>o.map(x=>x.value))).sort(),[...list].sort());}
 for(const [action,id,calc] of CARDS){
  await openTool(p,action);await p.selectOption(`#${id}-calc`,calc);assert.equal(await p.locator(`#${id}-card`).isVisible(),true,calc);assert.equal(await p.locator(`#${id}-formula`).isHidden(),true);
  const before=await maths(p,id);assert.ok(before>=6);assert.equal(before,await steps(p,id),calc);assert.equal(await p.locator(`#${id}-card .calc-card-badge`).count(),0);
  await p.click(`#${id}-calculate`);const shown=await steps(p,id);assert.ok(shown>=6&&shown<=before,calc);assert.equal(await maths(p,id),2*shown,calc);
  // Formulas must be drawn as mathematics, not as a line of plain text.
  const box=await p.$eval(`#${id}-card mfrac`,e=>{const [a,b]=[...e.children].map(x=>x.getBoundingClientRect());return {above:a.bottom<=b.top+3,w:a.width};});assert.ok(box.above&&box.w>0,calc);
  await openAll(p,id);const t=await text(p,id);assert.doesNotMatch(t,RAW,calc);assert.doesNotMatch(t,/NaN|undefined/);if(language==='en')assert.equal(t.match(/.{0,30}[а-яіїєґ].{0,20}/i)?.[0],undefined,calc);
  if(shots)await p.locator(`#${id}-card`).screenshot({path:`${shots}/${calc}-${language}.png`});
 }
}
const parts={
 uk:p=>everyCard(p,'uk'),en:p=>everyCard(p,'en'),
 async behaviour(p){
  await openTool(p,'power-plant');await p.selectOption('#pp-calc','condenser');await p.click('#pp-presets button');assert.match(await text(p,'pp'),/3,93\d*\s*кПа/);
  // The jump moves the view and the focus; an edit removes stale numbers but keeps open sections.
  await p.click('#pp-to-card');assert.equal(await p.evaluate(()=>document.activeElement.id),'pp-card');await p.locator('[data-card-section=sources] summary').click();
  const n=await maths(p,'pp');await p.fill('#pp-tw1','25');assert.equal(await maths(p,'pp'),n/2);assert.equal(await p.locator('[data-card-section=sources]').evaluate(e=>e.open),true);
  await p.click('#pp-calculate');assert.match(await text(p,'pp'),/= 25 \+|=25\+/);
  // Local input units change neither the card's base units nor its numbers.
  const was=await text(p,'pp');await p.selectOption('#ui-unit-pp-cD',{index:1});assert.notEqual(await p.inputValue('#pp-cD'),'320');await p.click('#pp-calculate');const now=await text(p,'pp');assert.equal(now.replace(/\s/g,''),was.replace(/\s/g,''));
  await p.fill('#pp-cF','0');await p.click('#pp-calculate');assert.equal(await p.locator('#pp-error').isVisible(),true);assert.equal(await maths(p,'pp'),n/2);
  // Language change and reload rebuild the card with the saved calculation.
  await p.fill('#pp-cF','15000');await p.click('#pp-calculate');await p.selectOption('#language-select','en');await p.waitForFunction(()=>/Reference for this calculation/.test(document.querySelector('#pp-card')?.textContent));assert.equal(await maths(p,'pp'),n);
 },
 async limits(p){
  await openTool(p,'channel');await p.selectOption('#ch-calc','boiling');await p.click('#ch-calculate');assert.match(await p.locator('#ch-card .calc-card-badge').textContent(),/3/);
  await p.fill('#ch-x','0');await p.click('#ch-calculate');const t=await text(p,'ch');assert.doesNotMatch(t,/NaN/);assert.equal(await maths(p,'ch'),8);
 },
 // The steps follow the chosen mode: spray for an insurge, heaters for an outsurge.
 async modes(p){
  await openTool(p,'power-plant');await p.selectOption('#pp-calc','pressurizer');await p.click('#pp-presets button:nth-of-type(1)');assert.match(await text(p,'pp'),/Потрібна маса впорскування/);assert.doesNotMatch(await text(p,'pp'),/Потрібна теплота нагрівачів/);
  await p.click('#pp-presets button:nth-of-type(2)');assert.doesNotMatch(await text(p,'pp'),/Потрібна маса впорскування/);assert.match(await text(p,'pp'),/Потрібна теплота нагрівачів/);
  await p.selectOption('#pp-calc','water-chemistry');await p.click('#pp-presets button:nth-of-type(4)');assert.match(await text(p,'pp'),/моляльність літію/);assert.doesNotMatch(await text(p,'pp'),/моляльність калію/);assert.match(await p.locator('#pp-card .calc-card-badge').textContent(),/1/);
  await p.selectOption('#pp-calc','xenon');await p.click('#pp-presets button:nth-of-type(2)');assert.match(await text(p,'pp'),/Після зниження потужності/);assert.doesNotMatch(await text(p,'pp'),/Після зупинки: йод/);
 },
 async mobile(p){
  await p.setViewportSize({width:390,height:844});await p.evaluate(()=>document.body.classList.add('dark'));
  for(const [action,id,calc] of CARDS){await openTool(p,action);await p.selectOption(`#${id}-calc`,calc);await p.click(`#${id}-calculate`);await openAll(p,id);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,calc);if(shots)await p.locator(`#${id}-card`).screenshot({path:`${shots}/${calc}-mobile.png`});}
 }
};
(async()=>{const b=await playwright[name].launch(name==='chromium'?{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']}:{});
 try{
  const done=await Promise.allSettled(Object.entries(parts).map(async([part,run])=>{const c=await b.newContext({viewport:{width:1280,height:900}}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url);await p.waitForFunction(()=>document.querySelector('#calculate')?.disabled===false);await run(p);assert.deepEqual(errors,[]);await c.close();console.log(`${name}: reference cards, ${part} PASS`);}));
  const failed=done.filter(r=>r.status==='rejected');for(const f of failed)console.error(f.reason);if(failed.length)process.exitCode=1;
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
