export const markup=`<main>
<div class="stage" id="cosmos-stage" tabindex="0" aria-label="Интерактивная сцена. Колесо и свайп ведут по маршруту. Стрелки вверх и вниз меняют положение. На планете движение в стороны поворачивает её.">
<div class="plate" id="base"></div><div class="plate" id="overlay"></div>
<canvas id="terrestrial" aria-label="Земля" hidden></canvas><canvas id="object" aria-label="Планета, которую можно вращать" hidden></canvas><div id="planetFallback" hidden></div>
<canvas id="diagram" aria-hidden="true" hidden></canvas><canvas id="cosmos" aria-label="От песчинки к истории Вселенной" hidden></canvas></div>
<header><button id="leave">← Земля</button><button id="find-object" aria-label="Поиск по Земле" title="Поиск по Земле (/)"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg></button><button id="info" aria-haspopup="dialog">О сцене</button></header>
<section class="story" aria-live="polite"><p id="time">Сегодня</p><h1 id="title">Речной берег</h1></section>
<nav aria-label="Исследование сцены">
<div class="paths"><button id="space" aria-pressed="true">Масштаб</button><button id="sky" aria-pressed="false">Наблюдение</button><button id="universe" aria-pressed="false">История Вселенной</button><button id="past">Прошлое Земли</button></div>
<div class="options" id="options" hidden></div>
<div id="clock" hidden><label for="phase">Время · доля периода звезды A</label><input id="phase" type="range" min="0" max="1000" value="0" step="1"><output id="speed" for="phase"></output></div>
<div class="progress"><button id="prev" aria-label="Предыдущий этап">←</button><select id="chapter" aria-label="Выбрать главу"></select><input id="position" type="range" min="0" max="800" value="0" aria-label="Положение внутри маршрута"><button id="next" aria-label="Следующий этап">→</button></div>
</nav>
<dialog id="sheet" aria-labelledby="sheetTitle"><form method="dialog"><button class="close" aria-label="Закрыть">×</button></form>
<p id="sheetTime"></p><h2 id="sheetTitle"></h2><p id="description"></p><a id="source" target="_blank" rel="noopener">Подробнее</a>
<label><input id="quiet" type="checkbox"> Уменьшить движение и яркость</label>
</dialog><dialog id="microSheet" aria-labelledby="microHeading"><form method="dialog"><button class="close" aria-label="Закрыть">×</button></form><h2 id="microHeading">Ранняя Вселенная</h2><canvas id="microView" width="640" height="230" aria-label="Увеличенная схема вещества выбранной стадии"></canvas><label>От ранней среды к ядрам<input id="micro" type="range" min="0" max="300" step="1" value="100"></label><h3 id="microTitle"></h3><p id="microText"></p><a href="https://science.nasa.gov/universe/overview/" target="_blank" rel="noopener">NASA · История Вселенной</a></dialog>
<dialog id="web-study" aria-labelledby="web-heading">
<form method="dialog"><button class="close" aria-label="Закрыть">×</button></form>
<h2 id="web-heading">Где больше галактик?</h2>
<p>Учебная модель. Сравни круги одного радиуса. Выбери область или передвинь круг по изображению.</p>
<canvas role="img"></canvas>
<output aria-live="polite"></output>
<label>Радиус <input type="range" min="20" max="64" value="44"><span></span></label>
<div><button data-site></button><button data-site></button><button data-site></button></div>
<details><summary>Как читать результат</summary>
<p>При одинаковой площади большее число галактик означает более высокую поверхностную плотность. В узлах встречаются нити сети, а в пустотах галактик меньше. Пустота может содержать галактики.</p>
<p>Это учебная проекция. Галактики расставлены по рисунку нитей. Числа описывают только эту модель. Для объёмной плотности нужно ещё знать расстояния до галактик.</p></details>
</dialog></main>`;
