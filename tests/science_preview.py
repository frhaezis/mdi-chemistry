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
   go('table');shot('chem')
   search=p.locator('#table-target').get_by_role('searchbox')
   for f in ['H2O','NaCl','SiO2','CuSO4.5H2O','C12H22O11']:
    search.fill(f);search.press('Enter')
    tabs=p.locator('.cm-tabs button,.ions-tabs button')
    expect(tabs).to_have_count(4)
    if f=='H2O':
     panel=p.locator('.cc-balance').first
     panel.locator('summary').click()
     inputs=panel.locator('input')
     inputs.first.fill('7')
     expect(panel.locator('[role=status]')).to_contain_text('больше')
     for inp in inputs.all():inp.fill('2')
     expect(panel.locator('[role=status]')).to_contain_text('Сократи')
     panel.get_by_role('button',name='Заново').click()
     expect(panel.locator('[role=status]')).to_contain_text('Готово')
     inputs.first.fill('2')
     shot('balance','.cc-balance[open]')
     panel.locator('summary').click()
    if f in ['H2O','NaCl']:shot('model-'+f,'.bond-dialog')
    for tab in tabs.all():tab.click()
    if f in ['H2O','SiO2']:shot('detail-'+f,'.bond-dialog')
    p.keyboard.press('Escape')
   go('chemistry/lab/copper')
   p.locator('.cl-scene').wait_for()
   p.locator('.cl-timeline input').fill('88')
   shot('lab')
   go('biology');btn('Клетка').click();btn('Животная').click();shot('bio')
   btn('Сравнить клетки').click()
   grid=p.locator('.bio-contrasts')
   expect(grid.locator('.bio-thumbnail')).to_have_count(5)
   for label in ['Оболочки','Синтез белка','Где ДНК?','Дыхательная цепь']:
    p.get_by_role('dialog').get_by_role('button',name=label,exact=True).click()
   shot('compare','.ex-dialog[open]')
   grid.get_by_role('button',name='Растительная').click()
   expect(p.locator('.bio-cell-overlay h3')).to_contain_text('Митохондрия')
   btn('Закрыть подсказку о структуре').click()
   for kind in ['bacterium','archaeon','fungus','plant']:
    p.locator('[data-cell-type='+kind+']').click()
    shot(kind,'.bio-cell-stage')
   btn('Животная').click()
   btn('Энергетический обмен').click()
   p.get_by_role('group',name='Этапы энергетического обмена').get_by_role('button').last.click()
   shot('atp','.bio-energy-panel')
   go('physics/atlas/matter-isotherm')
   shot('gas','.pe-experiment')
   for pressure in [100,150,200,200]:
    p.locator('.pa-slider input').fill(str(pressure))
    btn('Запомнить измерение').click()
   p.locator('.pa-readings summary').click()
   expect(p.locator('.pa-readings tbody tr')).to_have_count(3)
   p.locator('.pa-readings button').first.click()
   expect(p.locator('.pa-stored')).to_contain_text('600 кПа·л')
   expect(p.locator('.pa-stored')).to_contain_text('100 кПа')
   shot('measurements','.pa-workbench')
   go('physics/atlas/quantum-hydrogen-ionization')
   shot('orbital','.pe-experiment')
   go('physics');btn('Версия 3 · От берега к Вселенной').click()
   fr=p.frame_locator('iframe.physics-carousel:visible')
   fr.locator('#chapter option').first.wait_for(state='attached')
   p.wait_for_timeout(800);shot('river','iframe.physics-carousel:visible')
   fr.locator('#chapter').select_option(index=4);p.wait_for_timeout(750)
   shot('earth','iframe.physics-carousel:visible')
   for sub in ['physics','biology','chemistry']:
    go(sub+'/ege');btn('Олимпиадная лаборатория').click()
    for i in range(3):
     p.locator('.iv-picker:visible').select_option(index=i)
     if width==1440:
      btn('Записать замер').click();btn('Показать модель').click()
      p.locator('.iv-instrument:visible button').nth(1).click()
      p.locator('.iv-instrument:visible input').press('End');btn('Записать замер').click()
      expect(p.locator('.iv-study:visible').get_by_text('Сохранено в аккаунте.',exact=True)).to_be_visible()
     else:
      expect(btn('Скрыть модель')).to_be_visible()
      expect(p.locator('.iv-study:visible tbody tr')).to_have_count(2)
     p.locator('.iv-study:visible .discovery-trigger').click()
     expect(p.locator('.discovery-sheet')).to_be_visible();p.keyboard.press('Escape')
    shot(sub+'-challenge')
   assert not failures,failures
   p.close()
finally:s.terminate()
