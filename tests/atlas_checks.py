"""Browser assertions for the chemistry atlas, including its filtered views."""
from playwright.sync_api import expect


def check_atlas(page, screenshots=None):
    table = page.locator('.periodic-atlas')
    choices = table.get_by_role('group', name='Режим просмотра таблицы')
    oxygen = table.locator('[data-symbol="O"]')
    helium = table.locator('[data-symbol="He"]')
    lutetium = table.locator('[data-symbol="Lu"]')
    expect(table).to_have_attribute('data-view', 'groups')
    expect(helium).to_have_attribute('data-view-key', '18')
    chalcogens = table.get_by_role('button', name='16 Халькогены')
    chalcogens.click()
    expect(chalcogens).to_have_attribute('aria-pressed', 'true')
    expect(table.locator('.element.hit')).to_have_count(6)
    expect(oxygen).to_have_class('element hit')
    chalcogens.click()
    expect(table.locator('.element.hit')).to_have_count(0)
    if screenshots:
        page.evaluate('window.scrollTo(0,0)')
        page.screenshot(path=screenshots/'atlas-groups.png', full_page=True)
    for name, mode, oxygen_tag in [
        ('s / p / d / f', 'blocks', 'p'),
        ('Классы', 'classes', 'nonmetal'),
        ('Периоды', 'periods', '2'),
    ]:
        choices.get_by_role('button', name=name, exact=True).click()
        expect(table).to_have_attribute('data-view', mode)
        expect(oxygen).to_have_attribute('data-view-key', oxygen_tag)
        expect(table.locator('.element')).to_have_count(118)
        if mode == 'blocks':
            expect(helium).to_have_attribute('data-view-key', 's')
            expect(lutetium).to_have_attribute('data-view-key', 'd')
            assert lutetium.evaluate('(n) => n.style.gridColumn') == '4'
            table.get_by_role('button', name='f f-блок').click()
            expect(table.locator('.element.hit')).to_have_count(28)
            table.get_by_role('button', name='f f-блок').click()
        elif mode == 'periods':
            assert lutetium.evaluate('(n) => n.style.gridRow') == '9'
            table.get_by_role('button', name='6 Период 6').click()
            expect(table.locator('.element.hit')).to_have_count(32)
            table.get_by_role('button', name='6 Период 6').click()
        if screenshots:
            page.evaluate('window.scrollTo(0,0)')
            page.screenshot(path=screenshots/f'atlas-{mode}.png', full_page=True)
    page.reload()
    expect(table).to_have_attribute('data-view', 'periods')
    desktop = page.viewport_size
    page.set_viewport_size({'width': 390, 'height': 820})
    choices.get_by_role('button', name='Группы', exact=True).click()
    expect(table).to_have_attribute('data-view', 'groups')
    assert page.locator('body').evaluate('(n) => n.scrollWidth') == 390
    assert table.locator('.table-scroll').evaluate('(n) => n.scrollWidth > n.clientWidth')
    if desktop:
        page.set_viewport_size(desktop)
