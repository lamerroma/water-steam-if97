// One notation of units in the Ukrainian interface. Modules written at different
// times return either "kJ/kg" or "кДж/кг"; only the shown text is unified here,
// never values, option keys, input fields, formula code or machine-readable exports.
const UNIT_TEXT_ATOMS={GPa:'ГПа',MPa:'МПа',kPa:'кПа',mPa:'мПа','μPa':'мкПа',Pa:'Па',MJ:'МДж',kJ:'кДж',J:'Дж',GW:'ГВт',MW:'МВт',kW:'кВт',W:'Вт',kmol:'кмоль',mol:'моль',kg:'кг',mN:'мН',N:'Н',mm:'мм',cm:'см',m:'м',bar:'бар',atm:'атм',abs:'абс.',s:'с',h:'год',t:'т',g:'г',K:'K'};
const UNIT_TEXT_NAMES=Object.keys(UNIT_TEXT_ATOMS).sort((a,b)=>b.length-a.length).join('|');
// A unit starts with an unambiguous symbol; m, t and N count only as part of a
// compound, so that quantities such as h, s, t, N or m are never touched.
const UNIT_TEXT_START='(?:GPa|MPa|kPa|mPa|μPa|Pa|MJ|kJ|GW|MW|kW|kmol|mol|kg|mN|mm|cm|bar|atm)|(?:J|W)(?=/)|(?<=\\d\\s)W(?=$|[\\s,;.)\\]])|m(?=[²³]|[23]/|/s)|[tN](?=/(?:h|m)(?![\\p{L}\\d]))';
const UNIT_TEXT_RE=new RegExp('(?:(?<![\\p{L}\\p{N}_./^-])|(?<=(?<![\\p{L}\\p{N}_.])1/))(?:'+UNIT_TEXT_START+')(?:[²³⁴]|(?<=m)[23](?=/))?(?:(?:[·*]|/\\(?| (?=(?:kg|K|s|abs)(?![\\p{L}\\p{N}])))(?:'+UNIT_TEXT_NAMES+')(?:[²³⁴]|(?<=m)[23](?![\\p{L}\\p{N}]))?)*(?![\\p{L}\\p{N}_=])','gu');
export function ukrainianUnitText(text){
 const raw=String(text??'');
 if(!/[A-Zmkgba-zμ]/.test(raw))return raw;
 return raw.replace(UNIT_TEXT_RE,unit=>unit.replace(new RegExp(UNIT_TEXT_NAMES,'g'),name=>UNIT_TEXT_ATOMS[name]).replace(/м([23])(?![\d])/g,(m,n)=>'м'+(n==='2'?'²':'³')).replace(/ (?=кг|K|с(?![\p{L}]))/gu,'·').replace(/\*/g,'·')).replace(/\(abs(?:olute)?\)/g,'(абс.)').replace(/(?:кг|kg) boiler(?= K)/g,'кг пари котла ·').replace(/(?:кг|kg) boiler(?! steam)/g,'кг пари котла');
}
// A cell or an option holding nothing but a unit may also be a single letter.
export function ukrainianUnitCell(text){
 const raw=String(text??''),unit={m:'м',W:'Вт',J:'Дж'}[raw.trim()];
 return unit?raw.replace(raw.trim(),unit):ukrainianUnitText(raw);
}
