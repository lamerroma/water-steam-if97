// Browser check of every section with a result: calculate, no Latin units in the Ukrainian
// page, "Add to report" gives one block, and the exported report is complete.
const playwright=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright'),name=process.env.BROWSER_NAME||'chromium',assert=require('node:assert/strict'),fs=require('node:fs');
const {openTool}=require('./browser-tools.cjs'),url=process.env.CALCULATOR_URL||'http://localhost:8080/';
const SECTIONS=['general','saturation','satgrid','gases','humid','ice','d2o','seawater','boundaries','comparison','batch','turbine','flash','engineering','cycles','water-process','custom-cycle','flow','exchanger','steam-system','power-plant','channel','functions'];
const LATIN=/(?<![\p{L}\d_])(?:MPa|kPa|Pa|kJ|kg|kW|MW|W\/|m³|m²|mm|m\/s)(?![\p{L}\d_]).{0,14}/gu;
const latin=text=>[...new Set(text.match(LATIN)||[])];
(async()=>{const b=await playwright[name].launch(name==='chromium'?{...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']}:{}),failed=[],queue=[...SECTIONS];
 const check=async section=>{
  const c=await b.newContext({viewport:{width:1366,height:900},acceptDownloads:true}),p=await c.newPage(),errors=[];p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));
  try{
   await p.goto(url);await p.waitForFunction(()=>!document.querySelector('#calculate').disabled,null,{timeout:60000});if(section!=='general')await openTool(p,section);
   const main=['general','saturation'].includes(section),button=main?p.locator('#calculate'):p.locator('#process-view form button[type=submit]:visible,#process-view form button:visible',{hasText:/Розрахувати|Створити|Порівняти|Обчислити$/}).first();
   await p.waitForFunction(()=>!document.querySelector('#process-view form button[type=submit]:disabled'),null,{timeout:60000});await p.waitForTimeout(400);await button.click();
   const tab=p.locator('#study-add-current');let html='';
   await p.waitForTimeout(1500);
   const shown=await p.evaluate(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),out=[];while(w.nextNode()){const e=w.currentNode.parentElement;if(!e.closest('script,style,textarea,code,pre,[data-unit-ignore]'))out.push(w.currentNode.nodeValue);}return out.join('\n');});
   assert.deepEqual(latin(shown),[],'Latin units on the page');
   // A section still calculating refuses to add; repeat until the block is accepted.
   for(let i=0;i<20;i++){await tab.click();if(await p.waitForFunction(()=>[...document.querySelectorAll('[role=status]')].some(e=>e.textContent.includes('Додано до звіту')),null,{timeout:1000}).then(()=>true,()=>false))break;}
   await openTool(p,'study');
   for(let i=0;i<20&&!await p.locator('#study-list fieldset').count();i++)await p.waitForTimeout(250);
   assert.equal(await p.locator('#study-list fieldset').count(),1,'one report block');
   const [d]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.click('#study-export')]);html=fs.readFileSync(await d.path(),'utf8');
   const text=html.replace(/<(style|code|svg)[\s\S]*?<\/\1>/g,'').replace(/<[^>]+>/g,'|');assert.deepEqual(latin(text),[],'Latin units in the report');assert.doesNotMatch(text,/undefined|NaN|\[object/);assert.match(html,/<table/);
   assert.deepEqual(errors,[]);console.log(`${name}: ${section} PASS`);
  }catch(e){failed.push(section);console.error(`${name}: ${section} FAIL ${e.message.slice(0,500)} ${errors.join()}`);}
  await c.close();
 };
 try{await Promise.all(Array.from({length:4},async()=>{while(queue.length)await check(queue.shift());}));}finally{await b.close();}
 if(failed.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
