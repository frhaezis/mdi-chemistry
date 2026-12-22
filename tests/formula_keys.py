"""Use the built Pages app and exercise the real on-screen keyboard with touch and mouse."""
from playwright.sync_api import sync_playwright,expect
import os,subprocess
from pathlib import Path
out=Path(os.environ.get('REVIEW_DIR','/tmp'))
server=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
 url=server.stdout.readline().strip()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [390,1440]:
   p=b.new_page(viewport={'width':width,'height':910},has_touch=width==390,is_mobile=width==390)
   p.set_default_timeout(5000)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   assert p.request.post(url+'api/auth/login',headers={'Origin':url.rstrip('/')},data={'role':'teacher','password':'teacher-test-90'}).ok
   def click(locator):
    if width==390:locator.tap()
    else:locator.click()
   def button(title):return p.get_by_role('button',name=title,exact=True)
   def shot(name):
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),name
    p.screenshot(path=out/f'{name}-{width}.png')
   def guide(count):
    g=p.locator('.exam-guide:visible')
    click(g.locator(':scope > summary'))
    expect(g.locator('option')).to_have_count(count)
    return g.locator('.eg-picker select')
   p.goto(url+'#biology')
   expect(button('Схемы')).to_be_visible()
   row=p.locator('.bio-courses')
   assert row.locator('>*').all_text_contents()==['Вступительные','Курс ОГЭ','Курс ЕГЭ','ДЗ']
   expect(row.get_by_role('link',name='Домашняя работа по биологии')).to_have_attribute('href','#biology/homework')
   assert len(set(row.evaluate('e=>[...e.children].map(c=>c.offsetTop)')))==1
   shot('biology-buttons')
   click(button('Курс ОГЭ'))
   expect(button('Практикум по формату ОГЭ')).to_be_visible()
   guide(2)
   click(row.get_by_text('Курс ЕГЭ',exact=True))
   expect(button('Практикум по формату ЕГЭ')).to_be_visible()
   guide(28)
   p.goto(url+'#physics/ege')
   guide(26)
   p.goto(url+'#chemistry/lab')
   expect(button('Провести опыт')).to_be_visible()
   shot('lab-start')
   click(button('Тетрадь'))
   def formula(field,keys):
    field.fill('2HO')
    field.evaluate('e=>e.setSelectionRange(2,2)')
    click(keys.get_by_label('Нижний индекс 2',exact=True))
    expect(field).to_have_value('2H₂O')
    field.evaluate('e=>e.setSelectionRange(0,4)')
    click(keys.get_by_label('Стрелка реакции',exact=True))
    expect(field).to_have_value('→')
    field.fill('SO')
    click(keys.get_by_label('Нижний индекс 4',exact=True))
    click(keys.get_by_text('Заряды и знаки'))
    click(keys.get_by_label('Верхний индекс 2',exact=True))
    click(keys.get_by_label('Отрицательный заряд'))
    expect(field).to_have_value('SO₄²⁻')
   formula(p.locator('.cl-notes'),p.locator('.formula-keys:visible'))
   click(button('Опыт'));click(button('Тетрадь'))
   expect(p.locator('.cl-notes')).to_have_value('SO₄²⁻')
   p.goto(url+'#chemistry/ege')
   picker=guide(34)
   picker.select_option('28')
   draft=p.locator('.exam-guide:visible textarea')
   formula(draft,p.locator('.exam-guide:visible .formula-keys'))
   picker.select_option('29')
   expect(draft).to_have_value('')
   picker.select_option('28')
   expect(draft).to_have_value('SO₄²⁻')
   click(button('Практикум по формату ЕГЭ'))
   field=p.locator('.oge-case textarea:visible')
   formula(field,p.locator('.formula-keys:visible'))
   solution='Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑\nCO₃²⁻ + 2H⁺ → H₂O + CO₂↑\nВидны пузырьки газа.'
   field.fill(solution)
   field.evaluate('e=>e.scrollIntoView({block:"center"})')
   shot('formula')
   tabs=p.locator('.oge-exercise:visible .oge-case-footer button')
   click(tabs.nth(1));click(tabs.first)
   expect(field).to_have_value(solution)
   click(button('← К чеклисту'))
   click(button('Олимпиадная лаборатория'))
   formula(p.locator('.iv-stage textarea').first,p.locator('.iv-stage .formula-keys').first)
   assert not errors,errors
   print(width,'OK',flush=True)
   p.close()
finally:server.terminate();server.wait()
