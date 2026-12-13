"""Start the downloaded preview on loopback and exercise its private test account."""
from pathlib import Path
from tempfile import TemporaryDirectory
import zipfile,subprocess
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[2]
with TemporaryDirectory() as work:
 with zipfile.ZipFile(root/'science_sicktion_preview.zip') as archive:
  assert archive.testzip() is None
  archive.extractall(work)
 server=subprocess.Popen(['node','preview.mjs'],cwd=Path(work)/'science-preview',stdout=subprocess.PIPE,text=True)
 try:
  url=server.stdout.readline().strip()
  assert url.startswith('http://127.0.0.1:')
  pwd=server.stdout.readline().strip().split(' ')[-1]
  assert len(pwd)==12
  with sync_playwright() as pw:
   b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
   p=b.new_page()
   assert p.request.get(url+'biology-cell-practice.js').status==401
   assert p.request.post(url+'api/auth/login',headers={'Origin':url.rstrip('/')},data={'role':'teacher','password':pwd}).ok
   p.goto(url+'#table')
   expect(p.locator('#table-target .element[data-symbol]')).to_have_count(118)
   p.goto(url+'#biology')
   expect(p.locator('#biology-explorer .ex-heading')).to_be_visible()
   p.goto(url+'#physics/atlas/matter-isotherm')
   expect(p.locator('.pa-model')).to_be_visible()
   print('Archive OK, private materials and all subjects')
 finally:
  server.terminate()
  server.wait()
