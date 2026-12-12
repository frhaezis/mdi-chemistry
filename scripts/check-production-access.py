"""Verify the deployed sign-in screen and anonymous access with the browser used by CI."""
from pages_address import public_domain
import shutil,time
from playwright.sync_api import sync_playwright

origin = f'https://{public_domain}'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
    page = browser.new_page()
    for attempt in range(6):
        try:
            response = page.goto(origin+'/',timeout=15000)
            assert response.status == 200, f'Home HTTP {response.status}'
            assert page.locator('#forgot').is_visible() and page.locator('#view-table').count()==0
            assert page.locator('input[autocomplete=current-password]').is_visible()
            guest = page.evaluate("async()=>await (await fetch('/api/session')).json()")
            assert guest == {'signedIn':False,'teacher':False,'profile':None,'subjects':[]}
            for path in ('/api/teacher/reports','/data/elements.json','/data/biology-atlas.js','/physics/carousel/v2/cosmos/dawn.webp'):
                status = page.evaluate('async path=>(await fetch(path)).status',path)
                assert status==401, f'Guest HTTP {status} for {path}'
            print('Recovery screen deployed. Guest access to reports and materials denied.')
            break
        except Exception:
            if attempt==5:
                raise
            time.sleep(5)
    browser.close()
