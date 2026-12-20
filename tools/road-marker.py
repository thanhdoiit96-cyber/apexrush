"""Build the reflector assembly for crest and bend markers in a clean background scene."""
from pathlib import Path
import bpy
import math

if not bpy.app.background:
    raise RuntimeError('Use blender --background --factory-startup --python tools/road-marker.py')
objects = []
def finish(name, rgb, roughness, metallic, emission=0):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = next(node for node in material.node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    if emission:
        shader.inputs['Emission Color'].default_value = (*rgb, 1)
        shader.inputs['Emission Strength'].default_value = emission
    return material

zinc = finish('Satin zinc', (.32,.35,.39), .32, .74)
rubber = finish('Weather seal', (.018,.022,.031), .79, .02)
white = finish('Porcelain enamel', (.69,.68,.57), .38, .15)
lens = finish('Prismatic lens', (1,.94,.83), .22, .04, .48)

def piece(name, xyz, size, mat, bevel=0, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = obj.modifiers.new('Folded edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 2 if bevel>.006 else 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.rotation_euler.y = math.radians(angle)
    obj.data.materials.append(mat)
    objects.append(obj)

# Origin on the shoulder. The front face points down the road towards the driver.
piece('Anchor', (0,0,.065), (.205,.185,.135), rubber,.011)
piece('Sleeve', (0,0,.154), (.164,.126,.061), zinc,.004)
piece('Folded post', (0,0,.72), (.122,.085,1.14), white,.009)
piece('Housing', (0,0,1.155), (.157,.121,.356), rubber,.018)
piece('Rain lip', (0,-.008,1.34), (.173,.153,.04), white,.007)
piece('Recess', (0,-.063,1.161), (.127,.021,.213), zinc,.005)
for k in range(4):
    piece('Lens flutes', (0,-.079,1.084+.051*k), (.102,.022,.045), lens,.004)
for z in (1.015,1.297):
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.012, depth=.009, location=(0,-.064,z), rotation=(math.pi/2,0,0))
    obj=bpy.context.object
    obj.data.materials.append(zinc)
    objects.append(obj)
bpy.ops.object.select_all(action='DESELECT')
for obj in objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active=objects[0]
bpy.ops.object.join()
post=bpy.context.object
post.name='Crest delineator'
bpy.context.scene.cursor.location=(0,0,0)
bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
dest=Path(__file__).resolve().parents[1]/'public'/'road-marker.glb'
bpy.ops.export_scene.gltf(filepath=str(dest), use_selection=True, export_format='GLB', export_yup=True, export_texcoords=False, export_cameras=False, export_lights=False)
print(dest, len(post.data.polygons), 'polygons')
