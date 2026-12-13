"""Inspect carbonate resonance and pair selection at two viewport sizes."""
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
   p.goto(url+'#table')
   p.locator('#table-target .element[data-symbol="Na"]').click()
   element=p.locator('#element-dialog')
   combo=element.get_by_role('combobox')
   combo.fill('Na2CO3')
   element.get_by_role('option').first.click()
   card=p.locator('.bond-dialog')
   panel=card.locator('.ions-card')
   def click(key):
    panel.locator(f'[data-key="{key}"]').click()
   def check(key):
    expect(panel.locator('[data-key="selected-link"]')).to_have_value(key)
   def capture(key,selector):
    panel.locator(selector).evaluate("a=>a.scrollIntoView({block:'center'})")
    p.wait_for_timeout(350)
    assert panel.evaluate("a=>a.scrollWidth<=a.clientWidth+1")
    p.screenshot(path=out/f'{key}{width}.png')
   click('tab1')
   if not panel.locator('[data-key="edge0:1:1"]').count():click('part1')
   click('edge0:1:1')
   check('0:1:1')
   expect(panel.locator('.ions-active')).to_have_count(1)
   click('tab2')
   check('0:1:1')
   expect(panel.locator('[data-key="edge0:1:1"] .ions-active')).to_have_count(1)
   capture('ion-pair','.ions-flat')
   click('tab3')
   expect(panel.locator('.ions-orbitals')).to_have_count(2)
   expect(panel.locator('.ions-pi')).to_have_count(6)
   expect(panel.locator('.ions-sigma')).to_have_count(1)
   expect(panel.locator('.ions-end')).to_have_count(2)
   expect(panel.locator('.ions-chosen-bond')).to_have_count(1)
   def clouds():
    return panel.locator('.ions-pi').evaluate_all("aa=>aa.map(a=>a.outerHTML)")
   initial=clouds()
   panel.locator('.ions-space').press('ArrowRight')
   rotated=clouds()
   assert rotated!=initial
   capture('ion-orbitals','.ions-space')
   click('tab2')
   click('resonance')
   check('0:1:0')
   click('tab3')
   assert clouds()==rotated
   click('tab0')
   expect(panel.locator('.ions-chosen-bond')).to_have_count(1)
   click('scopewhole')
   expect(panel.locator('.ions-chosen-bond')).to_have_count(0)
   assert not errors,errors
   p.close()
finally:
 server.terminate()
