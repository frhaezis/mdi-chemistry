"""Return across two linked models without losing an orbital, measurements, prediction or scroll."""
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
   root=p.locator('#view-physics-atlas')
   slider=root.locator('.pa-slider input')
   slider.fill('3')
   orb=root.get_by_label('Форма орбитали')
   orb.select_option('2')
   root.locator('.pe-controls button').click()
   root.get_by_text('Запомнить измерение',exact=True).click()
   root.locator('.pa-readings summary').click()
   pred=root.locator('.pa-prediction')
   pred.locator('summary').click()
   pred.locator('input').fill('0,2125')
   pred.get_by_text('Проверить прогноз',exact=True).click()
   expect(pred.locator('[role=status]')).to_contain_text('Верно')
   p.wait_for_timeout(150)
   def goto(key):
    a=root.locator('[data-destination="'+key+'"]')
    a.scroll_into_view_if_needed()
    top=p.evaluate('scrollY')
    a.click()
    expect(root.locator('.pa-selectors select').last).to_have_value(key)
    return top
   top=goto('quantum-hydrogen-spectrum')
   goto('quantum-photon-energy')
   root.locator('.pa-return').click()
   expect(root.locator('.pa-selectors select').last).to_have_value('quantum-hydrogen-spectrum')
   root.locator('.pa-return').click()
   expect(orb).to_have_value('2')
   expect(slider).to_have_value('3')
   expect(root.locator('.pe-controls button')).to_have_attribute('aria-pressed','false')
   expect(pred.locator('input')).to_be_visible()
   expect(pred.locator('input')).to_have_value('0,2125')
   expect(root.locator('.pa-readings table')).to_be_visible()
   p.wait_for_timeout(200)
   assert abs(p.evaluate('scrollY')-top)<4,(top,p.evaluate('scrollY'))
   p.screenshot(path=out/f'paths{width}.png')
   root.locator('.pa-model h2').evaluate("e=>e.scrollIntoView({block:'start'})")
   p.wait_for_timeout(100)
   p.screenshot(path=out/f'orbital{width}.png')
   assert not errors,errors
   print(width,'OK',flush=True)
   p.close()
finally:server.terminate()
