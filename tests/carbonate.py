"""Two branches of the CaCO3 precipitation curve."""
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
   sel.select_option('limewater')
   def hit(t):lab.get_by_role('button',name=t,exact=True).click()
   hit('Раствор станет красным')
   hit('Весь опыт на одном графике')
   slider=lab.locator('.cl-carbonate-slider input')
   for n in (50,100,150,200):
    slider.fill(str(n))
    expect(sel).to_have_value('limewater' if n<=100 else 'excess-co2')
    expect(lab.locator('output')).to_contain_text('· '+str(min(n,200-n))+' мг')
    hit('Записать в тетрадь')
   hit('В обоих масса вырастет')
   hit('Проверить порцией CO₂')
   expect(lab).to_contain_text('Во втором стакане')
   for n in [60,160]:
    slider.fill(str(n))
    lab.locator('.cl-carbonate').evaluate("e=>e.scrollIntoView({block:'start'})")
    p.wait_for_timeout(350)
    p.screenshot(path=out/f'carbon-{n}-{width}.png')
    assert lab.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    tab('Тетрадь')
    expect(lab).to_contain_text('1,50 ммоль CO₂ → 50 мг')
    if n==60:expect(lab).to_contain_text('Раствор станет красным')
    for t in ['Коэффициенты','Электроны','Частицы и продукты','Опыт']:tab(t)
    expect(slider).to_have_value(str(n))
   hit('К отдельной стадии')
   expect(lab.locator('.cl-timeline input')).to_have_value('60')
   assert not errors,errors
   p.close()
finally:
 server.terminate()
