import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
source=Path(__file__).resolve().parents[2]/'science_acceptance.html'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 for width in [390,1440]:
  p=b.new_page(viewport={'width':width,'height':870},is_mobile=width==390,has_touch=width==390)
  p.set_default_timeout(6200)
  failures=[]
  p.on('pageerror',lambda e:failures.append(str(e)))
  if not os.getenv('PREVIEW_URL'):p.route('**/*',lambda r:r.fulfill(body=source.read_text(),content_type='text/html') if r.request.url=='https://local.test/' else r.abort())
  p.goto(os.getenv('PREVIEW_URL','https://local.test/'),timeout=60000)
  panel=p.locator('#acceptance')
  expect(panel).to_be_visible()
  p.screenshot(path='/tmp/accept'+str(width)+'.png')
  assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
  panel.locator('summary').first.click()
  panel.locator('img').first.scroll_into_view_if_needed()
  p.wait_for_function('document.querySelector("#acceptance img").naturalWidth>0')
  for i in range(14):
   panel.locator('button[data-route]').nth(i).click()
   expect(panel).not_to_be_visible()
   if i==0:expect(p.locator('.element[data-symbol]')).to_have_count(118)
   if 1<=i<=3:expect(p.locator('.cl-picker select')).to_have_value(['','salt-dissolution','copper','limewater'][i])
   if 4<=i<=6:expect(p.locator('[data-bio-panel=cell]')).to_be_visible()
   if i==7:expect(p.locator('.pa-model')).to_be_visible()
   if i==8:expect(p.locator('.pe-cloud')).to_be_visible()
   if i==9:expect(p.frame_locator('#coast').locator('#stage')).to_be_visible()
   if i==10:
    p.locator('.oge-checklist:visible').get_by_text('Открыть упражнение',exact=True).click()
    p.locator('.living-picker').select_option('10')
    expect(p.locator('.living-figure')).to_be_visible()
   if i==11:
    p.locator('.pa-inverse summary').click()
    p.locator('.pa-inverse').get_by_role('button',name='2',exact=True).click()
    expect(p.locator('.pa-bounds')).to_have_count(2)
   if i==12:
    expect(p.locator('.cl-picker select')).to_have_value('silver')
    p.locator('.cl-timeline input').fill('85')
    expect(p.locator('.cl-scene')).to_contain_text('Кристалл Ag')
   if i==13:
    expect(p.locator('.bio-inherit-body')).to_be_visible()
    p.get_by_role('group',name='Число удвоений').get_by_text('2',exact=True).click()
    expect(p.locator('.bio-inherit [data-label]')).to_have_count(4)
   p.locator('#review-open').click()
  print(width,failures,flush=True)
  assert not failures
  p.close()
