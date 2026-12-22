"""Illustrative perinuclear ER in micrometres. Run with the Golgi baker's dependencies."""
import argparse
import gzip
from pathlib import Path
import struct
import numpy as np
from numpy import sin, cos, pi
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import igl
from igl.copyleft.cgal import remesh_self_intersections

rng = np.random.default_rng(3125)
step = .022
origin = np.array([108, 166, 126])
size = (300, 310, 252)
R = 1.91


def polar(r, a, b):
    return r*np.array([cos(a)*cos(b), sin(a)*cos(b), sin(b)])


def profile(a, b):
    return .039*sin(a*4+b*3)+.024*cos(8*b-2*a)+.014*sin(a*13+b*7)


def mid(i, a, b):
    return R+.204+i*.195+profile(a, b)+.027*sin(a*6+5*b+i*1.6)+.012*cos(14*a-11*b+i)


def pores():
    for j in range(183):
        yield polar(1,j*2.39996+rng.uniform(-.09,.09),np.arcsin((j+.5)/91.5-1))


def volume(axes, isolated):
    y,z = [(np.arange(size[k],dtype='f')-origin[k])*step for k in (1,2)]
    y,z = y[:,None],z[None,:]
    field = np.zeros(size, 'f')
    # A thin perinuclear compartment, bordered by inner and outer membranes.
    # The five irregular masks cover different angular sectors.
    for j in range(0, size[0], 10):
        x = ((np.arange(j,j+10,dtype='f')-origin[0])*step)[:,None,None]
        r = np.sqrt(x*x+y*y+z*z)
        d = np.abs(r-R)-.034
        if isolated:
            field[j:j+10] = d
            continue
        use = (r > 1.98) & (r < 3.11) & (x > -1.99)
        a = np.arctan2(np.broadcast_to(y,r.shape)[use],np.broadcast_to(x,r.shape)[use])
        b = np.arcsin(np.broadcast_to(z,r.shape)[use]/r[use])
        q = r[use]
        layer = d[use]
        for i in range(5):
            front = 1.04-.156*i+.14*sin(2*a+.86*i)+.055*cos(7*a+i*1.3)+.018*sin(19*a+3*i)
            back = -.8+.046*i+.18*sin(2*a-1.6*i)+.079*sin(5*a+2*i)
            top = [1.32,1.58,1.08,.87,.61][i]+.19*sin(4*b+1.6*i)+.06*cos(12*b+i)
            bottom = [-1.95,-2.16,-1.7,-1.97,-1.37][i]+.19*sin(4*b+2*i)+.066*cos(9*b+i)
            margin = np.maximum(np.maximum(b-front,back-b),np.maximum(a-top,bottom-a))
            thickness = .033+.004*cos(6*a+11*b+i)
            dist = np.hypot(q-mid(i,a,b),np.maximum(0,margin*q))-thickness
            layer = np.minimum(layer,dist)
        d[use] = layer
        field[j:j+10] = np.clip(d,-.2,.2)
    def capsule(p, q, radius, hole=False):
        lo = np.maximum(0,np.floor((np.minimum(p,q)-radius-.06)/step+origin).astype(int))
        hi = np.minimum(size,np.ceil((np.maximum(p,q)+radius+.06)/step+origin).astype(int))
        sl = tuple(slice(l,h) for l,h in zip(lo,hi))
        v = q-p
        xyz = np.ogrid[sl]
        vec = [(a-o)*step-x for a,o,x in zip(xyz,origin,p)]
        u = np.clip(sum(a*b for a,b in zip(vec,v))/max(1e-10,v@v),0,1)
        dst = np.sqrt(sum((a-u*b)**2 for a,b in zip(vec,v)))-radius
        field[sl] = np.maximum(field[sl],-dst) if hole else np.minimum(field[sl],dst)

    # Annular pores connect the two faces of the nuclear envelope around each opening.
    for v in axes:
        capsule(v*(R-.15),v*(R+.15),.066,True)
    if isolated:
        return gaussian_filter(field,.75)
    # Fenestrations through individual cisternae, bounded everywhere by membrane.
    for i in range(5):
        for j in range(28):
            a,b = rng.uniform([-1.85,-.8],[1.23,1.05-.14*i])
            v = polar(1,a,b)
            r = mid(i,a,b)
            capsule(v*(r-.085),v*(r+.085),rng.uniform(.047,.093),True)
    for i in range(5):
        for j,a in enumerate([-.98,-.53,.03,.35]):
            b = [0,-.27,0,.15][j]
            a += .06*sin(i*3+j)
            start = R+.014 if not i else mid(i-1,a,b)
            end = mid(i,a,b)
            capsule(polar(start,a,b),polar(end,a,b),.038 if not i else .048)
            if i and j%2:
                # Broad oblique continuations between selected neighbouring sheets.
                for k in range(1,9):
                    u = k/8
                    capsule(polar(start,a-.084*u,b+.028*u),polar(end,a-.135*u,b+.052*u),.042)
    # Peripheral mesh on the transversely curved outer surface. Offset successive
    # rows so branches meet predominantly in threes, with loops and variable spans.
    nodes = {}
    for i in range(6):
        for j in range(13):
            a = -1.65+j*.164+.044*sin(i*4.4+j)+rng.uniform(-.029,.029)
            b = -.51+i*.19+.044*cos(5*j+i)+rng.uniform(-.022,.022)
            r = 3.12+.14*cos(a*3+4*b)+rng.uniform(-.072,.072)
            nodes[i,j] = polar(r,a,b)
    def branch(p,q):
        v = rng.normal(size=3)*.039
        w = rng.normal(size=3)*.022
        prev = p
        for t in np.arange(1,9)/8:
            nxt = (1-t)*p+t*q+sin(pi*t)*v+sin(2*pi*t)*w
            capsule(prev,nxt,.036+.004*sin(5*t))
            prev = nxt
    for (i,j),p in nodes.items():
        if j: branch(p,nodes[i,j-1])
        if i and (i+j)%2==1: branch(p,nodes[i-1,j])
        if j in (0,12) and (i+j)%2==0:
            branch(p,nodes[i+1,j])
    for i,j in [(0,4),(1,8),(2,6),(3,2),(3,10),(4,5),(5,7)]:
        a,b = -1.55+j*.157,-.43+i*.153
        k = 3 if i==5 or j==2 else 4
        branch(nodes[i,j],polar(mid(k,a,b),a,b))
    return gaussian_filter(field,.75)


def bake(axes, isolated):
    return surface(volume(axes, isolated), origin, step, 148000 if isolated else 385000)


def surface(field, origin, step, target):
    assert all(f.min()>0 for axis in range(3) for f in (field.take(0,axis),field.take(-1,axis)))
    pts,f,*_ = marching_cubes(field,0,allow_degenerate=False)
    pts = (pts-origin)*step
    n,ids = igl.facet_components(f.astype('int64'))
    counts = np.bincount(ids)
    print('components',n,sorted(counts,reverse=True)[:8])
    if n>1:
        assert counts.max()>.995*len(f)
        active,indices = np.unique(f[ids==counts.argmax()],return_inverse=True)
        pts,f = pts[active],indices.reshape(-1,3)
    v,f,_,_ = igl.qslim(pts,f.astype('int32'),target,False)
    f = f.astype('int64')
    adj = igl.adjacency_matrix(f).tocsr()
    degree = np.array(adj.sum(axis=1)).reshape(-1,1)
    for k in [.47,-.45]*5:
        v += k*((adj@v)/degree-v)
    if np.sum(np.cross(v[f[:,0]],v[f[:,1]])*v[f[:,2]])<0:
        f = f[:,::-1].copy()
    print('mesh',len(v),len(f),igl.euler_characteristic(f),igl.is_edge_manifold(f)[0])
    for _ in range(12):
        v = np.round(v*7000)/7000
        hits = remesh_self_intersections(v,f,detect_only=True)[2]
        print('contacts',len(hits))
        if not len(hits):break
        ids = np.unique(f[hits.ravel()])
        for _ in range(2):
            v[ids] += .49*((adj[ids]@v)/degree[ids]-v[ids])
    assert not len(hits)
    assert igl.is_edge_manifold(f)[0] and np.all(igl.is_vertex_manifold(f))
    assert len(igl.boundary_facets(f)[0])==0 and igl.facet_components(f)[0]==1
    return v,f


def labels(v,f):
    norm = igl.per_vertex_normals(v,f)
    r = np.linalg.norm(v,axis=1)
    radial = np.sum(v*norm,axis=1)/r
    tree = cKDTree(v)
    # Cluster ribosomes on cytoplasmic faces, excluding rims and smooth tubules.
    candidates = np.flatnonzero((r>2)&(r<2.99)&(abs(radial)>.89))
    centers = v[rng.choice(candidates,850,replace=False)]
    near = cKDTree(centers).query(v[candidates])[0]
    ids = candidates[near<.089]
    sites = v[ids]+.019*norm[ids]
    order = rng.permutation(len(ids))
    occupied = np.zeros(len(ids),bool)
    nearby = cKDTree(sites).query_ball_point(sites,.044)
    good = []
    for i in order:
        if not occupied[i]:
            good.append(i)
            occupied[nearby[i]]=True
    good = np.array(good)
    # Ambient occlusion from other surfaces on the outward side.
    samples = tree.query_ball_point(v+norm*.115,.104,return_length=True)
    # RET2 stores the membrane vertex at each attachment site. The
    # renderer can orient the ribosome from its normal without a spatial
    # search across the mesh on the user's first approach.
    return np.clip(samples*14,0,240),ids[good]


if __name__=='__main__':
    axes = np.array(list(pores()))
    parser = argparse.ArgumentParser()
    parser.add_argument('--nucleus',action='store_true')
    isolated = parser.parse_args().nucleus
    v,f = bake(axes, isolated)
    if isolated:
        assert igl.euler_characteristic(f) == 4-2*len(axes)
        ao = np.clip((1.944-np.linalg.norm(v,axis=1))*1550,0,180)
        candidates = v[np.linalg.norm(v,axis=1)>1.942]
        candidates = candidates[cKDTree(axes*1.944).query(candidates)[0]>.124]
        seeds = candidates[rng.choice(len(candidates),62,replace=False)]
        sites = candidates[cKDTree(seeds).query(candidates)[0]<.105]
        sites = sites[np.arange(len(sites))%2==0]*1.009
    else:
        ao,sites = labels(v,f)
    head = struct.pack('<4sIII',b'RET1' if isolated else b'RET2',len(v),len(f),len(sites))
    payload = (head + np.rint(v*7000).astype('<i2').tobytes() +
               np.rint(ao).astype('<u2').tobytes() + f.astype('<u4').tobytes() +
               sites.astype('<f' if isolated else '<u4').tobytes() + axes.astype('<f').tobytes())
    dest = Path('site/shared/cells')/('nucleus.bin' if isolated else 'er.bin')
    dest.write_bytes(gzip.compress(payload,compresslevel=7,mtime=0))
    print(len(sites),'ribosomes',dest.stat().st_size,'bytes')
