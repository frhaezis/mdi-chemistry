"""Inspect saturation boundary, both sides and reversible ion changes."""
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
   panel=card.locator('.cc-solubility')
   panel.locator('summary').click()
   status=panel.locator('[role=status]')
   expect(status).to_have_text('Осадок не образуется')
   panel.get_by_role('button',name='На границу насыщения').click()
   expect(status).to_have_text('Раствор насыщен')
   slider=panel.locator('input').first
   slider.press('ArrowRight')
   expect(status).to_have_text('Возможно осаждение AgCl')
   slider.fill('-7')
   expect(status).to_have_text('Осадок не образуется')
   slider.fill('-4.5')
   expect(status).to_have_text('Возможно осаждение AgCl')
   panel.get_by_role('button',name='Разбавить в 10 раз').click()
   expect(status).to_have_text('Осадок не образуется')
   expect(panel.locator('.cc-dilution')).to_contain_text('100 раз')
   panel.get_by_role('button',name='Вернуть смесь').click()
   expect(status).to_have_text('Возможно осаждение AgCl')
   assert panel.evaluate('a=>a.scrollWidth<=a.clientWidth+1')
   panel.locator('.cc-sol-grid').evaluate("a=>a.scrollIntoView({block:'center'})")
   p.wait_for_timeout(200)
   p.screenshot(path=out/f'solubility{width}.png')
   plot=panel.locator('.cc-phase')
   pos=plot.bounding_box()
   action=plot.tap if width==390 else plot.click
   action(position={'x':pos['width']*.33,'y':pos['height']*.66})
   expect(status).to_have_text('Осадок не образуется')
   action(position={'x':pos['width']*.88,'y':pos['height']*.19})
   expect(status).to_have_text('Возможно осаждение AgCl')
   for formula,solid in [('NaBr','AgBr'),('NaI','AgI'),('Na2SO4','BaSO₄')]:
    p.keyboard.press('Escape')
    expect(card).to_have_count(0)
    expect(combo).to_be_focused()
    combo.fill(formula)
    element.get_by_role('option').first.click()
    panel.locator('summary').click()
    panel.get_by_role('button',name='На границу насыщения').click()
    expect(status).to_have_text('Раствор насыщен')
    panel.locator('input').first.press('ArrowRight')
    expect(status).to_have_text('Возможно осаждение '+solid)
    assert panel.evaluate('a=>a.scrollWidth<=a.clientWidth+1')
   assert not errors,errors
   p.close()
finally:
 server.terminate()
