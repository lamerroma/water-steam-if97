import test from 'node:test';import assert from 'node:assert/strict';
import {ukrainianUnitText,ukrainianUnitCell} from '../src/unit-text.js';

test('Latin units in shown text become Ukrainian',()=>{
 for(const [from,to] of [['2796,4 kJ/kg','2796,4 кДж/кг'],['МПа','МПа'],['10 MPa','10 МПа'],['kJ/(kg·K)','кДж/(кг·K)'],['kg/m³','кг/м³'],['kg/m3','кг/м³'],['12 kW','12 кВт'],['W/(m²·K)','Вт/(м²·K)'],['m/s','м/с'],['5 bar','5 бар'],['kg/kg boiler','кг/кг пари котла'],['kJ/(kg boiler K)','кДж/(кг пари котла · K)'],['t/h','т/год'],['101325 Pa','101325 Па']])assert.equal(ukrainianUnitText(from),to,from);
});
test('quantities, names and words are left alone',()=>{
 for(const s of ['h = 2796','T, s, N, m','p–T','IAPWS-IF97','IF97 (R7-97)','h(p=3; t=400)','W = 12','Mach','PWR','К-300-240','','Тиск p₀'])assert.equal(ukrainianUnitText(s),s,s);
 assert.equal(ukrainianUnitText(null),'');assert.equal(ukrainianUnitText(5),'5');
});
test('a second pass changes nothing',()=>{for(const s of ['kJ/(kg·K)','kg/m³','10 MPa (abs)'])assert.equal(ukrainianUnitText(ukrainianUnitText(s)),ukrainianUnitText(s));});
test('a cell with a single letter is a unit',()=>{
 assert.equal(ukrainianUnitCell('m'),'м');assert.equal(ukrainianUnitCell(' W '),' Вт ');assert.equal(ukrainianUnitCell('J'),'Дж');assert.equal(ukrainianUnitCell('K'),'K');assert.equal(ukrainianUnitCell('kJ/kg'),'кДж/кг');
});
