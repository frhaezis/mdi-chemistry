"""Run after node reports/preview-labs.mjs. Block all external requests."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [1440,390]:
  p=b.new_page(viewport={'width':width,'height':870},is_mobile=width==390,has_touch=width==390)
  p.set_default_timeout(3700)
  failures=[]
  p.on('pageerror',lambda e:failures.append(str(e)[:160]))
  p.on('console',lambda msg:print(msg.text[:170]) if msg.type=='error' else None)
  p.route('**/*',lambda r:r.fulfill(body=Path(__file__).resolve().parents[2].joinpath('science_labs.html').read_text(),content_type='text/html') if r.request.url=='https://local.test/' else r.abort())
  p.goto('https://local.test/')
  p.emulate_media(reduced_motion='reduce')
  p.locator('.demo-bar a[href="#biology"]').click()
  toggle=p.locator('#oge')
  toggle.click()
  checkbox=p.locator('#view-ege').get_by_label('Изучено · ДНК, РНК и синтез белка',exact=True)
  expect(checkbox).not_to_be_checked()
  toggle.click()
  def choose(name):p.get_by_role('button',name=name,exact=True).first.click()
  choose('Синтез и доставка фермента')
  choose('Задания по этапу')
  modal=p.locator('dialog.bio-explorer-dialog[open]')
  for i,correct in enumerate([0,0,1]):
   modal.locator(f'input[value="{correct}"]').check()
   choose('Проверить')
   choose('Следующее задание →' if i<2 else 'Показать результат')
  choose('Отметить тему как изученную')
  expect(modal).to_contain_text('Тема отмечена в чеклисте.')
  choose('← К модели клетки')
  toggle.click()
  expect(checkbox).to_be_checked()
  assert not failures,failures
  p.close()
