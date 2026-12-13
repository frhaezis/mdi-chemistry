"""Inspect unit cell sharing and measurement at two viewport sizes."""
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
   combo.fill('NaCl')
   element.get_by_role('option').first.click()
   card=p.locator('.bond-dialog')
   panel=card.locator('.ions-card')
   panel.locator('[data-key="nearest"]').click()
   ruler=panel.locator('.ion-ruler')
   ruler.locator('select').select_option('KCl')
   expect(ruler).to_contain_text('319 пм')
   expect(ruler).to_contain_text('на 36 пм')
   ruler.screenshot(path=out/f'radii{width}.png')
   panel.locator('[data-key="nearest"]').click()
   for name,count in [('nearest',2),('right',3),('sites3',8),('sites2',12),('sites1',6)]:
    panel.locator('[data-key="'+name+'"]').click()
    expect(panel.locator('.ions-selected-site')).to_have_count(count)
    assert panel.evaluate('a=>a.scrollWidth<=a.clientWidth+1')
   expect(panel).to_contain_text('6 × ½ = 3')
   expect(panel).to_contain_text('4 Na⁺ + 4 Cl⁻ → 4 × NaCl')
   panel.locator('.ions-space').press('ArrowDown')
   before=panel.locator('.ions-space').inner_html()
   panel.get_by_role('button',name='Как измерили ячейку?').click()
   expect(p.locator('.discovery-sheet')).to_contain_text('Лоуренс Брэгг')
   p.keyboard.press('Escape')
   expect(p.locator('.discovery-sheet')).to_have_count(0)
   assert before==panel.locator('.ions-space').inner_html()
   panel.locator('.ions-space').evaluate("a=>a.scrollIntoView({block:'start'})")
   p.wait_for_timeout(250)
   p.screenshot(path=out/f'cell-count{width}.png')
   assert not errors,errors
   p.close()
finally:
 server.terminate()
