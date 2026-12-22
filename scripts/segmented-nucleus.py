"""Bake one connected, perforated double membrane for a neutrophil nucleus.

The physical inputs are in micrometres. The shape and pore locations are
illustrative, shared at all camera distances. Uses reticulum.py dependencies.
"""
import gzip
from pathlib import Path
import struct
import igl
import numpy as np
from scipy.ndimage import gaussian_filter
from reticulum import surface

centres = np.array([[-1.88, .80, .42], [.67, 1.76, -.22],
                    [1.93, -.62, .29], [-.28, -1.89, .16]], dtype='f')
radii = np.array([[1.21, 1.14, 1.24], [1.14, 1.11, 1.22],
                  [1.11, 1.17, 1.19], [1.15, 1.03, 1.18]], dtype='f')
unit = 1.75
pitch = .022
origin = np.array([154, 150, 88])


def field(x, y, z):
    def blend(a, b):
        return np.minimum(a, b) - np.maximum(0., .34 - np.abs(a-b))**2 / 1.36
    result = np.inf
    for (cx, cy, cz), (rx, ry, rz) in zip(centres, radii):
        distance = (np.sqrt(((x-cx)/rx)**2 + ((y-cy)/ry)**2 + ((z-cz)/rz)**2)-1) * 1.15
        result = np.minimum(result, distance)
    for a, b in zip(centres, centres[1:]):
        v = (a+b)*.569
        for p, q in ((a, v), (v, b)):
            u = q-p
            vec = [x-p[0], y-p[1], z-p[2]]
            t = np.clip(sum(r*s for r, s in zip(vec, u))/(u@u), 0, 1)
            distance = np.sqrt(sum((r-t*s)**2 for r, s in zip(vec, u)))
            result = blend(result, distance-.164)
    return result+.029*np.sin(4*x-2*z)*np.cos(5*y+z)+.015*np.cos(8*y-7*z)*np.sin(5*x+6*z)


def apertures():
    directions = np.eye(3)*.0005
    for c, scale in zip(centres, radii):
        for j in range(63):
            y = (j+.5)/31.5-1
            w, phi = np.sqrt(1-y*y), j*2.39996323+c[0]
            vec = np.array([w*np.cos(phi), y, w*np.sin(phi)])
            p = c+scale*vec
            if field(*p)<-.06 or field(*(p+vec*.25))<.17:
                continue  # no pores inside the isthmus
            for _ in range(4):
                normal = np.array([field(*(p+d))-field(*(p-d)) for d in directions])
                normal /= np.linalg.norm(normal)
                p -= normal*field(*p)
            yield p, normal


def volume(sites):
    grid = np.empty(2*origin, 'f')
    x, y, z = [pitch*(np.arange(2*i, dtype='f')-i) for i in origin]
    for i in range(0, len(x), 8):
        d = field(x[i:i+8, None, None], y[None, :, None], z[None, None, :])
        grid[i:i+8] = np.abs(d)-.034
    for p, normal in sites:
        sl = tuple(slice(i-11, i+12) for i in np.rint(p/pitch+origin).astype(int))
        vec = [(a-o)*pitch-c for a, o, c in zip(np.ogrid[sl], origin, p)]
        t = np.clip(sum(a*b for a, b in zip(vec, normal)), -.12, .12)
        distance = np.sqrt(sum((a-t*b)**2 for a, b in zip(vec, normal)))
        grid[sl] = np.maximum(grid[sl], .065-distance)
    return gaussian_filter(grid, .7)


if __name__ == '__main__':
    sites = list(apertures())
    print('pores', len(sites))
    vertices, faces = surface(volume(sites), origin, pitch/unit, 169000)
    assert igl.euler_characteristic(faces) == 4-2*len(sites)
    assert np.linalg.norm(vertices, axis=1).max() < 1.96
    depth = field(*(vertices*unit).T)
    ao = np.clip((.036-depth)*1960, 0, 200)
    # Store the locations of the lobes alongside the membrane. The viewer
    # arranges chromatin and mRNA transport in this very coordinate frame.
    markers = np.array([np.r_[p/unit, n] for p, n in sites])
    outline = np.c_[centres, radii]/unit
    header = struct.pack('<4sIII', b'SEG1', len(vertices), len(faces), 0)
    raw = (header + np.rint(vertices*7000).astype('<i2').tobytes() +
           np.rint(ao).astype('<u2').tobytes() + faces.astype('<u4').tobytes() +
           struct.pack('<ff', unit, len(centres)) + outline.astype('<f').tobytes() +
           markers.astype('<f').tobytes())
    target = Path('site/shared/cells/segmented.bin')
    target.write_bytes(gzip.compress(raw, compresslevel=7, mtime=0))
    print(target, target.stat().st_size)
