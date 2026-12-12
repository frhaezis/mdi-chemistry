"""Local SQLite + actual Pages Worker + simulated transactional mailbox. No external traffic."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import subprocess,tempfile
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
 box=Path(tmp)/'mail'
 server=(root/'reports/test-server.mjs').read_text().replace('import(\'./cloudflare/sqlite.mjs\')',"import('"+(root/'reports/cloudflare/sqlite.mjs').as_uri()+"')").replace("'./dist/pages/_worker.js'","'"+(root/'reports/dist/pages/_worker.js').as_uri()+"'").replace('DB:db,',"DB:db,GMAIL_APP_PASSWORD:'fake pass word',TEACHER_EMAIL:'teacher@example.org',")
 mock="""import {registerHooks} from 'node:module';
 process.env.TEST_MAILBOX='%s';
 registerHooks({resolve(specifier,context,next){
   return specifier==='cloudflare:sockets'?{shortCircuit:true,url:'%s'}:next(specifier,context)
 }});
 """%(box,(root/'tests/gmail-mock.mjs').as_uri())
 src=Path(tmp)/'test.mjs';src.write_text(mock+server)
 proc=subprocess.Popen(['node',str(src),'--pages'],stdout=subprocess.PIPE,text=True)
 try:
  url=proc.stdout.readline().strip()
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
   def headers(page):return {'Origin':url[:-1],'Cookie':'; '.join(c['name']+'='+c['value'] for c in page.context.cookies())}
   def post(page,path,**data):
    return page.request.post(url+'api/'+path,data=data,headers=headers(page))
   def mail(address):
    expect_code=box.read_text().split();assert expect_code[0]==address
    box.unlink();return expect_code[1]
   for role,width,password in [('teacher',1440,'teacher-test-90'),('student',390,'original-student')]:
    p=browser.new_page(viewport={'width':width,'height':844},has_touch=width==390,is_mobile=width==390)
    p.set_default_timeout(5000)
    other=browser.new_page()
    address=role+'@example.org'
    def login(page,secret):return post(page,'auth/login',role=role,password=secret)
    assert login(p,password).ok and login(other,password).ok
    teacher=role=='teacher'
    if teacher:
     r=post(p,'teacher/students',firstName='Ира',lastName='Петрова',subjects=['biology'],password='original-student');assert r.ok,(r.status,r.text())
    else:
     import json
     topic=json.loads((root/'site/data/biology-oge-topics.json').read_text())[0]['topics'][0][0]
     assert post(p,'biology/oge-progress',topic=topic,mark='studied',value=True).ok
    p.goto(url+('#teacher' if teacher else '#account'))
    p.get_by_text('Пароль и почта',exact=True).click()
    if not teacher:
     p.get_by_label('Адрес почты').fill(address)
     p.get_by_label('Пароль для подтверждения').fill(password)
     p.get_by_text('Получить код',exact=True).click()
     p.get_by_label('Код из письма').fill(mail(address))
     p.get_by_text('Подтвердить почту',exact=True).click()
     expect(p.get_by_text('Почта подтверждена.',exact=False)).to_be_visible()
    assert post(p,'auth/change',password='incorrect',newPassword='sample-replacement').status==400
    p.get_by_label('Текущий пароль').fill(password)
    p.get_by_label('Новый пароль,').fill('changed-'+role)
    p.get_by_label('Повторите пароль').fill('changed-'+role)
    p.get_by_text('Сменить пароль',exact=True).click()
    expect(p.locator('#forgot')).to_be_visible()
    assert not other.request.get(url+'api/session',headers=headers(other)).json()['signedIn']
    assert login(other,password).status==401 and login(other,'changed-'+role).ok
    assert post(p,'auth/recover',role=role,email='none@example.org').ok and not box.exists()
    p.locator('[value='+role+']').check()
    p.locator('#forgot').click()
    p.locator('#recover input[type=email]').fill(address)
    p.locator('#send').click()
    expect(p.locator('#finish')).to_be_visible()
    code=mail(address)
    args=dict(role=role,email=address,newPassword='restored-'+role,code=code)
    assert post(p,'auth/reset',**{**args,'code':code[::-1] if code!=code[::-1] else 'invalid'}).status==400
    p.locator('[name=code]').fill(code)
    for name in ['next','again']:p.locator('[name='+name+']').fill(args['newPassword'])
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.locator('#finish button').click()
    expect(p.locator('#forgot')).to_be_visible()
    assert post(p,'auth/reset',**args).status==400
    assert not other.request.get(url+'api/session',headers=headers(other)).json()['signedIn']
    assert login(other,'changed-'+role).status==401 and login(p,args['newPassword']).ok
    if teacher:admin=p
    else:
     assert p.request.get(url+'api/biology/oge-progress',headers=headers(p)).json()['marks'][topic]['studied']
     assert p.request.get(url+'api/session',headers=headers(p)).json()['subjects']==['biology']
     assert len(admin.request.get(url+'api/teacher/students',headers=headers(admin)).json()['students'])==1
    print(role,'OK',flush=True)
 finally:proc.terminate();proc.wait()
