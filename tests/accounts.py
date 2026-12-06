"""Browser integration for the exact built Worker, with isolated R2 or SQLite storage."""
import json
import os
from pathlib import Path
import subprocess
import sys
from playwright.sync_api import sync_playwright, expect
from game_checks import check_games
from explorer_checks import check_explorers, check_mobile_explorers
from atlas_checks import check_atlas
from bond_checks import check_bonds, check_mobile_substance_search
ROOT=Path(__file__).resolve().parents[1]
assignment=json.loads((ROOT/'site/data/homework.json').read_text())['assignments'][0]
server=subprocess.Popen(['node',str(ROOT/'reports/test-server.mjs'), *sys.argv[1:]],stdout=subprocess.PIPE,text=True)
try:
    url=server.stdout.readline().strip()
    assert url.startswith('http://127.0.0.1:')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
        teacher=browser.new_page()
        student=browser.new_page()
        new_device=browser.new_page()
        for p in (teacher,student,new_device):
            p.goto(url)
            expect(p.locator('.element')).to_have_count(118)
        game_page=browser.new_page(viewport={'width':1366,'height':900})
        game_page.goto(url)
        check_atlas(game_page)
        check_bonds(game_page)
        check_explorers(game_page)
        check_games(game_page)
        game_page.close()
        mobile_search = browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        mobile_search.goto(url)
        check_mobile_substance_search(mobile_search)
        mobile_search.goto(url)
        check_mobile_explorers(mobile_search)
        mobile_search.close()
        about = browser.new_page(viewport={'width':390,'height':844})
        about.route('https://vkvideo.ru/video_ext.php?*',lambda route: route.fulfill(
            status=200,content_type='text/html',body='<p>VK Video test frame</p>'))
        about.goto(url)
        about.get_by_role('link', name='О программе', exact=True).click()
        expect(about).to_have_url(url+'about/')
        expect(about.get_by_role('heading', name='Занятия по химии с «Элементариумом»')).to_be_visible()
        expect(about.get_by_role('heading', name='Как ребёнок работает на сайте')).to_be_visible()
        expect(about.get_by_role('heading', name='Фируз Абдуллаев', exact=True)).to_be_visible()
        videos=about.get_by_role('region',name='Лекции и интервью')
        expect(videos.locator('iframe')).to_have_count(3)
        expect(videos.get_by_role('link',name='Открыть в VK Видео')).to_have_count(3)
        for title,owner,video_id,original in [
            ('Пшеница, засуха, свет','-73339622','456239425','https://vkvideo.ru/live-73339622_456239425'),
            ('Как квантовая физика пересекается с биологией?','-35525391','456241081','https://vk.com/video-35525391_456241081'),
            ('Как книги по истории привели меня в биологию','-35525391','456241020','https://vk.com/video-35525391_456241020'),
        ]:
            card=videos.get_by_role('listitem').filter(has=about.get_by_role('heading',name=title,exact=True))
            expect(card.get_by_role('link',name='Открыть в VK Видео')).to_have_attribute('href',original)
            player=card.locator('iframe')
            expect(player).to_have_attribute('title',title)
            assert f'oid={owner}&id={video_id}&' in player.get_attribute('src') and 'autoplay=1' not in player.get_attribute('src')
            fullscreen=card.get_by_role('button',name='На весь экран')
            fullscreen.click()
            expect(card.get_by_role('button',name='Выйти из полноэкранного режима')).to_be_visible()
            assert card.locator('.video-screen').evaluate('(n) => document.fullscreenElement === n || n.classList.contains("is-expanded")')
            expect(player.content_frame.get_by_text('VK Video test frame')).to_be_visible()
            card.get_by_role('button',name='Выйти из полноэкранного режима').click()
            expect(fullscreen).to_be_focused()
        assert 'mailto:' not in about.content() and 'tel:' not in about.content()
        assert about.locator('body').evaluate('n=>n.scrollWidth')==390
        assert videos.bounding_box()['y']>about.locator('.about-reading').bounding_box()['y']
        about.set_viewport_size({'width':1280,'height':880})
        assert about.locator('.about-reading').bounding_box()['x']<videos.bounding_box()['x']
        assert about.locator('.about-reading').bounding_box()['y']==videos.bounding_box()['y']
        short=about.request.get(url+'about',max_redirects=0)
        assert short.status==308 and short.headers['location']==url+'about/'
        about.get_by_role('link', name='Открыть таблицу', exact=True).click()
        expect(about.locator('.element')).to_have_count(118)
        about.close()
        assert teacher.request.get(url+'api/teacher/reports').status==401
        assert teacher.request.get(url+'data/homework.json').status==401
        assert teacher.request.get(url+'api/teacher/reports',headers={'oai-authenticated-user-id':'spoof','oai-authenticated-user-email':'teacher@test.invalid'}).status==401
        def enter(page,role,pw):
            page.get_by_role('radio',name=role,exact=True).check()
            page.get_by_label('Индивидуальный пароль').fill(pw)
            page.get_by_role('button',name='Войти',exact=True).click()
        teacher.get_by_role('link',name='Войти',exact=True).click()
        enter(teacher,'Я учитель','wrong-pass')
        expect(teacher.get_by_text('Проверьте выбранную роль и пароль.')).to_be_visible()
        enter(teacher,'Я учитель','teacher-test-90')
        expect(teacher.get_by_role('heading',name='Кабинет учителя',exact=True)).to_be_visible()
        expect(teacher.get_by_text('Сдали: 0.')).to_be_visible()
        def create(name,password):
            teacher.get_by_label('Имя',exact=True).fill(name)
            teacher.get_by_label('Фамилия',exact=True).fill('Образцова')
            teacher.get_by_label('Пароль ученика',exact=True).fill(password)
            teacher.get_by_role('button',name='Создать аккаунт').click()
        create('Анна','test-student-65')
        expect(teacher.get_by_text('Аккаунт создан: Анна Образцова.')).to_be_visible()
        create('Ирина','test-student-65')
        expect(teacher.get_by_text('Этот пароль уже используется.',exact=False)).to_be_visible()
        homework = student.get_by_role('button', name='Домашняя работа', exact=True)
        homework.click()
        drawer = student.get_by_role('dialog', name='Домашняя работа', exact=True)
        expect(drawer.get_by_text(assignment['shortTitle'], exact=True)).to_be_visible()
        expect(drawer.get_by_role('link', name='Открыть ДЗ', exact=True)).to_have_count(0)
        expect(drawer.get_by_role('link', name='Войти', exact=True)).to_have_count(0)
        drawer.get_by_role('button', name='Закрыть домашнюю работу').click()
        expect(drawer).not_to_be_visible()
        assert student.url==url
        student.get_by_role('link',name='Войти',exact=True).click()
        enter(student,'Я учитель','test-student-65')
        expect(student.get_by_text('Проверьте выбранную роль и пароль.')).to_be_visible()
        enter(student,'Я ученик','test-student-65')
        expect(student.locator('[data-question="a1"]')).to_be_visible()
        assert student.evaluate("fetch('/api/teacher/reports').then(r=>r.status)")==403
        assert student.evaluate("fetch('/api/teacher/students').then(r=>r.status)")==403
        assert student.evaluate("(a)=>fetch('/api/student/submission',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({assignment:a})}).then(r=>r.status)",assignment['id'])==422
        def answer(page,q,index):
            box=page.locator('[data-question='+q['id']+']')
            box.get_by_role('radio').nth(index).check()
            box.get_by_role('button',name='Проверить',exact=False).click()
            expect(box.get_by_role('status')).to_contain_text('Верно.' if index==q['answer'] else 'Проверь ещё раз.')
        q=assignment['parts'][0]['questions'][0]
        answer(student,q,(q['answer']+1)%len(q['options']))
        new_device.get_by_role('link',name='Войти',exact=True).click()
        enter(new_device,'Я ученик','test-student-65')
        expect(new_device.locator('[data-question="a1"]').get_by_role('status')).to_contain_text('Проверь ещё раз.')
        for i,p in enumerate(assignment['parts']):
            for q in p['questions']:answer(new_device,q,q['answer'])
            if i+1<len(assignment['parts']):new_device.get_by_role('link',name='Следующая часть').click()
        new_device.locator('.lesson-bottom').get_by_role('link',name='Памятка и отчёт').click()
        new_device.get_by_role('button',name='Сдать ДЗ').click()
        expect(new_device.get_by_text('Работа сдана ',exact=False)).to_be_visible()
        teacher.get_by_role('button',name='Обновить',exact=True).click()
        expect(teacher.get_by_text('Сдали: 1.')).to_be_visible()
        expect(teacher.get_by_text('Анна Образцова ·',exact=False)).to_be_visible()
        report=teacher.evaluate("fetch('/api/teacher/reports').then(r=>r.json())")
        assert len(report['learners'])==1 and report['learners'][0]['retryCount']==1
        assert report['questions'][0]['id']=='a1' and report['questions'][0]['incorrect']==1
        assert report['questions'][0]['afterFeedback']==1
        new_device.get_by_role('link',name='Мой аккаунт').click()
        new_device.get_by_role('button',name='Выйти из аккаунта').click()
        expect(new_device.get_by_role('link',name='Войти',exact=True)).to_be_visible()
        assert new_device.evaluate("a=>fetch('/api/student/draft?assignment='+a).then(r=>r.status)",assignment['id'])==401
        browser.close()
    print('OK: public table, teacher-created account, role separation, cross-device draft, submission and teacher report')
finally:
    server.terminate()
    server.wait(timeout=10)
