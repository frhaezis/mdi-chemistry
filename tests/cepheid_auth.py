"""Serve the Earth astronomy branch behind Pages authentication and verify its imported experiment."""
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
   p.set_default_timeout(12000)
   p.goto(url+'#physics')
   p.click('#earth-open')
   earth=p.frame_locator('iframe[name=earth]')
   earth.locator('#ports [data-way=cosmos]').click()
   f=earth.locator('#observatory')
   f.locator('#sky').click()
   f.locator('#chapter').select_option(index=2)
   f.get_by_text('Цефеида · расстояние',exact=True).click()
   f.get_by_label('Пробный период',exact=True).fill('31.4')
   f.get_by_text('Проверить период',exact=True).click()
   expect(f.locator('#cepheid [role=status]').first).to_contain_text('Получилось')
   p.keyboard.press('Escape')
   expect(f.locator('#chapter')).to_have_value('2')
   f.locator('#universe').click()
   f.locator('#chapter').select_option(index=11)
   f.get_by_text('Сравнить плотность галактик').click()
   layer=f.locator('#web-study')
   expect(layer).to_be_visible()
   layer.locator('input').fill('64')
   counts=[int(t.split()[-1]) for t in layer.locator('[data-site]').all_text_contents()]
   assert counts[0]>counts[1]>counts[2]
   p.keyboard.press('Escape')
   expect(f.locator('#chapter')).to_have_value('11')
   print(width,errors,flush=True)
   assert not errors,errors
   p.close()
finally:server.terminate()
