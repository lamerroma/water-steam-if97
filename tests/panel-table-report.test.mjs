import test from 'node:test';import assert from 'node:assert/strict';
import {SNAPSHOT_REPORT_PANELS,readPanelTable,readStudyReport,studyReportHTML,reportEntryShareLink} from '../src/study-report.js';
import {decodeShareLink} from '../src/share-link.js';

const table=(change={})=>({panel:'seawater',origin:{inputs:{'sw-s':'35','sw-t':'25','sw-p':'0,101325'},model:null,calculated:true},method:'TEOS-10',given:[['Температура','25','°C']],notes:['Примітка'],tables:[{title:'Результат',headers:['Величина','Значення'],rows:[['Густина','1023,3']]}],...change});
const report=input=>({entries:[{kind:'panel-table',model:'IF97',title:'Морська вода',input}]});

test('a table of a panel keeps its inputs and text',()=>{
 for(const panel of SNAPSHOT_REPORT_PANELS){const r=readPanelTable(table({panel,origin:{inputs:{},calculated:true,model:'IF97'}}));assert.equal(r.panel,panel);assert.equal(r.origin.calculated,true);}
 const again=readStudyReport(JSON.parse(JSON.stringify(readStudyReport(report(table())))));assert.deepEqual(again.entries[0].input.tables,table().tables);assert.deepEqual(again.entries[0].input.given,table().given);
});
test('foreign, damaged and oversized tables are rejected',()=>{
 for(const bad of [null,table({panel:'power-plant'}),table({panel:'evil'}),table({origin:null}),table({tables:'x'}),table({tables:[{title:'',headers:[1],rows:[]}]}),table({tables:[{title:'',headers:[],rows:[[{}]]}]}),table({tables:Array(7).fill(table().tables[0])}),table({tables:[{title:'',headers:[],rows:Array(502).fill(['a'])}]}),table({given:Array(41).fill(['a'])}),table({notes:['x'.repeat(1501)]}),table({method:'x'.repeat(201)})])assert.throws(()=>readPanelTable(bad));
});
test('text of a table is escaped in the exported report',()=>{
 const evil='<img src=x onerror=alert(1)>',html=studyReportHTML('Звіт',readStudyReport(report(table({method:evil,given:[[evil,evil,evil]],notes:[evil],tables:[{title:evil,headers:[evil],rows:[[evil]]}]}))));
 assert.doesNotMatch(html,/<img/);assert.ok(html.split('&lt;img').length-1>=7);
});
test('the verification link opens the same panel with the same inputs',()=>{
 const entry=readStudyReport(report(table())).entries[0],link=reportEntryShareLink(entry,'https://example.test/app/');
 assert.ok(link);const shared=decodeShareLink(new URL(link).hash);assert.equal(shared.module,'seawater');assert.deepEqual(shared.record.inputs,entry.input.origin.inputs);
 assert.equal(reportEntryShareLink(readStudyReport(report(table({panel:'batch',origin:{inputs:{},calculated:true,model:'IF97',source:'csv'}}))).entries[0],'https://example.test/app/'),null);
});
