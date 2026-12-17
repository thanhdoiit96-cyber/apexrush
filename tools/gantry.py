"""Run in Blender 5 via the local MCP stdio bridge or blender -b -P."""
import bpy, math, os
from mathutils import Vector
dest = globals().get('APEX_OUT', os.path.join(os.getcwd(),'public','gate.glb'))
collection=bpy.data.collections.new('APEX • timing bridge')
bpy.context.scene.collection.children.link(collection)
def material(name,color,metal=0.6,rough=0.28,emission=0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    for n,v in [('Base Color',color),('Metallic',metal),('Roughness',rough),('Emission Color',color),('Emission Strength',emission)]:
        bs.inputs[n].default_value=v
    return m
steel=material('Forged gunmetal',(.07,.102,.145,1))
alloy=material('Brushed aluminium',(.42,.49,.55,1))
led=material('Timing strip',(.48,.9,1,1),.1,.24,4)
lime=material('Safety',(.83,1,.008,1),.12,.35,.8)
def beam(a,b,w,h,m,r=.02):
    a,b=Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cube_add(size=1,location=(a+b)/2)
    obj=bpy.context.object
    obj.dimensions=(w,h,(b-a).length)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    mod=obj.modifiers.new('Pressed edge','BEVEL');mod.width=r;mod.segments=3
    obj.data.materials.append(m)
    for c in list(obj.users_collection): c.objects.unlink(obj)
    collection.objects.link(obj)
for s in [-1,1]:
    for y in [-.45,.45]:
        beam((s*10.7,y,-.9),(s*10.7,y,4.8),.45,.42,steel,.06)
        beam((s*10.7,y,4.6),(s*8.2,y,7.1),.45,.44,steel,.06)
        beam((s*10.4,y,1),(s*10.4,y,4.7),.085,.36,lime)
        beam((s*10.4,y,4.7),(s*8.25,y,6.85),.095,.36,led)
    for k in range(5):
        beam((s*10.7,-.45*(-1)**k,k*.9),(s*10.7,.45*(-1)**k,k*.9+.9),.14,.14,alloy)
for y in [-.45,.45]:
    for z in [6.8,8.15]:beam((-8.55,y,z),(8.55,y,z),.23,.23,steel)
    for k in range(16):
        beam((k-8,y,6.8+1.35*(k%2)),(k-7,y,8.15-1.35*(k%2)),.13,.13,alloy)
beam((-7.8,0,6.68),(7.8,0,6.68),.09,.82,led)
beam((-5.5,.62,7.5),(5.5,.62,7.5),1.65,.32,steel)
bpy.ops.object.select_all(action='DESELECT')
for o in collection.objects:o.select_set(True)
bpy.context.view_layer.objects.active=collection.objects[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.context.object.name='VECTOR timing gate'
bpy.ops.export_scene.gltf(filepath=dest,use_selection=True,export_format='GLB')
print('APEX_GATE',len(bpy.context.object.data.polygons),dest)
