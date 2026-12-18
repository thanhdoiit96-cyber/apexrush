"""Apex Rush / V Line. Parametric EV bodywork in metres.
X across, T aft and H up. In Blender the nose points towards +Y.
Run in Blender 5.3. Builds its own scenes and never resets the current file.
"""
import bpy, json, math, sys, time
from pathlib import Path
from math import sin,cos,pi,sqrt,exp
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'evidence'/'V-Line'
NAMES=['01-front','02-front-left','03-left','04-rear-left','05-rear','06-rear-right','07-right','08-front-right','09-top']
SIDES=(-1,1)
def enum(obj,key,choice):
    return next(i.identifier for i in obj.bl_rna.properties[key].enum_items if i.identifier==choice)
def at(a,b,t):return a+t*(b-a)
def cap(t):return max(0,min(t,1))
def ease(t):t=cap(t);return t*t*(3-2*t)
def seq(n):return [i/n for i in range(n+1)]
def rgb(code):return tuple(((q/255+.055)/1.055)**2.4 for q in bytes.fromhex(code.lstrip('#')))+(1.,)
def smooth(keys):
    slopes=[(b[1]-a[1])/(b[0]-a[0]) for a,b in zip(keys,keys[1:])]
    m=[slopes[0]]+[2*a*b/(a+b) if a*b>0 else 0 for a,b in zip(slopes,slopes[1:])]+[slopes[-1]]
    def sample(x):
        for i,((a,y),(b,z)) in enumerate(zip(keys,keys[1:])):
            if x<=b:
                t=cap((x-a)/(b-a))
                return at(y,z,ease(t))+(b-a)*t*(1-t)*((1-t)*m[i]-t*m[i+1])
        return keys[-1][1]
    return sample

def material(name,code,metal,rough,coat=0,glow=0):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    mat.diffuse_color=rgb(code)
    bs=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    for k,v in [('Base Color',rgb(code)),('Roughness',rough),('Metallic',metal),('Coat Weight',coat),('Coat Roughness',.085)]:
        bs.inputs[k].default_value=v
    if glow:
        bs.inputs['Emission Color'].default_value=rgb(code)
        bs.inputs['Emission Strength'].default_value=glow
    return mat

def make(n,low=False):
    spec=json.loads((ROOT/'src/vinfast.json').read_text(encoding='utf8'))[n-7]
    sc=bpy.data.scenes.new('Apex • VF '+str(n)+(' • LOD' if low else ' • Studio'))
    bpy.context.window.scene=sc
    sc.unit_settings.system=enum(sc.unit_settings,'system','METRIC')
    L,W,H=spec['length']/2,spec['width']/2,spec['roof']
    ax=[spec['nose']-L,spec['nose']+spec['base']-L]
    R=spec['tires'][0][1]
    short,mid,long=n==7,n==8,n==9
    materials={
      'Paint':(spec['color'],.66,.238,1),'Glass':('172432',.43,.085,.96),
      'Skin':('0e151c',.46,.2,.88),'Lining':('080a0d',.05,.69),'Rubber':('17191d',.01,.54),
      'Graphite':('424752',.65,.33),'Trim':('21262c',.26,.365),'Chrome':('c2ccd6',.9,.206),
      'Rotor':('818488',.8,.4),'Rim':(spec['rim'],.76,.22,.7),'Caliper':(spec['caliper'],.36,.26),
      'Red':('ff1226',.15,.18,0,3.8),'White':('d9f6ff',.1,.12,0,5.5),'Lens':('670919',.32,.16,.9),
      'Stripe':('e4e7eb',.58,.27),'Ink':('080a10',.11,.43),'Amber':('f79931',.2,.2,0,1.2)}
    groups={}
    part='Body'
    def grid(mat,a,b,fn,normal=None,flat=False,reduce=True):
        if low and reduce:
            a=max(3,a//3) if a>=7 else a
            b=max(3,b//3) if b>=7 else b
        pos,faces,uv,shade=groups.setdefault((part,mat),([],[],[],[]))
        start=len(pos)
        for j,v in enumerate(seq(b)):
            for i,u in enumerate(seq(a)):
                x,z,y=fn(u,v)
                pos.append((x,-z,y))
                uv.append((x*2+z,y*2-.65*z))
        reverse=False
        if normal:
            k=start+(b//2)*(a+1)+a//2
            p=Vector(pos[k])
            reverse=(Vector(pos[k+1])-p).cross(Vector(pos[k+a+1])-p).dot(Vector((normal[0],-normal[1],normal[2])))<0
        for j in range(b):
            for i in range(a):
                k=start+j*(a+1)+i
                f=(k,k+1,k+a+2,k+a+1)
                faces.append(f[::-1] if reverse else f)
                shade.append(not flat)
    def pipe(mat,points,r,count=6):
        ps=list(map(Vector,points))
        rings=[]
        d=None
        for i,p in enumerate(ps):
            t=(ps[min(i+1,len(ps)-1)]-ps[max(i-1,0)]).normalized()
            if d is None:d=Vector((0,0,1)) if abs(t.z)<.92 else Vector((1,0,0))
            b=d.cross(t).normalized()
            d=t.cross(b).normalized()
            rings.append((p,d,b))
        def vert(u,v):
            p,d,b=rings[round(v*(len(rings)-1))]
            return p+r*(cos(2*pi*u)*d+sin(2*pi*u)*b)
        grid(mat,4 if low else count,len(rings)-1,vert,reduce=False)
    def oval(mat,p,sizes):
        x,z,y=p;w,d,h=sizes
        grid(mat,20,10,lambda u,v:(x+w*cos(2*pi*u)*sin(pi*v),z+d*sin(2*pi*u)*sin(pi*v),y+h*cos(pi*v)),(-1,0,0))
    def block(mat,p,size):
        p=Vector(p)
        axes=[Vector((x,0,0)) if i==0 else Vector((0,x,0)) if i==1 else Vector((0,0,x)) for i,x in enumerate(size)]
        for i in range(3):
            for sign in SIDES:
                grid(mat,1,1,lambda u,v:p+axes[i]*(.5*sign)+axes[(i+1)%3]*(u-.5)+axes[(i+2)%3]*(v-.5),axes[i]*sign,True)
    # Continuous shoulder, pressed wheel opening and two feature lines through each door.
    F,B=[x/L for x in ax]
    width=smooth([(-1,.90 if long else .856),(-.89,.978),(F,1),(-.15,.976),(.19,.974),(B,1),(.91,.977),(1,.925 if long else .892)])
    rail=smooth([(-1,.91 if long else .832),(-.84,.967 if long else .898),(F,1.006 if long else .954),(-.41,1.012),(.02,1.046),(B,1.142 if short else 1.089),(.878,1.15 if short else 1.106),(1,1.065 if long else 1.025)])
    def edge(t):return t*(L-.032-(.146 if long else .174)*t**14)
    def arch(t):
        d=min(abs(t*L-x) for x in ax)
        r=R+.051
        return R+sqrt(max(0,r*r-d*d)) if d<=r else max(.175,R-(d-r)*4.8)
    def wall(t,y):
        h=y/rail(t)
        return W*width(t)-.068*(1-cap(h*1.85))**2-.013*exp(-((h-.56)/.125)**2)-.023*(cap((h-.86)/.14)**1.8)-.010*exp(-((h-.327)/.05)**2)
    def side(s,t,y,d=0):return (s*(wall(t,y)+d),edge(t),y)
    def bonnet(t,x,d=0):
        a=abs(x)
        y=rail(t)+(.066+.027*t)*(1-a**5)+.019*exp(-((a-.735)/.098)**2)*ease((-t-.44)/.28)
        return (x*wall(t,rail(t)),t*(L-.032-(.146 if long else .174)*t**14*a**4),y+d)
    grid('Paint',60,48,lambda u,v:bonnet(2*v-1,2*u-1),(0,0,1))
    block('Lining',(0,0,.232),(2*W-.673,2*L-.59,.097))
    for s in SIDES:
        norm=(s,0,0)
        grid('Paint',224,24,lambda u,v:side(s,2*u-1,at(arch(2*u-1),rail(2*u-1),v)),norm)
        grid('Lining',176,2,lambda u,v:side(s,2*u-1,arch(2*u-1),.015-.33*v),(0,0,-1))
        def band(u,v):
            t=2*u-1;y=arch(t)
            return side(s,t,y+at(.107,.045,ease((y-.178)/.203))*v,.008+.012*sin(v*pi))
        grid('Trim',224,6,band,norm)
        pipe('Skin',[band(u,1) for u in seq(120 if low else 220)],.005)
        for center in ax:
            def flare(u,v):
                a=pi*u;rad=R+.051+v*.046
                return side(s,(center+rad*cos(a))/L,R+rad*sin(a),.017+.011*sin(pi*v))
            grid('Trim',66,5,flare,norm)
            pipe('Graphite',[flare(u,.95) for u in seq(35)],.003)
        def sill(u):return at(F+(R+.098)/L,B-(R+.098)/L,u)
        grid('Skin',24,5,lambda u,v:side(s,sill(u),.213+v*(.071+.112*u**5),.029+.007*sin(pi*v)),norm)
        grid('Chrome' if long else 'Graphite',24,4,lambda u,v:side(s,sill(u),.226+.022*v+.054*u**5,.038),norm)
        grid('Stripe',24,2,lambda u,v:side(s,sill(u),.314+.132*u**5+.025*v,.004),norm)
        # Sculpted scallop just above the rocker.
        pipe('Paint',[side(s,sill(u),.414+.266*u**3+.028*(1-u)**6,.001) for u in seq(35)],.006)
        for t0 in [-.39,.125 if not long else .079,.62]:
            def shut(v):
                t=t0+(.039*(1-v)**2 if t0<0 else -.093*(1-v)**3 if t0>.4 else -.014*(1-v))
                return side(s,t,at(max(.283,arch(t)+.047),rail(t),v),.002)
            pipe('Ink',[shut(v) for v in seq(24)],.0031)
        for t0 in [.03,.482 if short else .516]:
            def handle(u,v):return side(s,t0+u*.073,rail(t0)-.117+.022*v,.006+.012*sin(u*pi))
            grid('Skin',14,4,handle,norm)
            pipe('Chrome' if mid else 'Paint',[handle(u,.61) for u in seq(12)],.007)
        pipe('Trim',[bonnet(at(-.987,-.49,u),s*(.606+.216*u),.001) for u in seq(24)],.0026)
        pipe('Paint',[bonnet(at(-.96,-.49,u),s*(.571+.21*u),.002) for u in seq(24)],.006)
        if not low:
            for x in [-.584,.744]:
                oval('Ink',side(s,x,rail(x)-.061,.002),(.003,.013,.011))
    # The base of each glass panel follows the same perimeter as the roof rails.
    front=-.10 if long else -.072 if mid else -.047
    tail=.816 if long else .684 if mid else .575
    back=.976 if long else .942 if mid else .89
    def cabin(s,u,v,d=0):
        t=at(at(-.497,front,v)-.044*sin(v*pi),at(back,tail,v)+.037*sin(v*pi),u)
        y=at(rail(t)+.016,H-.042-.053*(2*u-1)**4,v)
        w=W*(.917-(.119 if long else .166)*v+.025*sin(pi*v)-.035*(2*u-1)**4)
        return s*(w+d),edge(t),y
    for s in SIDES:
        norm=(s,0,0)
        grid('Skin',50,15,lambda u,v:cabin(s,u,v),norm)
        def border(u):return .066+(.40 if short else .18 if mid else .041)*ease((u-.676)/.327)
        for a,b in zip([.016,.442,.779],[.411,.752,.983]):
            def window(u,v):
                k=at(a,b,u)
                return cabin(s,k,at(border(k),.916-.051*abs(2*u-1)**7,v),.006)
            grid('Glass',16,8,window,norm)
        for top in [True,False]:
            pipe('Chrome' if not short else 'Skin',[cabin(s,u,.958 if top else border(u)-.014,.009) for u in seq(36)],.0105)
        pipe('Paint',[cabin(s,0,v,.008) for v in seq(22)],.023,10)
        grid('Skin' if short else 'Paint',24,6,lambda u,v:cabin(s,u,.95+.05*v,.01),norm)
        grid('Skin',42,4,lambda u,v:(lambda p:(p[0],p[1],p[2]-.055*v))(cabin(s,u,0)),norm)
        if not short:pipe('Paint',[cabin(s,1,v,-.008) for v in seq(18)],.047,10)
        if long:
            grid('Chrome',6,16,lambda u,v:cabin(s,.775+.039*u+.043*v,v,.018),norm)
        # Sculpted two-piece mirror, stalk and signal repeater.
        part='Mirror'
        z=-.305*L
        pipe('Skin',[(s*W*.88,z,1.057),(s*W,z+.03,1.102),(s*(W+.081),z+.04,1.128)],.027)
        oval('Skin',(s*(W+.084),z,1.164),(.116,.087,.06))
        oval('Paint',(s*(W+.083),z-.007,1.181),(.114,.085,.048))
        oval('Chrome',(s*(W+.083),z+.058,1.162),(.088,.028,.04))
        pipe('White',[(s*(W+.083+.106*cos(pi*u)),z-.089*sin(pi*u),1.165) for u in seq(16)],.0034)
        part='Body'
    for end in [0,1]:
        def screen(x,v,d=0):
            w,z,y=cabin(1,end,v)
            return x*w,z+(2*end-1)*((.088-.067*v)*(1-x*x)+d),y+(.069-.027*v)*(1-x**4)
        grid('Skin',42,16,lambda u,v:screen(2*u-1,v),(0,2*end-1,1))
        grid('Glass',40,16,lambda u,v:screen((2*u-1)*.95,.053+.884*v,.005),(0,2*end-1,1))
        def cowl(x,t):
            a,b,c=screen(x,0)
            return a,b,c-.084*t
        grid('Skin',40,3,lambda u,v:cowl(2*u-1,v),(0,2*end-1,0))
        if not low:
            if end:
                for j in range(7):pipe('Graphite',[screen((2*u-1)*.892,.223+j*.093,.006) for u in seq(18)],.00086,4)
            else:
                for s in SIDES:pipe('Ink',[screen(s*(.018+.778*u),.063+.024*u,.012) for u in seq(20)],.006)
    def roof(x,u,d=0):
        w,z,h=cabin(1,u,1)
        return x*w,z+.021*(2*u-1)*(1-x*x),h+.042*(1-x**4)+d
    grid('Skin' if short else 'Paint',32,28,lambda u,v:roof(2*u-1,v),(0,0,1))
    grid('Glass',32,24,lambda u,v:roof((2*u-1)*.856,.054+v*.816,.003),(0,0,1))
    pipe('Skin',[roof((2*u-1)*.86,.416,.004) for u in seq(24)],.009)
    if not short:
        for s in SIDES:
            pipe('Chrome' if long else 'Graphite',[roof(s*.931,.065+.869*u,.012+.018*sin(u*pi)) for u in seq(32)],.017)
    def lip(x,v,h):
        w,z,y=roof(x,1)
        return (w,z+(.166 if long else .237)*v,y+h+.009*sin(v*pi)-.016*v)
    for h in [0,-.024]:grid('Skin',28,5,lambda u,v:lip(2*u-1,v,h),(0,0,1 if not h else -1))
    grid('Skin',28,2,lambda u,v:lip(2*u-1,1,-.024*v),(0,1,0))
    pipe('Red',[lip(.69*u-.345,1,-.013) for u in seq(16)],.008)
    part='Wing'
    grid('Skin',32,6,lambda u,v:lip(2*u-1,.76+.53*v,.013+.043*v*v),(0,0,1))
    part='Body'
    # Rounded bumpers. All apertures, lamps and relief follow the same section.
    for e in SIDES:
        aft=e>0
        norm=(0,e,0)
        base=rail(e)
        def face(x,y,d=0):
            q=abs(x)
            roll=(.146 if long else .174)*q**4
            contour=(.041*(1-ease((y-.17)/.17))+.021*exp(-((y-.44)/.1)**2))*(1-q*q)
            return x*wall(e,y),e*(L-.032-roll-contour+d),y
        def patch(mat,a,b,y0,y1,d,taper=0):
            grid(mat,32,5,lambda u,t:face(at(a,b,u)*(1+taper*(t-.5)),at(y0,y1,t),d),norm)
        grid('Paint',64,22,lambda u,v:face(2*u-1,at(.175,bonnet(e,2*u-1)[2],v)),norm)
        patch('Trim',-1,1,.174,.31,.009)
        patch('Skin',-.94,.94,.187,.234,.017,.048)
        patch('Chrome' if long else 'Graphite',-.768,.768,.208,.254,.025,.12)
        if not aft:
            span=.99 if short else .682 if mid else .935
            ht=.508 if short else .539 if mid else .587
            patch('Skin',-span,span,.285,ht,.013,-.24 if mid else -.07)
            patch('Lining',-.95*span,.95*span,.302,ht-.017,.016,-.193 if mid else -.076)
            for j in range(5):
                y=at(.322,ht-.033,j/4)
                patch('Graphite',-span*(.95-.023*j),span*(.95-.023*j),y,y+.009,.021)
            if not low:
                for j in range(-19,20):
                    pipe('Trim',[face(span*(j+.215*(v%2))*(.046-.004*v/5),at(.315,ht-.026,v/5),.025) for v in range(6)],.004,4)
        # Split chrome chevron, signature light blades and dark recessed carriers.
        light='Red' if aft else 'White'
        top=base-(.047 if aft else .034)
        for s in SIDES:
            def lamp(u,v,d):
                q=.052+.948*u
                y=top-.115*(1-ease(u/.264))+.026*u+.017*sin(pi*u)
                return face(s*q,y+v,d)
            def blade(mat,a,b,y,h,d):
                grid(mat,36,3,lambda u,v:lamp(at(a,b,u),y+h*v,d),norm)
            blade('Lens' if aft else 'Skin',0,1,-.057,.092,.014)
            blade(light,.031,1,-.002,.018,.023)
            blade('Chrome',.015,.645,-.021,.009,.019)
            if not low:
                for j in range(7):
                    blade(light if aft else 'Graphite',.635+.05*j,.67+.05*j,-.043,.013,.018)
            pipe(light,[side(s,e*(1-u*(.141 if short else .097)),at(top+.035,rail(e*(1-u*.1))-.048,u),.01) for u in seq(14)],.008)
            # A two-piece faceted badge. No OEM badge or copied lettering.
            for off in [0,.056]:
                grid('Chrome',12,5,lambda u,v:face(s*(.006+.082*u),top-.137+.087*u+off*(1-u)+v*.019,.028+.005*sin(v*pi)),norm)
            if not aft:
                h=.615 if long else .573 if mid else .528
                xs=.56 if long else .69
                patch('Skin',s*xs,s*.946,h-.092,h+.166,.023,.056)
                patch('Lining',s*(xs+.021),s*.916,h-.044,h+.144,.025,.033)
                if long:
                    for j in range(2):patch('White',s*.619,s*.89,h+.025+j*.061,h+.047+j*.061,.029)
                else:
                    for j in range(2 if mid else 3):
                        q=.757+j*(.081 if mid else .056)
                        patch('Chrome',s*(q-.024),s*(q+.024),h,h+.112,.028)
                        patch('White',s*(q-.013),s*(q+.013),h+.021,h+.097,.031)
                patch('Graphite',s*(xs+.026),s*.921,h-.074,h-.058,.029)
                patch('Amber',s*.924,s*.941,h+.053,h+.133,.028)
                if short:
                    for j in range(3):
                        patch('Graphite',s*.749,s*.944,h-.153+.025*j,h-.144+.025*j,.029)
                    pipe('Trim',[face(s*(.635+.046*u),.322+.344*u,.02) for u in seq(12)],.009)
                if mid:
                    pipe('Chrome',[face(s*(.614+.331*u),.427+.162*u**3,.026) for u in seq(18)],.009)
                if long:
                    patch('Chrome',s*.592,s*.946,h-.068,h-.057,.028)
            else:
                patch('Trim',s*.641,s*.958,.286,.456,.018,.079)
                patch('Lens',s*.685,s*.927,.377,.423,.021)
                patch('Red',s*.699,s*.922,.401,.416,.023)
                if long:patch('Chrome',0,s*.926,.303,.324,.023)
                pipe('Ink',[face(s*(.59+.192*ease(u)),.435+u*(top-.489),.003) for u in seq(18)],.003)
                for j in range(3):
                    block('Graphite',(s*(.166+.115*j),L-.133,.173),(.014,.201,.067))
        if aft:
            pipe('Ink',[face(.59*(2*u-1),.435-.022*sin(pi*u),.003) for u in seq(32)],.003)
            patch('Chrome',-.282,.282,.666,.674,.012)
        y=.557 if aft else .384
        patch('Graphite',-.313,.313,y-.07,y+.07,.025)
        patch('Ink',-.303,.303,y-.062,y+.062,.028)
        # Stroke lettering on the concept plate.
        for j,paths in enumerate([['001220'],['020020','0111'],{7:['002022'],8:['0002222000','0121'],9:['0121200001','2122']}[n]]):
            for path in paths:
                pipe('Chrome',[face(e*((j-1)*.096+(int(path[i])-1)*.024),y+.03*(1-int(path[i+1])),.031) for i in range(0,len(path),2)],.004)
    # Separate spin carriers and stationary brakes. The hub origins are carried
    # by extras in GLB and reconstructed by the game at the four contact patches.
    for idx,z in enumerate(ax):
        for s in SIDES:
            tag=str(idx)+('L' if s<0 else 'R')
            part='Wheel'+tag
            x=spec['tracks'][idx]*.5
            D=.135;r=R*.746
            def radial(d,a,t):return s*(x+d),z+a*cos(t),R+a*sin(t)
            def turn(mat,profile,segments=64):
                for (d,a),(e,b) in zip(profile,profile[1:]):
                    grid(mat,segments,1,lambda u,v:radial(at(d,e,v),at(a,b,v),2*pi*u),(s*(b-a),e-d,0))
            turn('Rubber',[(D-.012,r-.012),(D,r+.006),(D+.003,R-.052),(D-.006,R-.021),(.102,R-.003),(.084,R),(-.091,R),(-D,R-.033),(-D,r),(.12,r-.01)])
            turn('Skin',[(-D,r-.016),(D,r-.016),(D+.002,r+.005)])
            turn('Chrome',[(D+.002,r+.005),(D+.005,r+.001),(D+.005,r-.005)])
            turn('Rotor',[(.071,.031),(.071,r*.806),(.052,r*.806)])
            turn('Rim',[(.116,.0001),(.12,.052),(.08,.063)],32)
            turn('Ink',[(.121,.0001),(.121,.026)],24)
            count=spec['spokes']
            for j in range(count):
                for f in (SIDES if not long else [1]):
                    def spoke(u,v,d=0):
                        q=at(.046,r-.009,u)
                        theta=2*pi*j/count+u*(.254 if short else .158)+f*(.032+.115*u)+(.5-v)*(.029 if not long else .054)*(1+.116*cos(2*pi*u))/q
                        return radial(.113+.024*sin(u*2.27)+d,q,theta)
                    grid('Rim',10,5,spoke,(s,0,0))
                    grid('Chrome',10,2,lambda u,v:spoke(u,.046+.214*v,.0016),(s,0,0))
                    if not low:
                        for f0 in [0,1]:grid('Skin',9,1,lambda u,v:spoke(u,f0,-v*.019),(s,0,0))
            if not low:
                for j in range(-2,3):turn('Ink',[(.033*j-.003,R+.0004),(.033*j+.003,R+.0004)])
                for j in range(56):
                    grid('Ink',6,1,lambda u,v:radial((2*u-1)*.099,R+.0005,2*pi*(j+.53*abs(u-.5)+.086*v)/56))
                for a in [R-.062,R-.056]:turn('Trim',[(D+.003,a),(D+.004,a+.003)])
                for j in range(5):oval('Chrome',radial(.121,.037,2*pi*j/5),(.007,.007,.007))
                for j in range(36):
                    grid('Ink',6,1,lambda u,v:radial(.072,r*(.684+.057*(j%2))+.004*v*sin(2*pi*u),j*pi/18+.021*v*cos(2*pi*u)),(s,0,0))
            part='Brake'+tag
            block('Caliper',(s*(x+.088),z+.159,R+.014),(.046,.067,.179))
            if not low:block('Chrome',(s*(x+.112),z+.16,R+.021),(.004,.014,.081))
    mats={}
    objects=[]
    for (part,finish),(points,faces,uv,shade) in groups.items():
        if finish not in mats:mats[finish]=material('VF'+str(n)+' • '+finish,*materials[finish])
        mesh=bpy.data.meshes.new(part+' '+finish)
        mesh.from_pydata(points,[],faces)
        if mesh.validate():raise ValueError((part,finish))
        mesh.polygons.foreach_set('use_smooth',shade)
        layer=mesh.uv_layers.new()
        layer.data.foreach_set('uv',[val for loop in mesh.loops for val in uv[loop.vertex_index]])
        mesh.materials.append(mats[finish])
        obj=bpy.data.objects.new('VF'+str(n)+' '+part+' '+finish,mesh)
        obj['part']=part;obj['finish']=finish
        sc.collection.objects.link(obj)
        objects.append(obj)
    # Enforce the metric body envelope while keeping the axles in place.
    sc.view_layers[0].update()
    panels=[o for o in objects if o['part']=='Body']
    skin=next(o for o in panels if o['finish']=='Paint')
    bound=max(abs(p.co.x) for p in skin.data.vertices)
    height=max(p.co.z for o in panels for p in o.data.vertices)
    ends={s:max(s*c[1] for o in panels for c in o.bound_box) for s in SIDES}
    for obj in panels+[o for o in objects if o['part']=='Wing']:
        for p in obj.data.vertices:
            x,y,z=p.co;sign=1 if y>0 else -1
            p.co.x=x*(W/bound)
            p.co.y=y+sign*(L-ends[sign])*ease((abs(y)-L+.4)/.32)
            p.co.z=z+(H-height)*ease((z-1.18)/.38)
        obj.data.update()
    sc.view_layers[0].update()
    sc['model']=n
    sc['wheelbase_mm']=round(1000*spec['base'])
    sc['body_width_mm']=round(2000*W)
    sc['triangles']=sum(len(o.data.polygons)*2 for o in objects)
    print('VF',n,sc['triangles'],'triangles',len(objects),'meshes')
    return sc,objects

def studio(sc,objects):
    n=sc['model']
    for o in objects:
        o.hide_viewport=o.hide_render=(o['finish']=='Stripe' or o['part']=='Wing')
    # A real contact floor and long photographic sources. No HDR files.
    sc.world=bpy.data.worlds.new('Daylight cyclorama')
    sc.world.use_nodes=True
    bg=next(k for k in sc.world.node_tree.nodes if k.type=='BACKGROUND')
    bg.inputs[0].default_value=(.52,.613,.78,1)
    bg.inputs[1].default_value=.36
    floor=bpy.data.meshes.new('Seamless')
    floor.from_pydata([(-120,-120,-.001),(120,-120,-.001),(120,120,-.001),(-120,120,-.001)],[],[(0,1,2,3)])
    floor.materials.append(material('Ceramic • warm silver','646e7b',.15,.304))
    sc.collection.objects.link(bpy.data.objects.new('Studio • floor',floor))
    def aim(obj,pos,target=(0,0,.75)):
        obj.location=pos
        obj.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
        sc.collection.objects.link(obj)
    def box(name,pos,w,h,power,color):
        kind=next(i.identifier for i in bpy.types.Light.bl_rna.properties['type'].enum_items if i.identifier=='AREA')
        lamp=bpy.data.lights.new(name,kind)
        lamp.shape=enum(lamp,'shape','RECTANGLE')
        lamp.size=w;lamp.size_y=h;lamp.energy=power;lamp.color=color
        aim(bpy.data.objects.new(name,lamp),pos)
    box('Key • silk',(-4,3,5.9),5.5,2.15,720,(1,.945,.888))
    box('Top • sweep',(.37,-1,6.15),6.9,1.56,760,(1,1,1))
    box('Edge • ice',(4.5,-2.4,3.28),6,.64,620,(.705,.86,1))
    box('Back • strip',(-1.35,-5,3.2),4.5,.84,460,(.79,.882,1))
    box('Front • strip',(1,5,2.6),4.5,.74,360,(1,.925,.84))
    box('Side • bounce',(-5,-1,1.72),6.2,.62,240,(.73,.844,1))
    try:sc.render.engine='CYCLES'
    except TypeError as exc:raise RuntimeError('Cycles required') from exc
    sc.cycles.samples=12
    sc.cycles.max_bounces=4
    sc.cycles.diffuse_bounces=2
    sc.cycles.glossy_bounces=3
    sc.cycles.use_denoising=True
    sc.render.resolution_percentage=100
    sc.render.resolution_x=1440;sc.render.resolution_y=900
    sc.render.image_settings.file_format=enum(sc.render.image_settings,'file_format','PNG')
    sc.render.use_persistent_data=True
    sc.render.film_transparent=False
    sc.view_settings.exposure=-.21
    try:sc.view_settings.look='AgX - Medium High Contrast'
    except TypeError:pass
    for i,name in enumerate(NAMES):
        data=bpy.data.cameras.new(name)
        obj=bpy.data.objects.new(name,data)
        obj['view_id']=i
        if i%2==0:
            data.type=enum(data,'type','ORTHO')
            data.ortho_scale=6.14 if i in [2,6,8] else 3.84
        else:data.lens=69
        if i==8:
            aim(obj,(0,0,12),(0,0,0))
            obj.rotation_euler=(0,0,-pi/2)
        else:
            a=i*pi/4
            aim(obj,(-sin(a)*11.45,cos(a)*11.45,3.02 if i%2 else .847),(0,0,.847))
        mark=sc.timeline_markers.new(name,frame=i+1)
        mark.camera=obj
        if i==1:sc.camera=obj
    sc.frame_start=1;sc.frame_end=9
    sc.frame_set(2)

def save(n,low=False,glb=True):
    sc,obs=make(n,low)
    folder=OUT/('VF'+str(n))
    folder.mkdir(parents=True,exist_ok=True)
    if glb:
        path=ROOT/'public/fleet'/('vf'+str(n)+('-low' if low else '')+'.glb')
        result=bpy.ops.export_scene.gltf(filepath=str(path),use_active_scene=True,
            export_animations=False,export_extras=True,export_cameras=False,export_lights=False)
        if 'FINISHED' not in result:raise RuntimeError(result)
    if not low:
        studio(sc,obs)
        sc.render.filepath=str(folder/'view-')
        bpy.data.libraries.write(str(folder/('VF'+str(n)+'.blend')),{sc},compress=True)
    return sc

def render(sc,ids,size=1440,samples=12):
    bpy.context.window.scene=sc
    sc.render.resolution_x=size;sc.render.resolution_y=round(size*.625)
    sc.cycles.samples=samples
    for i in ids:
        sc.frame_set(i+1)
        camera=next(o for o in sc.objects if o.get('view_id')==i)
        sc.camera=camera
        path=OUT/('VF'+str(sc['model']))/(NAMES[i]+('.png' if size>=1440 else '-draft.png'))
        sc.render.filepath=str(path)
        bpy.ops.render.render(write_still=True,scene=sc.name)
        print(path,flush=True)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for n in [7,8,9]:
        if 'build' in args:save(n,True)
        scene=save(n,False,'build' in args)
        if 'render' in args:render(scene,range(9))
        if 'proof' in args:render(scene,[1,4],768,3)
