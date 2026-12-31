import {CH_FIELDS,CH_CALCS,CH_PANEL} from './channel-th-spec.js';
export {CH_FIELDS,CH_CALCS,CH_PANEL};
function showChannel(){calcPanelShow(CH_PANEL);}
globalThis.document?.addEventListener('languagechange',()=>{if(activeSection==='channel'){capturePanel();showChannel();}});
