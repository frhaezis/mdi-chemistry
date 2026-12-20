"""Bake the 3D Golgi study. Units: micrometres. Same dependencies as mitochondrion.py."""
import gzip
from pathlib import Path
import struct
import numpy as np
from numpy import sin, cos, pi
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes
import fast_simplification
import igl
from igl.copyleft.cgal import remesh_self_intersections

rng=np.random.default_rng(945)
step=.005
bounds=np.array([210,48,125])
x,y,z=np.ogrid[-210:211,-48:49,-125:126]
x,y,z=[a.astype('f')*step for a in (x,y,z)]


def warp(v):
    x,y,z=v.T
    h=y+.031*sin(x*5.2+.65)*cos(6*z)+.011*cos(14*x+9*z)+.006*sin(23*z-11*x)
    h+=.102-.415*x*x-.14*z*z+.22*x*z
    return np.stack((x+.08*y+.048*sin(6*z+3*y),h,z+.12*x*y+.02*sin(5*x)),axis=1)


def field(i):
    # Broad central lamellae, unequal swollen rims and progressively
    # fenestrated cis and trans faces. Each sac has its own lumen.
    rx=[.56,.69,.76,.80,.74,.66,.55][i]
    rz=[.32,.37,.40,.39,.395,.36,.33][i]
    u=x-.038*sin(i*3.1+1.3)-.033*cos(z*13+2*i)
    v=z-.035*sin(x*7+i)
    angle=np.arctan2(v/rz,u/rx)
    r=np.sqrt((u/rx)**2+(v/rz)**2)
    inset=(1-r+.037*sin(5*angle+i)+.027*sin(9*angle+3*i)+.013*sin(16*angle-i))*.47
    h=y-.0055*sin(x*8+2*i+6*z)-.003*sin(24*z+12*x+i)
    half=.014+.002*sin(x*15+6*z+1.5*i)+.002*cos(21*z-8*x+i)
    half=half+np.exp(-((inset-.012)/.053)**2)*(.014+.005*sin(angle*7+i))
    body=np.minimum(half-abs(h),inset+.012)
    for k in range([18,7,3,2,4,9,23][i]):
        a=(k+.25*sin(k*7.2+i))*2*pi/[18,7,3,2,4,9,23][i]
        rad=rng.uniform(.36,.86) if i in (0,6) else rng.uniform(.72,.94)
        hole=rng.uniform(.028,.070) if i in (0,6) else rng.uniform(.018,.04)
        body=np.minimum(body,np.hypot(u-rx*rad*cos(a),v-rz*rad*sin(a))-hole)
    # Buds and narrow tubular necks. Restrict the field updates to each tip.
    sign=1 if i<3 else -1
    def add(a,b,r):
        a,b=np.array(a),np.array(b)
        low=np.maximum(0,np.floor((np.minimum(a,b)-r-.02)/step).astype(int)+bounds)
        high=np.minimum(2*bounds+1,np.ceil((np.maximum(a,b)+r+.02)/step).astype(int)+bounds)
        region=tuple(slice(l,h) for l,h in zip(low,high))
        X,Y,Z=x[region[0]],y[:,region[1]],z[:,:,region[2]]
        d=b-a
        t=np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1]+(Z-a[2])*d[2])/max(d@d,1e-10),0,1)
        dist=r-np.sqrt((X-a[0]-d[0]*t)**2+(Y-a[1]-d[1]*t)**2+(Z-a[2]-d[2]*t)**2)
        cur=body[region]
        cur[:]=np.maximum(cur,dist)+np.maximum(.014-abs(cur-dist),0)**2/.056
    # Networks are extensions of the terminal sacs. No bridges between sacs.
    if i in (0,6):
        n=11 if i==0 else 17
        for j in range(n):
            a=2*pi*(j+rng.uniform(-.26,.26))/n
            start=(.75*rx*cos(a),0,.76*rz*sin(a))
            elbow=(rx*.94*cos(a),sign*rng.uniform(.055,.095),rz*.92*sin(a))
            tip=(elbow[0]+.09*cos(a+.52),sign*rng.uniform(.104,.156),elbow[2]+.066*sin(a))
            add(start,elbow,.021)
            add(elbow,tip,.016 if j%3 else .022)
            add(tip,tip,rng.uniform(.029,.048))
            if j%3==1:
                fork=(elbow[0]-.09*sin(a),elbow[1]+sign*.04,elbow[2]+.055*cos(a))
                add(elbow,fork,.017)
                add(fork,fork,.029)
        for j in range(4 if i==6 else 2):
            a=(-.31+.196*j,.0,.08*cos(j*4))
            b=(a[0]+.06,sign*.074,a[2]+.065)
            c=(a[0]+.19,sign*.01,a[2]+.11)
            add(a,b,.021)
            add(b,c,.019)
    else:
        for j in range(5):
            a=pi*(j%2)+(.6*j+i*.45)
            start=(.79*rx*cos(a),0,.79*rz*sin(a))
            tip=((rx+.083)*cos(a),.004*sin(j), (rz+.073)*sin(a))
            add(start,tip,.015)
            add(tip,tip,.026)
    return gaussian_filter(body,1.3)


def bake(i):
    density=field(i)
    pts,faces,*_=marching_cubes(density,0,allow_degenerate=False)
    pts=(pts-bounds)*step
    faces=faces.astype('int64')
    n,ids=igl.facet_components(faces)
    if n>1:
        counts=np.bincount(ids)
        print(i,'islands',counts)
        active,indices=np.unique(faces[ids==counts.argmax()],return_inverse=True)
        pts,faces=pts[active],indices.reshape(-1,3)
    pts,faces=fast_simplification.simplify(pts,faces.astype('int32'),target_count=45500 if i in (0,6) else 30500,agg=5)
    faces=faces.astype('int64')
    m=igl.adjacency_matrix(faces).astype(float)
    degree=np.array(m.sum(axis=1)).reshape(-1,1)
    for strength in [.4,-.38]*4:
        pts+=strength*((m@pts)/degree-pts)
    pts[:,1]+=.083*(3-i)
    v=np.round(warp(pts)*20000)/20000
    f=faces
    if np.sum(np.cross(v[f[:,0]],v[f[:,1]])*v[f[:,2]])<0:
        f=f[:,::-1].copy()
    # Fair small inverted triangles left by simplification at narrow necks.
    for _ in range(10):
        hit=remesh_self_intersections(v,f,detect_only=True)[2]
        if not len(hit):break
        ids=np.unique(f[hit.ravel()])
        for _ in range(3):
            v[ids]+=.48*((m[ids]@v)/degree[ids]-v[ids])
        v=np.round(v*20000)/20000
    assert igl.is_edge_manifold(f)[0] and np.all(igl.is_vertex_manifold(f))
    assert len(igl.boundary_facets(f)[0])==0 and igl.facet_components(f)[0]==1
    print(i,len(f),'triangles',1-igl.euler_characteristic(f)//2,'fenestrations')
    return v,f


def pack(v,f,region,occlusion):
    attrs=np.column_stack((region,occlusion)).astype('u1')
    return (struct.pack('<II',len(v),len(f))+np.rint(v*20000).astype('<i2').tobytes()+
            attrs.tobytes()+f.astype('<u4').tobytes())


if __name__=='__main__':
    vv,ff,layer=[],[],[]
    for i in range(7):
        v,f=bake(i)
        ff.append(f+sum(map(len,vv)))
        layer.extend([i]*len(v))
        vv.append(v)
    v,f=np.vstack(vv),np.vstack(ff)
    hit=remesh_self_intersections(v,f,detect_only=True)[2]
    print('intersections',len(hit))
    if len(hit):
        print(np.unique(np.array(layer)[f[hit,0]],axis=0,return_counts=True))
    assert not len(hit)
    # Estimate contact shading using neighbouring membrane area.
    from scipy.spatial import cKDTree
    tree=cKDTree(v)
    cover=tree.query_ball_point(v,.084,return_length=True)
    occlusion=np.clip((cover-70)*.81,0,235)
    # Free vesicles around the margins with clearance for independent drift.
    samples=warp(rng.uniform([-1,-.58,-.52],[1,.59,.52],(8000,3)))
    dist,_,_=igl.point_mesh_squared_distance(samples,v,f)
    ves=[]
    for p,d in zip(samples,np.sqrt(dist)):
        radius=rng.uniform(.024,.058)
        if not radius+.029<d<radius+.132 or abs(p[1])>.62:
            continue
        if any(np.linalg.norm(p-q)<radius+r+.057 for q,r in ves):
            continue
        ves.append((p,radius))
        if len(ves)==48:break
    spheres=np.array([[*p,r] for p,r in ves],dtype='<f')
    assert np.all(igl.fast_winding_number(v,f,spheres[:,:3].astype(float))<.1)
    # Samples for the lumen in section view.
    samples=warp(rng.uniform([-.91,-.444,-.48],[.91,.444,.48],(48000,3)))
    cargo=samples[igl.fast_winding_number(v,f,samples)>.9]
    d,_,_=igl.point_mesh_squared_distance(cargo,v,f)
    cargo=cargo[d>.006**2]
    payload=b'GOL1'+pack(v,f,layer,occlusion)+struct.pack('<II',len(ves),len(cargo))+spheres.tobytes()+cargo.astype('<f').tobytes()
    out=Path('site/physics/earth/golgi.bin')
    out.write_bytes(gzip.compress(payload,compresslevel=7,mtime=0))
    print(len(ves),'vesicles',len(cargo),'cargo',out.stat().st_size,'bytes')
