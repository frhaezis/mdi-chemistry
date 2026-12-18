"""Private programme snapshots and independent subject grants on local D1."""
import os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
server=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
    url=server.stdout.readline().strip()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
        errors=[]
        def headers(page):
            return {'Cookie':'; '.join(c['name']+'='+c['value'] for c in page.context.cookies()),'Origin':url.rstrip('/')}
        def post(page,path,data):
            return page.request.post(url+'api/'+path,data=data,headers=headers(page))
        def get(page,path):
            return page.request.get(url+'api/'+path,headers=headers(page))
        def login(role,password):
            page=browser.new_page(viewport=dict(width=1180,height=820))
            page.set_default_timeout(6500)
            page.on('pageerror',lambda e:errors.append(str(e)))
            assert post(page,'auth/login',dict(role=role,password=password)).ok
            return page
        t=login('teacher','teacher-test-90')
        for number in ['one','two']:
            assert post(t,'teacher/students',dict(firstName=number,lastName='Test',password=number+'-student-23',subjects=['biology','chemistry'])).ok
        a,b=[login('student',name+'-student-23') for name in ['one','two']]
        uid=next(s['id'] for s in get(t,'teacher/students').json()['students'] if s['firstName']=='one')
        key='admission?subject=biology'
        target=key+'&id='+uid
        assert get(a,key).json()=={'shared':False}
        assert get(t,key).json()['marks'].count(2)==4
        assert len(get(t,key).json()['marks'])==41
        assert len(get(t,'admission?subject=chemistry').json()['marks'])==51
        t.goto(url+'#teacher')
        t.get_by_text('one Test',exact=True).click()
        t.locator('.am-person:visible').get_by_text('Вступительные · Биология').click()
        dialog=t.locator('.admission')
        dialog.locator('select:visible').first.select_option('1')
        dialog.get_by_role('checkbox').check()
        dialog.get_by_text('Сохранить',exact=True).click()
        expect(dialog.get_by_role('status')).to_have_text('Сохранено.')
        assert get(a,key).json()['marks'][2]==1
        assert get(b,target).json()=={'shared':False}
        assert post(b,target,{}).status==403
        assert post(t,target,dict(revision=0)).status==409
        assert not get(a,'admission?subject=chemistry').json()['shared']
        a.goto(url+'#biology')
        a.locator('.bio-courses .am-link').click()
        expect(a.locator('.admission .am-row')).to_have_count(41)
        assert not a.locator('.admission select').count()
        if 'REVIEW_DIR' in os.environ:a.screenshot(path=Path(os.environ['REVIEW_DIR'])/'pupil-map.png')
        assert post(t,'teacher/students/access',dict(id=uid,subjects=['chemistry','biology'],sections={'chemistry':['table'],'biology':[]})).ok
        assert get(a,key).status==403
        assert get(a,'session').json()['subjects']==['chemistry']
        assert not errors,errors
        print('admission OK')
finally:
    server.terminate()
