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
NAMES=['01-front','02-front-left','03-left','04-rear-left','05-rear','06-rear-right','07-right','08-front-right','09-top','10-cockpit']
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
    spec=json.loads((ROOT/'tools/fleet/sources/v-line/vinfast.json').read_text(encoding='utf8'))[n-8]
    sc=bpy.data.scenes.new('Apex • VF '+str(n)+(' • LOD' if low else ' • Studio'))
    bpy.context.window.scene=sc
    sc.unit_settings.system=enum(sc.unit_settings,'system','METRIC')
    L,W,H=spec['length']/2,spec['width']/2,spec['roof']
    ax=[spec['nose']-L,spec['nose']+spec['base']-L]
    R=spec['tires'][0][1]
    short,mid,long=n==7,n==8,n==9
    materials={
      'Paint':(spec['color'],.66,.238,1),'Glass':('172432',.43,.085,.96),
      'Leather':(('b85c42' if short else 'd8c2a1' if mid else 'eadfcc'),.025,.44),
      'Seam':('e8ccac',.08,.48),'Dash':('25272c',.045,.52),'Satin':('a29e94',.81,.29),
      'Ambient':('77d6fc',.06,.24,0,1.65),'Display':('132533',.15,.28,.29,.38),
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
    def edge(t):return t*(L-.032-(.146 if long else .174)*t**10)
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
        return (x*wall(t,rail(t)),t*(L-.032-(.146 if long else .174)*t**10*a**4),y+d)
    if low:
        grid('Paint',60,48,lambda u,v:bonnet(2*v-1,2*u-1),(0,0,1))
    else:
        # Leave the passenger cell open, with overlaps below the cowl and parcel shelf.
        for a,b in [(-1,-.478),(.957 if long else .917 if mid else .87,1)]:
            grid('Paint',72,24,lambda u,v:bonnet(at(a,b,v),2*u-1),(0,0,1))
        for s in SIDES:
            grid('Paint',9,64,lambda u,v:bonnet(at(-.478,.957 if long else .917 if mid else .87,v),s*(.861+.139*u)),(0,0,1))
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
        def crease(u,v):
            t=sill(u)
            y=.414+.266*u**3+.028*(1-u)**6+.038*(v-.5)
            return side(s,t,y,.010*sin(pi*v)*sin(pi*u)**.65-.001)
        grid('Paint',42,6,crease,norm)
        for t0 in [-.39,.125 if not long else .079,.62]:
            def shut(v):
                t=t0+(.039*(1-v)**2 if t0<0 else -.093*(1-v)**3 if t0>.4 else -.014*(1-v))
                return side(s,t,at(max(.283,arch(t)+.047),rail(t),v),.002)
            pipe('Ink',[shut(v) for v in seq(24)],.0031)
        for t0 in [.038 if not long else -.012,.482 if short else .516]:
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
        if low:grid('Skin',50,15,lambda u,v:cabin(s,u,v),norm)
        else:
            for a,b in [(0,.016),(.411,.442),(.752,.779),(.983,1)]:
                grid('Skin',4,16,lambda u,v:cabin(s,at(a,b,u),v),norm)
                if a in [.411,.752]:
                    pipe('Dash',[cabin(s,(a+b)/2,v,-.036) for v in seq(12)],.045,8)
        def border(u):return .066+(.40 if short else .18 if mid else .041)*ease((u-.676)/.327)
        for a,b in zip([.016,.442,.779],[.411,.752,.983]):
            def window(u,v):
                k=at(a,b,u)
                return cabin(s,k,at(border(k),.916-.051*abs(2*u-1)**7,v),.006 if low else 0)
            if not low:
                grid('Skin',16,4,lambda u,v:cabin(s,at(a,b,u),border(at(a,b,u))*v),norm)
                grid('Skin',16,4,lambda u,v:cabin(s,at(a,b,u),1-(.084+.051*abs(2*u-1)**7)*v),norm)
                for h in [0,1]:pipe('Rubber',[window(u,h) for u in seq(16)],.005,5)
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
    def glazed(mat,surface,r,a,b,norm):
        if low:grid(mat,36,20,lambda u,v:surface(2*u-1,v),norm)
        else:
            for lo,hi in [(0,a),(b,1)]:
                grid(mat,40,4,lambda u,v:surface(2*u-1,at(lo,hi,v)),norm)
            for s in SIDES:
                grid(mat,4,20,lambda u,v:surface(s*at(r,1,u),at(a,b,v)),norm)
                pipe('Rubber',[surface(s*r,at(a,b,v)) for v in seq(20)],.006)
        grid('Glass',40,20,lambda u,v:surface((2*u-1)*r,at(a,b,v),.005 if low else 0),norm)
    for end in [0,1]:
        def screen(x,v,d=0):
            w,z,y=cabin(1,end,v)
            return x*w,z+(2*end-1)*((.088-.067*v)*(1-x*x)+d),y+(.069-.027*v)*(1-x**4)
        glazed('Skin',screen,.95,.053,.937,(0,2*end-1,1))
        def cowl(x,t):
            a,b,c=screen(x,0)
            return a,b,c-.084*t
        grid('Skin',40,3,lambda u,v:cowl(2*u-1,v),(0,2*end-1,0))
        if not low:
            if end:
                for j in range(7):pipe('Graphite',[screen((2*u-1)*.892,.223+j*.093,.006) for u in seq(18)],.00086,4)
            else:
                for s in SIDES:
                    pipe('Ink',[screen(s*(.018+.778*u),.063+.024*u,.012) for u in seq(20)],.006)
                    pipe('Trim',[screen(s*at(.739,.36,t),.019+.055*t,.013) for t in seq(12)],.007)
    def roof(x,u,d=0):
        w,z,h=cabin(1,u,1)
        return x*w,z+.021*(2*u-1)*(1-x*x),h+.042*(1-x**4)+d
    glazed('Skin' if short else 'Paint',roof,.856,.054,.87,(0,0,1))
    pipe('Skin',[roof((2*u-1)*.86,.416,.004) for u in seq(24)],.009)
    if not short:
        for s in SIDES:
            pipe('Chrome' if long else 'Graphite',[roof(s*.931,.065+.869*u,.012+.018*sin(u*pi)) for u in seq(32)],.017)
    if not low:
        part='Cabin'
        # Upholstery sections use rounded, continuously varying cross-sections.
        def rounded(mat,p,dims,lean=0,ex=.38,res=20):
            x,z,y=p;w,l,h=[a/2 for a in dims]
            def power(x):return math.copysign(abs(x)**ex,x)
            def pt(u,v):
                a=2*pi*u;t=power(cos(pi*v));k=power(sin(pi*v))
                return x+w*k*power(cos(a)),z+l*k*power(sin(a))+t*lean,y+h*t
            grid(mat,res,10,pt,(-1,0,0))
        block('Lining',(0,.31,.313),(W*1.72,3.4,.071))
        block('Lining',(0,-1.062,.67),(W*1.7,.18,.72))
        luggage=1.85 if long else 1.26
        block('Dash',(0,luggage,.697),(W*1.69,.147,.755))
        shelf=edge(back)-.01
        block('Dash',(0,(luggage+shelf)*.5,1.045),(W*1.68,shelf-luggage,.062))
        for s in SIDES:
            x=s*W
            # Seamless sill cap follows the rising belt line.
            grid('Dash',40,6,lambda u,v:(x*(.785+.117*v),edge(at(-.497,back,u)),rail(at(-.497,back,u))+.008-.017*(1-v)**2),(0,0,1))
            grid('Dash',40,4,lambda u,v:(x*.785,edge(at(-.497,back,u)),at(.334,rail(at(-.497,back,u)),v)),(-s,0,0))
            for j in [0,1]:
                z=-.303+j*.974
                rounded('Leather',(x*.777,z,.745),(.063,.908,.318),.016)
                rounded('Dash',(x*.736,z+.024,.713),(.114,.758,.093))
                rounded('Skin',(x*.731,z-.24,.866),(.09,.22,.074))
                pipe('Satin',[(x*.679,z-.306,.874),(x*.684,z-.205,.864),(x*.707,z-.161,.874)],.009,8)
                pipe('Ambient',[(x*.778,z-.427+u*.859,.934+.032*u*u) for u in seq(14)],.0024)
            pipe('Dash',[cabin(s,0,v,-.04) for v in seq(18)],.046,10)
        # Two bucket seats plus a three-place bench. Third row on the long chassis.
        def seat(x,z,w,y,frontrow):
            rounded('Dash',(x,z-.109,y-.105),(w,.469,.174))
            rounded('Leather',(x,z-.12,y),(w,.485,.157),-.015)
            rounded('Dash',(x,z+.133,y+.303),(w,.167,.614),.069)
            rounded('Leather',(x,z+.085,y+.304),(w*.924,.136,.596),.069)
            for s in SIDES:
                q=x+s*w*.373
                rounded('Leather',(q,z+.05,y+.272),(w*.265,.191,.507),.079,.59,16)
                pipe('Seam',[(x+s*w*.283,z-.045+.128*t,y+.083+.413*t) for t in seq(9)],.0019,4)
                pipe('Satin',[(x+s*.066,z+.19,y+.55),(x+s*.066,z+.19,y+.683)],.007)
                if frontrow:rounded('Leather',(q,z-.133,y+.053),(.098,.421,.128),-.009,.6,16)
            for j in range(6):
                v=.122+j*.064
                pipe('Dash',[(x+w*(u-.5)*.545,z+.017+.23*(v-.304)-.006*sin(u*pi),y+v+.016*abs(2*u-1)) for u in seq(8)],.0015,4)
            rounded('Dash',(x,z+.183,y+.697),(w*.583,.137,.188),.013,.51)
            rounded('Leather',(x,z+.132,y+.697),(w*.556,.111,.18),.013,.53)
        for s in SIDES:
            seat(s*.406,-.021,.528,.58,True)
            seat(s*.459,.802,.443,.601,False)
            if long:seat(s*.325,1.535,.475,.561,False)
            pipe('Rubber',[(s*.689,.155,.586),(s*.718,.223,1.231),(s*.701,.25,.58)],.015)
            rounded('Trim',(s*.122,-.037,.649),(.042,.057,.112),.01)
            block('Lens',(s*.122,-.044,.706),(.031,.034,.009))
        seat(0,.802,.428,.573,False)
        # Sweep from the door trims to a floating instrument fascia.
        rounded('Dash',(0,-.961,.905),(W*1.702,.533,.293),-.041,.29,36)
        def dash(x,h,d=0):return x,-.655+.119*x*x+d,h+.029*x*x
        for mat,y,h,z in [('Leather',.759,.176,0),('Skin',.916,.055,.005),('Dash',.969,.074,.008)]:
            grid(mat,40,8,lambda u,v:dash((u-.5)*1.55,y+h*v,z+.016*sin(v*pi)),(0,1,0))
        for mat,h,d,r in [('Satin',.916,.017,.005),('Ambient',.91,.013,.0025),('Seam',.892,.01,.0014),('Satin',.97,.012,.003)]:
            pipe(mat,[dash((u-.5)*1.54,h,d) for u in seq(40)],r)
        for j in range(3):
            pipe('Graphite',[dash((u-.5)*1.53,.927+.014*j,.012) for u in seq(40)],.003)
        for x in [-.623,-.254,.265,.625]:
            rounded('Satin',dash(x,.944,.021),(.067,.012,.012),res=12)
        # Centre bridge, double cup holders, knurled drive selector and palm rest.
        rounded('Dash',(0,-.222,.542),(.266,.884,.365),-.027)
        rounded('Skin',(0,-.303,.716),(.24,.641,.051))
        rounded('Leather',(0,.022,.738),(.26,.341,.113),-.012)
        for s in SIDES:
            pipe('Satin',[(s*.123,-.619,.737),(s*.124,-.157,.736),(s*.12,-.077,.718)],.005)
            for mat,r,y in [('Satin',.049,.744),('Ink',.044,.746)]:
                pipe(mat,[(s*.054+r*cos(t*2*pi),-.235+r*sin(t*2*pi),y) for t in seq(24)],.004)
            oval('Ink',(s*.054,-.235,.743),(.045,.045,.005))
        for i in range(5):
            x=(i-2)*.039
            rounded('Satin',(x,-.498,.749),(.033,.063,.022),res=12)
            block('Ambient' if i==0 else 'Dash',(x,-.486,.761),(.014,.004,.002))
        oval('Graphite',(0,-.368,.758),(.044,.044,.035))
        pipe('Satin',[(.043*cos(t*2*pi),-.368+.043*sin(t*2*pi),.769) for t in seq(28)],.004)
        # Layered centre touchscreen with illuminated navigation and a speed dial.
        rounded('Satin',(0,-.598,.994),(.398,.037,.241),-.022,.16,32)
        rounded('Skin',(0,-.592,.994),(.396,.041,.238),-.022,.17,32)
        def ui(x,y,d=.005):return x,-.572-.182*y+d,.994+y
        def line(mat,pts,r=.0016,d=.009):
            pipe(mat,[ui(x,y,d) for x,y in pts],r)
        grid('Display',1,1,lambda u,v:ui((u-.5)*.367,(v-.5)*.206),(0,1,0))
        for j in range(8):
            x=-.018+j*.023
            line('Graphite',[(x,-.06),(x+.022,.012),(x+.009,.089)],.001,.006)
        for j in range(6):
            y=-.061+j*.023
            line('Graphite',[(-.038,y),(.064,y+.021),(.161,y+.017)],.001,.006)
        line('Ambient',[(.045,-.038),(.061,.009),(.12,.014),(.11,.074)],.0026)
        line('White',[(.035,-.05),(.045,-.033),(.054,-.05),(.045,-.046),(.035,-.05)],.0014,.013)
        for mat,end in [('Graphite',1),('Ambient',.68)]:
            line(mat,[(-.115+.046*cos(pi*(1.22-1.44*t*end)),.019+.046*sin(pi*(1.22-1.44*t*end))) for t in seq(28)],.002,.009 if end==1 else .012)
        line('White',[(-.121,.006),(-.121,.031),(-.109,.031),(-.109,.006),(-.121,.006)],.0012)
        for j in range(9):
            x=-.159+j*.039
            line('Ambient' if j!=4 else 'White',[(x,-.086),(x+.012,-.086)],.0027)
        # Suspended mirror, split-spoke steering wheel inclined towards driver.
        mirror_z=cabin(1,0,.87)[1]-.03
        rounded('Dash',(0,mirror_z,H-.125),(.098,.091,.052),.023)
        pipe('Dash',[(0,mirror_z,H-.12),(0,-.359,1.417)],.019)
        rounded('Dash',(0,-.35,1.401),(.266,.045,.079),-.005)
        rounded('Chrome',(0,-.328,1.401),(.249,.015,.067),-.007)
        pipe('Dash',[(-.405,-.742,.871),(-.405,-.453,.949)],.052,14)
        part='Handwheel'
        def sw(x,y,d=0):return -.405+x,-.443-.342*y+d,.949+y
        def ring(t,r=.178):return sw(r*cos(t*2*pi),max(-.144,.94*r*sin(t*2*pi)))
        pipe('Dash',[ring(u) for u in seq(64)],.019,12)
        pipe('Satin',[ring(u,.162) for u in seq(64)],.003)
        for s in SIDES:
            pipe('Dash',[sw(s*.044,0),sw(s*.151,.003),sw(s*.171,.021)],.025,10)
            pipe('Satin',[sw(s*.143,-.014,.019),sw(s*.066,-.024,.028),sw(s*.029,-.139,.008)],.006,8)
            pipe('Dash',[sw(s*.052,-.02),sw(s*.018,-.142)],.014,8)
            rounded('Skin',sw(s*.106,.003,.024),(.06,.016,.042),-.006)
            for j in [-1,0,1]:
                pipe('Seam',[sw(s*.101+j*.013,y,.034) for y in [-.003,.006]],.0015)
            pipe('Satin',[sw(0,-.013,.062),sw(s*.024,.009,.063)],.003,8)
            pipe('Trim',[sw(s*.036,.008,-.116),sw(s*.202,.042,-.115)],.01,8)
        rounded('Dash',sw(0,0,.016),(.161,.087,.113),-.019,.59,28)
        part='Body'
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
            contour=(.041*(1-ease((y-.17)/.17))+.021*exp(-((y-.44)/.1)**2)+.012*exp(-((y-.663)/.114)**2))*(1-q*q)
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
            carrier='Lens' if aft else 'Skin'
            blade(carrier,0,1,-.057,.092,.014)
            for v in [-.057,.035]:
                grid(carrier,36,2,lambda u,t:lamp(u,v,.014*t),(0,0,v))
            pipe('Graphite',[lamp(u,-.056,.016) for u in seq(36)],.0027)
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
                if not low:
                    # Rolled lip around the projector recess.
                    def bezel(u,v):
                        a=2*pi*u
                        def arc(t):return math.copysign(abs(t)**.36,t)
                        return face(s*((xs+.946)/2+((.946-xs)*.5+.023*v)*arc(cos(a))+.006*sin(a)),h+.037+(.129+.018*v)*arc(sin(a)),.024*(1-v))
                    grid('Skin',44,4,bezel,norm)
                    pipe('Graphite',[bezel(u,.24) for u in seq(44)],.0028)
                patch('Skin',s*xs,s*.946,h-.092,h+.166,.023,.056)
                patch('Lining',s*(xs+.021),s*.916,h-.044,h+.144,.025,.033)
                if long:
                    for j in range(2):patch('White',s*.619,s*.89,h+.025+j*.061,h+.047+j*.061,.029)
                else:
                    for j in range(2 if mid else 3):
                        q=.757+j*(.081 if mid else .056)
                        patch('Chrome',s*(q-.024),s*(q+.024),h,h+.112,.028)
                        patch('Graphite',s*(q-.019),s*(q+.019),h+.006,h+.106,.03)
                        for j0 in range(2):
                            cy=h+.033+j0*.048
                            patch('White',s*(q-.014),s*(q+.014),cy-.015,cy+.015,.032)
                            if not low:
                                pipe('Chrome',[face(s*(q+.019*cos(2*pi*t)),cy+.02*sin(2*pi*t),.033) for t in seq(16)],.0023)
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
        if finish=='Glass' and not low:
            glass=mats[finish]
            node=next(k for k in glass.node_tree.nodes if k.type=='BSDF_PRINCIPLED')
            node.inputs['Alpha'].default_value=.42
            glass.surface_render_method=enum(glass,'surface_render_method','BLENDED')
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
    # Cycles clear coat over a neutral, thin laminated pane. Keep the portable
    # glTF alpha blend independent of these offline shading nodes.
    for o in objects:
        if o['finish'] not in ['Glass','Paint','Leather','Rubber','Dash']:continue
        tree=o.data.materials[0].node_tree
        nodes=tree.nodes
        if nodes.get('Finish detail'):continue
        bs=next(k for k in nodes if k.type=='BSDF_PRINCIPLED')
        if o['finish']=='Glass':
            bs.inputs['Alpha'].default_value=1
            bs.inputs['Metallic'].default_value=.12
            bs.inputs['Coat Weight'].default_value=.075
            bs.inputs['Roughness'].default_value=.065
            trans=nodes.new('ShaderNodeBsdfTransparent')
            trans.inputs[0].default_value=(.62,.739,.779,1)
            mix=nodes.new('ShaderNodeMixShader');mix.name='Finish detail'
            layer=nodes.new('ShaderNodeLayerWeight');layer.inputs[0].default_value=.265
            factor=nodes.new('ShaderNodeMath');factor.operation='MULTIPLY_ADD'
            factor.inputs[1].default_value=.77;factor.inputs[2].default_value=.19
            output=next(k for k in nodes if k.type=='OUTPUT_MATERIAL')
            tree.links.new(layer.outputs['Facing'],factor.inputs[0])
            tree.links.new(factor.outputs[0],mix.inputs[0])
            tree.links.new(trans.outputs[0],mix.inputs[1])
            tree.links.new(bs.outputs[0],mix.inputs[2])
            tree.links.new(mix.outputs[0],output.inputs[0])
        else:
            texture=nodes.new('ShaderNodeTexNoise');texture.name='Finish detail'
            coord=nodes.new('ShaderNodeTexCoord')
            tree.links.new(coord.outputs['Object'],texture.inputs['Vector'])
            texture.inputs['Scale'].default_value=580 if o['finish']=='Paint' else 845
            texture.inputs['Detail'].default_value=2
            bump=nodes.new('ShaderNodeBump')
            bump.inputs['Strength'].default_value=.041 if o['finish']=='Paint' else .32
            bump.inputs['Distance'].default_value=.00032
            tree.links.new(texture.outputs[0],bump.inputs['Height'])
            tree.links.new(bump.outputs[0],bs.inputs['Normal'])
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
    box('Key • silk',(-4,3,5.9),5.5,2.15,525,(1,.945,.888))
    box('Top • sweep',(.37,-1,6.15),6.9,1.56,470,(1,1,1))
    box('Edge • ice',(4.5,-2.4,5),6,.87,315,(.705,.86,1))
    box('Back • strip',(-1.35,-5,3.2),4.5,.84,135,(.79,.882,1))
    box('Front • strip',(1,5,3.9),4.5,1.26,290,(1,.925,.84))
    box('Side • bounce',(-5,-1,1.72),6.2,.62,240,(.73,.844,1))
    try:sc.render.engine='CYCLES'
    except TypeError as exc:raise RuntimeError('Cycles required') from exc
    sc.cycles.samples=18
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
        if i==9:
            data.lens=18.5
            data.clip_start=.024
            aim(obj,(.009,-.297,1.282),(-.046,.718,.993))
        elif i==8:
            aim(obj,(0,0,12),(0,0,0))
            obj.rotation_euler=(0,0,-pi/2)
        else:
            a=i*pi/4
            aim(obj,(-sin(a)*11.45,cos(a)*11.45,3.02 if i%2 else .847),(0,0,.847))
        mark=sc.timeline_markers.new(name,frame=i+1)
        mark.camera=obj
        if i==1:sc.camera=obj
    sc.frame_start=1;sc.frame_end=len(NAMES)
    sc.frame_set(2)

def save(n,low=False,glb=True):
    sc,obs=make(n,low)
    folder=OUT/('VF'+str(n))
    folder.mkdir(parents=True,exist_ok=True)
    if glb:
        path=ROOT/'tools/fleet/sources/v-line'/('vf'+str(n)+('-low' if low else '')+'.glb')
        result=bpy.ops.export_scene.gltf(filepath=str(path),use_active_scene=True,
            export_animations=False,export_extras=True,export_cameras=False,export_lights=False)
        if 'FINISHED' not in result:raise RuntimeError(result)
    if not low:
        studio(sc,obs)
        sc.render.filepath='//view-'
        bpy.data.libraries.write(str(folder/('VF'+str(n)+'.blend')),{sc},compress=True)
    return sc

def render(sc,ids,size=1440,samples=18):
    bpy.context.window.scene=sc
    sc.render.resolution_x=size;sc.render.resolution_y=round(size*.625)
    sc.cycles.samples=samples
    for i in ids:
        sc.cycles.samples=samples*2 if i==9 else samples
        sc.frame_set(i+1)
        camera=next(o for o in sc.objects if o.get('view_id')==i)
        sc.camera=camera
        path=OUT/('VF'+str(sc['model']))/(NAMES[i]+('.png' if size>=1440 else '-draft.png'))
        sc.render.filepath=str(path)
        bpy.ops.render.render(write_still=True,scene=sc.name)
        print(path,flush=True)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for n in [8,9]:
        if 'build' in args:save(n,True)
        scene=save(n,False,'build' in args)
        if 'render' in args:render(scene,range(len(NAMES)))
        if 'proof' in args:render(scene,[1,4],768,3)
