"""Check an actual two-device notebook against the built Pages Worker."""
import subprocess, os
from playwright.sync_api import sync_playwright,expect
server=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
    url=server.stdout.readline().strip()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
        desktop=browser.new_page()
        mobile=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        for p in (desktop,mobile):
            assert p.request.post(url+'api/auth/login',headers={'Origin':url.rstrip('/')},
                                  data={'role':'teacher','password':'teacher-test-90'}).ok
        def open_lab(p,subject):
            p.goto(url+'#'+subject+'/ege')
            p.reload()
            p.get_by_role('button',name='Олимпиадная лаборатория',exact=True).click()
            lab=p.locator('.iv-study:visible')
            expect(lab).to_be_visible()
            return lab
        for subject in ['physics','biology','chemistry']:
            first=open_lab(desktop,subject)
            desktop.locator('.iv-picker:visible').select_option(index=2)
            first.locator('textarea').first.fill('Прогноз '+subject)
            first.locator('.iv-instrument input').press('End')
            first.get_by_text('Записать замер',exact=True).click()
            first.locator('.iv-analysis input').first.fill('12,3')
            first.locator('textarea').last.fill('Вывод')
            expect(first.get_by_text('Сохранено в аккаунте.',exact=True)).to_be_visible()
            second=open_lab(mobile,subject)
            expect(second.locator('textarea').first).to_have_value('Прогноз '+subject)
            expect(second.locator('.iv-analysis input').first).to_have_value('12,3')
            expect(second.locator('tbody tr')).to_have_count(1)
            expect(second.locator('textarea').last).to_have_value('Вывод')
            second.get_by_text('Очистить замеры',exact=True).click()
            expect(second.get_by_text('Сохранено в аккаунте.',exact=True)).to_be_visible()
            first.locator('textarea').last.fill('Старая вкладка')
            expect(first.get_by_text('Этот опыт изменён',exact=False)).to_be_visible()
            restored=open_lab(desktop,subject)
            expect(restored.locator('tbody tr')).to_have_count(0)
            expect(restored.locator('textarea').last).to_have_value('Вывод')
            print(subject,'OK',flush=True)
finally:
    server.terminate()
