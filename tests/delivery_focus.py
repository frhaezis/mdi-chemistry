"""Exercise delivery steps, pause, reversal and loop on authenticated pages."""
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
   p.goto(url+'#biology')
   def button(title):return p.get_by_role('button',name=title,exact=True).first
   button('Клетка').click()
   button('Животная').click()
   button('Синтез и доставка фермента').click()
   panel=p.locator('.bio-delivery-panel:visible')
   position=panel.locator('input[type=range]')
   for i in range(8):
    position.fill(str(i*100+16))
    canvas=panel.locator('canvas')
    before=canvas.evaluate('e=>e.toDataURL()')
    position.fill(str(i*100+86))
    assert before!=canvas.evaluate('e=>e.toDataURL()'),i
    expect(panel.locator('.bio-delivery-progress')).to_have_text(str(i+1)+' из 8')
    assert p.evaluate('document.body.scrollWidth')<=width
    panel.locator('.bio-delivery-notes').screenshot(path=out/('delivery'+str(i)+'-'+str(width)+'.png'))
   position.fill('146')
   panel.get_by_text('Запустить цикл',exact=True).click()
   p.wait_for_timeout(380)
   panel.get_by_text('Пауза',exact=True).click()
   paused=int(position.input_value())
   assert 146<paused<195,paused
   p.wait_for_timeout(160)
   assert int(position.input_value())==paused
   panel.get_by_text('Запустить цикл',exact=True).click()
   p.wait_for_timeout(260)
   assert int(position.input_value())>paused
   position.fill('799')
   panel.get_by_text('Запустить цикл',exact=True).click()
   expect(panel.locator('.bio-delivery-progress')).to_have_text('1 из 8')
   panel.get_by_text('Пауза',exact=True).click()
   button('Закрыть маршрут').click()
   expect(p.locator('.bio-route-active')).to_have_count(0)
   p.emulate_media(reduced_motion='reduce')
   button('Синтез и доставка фермента').click()
   position.fill('520')
   expect(panel.locator('.bio-delivery-progress')).to_have_text('6 из 8')
   expect(panel.locator('.bio-route-exit')).to_have_count(1)
   print(width,errors,flush=True)
   assert not errors,errors
   p.close()
finally:server.terminate()
