// Bundle the site's own table and element dialogs, excluding session and homework code.
export async function tableModule(read){
  const app=await read('app.js');
  function section(start,end){
    const from=app.indexOf(start),to=app.indexOf(end,from);
    if(from<0||to<0)throw Error('Table build boundary changed: '+start);
    return app.slice(from,to);
  }
  return `
    import {historyButton} from 'discovery.js';
    import elementStories from 'chemistry-elements.js';
    import {atlasLook,atlasModes} from 'table-modes.js';
    import {atomFigure,atomCloudModel,orbitalExtent,nucleusModel,shapes,orbitalCloud} from 'models.js';
    import {setElements,findSubstances,openSubstance,prettyFormula,relatedSubstanceSearch} from 'substances.js';
    const elements=${await read('data/elements.json')};
    const isotopes=${await read('data/isotopes.json')};
    setElements(elements);
    ${section('const $=', 'const bySymbol=')}
    const dialog=$('#element-dialog');
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
    export ${section('function makeTable(', 'function makeQuestion(').replaceAll('elementarium:atlas-mode','local-review:atlas-mode')}
  `;
}
