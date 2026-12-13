"""Exercise the controls, plotted values and notebook in every atlas entry."""
import os,subprocess
from playwright.sync_api import sync_playwright
s=subprocess.Popen(['node','reports/test-server.mjs','--pages'],stdout=subprocess.PIPE,text=True)
try:
    url=s.stdout.readline().strip()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
        for width in [1440,390]:
            page=browser.new_page(viewport={'width':width,'height':900},has_touch=width<400,is_mobile=width<400)
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            assert page.request.post(url+'api/auth/login',headers={'Origin':url.rstrip('/')},
                                     data={'role':'teacher','password':'teacher-test-90'}).ok
            page.goto(url+'#physics/atlas/matter-isotherm')
            page.locator('.pa-model').wait_for()
            failed=page.evaluate("""async()=>{
              const {branches}=await import('./physics-labs.js');
              const models=branches.flatMap(b=>b[1]);
              const bad=[],network=new Map();
              const byId=new Map(models.map(m=>[m.id,m]));
              for(const m of models){
                location.hash='#physics/atlas/'+m.id;
                const root=document.querySelector('.pa-model');
                for(let i=0;i<60&&root.querySelector('h2')?.textContent!==m.title;i++)
                  await new Promise(resolve=>requestAnimationFrame(resolve));
                const slider=root.querySelector('.pa-slider input');
                const tools=root.querySelector('.pa-panel .pa-tools');
                if(root.querySelector('h2')?.textContent!==m.title||!tools||!slider){bad.push([m.id,'mount']);continue}
                const next=[...root.querySelectorAll('.pa-related a')].map(a=>a.dataset.destination);
                if(!next.length||next.some(id=>!byId.has(id)||id===m.id))bad.push([m.id,'related']);
                network.set(m.id,next);
                const frames=new Set();
                const probes=[m.min,m.start,m.max,m.min+Math.round((m.max-m.min)/(4*m.step))*m.step];
                for(const v of probes){
                  slider.value=v;
                  slider.dispatchEvent(new Event('input'));
                  tools.firstChild.click();
                  const graphic=root.querySelector('.pa-diagram svg');
                  if(graphic?.viewBox.baseVal.height===242){
                    const labels=[...graphic.querySelectorAll('text')].map(t=>t.getBBox());
                    const collision=labels.some((t,i)=>labels.slice(i+1).some(b=>b.x+b.width>t.x&&t.x+t.width>b.x&&t.y+t.height>b.y+1&&b.y+b.height>t.y+1));
                    if(collision)bad.push([m.id,v,'overlap']);
                    frames.add(graphic.innerHTML.replace(/instrument-[0-9]+/g,'id'));
                  }
                }
                if(frames.size===1)bad.push([m.id,'static']);
                root.querySelector('.pa-readings').open=true;
                const count=root.querySelectorAll('.pa-readings tbody tr').length;
                if(count!==new Set(probes.map(v=>Number(v.toPrecision(10)))).size)bad.push([m.id,'rows',count]);
                if(root.querySelector('.pa-diagram').hidden)bad.push([m.id,'missing diagram']);
                if(/NaN|Infinity/.test(root.querySelector('.pa-workbench').innerHTML))bad.push([m.id,'numeric']);
                if(document.body.scrollWidth>innerWidth)bad.push([m.id,'overflow',document.body.scrollWidth]);
                const task=root.querySelector('.pa-inverse');
                task.open=true;
                task.dispatchEvent(new Event('toggle'));
                const inverse=task.querySelector('.pa-plot svg');
                if(!inverse||/NaN|Infinity/.test(task.innerHTML)||task.scrollWidth>task.clientWidth+1)bad.push([m.id,'inverse']);
                task.open=false;
                tools.lastChild.click();
              }
              const seen=new Set();
              function visit(id){
                if(seen.has(id))return;
                seen.add(id);
                for(const next of network.get(id)||[]){
                  if(!network.get(next)?.includes(id))bad.push([id,next,'missing return']);
                  visit(next);
                }
              }
              visit(models[0].id);
              if(seen.size!==models.length)bad.push(['unreachable',models.length-seen.size]);
              return [models.length,bad];
            }""")
            print(width,failed,errors,flush=True)
            page.close()
            assert not failed[1] and not errors
finally:
    s.terminate()
