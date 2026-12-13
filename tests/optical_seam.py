from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import tempfile,os
root=Path(__file__).resolve().parents[2]
out=Path(os.environ.get('REVIEW_DIR') or tempfile.mkdtemp())
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 for width in [1440,390]:
  p=b.new_page(viewport={'width':width,'height':870},is_mobile=width==390,has_touch=width==390)
  p.set_default_timeout(6200)
  failures=[]
  p.on('pageerror',lambda e:failures.append(str(e)[:160]))
  p.on('console',lambda msg:print(msg.text[:170]) if msg.type=='error' else None)
  p.route('**/*',lambda r:r.fulfill(body=(root/'science_labs.html').read_text(),content_type='text/html') if r.request.url=='https://local.test/' else r.abort())
  p.goto('https://local.test/#physics/journey')
  f=p.locator('#coast').element_handle().content_frame()
  def el(id):return f.locator('#'+id)
  p.wait_for_timeout(1200)
  print(width,failures,el('title').text_content(),flush=True)
  el('universe').click()
  p.wait_for_timeout(800)
  def pos(i):
   el('position').fill(str(i))
   p.wait_for_timeout(145)
  def sample():
   return el('cosmos').evaluate("""c=>{
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let low=255,high=0,hash=0,total=0;
    for(let i=0;i<d.length;i+=4){
      const v=d[i]+d[i+1]+d[i+2];
      total+=v;
      hash=(Math.imul(hash,31)+v)|0;
      low=Math.min(low,v/3);high=Math.max(high,v/3);
    }
    return {low,high,hash,mean:total*4/(3*d.length)};
   }""")
  pos(600)
  p.wait_for_timeout(550)
  pos(799)
  before=sample()
  pos(800)
  white=sample()
  print(width,before,white,flush=True)
  assert abs(before['mean']-white['mean'])<2
  pos(996)
  dark=sample()
  print('point',dark,flush=True)
  assert dark['mean']<12 and dark['high']>160
  pos(1080)
  assert sample()['low']>=246
  pos(1130)
  assert sample()['high']-sample()['low']>30
  for i in [3,199,330,490,630,755,799,810,860,927,1002,1030,1081,1140,1180]:
   pos(i)
  for loop in range(2):
   points=[0,315,592,766,799,800,875,986,1020,1060,1110,1160]
   values=[]
   for i in points:
    pos(i)
    values.append(sample()['hash'])
   p.wait_for_timeout(450)
   assert sample()['hash']==values[-1]
   for i,expected in reversed(list(zip(points,values))):
    pos(i)
    assert sample()['hash']==expected,(width,i)
   el('stage').press('ArrowLeft')
   p.wait_for_timeout(180)
   assert sample()['hash']==values[0]
   el('stage').press('ArrowRight')
   p.wait_for_timeout(180)
   assert sample()['hash']==values[0]
  pos(840)
  rect=el('stage').bounding_box()
  x=rect['x']+rect['width']*.45
  y=rect['y']+rect['height']*.43
  if width==390:
   client=p.context.new_cdp_session(p)
   for direction in [-1,1]:
    def touch(kind,offset):
     client.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':y+offset}]})
    touch('touchStart',0)
    for offset in range(10,101,10):touch('touchMove',offset*direction)
    touch('touchEnd',0)
    p.wait_for_timeout(240)
    print('swipe',direction,el('position').input_value(),flush=True)
    assert abs(int(el('position').input_value())-(935 if direction<0 else 840))<=2
  else:
   p.mouse.move(x,y)
   for delta in [124,-124]:
    p.mouse.wheel(0,delta)
    p.wait_for_timeout(220)
    expect(el('position')).to_have_value('880' if delta>0 else '840')
   for delta in [3.1,-3.1]:
    f.evaluate("d=>{for(let i=0;i<20;i++)document.querySelector('#stage').dispatchEvent(new WheelEvent('wheel',{deltaY:d,cancelable:true}))}",delta)
    p.wait_for_timeout(200)
    expect(el('position')).to_have_value('860' if delta>0 else '840')
  pos(2200)
  el('options').get_by_text('Сравнить плотность галактик').click()
  dialog=el('web-study')
  expect(dialog).to_be_visible()
  buttons=dialog.locator('[data-site]')
  for r in [20,44,64]:
   dialog.locator('input').fill(str(r))
   counts=[int(t.split()[-1]) for t in buttons.all_text_contents()]
   print(width,r,counts,flush=True)
   assert counts[0]>counts[1]>counts[2],counts
  dialog.locator('input').fill('44')
  buttons.nth(1).click()
  p.locator('#coast').screenshot(path=out/f'web{width}.png')
  assert dialog.evaluate('d=>d.scrollWidth<=d.clientWidth+1')
  dialog.locator('canvas').click(position={'x':58,'y':91})
  expect(dialog.locator('output')).to_contain_text('Твой участок')
  p.keyboard.press('Escape')
  expect(el('position')).to_have_value('2200')
  p.emulate_media(reduced_motion='reduce')
  p.wait_for_timeout(300)
  for i in [700,799,800,900,1000,1060,1080,1100,1150]:
   pos(i)
   assert sample()['mean']<220
   assert not el('stage').evaluate("e=>e.classList.contains('pure-light')")
  assert not failures,failures
  p.close()
