from pathlib import Path
import tempfile,os
from playwright.sync_api import sync_playwright,expect
source=Path(__file__).resolve().parents[2]/'science_labs.html'
out=Path(os.environ.get('REVIEW_DIR') or tempfile.mkdtemp())
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [390,1440]:
  p=b.new_page(viewport={'width':width,'height':920},is_mobile=width==390,has_touch=width==390)
  p.set_default_timeout(4500)
  failures=[]
  p.on('pageerror',lambda e:failures.append(str(e)))
  p.route('**/*',lambda r:r.fulfill(body=source.read_text(),content_type='text/html') if r.request.url=='https://local.test/' else r.abort())
  p.goto('https://local.test/#chemistry/lab/silver',timeout=30000)
  lab=p.locator('.cl-lab')
  def tab(name):lab.locator('.cl-views').get_by_text(name,exact=True).click()
  lab.get_by_text('Проволока покроется серебром, раствор поголубеет').click()
  slider=lab.locator('.cl-timeline input')
  for i in [0,50,100,50]:
   slider.fill(str(i))
   lab.locator('.cl-scene').screenshot(path=out/f'silver{i}-{width}.png')
  for key,donor,receiver in [('silver','Cu','Ag⁺'),('iodine','C₆H₈O₆','I₂'),('zinc-cell','Zn','Cu²⁺'),('copper','Fe','Cu²⁺')]:
   lab.locator('select').first.select_option(key)
   tab('Электроны')
   lab.get_by_role('button',name='Да',exact=True).click()
   lab.get_by_role('button',name=receiver,exact=True).first.click()
   lab.get_by_role('button',name=donor,exact=True).last.click()
   task=lab.locator('.cl-transfer')
   for i in range(1,5):
    task.get_by_role('button',name='Окисление ×'+str(i)).click()
    for j in range(4,0,-1):
     task.get_by_role('button',name='Восстановление ×'+str(j)).click()
     task.get_by_text('Проверить перенос').click()
     delta=i*2-j*(1 if key=='silver' else 2)
     expect(task.get_by_role('status')).to_contain_text('Не хватает' if delta<0 else 'получателя' if delta>0 else 'Сократи' if i>1 else 'Верно')
   assert task.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
   if key=='silver':
    for name in ['Окисление ×1','Восстановление ×2','Проверить перенос']:task.get_by_role('button',name=name).click()
    task.screenshot(path=out/f'transfer{width}.png')
    tab('Коэффициенты')
    for ionic in [False,True]:
     if ionic:lab.get_by_role('button',name='Ионное',exact=True).click()
     lab.locator('.cl-details summary').click()
     lab.locator('.cl-details').get_by_role('button',name='заряд' if ionic else 'O',exact=True).click()
     for vals in [[1,1,1,1],[1,2,1,2]]:
      for field,n in zip(lab.locator('.cl-term input').all(),vals):field.fill(str(n))
      lab.get_by_text('Проверить коэффициенты').click()
      expect(lab.locator('.cl-feedback')).to_contain_text('Верно' if vals[1]==2 else 'Сверь')
     expect(lab.locator('.cl-ledger')).to_contain_text('Значения совпадают')
     expect(lab.locator('.cl-ledger')).to_contain_text('2 × 1 = 2' if ionic else '2 × 3 = 6')
     lab.locator('.cl-details').screenshot(path=out/(('charge' if ionic else 'oxygen')+str(width)+'.png'))
    tab('Электроны')
    expect(task.get_by_role('status')).to_contain_text('Верно')
    tab('Опыт')
    expect(slider).to_have_value('50')
  for formula in ['AgNO₃','Cu(NO₃)₂']:
   p.locator('.demo-bar a[href="#chemistry"]').click()
   search=p.locator('#table-target').get_by_role('searchbox')
   search.fill(formula)
   search.press('Enter')
   card=p.locator('.bond-dialog')
   expect(card).to_be_visible()
   for title in ['Электронные пары','Формула Льюиса','Электронные конфигурации','Строение']:
    card.get_by_role('button',name=title,exact=True).click()
   card.locator('a[href="#chemistry/lab/silver"]').first.click()
   expect(lab.locator('select').first).to_have_value('silver')
   p.locator('.cl-restore').click()
   expect(card).to_be_visible()
   card.get_by_role('button',name='Закрыть вещество').click()
  assert not failures,failures
  print(width,'64 transfers OK',flush=True)
  p.close()
