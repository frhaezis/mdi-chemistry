"""Run after node reports/build.mjs --pages. Uses isolated SQLite and fixture accounts."""
import os
import subprocess
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
server = subprocess.Popen(['node', str(root/'reports/test-server.mjs'), '--pages'],
                          stdout=subprocess.PIPE, text=True)
url = server.stdout.readline().strip()
errors = []
expect.set_options(timeout=40000)


def screenshot(page, name):
    if 'EARTH_SHOTS' in os.environ:
        page.screenshot(path=str(Path(os.environ['EARTH_SHOTS'])/(name+'.jpg')), quality=94)


def account(browser, role, password, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height),
                            has_touch=True, reduced_motion='reduce')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:600]) if any(problem in m.text for problem in
            ('THREE.WebGLProgram: Shader Error', 'GL_INVALID_FRAMEBUFFER_OPERATION')) else None)
    page.set_default_timeout(40000)
    post(page, 'auth/login', dict(role=role, password=password))
    return page


def headers(page):
    cookies = '; '.join(item['name']+'='+item['value'] for item in page.context.cookies())
    return {'Origin':url.rstrip('/'), 'Cookie':cookies}


def post(page, path, body):
    response = page.request.post(url+'api/'+path, data=body, headers=headers(page))
    assert response.ok, (path, response.status)


def enter(page):
    page.tap('#earth-open')
    frame = page.locator('iframe[name=earth]').element_handle().content_frame()
    frame.wait_for_selector('body[data-ready=true]')
    frame.wait_for_selector('#loading', state='detached')
    return frame


def check_position(page):
    expect(page.locator('#earth-open')).to_be_visible()
    expect(page.locator('#earth-atlas, #cell-demo')).to_have_count(0)
    pos = page.evaluate('''() => ['.subject-brand', '.top-inner nav', '#earth-open', '#account-nav']
          .map(selector => document.querySelector(selector).getBoundingClientRect().toJSON())''')
    brand, nav, earth, account = pos
    assert brand['right'] <= nav['left'] and 0 <= earth['left'] - nav['right'] <= 18, pos
    assert earth['right'] <= account['left'] and abs(earth['y']-nav['y']) < 10, pos


def free_view(page, earth):
    # Avoid real third-party traffic in CI. The globe must remain usable
    # when NASA GIBS is offline and fetch no route until a user chooses one.
    page.route('https://gibs.earthdata.nasa.gov/**', lambda route: route.abort())
    assert earth.evaluate('threads.every(t => !Number(t.button.style.opacity))')
    assert earth.evaluate("$('#pin-klamath').hidden")
    pin = earth.locator('#pin-pamir').bounding_box()
    x, y = round(pin['x'] + 96), round(pin['y'] + 18)
    page.mouse.move(x, y)
    earth.wait_for_function("$('#pin-pamir').thread.strength > .15 && !$('#silk').hidden")
    assert earth.evaluate("!$('#pin-klamath').thread.strength && $('#silk').dataset.renderer==='still'")
    assert not earth.locator('.legend').count()
    screenshot(page, 'thread')
    point = 'groundPoint(worldView(cam.zoom,0),probe.x,probe.y)'
    before = earth.evaluate(point)
    for _ in range(6):
        page.mouse.wheel(0, 170)
    earth.wait_for_function('cam.zoom>2 && cam.zoom===cam.dest')
    assert earth.evaluate('!target && p===0 && layers.size===0')
    after = earth.evaluate(point)
    for key in ['lon', 'lat']:
        assert abs(before[key] - after[key]) < 1e-5, (before, after)
    expect(earth.locator('#scale')).to_be_visible()
    page.mouse.down()
    page.mouse.move(x - 100, y + 38, steps=3)
    page.mouse.up()
    assert abs(before['lon'] - earth.evaluate(point)['lon']) < 1e-5
    page.mouse.move(10, 300)
    earth.wait_for_function("threads.every(t => !t.strength) && $('#silk').hidden")
    screenshot(page, 'free-pan')
    earth.tap('#back')
    earth.wait_for_function('!target && !cam.zoom && !cam.dest')
    expect(earth.locator('#scale')).to_be_hidden()
    assert earth.evaluate("""() => {
      for (const z of [0,2,5,8]) {
        const view = {...worldView(z,0),lon:179.95,lat:71*rad};
        const point = groundPoint(view,W*.5+80,view.y+25);
        const pos = project(point,view);
        if (Math.hypot(pos.x-W*.5-80,pos.y-view.y-25)>.01) return false;
      }
      return true
    }""")
    print('Free globe, proximity, date line and pointer anchoring OK', flush=True)


def pinch(page, initial, final, dx=0, dy=0):
    """Send actual simultaneous contacts. Pointer events arrive separately."""
    data = page.locator('iframe[name=earth]').bounding_box()
    x = data['x'] + data['width'] * .5
    y = data['y'] + data['height'] * .45
    cdp = page.context.new_cdp_session(page)
    try:
        for i in range(5):
            t = i / 4
            width = initial + (final - initial) * t
            points = [dict(id=j+1, x=x + t*dx + direction*width/2, y=y+t*dy,
                           radiusX=1, radiusY=1, force=.7) for j,direction in enumerate((-1, 1))]
            cdp.send('Input.dispatchTouchEvent', dict(type='touchMove' if i else 'touchStart', touchPoints=points))
        cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    finally:
        cdp.detach()


def check_map(scene):
    # Compare every route with the free camera at the same physical scale.
    # Check projection off centre as well, at the edges of overlapping surveys.
    assert scene.evaluate("""() => {
      const current = cam.zoom;
      const draw = out.drawImage;
      try {
        for(const initial of [0,.5,2,4,8.5]){
          cam.zoom=initial;
          let last=0;
          for(let n=0;n<=200;n++){
            const t=n/200, v=routeView(t,0),px=magnification(t);
            const free=worldView(initial+mapStops()*t,0);
            if(px<=last || (n && px>last*1.065))throw Error('Scale reversal or jump');
            if(Math.abs(px-viewScale(free))>1e-5)throw Error('Camera scale');
            if(n===0&&Math.abs(px-viewScale(worldView(initial,0)))>1e-5)throw Error('Entry scale');
            for(const f of [.34,.5,.61]){
              const x=W*f,y=H*(f+.012),point=groundPoint(v,x,y);
              if(!point)continue;
              const a=project(point,free);
              if(Math.hypot(x-a.x,y-a.y)>1e-5)throw Error('Anchor drift');
            }
            last=px;
          }
          if(Math.abs(last/earthRadius*surveyWidth()-coastWidth())>1e-5)throw Error('Field width');
        }
        cam.zoom=0;
        for(const z of [0,1.8,3,7,8.5]){
           if(Math.abs(magnification(z/mapStops())-viewScale(worldView(z,0)))>1e-5)throw Error('Free zoom');
        }
        for(const z of [3,4,7,8.5]){
          const centred={...worldView(z,0),lon:target.lon,lat:target.lat*rad};
          const v={...centred,lon:wrap(target.lon+.12),lat:centred.lat+.04*rad};
          const m=surveyAxes(v,target),k=viewScale(centred)/earthRadius;
          for(let i=0;i<5;i++){
            const x=W*(.35+i*.10),y=H*(.4+.03*i);
            const a=project(groundPoint(v,x,y),centred);
            const [u,h]=surveyCoords(m,groundRay(v,x,y));
            if(Math.hypot(a.x-u*k-W/2,a.y-h*k-centred.y)>1e-6)throw Error('Free survey drift')
          }
        }
        const sizes=footprints(),seen=new Set();
        for(let n=0;n<=100;n++){
          const depth=n/100, metresToPx=magnification(depth)/earthRadius;
          out.drawImage=(im,x,y,w,h)=>{
            const index=sizes.findIndex((_,i)=>im===images[surveyImage(i)]);
            if(index<0)return;
            seen.add(index);
            if(Math.abs(x+w/2-W/2)>.01 || Math.abs(y+h/2-routeView(depth,0).y)>.01 ||
               Math.abs(w/sizes[index]-metresToPx)*6600>.01)throw Error('Survey alignment at '+depth)
          };
          drawSurveys(routeView(depth,0),sizes,metresToPx)
        }
        return seen.size===sizes.length
      } finally { out.drawImage=draw;cam.zoom=current;repaint=true }
    }""")


def check_terrain(earth):
    # Render through both actual paths at the join. Comparing just the
    # requested scale would miss a blank frame, a flipped texture or a
    # premature jump from a regional survey to a landscape.
    differences=earth.evaluate("""()=>{
      const prior=p,site=target.id,stop=landfall[site],buffer=surface(148,100),base=$('#globe');
      const camera=groundTrack(site,0);
      if(camera.east||camera.north||camera.a||camera.b)throw Error('Approach drift');
      const paintAt=k=>{
        p=k<0?1+k/mapStops():1+k/landStops(site);
        paint(p,0,now);
        buffer.clearRect(0,0,148,100);
        if(base)buffer.drawImage(base,0,0,148,100);
        buffer.drawImage(screenCanvas,0,0,148,100);
        const data=buffer.getImageData(0,0,148,100).data;
        if(!data.some((v,i)=>i%4!==3&&v>45))throw Error('Blank '+site+' at '+k);
        return data
      };
      try{
        const last=site==='rapa'?sceneStops(landscapes.rapa,0):0;
        const points=[0,stop,stop+last+.49];
        if(site==='rapa'){
          // A correctly centred island can still be an invisible speck
          // against several seconds of flat ocean. Measure contrast away
          // from the centre, without the DOM reticle or its caption.
          for(const fraction of [.24,.33,.41,.5,.56]){
            const rgba=paintAt((fraction-1)*mapStops());
            let count=0,sum=0,squares=0;
            for(let y=12;y<88;y++)for(let x=6;x<142;x++){
              if(Math.hypot(x-74,y-50)<12)continue;
              const i=4*(148*y+x),v=.23*rgba[i]+.6*rgba[i+1]+.17*rgba[i+2];
              sum+=v;squares+=v*v;count++;
            }
            const contrast=Math.sqrt(squares/count-(sum/count)**2);
            if(contrast<7)throw Error('Featureless sea at '+fraction+' ('+contrast+')')
          }
          const end=sceneStops(landscapes.rapa,1);
          for(const k of [-.91,.16,end])points.push(stop+last+k)
        }
        const diff=points.map(k=>{
          const a=paintAt(k-.00001),b=paintAt(k+.00001);
          let sum=0;
          for(let i=0;i<a.length;i+=4)for(let j=0;j<3;j++)sum+=Math.abs(a[i+j]-b[i+j]);
          return sum/(148*100*3*255)
        });
        if(base&&base.getContext('webgl2').getError())throw Error('Failed to project '+site);
        return diff
      }finally{p=prior;repaint=true}
    }""")
    assert max(differences)<.022, differences


def check_passage(earth):
    # A caption used as an anchor previously made Canvas drop intermediate
    # frames, revealing the globe. Check between the settled endpoints.
    assert earth.evaluate("""async () => {
      const trail=passage();
      await requestScene('near-'+placeId());
      if(layers.get('near-'+placeId())!=='ready')throw Error('Missing close-up '+placeId());
      const depth=p,draw=out.drawImage;
      try{
        // Registered plates translate and rotate the canvas (including
        // a quarter turn on tall screens). Map every screen corner back
        // into the local rectangle of the actual draw call.
        const base=out.getTransform();
        const corners=[[0,0],[W,0],[W,H],[0,H]].map(([x,y])=>base.transformPoint({x,y}));
        let cover;
        out.drawImage=(img,x,y,w,h)=>{
          if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)throw Error('Non-finite registration '+trail.title);
          if(out.globalAlpha<=.15)return;
          const local=out.getTransform().inverse();
          if(corners.every(point=>{
            const q=local.transformPoint(point);
            return q.x>=x-.01&&q.x<=x+w+.01&&q.y>=y-.01&&q.y<=y+h+.01
          }))cover++;
        };
        for(let i=0;i<161;i++){
          p=2+i/160;
          cover=0;
          passageView();
          if(!cover)throw Error('Gap over '+trail.title+' at '+p);
          for(const d of [.007,.026,.153]){
            if(Math.abs(travel(travel(p,d),-d)-p)>1e-8)throw Error('Cannot reverse magnification')
          }
        }
        if(['taiga','magadi','ocean'].includes(placeId())){
          p=2.57;
          const column=suspension.sample(placeId());
          const drawAt=t=>{
            const list=[];
            out.drawImage=(im,x,y,w,h)=>list.push([x,y,w,h,out.globalAlpha]);
            suspension.paint(column,t);
            if(list.length<12||!list.flat().every(Number.isFinite))throw Error('Water column');
            return JSON.stringify(list)
          };
          if(drawAt(0)===drawAt(.4)||drawAt(.2)!==drawAt(.2))throw Error('Immersion clock');
        }
        return true
      } finally {p=depth;out.drawImage=draw;repaint=true}
    }""")


def check_field(earth, leave=False):
    # Compare physical travel through the entire reconstruction with the
    # ruler from the real camera, then vary both aspect and population.
    earth.tap('#go')
    earth.wait_for_function('journey.active')
    scope=earth.locator('#microscope')
    expect(scope.locator('#depth')).to_have_value('-1.85')
    assert earth.evaluate("""()=>{
      const root=$('#microscope').shadowRoot,count=root.querySelector('#count');
      const original=[W,H,count.value,p],id=passage().cell;
      const projected=(depth=routeMax())=>{
        const path=scalePath();
        return 1e6*H*surveyWidth()/coastWidth()*2**(path.span(1)-path.span(depth))
      };
      const close=(a,b)=>{if(!(Math.abs(a/b-1)<.01))throw Error(id+' '+a+' vs '+b)};
      close(projected(),Number(root.querySelector('#scale').dataset.nm)/1000);
      if(root.querySelector('#cell-type').value!==id)return false;
      try{
        for(const [w,h] of [[1600,1000],[390,824],[1000,1000],[1910,1000]]){
          W=w;H=h;
          for(let n=2;n<=5;n++){
            count.value=n;
            close(projected(),journey.fieldHeight(id));
            const end=routeMax();
            // Width and orientation of the tissue must agree with the
            // live, perspective-correct field throughout the handover.
            if(['animal','forest','australia'].includes(id)){
              const label=id==='forest'?'needle-cell':passage().frames.at(-1)[0];
              const [span,x,y,theta]=preparations[label];
              for(const fraction of [.001,.25,.5,.75,1]){
                const progress=focusStart()+(1-focusStart())*fraction;
                p=bridgeStart()+progress*(end-bridgeStart());
                const shot=siteBackdrop(fraction);
                const [a,b,c,d]=shot.matrix;
                const {width:iw,height:ih}=shot.image;
                close(span*Math.hypot(c,d*ih/iw),projected(p));
                close(span*Math.hypot(a,b*ih/iw),projected(p)*w/h);
                close(shot.magnification,projected()/projected(p));
                close(shot.origin[0]*iw,x);close((1-shot.origin[1])*ih,y);
                if(Math.abs(shot.roll-theta+(w/h<.82?Math.PI/2:0))>1e-8)
                  throw Error('Tissue orientation changed on entry')
              }
            }
            for(let j=1;j<=20;j++){
              const t=2+(end-2)*j/20;
              if(Math.abs(travel(travel(t,-.31),.31)-t)>1e-8)throw Error('Arrival not reversible')
            }
          }
        }
      }finally{[W,H,count.value,p]=original}
      return true
    }""")
    if leave:
        scope.locator('#up').tap()
        earth.wait_for_function('!journey.active && p===2 && !auto')


def check_measurements(frame):
    frame.click('#info')
    meter=frame.locator('#fieldbook .map-value')
    expect(meter).to_be_visible()
    before=meter.inner_text()
    frame.locator('.map-knot').first.press('Shift+ArrowRight')
    assert before!=meter.inner_text()
    frame.locator('#field-level button').last.click()
    expect(frame.locator('#fieldbook small')).to_contain_text('сфере')
    frame.locator('#field-level button').nth(1).click()
    frame.locator('#about button.round').click()


def microscope(page, earth, files):
    earth.wait_for_function('p===2 && !auto')
    expect(earth.locator('h1')).to_have_text('Хвоинка')
    expect(earth.locator('#go')).to_have_text('К мезофиллу')
    assert not any(name.startswith('needle-') for name in files)
    screenshot(page, 'needle')
    # A missing section must not displace the camera or interrupt the other routes.
    page.route('**/images/needle-cell.webp', lambda route: route.abort(), times=1)
    earth.tap('#go')
    earth.wait_for_function("layers.get('needle')==='failed'")
    assert earth.evaluate("p===2")
    earth.tap('#waiting .retry')
    earth.wait_for_function('p===needle.tissue && p===goal')
    expect(earth.locator('h1')).to_have_text('Мезофилл')
    assert {'needle-'+n+'.webp' for n in ('cell','dew','epidermis','mesophyll')} <= set(files)
    screenshot(page, 'mesophyll')
    scope=earth.locator('#microscope')
    check_field(earth)
    expect(scope.locator('#cell-type')).to_have_value('forest')
    screenshot(page,'cell-field')
    scope.locator('#closer').tap()
    expect(scope.locator('#depth')).to_have_value('0')
    scope.locator('#cross').tap()
    scope.locator('#tags').tap()
    for w,h in [(1440,900),(1024,768),(820,1180),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        earth.wait_for_function('W===innerWidth && H===innerHeight')
        expect(scope.locator('#pins .pin').first).to_be_visible()
        screenshot(page, 'cell-'+str(w))
    page.set_viewport_size(dict(width=1440,height=900))
    scope.locator('#home').tap()
    earth.wait_for_function('!target && !journey.active')
    print('Needle, tissue, retry after failed load, 3D field and resizing OK', flush=True)


def atlas(teacher):
    teacher.set_viewport_size(dict(width=1360, height=840))
    scene = enter(teacher)
    scene.wait_for_selector('#ports')
    caption = scene.locator('#at-caption h2')

    def check(title):
        expect(caption).to_have_text(title, timeout=16000)
        expect(scene.locator('#at-status')).to_be_hidden()

    def level(slot):
        scene.locator('#at-bar button').nth(slot-1).click()

    def swipe(x, y, dx, dy):
        teacher.mouse.move(x, y)
        teacher.mouse.down()
        teacher.mouse.move(x+dx, y+dy, steps=3)
        teacher.mouse.up()

    for dy, title in [(-120,'Земля, Луна и Солнце'), (120,'Солнце')]:
        swipe(92, 420, 0, dy)
        check(title)
        if dy < 0:
            level(2)
            check('Полное затмение')
            screenshot(teacher, 'eclipse')
        else:
            for n, label in enumerate(['Ядро Солнца','Первый шаг','Гелий-3','Гелий-4','Атомы H и He','Почему H₂?']):
                level(n+1)
                check(label)
        scene.click('#at-earth')
    teacher.click('#earth-close')
    print('Eclipse and solar branch OK', flush=True)


def check_optical_path(page, frame):
    """Keep the pointer off centre while following the specimen and returning."""
    data=frame.evaluate("""async()=>{
      const root=document.querySelector('#microscope').shadowRoot;
      const find=q=>root.querySelector(q);
      const tick=()=>new Promise(requestAnimationFrame);
      const size=()=>Number(find('#scale').dataset.nm);
      const read=()=>[parent.location.hash.split('/cell/animal').pop(),size()];
      async function change(action){
        const [part,before]=read();
        action();
        for(let i=0;i<130;i++){
          await tick();
          const [name,field]=read();
          if(name!==part||Math.abs(field-before)>.0001){
            await tick();
            return read()
          }
        }
        throw Error('View stalled at '+JSON.stringify(read()))
      }
      find('#reset').click();await tick();
      const path=[await change(()=>{
        const z=find('#depth');z.value=8.85;z.dispatchEvent(new Event('input'));
      })];
      const step=dy=>change(()=>find('#living').dispatchEvent(new WheelEvent('wheel',{
        clientX:innerWidth*(find('#study').hidden?.5:.62),clientY:innerHeight*.48,
        deltaY:dy,bubbles:true,cancelable:true
      })));
      while(!path.at(-1)[0].includes('/bond/')&&path.length<48)path.push(await step(200));
      const reverse=[path.at(-1)];
      while(reverse.at(-1)[0]&&reverse.length<48)reverse.push(await step(-200));
      return {path,reverse}
    }""")
    forward=data['path']
    reverse=data['reverse']
    seen=list(dict.fromkeys(point[0] for point in forward))
    assert seen[:4]==['','/part/nucleus','/part/chromatin','/part/chromatin/gene/dna'],data
    assert len(seen)==6 and '/molecule/' in seen[-2] and '/bond/' in seen[-1],data
    assert list(dict.fromkeys(point[0] for point in reverse))==list(reversed(seen)),data
    for path in [forward,list(reversed(reverse))]:
        for (_,first),(_,last) in zip(path,path[1:]):
            assert 0<last<=first*1.001 and first/last<2.1, data
    assert forward[-1][1]<1.4 and reverse[-1][1]>2500, data
    print('Continuous wheel from cytoplasm to a covalent bond and back OK',flush=True)


def check_crista(page, frame):
    """Hit an off-centre complex, not the ATP synthase selected by zoom."""
    previous=page.viewport_size
    page.set_viewport_size(dict(width=854,height=575))
    frame.wait_for_function('innerWidth===854 && innerHeight===575')
    find=frame.locator('#microscope').locator
    find('#reset').click()
    find('[data-view=slice]').click()
    scale=find('#scale')
    page.mouse.move(427,264)
    for _ in range(6):
        before=float(scale.get_attribute('data-nm'))
        page.mouse.wheel(0,225)
        frame.wait_for_function("""n=>Number(document.querySelector('#microscope')
          .shadowRoot.querySelector('#scale').dataset.nm)<n*.83""",arg=before)
    expect(find('#studio-help')).to_contain_text('АТФ-синтаза')
    field=float(scale.get_attribute('data-nm'))
    assert 135<field<190,field
    screenshot(page,'crista')
    # The reference frame is paused in the centre of a section. A tap
    # on the gap between folds must leave this view untouched.
    page.touchscreen.tap(536,331)
    expect(find('#study')).to_be_hidden()
    page.touchscreen.tap(676,353)
    expect(find('.enzyme-pin[aria-pressed=true]')).to_have_text('III')
    expect(find('#study .step-picker select')).to_have_value('2')
    find('#up').click()
    expect(find('#studio-help')).to_contain_text('Комплекс III')
    assert abs(float(scale.get_attribute('data-nm'))/field-1)<.01
    find('#reset').click()
    page.set_viewport_size(previous)


def check_globin_pick(frame):
    """Compare the real silhouette against the independent CPU hit test.

    A second test with only centre and outside rays would miss a shader
    stuck on the distant four-lobe silhouette. Allow subpixel differences
    between hardware texture interpolation and the JS sampler.
    """
    results=frame.evaluate("""async()=>{
      const T=await import('../../engine/three.module.min.js');
      const {globinCloud}=await import('../../shared/cells/globin-cloud.js');
      const {sequence,lens}=await import('../../shared/cells/optics.js');
      const scene=new T.Scene(),eye=new T.PerspectiveCamera(29,1,.003,8);
      const renderer=new T.WebGLRenderer({antialias:false,alpha:true});
      const size=160,rect={width:size,height:size};
      renderer.setSize(size,size);
      renderer.setClearColor(0,0);
      const gl=renderer.getContext(),rgba=new Uint8Array(size*size*4);
      const cloud=globinCloud(new T.Vector3(3.85,3.85,1.15),p=>p,scene,sequence(202));
      const [body,fine]=scene.children;
      const {globins}=scene.userData;
      eye.position.z=.29;eye.updateMatrixWorld();
      scene.userData.camera=eye;
      scene.userData.height=size;
      scene.userData.cutDepth=0;
      body.count=1;fine.count=0;body.setMatrixAt(0,new T.Matrix4());
      const sample=(x,y)=>!!globins.pick(eye,rect,x+.5,y+.5);
      const results=[];
      for(const nm of [2,6,9,21])for(const i of [0,1,2]){
        eye.zoom=2*eye.position.z*Math.tan(eye.fov*Math.PI/360)*1e3*nm/size;
        eye.updateProjectionMatrix();scene.rotation.set(.29+i*.6,.71+i*.5,i*1.25);
        cloud.update(0);renderer.render(scene,eye);
        gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        let count=0,misses=0;
        for(let y=0;y<size;y++)for(let x=0;x<size;x++){
          const visible=rgba[((size-y-1)*size+x)*4+3]>0;
          if(visible)count++;
          if(visible===sample(x,y))continue;
          let edge=false;
          for(let k=0;k<8&&!edge;k++){
            const a=k*Math.PI/4;
            edge=visible===sample(x+.25*Math.cos(a),y+.25*Math.sin(a))
          }
          if(!edge)misses++
        }
        results.push({nm,i,count,misses})
      }
      globins.dispose();
      // The membrane and cell have independent colour/depth passes. Alternate
      // them through suspension, quarter turns, and a docked lab panel.
      const optics=lens(renderer),blank=new T.Scene();
      for(const [w,h,index] of [[48,36,0],[48,36,1],[32,61,0],[35,52,1],[67,52,0],[84,38,1]]){
        optics.size(1,1);
        renderer.setSize(w,h);optics.size(w,h);
        optics.draw(index,blank,eye,5,0);
        const status=gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        optics.finish(index);
        if(status!==gl.FRAMEBUFFER_COMPLETE||gl.getError()!==gl.NO_ERROR)
          throw Error('Incomplete lens '+index+' at '+w+'×'+h);
      }
      renderer.dispose();renderer.forceContextLoss();
      return results
    }""")
    for r in results:
        assert 18*r['nm']**2<r['count']<40*r['nm']**2 and not r['misses'],r
    print('Hemoglobin contour matches selection at four scales and three angles OK',flush=True)


def check_controls(page, frame, sizes):
    """Controls remain usable on both sides of the short-screen breakpoint."""
    previous=page.viewport_size
    for w,h in sizes:
        page.set_viewport_size(dict(width=w,height=h))
        frame.wait_for_function('([w,h])=>innerWidth===w && innerHeight===h',arg=[w,h])
        overlaps=frame.evaluate("""() => {
          const root=document.querySelector('#microscope').shadowRoot;
          const all = root.querySelectorAll('#depth,#zoom-pair button,#scale,#scale-two,#compare-bar button,#compare-bar span,'+
            '#section-plane,#studio-help,#translation,#studio nav,#studio .layers label,#minus,#plus,.cell-actions button');
          const rects = [...all].map(o=>[o.id||o.querySelector('input')?.id||o.tagName,o.getBoundingClientRect()])
            .filter(([,r])=>r.width>0&&r.height>0);
          const bad=[];
          for(const [i,[name,a]] of rects.entries()){
            if(a.left<-.5||a.right>innerWidth+.5||a.top<-.5||a.bottom>innerHeight+.5)bad.push(name);
            for(const [other,b] of rects.slice(i+1)){
              if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.8 &&
                 Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.8)bad.push([name,other])
            }
          }
          return bad
        }""")
        assert not overlaps, (w,h,overlaps)
    page.set_viewport_size(previous)


def laboratory(page):
    # A shareable location can be entered directly, pasted over the running
    # lesson or opened via a compound in the periodic table.
    page.set_viewport_size(dict(width=962,height=720))
    page.goto(url+'#physics/demo/v4')
    frame = page.locator('iframe[name=earth]').element_handle().content_frame()
    frame.wait_for_function('typeof journey !== "undefined" && journey.active')
    earth = url+'#physics/earth/'
    expect(page).to_have_url(earth+'cell/animal')
    scope=frame.locator('#microscope')
    find=scope.locator

    def choose(kind,key):
        row=frame.locator(f'#directory [data-kind="{kind}"][data-key="{key}"]')
        row.click()
        expect(frame.locator('#directory')).to_be_hidden()

    def jump(path):
        page.goto(earth+path)
        assert page.locator('iframe[name=earth]').element_handle().content_frame() == frame

    def change(q,value):
        find(q).first.evaluate("(el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))}",value)

    expect(find('#cell-type option')).to_have_count(28)
    expect(find('#depth')).to_have_value('0')
    find('#pair').click()
    frame.click('#directory [data-tab=human]')
    expect(frame.locator('#directory [data-kind=human]')).to_have_count(20)
    choose('human','neuron')
    expect(find('#swap')).to_have_text('Нейрон')
    find('#true-scale').click()
    frame.wait_for_function("""()=>{
      const root=document.querySelector('#microscope').shadowRoot;
      const a=root.querySelector('#scale'),b=root.querySelector('#scale-two');
      return a.style.width&&a.style.width===b.style.width&&a.textContent===b.textContent
    }""")
    screenshot(page,'comparison')
    check_controls(page,frame,[(360,640),(844,390)])
    find('#unpair').click()
    find('#mix').click()
    change('#count',5)
    change('#density',60)
    find('#hide-mix').click()
    find('#reset').click()
    pinch(page, 45, 225)
    expect(find('#depth')).to_have_value('2.09')
    pinch(page, 135, 135, 45, -19)
    expect(find('#depth')).to_have_value('2.09')
    pinch(page, 225, 45)
    expect(find('#depth')).to_have_value('0')
    find('#reset').click()
    # Physical wheel input in both directions. No preset or special midpoint.
    page.mouse.move(484,354)
    # Stop on entry, before a further inward detent can select the
    # nucleus. The next test follows that selection all the way to DNA.
    for count,dy,stage in [(15,230,'Мембрана'),(5,230,'Цитоплазма'),(5,-230,'Мембрана'),(11,-230,'Клетка')]:
        # A burst of detents followed by one real OS wheel event. Keeping
        # them in one task avoids a GPU readback per detent in software CI.
        find('#living').evaluate('''(node,[count,dy])=>{
          for(let n=1;n<count;n++)node.dispatchEvent(new WheelEvent('wheel',{
            clientX:484,clientY:354,deltaY:dy,bubbles:true,cancelable:true
          }))
        }''',[count,dy])
        page.mouse.wheel(0,dy)
        expect(find('#depth')).to_be_visible()
        expect(find('#depth')).to_have_attribute('aria-valuetext',stage)
        page.mouse.down()
        page.mouse.move(478,361,steps=2)
        page.mouse.up()
        screenshot(page,'wheel-'+stage)
    check_optical_path(page,frame)
    find('#part-type').click()
    choose('parts','mito')
    expect(page).to_have_url(earth+'cell/animal/part/mito')
    check_crista(page,frame)
    find('[data-view=slice]').click()
    change('#section-plane',144)
    check_controls(page,frame,[(375,667),(610,465),(740,360)])
    fraction=lambda:find('#section-plane').evaluate('e=>e.valueAsNumber/Number(e.max)')
    cut=fraction()
    find('#cell-type').select_option('neuron')
    expect(page).to_have_url(earth+'cell/neuron/part/mito')
    expect(find('[data-view=slice]')).to_have_attribute('aria-pressed','true')
    assert abs(fraction()-cut)<.004
    find('#cell-type').select_option('animal')
    expect(page).to_have_url(earth+'cell/animal/part/mito')
    assert abs(fraction()-cut)<.006
    find('#process').click()
    expect(find('#study')).to_have_attribute('data-section','paths')
    expect(find('.enzyme-pin').first).to_be_visible()
    find('.enzyme-pin').nth(3).click()
    find('#details').click()
    change('#notebook input',0)
    expect(find('.experiment-value')).to_have_text('0%')
    change('#notebook input',76)
    assert find('.experiment-value').inner_text()!='0%'
    experiment=find('#notebook .experiment')
    saved_rate=find('.experiment-value').inner_text()
    experiment.get_by_role('button',name='Зафиксировать',exact=True).click()
    change('#notebook input',0)
    expect(find('.experiment-value')).to_have_text('0%')
    find('#notebook .lab-tabs button').first.click()
    find('#notebook .lab-tabs button').nth(1).click()
    expect(experiment.locator('.reference-plot circle')).to_be_visible()
    experiment.get_by_role('button',name='Вернуть условия',exact=True).click()
    expect(experiment.locator('input').first).to_have_value('76')
    expect(find('.experiment-value')).to_have_text(saved_rate)
    expect(experiment.locator('.reference-plot circle')).to_be_hidden()
    find('#notebook .lab-tabs button').last.click()
    find('.test-answers button').first.click()
    screenshot(page,'test')
    find('#details').click()
    find('.lesson-box .lesson-link').first.click()
    expect(find('#path-location')).to_be_visible()
    expect(find('#pins .highlight').first).to_be_visible()
    expect(find('#path-location')).to_have_attribute('data-region','mito')
    expect(find('#pins .reaction-site[data-region=mito]:visible').first).to_be_visible()
    find('#path-location select').select_option('1')
    expect(find('#path-location select')).to_have_value('1')
    find('#path-location button').first.click()
    expect(find('#study')).to_be_visible()
    expect(find('#study .step-picker select')).to_have_value('1')
    find('#library').click()
    frame.fill('#directory input','фотосинтез')
    choose('paths','light')
    expect(find('#cell-type')).to_have_value('forest')
    find('#study .step-picker select').select_option('2')
    find('#library').click()
    frame.click('#directory [data-tab=places]')
    shortcut=frame.locator('#directory [data-place=ocean]')
    expect(shortcut).to_contain_text('Световые реакции')
    expect(frame.locator('#directory [data-place=pamir]')).not_to_contain_text('Световые реакции')
    shortcut.click()
    expect(find('#cell-type')).to_have_value('ocean')
    expect(find('#study')).to_be_visible()
    expect(find('#study .step-picker select')).to_have_value('2')
    assert '/part/thylakoid/path/light/step/2' in page.url,page.url
    find('#library').click()
    frame.click('#directory [data-tab=places]')
    frame.click('#directory [data-place=rapa]')
    expect(frame.locator('#directory [data-kind=human]')).to_have_count(20)
    frame.click('#directory [data-tab=all]')
    frame.fill('#directory input','замены в днк')
    choose('gene','mutation')
    expect(find('#study')).to_have_attribute('data-section','gene')
    find('.lesson').get_by_role('button',name='Стоп',exact=True).last.click()
    trial=page.url
    assert trial.endswith('/gene/mutation/change/9A'),trial
    find('.lesson button.lesson-link').first.click()
    expect(find('[data-residue]')).to_have_count(2)
    assert page.url.endswith('/gene/translation/change/9A'),page.url
    find('.lesson .study-switch button').first.click()
    expect(find('[data-residue]')).to_have_count(6)
    assert page.url.endswith('/gene/translation')
    find('.lesson select').first.select_option('inheritance')
    expect(find('#cell-type')).to_have_value('animal')
    find('.study-instruments button').nth(1).click()
    assert page.url.endswith('/parents/AaBb-AaBb-code-AABB'),page.url
    screenshot(page,'inheritance')
    find('#library').click()
    frame.locator('#directory [data-recent$="/gene/mutation/change/9A"]').click()
    expect(page).to_have_url(trial)
    expect(find('.mutation-choices button[aria-pressed=true]')).to_have_text('A')
    find('.lesson').get_by_role('button',name='Та же аминокислота',exact=True).click()
    assert page.url.endswith('/change/6C'),page.url
    jump(trial.split(earth)[1])
    expect(find('.mutation-choices button[aria-pressed=true]')).to_have_text('A')
    jump('cell/erythrocyte/part/hemoglobin')
    expect(find('#part-type')).to_have_text('Гемоглобин')
    check_globin_pick(frame)
    find('#details').click()
    find('#notebook .lab-tabs button').nth(1).click()
    change('#notebook input',0)
    expect(find('.experiment-value')).to_contain_text('0%')
    change('#notebook input',30)
    expect(find('.experiment-value')).to_contain_text('50%')
    change('#notebook input',100)
    expect(find('.experiment-value')).to_contain_text('97%')
    screenshot(page,'oxygen')
    # Compare one batch across the two cell types, including on a phone
    # where the detailed accounting needs scrolling.
    page.set_viewport_size(dict(width=360,height=640))
    find('#notebook').get_by_role('button',name='Баланс',exact=True).click()
    change('[data-amount=glucose] input',3)
    change('[data-amount=oxygen] input',9)
    expect(find('[data-measure=lactate]')).to_have_text('6')
    expect(find('[data-measure=co2]')).to_have_text('0')
    expect(find('.batch-summary strong').last).to_have_text('9')
    find('[data-peer=cardiomyocyte]').click()
    expect(find('#cell-type')).to_have_value('cardiomyocyte')
    expect(find('[data-measure=lactate]')).to_have_text('3')
    expect(find('[data-measure=co2]')).to_have_text('9')
    expect(find('.batch-summary strong').last).to_have_text('0')
    find('#notebook').get_by_role('button',name='ЕГЭ',exact=True).click()
    find('#notebook').get_by_role('button',name='Проверка',exact=True).click()
    expect(find('#notebook .test-card .lesson-copy')).to_contain_text('9 O₂')
    find('.test-answers').get_by_role('button',name='3',exact=True).click()
    expect(find('.test-result .lesson-sub')).to_have_text('Верно')
    find('#notebook').get_by_role('button',name='К балансу',exact=True).click()
    expect(find('[data-amount=glucose] input')).to_have_value('3')
    find('[data-peer=erythrocyte]').click()
    expect(find('[data-measure=lactate]')).to_have_text('6')
    page.set_viewport_size(dict(width=962,height=720))
    find('#details').click()
    jump('cell/erythrocyte/part/hemoglobin')
    expect(find('#part-type')).to_have_text('Гемоглобин')
    find('#process').click()
    expect(page).to_have_url(earth+'cell/erythrocyte/part/hemoglobin/molecule/oxygen')
    jump('cell/animal/molecule/water/bond/0')
    expect(find('#study')).to_have_attribute('data-section','molecules')
    expect(find('#study .lesson-title').first).to_have_text('Вода')
    expect(find('#study .lesson-title').nth(1)).to_contain_text('96 пм')
    find('#up').click()
    expect(page).to_have_url(earth+'cell/animal/molecule/water')
    for button in find('#study .level-switch button').all():
        button.click()
        expect(button).to_have_attribute('aria-pressed','true')
    find('.lesson-cta').click()
    page.wait_for_function("location.hash.includes('/bond/')")
    screenshot(page,'bond')
    jump('cell/beta/part/microtubule/path/secretion')
    expect(find('#part-type')).to_have_text('Микротрубочка')
    expect(find('#study .markers')).to_contain_text('Кинезин')
    find('#study .step-picker select').select_option('1')
    expect(find('#part-type')).to_have_text('Плазматическая мембрана')
    expect(page).to_have_url(earth+'cell/beta/part/membrane/path/secretion/step/1')
    change('.study-caption input',500)
    expect(find('.study-caption output')).to_have_text('Выход белков')
    change('.study-caption input',1000)
    expect(find('.study-caption output')).to_have_text('Общая мембрана')
    find('#study .step-picker select').select_option('2')
    expect(find('#study .markers')).to_contain_text('Канал Ca²⁺')
    find('#study .step-picker select').select_option('0')
    expect(find('#part-type')).to_have_text('Микротрубочка')
    page.click('#earth-close')
    expect(page).to_have_url(url+'#physics')
    page.goto(url+'#table')
    page.get_by_label('Найти элемент или вещество',exact=True).first.fill('АТФ')
    page.get_by_role('button',name='Открыть вещество').first.click()
    page.get_by_role('button',name='В клетке',exact=True).first.click()
    expect(page).to_have_url(earth+'cell/animal/molecule/atp')
    frame=page.locator('iframe[name=earth]').element_handle().content_frame()
    frame.wait_for_function('typeof journey !== "undefined" && journey.active')
    expect(frame.locator('#microscope').locator('#study')).to_have_attribute('data-section','molecules')
    page.click('#earth-close')
    expect(page).to_have_url(url+'#table')
    expect(page.locator('dialog.bond-dialog')).to_be_visible()
    page.keyboard.press('Escape')
    print('Access, legacy link, wheel through bilayer, comparison, lab, pathways, genetics, bonds and chemistry OK',flush=True)



def lesson_login(browser):
    # A teacher sharing a link should reach the same bond after signing
    # in, even if the initial GET returned the gate instead of the app.
    page=browser.new_page(viewport=dict(width=834,height=692),reduced_motion='reduce')
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('https://gibs.earthdata.nasa.gov/**',lambda r:r.abort())
    target=url+'#physics/earth/cell/erythrocyte/part/hemoglobin/molecule/oxygen/bond/0'
    page.goto(target)
    page.get_by_role('radio',name='Я учитель',exact=True).check()
    page.get_by_label('Индивидуальный пароль').fill('teacher-test-90')
    page.get_by_role('button',name='Войти',exact=True).click()
    frame=page.frame_locator('iframe[name=earth]')
    expect(frame.locator('#microscope').locator('.lesson-title').nth(1)).to_contain_text('121 пм')
    expect(page).to_have_url(target)
    page.close()
    print('Teacher sign-in restores the complete shared molecular route OK',flush=True)


def embedded_bridge(browser):
    page = account(browser, 'teacher', 'teacher-test-90', 390, 844)
    page.goto(url+'#physics/earth/site/syria/bridge')
    frame = page.frame_locator('iframe[name=earth]')
    # Reduced motion skips the flight. Legacy bookmarks and the places
    # menu must still land on the same leaf, without a second selection.
    for w,h in [(390,844), (1280,720)]:
        page.set_viewport_size(dict(width=w, height=h))
        if w == 1280:
            frame.locator('#locations').tap()
            frame.locator('#route-syria').tap()
        expect(frame.locator('h1')).to_have_text('Флаговый лист')
        expect(frame.locator('dialog[open], #wheat-parts, #wheat-note')).to_have_count(0)
        expect(page.locator('#earth-close')).to_be_visible()
        expect(page).to_have_url(url+'#physics/earth/site/syria')
        screenshot(page, 'deir-leaf-'+str(w))
        frame.locator('#home').tap()
        expect(frame.locator('h1')).to_have_text('Земля')
    page.close()
    print('Embedded Syria flight on desktop and phone OK', flush=True)


def exercise(browser):
    protected = ['wheat.js', 'images/syria-bridge.webp', 'images/syria-journey.webp',
                 'images/syria-town.webp', 'images/syria-crossing.webp', 'images/syria-rows.webp', 'images/syria-stalks.webp',
                 'atlas-mode.js', 'microscope.js', 'fieldbook.js', 'study.js', 'atlas-mode.css',
                 'images/leaflet-pamir.webp', 'field-layout.js', 'cosmos/journey.js', 'cosmos/dawn.webp',
                 'solar.js', 'cosmos/view.js', 'reactions.js', 'genetics-study.js', 'images/catalog.webp',
                 'silk.js', 'images/silk-cloud.jpg', 'images/silk-noise.jpg',
                 'scene.html', 'engine.js', 'atlas.js', 'images/atlas-4-12-2.webp', 'images/day.jpg', 'images/pamir.webp',
                 'images/klamath-0.webp', 'images/klamath-12.webp', 'needle.js',
                 'images/needle-cell.webp', 'images/needle-mesophyll.webp']
    guest = browser.new_page()
    shared = ['shared/cells/'+name for name in ['cell-world.js', 'cell-v2.bin', 'cell-lod.bin', 'segmented.bin',
              'mito-studio.js', 'oxyhemoglobin.js', 'lipid-drop.js', 'render-budget.js', 'cell-paths.js',
              'energy-cloud.js', 'energy-sites.js', 'leaflet.js', 'globin-surface.js']]
    for path in shared:
        assert guest.request.get(url+path).status == 401
    for path in protected:
        assert guest.request.get(url+'physics/earth/'+path).status == 401
    guest.close()
    lesson_login(browser)
    embedded_bridge(browser)
    teacher = account(browser, 'teacher', 'teacher-test-90', 1440, 900)
    post(teacher, 'teacher/students', dict(firstName='Иван', lastName='Тест',
         password='earth-student-1', subjects=['chemistry','biology']))
    uid = teacher.request.get(url+'api/teacher/students', headers=headers(teacher)).json()['students'][0]['id']
    pupil = account(browser, 'student', 'earth-student-1', 820, 1180)
    files = []
    teacher.on('request', lambda r: files.append(r.url.split('/')[-1]) if '/physics/earth/' in r.url else None)
    teacher.goto(url+'#table')
    expect(teacher.locator('#table-target .element[data-symbol]')).to_have_count(118)
    for section in ['table', 'biology', 'teacher', 'homework']:
        teacher.goto(url+'#'+section)
        expect(teacher.locator('#earth-open')).to_be_hidden()
        expect(teacher.locator('#earth-atlas')).to_be_hidden()
    teacher.goto(url+'#physics')
    expect(teacher.locator('#physics-explorer .cosmo-board')).to_be_visible()
    expect(teacher.locator('#view-physics iframe, .physics-carousel')).to_have_count(0)
    expect(teacher.get_by_role('group',name='Версия карусели')).to_have_count(0)
    check_position(teacher)
    assert not files
    screenshot(teacher, 'desktop')
    earth = enter(teacher)
    assert {name for name in files if name.endswith(('.jpg','.webp'))} == {'day.jpg','night.jpg','terrain.jpg'}
    screenshot(teacher, 'planet')
    free_view(teacher, earth)
    assert any(name.startswith('atlas-4-') for name in files)
    earth.tap('#locations')
    earth.tap('#route-klamath')
    earth.tap('#go')
    earth.wait_for_function('atFork()')
    screenshot(teacher, 'coast')
    sea = earth.locator('#left').bounding_box()
    teacher.mouse.move(sea['x'] + 130, sea['y'] + 15)
    earth.wait_for_function("!$('#silk').hidden && left.thread.strength>.25 && !right.thread.strength")
    assert earth.evaluate('atFork() && !side')
    screenshot(teacher, 'coast-silk')
    assert {f'klamath-{i}.webp' for i in range(9)} <= set(files)
    assert not any(f'klamath-{i}.webp' in files for i in range(9,13))
    check_map(earth)
    check_measurements(earth)
    earth.press('#minus','ArrowUp')
    earth.wait_for_function('p===goal && p>.95 && p<1')
    earth.press('#plus','ArrowDown')
    earth.wait_for_function('atFork()')
    assert not set(files).intersection({'pamir.webp','bloom.webp','branch.webp','arms.webp'})
    earth.tap('#left')
    earth.wait_for_function('p===1.477')
    assert 'bloom.webp' in files and 'branch.webp' not in files
    check_passage(earth)
    earth.tap('#go')
    earth.wait_for_function('p===2 && !auto')
    check_field(earth, leave=True)
    earth.tap('#back')
    earth.wait_for_function('atFork()')
    earth.tap('#right')
    microscope(teacher, earth, files)
    assert 'branch.webp' in files
    assert {f'klamath-{i}.webp' for i in range(9,13)} <= set(files)
    teacher.click('#earth-close')
    expect(teacher.locator('iframe[name=earth]')).to_have_count(0)
    expect(teacher.locator('#earth-open')).to_be_focused()
    expect(teacher).to_have_url(url+'#physics')
    print('Independent assets, coast, both branches and return OK', flush=True)
    # Exercise the actual animated renderer, as well as the still version above.
    teacher.emulate_media(reduced_motion='no-preference')
    globe = enter(teacher)
    assert globe.evaluate("!reduced && $('#silk').hidden")
    pamir = globe.locator('#pin-pamir').bounding_box()
    x, y = pamir['x'] + 134, pamir['y'] + 56
    teacher.mouse.move(x, y)
    globe.wait_for_function("!$('#silk').hidden && $('#pin-pamir').thread.strength>.45")
    if globe.evaluate("!!$('#globe')"):
        assert globe.evaluate("$('#silk').dataset.renderer==='flow'")
        assert {'silk-noise.jpg', 'silk-cloud.jpg'} <= set(files)
    assert globe.evaluate("!target && !layers.size && !$('#pin-klamath').thread.strength")
    teacher.wait_for_timeout(350)
    screenshot(teacher, 'silk')
    teacher.mouse.down()
    teacher.mouse.move(x+98, y+20, steps=4)
    globe.wait_for_function("grab?.mode==='rotate' && $('#silk').hidden")
    teacher.mouse.up()
    teacher.mouse.move(40, 280)
    globe.wait_for_function("$('#silk').hidden && !stage.classList.contains('probing')")
    assert globe.evaluate('!target && !layers.size')
    teacher.click('#earth-close')
    teacher.emulate_media(reduced_motion='reduce')
    print('Silk on the visible hemisphere, pointer release and rotation OK', flush=True)
    teacher.goto(url+'#biology')
    expect(teacher.locator('#earth-open')).to_be_hidden()
    teacher.goto(url+'#physics')
    teacher.set_viewport_size(dict(width=1024, height=768))
    check_position(teacher)
    screenshot(teacher,'tablet-physics')
    earth = enter(teacher)
    for name in ['magadi','pamir','taiga','australia','rapa']:
        earth.tap('#locations')
        earth.tap('#route-'+name)
        earth.tap('#go')
        earth.wait_for_function('p===2&&!auto')
        check_map(earth)
        check_terrain(earth)
        check_passage(earth)
        check_field(earth, leave=True)
        if name=='rapa':
            earth.tap('#info')
            earth.select_option('#fieldbook select','adipocyte')
            earth.press('#fieldbook input','Home')
            expect(earth.locator('#fieldbook p').first).to_contain_text('не помещается')
            earth.press('#fieldbook input','End')
            expect(earth.locator('#fieldbook p').first).to_contain_text('19')
            expect(earth.locator('.field-links button').first).to_have_text('Белый адипоцит')
            earth.tap('#about button.round')
        assert name+'.webp' in files
        earth.tap('#home')
        earth.wait_for_function('!target&&p===0')
    teacher.keyboard.press('Escape')
    expect(teacher.locator('iframe[name=earth]')).to_have_count(0)
    expect(teacher).to_have_url(url+'#physics')
    teacher.set_viewport_size(dict(width=820, height=1180))
    check_position(teacher)
    screenshot(teacher,'portrait')
    earth = enter(teacher)
    screenshot(teacher,'tablet-earth')
    earth.tap('#pin-pamir')
    pinch(teacher, 90, 180)
    earth.wait_for_function('p===goal&&p>0')
    assert abs(earth.evaluate('scalePath().span(p)') - 1) < .00001
    pinch(teacher, 180, 180, -56, 18)
    earth.wait_for_function('p===goal')
    assert abs(earth.evaluate('scalePath().span(p)') - 1) < .00001
    earth.tap('#go')
    earth.wait_for_function('p===2&&!auto')
    screenshot(teacher,'tablet-pamir')
    teacher.tap('#earth-close')
    print('Five expedition routes and tablet layout OK', flush=True)
    atlas(teacher)
    laboratory(teacher)
    pupil.goto(url+'#physics')
    expect(pupil).to_have_url(url+'#table')
    expect(pupil.locator('#earth-atlas')).to_have_count(0)
    expect(pupil.locator('#earth-open')).to_have_count(0)
    pupil.goto(url+'#biology')
    expect(pupil.locator('[data-bio-panel=studio]')).to_be_visible()
    expect(pupil.locator('.bc-earth')).to_have_count(0)
    expect(pupil.locator('#earth-open')).to_have_count(0)
    for sections in [None,dict(chemistry=['table','substances','homework'],biology=['explore']),
                     dict(physics=['atlas','ege'])]:
        if sections:
            post(teacher, 'teacher/students/access', dict(id=uid,subjects=list(sections),sections=sections))
        assert 'earth-open' not in pupil.request.get(url, headers=headers(pupil)).text()
        assert 'earth-open' not in teacher.request.get(url+'?preview='+uid, headers=headers(teacher)).text()
        status = 200 if not sections or 'biology' in sections else 403
        for path in shared:
            assert pupil.request.get(url+path, headers=headers(pupil)).status == status, path
            assert teacher.request.get(url+path+'?preview='+uid, headers=headers(teacher)).status == status, path
        for path in protected:
            assert pupil.request.get(url+'physics/earth/'+path, headers=headers(pupil)).status == 403
            assert teacher.request.get(url+'physics/earth/'+path+'?preview='+uid, headers=headers(teacher)).status == 403
    post(teacher,'teacher/students/access',dict(id=uid,subjects=['physics'],sections=dict(physics=['explore'])))
    for path in shared:
        assert pupil.request.get(url+path, headers=headers(pupil)).status == 200, path
    # Access to the Earth lesson is enough for its molecular viewer.
    pupil.reload()
    pupil.goto(url+'#physics/earth/cell/forest/part/chloroplast/path/light')
    iframe=pupil.locator('iframe[name=earth]').element_handle().content_frame()
    iframe.wait_for_function('typeof journey !== "undefined" && journey.active')
    lesson=iframe.locator('#microscope')
    expect(lesson.locator('#study')).to_have_attribute('data-section','paths')
    expect(lesson.locator('#cell-type')).to_have_value('forest')
    lesson.locator('#study .level-switch button').first.click()
    expect(lesson.locator('#study .level-switch button').first).to_have_attribute('aria-pressed','true')
    pupil.click('#earth-close')
    assert not errors, errors
    print('Restricted and permitted pupils, teacher preview OK', flush=True)


try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'), args=['--enable-unsafe-swiftshader'])
        exercise(browser)
        browser.close()
finally:
    server.terminate()
    server.wait()
