"""Apex Rush | metric bodies. Run with Blender -b --factory-startup -P tools/fleet/build.py.
Design coordinates (across, aft, height) become (x, height, aft) on glTF import.
Each run owns a separate scene. No resets or edits to the open file."""
from math import pi, sin, cos, sqrt, exp, atan2
from pathlib import Path
from mathutils import Vector
import json, bpy
ROOT = Path(__file__).resolve().parents[2]
CARS = json.loads((ROOT/'src/fleet.json').read_text(encoding='utf-8-sig'))
TAU=2*pi
def lerp(a,b,t): return a+(b-a)*t
def sat(v): return min(1,max(0,v))
def sm(v):
    v=sat(v)
    return v*v*(3-2*v)
def curve(knots,x):
    for i,((a,h),(b,k)) in enumerate(zip(knots,knots[1:])):
        if x<=b:
            def tangent(j):
                if not 0<j<len(knots)-1:return 0
                p,q=knots[j-1],knots[j+1]
                m,n=knots[j]
                t=(n-p[1])/(m-p[0])
                u=(q[1]-n)/(q[0]-m)
                return 2*t*u/(t+u) if t*u>0 else 0
            t=sat((x-a)/(b-a))
            return lerp(h,k,sm(t))+(b-a)*t*(1-t)*((1-t)*tangent(i)-t*tangent(i+1))
    return knots[-1][1]
def seq(n):return [i/n for i in range(n+1)]
def rgb(hexcode):
    return tuple(((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(hexcode.lstrip('#')))+(1,)
def build(spec,low=False):
    key=spec['key']
    a,v,f,k,e=[key==x for x in ('aurex','vortex','ferron','kairo','zenith')]
    sc=bpy.data.scenes.new('AR • '+spec['name']+(' • distance' if low else ''))
    sc.unit_settings.system='METRIC'
    sc.unit_settings.scale_length=1
    L,W,H=spec['length']/2,spec['width']/2,spec['roof']
    front=spec['nose']-L
    rear=front+spec['base']
    axles=[front,rear]
    tires=spec['tires']
    S=(-1,1)
    colors={
        'Graphite':('#424951',.74,.35),'Lining':('#07090c',.04,.81),
        'Paint':(spec['color'],.57,.205),'Carbon':('#21232b',.42,.32),
        'Rubber':('#171820',.03,.61),'Seal':('#090b10',.08,.4),
        'Void':('#050609',.01,.65),'Chrome':('#c0c7cd',.86,.19),
        'Glass':('#293748',.24,.09),'Rim':(spec['rim'],.83,.23),
        'Rotor':('#5e5d5a',.64,.43),'Caliper':(spec['caliper'],.37,.28),
        'Red':('#ff0616',.2,.17),'White':('#dbf6ff',.12,.13),
        'Accent':('#02ecff' if v else '#148fff' if e else '#e9e9ee' if k else '#faaf58',.45,.24),
        'Seat':('#a55729' if f else '#222630',.01,.58),'Dial':('#50dafa',.2,.14),
        'Badge':('#ebcf89',.9,.19),'Stripe':('#f7f8ff',.45,.24)}
    groups={}
    part='Body'
    def grid(mat,nu,nv,fn,normal=None,flat=False,full=False):
        if low and not full:
            nu=max(2,nu//3) if nu>=6 else nu
            nv=max(2,nv//3) if nv>=6 else nv
        verts,faces,uvs,shading=groups.setdefault((part,mat),([],[],[],[]))
        start=len(verts)
        for j,t in enumerate(seq(nv)):
            for i,u in enumerate(seq(nu)):
                x,z,y=fn(u,t)
                verts.append((x,-z,y))
                uvs.append((x*2+z*1.5,y*2-z*.57))
        rev=False
        if normal:
            i=start+nu//2+(nu+1)*(nv//2)
            p=Vector(verts[i])
            rev=(Vector(verts[i+1])-p).cross(Vector(verts[i+nu+1])-p).dot(Vector((normal[0],-normal[1],normal[2])))<0
        for j in range(nv):
            for i in range(nu):
                l=start+j*(nu+1)+i
                face=(l,l+1,l+nu+2,l+nu+1)
                faces.append(face[::-1] if rev else face)
                shading.append(not flat)
    def block(mat,x,z,h,w,d,b,tilt=0):
        def pt(i,j,l):
            Y,Z=j*d/2,l*b/2
            return x+i*w/2,z+Y*cos(tilt)-Z*sin(tilt),h+Y*sin(tilt)+Z*cos(tilt)
        for s in S:
            grid(mat,1,1,lambda u,t:pt(s,2*u-1,2*t-1),(s,0,0),True)
            grid(mat,1,1,lambda u,t:pt(2*u-1,s,2*t-1),(0,s,0),True)
            grid(mat,1,1,lambda u,t:pt(2*u-1,2*t-1,s),(0,0,s),True)
    def tube(mat,pts,r,n=7):
        points=list(map(Vector,pts))
        rings=[]
        axis=None
        for j,p in enumerate(points):
            tangent=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
            if axis is None:axis=Vector((0,0,1)) if abs(tangent.z)<.94 else Vector((1,0,0))
            b=axis.cross(tangent).normalized()
            axis=tangent.cross(b).normalized()
            rings.append((p,axis,b))
        def vert(u,t):
            p,m,b=rings[round(t*(len(rings)-1))]
            return p+r*(m*cos(TAU*u)+b*sin(TAU*u))
        grid(mat,n if not low else 4,len(points)-1,vert,full=True)
    def oval(mat,x,z,h,w,d,b):
        grid(mat,24,12,lambda u,t:(x+w*cos(TAU*u)*sin(pi*t),z+d*sin(TAU*u)*sin(pi*t),h+b*cos(pi*t)),(-1,0,0))
    def duct(p,w,h,depth,vanes,trim,normal,grille=True):
        # Section through the flange, rolled rim, taper and recessed radiator.
        def port(u,t,r,d):
            return p(.5+(u-.5)*(1-2*r/w),.5+(t-.5)*(1-2*r/h),d)
        lip=min(.016,h*.105,w*.088)
        section=[(0,-.059),(.002,.008),(lip*.42,depth-.005),(lip,depth),
                 (lip*1.36,depth-.002),(lip*1.6,depth-.008),(lip*2,.003),(lip*2.12,-.006)]
        if low:section=section[::3]
        for edge in range(4):
            def rail(u,r,d):
                x,y=((u,0),(1,u),(1-u,1),(0,1-u))[edge]
                return port(x,y,r,d)
            for (r,d),(R,D) in zip(section,section[1:]):
                mat=trim if r<lip else 'Graphite' if r<lip*1.5 else 'Carbon'
                grid(mat,22,1,lambda u,t:rail(u,lerp(r,R,t),lerp(d,D,t)),normal)
        def core(u,t,d=0):return port(u,t,lip*2,.006+d)
        grid('Void' if low else 'Lining',28,14,lambda u,t:core(u,t,-.009),normal)
        if low:return
        if grille:
            cols,rows=max(4,round(w/.029)),max(3,round(h/.025))
            for row in range(rows):
                for col in range(cols-row%2):
                    U,T=(col+.5+.5*(row%2))/cols,(row+.5)/rows
                    def cell(u,t):
                        angle=TAU*u+pi/6
                        rad,d=[(1,0),(.81,.001),(.77,-.004)][round(2*t)]
                        return core(U+cos(angle)*rad/(cols*sqrt(3)),T+sin(angle)*rad*2/(rows*3),d)
                    grid('Graphite',6,2,cell,normal,full=True)
        for i in range(vanes):
            level=(i+1)/(vanes+1)
            def blade(u,t):return core(u,level+.012*(t-.5)/h,(depth-.012)*t)
            grid('Carbon',18,4,blade,normal)
            tube('Graphite',[blade(u,1) for u in seq(16)],.004)
    def door(s):return 'DoorL' if s<0 else 'DoorR'
    # Lofted crown, shoulders, negative side cuts and rolled arch returns
    nose=.723 if k else .442 if v else .485 if e else .512
    deck=.953 if k else .827 if f else .81 if a else .79
    def width(z):
        return W*curve([(-L,.914 if k else .848),(-L+.21,.956), (front,1),(-.12,.961 if k else .882 if v else .926),(rear,1),(L-.22,.983),(L,.94 if k else .887)],z)
    def arch(z):
        i=0 if z<0 else 1
        R=tires[i][1]
        dz=abs(z-axles[i])
        r=R+.037
        return R+sqrt(max(0,r*r-dz*dz)) if dz<=r else lerp(R,.158,sm((dz-r)/.055))
    def mid(z):
        return curve([(-L,nose),(-L+.22,nose+.067),(front,.81 if k else .655 if v else .683),
                      (-.57,.864 if k else .738),(.31,.89 if k else .754),(rear,deck+.027),(L-.25,deck+.012),(L,deck)],z)
    def shoulder(z):
        return curve([(-L,nose-.013),(-L+.28,nose+.109),(front,.865 if k else .806),
            (-.24,.857 if k else .676 if v else .725),(rear,.95 if k else .91 if a or f else .888),(L,deck-.058)],z)
    def crown(z,q,s,off=0):
        h=lerp(mid(z),shoulder(z),sm(q))-.057*q**12
        h+=.038*(1-q*q)+(.05 if not k else .008)*exp(-((q-.79)/.123)**2)*exp(-((abs(z)-1.33)/.75)**2)
        h-= (.008 if k else .052 if v else .025)*exp(-((q-.52)/.084)**2-((z+1.52)/.68)**2)
        return s*width(z)*q,z,h+off
    def flank(z,t,s,off=0):
        x,_,h=crown(z,1,1)
        bottom=arch(z)
        depth=(.018 if k else .141 if v else .076 if e else .097)*exp(-((z-.31)/.89)**4)
        x-=.057*t**3+depth*sin(pi*t)**2+.012*sin(t*TAU)+.058*(abs(z)/L)**16*t
        return s*(x+off),z,lerp(h,bottom,t)
    # Cockpit and engine bay are open below the glass
    start,end=((- .67,1.70) if k else (-1.22,1.89) if e else (-1.18,1.51) if v else (-1.14,1.22))
    glassWidth=.714 if k else .653 if v else .692
    hasBay=a or f
    cap=.917*L
    for s in S:
        for za,zb,q0,q1,material in [(-L,start,0,1,'Paint'),(start,end,glassWidth,1,'Paint'),
                                      (end,cap,.49 if hasBay else 0,1,'Paint'),(cap,L,0,1,'Paint')]:
            if v and za==start:
                for left,right,part in [(start,-.81,'Body'),(-.81,.49,door(s)),(.49,end,'Body')]:
                    grid('Paint',round((right-left)*36),18,lambda u,t:crown(lerp(left,right,u),lerp(q0,q1,t),s),(0,0,1))
                part='Body'
            else:
                grid(material,round((zb-za)*36),26,lambda u,t:crown(lerp(za,zb,u),lerp(q0,q1,t),s),(0,0,1))
        stops=[-L]
        for i,z in enumerate(axles):
            r=tires[i][1]+.037
            stops.extend([z-r-.06,z-r,z+r,z+r+.06])
        stops.append(L)
        for j,(za,zb) in enumerate(zip(stops,stops[1:])):
            def loc(u):
                return lerp(za,zb,(1-cos(pi*u))/2 if j in (2,6) else u)
            n=44 if j in (2,6) else max(7,round((zb-za)*22))
            if v and j==4:
                for index,part in enumerate(['Body',door(s),'Body']):
                    def skin(u,t):
                        bounds=(za,-.81+.23*t,.49-.24*t,zb)
                        return flank(lerp(bounds[index],bounds[index+1],u),t,s)
                    grid('Paint',34,16,skin,(s,0,0))
                    if index==1:
                        grid('Seat',34,12,lambda u,t:flank(lerp(-.81+.23*t,.49-.24*t,u),t,s,-.056),(-s,0,0))
                        for edge in (0,1):
                            grid('Carbon',6,16,lambda u,t:flank((.49-.24*t if edge else -.81+.23*t),t,s,-.056*u),(0,2*edge-1,0))
                part='Body'
                block('Carbon',s*.683,-.118,.282,.103,1.51,.204)
            else:
                grid('Paint',n,15,lambda u,t:flank(loc(u),t,s),(s,0,0))
            grid('Seal',n,2,lambda u,t:(flank(loc(u),1,s)[0]-s*t*.31,loc(u),arch(loc(u))+.005*t),(0,0,-1))
            if j in (2,6):
                part='Flares' if k else 'Body'
                grid('Paint',n,7,lambda u,t:flank(loc(u),1-t*(.41 if k else .18),s,.002+(.044 if k else .011)*sin(t*pi)),(s,0,0))
                if k and not low:
                    for u in seq(10):
                        x,z,h=flank(loc((1-cos(u*pi))/2),.8,s,.045)
                        oval('Chrome',x,z,h,.004,.007,.007)
                part='Body'
        for j in S:
            # Carbon wheel housings close the cavities behind the tyres.
            z=axles[(j+1)//2]
            grid('Seal',42,2,lambda u,t:(s*.569,z+.427*cos(pi*u),.137+t*(.21+.393*sin(pi*u))),(s,0,0))
            grid('Carbon',23,6,lambda u,t:(s*lerp(.678,.865,u),j*(L-.078-.36*t),.126+.042*u),(0,0,1))
            grid('Carbon',25,6,lambda u,t:(s*(abs(flank(j*(L-.48*u),1,1)[0])+.007+.025*(1-t)),j*(L-.48*u),.11+.071*t),(s,0,0))
        grid('Carbon',38,6,lambda u,t:(s*(W*(.93+.022*cos(TAU*u))+.034*sin(pi*t)),lerp(front+.42,rear-.42,u),.119+.092*t+.062*u**6),(s,0,0))
        tube('Accent' if v or e or k else 'Seal',[(s*(W*(.93+.022*cos(TAU*u))+.035),lerp(front+.42,rear-.42,u),.154+.062*u**6) for u in seq(24)],.006)
    block('Carbon',0,0,.131,1.32,2*L-.12,.042)
    peak=.443 if k else -.062 if v else .022
    roofFront=.22 if k else -.331
    roofBack=.98 if k else .39 if not v else .21
    def roof(z,q,s,off=0):
        u=sat((z-start)/(end-start))
        b=sin(pi*u)**.83
        x,_,bottom=crown(z,glassWidth,1)
        curveH=curve([(start,mid(start)+.026),(roofFront,H-.041),(peak,H),(roofBack,H-.026),(end,mid(end)+.027)],z)
        h=lerp(curveH,bottom,abs(q)**(8 if k else 4.3))
        h-=.019*q*q*b
        return s*q*(x-(.086 if k else .149 if v else .103)*b),z,h+off
    def window(z,t,s,off=0):
        p=roof(z,1,s)
        b=crown(z,glassWidth,s)
        # The greenhouse edge slopes from the roof rail to the belt.
        return (lerp(p[0],b[0],t)+s*off,z,lerp(p[2],b[2],t))
    for s in S:
        rail=.81 if k else .74
        for z0,z1,mat in [(start,roofFront,'Glass'),(roofFront,roofBack,'Glass' if e or v else 'Paint'),(roofBack,end,'Glass')]:
            if v:
                grid(mat,26,16,lambda u,t:roof(lerp(z0,z1,u),.74*t,s),(0,0,1))
            else:
                grid(mat,30,16,lambda u,t:roof(lerp(z0,z1,u),rail*t,s),(0,0,1))
                grid('Glass',30,12,lambda u,t:roof(lerp(z0,z1,u),lerp(rail,1,t),s),(s,0,.5))
                grid('Glass',30,4,lambda u,t:window(lerp(z0,z1,u),t,s),(s,0,0))
            tube('Seal',[roof(z0,q*rail,s) for q in seq(18)],.012)
        if v:
            for left,right,part in [(start,-.81,'Body'),(-.81,.49,door(s)),(.49,end,'Body')]:
                grid('Glass',26,12,lambda u,t:roof(lerp(left,right,u),.74+.26*t,s),(s,0,.3))
                grid('Glass',26,4,lambda u,t:window(lerp(left,right,u),t,s),(s,0,0))
                tube('Seal',[roof(left,.74+.26*u,s) for u in seq(12)],.012)
            part='Body'
        for q in [rail,1]:
            tube('Seal' if q==1 or e else 'Paint',[roof(lerp(start,end,u),q,s) for u in seq(52)],.012 if q==1 else .021)
        tube('Seal',[crown(lerp(start,end,u),glassWidth,s) for u in seq(46)],.018)
        grid('Paint' if not e else 'Seal',28,9,lambda u,t:roof(lerp(roofBack+.05+.51*t,end,u),lerp(rail,1,t),s,.006),(s,0,.45))
        # Deep intake vanes and trim follow the changing negative curvature
        if not k:
            def scoop(u,t,offset=0):
                z=lerp((.58 if not e else .92)-.51*t+.057*(2*t-1)**4, .954-(.38 if a else .26)*t-.067*(2*t-1)**4,u)
                b=.11+.65*t if not e else .73+.22*t
                x,_,h=flank(z,b,s)
                clearance=max(.001,W-abs(x)-.001)
                rise=offset+.008+.012*sin(pi*u)*sin(pi*t)
                return x+s*min(1,clearance/.092)*rise,z,h
            if not e:
                duct(scoop,.397,.341,.068 if v else .044,2 if a else 3,'Carbon' if v else 'Paint',(s,0,0))
            else:
                grid('Void',18,20,scoop,(s,0,0))
                for i in range(1,5):
                    tube('Graphite',[scoop(t,i/5,.006) for t in seq(12)],.004)
            if v:
                grid('Carbon',26,10,lambda u,t:crown(lerp(.41,1.86,u),.64+.198*t*sin(pi*u),s,.009),(0,0,1))
                tube('Accent',[crown(lerp(.41,1.86,u),.64+.198*sin(pi*u),s,.015) for u in seq(24)],.007)
        if v:part=door(s)
        if not low:
            for endZ,lean in [(-.81 if not k else -.68,.23),(.49 if not k else .82,-.24)]:
                tube('Seal',[flank(endZ+lean*t,.04+t*.91,s,.004) for t in seq(20)],.004)
            tube('Seal',[flank(lerp(-.58 if not k else -.45,.25 if not k else .58,t),.951,s,.004) for t in seq(30)],.004)
            tube('Carbon',[flank((.60 if k else .32)+.13*u,.097,s,.01) for u in seq(8)],.012)
        part='Mirrors' if not v else door(s)
        z=-.54 if k else -.778
        tube('Carbon',[(.742*s,z,.804 if not k else .89),(s*.966,z+.08,.92 if not k else 1)],.019)
        oval('Paint' if f or k else 'Carbon',s*1.006,z+.08,.934 if not k else 1.023,.112,.073,.048)
        oval('Chrome',s*1.006,z+.142,.934 if not k else 1.023,.086,.013,.032)
        part='Body'
        if k:
            grid('Carbon',32,19,lambda u,t:crown(lerp(-L+.03,start,u),.795*t,s,.008),(0,0,1))
        for i in range(6 if k or e else 1):
            z0=(1.32+i*.083 if e else -1.65+i*.102 if k else -1.92)
            grid('Seal',10,6,lambda u,t:crown(z0+u*(.058 if k or e else .54),(.32 if k else .695 if e else .451)+t*(.21 if k else .124)*sin(pi*u)**.36,s,.013),(0,0,1))
        part='Livery' if not v else 'DoorStripe'+('L' if s<0 else 'R')
        grid('Stripe',24,2,lambda u,t:flank(lerp(-.57 if v else -.79,.22 if v else .76,u),.84+t*.042-.097*u,s,.009),(s,0,0))
        part='Body'
    if e:
        for s in S:
            for j in range(9):
                z=1.41+j*.062
                block('Chrome',s*.382,z,.721,.264,.024,.077)
                block('Dial',s*.382,z,.761,.149,.01,.004)
    # Glazed display bay with paired induction runners, fluid rails and braces
    if hasBay:
        def pane(u,t):
            z=lerp(end,cap,u)
            return (width(z)*.49*t,z,crown(z,.49,1)[2]+.017*(1-t*t))
        grid('Glass',27,24,lambda u,t:pane(u,2*t-1),(0,0,1))
        for s in S:
            tube('Carbon',[pane(u,s) for u in seq(24)],.016)
            tube('Carbon',[pane((s+1)/2,2*t-1) for t in seq(24)],.018)
            block('Seal',.478*s,(end+cap)/2,.664,.045,.92,.37)
            block('Paint' if f else 'Carbon',s*.293,1.646,.746,.18,.722,.11)
            for j in range(6 if a else 4):
                z=1.346+j*(.119 if a else .171)
                tube('Chrome',[(.048*s,z,.747),(.116*s,z,.82),(.171*s,z,.822),(.247*s,z,.76)],.041,12)
                block('Badge',.34*s,z,.811,.048,.04,.018)
            for j in range(3):
                tube('Chrome',[(s*(.26+.021*j),1.316,.806),(s*(.26+.021*j),1.97,.806)],.005)
            tube('Carbon',[(.45*s,1.29,.835),(.37*s,1.96,.816)],.024)
        block('Seal',0,1.67,.6,.98,.93,.07)
    if not low:
        part='Interior'
        dz=.34 if k else -.12
        block('Seal',0,dz,.372,1.42,1.69,.38)
        block('Seal',0,dz-.59,.684,1.41,.336,.153)
        block('Seat',0,dz-.467,.731,1.254,.076,.103)
        block('Seal',0,dz-.407,.735,.242,.024,.121)
        block('Carbon',-.346,dz-.428,.782,.336,.066,.121)
        for i in range(24):
            block('Dial' if i<16 else 'Red',-.479+i*.011,dz-.393,.786,.006,.004,.016+.013*sin(i/8))
        for s in S:
            tube('Seal',[(s*.596,dz-.91,.67),(s*.593,dz+.51,.761),(s*.436,dz+.884,.802)],.053)
            block('Seat',s*.579,dz,.541,.088,1.14,.196)
            tube('Chrome',[(s*.527,dz-.213,.611),(s*.531,dz-.047,.64)],.012)
        for i in range(3):
            t=i*TAU/3+pi/2
            tube('Seal',[(-.346,dz-.286,.774),(-.346+.143*sin(t),dz-.286+.032*cos(t),.774+.142*cos(t))],.018)
        oval('Carbon',-.346,dz-.286,.774,.057,.027,.046)
        block('Carbon',0,dz,.609,.24,.89,.117)
        block('Dial',0,dz-.403,.725,.213,.018,.097)
        tube('Seat',[(.158*cos(TAU*u)-.346,dz-.286+.034*sin(TAU*u),.774+.144*sin(TAU*u)) for u in seq(32)],.019)
        for s in S:
            x=.36*s
            oval('Seat',x,dz+.24,.718,.207,.103,.282)
            oval('Seat',x,dz+.277,.967,.127,.076,.098)
            for y in range(6):
                tube('Seal',[(x+.129*t,dz+.129+.019*t*t,.62+.031*y) for t in [-1,-.5,0,.5,1]],.0028)
            tube('Seal',[(x-.133,dz+.241,.917),(x+.133,dz+.241,.917)],.012)
            for j in S:
                oval('Seat',x+.163*j,dz+.17,.689,.049,.116,.207)
                tube('Accent' if v or k else 'Seal',[(x+j*.118,dz+.133,.64),(x+j*.112,dz+.137,.858)],.006)
            if k:
                tube('Chrome',[(s*.61,.49,1.181),(-s*.59,1.17,.729)],.026)
                tube('Chrome',[(s*.59,-.33,.665),(s*.607,.257,1.195),(s*.602,.88,1.203),(s*.54,1.45,.77)],.027)
        part='Body'
    # Fascias, wraparound cut lines and backlit optical modules
    def face(j,q,t,off=0):
        x,_,y=crown(j*L,abs(q),1)
        edge=abs(flank(j*L,t,1)[0])
        inset=.067*sm((t-.16)/.25)*sm((1-abs(q))/.27)
        return q*edge,j*(L-.048*(1-q*q)*sin(t*pi)+off-inset),lerp(y,.158,t)
    for j in S:
        grid('Paint',80,22,lambda u,t:face(j,u*2-1,t),(0,j,0))
        # Wrap the chin and diffuser lip into each front and rear wheel return.
        grid('Carbon',64,8,lambda u,t:((2*u-1)*W*(.814+.082*(1-t)),j*(L+.021-.047*t*t),.11+.07*t+.006*(2*u-1)**2),(0,j,0))
        for s in S:
            grid('Carbon',20,6,lambda u,t:(s*W*lerp(.853-.072*t,.906-.046*t,sm(u)),j*(L+.021-.047*t*t-u*.41),.11+.074*t+.008*u),(s,0,0))
        block('Carbon',0,j*(L-.141),.142,1.63,.275,.056)
    def panel(j,x1,x2,y1,y2,s,mat='Void',slope=0):
        def pos(u,t):
            edge=(2*t-1)**6*(.034 if k else .068)
            corners=(2*u-1)**6
            y=lerp(y1,y2,t)
            if not k:y+=corners*(.016-.026*t)
            if j<0 and not k and x1>0:
                y+=.033*t*u
                edge+=.021*(1-t)
            x=lerp(x1+edge+slope*t,x2-edge,u)
            if mat!='Seal':
                if x1<0:
                    # Each grille has its own sweep and rake.
                    if y1<.3:x*=1+(.23 if v else -.19 if a else -.12 if f else 0)*(t-.5)
                    if j>0 and not k and y1<.3:
                        y+=(.052 if a else .059 if f else .012)*t*abs(2*u-1)**2
                    if j<0 and e:y+=.045*abs(2*u-1)**2
                elif v:
                    x+=.068*(t-.4)
                    y+=.067*t*u
                elif a:y+=.052*t*(1-u)
                elif e:x+=.073*(1-t)*(1-u)
            return s*x,j*(L+.004-.002*cos(u*pi)),y
        if mat=='Seal':
            grid(mat,32,12,pos,(0,j,0))
            for t in (0,1):tube('Carbon',[pos(u,t) for u in seq(32)],.009)
            for u in (0,1):tube('Graphite',[pos(u,t) for t in seq(12)],.008)
            return
        def point(u,t,d):
            x,z,h=pos(u,t)
            relief=.018 if y1>.37 else .006 if j>0 else 0
            return x,z+j*(d-relief),h
        vanes=(2 if a else 3 if f else 1) if x1>0 else int(v or e)
        duct(point,x2-x1,y2-y1,.041 if j>0 else .056,vanes,
             'Carbon' if j>0 or v else 'Paint',(0,j,0),not(k and j<0 and x1<0))
    width0=.38 if k else .345 if a else .32 if v else .36
    panel(-1,-width0,width0,.167,.455 if k else .376 if f else .302 if a else .354 if v else .28,1)
    if k:
        panel(-1,-.315,.315,.525,.672,1,'Carbon')
        block('Badge',0,-L-.058,.597,.079,.02,.049)
    elif not e:
        for s in S:
            def hood(u,t,d):
                return crown(-L+.444+.38*u+.067*t,(.14 if v else .26)+.178*t+.096*u,s,.007+d)
            grid('Lining',18,9,lambda u,t:hood(u,t,0),(0,0,1))
            for i in range(4 if v else 3):
                grid('Carbon',8,9,lambda u,t:hood((i+.78*u)/(4 if v else 3),t,.004+.022*u*sin(pi*t)),(0,0,1))
            tube('Seal',[hood(u,0,.004) for u in seq(15)],.004)
    if k:
        for i in range(11):block('Chrome',0,-L-.023,.218+i*.018,.65,.023,.006)
    for s in S:
        panel(-1,.424,.781 if not k else .812,.157,.418 if not k else .476,s,slope=.068 if v or e else -.028)
        def splitter(u,t):
            return s*(.874*u+.018*t),-L-.056+.042*u**4+.28*t,.112+.035*u**8+.009*sin(t*pi)
        grid('Carbon',30,7,splitter,(0,0,1))
        tube('Graphite',[splitter(u,0) for u in seq(28)],.008)
        if not low:
            tube('Chrome',[(s*.384,-L-.05,.121),(s*.418,-L+.036,.235)],.006)
            for i in range(2 if v or k else 1):
                grid('Carbon',16,5,lambda u,t:(s*(.784+.092*t+.067*u),-L-.025+.321*u,.174+.069*i+.127*u*u+.019*t),(0,0,1))
        if not k:
            def eye(u,t,off=0):
                return crown(-L+.057+.227*u+.209*t*(.28+.72*u),.369+.467*u+.027*t,s,.008+off)
            grid('Seal',30,10,eye,(0,0,1))
            if not low and not e:
                for m in range(3 if a or v else 4):
                    def lens(u,t):return eye(.101+m*.195+u*.132,.38+.41*t,.011)
                    grid('Graphite',8,4,lens,(0,0,1))
                    tube('White',[lens(u,.54) for u in seq(6)],.006)
            if e:
                for m in range(8):
                    for n in range(2):
                        grid('White',3,2,lambda u,t:eye(.04+.117*m+u*.083,.06+n*.47+t*.324,.009),(0,0,1))
            else:
                tube('White',[eye(u,.17,.008) for u in seq(18)],.009)
                tube('Seal',[eye(u,1,.004) for u in seq(18)],.007)
                for q in ([.53,.85] if a else [.88]):
                    tube('White',[eye(q+.108*t,.18+.72*t,.008) for t in seq(6)],.01)
        else:
            panel(-1,.348,.81,.522,.68,s,'Seal')
            for x in (.45,.647):
                tube('White',[(s*(x+q),-L-.017,h) for q,h in [(-.071,.627),(-.053,.568),(.046,.568),(.077,.627)]],.012)
        if v or e:
            tube('Accent',[(s*x,-L-.008,y) for x,y in [(.363,.172),(.787,.166),(.717,.37)]],.006)
    panel(1,-.853 if k else -.817,.853 if k else .817,.587 if k else .496 if v else .566,.837 if k else .747,1,'Seal')
    panel(1,-.74,.74,.145,.344 if k else .486 if v else .474 if a else .413,1,'Carbon')
    if k:
        block('Carbon',0,L+.012,.456,.476,.041,.171)
        block('Lining',0,L+.037,.456,.447,.018,.149)
        for s in S:
            for h in (.409,.503):oval('Chrome',s*.184,L+.049,h,.007,.005,.007)
        for i,bits in enumerate(['110101110101101','111001111001111','101101111001001']):
            for j,bit in enumerate(bits):
                if bit=='1':block('Chrome',.082*(i-1)+.019*(j%3-1),L+.051,.456+.019*(2-j//3),.02,.008,.02)
    if a:
        panel(1,-.362,.362,.582,.722,1,'Carbon')
    if e and not low:
        for i in range(-13,14):
            block('Graphite',.021*i,L+.009,.637,.005,.007,.063)
    for s in S:
        tube('Seal',[(s*x,L+.007,h) for x,h in [(0,.571 if k else .547),(.65,.571 if k else .547),(.827,.52)]],.004)
        if k:
            panel(1,.529,.79,.394,.53,s,'Carbon')
        if v or e:
            tube('Accent',[(s*x,L+.052,h) for x,h in [(0,.172),(.379,.172),(.674,.214),(.703,.3)]],.005)
    for s in S:
        grid('Carbon',26,5,lambda u,t:(s*(.044+.788*u),L+.026-.084*t,.128+.17*t+(.062 if v else .043)*sin(u*pi)),(0,1,0))
        tube('Carbon',[(s*(.044+.788*u),L+.026,.171+.043*sin(u*pi)) for u in seq(24)],.014)
        if not k:
            grid('Seal',10,12,lambda u,t:(s*(.687+.088*u+.062*t),L+.001,.288+.27*t-.043*(2*u-1)**4),(0,1,0))
    for s in S:
        if a or k:
            for i in range(2):
                x=.438+i*.196
                pts=[(x+.154,.726),(x+.03,.659),(x+.154,.599)] if a else [(x+.136,.793),(x+.04,.793),(x,.739),(x+.04,.682),(x+.136,.682)]
                tube('Red',[(s*q,L+.017,h) for q,h in pts],.012,9)
        elif e:
            tube('Red',[(s*u*.805,L+.013,.7+.014*u**4) for u in seq(22)],.015,10)
        else:
            tube('Red',[(s*(.339+.44*u),L+.012,.692-.043*u+.024*u**9) for u in seq(18)],.012)
            if f:tube('Red',[(s*(.339+.44*u),L+.012,.692-.041*sm(6*u)-.024*u+.039*u**6) for u in seq(18)],.008)
        if not low:
            for i in range(21):
                x=s*(.293+.022*i)
                block('Graphite',x,L+.009,.637 if not k else .745,.006,.009,.066)
            if not k:
                for i in range(5):
                    tube('Graphite',[(s*(.703+.01*i),L+.022,.337+.038*i),(s*(.798+.01*i),L+.018,.343+.038*i)],.006)
        if not low:
            for i in range(3):
                pos=.697+.024*i
                block('Red',s*pos,L+.021,.369 if k else .541,.019,.01,.012)
        for i in range(4):
            def strake(u,t):
                return s*(.119+.171*i+.041*u*u),L-.393+.45*u-.033*t**4,.111+.017*u*u+(.083 if k else .12+.086*(i/3)**2)*t*sm(u*2.3)
            for side in S:
                def cheek(u,t):
                    x,z,h=strake(u,t)
                    return x+side*.008,z,h
                grid('Carbon',20,5,cheek,(side,0,0))
            tube('Graphite',[strake(u,0) for u in seq(18)]+[strake(1,t) for t in seq(8)[1:]],.009)
    for x,y in spec['ports']:
        r=.094 if k else .067 if v else .076
        if not low:
            for radius,d in [(r+.006,.044),(r-.003,.065)]:
                tube('Graphite' if d<.05 else 'Chrome',[(x+cos(TAU*u)*radius,L+d,y+sin(TAU*u)*radius) for u in seq(40)],.004)
        for mat,r1,r2,z1,z2 in [('Chrome',r,r,.008,.063),('Chrome',r,r-.009,.063,.065),('Seal',r-.009,r-.012,.065,.018),('Void',r-.012,.0001,.018,.017)]:
            grid(mat,36,2,lambda u,t:(x+cos(TAU*u)*lerp(r1,r2,t),L+lerp(z1,z2,t),y+sin(TAU*u)*lerp(r1,r2,t)),(-1,0,0) if r1==r2 else (0,1,0))
    if not f:
        tube('Badge',[(x,L+(.035 if a else .02),(.67 if a else .72)-abs(x)*.83) for x in [-.042,0,.042]],.006)
    for s in S:
        tube('Badge',[crown(-L+.092+.06*t,.04*t,s,.005) for t in seq(6)],.006)
    part='Wing'
    y=1.185 if k else 1.014 if v else deck+.05
    for s in S:
        if not (k or v):
            block('Carbon',s*.514,L-.194,deck+.041,.042,.129,.094)
        if k or v:
            part='Support'
            tube('Carbon',[(s*.501,L-.481,deck),(s*.39,L-.199,y)],.033)
            part='Wing'
            block('Carbon',s*W*.909,L-.18,y+.025,.023,.318,.139,.129)
            tube('Accent',[(s*W*.922,L-.312,y+.064),(s*W*.922,L-.035,y+.095)],.006)
    if not (v or k):
        grid('Paint',42,6,lambda u,t:((2*u-1)*W*.908,L-.277+.249*t,y-.027+.049*t*t+.022*(2*u-1)**4),(0,0,1))
    grid('Carbon' if v or k else 'Paint',38,8,lambda u,t:((2*u-1)*W*.91,L-.31+.293*t,y+.039*t*t+.021*(2*u-1)**4),(0,0,1))
    tube('Carbon',[(q*W*.91,L-.301,y+.021*q**4) for q in [2*u-1 for u in seq(28)]],.018)
    part='Body'
    # Keep the wheel axis at the origin of each rotating assembly
    count=5 if f else 10 if k else 6 if e else 9 if v else 8
    for idx,z in enumerate(axles):
        widthT,R,r=tires[idx]
        for s in S:
            tag=str(idx)+('L' if s<0 else 'R')
            part='Wheel'+tag
            x=spec['tracks'][idx]/2
            def radial(d,rad,angle):
                return s*(x+d),z+rad*cos(angle),R+rad*sin(angle)
            def turn(mat,profile,n=64):
                for (d1,r1),(d2,r2) in zip(profile,profile[1:]):
                    grid(mat,n,1,lambda u,t:radial(lerp(d1,d2,t),lerp(r1,r2,t),TAU*u),(s*(r2-r1),d2-d1,0))
            D=widthT/2
            turn('Rubber',[(D*.88,r-.005),(D,r+.017),(D,R-.047),(.9*D,R-.014),(.73*D,R),(-.73*D,R),(-.94*D,R-.028),(-D,r),(.88*D,r-.005)])
            if not low:
                for j in range(-2,3):
                    d=D*j*.254
                    turn('Seal',[(d-.003,R),(d+.003,R)])
                for j in range(44):
                    u=j/44
                    grid('Seal',4,1,lambda l,t:radial((2*l-1)*.73*D,R,TAU*(u+.009*abs(l-.5)+t*.002)),full=True)
                for radius in [r+.024,R-.054]:
                    turn('Seal',[(D+.001,radius),(D+.002,radius+.003)])
            turn('Rim',[(-D*.85,r),(D,r),(D+.002,r-.006),(D,r-.012),(D*(.54 if k else .83),r-.012)])
            turn('Seal',[(D*.72,r-.013),(-D*.88,r-.013)])
            turn('Rim',[(D*.81,.001),(D*.83,.052),(D*.3,.056)],32)
            turn('Badge',[(D*.843,.001),(D*.843,.021)],24)
            turn('Rotor',[(D*.46,.036),(D*.46,r*.823),(D*.31,r*.823)])
            for j in range(count):
                for sign in ([1] if f or k or e else S):
                    def spoke(u,t):
                        radius=lerp(.035,r-.006,u)
                        theta=TAU*j/count+(.104 if k else .165)*u+sign*(.088*u if v or a else 0)
                        theta+=(t-.5)*(.046 if f or e else .022)/radius*(.88+.36*cos(TAU*u))
                        return radial(D*(.765+.192*sin(u*2.1)-(.264 if k else 0)*u),radius,theta)
                    grid('Rim',10,5,spoke,(s,0,0))
                    if not low:
                        tube('Rim',[spoke(t,.5) for t in seq(9)],.012 if f else .007)
            if e:
                turn('Carbon',[(D*.921,.043),(D*.991,r-.023)])
                turn('Accent',[(D*.991,r-.021),(D*.991,r-.016)])
            if not low:
                for j in range(5):
                    oval('Chrome',*radial(D*.858,.039,TAU*j/5),.007,.007,.007)
                for j in range(32):
                    grid('Seal',7,1,lambda u,t:radial(D*.47,(.68+.058*(j%2))*r+.005*t*sin(TAU*u),TAU*j/32+.028*t*cos(TAU*u)),(s,0,0),full=True)
            part='Brake'+tag
            block('Caliper',s*(x+.54*D),z+.16,R,.041,.061,.174,.14)
            if not low:
                block('Seal',s*(x+.54*D+.021),z+.16,R,.004,.017,.076,.14)
    mats={}
    objects=[]
    for (part,mat),(verts,faces,uvs,shading) in groups.items():
        if mat not in mats:
            color,metal,rough=colors[mat]
            m=bpy.data.materials.new(key+' '+mat)
            m.use_nodes=True
            bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
            m.diffuse_color=bs.inputs['Base Color'].default_value=rgb(color)
            bs.inputs['Metallic'].default_value=metal
            bs.inputs['Roughness'].default_value=rough
            if mat=='Paint':bs.inputs['Coat Weight'].default_value=.88
            if mat in ('White','Red','Dial'):
                bs.inputs['Emission Color'].default_value=rgb(color)
                bs.inputs['Emission Strength'].default_value=3
            if mat=='Glass':
                bs.inputs['Alpha'].default_value=.79 if low else .48
                m.diffuse_color=rgb(color)[:3]+(.48,)
            mats[mat]=m
        geo=bpy.data.meshes.new(part+' '+mat)
        # Reserve end clearance for the exhaust tips and light housings
        def fit(p):
            x,z,y=p
            if part!='Interior' and not part.startswith(('Wheel','Brake')):
                t=sm((abs(z)-L+.435)/.414)
                frontEnd=z>0
                q=abs(x)/W
                roll=(.172 if frontEnd else .112) if not k else .058
                dz=q**3*roll+.022*(1-sm((y-.149)/.163))
                if frontEnd:
                    dz+=.026-.036*exp(-((y-.425)/.069)**2)*(1-q**4)
                else:
                    dz+=.064 if not e else .037
                z+=(-1 if frontEnd else 1)*t*dz
                if k and part=='Flares':x*=.967
                y=max(.11,y)
            return x,z,y
        geo.from_pydata([fit(p) for p in verts],[],faces)
        if geo.validate(verbose=True):raise ValueError((part,mat))
        geo.polygons.foreach_set('use_smooth',shading)
        layer=geo.uv_layers.new()
        layer.data.foreach_set('uv',[val for loop in geo.loops for val in uvs[loop.vertex_index]])
        geo.materials.append(mats[mat])
        obj=bpy.data.objects.new(key+'_'+part+'_'+mat,geo)
        obj.hide_render=obj.hide_viewport=(mat=='Stripe' and not k) or (part=='Wing' and (a or f))
        obj['part']=part
        obj['finish']=mat
        sc.collection.objects.link(obj)
        objects.append(obj)
    # Correct only the overhangs. Preserve wheel centres, wheelbase and tyre sizes.
    sc.view_layers[0].update()
    trim=[o for o in objects if not o['part'].startswith(('Wheel','Brake'))]
    for sign in S:
        bound=max(max(sign*p[1] for p in o.bound_box) for o in trim)
        delta=L-bound
        assert abs(delta)<.09, (sign,bound,key)
        for o in trim:
            if max(sign*p[1] for p in o.bound_box)<L-.36:continue
            for point in o.data.vertices:
                point.co.y+=sign*delta*sat((sign*point.co.y-L+.36)/(bound-L+.36))
            o.data.update()
    return sc,objects

def export(spec,low=False):
    sc,objects=build(spec,low)
    slug=spec['key']+('-low' if low else '')
    out=ROOT/'public/fleet'
    out.mkdir(exist_ok=True)
    win=bpy.context.window
    previous=win.scene
    try:
        win.scene=sc
        if not low:
            bpy.data.libraries.write(str(ROOT/'tools/fleet'/(slug+'.blend')),{sc},compress=True)
        for o in objects:o.hide_render=o.hide_viewport=False
        result=bpy.ops.export_scene.gltf(filepath=str(out/(slug+'.glb')),use_active_scene=True,
            export_animations=False,export_extras=True,export_cameras=False,export_lights=False)
        if 'FINISHED' not in result: raise RuntimeError(result)
    finally:
        win.scene=previous
    print(slug,len(objects),sum(len(o.data.polygons)*2 for o in objects),'triangles')
    return sc

if __name__=='__main__':
    for car in CARS:
        if car.get('imported'):continue
        for lod in [False,True]:export(car,lod)
