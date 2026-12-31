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
    page.tap('#info')
    page.wait_for_function("!document.querySelector('#fieldbook').textContent.startsWith('Готовим')")
    page.keyboard.press('Escape')
    page.tap('#syria-landmark')
    expect(page.locator('#euphrates .loaded')).to_be_visible()
    frame('bridge')
    page.tap('[data-view="arches"]')
    frame('arches')
    page.keyboard.press('ArrowRight')
    expect(page.locator('[data-view="cables"]')).to_have_attribute('aria-pressed', 'true')
    frame('cables')
    page.keyboard.press('Escape')
    expect(page.locator('#euphrates')).to_be_hidden()
    page.tap('#go')
    expect(page.locator('#wheat-parts')).to_be_visible()
    expect(page.locator('h1')).to_have_text('Мягкая пшеница')
    frame('crop')
    page.tap('#info')
    expect(page.locator('#bio')).to_contain_text('мягкой пшеницы (Triticum aestivum)')
    expect(page.locator('#fieldbook')).to_contain_text('устьица')
    page.keyboard.press('Escape')
    for part, title in [('spike', 'Колос'), ('leaf', 'Флаговый лист')]:
        page.tap('#wheat-parts [data-part='+part+']')
        expect(page.locator('h1')).to_have_text(title)
        expect(page.locator('#wheat-note')).to_be_visible()
        expect(page.locator('#microscope')).to_be_hidden()
        frame(part)
        page.tap('#syria-landmark')
        expect(page.locator('#euphrates .loaded')).to_be_visible()
        page.tap('#bridge-close')
        expect(page.locator('h1')).to_have_text(title)
        page.tap('#go')
        expect(page.locator('#wheat-parts')).to_be_visible()
    for width,height in [(390,844),(320,568),(844,390)]:
        page.set_viewport_size(dict(width=width,height=height))
        page.wait_for_function('width=>W===width',arg=width)
        frame('crop'+str(width))
        for label in page.locator('#wheat-parts span').all():
            r=label.bounding_box()
            assert 0<=r['x'] and r['x']+r['width']<=width,r
        page.tap('#syria-landmark')
        expect(page.locator('#euphrates .loaded')).to_be_visible()
        frame('bridge'+str(width))
        page.tap('[data-view="arches"]')
        frame('arches'+str(width))
        page.tap('#bridge-close')
        page.tap('[data-part="leaf"]')
        expect(page.locator('#wheat-note')).to_be_visible()
        frame('leaf'+str(width))
        page.tap('#go')
        expect(page.locator('#wheat-parts')).to_be_visible()
    page.set_viewport_size(dict(width=1088,height=612))
    # Reduced motion skips intermediate frames, so also exercise the
    # terrain, optical transition and moving WebGL crop explicitly.
    for progress in [1.01,1.20,1.35,1.52,1.74,1.81,1.87,1.9,1.95,1.99]:
        page.evaluate('d=>{p=goal=d;repaint=true}', progress)
        page.wait_for_function('!repaint')
        frame('field'+str(progress))
    page.tap('#home')
    expect(page.locator('#syria-landmark')).to_be_hidden()
    expect(page.locator('#wheat-parts')).to_be_hidden()
    expect(page.locator('h1')).to_have_text('Земля')
    page.tap('#locations')
    expect(page.locator('#route-syria em')).to_have_text('Мягкая пшеница')
    page.tap('#route-syria')
    expect(page.locator('h1')).to_have_text('Дейр-эз-Зор')
    page.tap('#find')
    page.fill('#directory input','Букрас')
    page.tap('#directory [data-place=syria]')
    expect(page.locator('#euphrates .loaded')).to_be_visible()
    if offline:
        assert page.url.endswith('/site/syria/bridge')
    page.tap('#bridge-close')
    page.tap('#find')
    page.fill('#directory input','мягкая пшеница')
    expect(page.locator('#directory [data-key=syria] strong')).to_have_text('Мягкая пшеница')
    page.tap('#directory [data-key=syria]')
    expect(page.locator('#wheat-parts')).to_be_visible()
    page.tap('#home')
    expect(page.locator('h1')).to_have_text('Земля')
    assert not errors, errors
    print('Bridge, plant, two organs, responsive navigation and return to orbit OK', flush=True)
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
