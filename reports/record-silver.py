"""Record a deterministic forward and reverse pass of the actual experiment."""
import subprocess,pathlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[2]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1050,'height':910})
 page.route('**/*',lambda r:r.fulfill(body=(root/'science_labs.html').read_text(),content_type='text/html') if r.request.url=='https://local.test/' else r.abort())
 page.goto('https://local.test/#chemistry/lab/silver',timeout=30000)
 slider=page.locator('.cl-timeline input')
 frame=page.locator('.cl-scene')
 target=root/'science-review'/'silver.mp4'
 proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','18','-i','-','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-pix_fmt','yuv420p','-crf','16','-preset','veryfast','-movflags','+faststart',str(target.with_suffix('.tmp.mp4'))],stdin=subprocess.PIPE)
 for i in [*range(101),*range(100,-1,-2)]:
  slider.fill(str(i))
  data=frame.screenshot(type='jpeg',quality=96)
  proc.stdin.write(data*(12 if i in (0,100) else 1))
 proc.stdin.close()
 assert proc.wait()==0
 target.with_suffix('.tmp.mp4').replace(target)
