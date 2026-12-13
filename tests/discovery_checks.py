"""Context and navigation checks for historical notes and the chemistry catalog."""
from playwright.sync_api import expect


def check_discoveries(page, url):
    def read_story(scope=''):
        trigger = page.locator(scope + ' .discovery-trigger:visible').first
        trigger.click()
        sheet = page.locator('dialog.discovery-sheet')
        expect(sheet).to_be_visible()
        assert sheet.locator('a').get_attribute('href').startswith('https://')
        assert len(sheet.locator('p').first.inner_text()) > 60
        page.keyboard.press('Escape')
        expect(sheet).to_have_count(0)
        expect(trigger).to_be_focused()

    page.goto(url + '#table')
    page.locator('.periodic-atlas [data-symbol="Na"]').first.click()
    related = page.locator('#atom-substance-input')
    related.fill('NaCl')
    page.get_by_role('option',name='Хлорид натрия · NaCl',exact=True).click()
    page.locator('.salt-stop').last.click()
    slider = page.locator('.salt-range')
    expect(slider).to_have_value('100')
    read_story('.bond-dialog .substance-card-actions')
    expect(slider).to_have_value('100')
    page.keyboard.press('Escape')
    expect(related).to_be_focused()
    expect(related).to_have_attribute('aria-expanded','false')
    page.keyboard.press('Escape')
    expect(page.locator('#element-dialog')).not_to_be_visible()
    search = page.locator('#table-target').get_by_role('searchbox')
    search.fill('CuSO₄·5H₂O')
    search.press('Enter')
    expect(page.locator('.cc-composition')).to_contain_text('249,')
    page.keyboard.press('Escape')
    search.fill('CO')
    search.press('Enter')
    read_story('.bond-dialog .substance-card-actions')
    expect(page.locator('.bond-dialog')).to_be_visible()
    page.keyboard.press('Escape')
    page.goto(url + '#chemistry/lab/copper')
    read_story()
    expect(page.locator('.cl-picker select')).to_have_value('copper')
    for route in ['physics/atlas', 'biology', 'table']:
        page.goto(url + '#' + route)
        read_story()
    page.locator('.periodic-atlas [data-symbol="O"]').first.click()
    read_story('#element-dialog')
    page.keyboard.press('Escape')
