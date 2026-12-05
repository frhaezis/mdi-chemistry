"""Shared browser checks for the periodic table's sulfuric acid exercise."""
from playwright.sync_api import expect


def check_bonds(page, screenshots=None):
    table = page.locator('#table-target')
    panel = page.get_by_role('region', name='Собери серную кислоту H₂SO₄')
    launcher = table.get_by_role('button', name='Химические связи', exact=True)
    expect(panel).not_to_be_visible()
    launcher.click()
    expect(launcher).to_have_attribute('aria-expanded', 'true')
    expect(panel).to_be_visible()
    expect(table.locator('.element.hit')).to_have_count(3)

    def tile(symbol):
        return table.locator(f'.element[data-symbol="{symbol}"]')

    result = panel.get_by_role('button', name='Показать связи', exact=True)
    expect(result).to_be_disabled()
    tile('Na').click()
    expect(panel.get_by_role('status')).to_contain_text('Натрий не входит')
    jump = panel.get_by_role('button', name='Найти в таблице: Кислород', exact=True)
    jump.click()
    expect(tile('O')).to_be_focused()
    page.keyboard.press('Enter')
    expect(panel.get_by_role('status')).to_contain_text('1 из 7')
    panel.get_by_role('button', name='Убрать атом: Кислород', exact=True).click()
    expect(panel.get_by_role('status')).to_contain_text('0 из 7')

    for symbol in ['H', 'H', 'S', 'O', 'O', 'O', 'O']:
        tile(symbol).click()
    expect(result).to_be_enabled()
    expect(panel.locator('.bond-count')).to_have_text(['2 / 2', '1 / 1', '4 / 4'])
    tile('O').click()
    expect(panel.get_by_role('status')).to_contain_text('Атомов O уже достаточно')
    result.click()

    dialog = page.get_by_role('dialog', name='Серная кислота H₂SO₄')
    expect(dialog).to_be_visible()
    expect(dialog.locator('.bond-atom')).to_have_count(7)
    expect(dialog.locator('.bond-edge[data-kind="double"]')).to_have_count(2)
    expect(dialog.get_by_text('32 валентных электрона', exact=False)).to_be_visible()
    selector = dialog.get_by_role('group', name='Тип связи', exact=True)
    selector.get_by_role('button', name='S–O', exact=True).click()
    expect(dialog.get_by_role('heading', name='S–O · одинарная связь в группе –OH')).to_be_visible()
    dialog.get_by_role('button', name='Левая связь O–H', exact=True).press('Enter')
    expect(selector.get_by_role('button', name='O–H', exact=True)).to_have_attribute('aria-pressed', 'true')
    expect(dialog.get_by_text('Связь полярная.', exact=False)).to_be_visible()
    if screenshots:
        dialog.screenshot(path=screenshots/'sulfuric-acid.png')
    page.keyboard.press('Escape')
    expect(dialog).not_to_be_visible()
    expect(result).to_be_focused()
    panel.get_by_role('button', name='Очистить', exact=True).click()
    expect(result).to_be_disabled()
    panel.get_by_role('button', name='Выйти из сборки', exact=True).click()
    expect(launcher).to_have_attribute('aria-expanded', 'false')
    expect(panel).not_to_be_visible()
    tile('H').click()
    expect(page.get_by_role('dialog', name='Водород', exact=True)).to_be_visible()
    page.keyboard.press('Escape')
