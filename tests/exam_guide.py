import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 for width in [390,1440]:
  p=b.new_page(viewport={'width':width,'height':870},is_mobile=width==390,has_touch=width==390)
  p.set_default_timeout(5000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  for course in ['biology-oge','biology-ege','chemistry-ege','physics-ege']:
   data=json.loads(Path('site/data/'+course+'-guide.json').read_text())
   p.goto('http://127.0.0.1:3000/labs#'+course.replace('-','/'),timeout=60000)
   g=p.locator('.exam-guide:visible')
   g.locator(':scope > summary').click()
   assert 'doc.fipi.ru/' in g.locator(':scope > a').get_attribute('href')
   if course.endswith('-ege'):
    assert [r[0] for r in data['drills']]==list(range(1,sum(data['summary'][:2])+1))
    assert sum(r[1] for r in data['drills'])==data['summary'][2]
   expected={'biology-ege':'1211122212221222222213333433','chemistry-ege':'1111122211111221111112221111224534','physics-ege':'11112211221112212211322334'}
   if course in expected:
    assert ''.join(str(r[1]) for r in data['drills'])==expected[course]
   for index,(number,_,_,_,_,_,steps) in enumerate(data['drills']):
    g.locator('.eg-picker select').select_option(str(index))
    assert g.locator('.eg-review').nth(1).locator('p').first.text_content()
    assert g.locator('.eg-review').nth(1).locator('p').last.text_content()
    if course=='chemistry-ege' and number==29:
     g.locator('textarea').fill('Fe + CuSO')
     g.get_by_label('Нижний индекс 4',exact=True).click()
     expect(g.locator('textarea')).to_have_value('Fe + CuSO₄')
    for i,(_,correct,_,_) in enumerate(steps):
     f=g.locator('.eg-step').nth(i)
     for val,ok in [('9999',False),(str(correct).replace('.',','),True)]:
      f.locator('input').fill(val)
      f.evaluate('f=>f.requestSubmit()')
      assert f.locator('.eg-ok').count()==int(ok)
    if (course,number) in [('physics-ege',20),('chemistry-ege',1),('biology-ege',7)]:
     f.locator('input').fill(str(correct)[::-1])
     f.evaluate('f=>f.requestSubmit()')
     expect(f.locator('.eg-ok')).to_be_visible()
    assert 'Все шаги' in g.inner_text()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    if number in (5,9,13,21,23,25,26,29,33,34):g.screenshot(path=os.getenv('REVIEW_DIR','/tmp')+f'/exam27-{course}-{number}-{width}.png')
    back=g.get_by_role('button',name='Повторить тему в курсе')
    back.click()
    expect(p.locator('.oge-exercise:visible')).to_be_visible()
    p.locator('.oge-exercise:visible button').first.click()
    expect(back).to_be_focused()
   print(width,course,errors,flush=True)
   assert not errors
  p.close()
