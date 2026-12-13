"""First lesson in the built Pages app using only isolated test accounts."""
import os,subprocess
from playwright.sync_api import sync_playwright,expect
server=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
 url=server.stdout.readline().strip()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  errors=[]
  def page(role,password):
   p=b.new_page()
   p.set_default_timeout(4000)
   p.on('pageerror',lambda e: errors.append(str(e)))
   p.on('response',lambda r:print('blocked',r.url,flush=True) if r.status>=400 else None)
   assert post(p,'auth/login',dict(role=role,password=password)).ok
   return p
  def signed(p):return {'Cookie':'; '.join(c['name']+'='+c['value'] for c in p.context.cookies())}
  def post(p,path,data):
   return p.request.post(url+'api/'+path,data=data,headers={'Origin':url.rstrip('/'),**signed(p)})
  teacher=page('teacher','teacher-test-90')
  for name in ['Тест','Пример']:
   assert post(teacher,'teacher/students',dict(firstName=name,lastName='Ученик',subjects=['biology','chemistry'],password=name+'-student-23')).ok
  teacher.goto(url+'#teacher')
  teacher.get_by_text('Тест Ученик',exact=True).click()
  teacher.locator('.access-panel > summary:visible').filter(has_text='Биология').first.click()
  teacher.get_by_role('button',name='Только первый урок').click()
  teacher.get_by_role('button',name='Сохранить доступ',exact=True).click()
  expect(teacher.get_by_text('Доступ обновлён.')).to_be_visible()
  teacher.get_by_role('link',name='Посмотреть первый урок').click()
  expect(teacher.locator('.tx-hero')).to_be_visible()
  other=page('student','Пример-student-23')
  assert other.request.get(url+'data/biology-ege-guide.json',headers=signed(other)).ok
  p=page('student','Тест-student-23')
  for path in ['data/biology-ege-guide.json','biology-explorer.js','api/biology/oge-progress','api/teacher/students','data/elements.json','physics-atlas.js']:
   assert p.request.get(url+path,headers=signed(p)).status==403,path
  p.route('https://api.inaturalist.org/**',lambda r:r.abort())
  p.goto(url+'#biology/ege')
  def click(label): p.get_by_role('button',name=label,exact=True).click()
  def shot(name):
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),name
   p.screenshot(path='/tmp/first-'+name+'.png',full_page=True)
  expect(p.locator('.tx-hero')).to_be_visible()
  assert p.url.endswith('#biology')
  shot('desktop')
  p.set_viewport_size(dict(width=390,height=844))
  shot('mobile')
  # Test the public catalog adapter with a fixture independent of internet access.
  p.unroute('https://api.inaturalist.org/**')
  def fixture(route):
   taxon={'name':'Vombatus ursinus','id':123,'rank':'species','preferred_common_name':'Короткошёрстный вомбат'}
   taxon['default_photo']={'medium_url':'https://static.inaturalist.org/photos/123/medium.jpg','attribution':'Test CC BY','license_code':'cc-by'}
   if '/taxa/123?' in route.request.url:
    taxon['ancestors']=[{'rank':'kingdom','name':'Animalia'},{'rank':'class','name':'Mammalia'},{'rank':'genus','name':'Vombatus'}]
   route.fulfill(json={'results':[taxon]},headers={'Access-Control-Allow-Origin':'*'})
  p.route('https://static.inaturalist.org/**',lambda r:r.fulfill(path='site/biology-specimens.webp',content_type='image/webp'))
  p.route('https://api.inaturalist.org/**',fixture)
  p.locator('.tx-form input').fill('вомбат')
  click('Искать в iNaturalist ↗')
  p.locator('.tx-choice').first.click()
  expect(p.locator('.tx-path')).to_contain_text('Млекопитающие')
  expect(p.locator('.tx-photo figcaption a')).to_have_text('Test CC BY')
  click('← Поиск')
  p.unroute('https://api.inaturalist.org/**')
  p.route('https://api.inaturalist.org/**',lambda r:r.abort())
  click('Слон')
  p.locator('.tx-choice').first.click()
  expect(p.locator('.tx-path button')).to_have_count(8)
  shot('tree')
  click('К общему ↑')
  click('Сравнить')
  click('Кошка')
  p.locator('.tx-choice').first.click()
  expect(p.locator('.tx-join')).to_contain_text('Млекопитающие')
  shot('compare')
  click('← Саванный слон')
  click('Тренажёр')
  for rank in ['Царство','Тип','Класс','Отряд','Семейство','Род','Вид']:click(rank)
  expect(p.locator('.tx-note')).to_contain_text('Верно')
  click('Найти ошибку')
  expect(p.locator('.tx-stack button')).to_have_count(7)
  for _ in range(10):
   click('Найти ошибку')
   expect(p.locator('.tx-stack button')).to_have_count(7)
  click('Кто ближе?')
  expect(p.locator('.tx-practice .tx-row button')).to_have_count(2)
  click('← К дереву');click('← Поиск');click('Бактерия')
  p.locator('.tx-choice').first.click()
  expect(p.locator('.tx-path')).not_to_contain_text('Эукариоты')
  click('← Поиск');click('Ромашка')
  shot('flowers')
  p.get_by_role('link',name='Мой аккаунт').click()
  click('Пароль и почта')
  expect(p.get_by_text('Смена пароля',exact=True)).to_be_visible()
  p.get_by_role('link',name='Вернуться к уроку').click()
  click('Домашка · Критерии живого')
  for i,correct in enumerate([[1],[1],[0],[0,2],[2]]):
   p.locator('.living-tools button').first.click()
   for idx in correct:p.locator('.oge-answers input').nth(idx).check()
   expect(p.locator('.tx-status')).to_have_text('Черновик сохранён')
   if i==0:
    shot('homework')
    p.reload();click('Домашка · Критерии живого')
    expect(p.locator('.oge-answers input').nth(1)).to_be_checked()
   click('Дальше →')
  p.locator('textarea').fill('Состоит из клеток и дышит. Размножение необходимо для сохранения вида.')
  click('Отправить учителю')
  expect(p.locator('.tx-work h2')).to_have_text('Работа отправлена')
  assert other.request.get(url+'api/biology/first-lesson',headers=signed(other)).json()['work'] is None
  teacher.goto(url+'#teacher')
  teacher.get_by_text('Тест Ученик',exact=True).click()
  teacher.locator('.access-panel > summary:visible').filter(has_text='Биология').click()
  teacher.locator('summary:visible').filter(has_text='Домашняя работа · Критерии живого').click()
  expect(teacher.get_by_text('Верно 5 из 5',exact=False)).to_be_visible()
  expect(teacher.get_by_text('Состоит из клеток и дышит.',exact=False)).to_be_visible()
  assert not errors,errors
  print('OK')
finally:server.terminate();server.wait()
