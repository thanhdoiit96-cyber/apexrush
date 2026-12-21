"""blender -b --factory-startup -P tools/streetlight.py

Tapered galvanised mast with a swept twin arm and two recessed LED banks.
Metres, base at origin, luminaire faces local +X. Export two instance batches.
"""
from pathlib import Path
from math import cos, sin, pi
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
parts = []


def sweep(path, sides=8):
    """Loft round or elliptical sections in the normal plane of the arm."""
    vertices, faces = [], []
    for i, (x, z, a, b) in enumerate(path):
        before, after = path[max(i-1, 0)], path[min(i+1, len(path)-1)]
        dx, dz = Vector((after[0]-before[0], after[1]-before[1])).normalized()
        for j in range(sides):
            u = j*2*pi/sides
            vertices.append((x+dz*a*cos(u), b*sin(u), z-dx*a*cos(u)))
            if i:
                k, m = sides*i+j, sides*i+(j+1) % sides
                faces.append((k-sides, m-sides, m, k))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple(range(len(vertices)-sides, len(vertices))))
    mesh = bpy.data.meshes.new('Extrusion')
    mesh.from_pydata(vertices, [], faces)
    for polygon in list(mesh.polygons)[:-2]:
        polygon.use_smooth = True
    obj = bpy.data.objects.new('Profile', mesh)
    bpy.context.collection.objects.link(obj)
    parts.append(obj)


def join(name, color, metal=0, rough=.32):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    obj.data.materials.append(mat)
    obj.data.calc_loop_triangles()
    print(name, len(obj.data.loop_triangles), 'triangles')
    parts.clear()


sweep([(0, z, r, r) for z, r in [
    (0, .208), (.125, .208), (.16, .151), (1.25, .138), (1.31, .115),
    (5.6, .083), (6.18, .078)]])
sweep([(0, 6.1, .08, .078), (.032, 6.47, .08, .074),
       (.145, 6.79, .073, .07), (.34, 7.04, .068, .065),
       (.65, 7.22, .063, .06), (1.01, 7.31, .056, .054),
       (1.48, 7.35, .052, .051), (2.19, 7.35, .048, .047)])
sweep([(0, 5.69, .051, .043), (.23, 6.2, .045, .042),
       (.58, 6.7, .04, .039), (1.03, 7.09, .034, .035),
       (1.58, 7.35, .031, .032)], 6)
sweep([(1.94, 7.35, .074, .072), (2.11, 7.35, .074, .08),
       (2.25, 7.34, .096, .19), (2.74, 7.34, .096, .216),
       (2.98, 7.34, .084, .177), (3.09, 7.34, .036, .062)], 10)
join('Mast', (.31, .375, .45), .62)
for x in [2.405, 2.758]:
    sweep([(x-.16, 7.267, .026, .145), (x-.136, 7.258, .048, .166),
           (x+.136, 7.258, .048, .166), (x+.16, 7.267, .026, .145)])
join('Diffusers', (.93, .95, 1))
bpy.ops.export_scene.gltf(
    filepath=str(Path(__file__).resolve().parents[1]/'public'/'streetlight.glb'),
    export_format='GLB', export_texcoords=False, export_animations=False)
