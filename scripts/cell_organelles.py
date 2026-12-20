"""Replacement organelles for the v2 turntable. All coordinates in µm."""
from math import sin, cos, pi, tau, sqrt, acos
from random import Random

import numpy as np
from mathutils import Vector as V, Euler, noise


def remodel(blocks):
    rng = Random(31)
    u = rng.uniform
    blocks[:] = [b for b in blocks if b[0] in
                 {'skin','tissue','actin','cable','branch','sugar','free'}]

    def surface(name, rows, cols, f):
        points = [tuple(f(i/rows, tau*j/cols)) for i in range(rows+1) for j in range(cols)]
        blocks.append((name,np.array(points),rows,cols))

    def dots(name, particles):
        blocks.append((name,np.array([(*p,r) for p,r in particles]),0,0))

    def warp(p):
        return p + noise.noise_vector(p*2.7)*.055 + noise.noise_vector(p*8)*.015

    def unit(t,a):
        return V((sin(t)*cos(a),sin(t)*sin(a),-cos(t)))

    def direction():
        return unit(acos(u(-1,1)),u(0,tau))

    # Interphase. Separate closed meshes for the nuclear envelope and nucleolus.
    center = V((-1.15,.72,.42))
    def shell(q):
        p = V((1.84*q.x,1.52*q.y,1.47*q.z))
        return center+p*(1+.043*noise.noise(p*1.6)+.014*noise.noise(p*5))
    surface('nucleus',64,124,lambda t,a:shell(unit(pi*t,a)))
    dots('pore',[(shell(direction()),u(.015,.031)) for _ in range(510)])
    def dense(q):
        return center+V((-.12,.04,.57))+q*(.48+.064*noise.noise(q*4)+.036*noise.noise(q*12))
    surface('nucleolus',44,72,lambda t,a:dense(unit(pi*t,a)))
    dots('granule',[(dense(direction()),u(.009,.031)) for _ in range(1600)])

    # Nested rough ER. The edges roll outward at different heights, following
    # a shared corrugation so adjacent sheets don't simply cross each other.
    ribosomes = []
    def bind(f,count):
        for _ in range(count):
            t,a = u(.015,.985),u(0,tau)
            for k in range(rng.randint(1,4)):
                p=f(t+.003*k,a+.07*sin(k*2))
                ribosomes.append((p,u(.011,.022)))
    for j in range(5):
        def cisterna(t,a):
            th = -3.28+.09*j+(4.29-.105*j)*t+.104*sin(2*j)
            h = max(0,sin(pi*t))**.35
            w = h*sin(a)
            ripple = .09*cos(6*th+1.6*w)+.082*sin(9*th-w)+.036*sin(17*th+.45*j+w*2)
            offset = .182*j+.042*cos(a)*h+ripple-.21*w*w+.068*w
            z = .08+.19*sin(4*th+.39*j)+.115*cos(7*th+.32*j)+1.31*w
            z += .13*sin(12*th+j)*w+.064*sin(20*th+j*.72)*w-.072*j
            p=center+V(((1.98+offset)*cos(th),(1.72+offset)*sin(th),z))
            return warp(p)+.036*noise.noise_vector(p*5.2)+.014*noise.noise_vector(p*12)
        surface('er',130,36,cisterna)
        bind(cisterna,445)
    for j in range(3):
        def rear(t,a):
            th = .34+t*(2.88-.097*j)+.1*j
            w = max(0,sin(pi*t))**.35
            d = .164*j+.047*cos(a)*w+.072*cos(6*th+.32*j)
            return warp(center+V(((1.95+d)*cos(th),(1.67+d)*sin(th),
                                   -.26+.87*sin(a)*w+.21*cos(th*3+j*.31))))
        surface('er',88,24,rear)
        bind(rear,247)
    dots('ribosome',ribosomes)

    # Smooth tubular continuations of the ER, with branching junctions.
    def tubule(start,end,phase):
        delta=end-start
        normal=delta.cross(V((0,0,1))).normalized()
        cross=delta.normalized().cross(normal)
        def tube(t,a):
            q=start+delta*t+sin(pi*t)*(.083*normal*sin(t*4+phase)+.13*cross*cos(t*5+phase))
            r=.037+.022*abs(2*t-1)**6+.008*sin(12*t+phase)
            return warp(q+r*(cos(a)*normal+sin(a)*cross))
        surface('smooth',23,9,tube)
    for side in (-1,1):
        for j in range(3):
            p=V((.47+.13*j,-.72+.35*j,side*.67))
            row=[]
            for k in range(5):
                x=1.04+.72*k+.14*sin(k+3*j)
                q=V((x,-1.82+.58*j+.43*sin(k*3+j)+.21*k,side*(.66+.48*sin(k+j))))
                tubule(p,q,j+k)
                if j and (k+j)%3: tubule(q,previous[k],k+.8)
                p=q
                row.append(p)
            previous=row

    # Asymmetric Golgi stack, flared rims, buds and nearby vesicles.
    vesicles = []
    for j in range(6):
        def sac(t,a):
            h=max(0,sin(t*pi))**.28
            th=-1.76+.06*j+(2.68-.108*j)*t+.17*sin(3*j)
            w=sin(a)*h
            rim=.034+.076*abs(2*t-1)**6+.039*w**6
            d=.71+.166*j+rim*cos(a)*h+.062*cos(5*th+.48*j)+.103*w*w+.134*w
            p=V((1.38+.78*d*cos(th),.235+.87*d*sin(th),
                 1.14+.68*w+.183*cos(th*3+.4*j)+.082*sin(th*7+j)))
            return warp(p)+.021*noise.noise_vector(p*8)
        surface('golgi',76,26,sac)
        for t in (0,1):
            end=sac(t,0)
            for k in range(5):
                vesicles.append((end+direction()*u(.11,.42),u(.038,.107)))
    for _ in range(62):
        p=direction()*u(2.4,3.35)
        vesicles.append((p,u(.04,.113)))
    dots('vesicle',vesicles)

    # A bent, tapering envelope and irregular lamellar cristae. Each fold
    # narrows towards a junction near one side of the inner boundary.
    for i,(pos,angles,k) in enumerate([
        ((.53,-1.89,1.95),(.18,-.09,.21),.92),
        ((1.60,1.85,1.6),(.19,.28,-.58),.68),
        ((-4.1,.38,.27),(.34,.52,1.16),.58),
        ((3.48,-1.12,.51),(.61,-.87,.55),.66),
        ((-.89,-1.92,-2.14),(.38,.16,-.59),.91),
        ((.69,.99,-2.66),(.39,.19,.59),.80)
    ]):
        rot=Euler(angles).to_matrix()
        def radius(x):
            return .424*sqrt(max(0,1-abs(x)**3.4))*(.98+.054*cos(7*x+i)+.029*sin(11*x+i))
        def local(x,y,z):
            p=V((x*1.35,y-.18*x*x+.047*sin(x*4+i),z+.069*cos(x*3+i)))
            return V(pos)+rot @ (k*(p+.009*noise.noise_vector(p*7)))
        for name,f in [('outer',1.),('boundary',.905)]:
            def wall(t,a):
                x=-cos(pi*t)*f
                r=radius(-cos(pi*t))*f
                return local(x,r*cos(a),r*sin(a))
            surface(name,58,26,wall)
        for j in range(15):
            x0=(j-7)*.115+u(-.011,.011)
            tilt=u(-.043,.043)
            phase=u(0,tau)
            extent=u(1.21,1.72)
            angle=.37*sin(2*j+i)+j*pi+.21
            def lamella(t,a):
                h=max(0,sin(t*pi))**.42
                w=sin(a)*h
                x=x0+tilt*(t-.5)+.027*h*cos(a)+.037*sin(5*t+phase)+.041*w*cos(4*t+phase)
                r=radius(x)
                y=r*(.91-extent*t)
                z=r*w*(.71+.095*sin(5*t+phase))
                return local(x,y*cos(angle)-z*sin(angle),z*cos(angle)+y*sin(angle))
            surface('crista',17,12,lamella)
