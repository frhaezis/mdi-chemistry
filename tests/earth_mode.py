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
    pos = page.evaluate('''() => ['.subject-brand', '.top-inner nav', '#earth-open', '#account-nav']
          .map(selector => document.querySelector(selector).getBoundingClientRect().toJSON())''')
    brand, nav, earth, account = pos
    assert brand['right'] <= nav['left'] and 0 <= earth['left'] - nav['right'] <= 18, pos
    assert earth['right'] <= account['left'] and abs(earth['y']-nav['y']) < 10, pos


def exercise(browser):
    protected = ['scene.html', 'engine.js', 'images/day.jpg', 'images/pamir.webp']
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
    teacher.goto(url+'#physics')
    expect(teacher.locator('#view-physics .physics-carousel').first).to_be_visible()
    check_position(teacher)
    assert not files
    screenshot(teacher, 'desktop')
    earth = enter(teacher)
    assert {name for name in files if name.endswith(('.jpg','.webp'))} == {'day.jpg','night.jpg','terrain.jpg'}
    screenshot(teacher, 'planet')
    earth.tap('#locations')
    earth.tap('#route-klamath')
    earth.tap('#go')
    earth.wait_for_function('atFork()')
    screenshot(teacher, 'coast')
    assert not set(files).intersection({'pamir.webp','bloom.webp','branch.webp','arms.webp'})
    earth.tap('#left')
    earth.wait_for_function('p===1.477')
    assert 'bloom.webp' in files and 'branch.webp' not in files
    earth.tap('#back')
    earth.wait_for_function('atFork()')
    earth.tap('#right')
    earth.wait_for_function('routeEnd()')
    assert 'branch.webp' in files
    screenshot(teacher, 'needle')
    teacher.click('#earth-close')
    expect(teacher.locator('iframe[name=earth]')).to_have_count(0)
    expect(teacher.locator('#earth-open')).to_be_focused()
    expect(teacher).to_have_url(url+'#physics')
    print('Independent assets, coast, both branches and return OK', flush=True)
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
    pupil.goto(url+'#physics')
    expect(pupil).to_have_url(url+'#table')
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
        exercise(browser)
        browser.close()
finally:
    server.terminate()
    server.wait()
