"""Individual sections in the built Pages app using only isolated test accounts."""
import os,subprocess
from playwright.sync_api import sync_playwright,expect
server=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
 url=server.stdout.readline().strip()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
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
  assert post(teacher,'teacher/students',dict(firstName='Тест',lastName='Ученик',subjects=['biology','chemistry'],password='example-0001')).ok
  def get(p,path):
   return p.request.get(url+path,headers=signed(p))
  student=page('student','example-0001')
  teacher.goto(url+'#teacher')
  teacher.set_viewport_size(dict(width=375,height=800))
  teacher.get_by_text('Тест Ученик',exact=True).click()
  teacher.locator('.access-panel > summary').first.click()
  teacher.get_by_role('button',name='Только таблица').click()
  teacher.get_by_role('button',name='Сохранить доступ').click()
  expect(teacher.get_by_text('Доступ обновлён.')).to_be_visible()
  assert teacher.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  teacher.locator('.access-sections').screenshot(path='/tmp/sections.png')
  profile=get(teacher,'api/teacher/students').json()['students'][0]
  assert set(profile['subjects'])=={'biology','chemistry'} and profile['sections']['biology']==[]
  blocked=[]
  student.on('response',lambda r: blocked.append(r.url) if r.status>=400 else None)
  def check(subjects,route,selector,closed=()):
   print(subjects,route,flush=True)
   res=post(teacher,'teacher/students/access',dict(id=profile['id'],subjects=list(subjects),sections=subjects))
   assert res.ok,res.text()
   student.goto(url+'?case='+str(id(subjects))+route)
   student.reload()
   expect(student.locator(selector).first).to_be_visible()
   # Finish the asynchronous specimen request under its own permissions.
   # Revoking access on the page heading alone races the module loader.
   if route=='#biology' and subjects.get('biology')==['explore']:
    expect(student.locator('.bc-stage-body canvas')).to_have_attribute('aria-busy','false',timeout=30000)
    assert get(student,'shared/cells/specimen-art.js').status==200
   for path in closed:assert get(student,path).status==403,path
   assert not errors,errors
   assert not blocked,blocked
  check(dict(chemistry=['table','substances','homework'],biology=[]),'#biology','#table-target .element',['biology-explorer.js','chemistry-lab.js','data/chemistry-ege-topics.json'])
  check(dict(chemistry=['table'],biology=['ege']),'#table','#table-target .element',['substances.js','data/homework.json','api/student/draft','api/biology/oge-progress','biology-explorer.js'])
  expect(student.locator('#homework-open')).to_be_hidden()
  check(dict(chemistry=['homework']),'#homework','[data-question="a1"]',['chemistry-library.js'])
  check(dict(chemistry=['lab']),'#chemistry/lab','.cl-picker',['substances.js'])
  check(dict(biology=['explore']),'#biology','.ex-heading',['biology-oge.js','data/biology-oge-topics.json'])
  check(dict(biology=['oge']),'#biology/oge','#biology-explorer input',['data/biology-ege-topics.json','shared/cells/specimen-art.js','shared/cells/cell-v2.bin'])
  check(dict(biology=['ege']),'#biology/ege','#view-ege input:visible',['data/biology-oge-topics.json'])
  check(dict(biology=['intro'],chemistry=['table']),'#biology/intro','.tx-hero',['biology-explorer.js'])
  check(dict(physics=['explore']),'#physics','#physics-explorer > *',['physics-school.js'])
  check(dict(physics=['atlas']),'#physics/atlas','#view-physics-atlas > *',['physics-explorer.js'])
  check(dict(chemistry=[],biology=[]),'#physics','#view-account',['data/homework.json','data/biology-atlas.js'])
  print('OK')
finally:
 server.terminate()
