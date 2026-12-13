"""Browser assertions for the chemistry atlas, including its filtered views."""
from playwright.sync_api import expect


def check_atlas(page, screenshots=None):
    table = page.locator('.periodic-atlas')
    choices = table.get_by_role('group', name='Режим просмотра таблицы')
    oxygen = table.locator('[data-symbol="O"]')
    helium = table.locator('[data-symbol="He"]')
    lutetium = table.locator('[data-symbol="Lu"]')
    hydrogen = table.locator('[data-symbol="H"]')
    selection = table.locator('.atlas-selection')
    expect(table.locator('.element .element-tag')).to_have_count(0)
    expect(table.locator('[data-symbol="Cl"] .el-mass')).to_have_text('35,450')
    expect(table.locator('[data-symbol="Zn"] .el-mass')).to_have_text('65,380')
    expect(table.locator('[data-symbol="He"] .el-mass')).to_have_text('4,003')
    expect(table.locator('[data-symbol="Tc"] .el-mass')).to_have_text('[98]')
    assert oxygen.locator('.element-top').evaluate("""row => {
        const bounds = row.getBoundingClientRect();
        const number = row.firstElementChild.getBoundingClientRect();
        return Math.abs(bounds.right - number.right) < 1 && number.left > bounds.left;
    }""")
    expect(selection).to_be_hidden()
    expect(table).to_have_attribute('data-view', 'groups')
    lanthanide_marker = table.locator('.placeholder[data-cat="lanth"]')
    actinide_marker = table.locator('.placeholder[data-cat="act"]')
    expect(lanthanide_marker).to_be_visible()
    expect(actinide_marker).to_be_visible()
    expect(choices.get_by_role('button')).to_have_count(3)
    expect(choices.get_by_role('button', name='Периоды')).to_have_count(0)
    def tone(locator):
        return locator.evaluate("n => n.style.getPropertyValue('--tone')")
    assert tone(lutetium) == tone(lanthanide_marker) == '#c5d0dc'
    actinium = table.locator('[data-symbol="Ac"]')
    assert tone(actinium) == tone(actinide_marker) == '#c6b193'
    assert tone(table.locator('[data-symbol="C"]')) == '#c29df9'
    assert tone(helium) == '#f896c2'
    assert [tone(button) for button in table.locator('.atlas-legend-series button').all()] == ['#c5d0dc','#c6b193']
    expect(helium).to_have_attribute('data-view-key', '18')
    groups = table.locator('.atlas-legend-items:not(.atlas-legend-series)')
    expect(groups.locator('button')).to_have_count(18)
    assert groups.evaluate("(n) => getComputedStyle(n).gridTemplateColumns.split(' ').length") == 6
    bounds = groups.locator('button').evaluate_all('(nodes) => nodes.map(n => [n.offsetWidth,n.offsetHeight,n.offsetTop])')
    assert len({width for width, _, _ in bounds}) <= 2
    assert len({height for _, height, _ in bounds}) == 1
    assert len({top for _, _, top in bounds}) == 3
    chalcogens = table.get_by_role('button', name='16 Халькогены')
    chalcogens.click()
    expect(chalcogens).to_have_attribute('aria-pressed', 'true')
    expect(selection.get_by_role('heading', name='Халькогены')).to_be_visible()
    expect(selection.get_by_text('Выделено элементов: 6')).to_be_visible()
    expect(table.locator('.element.hit')).to_have_count(6)
    expect(oxygen).to_have_class('element hit')
    expect(lanthanide_marker).to_be_hidden()
    expect(actinide_marker).to_be_hidden()
    chalcogens.click()
    expect(table.locator('.element.hit')).to_have_count(0)
    expect(selection).to_be_hidden()
    expect(lanthanide_marker).to_be_visible()
    expect(actinide_marker).to_be_visible()
    lanthanides = table.locator('.atlas-legend-series').get_by_role('button', name='La–Lu Лантаноиды')
    lanthanides.click()
    expect(table.locator('.element.hit')).to_have_count(15)
    expect(lanthanide_marker).to_be_visible()
    expect(actinide_marker).to_be_hidden()
    chalcogens.click()
    expect(lanthanides).to_have_attribute('aria-pressed', 'false')
    chalcogens.click()
    if screenshots:
        page.evaluate('window.scrollTo(0,0)')
        page.screenshot(path=screenshots/'atlas-groups.png', full_page=True)
    for name, mode, oxygen_tag in [
        ('s / p / d / f', 'blocks', 'p'),
        ('Классы', 'classes', 'nonmetal'),
    ]:
        choices.get_by_role('button', name=name, exact=True).click()
        expect(table).to_have_attribute('data-view', mode)
        expect(oxygen).to_have_attribute('data-view-key', oxygen_tag)
        expect(table.locator('.element .element-tag')).to_have_count(0)
        expect(table.locator('.element')).to_have_count(118)
        if mode == 'blocks':
            expect(helium).to_have_attribute('data-view-key', 's')
            expect(lutetium).to_have_attribute('data-view-key', 'd')
            assert lutetium.evaluate('(n) => n.style.gridColumn') == '4'
            table.get_by_role('button', name='f f-блок').click()
            expect(table.locator('.element.hit')).to_have_count(28)
            expect(selection.get_by_role('heading', name='f-блок')).to_be_visible()
            expect(selection.get_by_text('Выделено элементов: 28')).to_be_visible()
            expect(lanthanide_marker).to_be_hidden()
            expect(actinide_marker).to_be_hidden()
            table.get_by_role('button', name='f f-блок').click()
            assert 'repeating-radial-gradient' in helium.evaluate("(n) => getComputedStyle(n,'::before').backgroundImage")
        else:
            assert lutetium.evaluate('(n) => n.style.gridRow') == '9'
            assert tone(lanthanide_marker) == '#b99bef'
            assert tone(actinide_marker) == '#e98cad'
            assert tone(lutetium) == tone(actinium) == '#ffb46f'
            metal = table.locator('[data-symbol="Fe"]')
            assert 'rgb(121, 62, 32)' in metal.evaluate('(n) => getComputedStyle(n).backgroundImage')
            assert 'rgb(7, 88, 115)' in hydrogen.evaluate('(n) => getComputedStyle(n).backgroundImage')
            nonmetals = table.get_by_role('button', name='Нм Неметаллы')
            nonmetals.click()
            expect(selection.get_by_role('heading', name='Неметаллы')).to_be_visible()
            expect(lanthanide_marker).to_be_hidden()
            expect(actinide_marker).to_be_hidden()
            metals = table.get_by_role('button', name='М Металлы', exact=True)
            metals.click()
            expect(lanthanide_marker).to_be_visible()
            expect(actinide_marker).to_be_visible()
            search = table.get_by_role('searchbox')
            search.fill('92')
            expect(selection.get_by_text('Найдено по запросу: 1 из 86')).to_be_visible()
            expect(lanthanide_marker).to_be_hidden()
            expect(actinide_marker).to_be_visible()
            search.clear()
            metals.click()
            expect(selection).to_be_hidden()
        if screenshots:
            page.evaluate('window.scrollTo(0,0)')
            page.screenshot(path=screenshots/f'atlas-{mode}.png', full_page=True)
    page.reload()
    expect(table).to_have_attribute('data-view', 'classes')
    page.evaluate("localStorage.setItem('elementarium:atlas-mode','periods')")
    page.reload()
    expect(table).to_have_attribute('data-view', 'groups')
    desktop = page.viewport_size
    scroll = table.locator('.table-scroll')
    for viewport in [{'width':1920,'height':820},{'width':390,'height':820},{'width':320,'height':680}]:
        page.set_viewport_size(viewport)
        choices.get_by_role('button', name='Группы', exact=True).click()
        expect(table).to_have_attribute('data-view', 'groups')
        expect(table.get_by_role('button',name='Вся таблица',exact=True)).to_be_visible()
        assert page.locator('body').evaluate('(n) => n.scrollWidth') == viewport['width']
        assert scroll.evaluate("""n => n.scrollWidth === n.clientWidth && n.scrollHeight === n.clientHeight
            && getComputedStyle(n).overflowY === 'visible'""")
        assert scroll.evaluate("""n => {
            const frame = n.getBoundingClientRect();
            const tiles = [...n.querySelectorAll('.element')];
            return tiles.length === 118 && tiles.every(tile => {
                const b = tile.getBoundingClientRect();
                return b.width > 0 && b.height > 0 && b.left >= frame.left && b.right <= frame.right
                  && b.top >= frame.top && b.bottom <= frame.bottom;
            });
        }""")
        if viewport['width'] <= 360:
            scroll.evaluate("n => n.scrollIntoView({block:'start'})")
        else:
            page.evaluate('window.scrollTo(0,0)')
        assert scroll.evaluate("""(n, height) => {const r=n.getBoundingClientRect();return r.top>=0 && r.bottom <= height+1}""", viewport['height']), (viewport,scroll.bounding_box())
        if viewport['width'] <= 560:
            assert groups.evaluate("(n) => getComputedStyle(n).gridTemplateColumns.split(' ').length") == 2
    page.evaluate("""async () => {
        const elements = await (await fetch('data/elements.json')).json();
        if (elements.length !== 118 || elements.some(e => !e.latin?.trim() || !e.english?.trim()))
            throw Error('Missing Latin or English element names');
    }""")
    for symbol,russian,latin,english in [
        ('Bh','Борий','Bohrium','Bohrium'),
        ('P','Фосфор','Phosphorus','Phosphorus'),
        ('Hg','Ртуть','Hydrargyrum','Mercury')
    ]:
        table.locator(f'[data-symbol="{symbol}"]').click()
        card = page.get_by_role('dialog',name=russian,exact=True)
        expect(card.get_by_role('heading',name=russian,exact=True)).to_be_visible()
        names = card.locator('.element-alternate-names')
        expect(names).to_have_text(f'{latin} · {english}')
        expect(names.locator('[lang=la]')).to_have_text(latin)
        expect(names.locator('[lang=en]')).to_have_text(english)
        assert names.evaluate('n => n.scrollWidth <= n.clientWidth')
        page.keyboard.press('Escape')
        expect(card).not_to_be_visible()
    if desktop:
        page.set_viewport_size(desktop)
