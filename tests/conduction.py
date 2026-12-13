"""Atom totals and spectator ions on the real authenticated Pages build."""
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
   p.goto(url+'#chemistry/lab')
   lab=p.locator('.cl-lab')
   def tab(name):lab.locator('.cl-views').get_by_text(name,exact=True).click()
   sel=lab.locator('select')
   sel.wait_for()
   sel.select_option('salt-dissolution')
   slider=lab.locator('.salt-range')
   slider.fill('82.3')
   box=lab.locator('.salt-conduction')
   box.locator('summary').click()
   field=box.locator('svg[role=img]')
   for mode in ('Кристалл','Раствор сахара','Раствор NaCl'):
    box.get_by_text(mode,exact=True).click()
    for control,arrow in [('Поле вправо','→'),('Без поля',''),('Поле влево','←')]:
     box.get_by_text(control,exact=True).click()
     expect(field).to_contain_text('Ионный ток '+arrow if arrow and mode=='Раствор NaCl' else 'Ток в модели равен нулю')
   box.locator('.discovery-trigger').click()
   expect(p.locator('.discovery-sheet')).to_contain_text('Аррениус')
   p.keyboard.press('Escape')
   sel.select_option('chalk')
   sel.select_option('salt-dissolution')
   expect(field).to_be_visible()
   expect(field).to_contain_text('Ионный ток ←')
   expect(slider).to_have_value('82.3')
   assert p.evaluate('document.body.scrollWidth')<=width
   box.screenshot(path=out/f'conduct{width}.png')
   sel.select_option('copper')
   lab.get_by_text('Провести опыт',exact=True).click()
   p.wait_for_timeout(360)
   lab.locator('.cl-header .discovery-trigger').click()
   expect(p.locator('.discovery-sheet')).to_be_visible()
   motion=lab.locator('.cl-timeline input')
   before=motion.input_value()
   assert 0<int(before)<100
   p.wait_for_timeout(410)
   p.keyboard.press('Escape')
   expect(motion).to_have_value(before)
   assert not errors,errors
   print(width,'OK')
   p.close()
finally:server.terminate()
