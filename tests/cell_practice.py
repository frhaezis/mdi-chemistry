"""Return to exact paused frames from biology practice and persist a course mark."""
import os,pathlib,subprocess,tempfile
from playwright.sync_api import sync_playwright,expect
out=pathlib.Path(os.environ.get('REVIEW_DIR') or tempfile.mkdtemp())
out.mkdir(exist_ok=True,parents=True)
server=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
 url=server.stdout.readline().strip()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  teacher=browser.new_page()
  headers={'Origin':url.rstrip('/')}
  assert teacher.request.post(url+'api/auth/login',headers=headers,data={'role':'teacher','password':'teacher-test-90'}).ok
  for width in [1440,390]:
   password='practice-user-'+str(width)
   headers['Cookie']='; '.join(c['name']+'='+c['value'] for c in teacher.context.cookies())
   assert teacher.request.post(url+'api/teacher/students',headers=headers,data={'firstName':'Анна','lastName':'Учебная','password':password,'subjects':['biology']}).ok
   p=browser.new_page(viewport={'width':width,'height':870},is_mobile=width==390,has_touch=width==390)
   p.set_default_timeout(3500)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   assert p.request.post(url+'api/auth/login',headers={'Origin':url.rstrip('/')},data={'role':'student','password':password}).ok
   paused=[]
   if width==1440:
    # Leave the last ER mesh in flight until the other lesson is visible.
    # Keep the phone's normal network timing as a separate exercise.
    asset='**/shared/cells/er.bin'
    p.route(asset,lambda route:paused.append(route),times=1)
    with p.expect_request(asset,timeout=20000):
     p.goto(url+'#biology')
   else:
    p.goto(url+'#biology')
   def button(title):return p.get_by_role('button',name=title,exact=True).first
   button('Схемы').click()
   if width==1440:
    assert len(paused)==1
    paused.pop().continue_()
   button('Животная').click()
   button('Синтез и доставка фермента').click()
   panel=p.locator('.bio-delivery-panel:visible')
   position=panel.locator('input[type=range]')
   modal=p.locator('dialog.bio-explorer-dialog[open]')
   def launch():
    panel.get_by_text('Задания по этапу',exact=True).click()
    expect(modal.locator('.oge-answers')).to_be_visible()
   def leave():modal.get_by_text('← К модели клетки',exact=True).click()
   def answer(value):
    modal.locator(f'input[value="{value}"]').check()
    modal.get_by_text('Проверить',exact=True).click()
   for i in range(8):
    position.fill(str(i*100+61))
    launch()
    expect(modal.locator('legend')).not_to_be_empty()
    if i==1:
     answer(1)
     expect(modal.locator('.oge-feedback')).to_contain_text('Сплайсинг')
     p.screenshot(path=out/f'splice-task{width}.png')
    leave()
    expect(position).to_have_value(str(i*100+61))
   position.fill('161')
   launch()
   expect(modal.locator('input[value="1"]')).to_be_checked()
   answer(0)
   for correct in (0,1):
    modal.get_by_text('Следующее задание →',exact=True).click()
    answer(correct)
   modal.get_by_text('Показать результат').click()
   expect(modal).to_contain_text('2 из 3')
   modal.get_by_text('Отметить тему как изученную').click()
   expect(modal).to_contain_text('Тема отмечена в чеклисте.')
   leave()
   expect(position).to_have_value('161')
   button('Закрыть маршрут').click()
   button('Энергетический обмен').click()
   panel=p.locator('.bio-energy-panel:visible')
   for title in ['Гликолиз','Окисление пирувата','Цикл Кребса','Перенос электронов','Протонный градиент','Синтез АТФ']:
    panel.get_by_role('button',name=title,exact=True).click()
    launch()
    expect(modal).to_contain_text(title)
    leave()
   panel.get_by_role('button',name='Лактатный путь').click()
   panel.get_by_role('button',name='Регенерация НАД⁺').click()
   launch()
   expect(modal.locator('legend')).to_contain_text('брожении')
   leave()
   # Returning must finish the deferred geometry pass without blocking
   # the button for the duration of a cold WebGL render.
   button('Клетка в 3D').click()
   p.wait_for_function("document.querySelector('.bc-lines path')?.hasAttribute('d')",timeout=30000)
   expect(p.locator('.bc-stage canvas')).to_have_attribute('aria-busy','false')
   expect(p.locator('.bc-fallback')).to_be_hidden()
   p.reload()
   button('Курс ОГЭ').click()
   p.locator('.oge-filters:visible input').fill('ДНК, РНК')
   expect(p.get_by_label('Изучено · ДНК, РНК и синтез белка',exact=True)).to_be_checked()
   assert not errors,errors
   p.close()
finally:
 server.terminate()
