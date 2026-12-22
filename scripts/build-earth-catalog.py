"""Render the catalogue from the live meshes with Python 3, Playwright and ImageMagick."""
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[1] / 'site'
EARTH = SITE / 'physics' / 'earth'


class LocalFiles(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def render(page, dest):
    page.wait_for_selector('body[data-ready]')
    keys = page.evaluate("""async () => {
      const {organisms,partIndex,attachPart}=await import('../../shared/cells/models.js');
      const {createMicroscope}=await import('./microscope.js');
      const panel=document.createElement('div');
      document.body.append(panel);
      const scope=createMicroscope(panel,{exit(){},setPath(){},visit:d=>scope.open(d)});
      const list=organisms.map(s=>({cell:s.id})).concat(
        partIndex.flatMap(g=>g.slice(1).map(id=>attachPart('animal',id))));
      const view=panel.shadowRoot.querySelector('#living');
      window.renderPreview=async i=>{
        const target=list[i];
        await scope.open(target);
        if(!i)scope.show();
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const shown=scope.context();
        if((target.part||target.cell)!==(shown.part||shown.cell))throw Error('Missing model '+i);
        return view.toDataURL('image/png').split(',')[1]
      };
      return list.map(d=>d.part||d.cell)
    }""")
    frames = []
    for i, key in enumerate(keys):
        frame = dest / f'{i:02}-{key}.png'
        frame.write_bytes(base64.b64decode(page.evaluate('i=>renderPreview(i)', i)))
        print(i, key, flush=True)
        frames.append(frame)
    sheet = dest / 'catalog.webp'
    subprocess.run(['montage', *frames, '-tile', '8x', '-geometry', '144x120+0+0',
                    '-background', '#0b1528', '-quality', '89', sheet], check=True)
    shutil.copyfile(sheet, EARTH / 'images' / sheet.name)


def membranes(page, dest):
    """Orthographic diffuse layer only. Live solutes and their timing stay in WebGL."""
    page.wait_for_selector('body[data-ready]')
    keys = page.evaluate("""async () => {
      const T=await import('../../engine/three.module.min.js');
      const {membraneWorld,membranes,overhead}=await import('./bilayer.js');
      const {clock,cut}=await import('../../shared/cells/optics.js');
      const renderer=new T.WebGLRenderer();
      const target=new T.WebGLRenderTarget(1024,1024);
      renderer.setRenderTarget(target);renderer.setClearColor(0x161b30);
      const membrane=membraneWorld(true);
      const top=overhead(),size=target.width;
      const pixels=new Uint8Array(4*size*size);
      const out=document.createElement('canvas');
      out.width=out.height=size;
      const ctx=out.getContext('2d');
      window.renderSheet=id=>{
        clock.value=0;cut.value=100;
        membrane.setHost(id);
        for(const strand of membrane.strands)strand.visible=false;
        renderer.render(membrane.scene,top);
        renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
        const rgba=ctx.createImageData(size,size);
        for(let i=0;i<size;i++)rgba.data.set(pixels.subarray(4*size*i,4*size*(i+1)),4*size*(size-i-1));
        ctx.putImageData(rgba,0,0);
        return out.toDataURL('image/png').split(',')[1]
      };
      return membranes
    }""")
    for key in keys:
        frame = dest / f'leaflet-{key}.png'
        frame.write_bytes(base64.b64decode(page.evaluate('id=>renderSheet(id)', key)))
        output = EARTH / 'images' / f'leaflet-{key}.webp'
        subprocess.run(['convert', frame, '-define', 'webp:use-sharp-yuv=true',
                        '-quality', '94', output], check=True)
        print(key, output.stat().st_size, flush=True)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(LocalFiles, directory=SITE)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with TemporaryDirectory() as work, sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                             args=['--enable-unsafe-swiftshader'])
                page = browser.new_page(viewport=dict(width=432, height=360), reduced_motion='reduce')
                page.route('https://**', lambda r: r.abort())
                page.goto(f'http://127.0.0.1:{server.server_port}/physics/earth/scene.html')
                (membranes if '--membranes' in sys.argv else render)(page, Path(work))
                browser.close()
        finally:
            server.shutdown()
