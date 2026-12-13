"""Exercise the radius probe and its link to orbital selection."""
import os,pathlib,subprocess,tempfile
from playwright.sync_api import sync_playwright,expect
out=pathlib.Path(os.environ.get('REVIEW_DIR') or tempfile.mkdtemp())
out.mkdir(exist_ok=True,parents=True)
server=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
 url=server.stdout.readline().strip()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [1440,390]:
   p=browser.new_page(viewport={'width':width,'height':870},is_mobile=width==390,has_touch=width==390)
   p.set_default_timeout(3500)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   assert p.request.post(url+'api/auth/login',headers={'Origin':url.rstrip('/')},data={'role':'teacher','password':'teacher-test-90'}).ok
   p.goto(url+'#physics/atlas/quantum-hydrogen-ionization')
   panel=p.locator('.pe-experiment')
   def capture(key):
    panel.locator('canvas').evaluate("a=>a.scrollIntoView({block:'start'})")
    p.wait_for_timeout(350)
    assert panel.evaluate("a=>a.scrollWidth<=a.clientWidth+1")
    p.screenshot(path=out/f'{key}{width}.png')
   panel.get_by_text('Максимум P(r)',exact=True).click()
   expect(panel.locator('output')).to_contain_text('32,33')
   capture('shell-1s')
   p.locator('.pa-slider input').press('ArrowRight')
   panel.get_by_text('Узел 1',exact=True).click()
   expect(panel.locator('output')).to_contain_text('2 a₀')
   capture('shell-2s')
   panel.locator('select').select_option('1')
   expect(panel.get_by_text('Узел 1',exact=True)).to_have_count(0)
   panel.get_by_text('Максимум P(r)',exact=True).click()
   expect(panel.locator('output')).to_contain_text('4 a₀')
   p.locator('.pa-slider input').press('ArrowRight')
   panel.locator('select').select_option('2')
   panel.get_by_text('Максимум P(r)',exact=True).click()
   expect(panel.locator('output')).to_contain_text('9 a₀')
   panel.screenshot(path=out/f'orbital{width}.png')
   assert not errors,errors
   p.close()
finally:
 server.terminate()
