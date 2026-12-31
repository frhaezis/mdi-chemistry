"""Run python tests/earth_syria.py [Earth.html] to check the wheat itinerary."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import sys
import threading
from playwright.sync_api import sync_playwright, expect


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check_joins(page):
    # Compare rendered pixels where the map, river and plant meet.
    # Advancing the clock steadily alone cannot rule out a cut or a blank.
    page.evaluate("""() => {
        const previous=p, ctx=surface(96,96,{willReadFrequently:true});
        function capture(depth){
            p=depth;
            paint(p,side,now);
            ctx.clearRect(0,0,96,96);
            ctx.drawImage(screenCanvas,0,0,96,96);
            const data=ctx.getImageData(0,0,96,96).data;
            if(!data.some((v,i)=>i%4!==3 && v>45)) throw Error('Empty image at '+p);
            if(data.some((v,i)=>i%4===3 && v<235)) throw Error('Uncovered edge at '+p);
            return data
        }
        try {
            const stops=[0,Math.log2(12000/850),4.96,6.92,8.36,8.45,wheatTrail.length];
            for(const d of stops){
                const join=1+d/wheatTrail.length;
                const a=capture(join-.00001), b=capture(join+.00001);
                let delta=0;
                for(let i=0;i<a.length;i++) delta+=Math.abs(a[i]-b[i]);
                if(delta/a.length>5) throw Error('Discontinuous image at '+join)
            }
        } finally {p=previous;repaint=true}
    }""")


def check_voyage(page):
    """Both routes use Earth navigation and open the actual microscope."""
    scope = page.locator('#microscope')
    heading = page.locator('h1')
    follow = scope.locator('#wheat-follow')
    path = scope.locator('.step-picker select')

    def check_model(part=None, reaction=None):
        page.wait_for_function("""([part,path]) => {
            const view=journey.microscope?.context()
            return !!view && (view.part??null)===part && (view.path??null)===path
        }""",arg=[part,reaction],timeout=30000)
        expect(scope.locator('#cell-type')).to_have_value('syria')
        state = page.evaluate('journey.microscope.context()')
        assert state.get('part') == part and state.get('path') == reaction, state
        if reaction == 'calvin':
            assert state['trace'] == 27 and state['step'] == 0, state

    def go(name):
        page.tap('main #go')
        expect(heading).to_have_text(name)

    expect(page.locator('#voyage, #voyage-transport, #voyage-detail')).to_have_count(0)
    for water in (False, True):
        expect(page.locator('#wheat-entry')).to_be_visible()
        page.tap('#wheat-water' if water else '#wheat-co2')
        expect(page.locator('main #pause')).to_be_visible()
        expect(page.locator('main #plus')).to_be_visible()
        if water:
            expect(heading).to_have_text('Вода в почве')
            for name in ['Корневой волосок', 'Кора корня', 'Эндодерма', 'Сосуд ксилемы',
                         'Вверх по стеблю', 'Жилка листа']:
                go(name)
        else:
            expect(heading).to_have_text('Поверхность листа')
            go('Устьице')
            page.tap('#wheat-gate')
            expect(page.locator('main #go')).to_have_text('Синий свет')
            go('Устьице')
            go('Подустьичная полость')
        go('Мезофилл')
        page.tap('main #go')
        check_model()
        expect(scope.locator('#depth')).to_have_value('-1.85')
        for part in [None, 'membrane', None, 'chloroplast']:
            follow.tap()
            check_model(part)
            if part == 'membrane':
                expect(scope.locator('#depth')).to_have_value('6.83')
                expect(follow).to_contain_text('аквапорин' if water else 'мембрану')
        follow.tap()
        check_model('chloroplast','light' if water else 'calvin')
        if water:
            path.select_option('4')
            scope.get_by_role('button',name='АТФ и НАДФН → цикл Кальвина').tap()
            check_model('chloroplast','calvin')
        path.select_option('4')
        for title in ['Синтез крахмала', 'Экспорт углерода']:
            scope.get_by_role('button',name=title,exact=True).tap()
            expect(scope.locator('.lesson-title')).to_have_text(title)
            expect(scope.locator('.study-range input')).to_be_visible()
        scope.get_by_role('button',name='← Цикл Кальвина',exact=True).tap()
        expect(path).to_have_value('4')
        for _ in range(6):
            scope.locator('#up').tap()
            page.wait_for_function('!journey.opening')
            if not page.evaluate('journey.active'):
                break
        assert not page.evaluate('journey.active')
        page.tap('main #back')
        expect(heading).to_have_text('Флаговый лист')
        expect(scope).to_be_hidden()


def exercise(browser, url, offline, reduced):
    errors = []
    page = browser.new_page(viewport=dict(width=390, height=844) if reduced else dict(width=1280, height=720),
                            reduced_motion='reduce' if reduced else 'no-preference', has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:550]) if m.type in ('error','warning') and
            'WebGL' not in m.text and 'GPU stall' not in m.text else None)
    page.route('https://**/*', lambda r: r.abort())
    page.set_default_timeout(20000)
    expect.set_options(timeout=20000)
    if offline:
        page.route('http://**/*', lambda r: r.continue_() if r.request.url == url else r.abort())
    page.goto(url if offline else url+'?path=site/syria', wait_until='domcontentloaded')
    if offline:
        page.context.set_offline(True)
        page.wait_for_function('typeof journey !== "undefined" && !!journey')
        page.evaluate("location.hash='#physics/earth/site/syria'")

    def frame(name):
        assert not errors, errors
        if 'EARTH_SHOTS' in os.environ:
            page.screenshot(path=str(Path(os.environ['EARTH_SHOTS'])/(name+'.jpg')), quality=93)

    expect(page.locator('#loading')).to_be_hidden()
    expect(page.locator('#euphrates, #syria-landmark, #wheat-parts, #wheat-note')).to_have_count(0)
    heading = page.locator('h1')

    def at_leaf():
        page.wait_for_function('p===3 && goal===3', timeout=20000 if reduced else 90000)
        expect(heading).to_have_text('Флаговый лист')
        expect(page.locator('dialog[open]')).to_have_count(0)
        expect(page.locator('#microscope')).to_be_hidden()

    if not reduced:
        expect(heading).to_have_text('Дейр-эз-Зор')
        frame('marker')
        # Observe the real animation from the initial descent to the leaf.
        page.evaluate("""() => {
            window.flight=[];
            function sample(){
                flight.push(p);
                if(p<3) requestAnimationFrame(sample)
            }
            sample()
        }""")
        expect(heading).to_have_text('Мост через Евфрат', timeout=90000)
        page.tap('#go')
        expect(page.locator('#go span')).to_have_text('Продолжить')
        stopped = page.evaluate('p')
        frame('bridge')
        page.tap('#info')
        expect(page.locator('#bio')).to_contain_text('2013')
        page.keyboard.press('Escape')
        assert page.evaluate('p') == stopped
        page.tap('#go')
        at_leaf()
        page.wait_for_function('flight.at(-1)===3')
        steps = page.evaluate('flight')
        assert steps[0] < 1 and all(0 <= b-a < .1 for a,b in zip(steps, steps[1:]))
        frame('leaf')
    else:
        at_leaf()
        frame('leaf-mobile')
    check_joins(page)
    page.tap('#info')
    expect(page.locator('#bio')).to_contain_text('Triticum aestivum')
    expect(page.locator('#fieldbook')).to_contain_text('устьица')
    page.keyboard.press('Escape')
    page.tap('main #back')
    page.wait_for_function('p===2 && goal===2')
    expect(heading).to_have_text('Мягкая пшеница')
    frame('plant-mobile' if reduced else 'plant')
    page.tap('#go')
    at_leaf()
    if reduced:
        # Manual zoom remains reversible even when automatic motion is off.
        page.tap('#minus')
        page.wait_for_function('p<3 && goal===p')
        page.tap('#plus')
        at_leaf()
        page.tap('#home')
        expect(heading).to_have_text('Земля')
        page.tap('#locations')
        expect(page.locator('#route-syria em')).to_have_text('Мягкая пшеница')
        page.tap('#route-syria')
        at_leaf()
        page.tap('#home')
        expect(heading).to_have_text('Земля')
        page.tap('#find')
        for query in ['Букрас', 'Дейр-эз-Зор', 'мягкая пшеница', 'подвесной мост']:
            page.fill('#directory input', query)
            expect(page.locator('#directory [data-key=syria] strong')).to_have_text('Мягкая пшеница')
            expect(page.locator('#directory [data-place=syria]')).to_have_count(0)
        page.tap('#directory [data-key=syria]')
        at_leaf()
        check_voyage(page)
        at_leaf()
        if offline:
            assert page.url.endswith('/site/syria')
        page.tap('main #home')
        expect(heading).to_have_text('Земля')
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    standalone = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None
    directory = standalone.parent if standalone else root/'site'
    with ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(directory))) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        url = 'http://127.0.0.1:%s/'%server.server_port+(standalone.name if standalone else 'physics/earth/scene.html')
        try:
            with sync_playwright() as pw:
                br = pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
                                       args=['--no-sandbox','--enable-unsafe-swiftshader'])
                exercise(br, url, standalone, reduced=False)
                exercise(br, url, standalone, reduced=True)
                print('Syria, flag leaf, CO₂ and H₂O routes, microscope, both fates, return and search OK', flush=True)
                br.close()
        finally:
            server.shutdown()
