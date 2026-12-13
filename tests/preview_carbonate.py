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
  p.evaluate("location.hash='chemistry/lab'")
  selector=p.locator('.cl-picker select')
  selector.select_option('excess-co2')
  p.get_by_text('Весь опыт на одном графике',exact=True).click()
  expect(selector).to_have_value('excess-co2')
  slider=p.locator('.cl-carbonate-slider input')
  for dose in [200,150,50,100,150]:
   slider.fill(str(dose))
   expect(selector).to_have_value('excess-co2' if dose>100 else 'limewater')
   expect(p.locator('.cl-carbonate output')).to_contain_text('· '+str(min(dose,200-dose))+' мг')
  assert not failures,failures
  p.close()
