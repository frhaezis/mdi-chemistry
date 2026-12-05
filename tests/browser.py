"""Repeatable browser checks on an isolated copy of the exact static build."""
import contextlib
import functools
import http.server
import json
import pathlib
import tempfile
import threading
import shutil
import os
from playwright.sync_api import sync_playwright, expect
from atlas_checks import check_atlas
from bond_checks import check_bonds

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'test-artifacts'

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

@contextlib.contextmanager
def serve(path):
    handler = functools.partial(QuietHandler, directory=path)
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown()
            thread.join()

def run(base, manifest):
    site = f'{base}/mdi-chemistry/'
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 1440, 'height': 980}, accept_downloads=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(f'{r.status}: {r.url}') if r.status >= 400 else None)
        page.goto(site)
        tiles = page.locator('#table-target .element')
        expect(tiles).to_have_count(118)
        heading = page.get_by_role('heading', name='Периодическая система химических элементов Д.И. Менделеева', exact=True)
        expect(heading).to_be_visible()
        expect(page.get_by_text('Д.И. Менделеева', exact=True)).to_be_visible()
        desk = page.locator('#table-target').bounding_box()
        assert desk['y'] < 245, f'Table starts too far down: {desk}'
        drawer_button = page.get_by_role('button', name='Домашняя работа', exact=True)
        drawer = page.get_by_role('dialog', name='Домашняя работа', exact=True)
        expect(drawer).not_to_be_visible()
        drawer_button.click()
        expect(drawer).to_be_visible()
        assert drawer.bounding_box()['x'] > 900
        assert page.locator('#table-target').bounding_box()['width'] == desk['width']
        page.screenshot(path=OUT/'homework-drawer.png')
        page.keyboard.press('Escape')
        expect(drawer).not_to_be_visible()
        expect(drawer_button).to_be_focused()
        page.get_by_role('link', name='Биология', exact=True).click()
        expect(page.get_by_role('heading', name='Биология', exact=True)).to_be_visible()
        page.screenshot(path=OUT/'biology.png')
        page.get_by_role('link', name='Физика', exact=True).click()
        expect(page.get_by_role('heading', name='Физика', exact=True)).to_be_visible()
        expect(page.locator('#view-physics').get_by_role('heading', name='Что перевесит?')).to_be_visible()
        page.screenshot(path=OUT/'physics.png')
        expect(page.get_by_role('link', name='Физика', exact=True)).to_have_attribute('aria-current', 'page')
        page.reload()
        expect(page.get_by_role('heading', name='Физика', exact=True)).to_be_visible()
        expect(drawer_button).not_to_be_visible()
        page.get_by_role('link', name='Химия', exact=True).click()
        expect(heading).to_be_visible()
        page.screenshot(path=OUT/'table.png', full_page=True)
        check_atlas(page, OUT)
        check_bonds(page, OUT)
        width = page.locator('.periodic').evaluate('(n) => n.offsetWidth')
        page.get_by_role('button', name='Уменьшить таблицу').click()
        assert page.locator('.periodic').evaluate('(n) => n.offsetWidth') < width
        expect(page.get_by_text('85%', exact=True)).to_be_visible()
        page.get_by_role('button', name='Увеличить таблицу').click()
        expect(page.get_by_text('100%', exact=True)).to_be_visible()
        page.get_by_role('button', name='Уменьшить таблицу').click()
        page.get_by_role('button', name='Вся таблица').click()
        expect(page.get_by_text('100%', exact=True)).to_be_visible()
        page.get_by_role('searchbox').fill('хлор')
        page.get_by_role('searchbox').press('Enter')
        dialog = page.get_by_role('dialog', name='Хлор')
        expect(dialog.get_by_text('Заряд ядра +17 · 17 протонов · 17 электронов')).to_be_visible()
        expect(dialog.get_by_role('button', name='Открыть полную диаграмму')).to_have_count(0)
        expect(dialog.locator('svg')).to_be_visible()
        expect(dialog.get_by_text('Уровни энергии', exact=True)).to_be_visible()
        expect(dialog.get_by_role('button', name='Занятые орбитали', exact=True)).to_have_count(0)
        expect(dialog.locator('.dialog-tabs button')).to_have_text(['Модель атома','Ядро','Электронная конфигурация'])
        dialog.get_by_role('button', name='Электронная конфигурация', exact=True).click()
        tools = dialog.get_by_role('group', name='Режим визуализации')
        expect(tools.get_by_role('button')).to_have_text(['Точечное облако','Карта плотности','Занятые орбитали','Сброс'])
        atom_canvas = dialog.locator('.cloud-panel canvas')
        expect(atom_canvas).to_be_visible()
        expect(atom_canvas).to_have_count(1)
        for mode in ['Точечное облако','Занятые орбитали','Карта плотности']:
            button=tools.get_by_role('button',name=mode,exact=True)
            button.click()
            expect(button).to_have_attribute('aria-pressed','true')
            before=atom_canvas.evaluate('c=>c.toDataURL()')
            atom_canvas.press('ArrowDown')
            page.wait_for_function("(before) => document.querySelector('.cloud-panel canvas').toDataURL() !== before", arg=before)
            tools.get_by_role('button',name='Сброс',exact=True).click()
            assert atom_canvas.evaluate('c=>c.toDataURL()') == before
            expect(button).to_have_attribute('aria-pressed','true')
        tools.get_by_role('button',name='Занятые орбитали',exact=True).click()
        before = atom_canvas.evaluate('c=>c.toDataURL()')
        dialog.get_by_role('button', name='Открыть внутренние слои', exact=True).click()
        assert atom_canvas.evaluate('c=>c.toDataURL()') != before
        before = atom_canvas.evaluate('c=>c.toDataURL()')
        dialog.get_by_role('button', name='Облака подуровня 1s').click()
        expect(tools.get_by_role('button', name='Занятые орбитали', exact=True)).to_have_attribute('aria-pressed','true')
        expect(atom_canvas).to_have_attribute('aria-label', 'Облака занятых орбиталей: Хлор. Выделен подуровень 1s.')
        assert atom_canvas.evaluate('c=>c.toDataURL()') != before
        dialog.get_by_role('button', name='До выбранного подуровня').click()
        expect(dialog.get_by_text('Других подуровней в этом режиме не показано.')).to_be_visible()
        dialog.get_by_role('button', name='Облака подуровня 3p').click()
        dialog.screenshot(path=OUT/'atom-cloud.png')
        tools.get_by_role('button',name='Точечное облако',exact=True).click()
        dialog.get_by_role('button', name='Модель атома', exact=True).click()
        expect(dialog.locator('svg')).to_be_visible()
        dialog.get_by_role('button', name='Ядро', exact=True).click()
        isotope = dialog.get_by_label('Изотоп', exact=True)
        expect(isotope).to_have_value('35')
        nucleus = dialog.get_by_role('img', name='Модель ядра Хлор-35. Протонов: 17. Нейтронов: 18.')
        expect(nucleus).to_be_visible()
        expect(dialog.get_by_text('75,8 %', exact=True)).to_be_visible()
        isotope.select_option('37')
        expect(dialog.get_by_role('img', name='Модель ядра Хлор-37. Протонов: 17. Нейтронов: 20.')).to_be_visible()
        expect(dialog.get_by_text('24,2 %', exact=True)).to_be_visible()
        nucleus_canvas=dialog.locator('.nucleus-model canvas')
        expect(dialog.get_by_role('slider')).to_have_count(0)
        before_rotation = nucleus_canvas.evaluate('n => n.toDataURL()')
        rect = nucleus_canvas.bounding_box()
        x, y = rect['x'] + rect['width']/2, rect['y'] + rect['height']/2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x, y - 42, steps=4)
        page.mouse.up()
        page.wait_for_function("(before) => document.querySelector('.nucleus-model canvas').toDataURL() !== before", arg=before_rotation)
        assert nucleus_canvas.evaluate('c => getComputedStyle(c).touchAction') == 'none'
        dialog.screenshot(path=OUT/'nucleus.png')
        expect(isotope.locator('option')).to_have_text(['Cl-35 · 75,8 %','Cl-37 · 24,2 %'])
        expect(isotope.locator('optgroup')).to_have_count(0)
        expect(dialog.locator('.nucleus-stats div').filter(has_text='Заряд ядра').locator('dd')).to_have_text('+17')
        expect(dialog.get_by_text('Относительная атомная масса элемента')).to_have_count(0)
        expect(dialog.get_by_text('Массовое число A')).to_be_visible()
        expect(dialog.get_by_text('Масса атома изотопа')).to_be_visible()
        dialog.get_by_role('button', name='Модель атома', exact=True).click()
        dialog.get_by_role('button', name='Электронная конфигурация', exact=True).click()
        expect(dialog.locator('.orbital-row')).to_have_count(5)
        expect(dialog.locator('.orbital-label sup')).to_have_text(['2','2','6','2','5'])
        steps = dialog.locator('.orbital-row').evaluate_all('(steps) => steps.map(s => {const r=s.getBoundingClientRect();return [r.x,r.y]})')
        assert all(b[0] > a[0] and b[1] < a[1] for a,b in zip(steps,steps[1:]))
        expect(dialog.locator('.orbital-row').nth(4).locator('.orbital-box')).to_have_text(['↑↓','↑↓','↑'])
        dialog.get_by_role('button', name='Облака подуровня 3p').click()
        expect(dialog.locator('.cloud-panel canvas')).to_be_visible()
        canvas = dialog.locator('.cloud-panel canvas')
        expect(dialog.get_by_role('button', name='Весь подуровень')).to_have_attribute('aria-pressed','true')
        expect(dialog.locator('.cloud-phases')).to_be_hidden()
        before = canvas.evaluate('c=>c.toDataURL()')
        dialog.get_by_role('button', name='pᵧ').click()
        expect(dialog.locator('.cloud-phases')).to_be_visible()
        assert canvas.evaluate('c=>c.toDataURL()') != before
        before = canvas.evaluate('c=>c.toDataURL()')
        rect = canvas.bounding_box()
        x, y = rect['x'] + rect['width']/2, rect['y'] + rect['height']/2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 54, y - 32, steps=4)
        page.mouse.up()
        page.wait_for_function("(before) => document.querySelector('.cloud-panel canvas').toDataURL() !== before", arg=before)
        before = canvas.evaluate('c=>c.toDataURL()')
        canvas.press('ArrowLeft')
        page.wait_for_function("(before) => document.querySelector('.cloud-panel canvas').toDataURL() !== before", arg=before)
        dialog.screenshot(path=OUT/'orbitals.png')
        page.keyboard.press('Escape')
        expect(dialog).not_to_be_visible()
        expect(page.get_by_role('searchbox')).to_be_focused()
        page.get_by_role('searchbox').fill('Na')
        page.get_by_role('searchbox').press('Enter')
        sodium = page.get_by_role('dialog', name='Натрий')
        sodium.get_by_role('button', name='Электронная конфигурация').click()
        sodium.get_by_role('button', name='Карта плотности').click()
        sodium_canvas = sodium.locator('.cloud-panel canvas')
        frames = set()
        for level, electrons in [(1, 2), (2, 2), (3, 1)]:
            sodium.get_by_role('button', name=f'Облака подуровня {level}s').click()
            expect(sodium.get_by_text(f'Сферическая форма. Радиальных узлов: {level-1}.')).to_be_visible()
            expect(sodium.locator('.cloud-info:not(.occupied-orbitals) .cloud-occupation')).to_contain_text(f'{electrons} электрон')
            frames.add(sodium_canvas.evaluate('c=>c.toDataURL()'))
        assert len(frames) == 3
        sodium.screenshot(path=OUT/'orbital-slice.png')
        sodium.get_by_text('Что такое фаза?', exact=True).click()
        expect(sodium.get_by_text('Чтобы получить плотность вероятности', exact=False)).to_be_visible()
        expect(sodium.get_by_text('Атлас орбиталей водорода', exact=True)).to_have_count(0)
        expect(sodium.get_by_text('пятно в центре 2s', exact=False)).to_be_visible()
        zoom = sodium.get_by_role('group', name='Масштаб облака')
        sodium.get_by_role('button', name='Облака подуровня 1s').click()
        before=sodium_canvas.evaluate('c=>c.toDataURL()')
        zoom.get_by_role('button',name='Общий масштаб').click()
        assert sodium_canvas.evaluate('c=>c.toDataURL()') != before
        before=sodium_canvas.evaluate('c=>c.toDataURL()')
        zoom.get_by_role('button',name='Увеличить облако').click()
        expect(zoom.get_by_role('status')).to_have_text('150%')
        assert sodium_canvas.evaluate('c=>c.toDataURL()') != before
        sodium.get_by_role('button', name='Облака подуровня 3s').click()
        expect(zoom.get_by_role('status')).to_have_text('150%')
        expect(zoom.get_by_role('button',name='Общий масштаб')).to_have_attribute('aria-pressed','true')
        sodium.get_by_role('button',name='Точечное облако').click()
        expect(zoom.get_by_role('status')).to_have_text('150%')
        sodium.get_by_role('button',name='Сброс',exact=True).click()
        expect(zoom.get_by_role('status')).to_have_text('100%')
        page.keyboard.press('Escape')

        page.get_by_role('searchbox').fill('кобальт')
        page.get_by_role('searchbox').press('Enter')
        cobalt = page.get_by_role('dialog', name='Кобальт')
        cobalt.get_by_role('button',name='Электронная конфигурация',exact=True).click()
        cobalt.get_by_role('button',name='Занятые орбитали',exact=True).click()
        cobalt.get_by_role('button', name='До выбранного подуровня').click()
        for focus, inner, absent in [('3s','2p⁶','3d⁷'), ('4s','3d⁷','4s²')]:
            cobalt.get_by_role('button',name=f'Облака подуровня {focus}').click()
            expect(cobalt.get_by_role('button',name='Занятые орбитали',exact=True)).to_have_attribute('aria-pressed','true')
            context = cobalt.get_by_text('Бледнее:',exact=False)
            expect(context).to_contain_text(inner)
            expect(context).not_to_contain_text(absent)
        cobalt.screenshot(path=OUT/'cobalt-occupied.png')
        page.keyboard.press('Escape')
        page.get_by_role('searchbox').fill('Og')
        page.get_by_role('searchbox').press('Enter')
        heavy = page.get_by_role('dialog', name='Оганесон')
        heavy.get_by_role('button', name='Ядро', exact=True).click()
        expect(heavy.get_by_label('Изотоп', exact=True)).to_have_count(0)
        expect(heavy.get_by_text('Для примера показан изотоп Og-294.')).to_be_visible()
        expect(heavy.get_by_text('Природная доля', exact=True)).to_have_count(0)
        expect(heavy.get_by_text('Для этого элемента в справочнике нет стандартных природных долей изотопов.')).to_be_visible()
        expect(heavy.get_by_role('img', name='Модель ядра Оганесон-294. Протонов: 118. Нейтронов: 176.')).to_be_visible()
        heavy.get_by_role('button', name='Модель атома', exact=True).click()
        heavy.get_by_role('button', name='Электронная конфигурация', exact=True).click()
        strip = heavy.locator('.orbit-scroll')
        assert strip.evaluate('(n) => n.scrollWidth > n.clientWidth')
        last_step = heavy.locator('.orbital-row').last
        last_step.click()
        expect(last_step).to_have_attribute('aria-pressed', 'true')
        assert strip.evaluate('(n) => n.scrollLeft > 0')
        for subshell, orbital_count in [('6d',5),('5f',7)]:
            heavy.get_by_role('button', name=f'Облака подуровня {subshell}').click()
            choices = heavy.locator('.cloud-info .chips button')
            expect(choices).to_have_count(orbital_count+1)
            canvas = heavy.locator('.cloud-panel canvas')
            before = canvas.evaluate('c=>c.toDataURL()')
            choices.last.click()
            assert canvas.evaluate('c=>c.toDataURL()') != before
        page.keyboard.press('Escape')
        page.get_by_role('button', name='Источники и модели').click()
        expect(page.get_by_role('dialog', name='Источники и модели')).to_be_visible()
        page.keyboard.press('Escape')

        drawer_button.click()
        drawer.get_by_role('link', name='Открыть ДЗ', exact=True).click()
        expect(drawer).not_to_be_visible()
        page.get_by_text('Таблица для заданий этой части').click()
        expect(page.locator('.task-table .element')).to_have_count(118)
        expect(page.locator('.task-table [data-symbol="Na"]')).to_have_class('element hit')
        page.get_by_role('button', name='C · 2p').click()
        expect(page.get_by_role('heading', name='Облака подуровня 2p')).to_be_visible()
        page.keyboard.press('Escape')
        first = page.locator('[data-question="a1"]')
        first.get_by_role('button', name='Проверить ответ').click()
        expect(first.get_by_role('status')).to_contain_text('Выбери один вариант')
        first.get_by_role('radio').nth(1).check()
        first.get_by_role('button', name='Проверить ответ').click()
        expect(first.get_by_role('status')).to_contain_text('Сопоставь подписи Z и Aᵣ')
        page.reload()
        expect(first.get_by_role('status')).to_contain_text('Проверь ещё раз')
        assignment = manifest['assignments'][0]
        for i, part in enumerate(assignment['parts']):
            for q in part['questions']:
                card = page.locator(f'[data-question="{q["id"]}"]')
                if q.get('figure'):
                    card.get_by_role('button', name='Открыть схему').click()
                    expect(card.get_by_text(q['figure']['note'])).to_be_visible()
                card.get_by_role('radio').nth(q['answer']).check()
                card.get_by_role('button', name='Проверить', exact=False).click()
                expect(card.get_by_role('status')).to_contain_text('Верно.')
            if i+1 < len(assignment['parts']):
                page.get_by_role('link', name='Следующая часть').click()
        page.locator('.lesson-bottom').get_by_role('link', name='Памятка и отчёт').click()
        expect(page.get_by_role('heading', name='Работа пройдена')).to_be_visible()
        with page.expect_download() as downloaded:
            page.get_by_role('button', name='Скачать отчёт (.txt)').click()
        report = pathlib.Path(downloaded.value.path()).read_text('utf-8-sig')
        assert 'Зачтено заданий: 9 из 9.' in report
        assert 'верно после подсказки, попыток: 2' in report
        assert 'Что не проверялось:' in report and 'Изотопный состав' in report
        (OUT/'example-report.txt').write_text(report)
        drawer_button.click()
        drawer.get_by_role('link', name='Открыть архив', exact=True).click()
        expect(page.get_by_text('Это первая работа.', exact=False)).to_be_visible()
        teacher = page.get_by_role('button', name='Я учитель')
        student = page.get_by_role('button', name='Я ученик')
        expect(student).to_have_attribute('aria-pressed', 'true')
        expect(page.get_by_role('heading', name='Сводка для подготовки ДЗ')).to_have_count(0)
        teacher.click()
        expect(teacher).to_have_attribute('aria-pressed', 'true')
        expect(page.get_by_role('heading', name='Вход для учителя')).to_be_visible()
        pin = page.get_by_label('ПИН-код учителя')
        pin.fill('99999')
        page.get_by_role('button', name='Войти', exact=True).click()
        expect(page.get_by_role('status').filter(has_text='Неверный ПИН-код')).to_be_visible()
        expect(page.get_by_role('heading', name='Кабинет учителя')).to_have_count(0)
        pin.fill('00000')
        pin.press('Enter')
        expect(page.get_by_role('heading', name='Кабинет учителя')).to_be_visible()
        expect(page.get_by_role('heading', name='Сводка для подготовки ДЗ')).to_be_visible()
        page.reload()
        expect(page.get_by_role('heading', name='Кабинет учителя')).to_be_visible()
        page.get_by_role('button', name='Выйти из кабинета').click()
        expect(page.get_by_role('heading', name='Архив домашних работ')).to_be_visible()
        teacher.click()
        expect(page.get_by_role('heading', name='Вход для учителя')).to_be_visible()
        pin.fill('00000')
        pin.press('Enter')
        page.get_by_role('link', name='Открыть в режиме ученика').click()
        expect(page.get_by_role('heading', name='Работа пройдена')).to_be_visible()
        drawer_button.click()
        drawer.get_by_role('link', name='Открыть архив', exact=True).click()
        second = json.loads(json.dumps(assignment))
        second.update(id='atom-02', number='02', title='Проверка смены задания')
        manifest['current']='atom-02'
        manifest['assignments'].append(second)
        (TEST_SITE/'data/homework.json').write_text(json.dumps(manifest,ensure_ascii=False))
        page.reload()
        expect(page.get_by_role('heading', name='Проверка смены задания', exact=True)).to_be_visible()
        previous = page.locator('.archive-item').filter(has_text=assignment['title']).first
        expect(previous).to_contain_text('9 из 9')
        previous.get_by_role('link', name='Открыть задания').click()
        expect(page.get_by_text('АРХИВНАЯ РАБОТА / 01', exact=False)).to_be_visible()
        expect(page.get_by_role('heading', name='Работа пройдена')).to_be_visible()
        assert not errors, errors
        browser.close()

OUT.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as scratch:
    TEST_SITE=pathlib.Path(scratch)/'mdi-chemistry'
    shutil.copytree(ROOT/'dist', TEST_SITE)
    coursework=ROOT/'site/data/homework.json'
    shutil.copyfile(coursework,TEST_SITE/'data/homework.json')
    (TEST_SITE/'data/service.json').write_text('{"mode":"local"}')
    manifest=json.loads(coursework.read_text())
    with serve(scratch) as root:
        run(root, manifest)
print('OK: 118 elements, zoom/search, models and cloud selection, retries and local storage, nine answers, report download, role switching and PIN, archive rollover')
