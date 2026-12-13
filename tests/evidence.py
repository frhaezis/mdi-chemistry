"""Run after node reports/preview-labs.mjs. Block all external requests."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [1440,390]:
  p=b.new_page(viewport={'width':width,'height':870},is_mobile=width==390,has_touch=width==390)
  p.set_default_timeout(3700)
  failures=[]
  p.on('pageerror',lambda e:failures.append(str(e)[:160]))
  p.on('console',lambda msg:print(msg.text[:170]) if msg.type=='error' else None)
  p.route('**/*',lambda r:r.fulfill(body=Path(__file__).resolve().parents[2].joinpath('science_labs.html').read_text(),content_type='text/html') if r.request.url=='https://local.test/' else r.abort())
  p.goto('https://local.test/')
  for subject in ['physics','biology','chemistry']:
   p.locator('.demo-bar a[href="#'+subject+'"]').click()
   p.locator('#research').click()
   for i in range(3):
    p.locator('.iv-picker:visible').select_option(index=i)
    box=p.locator('.iv-evidence:visible')
    box.locator('summary').first.click()
    dial=p.locator('.iv-instrument:visible input')
    dial.press('End')
    box.get_by_text('Точный прибор',exact=True).click()
    box.get_by_text('Новая проба',exact=True).click()
    for j in ['Только A','Только B','Обе']:
     box.get_by_text(j,exact=True).click()
     if box.locator('.iv-feedback').get_attribute('data-ok')=='true':break
    else: raise Exception('Нет ответа')
    if subject=='physics' and i==0:
     dial.press('Home')
     box.get_by_text('Обе',exact=True).click()
     expect(box.locator('.iv-feedback')).to_have_attribute('data-ok','true')
     dial.fill('2.5')
     box.get_by_text('Обе',exact=True).click()
     expect(box.locator('.iv-feedback')).to_have_attribute('data-ok','false')
    assert p.evaluate('document.body.scrollWidth')<=width
    print(width,subject,i,failures,flush=True)
   assert not failures
