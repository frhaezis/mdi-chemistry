"""Test a teacher-issued, revocable summary grant on a temporary database."""
import subprocess,os
from playwright.sync_api import sync_playwright,expect
server=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
 url=server.stdout.readline().strip()+'api/'
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  t=browser.new_page()
  t.set_default_timeout(5000)
  student=browser.new_page()
  anon=pw.request.new_context()
  def post(p,path,**data):
   headers={'Origin':url.split('/api')[0],'Cookie':'; '.join(c['name']+'='+c['value'] for c in p.context.cookies())}
   return p.request.post(url+path,headers=headers,data=data)
  assert post(t,'auth/login',role='teacher',password='teacher-test-90').ok
  assert post(t,'teacher/students',firstName='Тест',lastName='Скрыто',subjects=['biology','chemistry'],password='practice-000').ok
  assert post(student,'auth/login',role='student',password='practice-000').ok
  t.goto(url[:-4]+'#teacher')
  t.get_by_text('Тест Скрыто',exact=True).click()
  panel=t.get_by_text('Доступ к сводке · только чтение',exact=True)
  panel.click()
  t.get_by_text('Создать ключ на 7 дней',exact=True).click()
  field=t.get_by_label('Ключ сводки')
  headers={'Authorization':'Bearer '+field.input_value()}
  panel.click();expect(field).to_have_count(0)
  panel.click();expect(t.get_by_text('Отозвать доступ',exact=True)).to_be_visible()
  expect(field).to_have_count(0)
  assert anon.get(url+'summary').status==401
  assert anon.get(url+'summary',headers={'Authorization':headers['Authorization'][:-3]+'%%%'}).status==401
  assert anon.post(url+'summary',headers=headers).status==405
  assert anon.get(url+'teacher/students',headers=headers).status==401
  assert post(student,'teacher/summary',action='issue').status==403
  r=anon.get(url+'summary',headers=headers)
  assert r.ok and r.headers['cache-control']=='no-store'
  assert set(r.json())=={'firstName','subjects','lesson','progress'}
  assert r.json()['firstName']=='Тест' and 'Скрыто' not in r.text()
  assert set(r.json()['progress'])=={'oge-biology','ege-biology','ege-chemistry'}
  for entry in r.json()['progress'].values():assert set(entry)=={'total','studied','reviewed'}
  t.locator('.access-panel > summary').filter(has_text='Биология').first.click()
  t.get_by_role('button',name='Только первый урок').click()
  t.get_by_role('button',name='Сохранить доступ').click()
  expect(t.get_by_text('Доступ обновлён.')).to_be_visible()
  assert anon.get(url+'summary',headers=headers).json()['progress']=={'living':{'status':'not_started'}}
  t.get_by_text('Отозвать доступ',exact=True).click()
  expect(t.get_by_text('Создать ключ на 7 дней')).to_be_visible()
  assert anon.get(url+'summary',headers=headers).status==401
  t.get_by_text('Создать ключ на 7 дней',exact=True).click()
  new_headers={'Authorization':'Bearer '+field.input_value()}
  assert anon.get(url+'summary',headers=new_headers).ok
  assert post(student,'teacher/students/archive',archive=True).status==403
  t.once('dialog',lambda dialog:dialog.accept())
  t.get_by_role('button',name='В архив',exact=True).click()
  expect(t.get_by_text('Архив учеников · 1')).to_be_visible()
  expect(t.locator('.student-row')).to_have_count(0)
  assert anon.get(url+'summary',headers=new_headers).status==401
  cookie={'Cookie':'; '.join(c['name']+'='+c['value'] for c in student.context.cookies())}
  assert not student.request.get(url+'session',headers=cookie).json()['signedIn']
  assert post(student,'auth/login',role='student',password='practice-000').status==401
  t.get_by_text('Архив учеников · 1').click()
  t.once('dialog',lambda dialog:dialog.accept())
  t.get_by_role('button',name='Восстановить',exact=True).click()
  expect(t.locator('.student-row')).to_contain_text('Первый урок ОГЭ')
  assert not student.request.get(url+'session',headers=cookie).json()['signedIn']
  assert anon.get(url+'summary',headers=new_headers).status==401
  assert post(student,'auth/login',role='student',password='practice-000').ok
  print('OK')
finally:server.terminate();server.wait()
