"""Run after node reports/build.mjs --pages. Uses isolated SQLite and fixture accounts."""
import os
import subprocess
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
server = subprocess.Popen(['node', str(root/'reports/test-server.mjs'), '--pages'],
                          stdout=subprocess.PIPE, text=True)
url = server.stdout.readline().strip()
errors = []


def screenshot(page, name):
    if 'EARTH_SHOTS' in os.environ:
        page.screenshot(path=str(Path(os.environ['EARTH_SHOTS'])/(name+'.jpg')), quality=94)


def account(browser, role, password, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height),
                            has_touch=True, reduced_motion='reduce')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(12000)
    post(page, 'auth/login', dict(role=role, password=password))
    return page


def headers(page):
    cookies = '; '.join(item['name']+'='+item['value'] for item in page.context.cookies())
    return {'Origin':url.rstrip('/'), 'Cookie':cookies}


def post(page, path, body):
    response = page.request.post(url+'api/'+path, data=body, headers=headers(page))
    assert response.ok, (path, response.status)


def enter(page):
    page.tap('#earth-open')
    frame = page.locator('iframe[name=earth]').element_handle().content_frame()
    frame.wait_for_selector('body[data-ready=true]')
    frame.wait_for_selector('#loading', state='detached')
    return frame


def check_position(page):
    expect(page.locator('#earth-open')).to_be_visible()
    expect(page.locator('#earth-atlas')).to_be_visible()
    pos = page.evaluate('''() => ['.subject-brand', '.top-inner nav', '#earth-open', '#earth-atlas', '#account-nav']
          .map(selector => document.querySelector(selector).getBoundingClientRect().toJSON())''')
    brand, nav, earth, atlas_button, account = pos
    assert brand['right'] <= nav['left'] and 0 <= earth['left'] - nav['right'] <= 18, pos
    assert earth['right'] <= atlas_button['left'] < atlas_button['right'] <= account['left'] and abs(earth['y']-nav['y']) < 10, pos


def free_view(page, earth):
    # Avoid real third-party traffic in CI. The globe must remain usable
    # when NASA GIBS is offline and fetch no route until a user chooses one.
    page.route('https://gibs.earthdata.nasa.gov/**', lambda route: route.abort())
    assert earth.evaluate('threads.every(t => !Number(t.button.style.opacity))')
    assert earth.evaluate("$('#pin-klamath').hidden")
    pin = earth.locator('#pin-pamir').bounding_box()
    x, y = round(pin['x'] + 96), round(pin['y'] + 18)
    page.mouse.move(x, y)
    earth.wait_for_function("$('#pin-pamir').thread.strength > .15 && !$('#silk').hidden")
    assert earth.evaluate("!$('#pin-klamath').thread.strength && $('#silk').dataset.renderer==='still'")
    assert not earth.locator('.legend').count()
    screenshot(page, 'thread')
    point = 'groundPoint(worldView(cam.zoom,0),probe.x,probe.y)'
    before = earth.evaluate(point)
    for _ in range(6):
        page.mouse.wheel(0, 170)
    earth.wait_for_function('cam.zoom>2 && cam.zoom===cam.dest')
    assert earth.evaluate('!target && p===0 && layers.size===0')
    after = earth.evaluate(point)
    for key in ['lon', 'lat']:
        assert abs(before[key] - after[key]) < 1e-5, (before, after)
    expect(earth.locator('#scale')).to_be_visible()
    page.mouse.down()
    page.mouse.move(x - 100, y + 38, steps=3)
    page.mouse.up()
    assert abs(before['lon'] - earth.evaluate(point)['lon']) < 1e-5
    page.mouse.move(10, 300)
    earth.wait_for_function("threads.every(t => !t.strength) && $('#silk').hidden")
    screenshot(page, 'free-pan')
    earth.tap('#back')
    earth.wait_for_function('!target && !cam.zoom && !cam.dest')
    expect(earth.locator('#scale')).to_be_hidden()
    assert earth.evaluate("""() => {
      for (const z of [0,2,5,8]) {
        const view = {...worldView(z,0),lon:179.95,lat:71*rad};
        const point = groundPoint(view,W*.5+80,view.y+25);
        const pos = project(point,view);
        if (Math.hypot(pos.x-W*.5-80,pos.y-view.y-25)>.01) return false;
      }
      return true
    }""")
    print('Free globe, proximity, date line and pointer anchoring OK', flush=True)


def microscope(page, earth, files):
    earth.wait_for_function('p===2 && !auto')
    expect(earth.locator('h1')).to_have_text('Хвоинка')
    expect(earth.locator('#go')).to_have_text('К мезофиллу')
    assert not any(name.startswith('needle-') for name in files)
    screenshot(page, 'needle')
    # A missing section must not displace the camera or interrupt the other routes.
    page.route('**/images/needle-cell.webp', lambda route: route.abort(), times=1)
    earth.tap('#go')
    earth.wait_for_function("layers.get('needle')==='failed'")
    assert earth.evaluate("p===2")
    earth.tap('#waiting .retry')
    earth.wait_for_function('p===needle.tissue && p===goal')
    expect(earth.locator('h1')).to_have_text('Мезофилл')
    assert {'needle-'+n+'.webp' for n in ('cell','dew','epidermis','mesophyll')} <= set(files)
    screenshot(page, 'mesophyll')
    earth.tap('#inspect-cell')
    earth.wait_for_function('routeEnd()')
    expect(earth.locator('h1')).to_have_text('Клетка мезофилла')
    expect(earth.locator('#plus')).to_be_disabled()
    screenshot(page, 'cell')
    for w,h in [(1440,900),(1024,768),(820,1180)]:
        page.set_viewport_size(dict(width=w,height=h))
        earth.wait_for_function('W===innerWidth && H===innerHeight')
        parts=earth.locator('.organelle')
        expect(parts).to_have_count(5)
        for part in parts.all():
            part.tap()
            expect(earth.locator('#structure strong')).to_have_text(part.get_attribute('aria-label'))
            expect(part).to_have_attribute('aria-pressed','true')
            earth.tap('#structure button')
            expect(earth.locator('#structure')).to_be_hidden()
        screenshot(page, 'cell-'+str(w))
    page.set_viewport_size(dict(width=1440,height=900))
    earth.tap('#go')
    earth.wait_for_function('p===needle.tissue')
    earth.focus('#go')
    page.keyboard.press('PageDown')
    earth.wait_for_function('routeEnd()')
    page.keyboard.press('ArrowUp')
    earth.wait_for_function('p<needle.end && p>needle.tissue')
    expect(earth.locator('#micro')).to_be_hidden()
    page.keyboard.press('ArrowDown')
    earth.wait_for_function('routeEnd()')
    earth.tap('#back')
    earth.wait_for_function('p===2')
    earth.tap('#back')
    earth.wait_for_function('atFork()')
    print('Needle, tissue, five structures, resizing and reverse zoom OK', flush=True)


def atlas(teacher):
    teacher.set_viewport_size(dict(width=1360, height=840))
    teacher.tap('#earth-atlas')
    scene = teacher.locator('iframe[name=atlas]').element_handle().content_frame()
    scene.wait_for_selector('#ports')
    scene.wait_for_selector('#loading', state='detached')
    caption = scene.locator('#at-caption h2')

    def check(title):
        expect(caption).to_have_text(title, timeout=16000)
        expect(scene.locator('#at-status')).to_be_hidden()

    def level(slot):
        scene.locator('#at-bar button').nth(slot-1).click()

    def branch(name):
        scene.click('#legend')
        scene.locator('#branches').get_by_role('button', name=name, exact=True).click()

    def swipe(x, y, dx, dy):
        teacher.mouse.move(x, y)
        teacher.mouse.down()
        teacher.mouse.move(x+dx, y+dy, steps=3)
        teacher.mouse.up()

    for dy, title in [(-120,'Земля, Луна и Солнце'), (120,'Солнце')]:
        swipe(92, 420, 0, dy)
        check(title)
        if dy < 0:
            level(2)
            check('Полное затмение')
            screenshot(teacher, 'eclipse')
        else:
            for n, label in enumerate(['Ядро Солнца','Первый шаг','Гелий-3','Гелий-4','Атомы H и He','Почему H₂?']):
                level(n+1)
                check(label)
        scene.click('#at-earth')
    scene.click('#locations')
    scene.click('#route-pamir')
    scene.click('#go')
    scene.wait_for_function('routeEnd()')
    scene.click('#go')
    check('Под шерстью барса')
    level(2)
    scene.click('#explore-cell')
    cell=teacher.locator('iframe[name=atlas-cell]').element_handle().content_frame()
    expect(cell.locator('#cell-type')).to_be_visible(timeout=45000)
    expect(cell.locator('#cell-type')).to_have_value('v4')
    teacher.click('#cell-return')
    expect(teacher.locator('iframe[name=atlas-cell]')).to_have_count(0)
    expect(scene.locator('#species')).to_have_text('Животная клетка')
    level(4)
    check('Цитоплазма')
    teacher.mouse.move(680,420)
    expect(scene.locator('#at-hint')).to_have_text('Митохондрия')
    scene.wait_for_selector('#silk')
    teacher.mouse.click(680,420)
    check('Митохондрия')
    level(6)
    check('Кристы')
    screenshot(teacher,'cristae')
    swipe(900, 420, -459, -94)
    expect(scene.locator('#align')).to_be_visible()
    expect(scene.locator('#pair')).to_be_hidden()
    expect(scene.locator('#species')).to_have_text('Животная клетка')
    check('Кристы')
    scene.click('#align')
    expect(scene.locator('#align')).to_be_hidden()
    teacher.mouse.move(680, 420)
    teacher.mouse.wheel(245, 0)
    expect(scene.locator('#align')).to_be_visible()
    expect(scene.locator('#species')).to_have_text('Животная клетка')
    scene.click('#align')
    scene.click('#species')
    scene.get_by_role('button', name='Сравнить с моделью «Клетка мезофилла»').click(timeout=45000)
    expect(scene.locator('#pair')).to_be_visible(timeout=12000)
    scene.click('#pair-label')
    expect(scene.locator('#pair')).to_be_hidden()
    scene.click('#after')
    expect(scene.locator('#species')).to_have_text('Клетка мезофилла')
    check('Кристы')
    scene.click('#after')
    check('Цитоплазма')
    scene.click('#prior')
    check('Кристы')
    branch('Цикл Кальвина')
    check('Фиксация углерода')
    scene.click('#at-earth')
    teacher.set_viewport_size(dict(width=1024, height=768))
    scene.click('[data-way=bio]')
    check('Сенная палочка')
    # Drive real touch events so release after a pinch cannot become a tap.
    session = teacher.context.new_cdp_session(teacher)
    def touch(phase, points):
        session.send('Input.dispatchTouchEvent', dict(type='touch'+phase,
            touchPoints=[dict(id=i, x=x, y=y) for i,(x,y) in enumerate(points)]))
    touch('Start', [(310, 340)])
    touch('Move', [(590, 410)])
    touch('End', [])
    expect(scene.locator('#align')).to_be_visible()
    check('Сенная палочка')
    screenshot(teacher, 'tablet-orbit')
    scene.tap('#align')
    touch('Start', [(410, 350), (610, 350)])
    touch('Move', [(310, 350), (710, 350)])
    touch('End', [])
    session.detach()
    check('Мембрана')
    expect(scene.locator('#depth input')).to_have_value('300')
    scene.tap('#species')
    scene.locator('#variants').get_by_role('button',name='Животная клетка',exact=True).tap()
    expect(scene.locator('#species')).to_have_text('Животная клетка')
    scene.tap('#species')
    scene.locator('#variants').get_by_role('button',name='Сенная палочка',exact=True).tap()
    branch('Плазмида')
    check('Плазмида')
    level(3)
    check('Мембрана')
    scene.click('#after')
    branch('Бактериородопсин')
    check('Световой насос')
    scene.click('#light')
    expect(scene.locator('#at-caption p')).to_contain_text('Свет выключен')
    screenshot(teacher, 'pump')
    scene.click('#after')
    branch('Глюкоза')
    check('Глюкоза')
    scene.locator('#paths').get_by_text('Запас').click()
    check('Запас')
    scene.click('#at-earth')
    teacher.click('#earth-close')
    expect(teacher.locator('#earth-atlas')).to_be_focused()
    print('Earth II, both subject swipes, moving targets, comparison and branches OK', flush=True)


def demo(browser):
    path = '#physics/demo'
    assets = ['host-world.js','mesophyll.js','hypha.js','eukaryote.js','microbes.js',
              'demo.html', 'demo.js', 'demo-life.js', 'demo-optics.js', 'mito-studio.js',
              'nucleus.bin', 'nuclear.js', 'specimens.js', 'specimen-art.js', 'organelles.js', 'skeleton.js',
              'demo-blender.js', 'surface-flight.js', 'ribosome-cloud.js', 'cell-v4.js', 'processes.js', 'er.js', 'er.bin', 'golgi.js', 'golgi.bin', 'mito-cell.bin', 'mito-v2.bin', 'cell-v2.bin', 'channel-mesh.js']
    page = browser.new_page(viewport=dict(width=1024, height=768),
                            has_touch=True, reduced_motion='reduce')
    page.set_default_timeout(60000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if 'Shader Error' in msg.text else None)
    for asset in assets:
        assert page.request.get(url+'physics/earth/'+asset).status == 401
    downloads = []
    page.on('response', lambda response: downloads.append((response.url.split('/')[-1], response.status))
            if response.url.endswith(('/mito-cell.bin','/nucleus.bin','/er.bin','/golgi.bin','/mito-v2.bin','/cell-v2.bin','/cell.bin')) else None)
    page.goto(url+path+'/v2')
    page.fill('[name=password]', 'teacher-test-90')
    page.click('button[type=submit]:visible')
    frame = page.locator('iframe[name=cell-demo-view]').element_handle().content_frame()
    frame.wait_for_selector('#notice[hidden]', state='attached')
    assert page.url == url+path+'/v2'
    assert downloads == [('cell-v2.bin',200)], downloads
    v2 = frame.locator('#v2')
    ruler = frame.locator('#scale')
    expect(v2).to_have_attribute('aria-pressed','true')
    expect(ruler).to_have_text('1 мкм')
    initial_width = ruler.bounding_box()['width']
    studio = frame.locator('#mito-v2 + #golgi')
    expect(frame.locator('#current,#blender,#mito')).to_have_count(0)
    screenshot(page, 'cell-front')
    page.mouse.move(400, 320)
    page.mouse.down()
    page.mouse.move(548, 331)
    page.mouse.up()
    page.mouse.wheel(0, 100)
    frame.wait_for_function('document.querySelector("#depth").valueAsNumber>0')
    depth = frame.locator('#depth').input_value()
    screenshot(page, 'cell-turned')
    assert ruler.bounding_box()['width'] > initial_width
    v3 = frame.locator('#v2 + #v3')
    expect(v3).to_have_text('Клетка v3')
    v3.tap()
    expect(v3).to_have_attribute('aria-pressed','true',timeout=30000)
    expect(page).to_have_url(url+path+'/v3')
    frame.locator('#reset').tap()
    screenshot(page, 'cell-v3')
    home = frame.get_by_text('Клетка', exact=True)
    page.mouse.move(474, 440)
    page.mouse.wheel(0, 170)
    frame.wait_for_function('document.querySelector("#depth").valueAsNumber>0')
    expect(home).to_have_attribute('aria-current','true')
    frame.locator('#depth').press('End')
    expect(frame.locator('#depth')).to_have_value('3')
    expect(home).to_have_attribute('aria-current','true')
    expect(v3).to_be_visible()
    home.tap()
    frame.locator('#cross').tap()
    expect(frame.locator('#cross')).to_have_attribute('aria-current','true')
    screenshot(page, 'cell-v3-section')
    home.tap()
    frame.locator('#depth').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))}",depth)
    expect(studio).to_have_text('Аппарат Гольджи')
    studio.tap()
    expect(studio).to_have_attribute('aria-pressed','true',timeout=30000)
    expect(page).to_have_url(url+path+'/golgi')
    expect(frame.locator('#cell-controls')).to_be_hidden()
    expect(frame.locator('#studio')).to_be_visible()
    expect(frame.locator('#studio [data-view]')).to_have_text(['Обзор','Сечение'])
    expect(frame.locator('#outer')).to_have_value('100')
    screenshot(page,'studio-front')
    page.mouse.move(380,310)
    page.mouse.down()
    page.mouse.move(550,340)
    page.mouse.up()
    before=ruler.bounding_box()['width']
    frame.locator('#plus').tap()
    frame.wait_for_function("w=>document.querySelector('#scale').getBoundingClientRect().width>w",arg=before)
    frame.locator('[data-view="slice"]').tap()
    plane=frame.locator('#section-plane')
    expect(plane).to_be_visible()
    expect(plane).to_have_attribute('max','550')
    plane.press('ArrowDown')
    assert plane.input_value()!='0'
    screenshot(page,'studio-section')
    frame.locator('[data-view="whole"]').tap()
    expect(plane).to_be_hidden()
    frame.locator('#outer').press('Home')
    expect(frame.locator('#outer')).to_have_value('0')
    frame.locator('#outer').press('End')
    frame.locator('#inner').press('Home')
    expect(frame.locator('#outer')).to_have_value('100')
    expect(frame.locator('#inner')).to_have_value('0')
    frame.locator('#reset').tap()
    expect(frame.locator('[data-view="whole"]')).to_have_attribute('aria-pressed','true')
    er=frame.locator('#golgi + #er')
    er.tap()
    expect(er).to_have_attribute('aria-pressed','true',timeout=30000)
    expect(page).to_have_url(url+path+'/er')
    expect(frame.locator('#inner')).to_have_attribute('aria-label','Видимость рибосом')
    screenshot(page,'er-whole')
    frame.locator('[data-view="slice"]').tap()
    expect(plane).to_have_attribute('max','3100')
    expect(plane).to_be_visible()
    screenshot(page,'er-slice')
    plane.press('ArrowDown')
    assert plane.input_value()!='0'
    frame.locator('#nucleus').tap()
    expect(page).to_have_url(url+path+'/nucleus',timeout=30000)
    expect(plane).to_have_attribute('max','1930')
    expect(plane).to_be_visible()
    screenshot(page,'nucleus-section')
    frame.locator('[data-view="whole"]').tap()
    expect(plane).to_be_hidden()
    screenshot(page,'nucleus-front')
    library=frame.locator('#library')
    library.tap()
    catalog=frame.locator('#catalog')
    expect(catalog).to_be_visible()
    models=catalog.locator('[data-model]').evaluate_all('(items)=>items.map(x=>x.dataset.model)')
    assert len(set(models)) == len(models) == 34
    frame.locator('#dismiss').tap()
    for name in ['centrosome','lysosome','chromosome']:
        library.tap()
        catalog.locator(f'[data-model="{name}"]').tap()
        expect(page).to_have_url(url+path+'/'+name)
        expect(catalog).to_be_hidden()
        frame.locator('[data-view="slice"]').tap()
        expect(plane).to_be_visible()
        screenshot(page,name)
    second=frame.locator('#v3 + #mito-v2')
    expect(second).to_have_text('M-v2')
    second.tap()
    expect(second).to_have_attribute('aria-pressed','true',timeout=30000)
    expect(page).to_have_url(url+path+'/mito-v2')
    expect(frame.locator('#play')).to_have_attribute('title','Включить движение')
    views=frame.locator('#studio [data-view]:visible')
    expect(views).to_have_text(['Обзор','Сечение'])
    expect(frame.locator('#outer')).to_have_value('58')
    screenshot(page,'m-v2-front')
    frame.locator('#play').tap()
    expect(frame.locator('#play')).to_have_attribute('title','Остановить движение')
    frame.locator('#play').tap()
    frame.locator('[data-view="slice"]').tap()
    expect(plane).to_be_visible()
    expect(frame.locator('#outer')).to_have_value('88')
    expect(plane).to_have_attribute('max','350')
    screenshot(page,'m-v2-slice')
    frame.locator('[data-view="whole"]').tap()
    expect(plane).to_be_hidden()
    expect(frame.locator('#outer')).to_have_value('58')
    studio.tap()
    expect(views).to_have_count(2)
    expect(studio).to_have_attribute('aria-pressed','true')
    expect(plane).to_be_hidden()
    frame.locator('[data-view="slice"]').tap()
    expect(plane).to_be_visible()
    second.tap()
    expect(second).to_have_attribute('aria-pressed','true')
    expect(plane).to_be_hidden()
    frame.locator('#outer').press('Home')
    expect(frame.locator('#outer').locator('..').locator('output')).to_have_text('0%')
    v2.tap()
    expect(page).to_have_url(url+path+'/v2')
    expect(v2).to_have_attribute('aria-pressed','true')
    expect(frame.locator('#depth')).to_have_value(depth)
    screenshot(page, 'cell-return')
    frame.get_by_text('Поверхность', exact=True).tap()
    expect(frame.locator('#versions')).to_be_hidden(timeout=30000)

    page.mouse.move(440,340)
    page.mouse.wheel(0,-120)
    expect(home).to_have_attribute('aria-current','true')
    frame.get_by_text('Поверхность', exact=True).tap()
    session = page.context.new_cdp_session(page)
    for event,y in [('touchStart', 430), ('touchMove', 240), ('touchEnd', None)]:
        session.send('Input.dispatchTouchEvent', dict(type=event,
                     touchPoints=[dict(x=455, y=y)] if y else []))
    assert float(frame.locator('#depth').input_value()) > 1
    frame.get_by_text('Бислой', exact=True).tap()
    expect(frame.locator('#depth')).to_have_value('2')
    expect(ruler).to_have_text('2 нм')
    screenshot(page, 'bilayer')
    frame.get_by_text('Изнутри', exact=True).tap()
    expect(frame.locator('#depth')).to_have_value('3')
    frame.get_by_text('Клетка', exact=True).tap()
    expect(v2).to_be_visible(timeout=30000)
    expect(v2).to_have_attribute('aria-pressed','true')
    assert sorted(downloads) == [(f,200) for f in ['cell-v2.bin','er.bin','golgi.bin','mito-cell.bin','mito-v2.bin','nucleus.bin']], downloads
    v4 = frame.locator('#v4')
    v4.tap()
    expect(page).to_have_url(url+path+'/v4',timeout=45000)
    density = frame.locator('#density')
    expect(density).to_have_value('12')
    screenshot(page,'cell-v4')
    density.press('End')
    frame.locator('#mix').tap()
    parts=frame.locator('#parts')
    expect(parts.get_by_role('slider',name='Лизосома')).to_have_value('100')
    parts.get_by_role('slider',name='Лизосома').press('Home')
    expect(parts.get_by_role('slider',name='Рибосомы')).to_have_value('100')
    screenshot(page,'cell-v4-dense')
    frame.locator('#dilute').tap()
    expect(density).to_have_value('12')
    frame.locator('#hide-mix').tap()
    frame.locator('#cross').tap()
    expect(frame.locator('#cell-plane')).to_be_visible()
    screenshot(page,'cell-v4-cut')
    frame.locator('#cell-plane').press('ArrowUp')
    frame.locator('#mix').tap()
    parts.get_by_role('button',name='Рибосомы').tap()
    expect(page).to_have_url(url+path+'/ribosome')
    expect(frame.locator('#composition')).to_be_hidden()
    help_text=frame.locator('#studio-help')
    expect(help_text).to_contain_text('тРНК')
    screenshot(page,'translation')
    frame.locator('#play').tap()
    frame.wait_for_function('t=>document.querySelector("#studio-help").textContent!==t',
                            arg=help_text.text_content(),timeout=45000)
    frame.locator('#play').tap()
    frame.locator('#phase').press('End')
    expect(help_text).to_contain_text('Стоп-кодон')
    expect(frame.locator('#play')).to_have_attribute('title','Включить движение')
    frame.locator('#phase').press('Home')
    expect(help_text).to_contain_text('тРНК')
    v4.tap()
    expect(frame.locator('#cell-plane')).to_have_value('-63')
    expect(density).to_have_value('12')
    zoom=frame.locator('#depth')
    zoom.press('End')
    expect(frame.locator('#cross')).to_have_attribute('aria-current','true')
    expect(frame.locator('#cell-plane')).to_be_visible()
    home.tap()
    expect(zoom).to_have_value('0')
    expect(zoom).to_have_attribute('max','12.4')
    expect(frame.locator('#cell-controls nav button:visible')).to_have_text(['Клетка','Срез'])
    expect(frame.locator('#cell-type')).to_have_value('v4')
    # Wheel from the whole cell to the lipid surface, through the bilayer
    # and back, without clicking any preset or changing the specimen.
    def wheel(amount,count):
        frame.evaluate("""([delta,count])=>{
          for(let i=0;i<count;i++)document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel',
            {deltaY:delta,clientX:440,clientY:320,bubbles:true,cancelable:true}));
        }""",[amount,count])
    wheel(200,17)
    expect(density).to_be_hidden()
    screenshot(page,'v4-leaflet')
    wheel(200,3)
    expect(zoom).to_have_value('7.04')
    screenshot(page,'v4-bilayer')
    page.mouse.move(485,352)
    page.mouse.down()
    page.mouse.move(305,352)
    page.mouse.up()
    screenshot(page,'v4-orbit')
    wheel(200,6)
    expect(zoom).to_have_value('9.152')
    expect(density).to_be_visible()
    screenshot(page,'v4-cytoplasm')
    wheel(200,10)
    expect(zoom).to_have_value('12.4')
    wheel(-200,36)
    expect(zoom).to_have_value('0')
    expect(home).to_have_attribute('aria-current','true')
    expect(page).to_have_url(url+path+'/v4')
    # The same interaction must work on rods, hyphae and lobed cells.
    for host in ['taiga','magadi','ocean','forest','australia','v4']:
        frame.locator('#cell-type').select_option(host)
        expect(page).to_have_url(url+path+'/'+host,timeout=45000)
        expect(frame.locator('#warning')).to_be_empty()
        expect(zoom).to_have_value('0')
        expect(frame.locator('#cell-controls nav button:visible')).to_have_text(['Клетка','Срез'])
        expect(density).to_have_value('12')
        frame.locator('#cross').click()
        expect(frame.locator('#cell-plane')).to_be_visible()
        frame.locator('#cell-plane').press('ArrowUp')
        screenshot(page,host+'-section')
        home.click()
        wheel(200,20)
        expect(density).to_be_hidden()
        screenshot(page,host+'-pore')
        wheel(200,6)
        expect(density).to_be_visible()
        screenshot(page,host+'-cytoplasm')
        frame.locator('#mix').click()
        assert parts.locator('input').count()>=3
        density.press('End')
        frame.locator('#dilute').click()
        frame.locator('#hide-mix').click()
        frame.locator('#reset').click()
        expect(zoom).to_have_value('0')
    page.click('#earth-close')
    expect(page).to_have_url(url+'#physics')
    for w in [1440,1024,820]:
        page.set_viewport_size(dict(width=w, height=900))
        check_position(page)
        expect(page.locator('#earth-atlas + #cell-demo')).to_be_visible()
    page.goto(url+'#table')
    expect(page.locator('#cell-demo')).to_be_hidden()
    post(page, 'teacher/students', dict(firstName='Иван', lastName='Иванов',
         password='demo-student-1', subjects=['chemistry']))
    pupil = account(browser, 'student', 'demo-student-1', 820, 1180)
    pupil.goto(url+path)
    expect(pupil.locator('#cell-demo')).to_have_count(0)
    for asset in assets:
        assert pupil.request.get(url+'physics/earth/'+asset, headers=headers(pupil)).status == 403
    assert not errors, errors
    print('Cell demo, login, depth controls and permissions OK', flush=True)


def exercise(browser):
    protected = ['atlas-mode.js', 'biosphere.js', 'solar.js', 'mitochondrion.js', 'cell-paths.js', 'atlas-mode.css',
                 'silk.js', 'images/silk-cloud.jpg', 'images/silk-noise.jpg',
                 'scene.html', 'engine.js', 'atlas.js', 'images/atlas-4-12-2.webp', 'images/day.jpg', 'images/pamir.webp',
                 'images/klamath-0.webp', 'images/klamath-12.webp', 'needle.js',
                 'images/needle-cell.webp', 'images/needle-mesophyll.webp']
    guest = browser.new_page()
    for path in protected:
        assert guest.request.get(url+'physics/earth/'+path).status == 401
    guest.close()
    teacher = account(browser, 'teacher', 'teacher-test-90', 1440, 900)
    post(teacher, 'teacher/students', dict(firstName='Иван', lastName='Тест',
         password='earth-student-1', subjects=['chemistry','biology']))
    uid = teacher.request.get(url+'api/teacher/students', headers=headers(teacher)).json()['students'][0]['id']
    pupil = account(browser, 'student', 'earth-student-1', 820, 1180)
    files = []
    teacher.on('request', lambda r: files.append(r.url.split('/')[-1]) if '/physics/earth/' in r.url else None)
    teacher.goto(url+'#table')
    expect(teacher.locator('#table-target .element[data-symbol]')).to_have_count(118)
    for section in ['table', 'biology', 'teacher', 'homework']:
        teacher.goto(url+'#'+section)
        expect(teacher.locator('#earth-open')).to_be_hidden()
        expect(teacher.locator('#earth-atlas')).to_be_hidden()
    teacher.goto(url+'#physics')
    expect(teacher.locator('#view-physics .physics-carousel').first).to_be_visible()
    check_position(teacher)
    assert not files
    screenshot(teacher, 'desktop')
    earth = enter(teacher)
    assert {name for name in files if name.endswith(('.jpg','.webp'))} == {'day.jpg','night.jpg','terrain.jpg'}
    screenshot(teacher, 'planet')
    free_view(teacher, earth)
    assert any(name.startswith('atlas-4-') for name in files)
    earth.tap('#locations')
    earth.tap('#route-klamath')
    earth.tap('#go')
    earth.wait_for_function('atFork()')
    screenshot(teacher, 'coast')
    sea = earth.locator('#left').bounding_box()
    teacher.mouse.move(sea['x'] + 130, sea['y'] + 15)
    earth.wait_for_function("!$('#silk').hidden && left.thread.strength>.25 && !right.thread.strength")
    assert earth.evaluate('atFork() && !side')
    screenshot(teacher, 'coast-silk')
    assert {f'klamath-{i}.webp' for i in range(9)} <= set(files)
    assert not any(f'klamath-{i}.webp' in files for i in range(9,13))
    # Every pair of overlapping surveys must agree on the location of
    # the estuary and a point 6.6 km to the east, at every zoom level.
    assert earth.evaluate("""() => {
      const draw = out.drawImage;
      const seen = new Set();
      try {
        for(let n=30;n<=100;n++){
          const depth=n/100, metersToPx=magnification(depth)/earthRadius;
          out.drawImage=(im,x,y,w,h)=>{
            const index=Number(im.src.split('klamath-')[1].split('.')[0]);
            seen.add(index);
            const px=w/(32000*2**(8-index));
            if(Math.abs(x+w/2-W/2)>.01 || Math.abs(y+h/2-H/2)>.01 ||
               Math.abs(px-metersToPx)*6600>.01)throw Error('Survey alignment at '+depth)
          };
          descent(depth,0)
        }
        return seen.size===9
      } finally { out.drawImage=draw }
    }""")
    earth.press('#minus','ArrowUp')
    earth.wait_for_function('p===goal && p>.95 && p<1')
    earth.press('#plus','ArrowDown')
    earth.wait_for_function('atFork()')
    assert not set(files).intersection({'pamir.webp','bloom.webp','branch.webp','arms.webp'})
    earth.tap('#left')
    earth.wait_for_function('p===1.477')
    assert 'bloom.webp' in files and 'branch.webp' not in files
    earth.tap('#back')
    earth.wait_for_function('atFork()')
    earth.tap('#right')
    microscope(teacher, earth, files)
    assert 'branch.webp' in files
    assert {f'klamath-{i}.webp' for i in range(9,13)} <= set(files)
    teacher.click('#earth-close')
    expect(teacher.locator('iframe[name=earth]')).to_have_count(0)
    expect(teacher.locator('#earth-open')).to_be_focused()
    expect(teacher).to_have_url(url+'#physics')
    print('Independent assets, coast, both branches and return OK', flush=True)
    # Exercise the actual animated renderer, as well as the still version above.
    teacher.emulate_media(reduced_motion='no-preference')
    globe = enter(teacher)
    assert globe.evaluate("!reduced && $('#silk').hidden")
    pamir = globe.locator('#pin-pamir').bounding_box()
    x, y = pamir['x'] + 134, pamir['y'] + 56
    teacher.mouse.move(x, y)
    globe.wait_for_function("!$('#silk').hidden && $('#pin-pamir').thread.strength>.45")
    if globe.evaluate("!!$('#globe')"):
        assert globe.evaluate("$('#silk').dataset.renderer==='flow'")
        assert {'silk-noise.jpg', 'silk-cloud.jpg'} <= set(files)
    assert globe.evaluate("!target && !layers.size && !$('#pin-klamath').thread.strength")
    teacher.wait_for_timeout(350)
    screenshot(teacher, 'silk')
    teacher.mouse.down()
    teacher.mouse.move(x+98, y+20, steps=4)
    globe.wait_for_function("grab?.mode==='rotate' && $('#silk').hidden")
    teacher.mouse.up()
    teacher.mouse.move(40, 280)
    globe.wait_for_function("$('#silk').hidden && !stage.classList.contains('probing')")
    assert globe.evaluate('!target && !layers.size')
    teacher.click('#earth-close')
    teacher.emulate_media(reduced_motion='reduce')
    print('Silk on the visible hemisphere, pointer release and rotation OK', flush=True)
    teacher.goto(url+'#biology')
    expect(teacher.locator('#earth-open')).to_be_hidden()
    teacher.goto(url+'#physics')
    teacher.set_viewport_size(dict(width=1024, height=768))
    check_position(teacher)
    screenshot(teacher,'tablet-physics')
    earth = enter(teacher)
    for name in ['magadi','pamir','taiga','australia']:
        earth.tap('#locations')
        earth.tap('#route-'+name)
        earth.tap('#go')
        earth.wait_for_function('routeEnd()')
        assert name+'.webp' in files
        earth.tap('#home')
        earth.wait_for_function('!target&&p===0')
    teacher.keyboard.press('Escape')
    expect(teacher.locator('iframe[name=earth]')).to_have_count(0)
    expect(teacher).to_have_url(url+'#physics')
    teacher.set_viewport_size(dict(width=820, height=1180))
    check_position(teacher)
    screenshot(teacher,'portrait')
    earth = enter(teacher)
    screenshot(teacher,'tablet-earth')
    earth.tap('#pin-pamir')
    earth.tap('#go')
    earth.wait_for_function('routeEnd()')
    screenshot(teacher,'tablet-pamir')
    teacher.tap('#earth-close')
    print('Four expedition routes and tablet layout OK', flush=True)
    atlas(teacher)
    pupil.goto(url+'#physics')
    expect(pupil).to_have_url(url+'#table')
    expect(pupil.locator('#earth-atlas')).to_have_count(0)
    expect(pupil.locator('#earth-open')).to_have_count(0)
    pupil.goto(url+'#biology')
    expect(pupil.locator('[data-bio-panel=studio]')).to_be_visible()
    expect(pupil.locator('#earth-open')).to_have_count(0)
    for sections in [None,dict(chemistry=['table','substances','homework'],biology=['explore']),
                     dict(physics=['atlas','ege'])]:
        if sections:
            post(teacher, 'teacher/students/access', dict(id=uid,subjects=list(sections),sections=sections))
        assert 'earth-open' not in pupil.request.get(url, headers=headers(pupil)).text()
        assert 'earth-open' not in teacher.request.get(url+'?preview='+uid, headers=headers(teacher)).text()
        for path in protected:
            assert pupil.request.get(url+'physics/earth/'+path, headers=headers(pupil)).status == 403
            assert teacher.request.get(url+'physics/earth/'+path+'?preview='+uid, headers=headers(teacher)).status == 403
    assert not errors, errors
    print('Restricted pupils and teacher preview OK', flush=True)


try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'))
        if os.getenv('CELL_DEMO_ONLY'):
            demo(browser)
        else:
            exercise(browser)
        browser.close()
finally:
    server.terminate()
    server.wait()
