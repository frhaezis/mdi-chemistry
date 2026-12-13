"""Check exam coaching and transfer exercises in the private standalone preview."""
from pathlib import Path
import subprocess,json
steps=json.loads(subprocess.check_output(["node","--input-type=module","-e","import {routes} from './site/exam-reasoning.js';console.log(JSON.stringify(routes))"]))
import os,sys
from playwright.sync_api import sync_playwright,expect
source=Path(sys.argv[1] if len(sys.argv)>1 else '../science_labs.html').read_text()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in [1440,390]:
        p=browser.new_page(viewport={'width':width,'height':920},is_mobile=width==390,has_touch=width==390)
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)[:150]))
        p.route('**/*',lambda r:r.fulfill(body=source,content_type='text/html') if r.request.url=='https://local.test/' else r.abort())
        p.set_default_timeout(4000)
        p.goto('https://local.test/')
        for subject in ['physics','chemistry','biology','oge']:
            oge=subject=='oge'
            if oge:
                p.locator('#exam').click()
                p.locator('[data-bio-tab=oge]').click()
            else:
                p.locator('a[href="#'+subject+'"]').first.click()
                p.locator('#exam').click()
            root=p.locator('.oge-checklist:visible')
            root.get_by_role('button',name='Практикум по формату '+('ОГЭ' if oge else 'ЕГЭ')).click()
            panel=p.locator('.oge-exercise:visible')
            deck=panel.locator('.oge-case')
            tabs=panel.locator('.oge-case-footer button')
            box=deck.locator('.exam-guide')
            for i in range(6):
                tabs.nth(i).click()
                name=deck.locator('h3').first.inner_text()
                box.locator('summary').click()
                for j,step in enumerate(steps[name]):
                    expect(box.locator('h4')).to_contain_text(step['question'])
                    if 'units' in step:
                        value=box.locator('input')
                        unit=box.locator('select')
                        value.fill(str(step['target']).replace('.',','))
                        unit.select_option(step['units'][-1])
                        value.press('Enter')
                        expect(box.locator('.guide-hint')).to_contain_text('размерность')
                        if j==0 and subject=='physics' and i==1:
                            value.fill('0,003')
                            unit.select_option('м³')
                            tabs.nth(0).click()
                            tabs.nth(1).click()
                            expect(value).to_have_value('0,003')
                            expect(unit).to_have_value('м³')
                        else:
                            unit.select_option(step['units'][0])
                        value.press('Enter')
                    else:
                        box.get_by_role('button',name=step['wrong'],exact=True).click()
                        expect(box.locator('.guide-hint')).to_have_text(step['hint'])
                        box.get_by_role('button',name=step['right'],exact=True).click()
                    expect(box.locator('.guide-done')).to_have_count(j+1)
                    assert p.evaluate('document.body.scrollWidth')<=width
                    if j==1 and i==1 and os.getenv('REVIEW_DIR'):
                        deck.screenshot(path=Path(os.environ['REVIEW_DIR'])/('reason-'+subject+str(width)+'.png'))
                box.get_by_role('button',name='Перейти к ответу').click()
                expect(deck.locator('label').first.locator('textarea,input')).to_be_focused()
            print(width,subject,'OK',errors,flush=True)
            assert not errors
        p.close()
