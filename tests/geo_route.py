from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import tempfile,os
root=Path(__file__).resolve().parents[2]
out=Path(os.environ.get('REVIEW_DIR') or tempfile.mkdtemp())
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 for width in [1440,390]:
  p=b.new_page(viewport={'width':width,'height':870},is_mobile=width==390,has_touch=width==390)
  p.set_default_timeout(6200)
  failures=[]
  p.on('pageerror',lambda e:failures.append(str(e)[:160]))
  p.on('console',lambda msg:print(msg.text[:170]) if msg.type=='error' else None)
  p.route('**/*',lambda r:r.fulfill(body=(root/'science_labs.html').read_text(),content_type='text/html') if r.request.url=='https://local.test/' else r.abort())
  p.goto('https://local.test/#physics/journey')
  f=p.locator('#coast').element_handle().content_frame()
  def el(id):return f.locator('#'+id)
  p.wait_for_timeout(1200)
  print(width,failures,el('title').text_content(),flush=True)
  def chapter(i):
   el('chapter').select_option(index=i)
   p.wait_for_timeout(250)
  def shot(name):
   p.wait_for_timeout(420)
   p.locator('#coast').screenshot(path=out/(name+str(width)+'.png'))
  chapter(3)
  expect(f.locator('.geo-label').first).to_be_visible()
  expect(el('past')).to_be_hidden()
  shot('mainland')
  chapter(4)
  shot('earth')
  el('options').get_by_text('Сатурн').click()
  expect(el('title')).to_have_text('Сатурн')
  el('prev').click()
  expect(el('title')).to_have_text('Современная Земля')
  expect(el('options').get_by_text('Земля')).to_have_attribute('aria-pressed','true')
  el('stage').press('ArrowRight')
  p.wait_for_timeout(300)
  def center():
   box=el('stage').bounding_box()
   return p.screenshot(clip=dict(x=box['x']+box['width']*.3,y=box['y']+box['height']*.28,width=box['width']*.4,height=box['height']*.22))
  before=center()
  el('past').click()
  expect(el('title')).to_have_text('Земля сегодня')
  p.wait_for_timeout(300)
  assert center()==before,'view changed at transition'
  chapter(1)
  shot('hadean')
  print(failures)
  assert not failures
  p.close()
