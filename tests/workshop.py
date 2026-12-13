"""Check exam coaching and transfer exercises in the private standalone preview."""
from pathlib import Path
import json,os,sys
from playwright.sync_api import sync_playwright,expect
source=Path(sys.argv[1] if len(sys.argv)>1 else '../science_labs.html').read_text()
cases={s:json.loads(Path('site/data/'+s+'-ege-workshop.json').read_text()) for s in ['physics','chemistry','biology']}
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
            if oge:
                root.get_by_text('Открыть упражнение',exact=True).click()
                lesson=p.locator('.oge-exercise:visible')
                choices=[[1],[1],[0],[0,2],[2],[1],[0],[2],[1],[0],[2]]
                for i,correct in enumerate(choices):
                    verify=lesson.get_by_text('Проверить',exact=True)
                    expect(verify).to_be_disabled()
                    picture=lesson.locator('.living-figure')
                    before=picture.locator('svg[role=img]').get_attribute('aria-label')
                    picture.locator('.ex-action').click()
                    expect(verify).to_be_enabled()
                    picture.locator('.discovery-trigger').click()
                    p.locator('.discovery-close').click()
                    if i>=5 and os.getenv('REVIEW_DIR'):
                        lesson.locator('.oge-case').screenshot(path=Path(os.environ['REVIEW_DIR'])/('living-'+str(i)+'-'+str(width)+'.png'))
                    if i==0 and os.getenv('REVIEW_DIR'):
                        lesson.locator('.oge-case').screenshot(path=Path(os.environ['REVIEW_DIR'])/('living'+str(width)+'.png'))
                    picture.locator('.ex-action').click()
                    expect(picture.locator('svg[role=img]')).to_have_attribute('aria-label',before)
                    picture.locator('.ex-action').click()
                    for choice in correct:
                        lesson.locator('.oge-answers input').nth(choice).check()
                    verify.click()
                    expect(lesson.locator('.oge-feedback')).to_contain_text('Верно.')
                    if i<len(choices)-1:lesson.get_by_text('Следующая →',exact=True).click()
                expect(lesson.get_by_text('Все ситуации решены')).to_be_visible()
                lesson.locator('.living-picker').select_option('7')
                expect(lesson.locator('.oge-feedback')).to_contain_text('Верно.')
                expect(lesson.locator('.oge-answers input:checked')).to_have_count(1)
                lesson.get_by_text('← К чеклисту').click()
            if not oge:
                data=json.loads(Path('site/data/'+subject+'-ege-lessons.json').read_text())
                tasks={t['q']:t for item in data.values() for t in item['tasks']}
                root.get_by_role('button',name='Смешанная проверка').click()
                lesson=p.locator('.oge-exercise:visible')
                original=[]
                while lesson.locator('legend').count():
                    question=lesson.locator('legend').inner_text()
                    original.append(question)
                    correct=tasks[question]['correct']
                    if len(original)==1:
                        lesson.locator(f'input[value="{(correct+1)%3}"]').check()
                        lesson.get_by_text('Проверить',exact=True).click()
                    lesson.locator(f'input[value="{correct}"]').check()
                    lesson.get_by_text('Проверить',exact=True).click()
                    lesson.locator('.oge-case button:visible').first.click()
                lesson.get_by_text('Другие задачи по этим темам',exact=True).click()
                assert lesson.locator('legend').inner_text() not in original
                lesson.get_by_text('← К первому результату',exact=True).click()
                expect(lesson.locator('.oge-recap li')).to_have_count(1)
                lesson.get_by_text('Вернуться к темам',exact=True).click()
            root.get_by_role('button',name='Практикум по формату '+('ОГЭ' if oge else 'ЕГЭ')).click()
            panel=p.locator('.oge-exercise:visible')
            deck=panel.locator('.oge-case')
            for i in range(6):
                panel.locator('.oge-case-footer button').nth(i).click()
                entry=deck.locator('input,textarea').first
                if entry.evaluate("n=>n.tagName==='TEXTAREA'"):
                    entry.fill('Два атома Fe(+3) принимают шесть электронов.' if subject=='chemistry' and i==1 else 'Сравню полученные значения.')
                    deck.get_by_text('Сравнить с критериями',exact=True).click()
                    deck.locator('.oge-criterion input').first.check()
                    expect(deck.locator('.oge-feedback').first).to_contain_text('1 из')
                else:
                    value=['','230','2431','212','6',''][i] if oge else cases[subject][i]['answers'][0]
                    entry.fill('9999')
                    entry.press('Enter')
                    expect(deck.locator('.oge-feedback').first).to_have_attribute('data-result','retry')
                    entry.fill(value.replace('.',','))
                    entry.press('Enter')
                    expect(deck.locator('.oge-feedback').first).to_have_attribute('data-result','correct')
                second=deck.locator('.oge-transfer input')
                second.fill('9999')
                second.press('Enter')
                expect(deck.locator('.oge-transfer .oge-feedback')).to_have_attribute('data-result','retry')
                value=[9,200,3,2,30,20][i] if oge else cases[subject][i]['transfer']['answer']
                second.fill(str(value).replace('.',','))
                second.press('Enter')
                expect(deck.locator('.oge-transfer .oge-feedback')).to_have_attribute('data-result','correct')
                assert p.evaluate('document.body.scrollWidth')<=width,(width,subject,i)
                if i==1 and os.getenv('REVIEW_DIR'):
                    deck.screenshot(path=Path(os.environ['REVIEW_DIR'])/(subject+'-task'+str(width)+'.png'))
            print(width,subject,'OK',errors,flush=True)
            assert not errors
        p.close()
