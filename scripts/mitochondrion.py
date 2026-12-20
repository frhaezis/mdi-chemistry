"""Generate studio geometry in µm. Run from repo root with Python 3.12,
numpy, scipy, scikit-image, fast-simplification and libigl.
An outer envelope surrounds a matrix whose surface folds inward at each
junction. Extract just two surfaces. No separate objects for cristae.
"""
import gzip
from pathlib import Path
import struct
import numpy as np
from numpy import sin, cos, pi
from scipy import sparse
from scipy.ndimage import gaussian_filter, label, map_coordinates
from skimage.measure import marching_cubes
import fast_simplification
import igl
from igl.copyleft.cgal import remesh_self_intersections

STEP = .006
ORIGIN = np.array([256,84,84])
L, R = 1.36, .384
OUT = Path('site/physics/earth/mito.bin')


def wall(x,y,z):
    # A cylinder with two hemispherical caps before bending.
    return R-np.sqrt(y*y+z*z+np.maximum(0,abs(x)-L+R)**2)


def volume(seed):
    rng=np.random.default_rng(seed)
    x,y,z=[(np.arange(n*2,dtype='f')-n)*STEP for n in ORIGIN]
    x,y,z=x[:,None,None],y[None,:,None],z[None,None,:]
    outer=wall(x,y,z)
    gap=.023
    matrix=outer-gap
    # Measure connectivity before and after creating the short necks.
    unpierced=matrix.copy()
    positions=np.linspace(-1.175,1.175,24)+rng.uniform(-.009,.009,24)
    for i,base in enumerate(positions):
        sel=np.abs(x[:,0,0]-base)<.095
        angle=pi*(i%2)+rng.uniform(-1.28,1.28)
        if i==12:
            angle=.35
        u=y*cos(angle)+z*sin(angle)
        v=z*cos(angle)-y*sin(angle)
        r=np.sqrt((R-gap)**2-max(0,abs(base)-L+R)**2)
        depth=r*rng.uniform(1.25,1.73)
        width=r*rng.uniform(.46,.79)
        tip=r*.858
        # The lumen is broad inside, narrowing near the membrane. Its two
        # faces undulate together, with a rounded return at the free rim.
        p=rng.uniform(-pi,pi)
        t=(tip-u)/depth
        mid=base+.012*sin(11*u+7*v+p)+.008*cos(16*v-7*u+p)+.004*sin(35*u+24*v+p)
        across=v-.072*sin(t*5+p)*r/R
        ellipse=((2*t-1)**2+(across/width)**2*(1+.37*cos(t*10+p)))
        half=.015*(1+.19*sin(14*u-16*v+p)+.17*cos(24*u+10*v+p))
        dx=x[sel]-mid
        fold=np.minimum(.078*(1-ellipse),half-np.abs(dx))
        # Keep a band of matrix between the distal rim and the boundary.
        fold=np.minimum(fold,outer[sel]-gap-.024)
        unpierced[sel]=np.minimum(unpierced[sel],-fold)
        tube=.014-np.sqrt(dx*dx+(across*.23)**2)
        tube=np.minimum(tube,u-(tip-.064))
        # Smooth union of lumen and its mouth.
        fold=np.maximum(fold,tube)+np.maximum(.016-abs(fold-tube),0)**2/.064
        matrix[sel]=np.minimum(matrix[sel],-fold)
    assert label(unpierced<0)[1]==len(positions)+1
    matrix=gaussian_filter(matrix,1.12)
    assert label(matrix<0)[1]==1 and label(matrix>=0)[1]==1
    print(len(positions),'lumina, all connected to the intermembrane space')
    return outer,matrix


def bend(points):
    # Apply one continuous deformation to both membranes. A future instance
    # can change the centreline and number/placement of folds independently.
    x,y,z=points.T
    x=x+.054*sin(8*y+3*x+.67)*cos(6*z)+.025*sin(14*z-4*y+5*x)+.012*cos(24*y+16*z+10*x)+.005*cos(39*y-23*z+6*x)
    a=.56*sin(2.5*x-.8)+.22*x
    v,w=y*cos(a)-z*sin(a),y*sin(a)+z*cos(a)
    k=1+.043*cos(5.1*x-.75)+.030*sin(8.7*x+.83)+.019*cos(12*v+4*w+6*x)
    y=k*v+.143*cos(x*2.35+.4)-.021*sin(x*5+.42)
    z=k*w+.079*sin(x*3.1+.2)+.014*cos(x*9+v*7)
    return np.stack((x,y,z),axis=-1)


def mesh(field,budget,inner):
    xyz,faces,_,_=marching_cubes(field,0,allow_degenerate=False,gradient_direction='ascent')
    xyz=(xyz-ORIGIN)*STEP
    print('raw topology',len(xyz),len(faces),igl.euler_characteristic(faces),igl.is_edge_manifold(faces)[0])
    xyz,faces=fast_simplification.simplify(xyz,faces.astype('int32'),target_count=budget,agg=5)
    # Edge collapse occasionally detaches a few triangles. Reject any
    # significant split, then verify the retained shell is a closed sphere.
    count,ids=igl.facet_components(faces.astype(np.int64))
    if count>1:
        counts=np.bincount(ids)
        print('component sizes',counts)
        assert counts.max()>.999*len(faces)
        active,indices=np.unique(faces[ids==counts.argmax()],return_inverse=True)
        xyz,faces=xyz[active],indices.reshape(-1,3)
    edges=sparse.csr_matrix((np.ones(faces.size),(faces.ravel(),faces[:,[1,2,0]].ravel())),
                            shape=(len(xyz),len(xyz)))
    lap=sparse.diags(1/np.asarray(edges.sum(axis=1)).ravel())@edges-sparse.eye(len(xyz))
    for _ in range(4):
        for factor in (.48,-.49):
            xyz+=factor*(lap@xyz)
    # Local accessibility from the density of nearby membrane, at two scales.
    voxels=np.zeros(field.shape,'f')
    np.add.at(voxels,tuple(np.rint(xyz/STEP+ORIGIN).astype(int).T),1)
    shade=np.zeros(len(xyz))
    for sigma in (4.,11.):
        density=gaussian_filter(voxels,sigma)
        values=map_coordinates(density,(xyz/STEP+ORIGIN).T,order=1)
        shade+=np.clip((values/np.mean(values)-.4)*.36,0,.5)
    depth=wall(*xyz.T)-.023
    attr=np.column_stack((np.clip(depth/.064,0,1),shade))
    # Verify the exact quantised geometry sent to the browser.
    pos=np.rint(bend(xyz)*20000).astype('<i2')
    v=pos.astype(float)/20000
    f=faces.astype(np.int64)
    if np.sum(np.cross(v[f[:,0]],v[f[:,1]])*v[f[:,2]])<0:
        f=f[:,::-1].copy()
    print('inner' if inner else 'outer',len(v),len(f),'Euler',igl.euler_characteristic(f))
    assert igl.is_edge_manifold(f)[0] and np.all(igl.is_vertex_manifold(f))
    assert igl.euler_characteristic(f)==2 and len(igl.boundary_facets(f)[0])==0
    assert igl.facet_components(f)[0]==1
    collisions=remesh_self_intersections(v,f,detect_only=True)[2]
    print('intersections',len(collisions))
    # A sharp bend can invert a sliver during decimation. Fair only those
    # one-rings, then repeat the exact test on the quantised output.
    for _ in range(6):
        if not len(collisions):
            break
        ids=np.unique(f[collisions.ravel()])
        for _ in range(3):
            v[ids]+=.48*(lap[ids]@v)
        pos=np.rint(v*20000).astype('<i2')
        v=pos.astype(float)/20000
        collisions=remesh_self_intersections(v,f,detect_only=True)[2]
        print('after local fairing',len(collisions))
    assert not len(collisions)
    buf=struct.pack('<II',len(v),len(f))+pos.tobytes()+np.rint(attr*255).astype('u1').tobytes()
    # Zigzag variable-length deltas exploit neighbouring faces in grid order.
    previous=0
    indices=bytearray()
    for current in f.ravel().tolist():
        delta=current-previous
        previous=current
        code=(delta<<1) ^ (delta>>31)
        while code>=128:
            indices.append((code&127)|128)
            code>>=7
        indices.append(code)
    return buf+indices,v,f


if __name__=='__main__':
    outer,matrix=volume(391)
    a,v1,f1=mesh(outer,37000,False)
    b,v2,f2=mesh(matrix,298000,True)
    overlap=remesh_self_intersections(np.vstack((v1,v2)),np.vstack((f1,f2+len(v1))),
                                      detect_only=True,first_only=True)[2]
    assert not len(overlap)
    # Low-contrast model of granules suspended within the matrix only.
    rng=np.random.default_rng(855)
    sample=rng.uniform(-1,1,(64000,3))*[L,R,R]
    free=map_coordinates(matrix,(sample/STEP+ORIGIN).T,order=1)>.014
    specks=np.rint(bend(sample[free][:11000])*20000).astype('<i2')
    OUT.write_bytes(gzip.compress(b'MIT2'+a+b+specks.tobytes(),compresslevel=6,mtime=0))
    print('Verified two disjoint closed surfaces.',OUT.stat().st_size,'bytes')
