"""Generate the shared cell-scale membranes from the approved, bent MIT3 mesh."""
import gzip
import struct
from pathlib import Path

import igl
import numpy as np
from igl.copyleft.cgal import remesh_self_intersections
from scipy.spatial import cKDTree


def reduce_layer(data, offset, budget):
    n, m = struct.unpack_from('<II', data, offset)
    v = np.frombuffer(data, '<i2', 3*n, offset+8).reshape(-1, 3).astype(float)/20000
    attr = np.frombuffer(data, 'u1', 2*n, offset+8+6*n).reshape(n, 2)
    offset += 8 + n*8
    idx = []
    last = 0
    for _ in range(3*m):
        bits = shift = 0
        while True:
            b = data[offset]
            offset += 1
            bits |= (b & 127) << shift
            if b < 128:
                break
            shift += 7
        last += (bits >> 1) ^ -(bits & 1)
        idx.append(last)
    faces = np.array(idx, dtype='int32').reshape(-1, 3)
    points, f, _, _ = igl.decimate(v, faces, budget, True)
    pos = np.rint(points*20000).astype('<i2')
    assert igl.is_edge_manifold(f)[0] and igl.euler_characteristic(f) == 2
    assert igl.facet_components(f)[0] == 1 and not len(igl.boundary_facets(f)[0])
    nearest = cKDTree(v).query(points)[1]
    buf = struct.pack('<II', len(points), len(f)) + pos.tobytes() + attr[nearest].tobytes()
    indices = bytearray()
    last = 0
    for current in f.ravel().tolist():
        delta = current - last
        last = current
        code = (delta << 1) ^ (delta >> 31)
        while code >= 128:
            indices.append((code & 127) | 128)
            code >>= 7
        indices.append(code)
    return offset, buf + indices, pos.astype(float)/20000, f


def flex(p, phase, time, live=True):
    """Match the deformation in mito-studio.js at representative phases."""
    x, y, z = p.T.copy()
    y += .004*(np.sin(2.94*x+time*.27)-np.sin(2.94*x)) + .0015*x*np.sin(time*.23)
    z += .003*(np.sin(3.75*x-time*.29)-np.sin(3.75*x))
    a = 13*x + 7*y + 4*z
    x += .0026*(np.sin(a+time*.59)-np.sin(a))*np.cos(z*6)
    y += .084*np.sin(phase)*np.cos(2.7*x+phase)
    z += .046*np.sin(phase*.68)*np.sin(3.4*x+phase)
    if live:
        y += .061*np.sin(2.3*x+.89*time) + .032*x*np.cos(time*.76)
        z += .041*np.cos(2.6*x-time*.58)
    x += .021*np.sin(6*x+phase)*np.sin(phase)
    return np.column_stack([x,y,z])


def fair(vertices, faces):
    # Smooth only vertices at contacts introduced by simplification or bending.
    lap = igl.adjacency_matrix(faces).tocsr()
    for _ in range(10):
        touched = []
        for live, count in ((False, 6), (True, 11)):
            for phase in np.arange(count)*2.39:
                for t in (0, phase, phase+2, phase+5):
                    v = flex(vertices, phase, t, live)
                    hits = remesh_self_intersections(v, faces, detect_only=True)[2]
                    if len(hits):
                        touched.extend(faces[hits.ravel()].ravel())
        ids = np.unique(touched)
        print('Vertices to smooth', len(ids))
        if not len(ids):
            return
        adj = lap[ids]
        neighbours = (adj @ vertices)/np.asarray(adj.sum(axis=1)).reshape(-1, 1)
        vertices[ids] = np.rint((.57*vertices[ids] + .43*neighbours)*20000)/20000
    raise ValueError('Intersecting membranes')


def update_positions(buf, points):
    return buf[:8] + np.rint(points*20000).astype('<i2').tobytes() + buf[8+len(points)*6:]


def suspended_sites(data, offset, vertices, fa, fb, split):
    """Recheck a subset of the studio's tracer sites on the reduced surfaces."""
    matrix, gap = struct.unpack_from('<II', data, offset)
    coords = np.frombuffer(data, '<i2', 3*(matrix+gap), offset+8).reshape(-1, 3)
    coords = coords.astype(float)/20000
    a, b = vertices[:split], vertices[split:]
    def select(p, outside, radius, count):
        side = igl.fast_winding_number(b, fb, p)
        valid = side < .1 if outside else side > .9
        if outside:
            valid &= igl.fast_winding_number(a, fa, p) > .9
        p = p[valid]
        d = np.sqrt(igl.point_mesh_squared_distance(p, b, fb)[0])
        if outside:
            d = np.minimum(d, np.sqrt(igl.point_mesh_squared_distance(p, a, fa)[0]))
        valid = d > radius + .002
        return p[valid][:count], d[valid][:count] - radius

    # Use the ordinary matrix granules after the 443 nucleoid/ribosome sites.
    granules, travel = select(coords[443:matrix], False, .005, 1600)
    carriers, margin = select(coords[matrix:], True, .002, 420)
    assert len(granules) > 500 and len(carriers) > 100
    sites = np.vstack([granules, carriers])
    limits = np.clip(np.floor(np.r_[travel, margin]*10000), 0, 255).astype('u1')
    return (struct.pack('<II', len(granules), len(carriers)) +
            np.rint(sites*20000).astype('<i2').tobytes() + limits.tobytes())


root = Path(__file__).resolve().parents[1] / 'site/physics/earth'
source = gzip.decompress((root / 'mito-v2.bin').read_bytes())
assert source[:4] == b'MIT3'
off, outer, a, fa = reduce_layer(source, 4, 8000)
off, inner, b, fb = reduce_layer(source, off, 76000)
vertices = np.vstack([a, b])
fair(vertices, np.vstack([fa, fb+len(a)]))
outer = update_positions(outer, vertices[:len(a)])
inner = update_positions(inner, vertices[len(a):])
sites = suspended_sites(source, off, vertices, fa, fb, len(a))
(root / 'mito-cell.bin').write_bytes(gzip.compress(b'MIT3' + outer + inner + sites, mtime=0))
