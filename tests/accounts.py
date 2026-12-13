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
from discovery_checks import check_discoveries
ROOT=Path(__file__).resolve().parents[1]
assignment=json.loads((ROOT/'site/data/homework.json').read_text())['assignments'][0]
draft=(json.loads(Path(os.environ['TEST_HOMEWORK_DRAFT']).read_text()) if os.environ.get('TEST_HOMEWORK_DRAFT')
       else dict(assignment,id='bond-02',number='02',title='Тестовый черновик'))
server=subprocess.Popen(['node',str(ROOT/'reports/test-server.mjs'), *sys.argv[1:]],stdout=subprocess.PIPE,text=True,env=dict(os.environ,TEST_HOMEWORK_DRAFT_JSON=json.dumps(draft,ensure_ascii=False)))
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
            expect(p.get_by_role('button',name='Войти',exact=True)).to_be_visible()
            expect(p.locator('.element')).to_have_count(0)
        for path in ['chemistry-library.js','chemistry-discoveries.js','chemistry-names.js','chemistry-silver.js','chemistry-electron-transfer.js','physics-inverse.js','discovery.js','chemistry-lab.js','data/elements.json','data/biology-atlas.js','physics/carousel/v2/index.html',
                     'art/cell-atlas.webp','physics/carousel/v2/cosmos/dawn.webp','about/','app.js']:
            assert student.request.get(url+path).status==401, path
        def signed_headers(page):
            return {'Cookie':'; '.join(c['name']+'='+c['value'] for c in page.context.cookies())}
        def unlock_teacher(page):
            response=page.request.post(url+'api/auth/login',headers={'Origin':url.rstrip('/')},
                                       data={'role':'teacher','password':'teacher-test-90'})
            assert response.ok
        game_page=browser.new_page(viewport={'width':1366,'height':900})
        unlock_teacher(game_page)
        game_page.goto(url)
        check_atlas(game_page)
        check_bonds(game_page)
        check_explorers(game_page)
        check_games(game_page)
        check_discoveries(game_page, url)
        game_page.close()
        mobile_search = browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        unlock_teacher(mobile_search)
        mobile_search.goto(url)
        check_mobile_substance_search(mobile_search)
        mobile_search.goto(url)
        check_mobile_explorers(mobile_search)
        mobile_search.close()
        about = browser.new_page(viewport={'width':390,'height':844})
        about.route('https://vkvideo.ru/video_ext.php?*',lambda route: route.fulfill(
            status=200,content_type='text/html',body='<p>VK Video test frame</p>'))
        unlock_teacher(about)
        about.goto(url)
        about.get_by_role('link', name='О программе', exact=True).click()
        expect(about).to_have_url(url+'about/')
        expect(about.get_by_role('heading', name='Занятия по химии в science_sicktion')).to_be_visible()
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
        short=about.request.get(url+'about',max_redirects=0,headers=signed_headers(about))
        assert short.status==308 and short.headers['location'].endswith('/about/'), (short.status, short.headers)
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
        enter(teacher,'Я учитель','wrong-pass')
        expect(teacher.get_by_text('Проверьте выбранную роль и пароль.')).to_be_visible()
        enter(teacher,'Я учитель','teacher-test-90')
        expect(teacher.get_by_role('heading',name='Кабинет учителя',exact=True)).to_be_visible()
        expect(teacher.get_by_text('Сдали: 0.')).to_be_visible()
        student_calls=[]
        teacher.on('request',lambda r:student_calls.append(r.url) if '/api/student/' in r.url else None)
        teacher.goto(url+'#chemistry')
        teacher.locator('#homework-open').click()
        teacher.locator('#homework-drawer').get_by_text('Посмотреть задания').click()
        preview=teacher.locator('#view-homework')
        expect(preview.get_by_text('ПРОСМОТР УЧИТЕЛЯ')).to_be_visible()
        for index,part in enumerate(assignment['parts']):
            preview.locator('.route-link').nth(index).click()
            expect(preview.get_by_role('heading',name=part['title'],exact=True)).to_be_visible()
            expect(preview.locator('form')).to_have_count(0)
            for q in part['questions']:
                card=preview.locator('[data-question="'+q['id']+'"]')
                expect(card).to_contain_text(q['prompt'])
                card.locator('.preview-key summary').click()
                expect(card.locator('.preview-key p').first).to_contain_text(q['options'][q['answer']])
        preview.locator('.route-link').last.click()
        expect(preview.get_by_role('heading',name='Памятка',exact=True)).to_be_visible()
        expect(preview.get_by_text('Сдать ДЗ')).to_have_count(0)
        preview.get_by_text('В кабинет учителя').click()
        teacher.locator('.teacher-current').get_by_text('Посмотреть задания').click()
        expect(preview.locator('.question').first).to_be_visible()
        preview.get_by_text('В кабинет учителя').click()
        expect(teacher.get_by_text('Сдали: 0.')).to_be_visible()
        teacher.locator('#view-teacher .teacher-draft').click()
        expect(preview.get_by_text(draft['title'],exact=True)).to_be_visible()
        for index,part in enumerate(draft['parts']):
            preview.locator('.route-link').nth(index).click()
            for q in part['questions']:
                card=preview.locator('[data-question="'+q['id']+'"]')
                expect(card).to_contain_text(q['prompt'])
                card.locator('.preview-key summary').click()
                expect(card.locator('.preview-key p').first).to_contain_text(q['options'][q['answer']])
        teacher.locator('#homework-open').click()
        teacher.locator('#homework-drawer .teacher-draft').click()
        expect(preview.locator('.question').first).to_be_visible()
        preview.get_by_text('В кабинет учителя').click()
        assert not student_calls
        teacher.get_by_text('Добавить ученика',exact=True).click()
        def create(name,password):
            teacher.get_by_label('Имя',exact=True).fill(name)
            teacher.get_by_label('Фамилия',exact=True).fill('Образцова')
            teacher.get_by_label('Пароль ученика',exact=True).fill(password)
            teacher.get_by_role('button',name='Создать аккаунт').click()
        create('Анна','test-student-65')
        expect(teacher.get_by_text('Аккаунт создан: Анна Образцова.')).to_be_visible()
        create('Ирина','test-student-65')
        expect(teacher.get_by_text('Этот пароль уже используется.',exact=False)).to_be_visible()
        teacher.get_by_text('Анна Образцова',exact=True).click()
        teacher.get_by_role('group',name='Предметы · Анна Образцова').get_by_label('Биология').check()
        teacher.locator('.access-panel > summary').filter(has_text='Химия').first.click()
        teacher.get_by_role('button',name='Только таблица').click()
        teacher.get_by_role('button',name='Сохранить доступ').click()
        expect(teacher.locator('.student-row').filter(has_text='Анна')).to_contain_text('Таблица, вещества и ДЗ')
        teacher.get_by_text('Анна Образцова',exact=True).click()
        student.goto(url+'#homework')
        enter(student,'Я учитель','test-student-65')
        expect(student.get_by_text('Проверьте выбранную роль и пароль.')).to_be_visible()
        enter(student,'Я ученик','test-student-65')
        expect(student.locator('[data-question="a1"]')).to_be_visible()
        student.locator('#view-homework details').first.locator('summary').click()
        expect(student.locator('#view-homework .element[data-symbol="C"]')).to_be_visible()
        assert student.request.get(url+'api/teacher/homework-draft',headers=signed_headers(student)).status==403
        assert 'bond-02' not in student.request.get(url+'data/homework.json',headers=signed_headers(student)).text()
        student.goto(url+'#homework/bond-02/1')
        expect(student.get_by_text('Работа недоступна.',exact=True)).to_be_visible()
        expect(student.locator('.teacher-draft')).to_have_count(0)
        student.goto(url+'#chemistry/ege')
        expect(student).to_have_url(url+'#table')
        expect(student.locator('#table-target .element[data-symbol]')).to_have_count(118)
        expect(student.locator('[data-game], .chemistry-study-actions')).to_have_count(0)
        expect(student.locator('nav .subject-locked')).to_have_text(['Биология','Физика'])
        for path in ['data/biology-atlas.js','chemistry-lab.js','chemistry-lab-reactions.js','data/chemistry-ege-guide.json','api/chemistry/ege-progress','api/chemistry/investigations','lab-games.js']:
            assert student.request.get(url+path,headers=signed_headers(student)).status==403,path
        student.goto(url+'#chemistry/lab')
        expect(student).to_have_url(url+'#table')
        student.locator('#table-target .element[data-symbol="C"]').click()
        dialog=student.locator('#element-dialog')
        dialog.get_by_role('combobox').fill('CO')
        dialog.get_by_role('option').first.click()
        card=student.locator('.bond-dialog')
        card.get_by_role('button',name='Сравнить',exact=True).click()
        card.locator('.substance-compare-picker input').fill('H₂SO₄')
        card.get_by_role('button',name='Серная кислота H₂SO₄',exact=True).click()
        expect(card.locator('.substance-card')).to_have_count(2)
        expect(student.locator('a[href^="#chemistry/lab"]')).to_have_count(0)
        student.keyboard.press('Escape')
        student.keyboard.press('Escape')
        student.locator('#homework-open').click()
        student.get_by_role('link',name='Открыть ДЗ',exact=True).click()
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
        new_device.goto(url+'#homework')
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
        expect(new_device.get_by_role('button',name='Войти',exact=True)).to_be_visible()
        assert new_device.evaluate("a=>fetch('/api/student/draft?assignment='+a).then(r=>r.status)",assignment['id'])==401
        teacher.reload()
        teacher.get_by_text('Анна Образцова',exact=True).click()
        for title in ['Химия','Биология']:
            panel=teacher.locator('.access-panel').filter(has_text=title).first
            panel.locator('summary').first.click()
            panel.get_by_role('button',name='Открыть все').click()
        expect(teacher.get_by_role('group',name='Предметы · Анна Образцова').get_by_label('Биология')).to_be_checked()
        teacher.get_by_role('button',name='Сохранить доступ').click()
        expect(teacher.locator('.student-row').filter(has_text='Анна')).to_contain_text('Химия · Биология')
        teacher.get_by_text('Добавить ученика',exact=True).click()
        create('Борис','bio-student-65')
        expect(teacher.get_by_text('Аккаунт создан: Борис Образцова.')).to_be_visible()
        expect(teacher.get_by_role('heading',name='Ученики',exact=True)).to_be_visible()
        expect(teacher.locator('.student-row').filter(has_text='Борис Образцова')).to_contain_text('Химия')
        roster=teacher.get_by_text('Борис Образцова',exact=True)
        roster.click()
        access=teacher.get_by_role('group',name='Предметы · Борис Образцова')
        access.get_by_role('checkbox',name='Химия').uncheck()
        access.get_by_role('checkbox',name='Биология').check()
        access.locator('..').get_by_role('button',name='Сохранить доступ').click()
        expect(teacher.get_by_text('Доступ обновлён.')).to_be_visible()
        expect(teacher.locator('.student-row').filter(has_text='Борис Образцова')).to_contain_text('Биология')
        def check_subjects(page, locked, shot):
            nav=page.locator('.top-inner nav')
            expect(nav.locator('a,button')).to_have_text(['Химия','Биология','Физика'])
            expect(nav.locator('button:disabled')).to_have_text(locked)
            expect(nav.locator('a[href]')).to_have_count(3-len(locked))
            for width in [320,390,1440]:
                page.set_viewport_size({'width':width,'height':860})
                assert nav.evaluate('e=>new Set([...e.children].map(c=>c.offsetTop)).size===1 && e.scrollWidth<=e.clientWidth+1')
                if width==390:
                    page.locator('.top').screenshot(path='/tmp/'+shot+'.png')
            for name in locked:
                control=nav.get_by_role('button',name=name,exact=True)
                before=page.url
                control.evaluate('e=>e.click()')
                assert page.url==before
        bio=browser.new_page()
        bio.goto(url+'#physics')
        enter(bio,'Я ученик','bio-student-65')
        expect(bio.locator('#biology-explorer .ex-heading')).to_be_visible()
        assert bio.url.endswith('#biology')
        check_subjects(bio,['Химия','Физика'],'biology-only')
        bio.goto(url+'#chemistry/ege')
        expect(bio).to_have_url(url+'#biology')
        assert bio.locator('nav[data-nav], [data-nav="physics"], [data-nav="table"]').count()==0
        assert bio.request.get(url+'data/physics-atlas.js',headers=signed_headers(bio)).status==403
        assert bio.request.get(url+'physics/carousel/v2/cosmos/dawn.webp',headers=signed_headers(bio)).status==403
        for asset in ['chemistry-library.js','chemistry-discoveries.js','chemistry-names.js','chemistry-silver.js','chemistry-electron-transfer.js','physics-inverse.js','chemistry-lab.js','chemistry-elements.js','physics-history-a.js']:
            assert bio.request.get(url+asset,headers=signed_headers(bio)).status==403
        assert bio.request.get(url+'data/elements.json',headers=signed_headers(bio)).status==403
        assert bio.request.get(url+'data/homework.json',headers=signed_headers(bio)).status==403
        assert bio.request.get(url+'data/biology-atlas.js',headers=signed_headers(bio)).ok
        for subject in ['biology','chemistry','physics']:
            expected=200 if subject=='biology' else 403
            for suffix in ['topics','lessons','workshop']:
                response=bio.request.get(url+f'data/{subject}-ege-{suffix}.json',headers=signed_headers(bio))
                assert response.status==expected
            assert bio.request.get(url+f'api/{subject}/ege-progress',headers=signed_headers(bio)).status==expected
            assert bio.request.get(url+f'api/{subject}/investigations',headers=signed_headers(bio)).status==expected
        assert bio.request.get(url+'art/animal-cell-cutaway.webp',headers=signed_headers(bio)).headers['cache-control']=='private, no-store'
        bio.reload()
        expect(bio.locator('#biology-explorer .ex-heading')).to_be_visible()
        access.get_by_role('checkbox',name='Химия').check()
        access.locator('..').get_by_role('button',name='Сохранить доступ').click()
        expect(teacher.get_by_text('Доступ обновлён.')).to_be_visible()
        bio.reload()
        expect(bio.get_by_role('link',name='Химия',exact=True)).to_be_visible()
        check_subjects(bio,['Физика'],'biology-chemistry')
        bio.goto(url+'#physics/ege')
        expect(bio).to_have_url(url+'#table')
        bio.get_by_role('link',name='Биология',exact=True).click()
        expect(bio.locator('#biology-explorer .ex-heading')).to_be_visible()
        assert bio.request.get(url+'data/elements.json',headers=signed_headers(bio)).ok
        assert bio.request.get(url+'data/physics-atlas.js',headers=signed_headers(bio)).status==403
        browser.close()
    print('OK: private site, subject permissions, persistent session, cross-device draft, submission and teacher report')
finally:
    server.terminate()
    server.wait(timeout=10)
