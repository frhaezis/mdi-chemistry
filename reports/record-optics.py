"""Frame-by-frame capture of the live carousel controlled by its range slider."""
import base64,subprocess,pathlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[2]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1050,'height':750})
 page.route('**/*',lambda r:r.fulfill(body=(root/'science_labs.html').read_text(),content_type='text/html') if r.request.url=='https://local.test/' else r.abort())
 page.goto('https://local.test/#physics/journey')
 frame=page.locator('#coast').element_handle().content_frame()
 frame.locator('#universe').click()
 for n in [500,1120,1150,1170,1190,1200,0]:
  frame.locator('#position').fill(str(n))
  page.wait_for_timeout(400)
 target=root/'science-review'/'transition.mp4'
 proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','25','-i','-','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-pix_fmt','yuv420p','-crf','17','-preset','veryfast','-movflags','+faststart',str(target.with_suffix('.tmp.mp4'))],stdin=subprocess.PIPE)
 for i in [*range(0,800,6),*range(800,1201,4),*([1200]*9),*range(1200,800,-5),*range(800,-1,-8)]:
  data=frame.evaluate("""async n=>{const view=document.querySelector('#host').shadowRoot;let s=view.querySelector('#position');s.value=n;s.dispatchEvent(new Event('input'));
    await new Promise(requestAnimationFrame);return view.querySelector('#cosmos').toDataURL('image/jpeg',.965)}""",i)
  proc.stdin.write(base64.b64decode(data.split(',')[1]))
 proc.stdin.close()
 assert proc.wait()==0
 target.with_suffix('.tmp.mp4').replace(target)
