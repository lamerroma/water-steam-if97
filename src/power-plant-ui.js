import {PP_FIELDS,PP_CALCS,PP_GROUPS,PP_PANEL} from './power-plant-spec.js';
export {PP_FIELDS,PP_CALCS,PP_GROUPS,PP_PANEL};
function showPowerPlant(){calcPanelShow(PP_PANEL);}
globalThis.document?.addEventListener('languagechange',()=>{if(activeSection==='power-plant'){capturePanel();showPowerPlant();}});
