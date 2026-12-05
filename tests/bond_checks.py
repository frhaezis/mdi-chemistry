"""Shared browser checks for the periodic table's substance search and models."""
from playwright.sync_api import expect


def check_bonds(page, screenshots=None):
    table = page.locator('#table-target')
    search = table.get_by_role('searchbox')
    action = table.get_by_role('button', name='Открыть вещество', exact=True)
    expect(table.get_by_role('button', name='Химические связи', exact=True)).to_have_count(0)
    expect(action).not_to_be_visible()

    def find(query, symbols, dialog_name, keyboard=False):
        search.fill(query)
        expect(action).to_be_visible()
        assert set(table.locator('.element.hit').evaluate_all('(tiles)=>tiles.map(t=>t.dataset.symbol)')) == set(symbols)
        assert not table.locator('.element.hit.dim').count()
        dialog = page.get_by_role('dialog', name=dialog_name, exact=True)
        expect(dialog).not_to_be_visible()
        if keyboard:
            search.press('Enter')
        else:
            action.click()
        expect(dialog).to_be_visible()
        return dialog

    # An existing legend selection must not hide any element of a found compound.
    table.get_by_role('button', name='Галогены', exact=False).click()
    acid = find('H₂SO₄', ['H','S','O'], 'Серная кислота H₂SO₄')
    expect(acid.locator('.bond-atom')).to_have_count(7)
    expect(acid.locator('.bond-edge[data-kind="double"]')).to_have_count(2)
    expect(acid.get_by_text('32 валентных электрона', exact=False)).to_be_visible()
    selector = acid.get_by_role('group', name='Тип связи', exact=True)
    selector.get_by_role('button', name='S–O', exact=True).click()
    expect(acid.get_by_role('heading', name='S–O · одинарная связь в группе –OH')).to_be_visible()
    acid.get_by_role('button', name='Левая связь O–H', exact=True).press('Enter')
    expect(selector.get_by_role('button', name='O–H', exact=True)).to_have_attribute('aria-pressed', 'true')
    if screenshots:
        acid.screenshot(path=screenshots/'sulfuric-acid.png')
    page.keyboard.press('Escape')
    expect(action).to_be_focused()
    search.fill('')
    expect(action).not_to_be_visible()
    table.get_by_role('button', name='Галогены', exact=False).click()

    salt = find('перманганат', ['K','Mn','O'], 'Перманганат калия KMnO₄', keyboard=True)
    expect(salt.locator('.substance-ions span')).to_have_text(['K⁺','MnO₄⁻'])
    expect(salt.locator('.bond-atom[data-atom=O]')).to_have_count(4)
    expect(salt.locator('.bond-atom[data-atom=K]')).to_have_count(0)
    shape = salt.get_by_role('img', name='Тетраэдрический ион')
    before = shape.evaluate('s=>s.innerHTML')
    shape.press('ArrowRight')
    assert shape.evaluate('s=>s.innerHTML') != before
    if screenshots:
        salt.screenshot(path=screenshots/'permanganate.png')
    page.keyboard.press('Escape')
    expect(search).to_be_focused()

    methane = find('метан', ['C','H'], 'Метан CH₄')
    expect(methane.locator('.bond-atom[data-atom=H]')).to_have_count(4)
    page.keyboard.press('Escape')
    monoxide = find('CO', ['C','O'], 'Угарный газ CO')
    expect(monoxide.locator('.bond-line')).to_have_count(3)
    page.keyboard.press('Escape')
    carbonate = find('caco3', ['Ca','C','O'], 'Карбонат кальция CaCO₃')
    expect(carbonate.locator('.substance-ions span')).to_have_text(['Ca²⁺','CO₃²⁻'])
    expect(carbonate.locator('.bond-line')).to_have_count(3)
    page.keyboard.press('Escape')

    search.fill('кал')
    choices = table.get_by_role('group', name='Найденные вещества', exact=True)
    expect(choices.get_by_role('button')).to_have_count(2)
    choices.get_by_role('button', name='Карбонат кальция · CaCO₃', exact=True).click()
    expect(action).to_be_focused()
    assert set(table.locator('.element.hit').evaluate_all('(tiles)=>tiles.map(t=>t.dataset.symbol)')) == {'Ca','C','O'}
    expect(carbonate).not_to_be_visible()

    search.fill('Co')
    expect(action).not_to_be_visible()
    search.press('Enter')
    expect(page.get_by_role('dialog', name='Кобальт', exact=True)).to_be_visible()
    page.keyboard.press('Escape')
    search.fill('углерод')
    expect(action).not_to_be_visible()
    search.press('Enter')
    carbon = page.get_by_role('dialog', name='Углерод', exact=True)
    expect(carbon).to_be_visible()
    expect(carbon.locator('.related-substances button')).to_have_text(
        ['Метан · CH₄','Угарный газ · CO','Карбонат кальция · CaCO₃'])
    link = carbon.get_by_role('button', name='Метан · CH₄', exact=True)
    link.click()
    expect(methane).to_be_visible()
    page.keyboard.press('Escape')
    expect(carbon).to_be_visible()
    expect(link).to_be_focused()
    page.keyboard.press('Escape')
    search.fill('')
    expect(action).not_to_be_visible()
    expect(table.locator('.element.hit')).to_have_count(0)


def check_mobile_substance_search(page):
    search = page.get_by_role('searchbox', name='Найти элемент или вещество')
    search.tap()
    page.keyboard.insert_text('KMnO4')
    expect(search).to_have_value('KMnO4')
    page.get_by_role('button', name='Открыть вещество', exact=True).tap()
    expect(page.get_by_role('dialog', name='Перманганат калия KMnO₄', exact=True)).to_be_visible()
    assert page.locator('body').evaluate('n=>n.scrollWidth') == 390
