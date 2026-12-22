"""blender -b /workspace/cell-cycles/Animal-cell.blend -t 4 --python-exit-code 1 -P scripts/export-cell.py
Export the surface, cortical web and background for the integrated cell.
Pack the turntable in object space and the surrounding tissue in world space.
The original meshes are wrapped quad grids. Keeping their dimensions allows
the viewer to reconstruct indices and normals without shipping either.
"""
from pathlib import Path
import sys
import struct
import math
import bpy
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

scene = bpy.context.scene
scene.frame_set(1)
root = scene.objects['Cell • turntable']
# group, columns in source grid, target intervals along and around the surface
grids = {
    'Unbroken plasma': ('skin',340,100,200),
    'Neighbour': ('tissue',172,32,64),
    'Nucleus': ('nucleus',188,60,120),
    'Rough ER': ('er',52,117,32),
    'Perinuclear ER': ('er',40,78,24),
    'Golgi': ('golgi',36,63,20),
    'Crista': ('crista',12,20,8),
    'Outer membrane': ('outer',47,57,28),
    'Inner core': ('matrix',41,48,20)
}
particles = {'Surface glycoprotein':('sugar',12), 'Nuclear pore':('pore',42),
             'Membrane-bound':('ribosome',42), 'Free ribosomes':('free',12),
             'Transport vesicles':('vesicle',42)}
curves = {'Branched glycans':'branch','Cortical bundles':'cable','Submembrane actin web':'actin'}
blocks = []
for ob in sorted(scene.objects,key=lambda o:o.name):
    if ob.type=='CURVE':
        paths=[]
        for s in ob.data.splines:
            path=np.array([p.co[:3] for p in s.points])
            if len(path)>10:
                path=path[np.r_[0:len(path)-1:2,len(path)-1]]
            paths.append(np.column_stack((path,np.arange(len(path))==0)))
        blocks.append((curves[ob.name],np.concatenate(paths),0,0))
        continue
    if ob.type!='MESH' or ob.name=='Cytosol':
        continue
    transform=ob.matrix_world if not ob.parent else root.matrix_world.inverted() @ ob.matrix_world
    xyz=np.empty(3*len(ob.data.vertices),np.float32)
    ob.data.vertices.foreach_get('co',xyz)
    xyz=xyz.reshape(-1,3) @ np.array(transform.to_3x3()).T+np.array(transform.translation)
    for prefix,(name,m,n,k) in grids.items():
        if ob.name.startswith(prefix):
            surface=xyz.reshape(-1,m,3)
            rows=np.linspace(0,len(surface)-1,n+1).round().astype(int)
            cols=np.linspace(0,m,k,endpoint=False).round().astype(int)
            verts=surface[rows][:,cols].reshape(-1,3)
            blocks.append((name,verts,n,k))
            break
    else:
        name,stride=next(v for prefix,v in particles.items() if ob.name.startswith(prefix))
        clusters=xyz.reshape(-1,stride,3)
        centres=clusters.mean(axis=1)
        radius=np.linalg.norm(clusters[:,0]-centres,axis=1)
        blocks.append((name,np.column_stack((centres,radius)),0,0))

# Ray-trace a short-range visibility texture at the mesh vertices. Use the
# full sphere, as cisternae are visible from either side. Keep the key light
# mostly dynamic, so contact shadows stay put when the specimen turns.
solid={'nucleus','er','matrix','crista','golgi'}
sys.path.insert(0,str(Path(__file__).resolve().parent))
from cell_organelles import remodel
remodel(blocks)
solid.update({'nucleolus','smooth'})
points=[]
faces=[]
for name,vs,n,k in blocks:
    if name not in solid:continue
    for i in range(n*k):
        a=len(points)+i
        b=a+1 if i%k!=k-1 else a+1-k
        faces.append((a,b,b+k,a+k))
    points.extend(vs.tolist())
bvh=BVHTree.FromPolygons(points,faces)
rays=[]
for j in range(32):
    z=(j+.5)/16-1
    r=math.sqrt(1-z*z)
    rays.append(Vector((r*math.cos(j*2.39996),r*math.sin(j*2.39996),z)))
def bake(pt):
    blocked=0
    key=0
    for d in rays:
        distance=bvh.ray_cast(pt+d*.006,d,.54)[3]
        if distance is not None:
            blocked+=1-distance/.54
            if d.y-d.x>.55:key+=1-distance/.54
    return round(255*(1-blocked/32)),round(255*(1-key/sum(d.y-d.x>.55 for d in rays)))

# Preserve the original occlusion bake. Replacement organelles and
# cytoplasmic populations now have their own geometry and LODs.
blocks=[block for block in blocks if block[0] in ('skin','tissue','actin','branch','sugar')]
dest=Path('site/shared/cells')/'cell-v2.bin'
with dest.open('wb') as out:
    out.write(struct.pack('<4sI',b'SSC1',len(blocks)))
    for name,vs,n,k in blocks:
        out.write(struct.pack('<12sHHI',name.encode(),n,k,len(vs)))
        data=np.zeros((len(vs),4),dtype='<i2')
        p=np.rint(vs[:,:3]*2048)
        assert np.max(np.abs(p))<32768
        data[:,:3]=p
        if n==0:
            data[:,3]=np.rint(vs[:,3]*16384)
        elif name in solid:
            ao=np.array([bake(Vector(x)) for x in vs],dtype=np.uint8)
            data.view('u1').reshape(-1,8)[:,6:]=ao
        else:data[:,3]=-1
        out.write(data.tobytes())
    # Tileable Blender Perlin relief field. Use sheet normals at run time to
    # sample it at different frequencies in 3D without seams at the poles.
    tex=np.empty((64,64,64),np.float32)
    for z,y,x in np.ndindex(tex.shape):
        tex[z,y,x]=noise.noise((x*.30,y*.30,z*.30),noise_basis='PERLIN_NEW')
    for axis in range(3):
        t=np.swapaxes(tex,0,axis)
        for i in range(3):
            t[i]=t[i]*(i+1)/4+t[-1]*(3-i)/4
    out.write(np.clip(128+tex*143,0,255).astype('u1').tobytes())
print('Surfaces:',sum(2*n*k for _,_,n,k in blocks),'triangles.',dest.stat().st_size,'bytes.')
