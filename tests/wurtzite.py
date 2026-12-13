"""Inspect wurtzite geometry and measurement at two viewport sizes."""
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
   p.locator('#table-target .element[data-symbol="Zn"]').click()
   element=p.locator('#element-dialog')
   combo=element.get_by_role('combobox')
   combo.fill('ZnO')
   element.get_by_role('option').first.click()
   card=p.locator('.bond-dialog')
   panel=card.locator('.ions-card')
   for key,n in [('axial',2),('inclined',2),('vertical',3),('basal',3)]:
    panel.locator(f'[data-key="{key}"]').click()
    expect(panel.locator('.ions-selected-site')).to_have_count(n)
   expect(panel).to_contain_text('199 пм')
   expect(panel).to_contain_text('197 пм')
   panel.locator('[data-key="cellZnO"]').click()
   expect(panel.locator('.ions-cell-edge')).to_have_count(12)
   panel.locator('.ions-space').press('ArrowUp')
   panel.locator('.ions-space').evaluate("a=>a.scrollIntoView({block:'start'})")
   p.wait_for_timeout(350)
   p.screenshot(path=out/f'zinc{width}.png')
   assert not errors,errors
   p.close()
finally:
 server.terminate()
