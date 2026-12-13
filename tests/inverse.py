from pathlib import Path
import os,tempfile
from playwright.sync_api import sync_playwright,expect
source=Path(__file__).resolve().parents[2]/'science_labs.html'
out=Path(os.environ.get('REVIEW_DIR') or tempfile.mkdtemp())
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1440]:
  p=b.new_page(viewport={'width':width,'height':910},is_mobile=width==390,has_touch=width==390)
  p.set_default_timeout(5500)
  failures=[]
  p.on('pageerror',lambda e:failures.append(str(e)))
  p.route('**/*',lambda r:r.fulfill(body=source.read_text(),content_type='text/html') if r.request.url=='https://local.test/' else r.abort())
  p.goto('https://local.test/#physics/atlas/field-coil',timeout=30000)
  box=p.locator('.pa-inverse')
  box.locator('summary').click()
  box.get_by_role('button',name='1',exact=True).click()
  expect(box.get_by_role('status')).to_contain_text('Есть ещё')
  box.get_by_role('button',name='2',exact=True).click()
  expect(box.locator('.pa-bounds')).to_have_count(2)
  box.screenshot(path=out/f'inverse{width}.png')
  for i,v in enumerate(['-2','2']):
   box.locator('.pa-solutions button').nth(i).click()
   expect(p.locator('.pa-slider input')).to_have_value(v)
   expect(p.locator('.pa-result output')).to_contain_text('0,8')
   p.locator('.pa-diagram').screenshot(path=out/f'coil{i}-{width}.png')
  box.get_by_text('±10 %',exact=True).click()
  expect(box.locator('.pa-bounds')).to_have_count(0)
  box.get_by_role('button',name='2',exact=True).click()
  expect(box.locator('.pa-bounds')).to_have_count(2)
  p.locator('.pa-related a').first.click()
  p.locator('.pa-return').click()
  expect(box.locator('.pa-bounds')).to_have_count(2)
  box.get_by_text('Другое показание').click()
  expect(box.locator('.pa-solutions button')).to_have_count(0)
  assert box.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  assert not failures,failures
  print(width,'OK',flush=True)
  p.close()
