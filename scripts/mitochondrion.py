"""Generate studio geometry in µm. Run from repo root with Python 3.12,
numpy, scipy, scikit-image, fast-simplification and libigl. Pass --v2 for M-v2.
An outer envelope surrounds a matrix whose surface folds inward at each
junction. Extract just two surfaces. No separate objects for cristae.
"""
import argparse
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

V2 = False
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


def folded_volume(seed):
    """Thin lamellar pockets in groups, sometimes facing one another."""
    rng=np.random.default_rng(seed)
    x,y,z=[(np.arange(n*2,dtype='f')-n)*STEP for n in ORIGIN]
    x,y,z=x[:,None,None],y[None,:,None],z[None,None,:]
    outer=wall(x,y,z)
    gap=.023
    matrix=outer-gap
    unpierced=matrix.copy()
    # Local groups follow the bend, leaving wider bays for the nucleoids.
    groups=[(-1.203,5,.064,.30),(-.824,6,.067,-.55),(-.324,6,.064,.45),
            (.089,5,.076,-.26),(.54,5,.061,.9),(.93,5,.065,-.43)]
    paths=[]
    for start,n,spacing,azimuth in groups:
        for i in range(n):
            base=start+spacing*i+rng.uniform(-.003,.003)
            sel=np.abs(x[:,0,0]-base)<.055
            pair=(i==1 or (i==4 and n==6))
            angle=azimuth+.15*(i-n/2)+rng.uniform(-.16,.16)+pi*(i%2)
            r=np.sqrt((R-gap)**2-max(0,abs(base)-L+R)**2)
            for side in range(1+int(pair)):
                a=angle+side*pi
                u=y*cos(a)+z*sin(a)
                v=z*cos(a)-y*sin(a)
                tip=r*.87
                depth=r*(rng.uniform(.53,.82) if pair else rng.uniform(1.02,1.76))
                width=r*rng.uniform(.55,.88)
                phase=rng.uniform(-pi,pi)
                t=(tip-u)/depth
                # A shallow flared pouch closes smoothly around the rim.
                across=v-r*.115*sin(4*t+phase)
                def centre(u,v):
                    return (base+.007*sin(9*u+5*v+phase)+.005*cos(18*v-8*u+phase)
                            +.002*sin(31*u+24*v+phase))
                mid=centre(u,v)
                ellipse=(2*t-1)**2+(across/width)**2*(1+.22*cos(t*8+phase))
                half=.0097*(1+.12*sin(14*u-16*v+phase)+.07*cos(24*u+10*v+phase))
                dx=x[sel]-mid
                fold=np.minimum(.078*(1-ellipse),half-np.abs(dx))
                fold=np.minimum(fold,outer[sel]-gap-.018)
                unpierced[sel]=np.minimum(unpierced[sel],-fold)
                tube=.0105-np.sqrt(dx*dx+(across*.27)**2)
                tube=np.minimum(tube,u-(tip-.048))
                fold=np.maximum(fold,tube)+np.maximum(.011-abs(fold-tube),0)**2/.044
                matrix[sel]=np.minimum(matrix[sel],-fold)
                # Sample the path from the intermembrane space into this pocket.
                U=np.linspace(r+.008,tip-depth*.6,90)
                V=r*.115*sin(4*(tip-U)/depth+phase)
                paths.append(curve(centre(U,V),U*cos(a)-V*sin(a),U*sin(a)+V*cos(a)))
    count=len(paths)
    assert label(unpierced<0)[1]==count+1
    matrix=gaussian_filter(matrix,1.02)
    assert label(matrix<0)[1]==1 and label(matrix>=0)[1]==1
    print(count,'lumina, all connected to the intermembrane space')
    return outer,matrix,np.vstack(paths)


def curve(x,y,z):
    # Shear neighbouring folds together, then roll and curve the long axis.
    x=x+.035*sin(6*y+2.6*x+.67)*cos(5*z)+.017*sin(11*z-4*y+5*x)+.009*cos(23*y+14*z+9*x)+.004*cos(39*y-23*z+6*x)
    x+=.19*y*sin(3.2*x-.45)+.075*z*cos(4.5*x)
    a=.47*sin(2.5*x-.8)+.20*x
    v,w=y*cos(a)-z*sin(a),y*sin(a)+z*cos(a)
    k=.96+.063*cos(5.1*x-.75)+.023*sin(8.7*x+.83)+.013*cos(12*v+4*w+6*x)
    y=k*v-.176*cos(2.7*x-.45)+.041*sin(3.4*x+.6)
    z=k*w+.079*sin(x*3.1+.2)+.014*cos(x*9+v*7)
    return np.stack((x,y,z),axis=-1)


def contents(matrix,sample):
    # Reserve 3 matrix sites for compact nucleoids and 440 for mitoribosomes.
    from scipy.ndimage import distance_transform_edt
    radius=distance_transform_edt(matrix>0)*STEP
    clearance=map_coordinates(radius,(sample/STEP+ORIGIN).T,order=1)
    centers=[]
    for target in (-.43,.45,.85):
        candidates=sample[(clearance>.042)&(abs(sample[:,0]-target)<.14)]
        centers.append(candidates[np.argmax(candidates[:,2])])
    free=np.ones(len(sample),bool)
    for c in centers:
        free&=np.linalg.norm(sample-c,axis=1)>.058
    ribo=[]
    for p in sample[free&(clearance>.020)&(clearance<.033)]:
        if ribo and np.min(np.linalg.norm(np.array(ribo)-p,axis=1))<.037:
            continue
        ribo.append(p)
        if len(ribo)==440:
            break
    assert len(ribo)==440
    return np.vstack((centers,ribo,sample[free&(clearance>.010)][:24000]))


def bend(points):
    # Apply one continuous deformation to both membranes. A future instance
    # can change the centreline and number/placement of folds independently.
    if V2:
        return curve(*points.T)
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


def mobile_contents(v1,f1,v2,f2,specks):
    """Sample both the peripheral gap and the continuous crista lumina.
    Each centre gets a bounded travel radius in units of 0.1 nm, computed
    against the same quantised, simplified surfaces that WebGL receives.
    """
    rng=np.random.default_rng(744)
    matrix=specks.astype(float)/20000
    candidates=rng.uniform(-1,1,(75000,3))*[1.45,.69,.58]
    candidates=np.rint(candidates*20000)/20000
    candidates=candidates[igl.fast_winding_number(v1,f1,candidates)>.9]
    candidates=candidates[igl.fast_winding_number(v2,f2,candidates)<.1]
    d1=np.sqrt(igl.point_mesh_squared_distance(candidates,v1,f1)[0])
    d2=np.sqrt(igl.point_mesh_squared_distance(candidates,v2,f2)[0])
    margin=np.minimum(d1,d2)
    valid=(margin>.005)&(d2<.012)
    ims=candidates[valid]
    assert len(ims)>500 and np.any(d1[valid]>.06)
    distance=np.sqrt(igl.point_mesh_squared_distance(matrix,v2,f2)[0])
    # Nucleoid, two-subunit mitoribosome, matrix speck and cytochrome c.
    distance[:3]-=.032
    distance[3:443]-=.012
    distance[443:]-=.005
    distance=np.concatenate((distance,margin[valid]-.002))
    radius=np.clip(np.floor(distance*10000),0,255).astype('u1')
    print(len(matrix),'matrix sites and',len(ims),'intermembrane sites')
    return (struct.pack('<II',len(matrix),len(ims))+specks.tobytes()
            +np.rint(ims*20000).astype('<i2').tobytes()+radius.tobytes())


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--v2',action='store_true')
    V2=parser.parse_args().v2
    if V2:
        STEP=.004
        ORIGIN=np.array([366,106,106])
        OUT=OUT.with_name('mito-v2.bin')
        outer,matrix,paths=folded_volume(451)
    else:
        outer,matrix=volume(391)
    a,v1,f1=mesh(outer,37000,False)
    b,v2,f2=mesh(matrix,404000 if V2 else 298000,True)
    overlap=remesh_self_intersections(np.vstack((v1,v2)),np.vstack((f1,f2+len(v1))),
                                      detect_only=True,first_only=True)[2]
    assert not len(overlap)
    # Low-contrast model of granules suspended within the matrix only.
    rng=np.random.default_rng(855)
    sample=rng.uniform(-1,1,(64000,3))*[L,R,R]
    free=map_coordinates(matrix,(sample/STEP+ORIGIN).T,order=1)>.014
    points=contents(matrix,sample) if V2 else sample[free][:11000]
    specks=np.rint(bend(points)*20000).astype('<i2')
    if V2:
        # Check the final quantised surfaces, after any local mesh repair.
        assert np.all(igl.fast_winding_number(v1,f1,paths)>.5)
        assert np.all(igl.fast_winding_number(v2,f2,paths)<.5)
        assert np.all(igl.fast_winding_number(v2,f2,specks.astype(float)/20000)>.5)
        payload=b'MIT3'+a+b+mobile_contents(v1,f1,v2,f2,specks)
    else:
        payload=b'MIT2'+a+b+specks.tobytes()
    OUT.write_bytes(gzip.compress(payload,compresslevel=6,mtime=0))
    print('Verified two disjoint closed surfaces.',OUT.stat().st_size,'bytes')
