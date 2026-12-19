"""Run against the isolated Pages build. No live accounts are used."""
import json, os, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

task = json.loads(Path('reports/worker/metabolism.json').read_text())
key = task['id']
questions = [q for part in task['parts'] for q in part['questions']]
assert len(questions) == len({q['id'] for q in questions}) == 10
assert sum(part['minutes'] for part in task['parts']) == 20
assert all(0 <= q['answer'] < len(q['options']) for q in questions)
server = subprocess.Popen(['node', 'reports/test-server.mjs', '--pages'], stdout=subprocess.PIPE, text=True)
url = server.stdout.readline().strip()
errors = []


def cookies(p):
    return {'Cookie': '; '.join(c['name']+'='+c['value'] for c in p.context.cookies())}


def post(p, path, **data):
    return p.request.post(url+'api/'+path, data=data, headers={'Origin': url.rstrip('/'), **cookies(p)})


def get(p, path):
    return p.request.get(url+'api/'+path, headers=cookies(p))


def login(browser, role, password, width, height):
    p = browser.new_page(viewport=dict(width=width, height=height))
    p.set_default_timeout(7000)
    p.on('pageerror', lambda e: errors.append(str(e)))
    assert post(p, 'auth/login', role=role, password=password).ok
    return p


def check_page(p, name):
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    if os.getenv('BIO_SCREENSHOTS'):
        p.screenshot(path='/tmp/biology-'+name+'.png')


def closed(p):
    assert 'biologyHomework' not in get(p, 'session').json()
    assert key not in get(p, 'journal').text()
    for path in ('student/draft', 'student/submission'):
        assert get(p, path+'?assignment='+key).status in (403, 404)
        assert post(p, path, assignment=key).status in (403, 404)
    # Direct entry must load the session again, even if the previous URL had this hash.
    p.goto('about:blank')
    p.goto(url+'#biology/homework/1')
    p.wait_for_function("!location.hash.startsWith('#biology/homework')")
    expect(p.locator('#view-homework')).to_be_hidden()
    assert task['title'] not in p.locator('body').text_content()


def run(browser):
    teacher = login(browser, 'teacher', 'teacher-test-90', 1440, 900)
    teacher.goto(url+'#teacher')
    teacher.locator('#view-teacher .bio-assignment').click()
    preview = teacher.locator('#view-homework')
    expect(preview.locator('h1')).to_have_text(task['title'])
    expect(preview.locator('form,.table-details')).to_have_count(0)
    check_page(teacher, 'teacher')
    for i, part in enumerate(task['parts']):
        preview.locator('.home-side .route-link').nth(i).click()
        for q in part['questions']:
            card = preview.locator('[data-question="'+q['id']+'"]')
            card.locator('summary').click()
            expect(card).to_contain_text(q['options'][q['answer']])
            expect(card).to_contain_text(q['explain'])
    preview.get_by_text('К биологии').click()
    expect(teacher.locator('#biology-explorer .ex-heading')).to_be_visible()
    if os.getenv('BIO_SCREENSHOTS'):
        teacher.wait_for_timeout(1200)
    check_page(teacher, 'nav')
    teacher.get_by_role('link', name='Домашняя работа по биологии').click()
    expect(preview.locator('h1')).to_be_visible()

    for name, subject in [('Анна', 'biology'), ('Борис', 'chemistry')]:
        assert post(teacher, 'teacher/students', firstName=name, lastName='Тест', subjects=[subject], password=name+'-student-23').ok
    pupils = {s['firstName']: s['id'] for s in get(teacher, 'teacher/students').json()['students']}
    student = login(browser, 'student', 'Анна-student-23', 1024, 768)
    other = login(browser, 'student', 'Борис-student-23', 1440, 900)
    assert post(teacher, 'teacher/students/access', id=pupils['Борис'], subjects=['chemistry'], lesson='chemistry-table').ok
    closed(other)
    closed(student)
    expect(student.locator('#biology-explorer .ex-heading')).to_be_visible()
    uid = pupils['Анна']

    def jobs():
        return get(teacher, 'teacher/jobs?id='+uid).json()['jobs']

    def toggle(opened):
        if teacher.url.endswith('#teacher'):
            teacher.reload()
        else:
            teacher.goto(url+'#teacher')
        teacher.get_by_text('Анна Тест', exact=True).click()
        form = teacher.locator('.job-card:visible').filter(has_text=task['title'])
        form.locator('[type=checkbox]').set_checked(opened)
        if opened:
            form.locator('[type=date]').fill('2027-01-21')
        form.get_by_text('Сохранить ДЗ').click()
        expect(form.locator('.job-badge')).to_have_text('Открыто' if opened else 'Закрыто')

    assert post(teacher, 'teacher/students/access', id=uid, subjects=['biology'], sections={'biology': ['homework']}).ok
    assert len(jobs()) == 1 and not jobs()[0]['open']
    closed(student)
    toggle(True)
    closed(other)
    public = get(student, 'session').json()['biologyHomework']
    assert public['due'] == '2027-01-21' and 'memo' not in public
    for part in public['parts']:
        for q in part['questions']:
            assert not {'answer', 'explain', 'hint', 'evidence'}.intersection(q)
    assert get(student, 'journal').json()['jobs'][0]['subject'] == 'biology'
    chem = json.loads(Path('site/data/homework.json').read_text())['current']
    assert get(student, 'student/draft?assignment='+chem).status in (403, 404)
    assert post(student, 'student/submission', assignment=key).status == 422
    student.reload()
    student.locator('.bio-assignment').click()
    view = student.locator('#view-homework')
    expect(view.locator('h1')).to_have_text(task['title'])
    expect(view.locator('.table-details')).to_have_count(0)
    check_page(student, 'tablet')
    for i, part in enumerate(task['parts']):
        if i:
            view.locator('.home-side .route-link').nth(i).click()
        for q in part['questions']:
            card = view.locator('[data-question="'+q['id']+'"]')
            if q == questions[0]:
                card.locator('input').nth(0).check()
                card.locator('button').click()
                expect(card.locator('.feedback')).to_contain_text(q['hint'])
                student.reload()
                expect(card.locator('.feedback')).to_contain_text(q['hint'])
                assert 'memo' not in get(student, 'student/draft?assignment='+key).json()
            card.locator('input').nth(q['answer']).check()
            card.locator('button').click()
            expect(card.locator('.feedback.ok')).to_contain_text(q['explain'])
    view.locator('.home-side .route-link').last.click()
    expect(view).to_contain_text(task['memo'][0])
    view.get_by_text('Сдать ДЗ', exact=True).click()
    expect(view).to_contain_text('Работа сдана')
    job = jobs()[0]
    assert job['first'] == 9 and job['done'] == 10 and job['submittedAt']
    review = get(teacher, 'teacher/review?id='+uid+'&job='+key).json()['questions'][0]
    assert [r['correct'] for r in review['rows']] == [False, True]
    assert post(teacher, 'teacher/review', id=uid, job=key, question=questions[0]['id'], previous='', text='Повтори строение митохондрии.').ok
    student.goto(url+'#biology/homework/1')
    expect(view.locator('.question').first).to_contain_text('Повтори строение митохондрии.')
    teacher.locator('#report-assignment').select_option(key)
    expect(teacher.locator('.report-topic-list')).to_contain_text(questions[0]['options'][0])
    toggle(False)
    view.locator('.home-side .route-link').nth(1).click()
    expect(view).to_contain_text('Работа не найдена.')
    closed(student)
    assert jobs()[0]['done'] == 10
    assert not errors, errors


try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])
        run(browser)
        browser.close()
    print('OK: teacher preview, private assignment, server feedback, resume, submission, review and re-closing')
finally:
    server.terminate()
    server.wait()
