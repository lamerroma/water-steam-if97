// Limits of use and bibliography shown beside every calculation.
// Texts live in the language catalogs: ref.<tool>[.<calculation>].formula / .limits
// and ref.src.<id>. A source listed in METHOD_UNVERIFIED is cited as the origin of
// the method, but its text or chapter could not be checked; the interface says so.
// How each source was checked: docs/METHOD_SOURCES_UK.md.
export const METHOD_SOURCE_LINKS={
 if97:'https://iapws.org/technical-guidance/release/IF97-Rev',iapws95:'https://www.iapws.org/relguide/IAPWS-95.html',viscosity:'https://iapws.org/technical-guidance/release/viscosity',conductivity:'https://iapws.org/technical-guidance/release/ThCond',
 ice:'https://iapws.org/documents/release/Ice-2009',seawater:'https://iapws.org/documents/release/Seawater',melting:'https://iapws.org/documents/release/MeltSub',
 coolprop:'https://coolprop.org/coolprop/HighLevelAPI.html',humidAir:'https://coolprop.org/fluid_properties/HumidAir.html',fluids:'https://fluids.readthedocs.io/',ht:'https://ht.readthedocs.io/en/release/',
 doe:'https://www.energy.gov/documents/doe-hdbk-1012-92vol3',nasaReynolds:'https://www.grc.nasa.gov/WWW/K-12/airplane/reynolds.html',nasaColebrook:'https://ntrs.nasa.gov/api/citations/20140003178/downloads/20140003178.pdf',
 cengel:'https://highered.mheducation.com/sites/dl/free/0073398179/1042937/TOC_Detailed.pdf',incropera:'https://se2.nd.edu/assets/386765/hmt_7e_contents.pdf',
 iec60534:'https://standards.iteh.ai/catalog/standards/iec/f9e49ced-842f-47b5-aa00-51c6aab45344/iec-60534-2-1-2011',iso5167:'https://webstore.ansi.org/preview-pages/ISO/preview_ISO%2B5167-2-2022.pdf',en12952:'https://standards.iteh.ai/catalog/standards/cen/0bdd6edf-9fd0-409f-9a85-0b2b34d4c163/en-12952-15-2003',
 dixon:'https://shop.elsevier.com/books/fluid-mechanics-and-thermodynamics-of-turbomachinery/dixon/978-0-12-415954-9',kpiTurbine:'https://ela.kpi.ua/items/2ff5fee6-aa92-49b0-ae48-fcb7e3aeaaa6',baumann:'https://journals.sagepub.com/doi/10.1177/0957650914523366',
 kehlhofer:'https://libcat.library.tamu.edu/Record/in00003829613/TOC',kpiCondenser:'http://tes.kpi.ua/wp-content/uploads/2016/05/%D0%9F%D0%A2-2-%D0%9B%E2%84%9623-24.%D0%9A%D0%BE%D0%BD%D0%B4%D0%B5%D0%BD%D1%81%D0%B0%D1%86.%D1%83%D1%81%D1%82-%D0%BA%D0%B8.pdf',kroger:'https://www.globalspec.com/reference/52947/203279/appendix-d-contents-volume-i',merkelReview:'https://scholar.sun.ac.za/items/f5a9c73e-2f94-41e6-a50f-192d52653dbf/full',
 sokolov:'https://books.totalarch.com/heating_and_heat_networks_sokolov',ryzhkin:'https://teplota.net/2008-01-13-ryzhkin-v-ya-teplovye-elektricheskie-stancii.html',margulova:'https://studfile.net/preview/16531525/',rassokhin:'https://teplota.net/2014-11-01-rassoxin-parogeneratornye-ustanovki-aes.html',
 zivi:'https://doi.org/10.1115/1.3687113',smith:'https://doi.org/10.1243/PIME_PROC_1969_184_051_02',chisholm:'https://doi.org/10.1016/0017-9310(73)90063-X',chisholmC:'https://doi.org/10.1016/0017-9310(67)90047-6',
 chen:'https://doi.org/10.1021/i260019a023',edelstein:'https://doi.org/10.1002/aic.690300528',forsterZuber:'https://doi.org/10.1002/aic.690010425',dittus:'https://doi.org/10.1016/0735-1933(85)90003-X',jensLottes:'https://doi.org/10.2172/4421630'
};
export const METHOD_UNVERIFIED=new Set(['shcheglyaev','ganapathy','merkel','ashrae','ptc4','en12952','pipeStandards','sutherland','mcadams','biasi','thom','zuber','friedel','lockhart','vdi4670']);
const REF_WATER=['if97','iapws95'];
// tool -> sources, or tool -> {calculation -> sources} for the multi-calculation panels.
export const METHOD_REFERENCES={
 general:[...REF_WATER,'viscosity','conductivity'],saturation:REF_WATER,satgrid:REF_WATER,functions:[...REF_WATER,'viscosity','conductivity'],batch:REF_WATER,comparison:REF_WATER,
 ts:REF_WATER,hsdiagram:REF_WATER,phdiagram:REF_WATER,
 gases:['coolprop','nasa7','bsw2003','vdi4670'],humid:['humidAir'],ice:['ice'],d2o:['d2o'],seawater:['seawater','iapws95'],boundaries:['melting','d2o'],
 'water-process':['cengel5','if97','nasa7'],'custom-cycle':['cengel5','cengel9','cengel10'],cycles:['cengel9','cengel10','cengel712'],
 turbine:['cengel5','cengel712','if97'],flash:['cengel5','if97'],engineering:['cengel5','cengel712','if97'],
 flow:['nasaReynolds','doe','nasaColebrook'],exchanger:['incropera11'],libraries:['coolprop','ht','fluids'],
 'steam-system':{
  'pipe-size':['if97','pipeStandards','sutherland'],'pipe-drop':['doe','nasaColebrook','if97','mcadams','sutherland'],'condensate-line':['cengel5','if97','mcadams','pipeStandards'],
  valve:['iec60534','if97'],orifice:['iso5167','if97'],discharge:['cengel17','if97'],
  'condensate-load.warmup':['cengel5','if97'],'condensate-load.pipe-loss':['incropera3','if97'],'condensate-load.tank':['cengel5','if97'],'condensate-load.exchanger':['cengel5','if97'],'condensate-load.air-heater':['cengel5','if97'],'condensate-load.duty':['cengel5','if97'],
  separator:['if97'],'air-in-steam':['cengel14','if97'],'steam-cost':['if97'],boiler:['ptc4','en12952','if97'],recovery:['if97']
 },
 'power-plant':{
  nozzle:['cengel17','shcheglyaev','if97'],stage:['dixon4','kpiTurbine','shcheglyaev','if97'],baumann:['baumann','if97'],
  hrsg:['kehlhofer','ganapathy','if97'],combined:['cengel9','cengel109','kehlhofer','if97'],'steam-generator':['rassokhin','incropera11','if97'],
  'heating-graph':['sokolov'],'chp-turbine':['ryzhkin3','if97'],condenser:['kpiCondenser','incropera11','if97'],'cooling-tower':['kroger','merkel','merkelReview','ashrae','if97'],
  k1000:['margulova','ryzhkin5','if97'],k300:['ryzhkin5','if97']
 },
 channel:{
  'two-phase':['zivi','smith','chisholm','lockhart','chisholmC','friedel','mcadams','fluids','if97'],
  boiling:['dittus','jensLottes','thom','chen','edelstein','forsterZuber','ht','if97'],
  chf:['biasi','zuber','if97'],channel:['dittus','jensLottes','thom','chen','biasi','friedel','lockhart','if97']
 }
};
const METHOD_LINK_ALIAS={cengel5:'cengel',cengel712:'cengel',cengel9:'cengel',cengel10:'cengel',cengel109:'cengel',cengel14:'cengel',cengel17:'cengel',incropera3:'incropera',incropera11:'incropera',dixon4:'dixon',ryzhkin3:'ryzhkin',ryzhkin5:'ryzhkin'};
export function methodSourceLink(id){return METHOD_SOURCE_LINKS[METHOD_LINK_ALIAS[id]||id]||null;}
export function methodReference(tool,calculation=null){
 const entry=METHOD_REFERENCES[tool],sources=Array.isArray(entry)?entry:entry&&calculation!=null&&Object.hasOwn(entry,calculation)?entry[calculation]:null;
 if(!sources)return null;const key='ref.'+tool+(Array.isArray(entry)?'':'.'+calculation);
 return {key,sources:sources.map(id=>({id,key:'ref.src.'+id,url:methodSourceLink(id),verified:!METHOD_UNVERIFIED.has(id)}))};
}
// Limits and sources as DOM nodes; built with textContent, so catalog text is never HTML.
export function methodReferenceNodes(reference,translate){
 const limits=document.createElement('p'),label=document.createElement('strong');label.textContent=translate('ref.limits')+': ';limits.className='method-reference-limits';limits.append(label,document.createTextNode(translate(reference.key+'.limits')));
 return [limits,methodSourceNodes(reference,translate)];
}
export function methodSourceNodes(reference,translate){
 const box=document.createElement('div'),title=document.createElement('strong'),list=document.createElement('ul');box.className='method-reference-sources';title.textContent=translate('ref.sources')+':';
 for(const source of reference.sources){const item=document.createElement('li'),text=translate(source.key);
  if(source.url){const link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener';link.textContent=text;item.append(link);}else item.append(document.createTextNode(text));
  if(!source.verified){const mark=document.createElement('small');mark.textContent=' ('+translate('ref.unverified')+')';item.append(mark);}
  list.append(item);}
 box.append(title,list);return box;
}
