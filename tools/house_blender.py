# Old-house details: 'win' (gypsum frame, arch band and sill around a painted qamariya window; origin at the window's centre on
# the wall at floor level, built for a 3.1 m storey and scaled to the real one) and 'door' (arched entrance with carved double doors).
# Game axes: x along the wall, y up, z out of the wall.
import bpy, bmesh, math, sys
from mathutils import Euler
bpy.ops.wm.read_factory_settings(use_empty=True)
def M(name, col, rough, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[((col >> s) & 255) / 255 for s in (16, 8, 0)], 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
MAT = {k: M(k, *v) for k, v in {'gypsum': (0xefe9de, .9), 'wood': (0x5b3a22, .75), 'wood2': (0x3e2615, .8), 'iron': (0x262422, .5, .6), 'stone': (0x9a8a74, .95)}.items()}
P = {}
def V(x, y, z): return (x, -z, y)
def put(part, o, m): o.data.materials.append(MAT[m]); P.setdefault(part, []).append(o); return o
def box(part, m, w, h, l, x, y, z):
    bpy.ops.mesh.primitive_cube_add(size=1, location=V(x, y, z)); o = bpy.context.object; o.scale = (w, l, h); bpy.ops.object.transform_apply(scale=True); return put(part, o, m)
def arch(part, m, ro, ri, depth, cx, cy, z0, seg, sy=1.0):
    # a half-ring standing on the wall: outer radius ro, inner ri, `depth` out from z0, vertically scaled by sy
    bm = bmesh.new(); vs = []
    for k in range(seg + 1):
        a = math.pi * k / seg
        for r in (ro, ri):
            for zz in (z0, z0 + depth): vs.append(bm.verts.new(V(cx + math.cos(a) * r, cy + math.sin(a) * r * sy, zz)))
    for k in range(seg):
        q = [vs[4 * k + i] for i in range(4)] ; n = [vs[4 * (k + 1) + i] for i in range(4)]
        # index: 0 outer-back 1 outer-front 2 inner-back 3 inner-front
        bm.faces.new((q[1], n[1], n[3], q[3]))   # front
        bm.faces.new((q[0], q[1], n[1], n[0]) if True else ())   # outer
        bm.faces.new((q[2], n[2], n[3], q[3]))   # inner
    me = bpy.data.meshes.new('a'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('a', me); bpy.context.collection.objects.link(o)
    return put(part, o, m)
def halfdisc(part, m, r, cx, cy, z, seg, sy=1.0):
    bm = bmesh.new(); c = bm.verts.new(V(cx, cy, z)); rim = [bm.verts.new(V(cx + math.cos(math.pi * k / seg) * r, cy + math.sin(math.pi * k / seg) * r * sy, z)) for k in range(seg + 1)]
    for k in range(seg): bm.faces.new((c, rim[k + 1], rim[k]))
    me = bpy.data.meshes.new('d'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('d', me); bpy.context.collection.objects.link(o); return put(part, o, m)
# ---- window (reference storey 3.1 m; the painted panel spans 0.39-1.50 m, 1.31 m wide; the qamariya centred at 1.69 m) ----
W = 'win'
for sx in (-1, 1): box(W, 'gypsum', .17, 1.36, .07, sx * .74, .88, .035)          # jambs
box(W, 'gypsum', 1.65, .07, .07, 0, 1.6, .035)                                     # lintel under the arch
box(W, 'gypsum', 1.95, .07, .15, 0, .14, .075)                                     # sill ledge
box(W, 'gypsum', 1.7, .05, .06, 0, .3, .03)                                        # band under the shutters
arch(W, 'gypsum', .8, .66, .05, 0, 1.64, 0, 6, sy=.9)                              # arch band round the qamariya
# ---- door: white arched surround, carved double leaves with iron studs, the arch infill, stone step and ring knocker ----
D = 'door'
box(D, 'stone', 1.8, .16, .45, 0, .08, .22)                                        # step
for sx in (-1, 1): box(D, 'gypsum', .22, 2.0, .12, sx * .66, 1.0, .06)             # jambs
arch(D, 'gypsum', .77, .55, .12, 0, 2.0, 0, 8)                                     # arch
halfdisc(D, 'wood2', .55, 0, 2.0, .03, 8)                                          # arch infill
for k in range(4):                                                                  # its carved rays
    a = math.pi * (k + .5) / 4 * 1.0
    bpy.ops.mesh.primitive_cube_add(size=1, location=V(math.cos(a) * .27, 2.0 + math.sin(a) * .27, .04)); o = bpy.context.object
    o.scale = (.03, .01, .45); o.rotation_euler = Euler((0, -(a - math.pi / 2), 0)); bpy.ops.object.transform_apply(scale=True, rotation=True); put(D, o, 'wood')
for sx in (-1, 1):
    cx = sx * .2775
    box(D, 'wood', .545, 2.0, .05, cx, 1.0, .03)                                   # leaf
    for y in (.15, .75, 1.35, 1.9): box(D, 'wood2', .5, .07, .02, cx, y, .065)       # rails
    box(D, 'wood2', .05, 1.85, .02, cx + sx * .23, 1.0, .065)                       # outer stile
    for y in (.45, 1.05, 1.62):
        for dx in (-.12, .12): box(D, 'iron', .035, .035, .025, cx + dx, y, .07)    # studs
box(D, 'wood2', .02, 2.0, .03, 0, 1.0, .06)                                        # meeting stile
bpy.ops.mesh.primitive_torus_add(major_radius=.06, minor_radius=.008, major_segments=10, minor_segments=4, location=V(.12, 1.1, .08)); o = bpy.context.object; o.rotation_euler = Euler((math.pi / 2, 0, 0)); put(D, o, 'iron')
for part, objs in P.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o.name = part; me.name = part; bpy.ops.object.shade_flat()
    print(part, sum(len(p.vertices) - 2 for p in me.polygons), 'tris')
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_apply=True, export_yup=True)
