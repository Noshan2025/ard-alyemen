# Pump-action shotgun (wood stock and forend, blued steel) in view-model space: x right, y up, muzzle towards -z.
import bpy, math, sys
from mathutils import Vector, Euler
bpy.ops.wm.read_factory_settings(use_empty=True)
def M(name, col, rough, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[((col >> s) & 255) / 255 for s in (16, 8, 0)], 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
ST, WD, RB, BR = M("steel", 0x0c0d0e, .45, .7), M("wood", 0x2a1206, .5), M("rubber", 0x111111, .9), M("brass", 0xb08d3c, .35, .8)
P = {"sg": [], "sg_pump": []}
def V(x, y, z): return (x, -z, y)                       # game -> Blender
def put(o, part, m, bevel=0.0):
    o.data.materials.append(m); P[part].append(o)
    if bevel: md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 1; md.limit_method = 'ANGLE'
    return o
def box(part, m, w, h, l, x, y, z, rx=0, ry=0, rz=0, bevel=.006):
    bpy.ops.mesh.primitive_cube_add(size=1, location=V(x, y, z)); o = bpy.context.object
    o.scale = (w, l, h); o.rotation_euler = Euler((rx, rz, -ry), 'XYZ'); bpy.ops.object.transform_apply(scale=True)
    return put(o, part, m, bevel)
def cyl(part, m, r1, r2, length, x, y, z, axis='z', n=16, rot=None):
    # axis: 'z' along the barrel (forward), 'x' across, 'y' upright. r1 at the rear/bottom/left end
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r2, depth=length, location=V(x, y, z)); o = bpy.context.object
    o.rotation_euler = rot if rot else {'z': Euler((math.pi / 2, 0, 0)), 'x': Euler((0, math.pi / 2, 0)), 'y': Euler((0, 0, 0))}[axis]
    return put(o, part, m)
def ring(part, m, R, r, x, y, z, axis='z'):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=20, minor_segments=6, location=V(x, y, z)); o = bpy.context.object
    o.rotation_euler = {'z': Euler((math.pi / 2, 0, 0)), 'x': Euler((0, math.pi / 2, 0)), 'y': Euler((0, 0, 0))}[axis]
    return put(o, part, m)
import bmesh
def prism(part, m, pts, x0, x1, bevel=.003):
    me = bpy.data.meshes.new('p'); o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    bm = bmesh.new(); vs = [bm.verts.new(V(x0, y, z)) for (z, y) in pts]; f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=Vector(V(x1 - x0, 0, 0)), verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return put(o, part, m, bevel)
G, U = 'sg', 'sg_pump'
# receiver: a rounded-top steel block, ejection port on the right, loading port underneath, the safety on the tang
prism(G, ST, [(.06, -.04), (.06, .03), (.045, .045), (-.19, .045), (-.205, .035), (-.205, -.035), (-.19, -.045), (.02, -.045)], -.025, .025, bevel=.004)
box(G, RB, .002, .03, .08, .026, .015, -.08, bevel=0)                     # ejection port
box(G, BR, .002, .022, .05, .0265, .015, -.08, bevel=0)                  # brass of the shell in the port
box(G, RB, .03, .002, .1, 0, -.046, -.11, bevel=0)                       # loading port
box(G, ST, .012, .008, .014, 0, .048, .045, bevel=.002)                  # tang safety
# barrel with its ventilated rib and the brass bead, and the magazine tube under it with its cap
cyl(G, ST, .0135, .0135, .66, 0, .022, -.525, n=20)
box(G, ST, .008, .006, .64, 0, .038, -.53, bevel=0)
for k in range(16): box(G, ST, .006, .005, .008, 0, .033, -.23 - k * .04, bevel=0)
bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=.0035, location=V(0, .043, -.845)); put(bpy.context.object, G, BR)
cyl(G, ST, .0125, .0125, .58, 0, -.016, -.49, n=18)
cyl(G, ST, .015, .015, .03, 0, -.016, -.79, n=18)
box(G, ST, .022, .018, .03, 0, .003, -.78, bevel=.003)                    # barrel clamp to the tube
# trigger guard, trigger
prism(G, ST, [(.04, -.045), (.04, -.06), (.03, -.075), (-.04, -.075), (-.05, -.06), (-.05, -.045), (-.04, -.045), (-.04, -.065), (.03, -.065), (.03, -.045)], -.006, .006, bevel=0)
box(G, ST, .006, .025, .006, 0, -.058, -.005, rx=.25, bevel=0)
# stock: straight-grip wood stock dropping to the butt, black recoil pad, sling swivel
prism(G, WD, [(.06, .035), (.06, -.04), (.13, -.065), (.385, -.15), (.385, -.025), (.36, -.018), (.12, .022)], -.022, .022, bevel=.008)
prism(G, RB, [(.385, -.15), (.41, -.152), (.41, -.023), (.385, -.025)], -.023, .023, bevel=.004)
ring(G, ST, .008, .0018, 0, -.135, .33, axis='x')
# pump: ribbed wooden forend round the magazine tube, the action bars run back into the receiver
cyl(U, WD, .024, .024, .2, 0, -.014, -.42, n=16)
for k in range(9): ring(U, WD, .0245, .003, 0, -.014, -.34 - k * .02)
cyl(U, WD, .02, .024, .015, 0, -.014, -.312, n=16); cyl(U, WD, .024, .02, .015, 0, -.014, -.528, n=16)
for sx in (-1, 1): box(U, ST, .003, .006, .2, sx * .015, -.012, -.25, bevel=0)
for part, objs in P.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        for md in o.modifiers: bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = part; o.data.name = part
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35)); print(part, len(o.data.polygons), 'faces')
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_apply=True, export_yup=True)
