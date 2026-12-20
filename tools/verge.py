"""Regenerate the original roadside kit with Blender 5.x in background mode.
blender --background --factory-startup --python tools/verge.py
"""
import bpy
import bmesh
import random
from math import sin, cos, tau
from pathlib import Path
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

if not bpy.app.background:
    raise RuntimeError("Use a separate background Blender process")
bpy.ops.wm.read_factory_settings(use_empty=True)
rand = random.Random(30177)
sample = rand.uniform
up = V((0, 0, 1))
def radial(a):
    return V((cos(a), sin(a), 0))

def tint(c, k):
    return tuple(min(1, x*k) for x in c)

class Sculpture:
    def __init__(self):
        self.pos, self.faces, self.uv, self.col = [], [], [], []

    def point(self, p, c, u=0, v=0):
        self.pos.append(p)
        self.col.append(c)
        self.uv.append((u, v))
        return len(self.pos)-1

    def span(self, a, b):
        for l, r, t, u in zip(a, a[1:], b, b[1:]):
            self.faces.append((l, r, u, t))

    def write(self, name, shade=True):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.pos, [], self.faces)
        mesh.update()
        uv = mesh.uv_layers.new()
        for i, loop in enumerate(mesh.loops):
            uv.data[i].uv = self.uv[loop.vertex_index]
        attribute = mesh.color_attributes.new(name="Color", type='FLOAT_COLOR', domain='POINT')
        # Bake short-range occlusion into the shared meshes before instancing.
        if shade:
            tree = BVHTree.FromPolygons(self.pos, self.faces)
            rays = [radial(i*2.4)*sin(i*.73)+up*sample(.08,1) for i in range(14)]
        for i, p in enumerate(self.pos):
            ao = 1
            if shade:
                for d in rays:
                    distance = tree.ray_cast(p+d*.001, d, .35)[3]
                    if distance is not None:
                        ao -= .044*(1-distance/.35)
            attribute.data[i].color = (*tint(self.col[i], ao), 1)
        for f in mesh.polygons:
            f.use_smooth = True
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        mesh.calc_loop_triangles()
        print(name, len(mesh.loop_triangles), 'triangles')

wood = Sculpture()
crown = Sculpture()
def limb(chain, sides):
    u = radial(.43)
    height = 0
    for i, (p, radius) in enumerate(chain):
        direction = (chain[min(i+1,len(chain)-1)][0]-chain[max(i-1,0)][0]).normalized()
        v = direction.cross(u).normalized()
        u = v.cross(direction)
        row = []
        for j in range(sides+1):
            a = j*tau/sides
            r = radius*(1+.107*sin(5*a+i*.79)+.053*cos(3*a+i))
            c = (.87+.11*sin(3*a))*(.73+.24*min(1,p.z*8))
            row.append(wood.point(p+(u*cos(a)+v*sin(a))*r,(c,c,c),j/sides,height))
        if i:
            wood.span(prev,row)
        height += .4
        prev = row

def spray(origin, angle, length, elevation, tint_):
    away = radial(angle)
    across = radial(angle+tau/4)
    twist = sample(-.62, .62)
    for j in range(3):
        t = j*.5
        row = []
        for sign in [-1,0,1]:
            shift = sign*(.31+.24*sin(t*3.14))
            lift = t*elevation + .15*sin(t*3.14) - abs(shift)*.27 + twist*shift
            p = origin + (away*t+across*shift+up*lift)*length
            shade = (.51+.44*t+.12*abs(shift))*min(1,.45+p.z*.67)
            row.append(crown.point(p,tint(tint_,shade),(sign+1)*.5,t))
        if j:
            crown.span(prev,row)
        prev = row

def trunk(z):
    return V((.045*sin(4.9*z),.011*sin(13*z),z))
limb([(trunk(z),r) for z,r in [(-.12,.042),(.012,.04),(.055,.028),(.2,.023),(.35,.023),(.45,.017),(.56,.016),(.69,.011),(.86,.003)]],10)
for i in range(6):
    d = radial(i*2.4)
    limb([(trunk(.094),.014),(d*.042+up*.02,.015),(d*.13-up*.043,.004)],5)
for i in range(11):
    a = i*2.399
    z = .315+i*.038
    start = trunk(z)
    r = (.177+.055*sin(i*1.49))*(1-.52*(i/10)**2)
    tip = start+radial(a)*r+up*sample(.139,.232)
    joint = start.lerp(tip,.46)+radial(a+tau/4)*.032
    limb([(start,.013),(joint,.009),(tip,.004)],6)
    for k in [-1,0,1]:
        b = a+k*1.14+sample(-.3,.3)
        fork = joint.lerp(tip,.51+.49*(k==0))
        bud = fork+radial(b)*sample(.065,.101)+up*sample(.045,.099)
        limb([(fork,.006),(bud,.002)],4)
        for j in [-1,0,1,2]:
            angle = b+j*1.31
            hue = sample(.7,.98)
            spray(bud if j!=2 else fork,angle,sample(.127,.189),sample(-.14,.86),(hue,1,hue*.78))
wood.write("RainTree")
crown.write("Crown",False)

# A wind-bent rosette of folded sword leaves. The outer leaves are older
# and bronze-tipped. One instance reads as a yucca or tropical lily.
herb = Sculpture()
for i in range(31):
    age = i/31
    a = i*2.399+sample(-.2,.2)
    d, cross = radial(a), radial(a+tau/4)
    size = sample(.68,1.04)
    width = sample(.035,.059)
    for j in range(4):
        t = j/3
        row = []
        axis = d*size*(.06+age*.64)*t**1.5+up*(size*(t-age*.87*t*t)-.044)
        for s in [-1,0,1]:
            p = axis+cross*(s*width*(1+.3*sin(t*4.5)-.65*t**4)+.046*sin(t*4+a)*t)-up*(.032*abs(s)*sin(t*2.8))
            c = (.59+.22*age+.18*t,1-age**4*.4,.47)
            row.append(herb.point(p,tint(c,(.28+.68*t)*(.85 if s else 1)),(s+1)/2,t))
        if j:
            herb.span(prev,row)
        prev = row
herb.write("Rosette")

# Shattered rock with asymmetric bedding and narrow bevel catches.
bm = bmesh.new()
bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.51)
for v in bm.verts:
    v.co *= sample(.84,1.17)
    v.co.x += .1*v.co.z
    v.co.z = min(.38+.1*v.co.y,max(-.31,v.co.z))
bm.normal_update()
bmesh.ops.bevel(bm,geom=[e for e in bm.edges if e.calc_face_angle()>.78],offset=.017,segments=1,affect='EDGES')
bm.verts.index_update()
stone = Sculpture()
for v in bm.verts:
    shade = sample(.72,1)*(.55+.78*(v.co.z+.24))
    stone.point(v.co.copy(),tint((1,1,.95),shade),v.co.x,v.co.z)
for f in bm.faces:
    stone.faces.append(tuple(v.index for v in f.verts))
bm.free()
stone.write("Scree")
dest = Path(__file__).resolve().parents[1]/"public"/"verge.glb"
bpy.ops.export_scene.gltf(filepath=str(dest), export_format='GLB', export_materials='NONE',
                          export_vertex_color='ACTIVE', export_all_vertex_colors=True,
                          export_texcoords=True, export_normals=True)
print("Verge created", dest.stat().st_size)
