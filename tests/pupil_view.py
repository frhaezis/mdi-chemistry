"""Assignment visibility, progress isolation and teacher preview on local Pages."""
import json, os, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
source=json.loads(Path('site/data/homework.json').read_text())['assignments'][0]
draft=json.loads(Path(os.environ['TEST_HOMEWORK_DRAFT']).read_text()) if 'TEST_HOMEWORK_DRAFT' in os.environ else dict(source,id='bond-02',number='02',title='Тест')
server=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True,env=dict(os.environ,TEST_HOMEWORK_DRAFT_JSON=json.dumps(draft,ensure_ascii=False)))
try:
 url=server.stdout.readline().strip()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  def post(p,path,data):
   return p.request.post(url+'api/'+path,data=data,headers={'Origin':url.rstrip('/'),**cookies(p)})
  def cookies(p):return {'Cookie':'; '.join(c['name']+'='+c['value'] for c in p.context.cookies())}
  def get(p,path):return p.request.get(url+path,headers=cookies(p))
  def login(role,password):
   p=b.new_page(viewport=dict(width=390,height=844))
   p.set_default_timeout(5000)
   p.on('pageerror',lambda e:print(e,flush=True))
   assert post(p,'auth/login',dict(role=role,password=password)).ok
   return p
  t=login('teacher','teacher-test-90')
  for name in ['Анна','Борис']:
   assert post(t,'teacher/students',dict(firstName=name,lastName='Тест',password=name+'-student-23',subjects=['chemistry'])).ok
  a,bob=[login('student',name+'-student-23') for name in ['Анна','Борис']]
  uid=get(t,'api/teacher/students').json()['students'][0]['id']
  def access(sections):
   assert post(t,'teacher/students/access',dict(id=uid,subjects=list(sections),sections=sections)).ok
  access(dict(chemistry=['table','substances','homework']))
  def roster():
   t.goto(url+'#teacher')
   t.get_by_text('Анна Тест',exact=True).click()
   expect(t.locator('.job-card:visible').first).to_be_visible()
  def toggle(i,on):
   card=t.locator('.job-card:visible').nth(i)
   card.locator('[type=checkbox]').set_checked(on)
   if on:card.locator('[type=date]').fill('2027-01-21')
   card.get_by_text('Сохранить ДЗ').click()
   expect(card.locator('.job-badge')).to_have_text('Открыто' if on else 'Закрыто')
  roster()
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  t.get_by_placeholder('Что сейчас изучаем').fill('Химическая связь')
  t.get_by_text('Сохранить тему',exact=True).click()
  expect(t.get_by_text('Тема сохранена.')).to_be_visible()
  assert get(t,'api/teacher/jobs?id='+uid).json()['topic']=='Химическая связь'
  def comment(index,number,text):
   panel=t.locator('.review-panel:visible').nth(index)
   if not panel.evaluate('p=>p.open'):panel.locator('summary').first.click()
   item=panel.locator('.review-item').nth(number)
   if not item.evaluate('p=>p.open'):item.locator('summary').click()
   item.locator('textarea').fill(text)
   item.get_by_text('Сохранить комментарий').click()
   expect(item.locator('.service-status')).to_have_text('Комментарий сохранён.' if text else 'Комментарий удалён.')
   assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   return item
  q1=source['parts'][0]['questions'][0]
  wrong=(q1['answer']+1)%len(q1['options'])
  for n,v in enumerate([wrong,wrong,q1['answer']],1):
   assert post(a,'student/draft',dict(assignment=source['id'],question=q1['id'],
       answer=dict(choice=v,attempts=n,firstChoice=wrong))).ok
  item=comment(0,0,'Повтори строение атома')
  expect(item.locator('.review-response')).to_have_count(3)
  expect(item.locator('[data-result=wrong]')).to_have_count(2)
  expect(item.locator('[data-result=right]')).to_have_count(1)
  assert get(bob,'api/teacher/review?id='+uid+'&job=atom-01').status==403
  assert get(bob,'api/student/draft?assignment=atom-01').json()['comments']=={}
  a.goto(url+'#homework/atom-01/1')
  expect(a.locator('.question .teacher-note')).to_contain_text('Повтори строение атома')
  comment(0,0,'')
  a.reload()
  expect(a.locator('.question').first).to_be_visible()
  expect(a.locator('.question .teacher-note')).to_have_count(0)
  toggle(1,True)
  assert get(a,'data/homework.json').json()['current']=='bond-02'
  assert 'bond-02' not in get(bob,'data/homework.json').text()
  assert get(bob,'api/student/draft?assignment=bond-02').status==404
  assert get(bob,'api/teacher/jobs?id='+uid).status==403
  assert get(bob,'data/homework.json?preview='+uid).status==401
  q=draft['parts'][0]['questions'][0]
  packet=dict(assignment='bond-02',question=q['id'],answer=dict(choice=q['answer'],firstChoice=q['answer'],attempts=1))
  assert post(a,'student/draft',packet).ok
  t.get_by_text('Глазами ученика',exact=True).first.click()
  expect(t.locator('.pupil-view')).to_contain_text('Анна Тест')
  expect(t.locator('nav .subject-locked')).to_have_text(['Биология','Физика'])
  t.locator('#homework-open').click()
  t.get_by_role('link',name='Открыть ДЗ',exact=True).click()
  expect(t.locator('#view-homework')).to_contain_text('21.01.2027')
  expect(t.locator('#view-homework input:checked')).to_have_count(1)
  expect(t.locator('#view-homework input:enabled')).to_have_count(0)
  assert post(t,'student/draft?preview='+uid,packet).status==403
  t.locator('.pupil-view a').click()
  roster()
  toggle(1,False)
  assert post(a,'student/draft',packet).status==404
  toggle(0,False)
  a.goto(url+'#homework')
  a.reload()
  expect(a.locator('#view-homework')).to_contain_text('Открытых работ пока нет')
  toggle(1,True)
  assert get(a,'api/student/draft?assignment=bond-02').json()['answers'][q['id']]['correct']
  access(dict(biology=['intro']))
  t.reload()
  roster()
  t.get_by_text('Глазами ученика',exact=True).first.click()
  expect(t.locator('.pupil-view')).to_contain_text('Анна Тест')
  expect(t.locator('.tx-hero')).to_be_visible()
  t.locator('.pupil-view a').click()
  roster()
  assert post(a,'biology/first-lesson',dict(answers=[[1],[],[],[],[]],submit=False,explanation='Мул растёт')).ok
  comment(0,0,'Хорошее наблюдение')
  item=comment(0,5,'Приведи второй пример')
  expect(item).to_contain_text('Мул растёт')
  a.goto(url+'?bio#biology')
  a.get_by_text('Домашка · Критерии живого').click()
  expect(a.locator('.teacher-note')).to_contain_text('Хорошее наблюдение')
  a.locator('.tx-steps button').last.click()
  expect(a.locator('.teacher-note')).to_contain_text('Приведи второй пример')
  toggle(0,False)
  assert get(a,'api/biology/first-lesson').status==403
  a.goto(url+'#biology')
  a.reload()
  expect(a.locator('.tx-hero')).to_be_visible()
  expect(a.get_by_text('Домашка · Критерии живого')).to_have_count(0)
  print('OK: teacher view, individual assignments, deadlines, closing and reopening')
finally:
 server.terminate()
