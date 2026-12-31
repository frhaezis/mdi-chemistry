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


def exercise(browser, url, offline):
    errors = []
    page = browser.new_page(viewport=dict(width=1280, height=720), reduced_motion='reduce', has_touch=True)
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

    expect(page.locator('h1')).to_have_text('Дейр-эз-Зор')
    expect(page.locator('#loading')).to_be_hidden()
    page.wait_for_function("layers.get('syria')==='ready'")
    frame('marker')
    # One selection must take us through all landmarks, even with reduced
    # motion enabled. Only use the controls here to pause and inspect.
    expect(page.locator('#euphrates, #syria-landmark')).to_have_count(0)
    expect(page.locator('h1')).to_have_text('Мост через Евфрат')
    page.tap('#go')
    expect(page.locator('#go span')).to_have_text('Продолжить')
    frame('bridge')
    page.tap('#info')
    expect(page.locator('#bio')).to_contain_text('2013')
    page.keyboard.press('Escape')
    expect(page.locator('h1')).to_have_text('Мост через Евфрат')
    page.tap('#go')
    for title in ['Вниз по Евфрату', 'Орошаемые поля', 'Пшеничное поле', 'Мягкая пшеница']:
        expect(page.locator('h1')).to_have_text(title)
        expect(page.locator('dialog[open]')).to_have_count(0)
    expect(page.locator('#wheat-parts')).to_be_visible()
    frame('crop')
    page.tap('#info')
    expect(page.locator('#bio')).to_contain_text('мягкая пшеница (Triticum aestivum)')
    expect(page.locator('#fieldbook')).to_contain_text('устьица')
    page.keyboard.press('Escape')
    for part, title in [('spike', 'Колос'), ('leaf', 'Флаговый лист')]:
        page.tap('#wheat-parts [data-part='+part+']')
        expect(page.locator('h1')).to_have_text(title)
        expect(page.locator('#wheat-note')).to_be_visible()
        expect(page.locator('#microscope')).to_be_hidden()
        frame(part)
        page.tap('#go')
        expect(page.locator('#wheat-parts')).to_be_visible()
    for width,height in [(390,844),(320,568),(844,390)]:
        page.set_viewport_size(dict(width=width,height=height))
        page.wait_for_function('width=>W===width',arg=width)
        frame('crop'+str(width))
        for label in page.locator('#wheat-parts span').all():
            r=label.bounding_box()
            assert 0<=r['x'] and r['x']+r['width']<=width,r
        page.tap('[data-part="leaf"]')
        expect(page.locator('#wheat-note')).to_be_visible()
        frame('leaf'+str(width))
        page.tap('#go')
        expect(page.locator('#wheat-parts')).to_be_visible()
    page.set_viewport_size(dict(width=1088,height=612))
    # Move back by hand from the plant and check every photographic stage
    # in reverse. No modal should interrupt wheel or touch navigation.
    for title in ['Пшеничное поле', 'Орошаемые поля', 'Вниз по Евфрату',
                  'Мост через Евфрат', 'Дейр-эз-Зор']:
        for _ in range(10):
            page.tap('#minus')
            if page.locator('h1').inner_text() == title:
                break
        expect(page.locator('h1')).to_have_text(title)
    page.tap('#home')
    expect(page.locator('#wheat-parts')).to_be_hidden()
    expect(page.locator('h1')).to_have_text('Земля')
    page.tap('#locations')
    expect(page.locator('#route-syria em')).to_have_text('Мягкая пшеница')
    page.tap('#route-syria')
    expect(page.locator('h1')).to_have_text('Дейр-эз-Зор')
    expect(page.locator('#go span')).to_have_text('Пауза')
    page.tap('#find')
    for query in ['Букрас', 'Дейр-эз-Зор', 'мягкая пшеница', 'подвесной мост']:
        page.fill('#directory input',query)
        expect(page.locator('#directory [data-key=syria] strong')).to_have_text('Мягкая пшеница')
        expect(page.locator('#directory [data-place=syria]')).to_have_count(0)
    page.tap('#directory [data-key=syria]')
    expect(page.locator('h1')).to_have_text('Дейр-эз-Зор')
    expect(page.locator('#wheat-parts')).to_be_visible()
    if offline:
        assert page.url.endswith('/site/syria')
    page.tap('#home')
    expect(page.locator('h1')).to_have_text('Земля')
    assert not errors, errors
    print('Continuous Syria flight, pause, two organs, reverse navigation and search OK', flush=True)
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
