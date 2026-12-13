"""Atom totals and spectator ions on the real authenticated Pages build."""
import os,pathlib,subprocess,tempfile
from playwright.sync_api import sync_playwright,expect
out=pathlib.Path(os.environ.get('REVIEW_DIR') or tempfile.mkdtemp())
out.mkdir(exist_ok=True,parents=True)
server=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
 url=server.stdout.readline().strip()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in [1440,390]:
   p=browser.new_page(viewport={'width':width,'height':870},is_mobile=width==390,has_touch=width==390)
   p.set_default_timeout(3500)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   assert p.request.post(url+'api/auth/login',headers={'Origin':url.rstrip('/')},data={'role':'teacher','password':'teacher-test-90'}).ok
   p.goto(url+'#chemistry/lab')
   lab=p.locator('.cl-lab')
   def tab(name):lab.locator('.cl-views').get_by_text(name,exact=True).click()
   sel=lab.locator('select')
   sel.wait_for()
   for value in sel.locator('option').evaluate_all('opts=>opts.map(o=>o.value)'):
    if value=='salt-dissolution':continue
    sel.select_option(value)
    tab('Опыт')
    lab.locator('.cl-timeline input').fill('64')
    tab('Частицы и продукты')
    trace=lab.locator('.cl-trace')
    if value in ("iodine","chalk","copper","bubbles"):lab.locator(".cl-part-stages").screenshot(path=out/("parts-"+value+str(width)+".png"))
    if value in ('bubbles','baking'):trace.screenshot(path=out/('atoms-'+value+str(width)+'.png'))
    for b in trace.get_by_role('button').all():
     b.click()
     expect(b).to_have_attribute('aria-pressed','true')
     expect(trace.locator('svg')).to_be_visible()
    tab('Коэффициенты')
    lab.evaluate("""async (box,id)=>{
     const {default:reactions}=await import('./chemistry-lab-reactions.js');
     const {evidence}=await import('./chemistry-lab-evidence.js');
     const m=reactions.find(r=>r.id===id);
     for(const ionic of (evidence[id].sides?[false,true]:[false])){
       if(ionic)Array.from(box.querySelectorAll('.cl-actions button')).find(b=>b.textContent==='Ионное').click();
       const coefficients=ionic?evidence[id].coeff:m.coefficients;
       const details=box.querySelector('.cl-details');
       details.open=true;
       const fields=box.querySelectorAll('.cl-term input');
       fields.forEach((f,i)=>{f.value=coefficients[i];f.dispatchEvent(new Event('input'))});
       for(const filter of details.querySelectorAll('button')){
         filter.click();
         const row=Array.from(box.querySelectorAll('.cl-audit tbody tr')).find(r=>r.cells[0].textContent===filter.textContent);
         if(!row||row.cells[1].textContent!==row.cells[2].textContent)throw Error(id+' incorrect totals');
         for(const [i,s] of details.querySelectorAll('strong').entries()){
           if(!s.textContent.endsWith(' = '+row.cells[i+1].textContent))throw Error(id+' different subtotals');
         }
         if(details.scrollWidth>details.clientWidth+1)throw Error(id+' overflow');
       }
       fields[0].value=0;
       fields[0].dispatchEvent(new Event('input'));
       if(!box.querySelector('.cl-unmatched'))throw Error(id+' missing mismatch');
     }
    }""",value)
    tab('Тетрадь')
    task=lab.locator('.cl-ion-task')
    if value not in ('hydration-heat','baking'):
     rows=task.locator('.cl-actions')
     a,b=[row.locator('button').all_text_contents() for row in rows.all()]
     wrong=next(v for v in a if v not in b)
     check=task.get_by_text('Проверить сокращение',exact=True)
     bad=rows.first.get_by_text(wrong,exact=True)
     bad.click();check.click()
     expect(task.locator('.cl-feedback')).to_contain_text('участвует')
     bad.click()
     for f in set(a)&set(b):
      rows.first.get_by_text(f,exact=True).click()
      expect(rows.last.get_by_text(f,exact=True)).to_have_attribute('aria-pressed','true')
     check.click()
     expect(task.locator('.cl-feedback')).to_contain_text('Верно')
     if value=='chalk':task.screenshot(path=out/('ions'+str(width)+'.png'))
    assert p.evaluate('document.body.scrollWidth')<=width,value
    tab('Опыт')
    expect(lab.locator('.cl-timeline input')).to_have_value('64')
    print(width,value,flush=True)
   assert not errors,errors
   p.close()
finally:server.terminate()
