export function mountScope(host){
 const root=host.shadowRoot??host.attachShadow({mode:'open'});
 root.innerHTML=`<link rel="stylesheet" href="microscope.css"><link rel="stylesheet" href="study.css">
<div class="scope" tabindex="-1">
<canvas id="living" aria-label="Объёмная модель. Тяните для вращения, приближайте колёсиком или разведите два пальца."></canvas>
<canvas id="transition" hidden></canvas>
<div id="pins"></div>
<div id="wall-layers" hidden></div>
<header>
<div class="backline">
<button id="home" aria-label="К Земле" title="К Земле"><svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="10.8"/><ellipse cx="14" cy="14" rx="4.7" ry="10.8"/><path d="M4 10h20M4 18h20"/></svg></button>
<button id="up" title="Вернуться на шаг" aria-label="Назад"><svg viewBox="0 0 24 24"><path d="m11 5-7 7 7 7M5 12h15"/></svg></button>
</div>
<nav id="trail" aria-label="Путь к объекту">
<div id="trail-cell"><span aria-hidden="true"></span><select id="cell-type" aria-label="Тип клетки"></select></div>
<button id="part-type"></button><button id="topic-type"></button>
</nav>
<div class="utilities">
<button id="library" aria-label="Найти объект" title="Найти объект  /"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/></svg></button>
<button id="details" aria-label="Сведения и лаборатория" title="Сведения и лаборатория" aria-expanded="false">i</button>
<button id="reset" aria-label="Начать сначала" title="Начать сначала">↺</button><button id="play"></button>
</div>
</header>
<aside id="compare-bar" hidden><span></span><button id="swap"></button><button aria-label="Завершить сравнение" id="unpair">×</button></aside>
<div id="rail"><button id="wheat-follow" hidden></button><button id="pair">Сравнить</button><button id="process"></button><button id="investigate" hidden>Исследователь</button><button id="closer"></button><button id="organelle-ribosomes" aria-pressed="false" hidden></button></div>
<aside id="notebook" hidden aria-label="Сведения и лаборатория"></aside>
<section id="study" hidden></section>
<div id="zoom-pair"><button id="plus-cell" aria-label="Приблизить">+</button><button id="minus-cell" aria-label="Отдалить">−</button></div>
<input id="depth" type="range" min="-1.85" max="12.4" step=".001" value="0" aria-label="Глубина погружения">
<input id="section-plane" type="range" min="-350" max="350" step="1" value="0" aria-label="Положение сечения, нм" title="Положение сечения" hidden>
<div id="film-scale" hidden></div><div id="scale" hidden></div><div id="scale-two" hidden></div>
<aside id="composition" hidden aria-label="Состав клетки">
<div><strong>Состав клетки</strong><button id="hide-mix" aria-label="Закрыть настройки">×</button></div>
<p>По названию со стрелкой можно открыть структуру.</p>
<div id="population" hidden>

<div><label>Разреженно <input type="range" id="density" min="0" max="100" value="12" aria-label="Плотность цитоплазмы"> Густо</label>
</div>
</div>
<label class="count">Клеток в поле<input id="count" type="range" min="2" max="5" value="4"><output>4</output></label>
<div id="parts"></div>
<p>Число частиц и размеры мелких структур условны. Плотность зависит от типа клетки.</p>
<button id="dilute">Вернуть исходный состав</button>
</aside>
<footer id="cell-controls">
<span id="flight-help" hidden></span>
<span id="mouse">Тяните мышью для обзора · Крутите колесо для погружения</span>
<span id="touch">Тяните для поворота · Разведите пальцы для приближения</span>
<div id="path-location" role="region" aria-label="Путь в клетке" hidden>
<button class="to-step">← К реакции</button>
<div class="site-step"><span aria-live="polite"></span><select aria-label="Реакция в клетке"></select></div>
<button class="site-prev" aria-label="Предыдущая реакция">‹</button><button class="site-next" aria-label="Следующая реакция">›</button>
<button class="site-open">Приблизить</button>
<button class="site-exit" aria-label="Убрать подсветку">×</button>
</div>
<label id="cut-label" hidden>Сечение<input id="cell-plane" type="range" min="-350" max="350" value="-64" aria-label="Положение сечения клетки"></label>
<div class="cell-actions">
<button id="mix" aria-expanded="false" aria-controls="composition">Состав</button>
<nav aria-label="Вид клетки"><button>Клетка</button><button id="cross" title="Сечение клетки">Срез</button><button id="envelope" title="Стенка и мембрана в разрезе" hidden>Стенка</button></nav>
<button id="true-scale" aria-pressed="false" title="Одинаковое число микрометров в каждом кадре" hidden>Общий масштаб</button>
<button id="tags" aria-pressed="false">Подписи</button></div>
</footer>
<footer id="studio">
<div id="studio-help">Тяните для вращения · Колесо или два пальца для приближения</div>
<label id="translation" hidden>Синтез белка<input type="range" min="0" max="2499" step="1" value="0" id="phase" aria-label="Ход синтеза белка"><output for="phase"></output></label>
<nav aria-label="Ракурс митохондрии">
<button data-view="whole">Обзор</button><button data-view="slice">Сечение</button>
</nav>
<div class="layers" role="group" aria-label="Видимость мембран">
<label>Наружная мембрана<output for="outer"></output><input id="outer" type="range" min="0" max="100" value="28" aria-label="Видимость наружной мембраны"></label>
<label>Внутренняя мембрана<output for="inner"></output><input id="inner" type="range" min="0" max="100" value="58" aria-label="Видимость внутренней мембраны"></label>
</div>
<div class="zoom"><button id="minus" aria-label="Отдалить">−</button><button id="plus" aria-label="Приблизить">+</button></div>
</footer>
<div id="warning" role="status"></div>
<div id="notice" role="status">Загружаю клетку…</div>
</div>`;
 return root
}
