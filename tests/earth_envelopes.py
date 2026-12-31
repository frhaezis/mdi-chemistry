"""Exercise the actual WebGL microscope without accounts or external services.
Run python tests/earth_envelopes.py [standalone.html]. EARTH_SHOTS saves frames.
"""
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

def exercise(browser, url, standalone=None):
    errors = []
    p = browser.new_page(viewport=dict(width=1152, height=720), reduced_motion='reduce', has_touch=True)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text[:550]) if m.type == 'error' else None)
    p.route('https://**/*', lambda r: r.abort())
    p.set_default_timeout(45000)
    expect.set_options(timeout=45000)
    # Only the exported document is available. Additional requests to
    # the source tree would hide missing embedded assets.
    if standalone:
        p.route('http://**/*', lambda r: r.continue_() if r.request.url.split('?')[0] == url else r.abort())
    p.goto(url if standalone else url+'?path=cell/forest', wait_until='domcontentloaded')
    if standalone:
        p.context.set_offline(True)
        p.wait_for_function('typeof journey !== "undefined" && !!journey')
        p.evaluate("location.hash='#physics/earth/cell/forest'")
    scope = p.locator('#microscope')
    get = scope.locator

    def frame(name=None):
        p.evaluate('''() => new Promise(resolve => requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))''')
        assert not errors, errors
        if name and 'EARTH_SHOTS' in os.environ:
            p.screenshot(path=str(Path(os.environ['EARTH_SHOTS'])/(name+'.png')))

    def visit(cell, part):
        p.evaluate('d => journey.visit(d)', dict(cell=cell, part=part))
        expect(get('#cell-type')).to_have_value(cell)
        expect(get('#notice')).to_be_hidden()
        frame()

    def depth(z):
        get('#depth').evaluate("(e,z)=>{e.value=z;e.dispatchEvent(new Event('input'))}", z)
        frame()

    expect(get('#envelope')).to_be_visible()
    expect(get('#notice')).to_be_hidden()
    get('#cross').tap()
    get('#tags').tap()
    expect(get('#pins [data-part=plantwall]')).to_be_visible()
    expect(get('#pins [data-part=membrane]')).to_be_visible()
    frame('cut-forest')
    get('#envelope').tap()
    expect(get('#wall-layers')).to_contain_text('Целлюлоза')
    expect(get('#wall-layers')).to_be_visible()
    get('#tags').tap()
    expect(get('#wall-layers')).to_be_hidden()
    get('#tags').tap()
    expect(get('#wall-layers')).to_be_visible()
    for z in [5.1, 6.83, 7.5, 9.1, 6.83]:
        depth(z)
        assert get('#wall-layers').is_visible() == (z == 6.83)
        assert float(get('#scale').get_attribute('data-nm')) > 0
    frame('section-forest')
    for cell, label in [('syria','Арабиноксиланы'),('australia','Хитин'),('taiga','Тейхоевые кислоты'),
                        ('magadi','S-слой'),('salinarum','S-слой'),('ocean','Наружная мембрана')]:
        get('#cell-type').select_option(cell)
        expect(get('#wall-layers')).to_have_attribute('data-host',cell)
        expect(get('#wall-layers')).to_contain_text(label)
        expect(get('#wall-layers')).to_contain_text('Плазмалемма')
        expect(get('#envelope')).to_have_attribute('aria-current','true')
        frame('section-'+cell)
    for w,h in [(320,568),(390,844),(844,390),(1280,720)]:
        p.set_viewport_size(dict(width=w,height=h))
        frame('ocean-'+str(w))
        for button in ['#mix','#cross','#envelope','#tags']:
            box = get(button).bounding_box()
            assert box and box['x']>=0 and box['x']+box['width']<=w+.5, (w, button, box)
        expect(get('#wall-layers span:visible')).to_have_count(3)
    print('All wall types, rotation-ready sections and return to the membrane OK', flush=True)
    for cell in ['animal','keratinocyte','erythrocyte']:
        get('#cell-type').select_option(cell)
        expect(get('#envelope')).to_be_hidden()
        expect(get('#wall-layers')).to_be_hidden()
    visit('taiga','smallribosome')
    expect(get('#part-type')).to_have_text('Рибосома 70S')
    expect(get('#studio .layers')).to_contain_text('50S')
    expect(get('#studio .layers')).to_contain_text('30S')
    frame('ribosome-70S')
    get('#cell-type').select_option('forest')
    expect(get('#part-type')).to_have_text('Рибосома 80S')
    expect(get('#studio .layers')).to_contain_text('40S')
    expect(get('#studio .layers')).to_contain_text('60S')
    frame('ribosome-80S')
    get('#cell-type').select_option('magadi')
    expect(get('#part-type')).to_have_text('Рибосома 70S')
    get('#cell-type').select_option('erythrocyte')
    expect(get('#part-type')).to_have_text('Структуры')
    expect(get('#translation')).to_be_hidden()
    for cell, part, expected in [('forest','chloroplast','70S'),('syria','chloroplast','70S'),
                                 ('forest','mito',None),('syria','mito',None),
                                 ('australia','mito',None),('animal','mito','55S'),('neuron','mito','55S')]:
        visit(cell,part)
        button = get('#organelle-ribosomes')
        expect(button).to_have_attribute('aria-pressed','false')
        button.tap()
        expect(button).to_have_attribute('aria-pressed','true')
        if expected:
            expect(get('#studio-help')).to_contain_text(expected)
        else:
            expect(get('#studio-help')).to_contain_text('зависит от вида')
        frame(part+'-'+cell)
        button.tap()
        expect(button).to_have_attribute('aria-pressed','false')
    # Both wheat journeys end in the same plastid. Navigation to the
    # last light reaction and to carbon fixation must preserve its host.
    p.evaluate("journey.visit({cell:'syria'})")
    expect(get('#cell-type')).to_have_value('syria')
    expect(get('#notice')).to_be_hidden()
    frame('uncut-wheat')
    for path, step, trace, product in [('light', 0, 0, 'O₂'), ('light', 4, 40, 'АТФ'), ('calvin', 0, 27, '3-ФГ')]:
        p.evaluate('d => journey.visit(d)', dict(cell='syria', part='chloroplast', path=path, step=step, trace=trace))
        expect(get('.trace-box select[aria-label="Исходный атом"]')).to_have_value(str(trace))
        expect(get('.trace-product')).to_contain_text(product)
        expect(get('#cell-type')).to_have_value('syria')
        expect(get('#study .step-picker select')).to_have_value(str(step))
        expect(get('#study')).to_contain_text('Цикл Кальвина' if path=='calvin' else 'Световые реакции')
        frame('wheat-'+path+'-'+str(step))
        if path == 'light':
            scope.get_by_role('button', name='Процесс', exact=True).tap()
            expect(get('.reservoir')).to_have_text(['Просвет тилакоида', 'Строма'])
            frame('wheat-process-'+str(step))
    visit('forest','er')
    expect(get('#organelle-ribosomes')).to_be_hidden()
    get('#closer').tap()
    expect(get('#part-type')).to_have_text('Рибосома 80S')
    get('#details').tap()
    get('#notebook .lab-tabs button').first.tap()
    expect(get('#notebook')).to_contain_text('Сведберга')
    frame('ribosomes-info')
    print('Ribosome switching, ER, stroma, matrix and mature red cell OK',flush=True)
    assert not errors, errors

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
                exercise(br,url,standalone)
                br.close()
        finally:
            server.shutdown()
