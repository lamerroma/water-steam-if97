// Browser check of the sensitivity study in "Енергоблок" and "Теплогідравліка каналу":
// every calculation with its typical range, units, persistence, sharing, report,
// cancellation, errors, both languages and the mobile layout. The parts are
// independent and run at the same time, each in its own browser context.
const playwright=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright'),browserName=process.env.BROWSER_NAME||'chromium',assert=require('node:assert/strict'),fs=require('node:fs');
const {openTool}=require('./browser-tools.cjs');
const url=process.env.CALCULATOR_URL||'http://localhost:8080/',shots=process.env.PANEL_SWEEP_EVIDENCE;
const num=text=>Number(text.replace(/\s/g,'').replace(',','.').replace('%',''));
const RAW=/\b(?:pp|ch|calcPanel|report|workflow|calculator)\.[a-z][\w.-]*/i,CYRILLIC=/.{0,40}[а-яіїєґ]{3,}.{0,20}/i;
function tools(p){
 return {
  shot:(name,target=p)=>shots?target.screenshot({path:`${shots}/${name}.png`}):null,
  ready:()=>p.waitForFunction(()=>!document.querySelector('#calculate').disabled),
  open:async id=>{const d=p.locator(`#${id}-sweep`);if(!await d.evaluate(e=>e.open))await d.locator(':scope > summary').click();},
  done:id=>p.waitForSelector(`#${id}-sweep-results svg`,{timeout:60000}),
  body:id=>p.$$eval(`#${id}-sweep-results tbody tr`,rows=>rows.map(r=>[...r.cells].map(x=>x.textContent)))
 };
}
async function everyStudy(p,{open,done,body,shot},english){
 if(english){await p.selectOption('#language-select','en');}
 for(const [action,id] of [['power-plant','pp'],['channel','ch']]){
  await openTool(p,action);await p.waitForSelector(`#${id}-form`);await open(id);const calcs=await p.$$eval(`#${id}-calc option`,o=>o.map(x=>x.value));
  for(const calc of calcs){
   await p.selectOption(`#${id}-calc`,calc);await p.click(`#${id}-sweep-run`);await done(id);const rows=await body(id),text=await p.locator(`#${id}-sweep`).innerText();
   assert.equal(rows.length,11,calc);for(const row of rows)assert.ok(Number.isFinite(num(english?row[2].replace(/,/g,''):row[2])),calc+': '+row);assert.doesNotMatch(text,RAW,calc);
   if(english){const found=text.match(CYRILLIC);assert.equal(found&&found[0],null,calc);}
   // The caption must name the unit of the current parameter only.
   const captions=await p.$$eval(`#${id}-swFrom,#${id}-swTo`,els=>els.map(e=>[e.closest('label').firstChild.nodeValue,!!document.getElementById('ui-unit-'+e.id)]));for(const [caption,local] of captions)if(local)assert.match(caption,/^(?:Від|До|From|To)$/,calc);
   if(!english&&['k1000','channel','hph-design'].includes(calc))await shot(calc,p.locator(`#${id}-sweep`));
  }
  console.log(`${action}: ${calcs.length} typical studies ${english?'EN':'UK'} PASS`);
 }
}
const parts={
 'studies-uk':(p,t)=>everyStudy(p,t,false),
 'studies-en':(p,t)=>everyStudy(p,t,true),
 workflow:async(p,{open,done,body,ready})=>{
  // One point equals the panel's own calculation with the same input.
  await openTool(p,'power-plant');await p.selectOption('#pp-calc','k1000');await open('pp');
  await p.fill('#pp-swFrom','0,004');await p.fill('#pp-swTo','0,008');await p.fill('#pp-swCount','5');await p.click('#pp-sweep-run');await done('pp');
  let rows=await body('pp');assert.deepEqual(rows.map(r=>num(r[1])),[.004,.005,.006,.007,.008]);assert.equal(num(rows[0][3]),0);
  const swept=rows[2][2];await p.fill('#pp-kpk','0,006');await p.click('#pp-calculate');await done('pp');
  assert.equal(await p.locator('#pp-results tbody tr').first().locator('td').nth(1).innerText(),swept);rows=await body('pp');assert.equal(num(rows[2][3]),0);assert.ok(num(rows[0][3])>0);
  console.log('Swept point equals a direct calculation; base follows edits PASS');
  // A local pressure unit changes the input caption only, not the study.
  await p.selectOption('#ui-unit-pp-swFrom','kPa');assert.equal(num(await p.inputValue('#pp-swFrom')),4);await p.click('#pp-sweep-run');await done('pp');assert.deepEqual((await body('pp')).map(r=>num(r[1])),[.004,.005,.006,.007,.008]);
  await p.selectOption('#pp-swParam','kttd');assert.equal(await p.locator('#ui-unit-pp-swFrom').count(),0);assert.equal(num(await p.inputValue('#pp-swFrom')),2.4);assert.match(await p.$eval('#pp-swFrom',e=>e.closest('label').textContent),/, K$/);
  await p.selectOption('#pp-swParam','ktrh');assert.equal(await p.inputValue('#ui-unit-pp-swFrom'),'C');assert.equal(num(await p.inputValue('#pp-swFrom')),200);
  await p.selectOption('#pp-swParam','kpk');await p.fill('#pp-swFrom','0.004');await p.fill('#pp-swTo','0.008');
  await p.click('#pp-sweep-run');await done('pp');await p.locator('#pp-sweep-results [data-sweep-metric]').selectOption('pp.r.D0');console.log('Units, parameter and metric selection PASS');
  const text=await p.locator('#pp-sweep-results').innerText();await p.reload();await ready();await done('pp');assert.equal(await p.locator('#pp-sweep-results').innerText(),text);console.log('Study restores after reload PASS');
  const csvWait=p.waitForEvent('download');await p.click('[data-sweep-action=csv]');const csv=fs.readFileSync(await (await csvWait).path(),'utf8');assert.match(csv,/"5","0.008"/);assert.ok(csv.includes('ККД турбоустановки'));
  const svgWait=p.waitForEvent('download');await p.click('#pp-sweep-results [data-sweep-action=svg]');assert.match(fs.readFileSync(await (await svgWait).path(),'utf8'),/<circle/);console.log('CSV and SVG downloads PASS');
  await p.click('#pp-report');await openTool(p,'study');const reportWait=p.waitForEvent('download',{timeout:120000});await p.click('#study-export');const html=fs.readFileSync(await (await reportWait).path(),'utf8');
  assert.match(html,/Аналіз чутливості: Тиск у конденсаторі/);assert.doesNotMatch(html,/calcPanel\.|\bpp\.[a-z]\./);console.log('Report contains the recomputed study PASS');
  const link=html.match(/href="([^"]+#calc=[^"]+)"/)[1].replace(/&amp;/g,'&'),c2=await p.context().browser().newContext(),p2=await c2.newPage();await p2.goto(link);await p2.waitForSelector('#pp-sweep-results svg',{timeout:60000});assert.equal((await p2.$$('#pp-sweep-results tbody tr')).length,5);await c2.close();console.log('Shared link reproduces the study PASS');
 },
 errors:async(p,{open,done,body,shot})=>{
  // Invalid points stay visible as gaps with a reason; bad ranges are refused.
  await openTool(p,'power-plant');await p.selectOption('#pp-calc','combined');await open('pp');await p.fill('#pp-swTo','30');await p.click('#pp-sweep-run');await done('pp');const rows=await body('pp');assert.ok(rows.some(r=>r[2]==='—'&&r[5]!=='Допустимо'));assert.ok(!rows.flat().some(x=>/pp\.error/.test(x)));await shot('invalid-points',p.locator('#pp-sweep'));
  await p.fill('#pp-swFrom','40');await p.click('#pp-sweep-run');assert.match(await p.locator('#pp-sweep-error').innerText(),/діапазон/);assert.ok(await p.locator('#pp-results table').count()>0);
  // A collapsed study with a bad limit must not block the main calculation.
  await p.fill('#pp-swFrom','abc');await p.click('#pp-sweep > summary');await p.click('#pp-calculate');assert.equal(await p.locator('#pp-error').isHidden(),true);assert.ok(await p.locator('#pp-results table').count());console.log('Invalid points and ranges PASS');
  await openTool(p,'channel');await p.selectOption('#ch-calc','channel');await open('ch');await p.fill('#ch-swCount','41');await p.click('#ch-calculate');await p.click('#ch-sweep-run');await p.click('#ch-sweep-stop');await p.waitForTimeout(400);assert.equal(await p.locator('#ch-sweep-results svg').count(),0);assert.match(await p.locator('#ch-sweep-status').innerText(),/зупинено/);console.log('Cancellation PASS');
 },
 mobile:async(p,{open,done,shot})=>{
  await p.setViewportSize({width:390,height:844});await openTool(p,'channel');await p.selectOption('#ch-calc','coupled-pin');await open('ch');await p.click('#ch-sweep-run');await done('ch');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0);await shot('mobile',p.locator('#ch-sweep'));console.log('Mobile layout PASS');
 }
};
(async()=>{const b=await playwright[browserName].launch(browserName==='chromium'?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}:{});try{
 if(shots)fs.mkdirSync(shots,{recursive:true});
 const results=await Promise.allSettled(Object.entries(parts).map(async([name,run])=>{
  const c=await b.newContext({viewport:{width:1440,height:1000},acceptDownloads:true}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const t=tools(p);await p.goto(url);await t.ready();try{await run(p,t);}catch(e){e.message=name+': '+e.message;throw e;}assert.deepEqual(errors,[],name);
 }));
 const failed=results.filter(r=>r.status==='rejected');for(const r of failed)console.error(r.reason);if(failed.length)process.exitCode=1;
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
