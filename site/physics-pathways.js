// Neighbours share an observable, a conservation law or a measurement method.
const routes=[
 ['Почему на орбите меняется ход часов?', 'cosmos-orbit cosmos-clock'],
 ['Как по спектру изучают атом водорода?', 'quantum-hydrogen-ionization wave-grating-first-order'],
 ['Какую долю энергии удаётся использовать?', 'matter-engine-efficiency mech-efficiency field-joule'],
 ['Как давление влияет на объём воздуха под водой?', 'mech-hydrostatic matter-isotherm'],
 ['Как отличить путь от перемещения и выбрать систему отсчёта?', 'mech-travel mech-uniform mech-relative'],
 ['Как ускорение меняет скорость и пройденный путь?', 'mech-brake mech-acceleration mech-fall mech-projectile'],
 ['Какая сила искривляет траекторию?', 'mech-projectile mech-gravity cosmos-orbit mech-circle field-proton-radius quantum-track-momentum'],
 ['Что происходит с кинетической энергией при замедлении?', 'mech-stick-collision mech-brake mech-friction mech-work'],
 ['Можно ли выиграть в работе, уменьшая силу?', 'mech-lever mech-pulley mech-incline mech-work mech-energy-descent mech-fall'],
 ['Чем полезная работа отличается от мощности и КПД?', 'mech-work mech-power mech-efficiency matter-engine-efficiency matter-carnot'],
 ['Как свойства жидкости определяют силу давления?', 'mech-piston mech-hydrostatic mech-buoyancy mech-float measure-density'],
 ['Как соотносятся сила упругости и запасённая энергия?', 'matter-elasticity mech-spring wave-spring-energy wave-spring-stiffness'],
 ['Что меняется при нагревании газа в разных сосудах?', 'matter-rms-speed matter-isochore matter-isobar matter-gas-work matter-first-law matter-engine-efficiency'],
 ['Какой параметр газа остаётся постоянным?', 'matter-isobar matter-isotherm matter-isochore'],
 ['Как измерить объём вещества и его плотность?', 'matter-isotherm matter-molar-volume measure-density mech-hydrostatic'],
 ['Куда уходит энергия при передаче теплоты?', 'matter-first-law matter-mixing matter-water-heating matter-melting matter-boiling'],
 ['Как нагревание влияет на движение частиц и размеры тела?', 'matter-expansion matter-water-heating matter-conduction matter-diffusion matter-rms-speed'],
 ['При каких условиях вода меняет агрегатное состояние?', 'matter-boiling matter-humidity matter-condensation'],
 ['Как поверхностное натяжение проявляется в разных условиях?', 'matter-film matter-capillary mech-hydrostatic'],
 ['Как связаны поле, сила и работа при движении заряда?', 'field-coulomb field-point-intensity field-work-charge mech-work'],
 ['Где запасается энергия при зарядке конденсатора?', 'field-capacitor-gap field-capacitor-energy field-rc field-ohm'],
 ['Как меняется ток при изменении сопротивления?', 'field-wire field-ohm field-series-build field-parallel field-load field-joule matter-water-heating'],
 ['Каким способом обнаружить магнитное поле тока?', 'field-ampere-angle field-straight-wire field-coil field-flux field-faraday field-transformer field-ac-sine'],
 ['Как меняется движение носителей заряда в магнитном поле?', 'field-ampere-angle field-proton-radius'],
 ['Где искать период в электрических и механических колебаниях?', 'field-ac-sine field-lc-period wave-spring-stiffness wave-harmonic-motion wave-pendulum-length measure-oscillations'],
 ['Как соотносятся период, частота и длина волны?', 'wave-harmonic-motion wave-water-buoy wave-sound-wavelength wave-string-fundamental wave-sound-beats'],
 ['Как определить расстояние по времени распространения сигнала?', 'wave-sound-wavelength wave-echo-ranging mech-uniform'],
 ['Когда луч отражается и когда переходит в другую среду?', 'wave-mirror-turn wave-critical-angle wave-snells-law wave-light-medium'],
 ['Как по отклонению лучей изучать далёкий объект?', 'wave-snells-law wave-image-distance cosmos-telescope cosmos-parallax measure-parallax'],
 ['Как измерить длину волны по расположению максимумов?', 'wave-young-fringes wave-grating-first-order quantum-hydrogen-spectrum'],
 ['Как отличить изменение интенсивности от изменения энергии фотона?', 'wave-polarizers quantum-photon-flux quantum-photon-energy quantum-photoelectric'],
 ['Чем связаны энергия фотона и переходы электрона?', 'quantum-hydrogen-ionization quantum-hydrogen-spectrum quantum-photon-energy quantum-band-gap quantum-photoconductivity quantum-semiconductor-carriers'],
 ['Как связаны длина волны и импульс?', 'quantum-de-broglie quantum-compton quantum-photon-energy'],
 ['Что можно узнать по числу зарегистрированных частиц?', 'quantum-carbon-decay quantum-decay-activity quantum-counter-efficiency quantum-beta-energy quantum-track-momentum'],
 ['Как соотносятся масса и энергия в микромире?', 'quantum-isotope-average quantum-binding-energy quantum-beta-energy quantum-annihilation quantum-photon-energy'],
 ['Что зависит от выбора системы отсчёта?', 'mech-relative cosmos-length cosmos-clock quantum-muon-time'],
 ['Как по излучению определить свойства источника?', 'cosmos-telescope cosmos-telescope-photons quantum-photon-flux cosmos-flux cosmos-luminosity cosmos-wien quantum-photon-energy'],
 ['Что меняет наблюдаемую длину волны?', 'cosmos-doppler cosmos-hubble cosmos-background cosmos-wien'],
 ['Что ограничивает точность измерения?', 'measure-parallax measure-error measure-scale measure-density'],
 ['Как уменьшить влияние ошибки отсчёта времени?', 'measure-error measure-oscillations']
];
export const links=new Map();
for(const [question,route] of routes){
  const chain=route.split(' ');
  chain.forEach((id,i)=>{
    if(!links.has(id))links.set(id,new Map());
    for(const next of [chain[i-1],chain[i+1]])if(next)links.get(id).set(next,question);
  });
}
