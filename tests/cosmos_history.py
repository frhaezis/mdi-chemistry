"""Check contextual history and return to the same position in the main and early timelines."""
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
   p.set_default_timeout(12000)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   assert p.request.post(url+'api/auth/login',headers={'Origin':url.rstrip('/')},data={'role':'teacher','password':'teacher-test-90'}).ok
   p.goto(url+'physics/carousel/v3/index.html')
   expect(p).to_have_url(url+'#physics/earth/cosmos/space/0')
   f=p.frame_locator('iframe[name=earth]').locator('#observatory')
   f.locator('#chapter option').first.wait_for(state='attached')
   history=f.locator('main>header .discovery-trigger')
   sheet=f.locator('dialog.discovery-sheet')
   for path,index,part in [('space',0,'реки'),('sky',2,'звезда'),('sky',3,'массу'),('universe',6,'протон')]:
    f.locator('#'+path).click()
    p.wait_for_timeout(120)
    f.locator('#position').fill(str(index*200))
    p.wait_for_timeout(150)
    history.click()
    expect(sheet.locator('h2')).to_contain_text(part)
    if path=='sky' and index==2:p.screenshot(path=out/('andromeda-history'+str(width)+'.png'))
    sheet.locator('.discovery-close').click()
    expect(f.locator('#position')).to_have_value(str(index*200))
   f.locator('#options').get_by_text('Ранняя шкала').click()
   f.locator('#micro').fill('294')
   f.locator('#microSheet .discovery-trigger').click()
   expect(sheet.locator('h2')).to_contain_text('гелия')
   p.keyboard.press('Escape')
   expect(f.locator('#micro')).to_have_value('294')
   expect(f.locator('#microSheet')).to_be_visible()
   print(width,errors,flush=True)
   assert not errors,errors
   p.close()
finally:server.terminate()
