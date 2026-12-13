"""Run after node reports/build.mjs --pages. Set REVIEW_DIR to keep browser captures."""
from playwright.sync_api import sync_playwright,expect
import subprocess,pathlib,os,tempfile
out=pathlib.Path(os.environ.get('REVIEW_DIR') or tempfile.mkdtemp())
out.mkdir(exist_ok=True,parents=True)
s=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
 url=s.stdout.readline().strip()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
  for width in [1440,390]:
   p=b.new_page(viewport={'width':width,'height':940 if width>400 else 844},has_touch=width<400,is_mobile=width<400)
   p.set_default_timeout(6000)
   failures=[]
   p.on('pageerror',lambda e:failures.append(str(e)))
   p.on('response',lambda r:failures.append((r.status,r.url)) if r.status>=400 else None)
   assert p.request.post(url+'api/auth/login',headers={'Origin':url.rstrip('/')},data={'role':'teacher','password':'teacher-test-90'}).ok
   def go(route):p.goto(url+'#'+route);p.wait_for_timeout(240)
   def btn(name):return p.get_by_role('button',name=name,exact=True).first
   def shot(name,selector=None):
    p.wait_for_timeout(180)
    if selector:p.locator(selector).first.screenshot(path=out/(name+str(width)+'.png'))
    else:p.screenshot(path=out/(name+str(width)+'.png'))
    assert p.evaluate('document.body.scrollWidth')<=width, (name,width)
   go('biology');btn('Клетка').click();btn('Животная').click()
   btn('Энергетический обмен').click()
   panel=p.locator('.bio-energy-panel')
   for kind in ['animal','plant','fungus','bacterium','archaeon']:
    p.locator('[data-cell-type='+kind+']').click()
    panel.get_by_role('group',name='Этапы энергетического обмена').get_by_role('button').last.click()
    btn('Опыт с мембраной').click()
    lab=panel.locator('.bio-coupling')
    expect(panel.locator('.bio-energy-zoom')).to_be_hidden()
    slide=lab.locator('input')
    for title,values in [('Нет O₂',[0,2,2]),('Синтаза закрыта',[7,149,0]),('Утечка H⁺',[218,38,38])]:
     lab.get_by_role('button',name=title).click()
     slide.fill('999')
     actual=[int(e.inner_text().split()[0]) for e in lab.locator('.bc-indicators b').all()]
     assert actual==values,(title,actual)
    slide.fill('560')
    if kind=='animal':
     shot('coupling','.bio-coupling')
     lab.locator('.discovery-trigger').click()
     p.keyboard.press('Escape')
     expect(slide).to_have_value('560')
    btn('Вернуться к этапу').click()
    expect(panel.locator('.bio-energy-zoom')).to_be_visible()
    expect(panel.locator('.bio-energy-step h3')).to_have_text('Синтез АТФ')
   btn('Животная').click()
   stories=set()
   for mode in ['Аэробное дыхание','Лактатный путь']:
    btn(mode).click()
    for stage in panel.get_by_role('group',name='Этапы энергетического обмена').get_by_role('button').all():
     stage.click()
     panel.locator('.discovery-trigger').click()
     stories.add(p.locator('.discovery-sheet h2').inner_text())
     p.keyboard.press('Escape')
     expect(stage).to_have_attribute('aria-pressed','true')
   assert len(stories)==7,stories
   assert not failures,failures
   p.close()
finally:
 s.terminate()
