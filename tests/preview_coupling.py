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
  def choose(name):p.get_by_role('button',name=name,exact=True).first.click()
  choose('Энергетический обмен')
  choose('Опыт с мембраной')
  choose('Утечка H⁺')
  slider=p.locator('.bio-coupling input')
  expect(slider).to_have_value('1000')
  expect(p.locator('.bc-indicators b').first).to_have_text('218 %')
  slider.fill('0')
  expect(p.locator('.bc-indicators b').first).to_have_text('100 %')
  choose('Вернуться к этапу')
  choose('Синтез и доставка фермента')
  dial=p.locator('.bio-route-dial input')
  dial.fill('567')
  choose('Сравнить сбои доставки')
  choose('Метка М6Ф есть')
  expect(p.locator('.sort-study strong').first).to_have_text('Вне клетки')
  p.keyboard.press('Escape')
  expect(dial).to_have_value('567')
  assert not failures,failures
  print(width,'Offline membrane experiment OK')
  p.close()
