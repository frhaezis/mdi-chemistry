// Ionic species and their coefficients preserve the same reaction extent as the molecular equation.
// In each side, partners are listed separately to retain atom and charge counts in the balance exercise.
export const evidence={
  chalk:{
    sides:[['Ca²⁺','CO₃²⁻'],['CaCO₃']],coeff:[1,1,1],
    full:'Ca²⁺ + 2Cl⁻ + 2Na⁺ + CO₃²⁻ → CaCO₃↓ + 2Na⁺ + 2Cl⁻',
    before:['Ca²⁺','CO₃²⁻','2Na⁺','2Cl⁻'],after:['CaCO₃↓','2Na⁺','2Cl⁻'],
    driver:'образование осадка', hazard:'В виртуальном опыте показано осаждение из водных растворов при комнатной температуре.',
    predictions:['Появится белая взвесь','Выделится красноватый металл','Раствор станет синим'],correct:0,
  },
  bubbles:{
    sides:[['HCO₃⁻','CH₃COOH'],['CH₃COO⁻','H₂O','CO₂']],coeff:[1,1,1,1,1],
    full:'Na⁺ + HCO₃⁻ + CH₃COOH → Na⁺ + CH₃COO⁻ + H₂O + CO₂↑',
    before:['Na⁺','HCO₃⁻','CH₃COOH'],after:['Na⁺','CH₃COO⁻','H₂O','CO₂↑'],
    driver:'перенос протона и выделение газа',hazard:'Сосуд в модели открыт: газ свободно выходит из жидкости.',
    predictions:['Появится белый осадок','Газ выйдет из жидкости','Масса твёрдой пластинки увеличится'],correct:1,
  },
  neutral:{
    sides:[['H₃O⁺','OH⁻'],['H₂O']],coeff:[1,1,2],full:'Na⁺ + OH⁻ + H₃O⁺ + Cl⁻ → Na⁺ + Cl⁻ + 2H₂O',
    before:['Na⁺','OH⁻','H₃O⁺','Cl⁻'],after:['Na⁺','Cl⁻','2H₂O'],
    driver:'кислотно-основной перенос протона',hazard:'Учебная модель использует условную окраску универсального индикатора. Кислота и щёлочь раздражают кожу и глаза.',
    predictions:['Цвет индикатора останется щелочным','Выпадет NaCl','В точке эквивалентности индикатор покажет нейтральную среду'],correct:2,
  },
  silver:{
    sides:[['Cu','Ag⁺'],['Cu²⁺','Ag']],coeff:[1,2,1,2],full:'Cu + 2Ag⁺ + 2NO₃⁻ → Cu²⁺ + 2NO₃⁻ + 2Ag',
    before:['Cu(тв.)','2Ag⁺','2NO₃⁻'],after:['Cu²⁺','2NO₃⁻','2Ag(тв.)'],
    driver:'восстановление ионов серебра на проводящей поверхности',hazard:'Соли серебра опасны для глаз и водных организмов. Это виртуальный опыт.',
    predictions:['Появятся пузырьки газа','Проволока покроется серебром, раствор поголубеет','Серебро выпадет, раствор останется бесцветным'],correct:1,
  },
  copper:{
    sides:[['Fe','Cu²⁺'],['Fe²⁺','Cu']],coeff:[1,1,1,1],full:'Fe + Cu²⁺ + SO₄²⁻ → Fe²⁺ + SO₄²⁻ + Cu',
    before:['Fe(тв.)','Cu²⁺','SO₄²⁻'],after:['Fe²⁺','SO₄²⁻','Cu(тв.)'],
    driver:'перенос электронов на поверхности',hazard:'Растворы солей меди вредны для водных организмов. Здесь опыт моделируется на экране.',
    predictions:['На железе вырастет слой меди','Железо превратится в медь без изменения раствора','Выделится бесцветный газ'],correct:0,
  },
  lime:{
    sides:[['Mg(OH)₂','H⁺'],['Mg²⁺','H₂O']],coeff:[1,2,1,2],full:'Mg(OH)₂↓ + 2H⁺ + 2Cl⁻ → Mg²⁺ + 2Cl⁻ + 2H₂O',
    before:['Mg(OH)₂↓','2H⁺','2Cl⁻'],after:['Mg²⁺','2Cl⁻','2H₂O'],driver:'перенос протона и растворение осадка',
    hazard:'Рассматривается разбавленная кислота. Ионы H⁺ в воде гидратированы.',
    predictions:['Усилится мутность','Взвесь исчезнет без выделения газа','Появится медный налёт'],correct:1,
  },
  iodine:{
    sides:[['C₆H₈O₆','I₂'],['C₆H₆O₆','H⁺','I⁻']],coeff:[1,1,1,2,2],full:'C₆H₈O₆ + I₂ → C₆H₆O₆ + 2H⁺ + 2I⁻',
    before:['C₆H₈O₆','I₂'],after:['C₆H₆O₆','2H⁺','2I⁻'],driver:'восстановление окрашенного реагента',
    hazard:'Рассматривается разбавленный раствор. Иод раздражает кожу и слизистые.',
    predictions:['Раствор станет ярко-синим','Выпадет белый осадок','Исчезнет окраска иода'],correct:2,
  },
  limewater:{
    sides:[['Ca²⁺','OH⁻','CO₂'],['CaCO₃','H₂O']],coeff:[1,2,1,1,1],full:'Ca²⁺ + 2OH⁻ + CO₂ → CaCO₃↓ + H₂O',
    before:['Ca²⁺','2OH⁻','CO₂'],after:['CaCO₃↓','H₂O'],driver:'связывание CO₂ и образование осадка',
    hazard:'Количество поступившего CO₂ влияет на результат. Окраска жидкости не меняется: мутность создают рассеивающие свет частицы.',
    predictions:['Появится белая взвесь','Выделится металлический кальций','Раствор станет красным'],correct:0,
  },
  'excess-co2':{
    sides:[['CaCO₃','CO₂','H₂O'],['Ca²⁺','HCO₃⁻']],coeff:[1,1,1,1,2],full:'CaCO₃↓ + CO₂ + H₂O ⇄ Ca²⁺ + 2HCO₃⁻',
    before:['CaCO₃↓','CO₂','H₂O'],after:['Ca²⁺','2HCO₃⁻'],driver:'кислотно-основное равновесие',
    hazard:'Модель показывает избыток растворённого CO₂ при комнатной температуре.',
    predictions:['Осадок никогда не изменится','Взвесь постепенно исчезнет','Из CaCO₃ выделится металлический кальций'],correct:1,
  },
  baking:{
    full:null,before:['2NaHCO₃(тв.)'],after:['Na₂CO₃(тв.)','CO₂↑','H₂O(пар)'],driver:'эндотермическое разложение',
    hazard:'Показаны только начальная и конечная массы после охлаждения. На горячей посуде нельзя проводить точное взвешивание.',
    predictions:['Масса твёрдого остатка вырастет','Всё вещество испарится','Часть массы уйдёт с газообразными продуктами'],correct:2,
  },
  'hydration-heat':{
    full:null,before:['CaO(тв.)','H₂O'],after:['Ca(OH)₂↓'],driver:'соединение основного оксида с водой',
    hazard:'Гашение извести сильно разогревает смесь. Щёлочная суспензия может вызвать ожог. Тепловой эффект показан качественно.',
    predictions:['Смесь нагреется','Выделится CO₂','Из воды выпадет медь'],correct:0,
  },
  'zinc-cell':{
    sides:[['Zn','Cu²⁺'],['Zn²⁺','Cu']],coeff:[1,1,1,1],full:'Zn + Cu²⁺ + SO₄²⁻ → Zn²⁺ + SO₄²⁻ + Cu',
    before:['Zn(тв.)','Cu²⁺','SO₄²⁻'],after:['Zn²⁺','SO₄²⁻','Cu(тв.)'],driver:'окисление и восстановление на разных электродах',
    hazard:'В модели электроды разделены солевым мостиком. Соли меди требуют лабораторного обращения.',
    predictions:['Электроны идут из Cu к Zn','Электроны идут из Zn к Cu, масса медного электрода растёт','По проводу перемещаются ионы цинка'],correct:1,
  },
};

const digits='₀₁₂₃₄₅₆₇₈₉';
export function speciesCount(formula){
  const chargeText=formula.match(/([²³]?)([⁺⁻])$/);
  const charge=chargeText?(chargeText[1]==='²'?2:chargeText[1]==='³'?3:1)*(chargeText[2]==='⁺'?1:-1):0;
  const tokens=formula.replace(/[⁺⁻²³]/g,'').replace(/[₀-₉]/g,n=>digits.indexOf(n)).match(/[A-Z][a-z]?|[0-9]+|[()]/g);
  const stack=[{}];
  for(let i=0;i<tokens.length;i++){
    const current=tokens[i];
    if(current==='('){stack.push({});continue;}
    const fragment=current===')'?stack.pop():{[current]:1};
    const multiplier=/^\d+$/.test(tokens[i+1])?Number(tokens[++i]):1;
    const dest=stack.at(-1);
    for(const [key,n] of Object.entries(fragment))dest[key]=(dest[key]||0)+n*multiplier;
  }
  return {...stack[0],заряд:charge};
}
