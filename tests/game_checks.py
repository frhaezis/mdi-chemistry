"""Browser checks for public subject routes and all three mini-games."""
import re
from playwright.sync_api import expect


def check_games(page):
    dialog = page.get_by_role('dialog')
    for subject, nav, launch_name, title in [
        ('chemistry', 'Химия', 'Мини-игра Угадай элемент', 'Угадай элемент'),
        ('biology', 'Биология', 'Определить структуру по функции →', 'Кто работает в клетке?'),
        ('physics', 'Физика', 'Начать игру', 'Что перевесит?'),
    ]:
        page.get_by_role('link', name=nav, exact=True).click()
        expect(page.locator('body')).to_have_attribute('data-subject', subject)
        if subject == 'biology':
            page.locator('[data-bio-tab=studio]').click()
            expect(page.locator('.bc-stage')).to_be_visible()
        if subject == 'physics':
            art = page.locator('#view-' + subject + ' .lab-plate img')
            expect(art).to_be_visible()
            assert art.evaluate('(node) => node.complete && node.naturalWidth > 0')
        launcher = page.get_by_role('button', name=launch_name, exact=True)
        launcher.click()
        expect(dialog.get_by_role('heading', name=title, exact=True)).to_be_visible()
        expect(dialog.get_by_text('Раунд 1 из 6')).to_be_visible()
        score = 0
        for position in range(6):
            options = dialog.locator('.game-option')
            expect(options).to_have_count(3 if subject == 'physics' else 4)
            if subject == 'physics':
                diagram = dialog.locator('.game-visual svg')
                lm, ld, rm, rd = map(int, re.findall(r'\d+', diagram.get_attribute('aria-label')))
                expected = 'Слева' if lm*ld > rm*rd else 'Справа' if lm*ld < rm*rd else 'Равновесие'
                dialog.get_by_role('button', name=expected, exact=True).click()
                expect(dialog.locator('.lever-arm')).to_be_visible()
                expect(dialog.locator('.game-visual')).to_have_class(re.compile('is-revealed'))
            else:
                options.first.click()
            status = dialog.get_by_role('status')
            expect(status).to_contain_text(re.compile('^(Верно!|Не совсем\\.)'))
            if status.inner_text().startswith('Верно!'):
                score += 1
            expect(dialog.get_by_text(f'Счёт: {score}')).to_be_visible()
            expect(dialog.locator('[data-mark="correct"]')).to_have_count(1)
            if subject == 'biology':
                expect(dialog.locator('.game-cell-pin')).to_be_visible()
            if position == 5:
                dialog.get_by_role('button', name='Показать результат').click()
            else:
                dialog.get_by_role('button', name='Следующий раунд').click()
        if subject == 'physics':
            assert score == 6
        expect(dialog.get_by_text(f'{score} / 6', exact=True)).to_be_visible()
        dialog.get_by_role('button', name='Сыграть ещё раз').click()
        expect(dialog.get_by_text('Раунд 1 из 6')).to_be_visible()
        expect(dialog.get_by_text('Счёт: 0')).to_be_visible()
        page.keyboard.press('Escape')
        expect(dialog).not_to_be_visible()
        expect(launcher).to_be_focused()

    page.set_viewport_size({'width': 390, 'height': 820})
    for nav in ('Биология', 'Физика'):
        page.get_by_role('link', name=nav, exact=True).click()
        heading = page.get_by_role('heading', name=nav, exact=True)
        expect(heading).to_have_class('subject-heading-hidden')
        logo = page.get_by_role('img', name='science_sicktion', exact=True)
        expect(logo).to_have_attribute('src', 'art/brand/' + ('biology' if nav == 'Биология' else 'physics') + '.webp')
        logo.evaluate('n => n.decode()')
        assert page.locator('body').evaluate('(node) => node.scrollWidth') == 390
        page.locator('[data-game=biology]' if nav=='Биология' else '[data-game=physics]').click()
        expect(dialog.locator('.game-option').last).to_be_visible()
        assert dialog.evaluate('(node) => node.scrollWidth === node.clientWidth')
        page.keyboard.press('Escape')
