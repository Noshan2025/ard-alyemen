# ZU-23-2 twin 23 mm AA gun for the technicals. Built in game axes (x right, y up, z forward) and converted to Blender's.
# Three parts, all with their origin on the trunnion point: 'base' (bolted to the truck bed), 'turret' (traverses), 'gun' (elevates).
import bpy, math, sys
from mathutils import Vector, Euler
bpy.ops.wm.read_factory_settings(use_empty=True)
def M(name, col, rough, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[((col >> s) & 255) / 255 for s in (16, 8, 0)], 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
OL, ST, DK, GM, BR, WD, CAN = M("olive", 0x4c5235, .72, .15), M("steel", 0x1f2021, .42, .65), M("dark", 0x0c0c0c, .9), M("gun", 0x141516, .5, .35), M("brass", 0xb08a3e, .35, .85), M("wood", 0x5a3a1e, .7), M("can", 0x4e5838, .7, .25)
P = {k: [] for k in ("dshk_base", "dshk_gun", "rkt_base", "rkt_turret", "rkt_gun")}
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
import math
DB, DG, RB, RT, RG = 'dshk_base', 'dshk_gun', 'rkt_base', 'rkt_turret', 'rkt_gun'
# ================= DShKM (gun origin = pintle pivot; pedestal down to the bed 1.22 m below) =================
box(DG, GM, .11, .12, .56, 0, 0, -.14)                                  # receiver
box(DG, GM, .125, .03, .3, 0, .075, -.02); box(DG, GM, .07, .035, .12, 0, .105, .02)   # feed cover and hump
for k in (-.1, .06): box(DG, ST, .128, .008, .015, 0, .092, k)
box(DG, GM, .012, .14, .02, 0, .16, -.2); box(DG, GM, .05, .012, .012, 0, .225, -.2)   # rear sight leaf
box(DG, GM, .02, .05, .06, .065, -.01, -.3)                             # charging handle
box(DG, GM, .13, .13, .025, 0, -.005, -.43)                             # backplate
for sx in (-1, 1):
    cyl(DG, WD, .018, .016, .13, sx * .055, -.035, -.5, rot=Euler((math.pi / 2 + .9, 0, 0)))   # spade grips
    box(DG, GM, .02, .02, .06, sx * .055, 0, -.455)
cyl(DG, GM, .03, .03, .05, 0, 0, -.47)                                  # buffer
box(DG, GM, .05, .02, .02, 0, 0, -.46)                                  # butterfly trigger
cyl(DG, GM, .042, .042, .05, 0, 0, .165)                                # barrel collar
cyl(DG, ST, .022, .02, 1.06, 0, 0, .67)                                 # barrel
for k in range(26): cyl(DG, GM, .037, .037, .007, 0, 0, .2 + k * .02, n=14)   # cooling fins
cyl(DG, GM, .039, .039, .025, 0, 0, .73)                                # band
box(DG, GM, .02, .02, .16, 0, .055, .45); [box(DG, GM, .014, .05, .014, 0, .03, .45 + k) for k in (-.07, .07)]   # carry handle
cyl(DG, GM, .015, .015, .7, 0, -.055, .49, n=8)                         # gas cylinder
box(DG, GM, .045, .07, .05, 0, -.035, .86)                              # gas regulator
cyl(DG, GM, .03, .03, .04, 0, 0, 1.05, n=12); box(DG, GM, .01, .09, .015, 0, .075, 1.05)   # front sight clamp and post
for sx in (-1, 1): box(DG, GM, .006, .06, .03, sx * .02, .065, 1.05)
box(DG, GM, .11, .05, .14, 0, 0, 1.24)                                  # flat muzzle brake
for k in (-.04, 0, .04): box(DG, DK, .115, .03, .012, 0, 0, 1.24 + k, bevel=0)
box(DG, GM, .09, .04, .34, 0, -.08, -.05)                               # cradle
for sx in (-1, 1): box(DG, GM, .016, .035, .26, sx * .05, -.14, -.12, rx=.55)
cyl(DG, GM, .055, .055, .02, .075, -.1, .04, axis='x', n=18)            # elevating wheel
cyl(DG, GM, .03, .035, .1, 0, -.13, 0, axis='y', n=12)                  # pintle
box(DG, CAN, .09, .17, .27, -.14, -.07, -.06); box(DG, GM, .095, .012, .27, -.14, .02, -.06)   # ammo box and lid
box(DG, GM, .05, .02, .12, -.08, -.08, -.06)
for k in range(8): cyl(DG, BR, .008, .008, .1, -.118 + k * .009, .02 + k * .008, -.02, n=6)    # belt
# pedestal welded in the bed: tube, socket, base plate and gussets
cyl(DB, ST, .055, .055, 1.12, 0, -.68, 0, axis='y', n=16)
cyl(DB, ST, .065, .06, .1, 0, -.18, 0, axis='y', n=16)
box(DB, OL, .5, .05, .5, 0, -1.2, 0)
for a in range(4):
    ang = a * math.pi / 2
    box(DB, OL, .02, .32, .2, math.cos(ang) * .1, -1.02, math.sin(ang) * .1, ry=-ang)
for (x, z) in ((-.2, -.2), (.2, -.2), (-.2, .2), (.2, .2)): cyl(DB, ST, .018, .018, .025, x, -1.17, z, axis='y', n=8)
# ================= 107 mm rocket pod, 12 tubes in 3 rows of 4 (gun origin = trunnions) =================
TL = 1.0
for r in range(3):
    for c in range(4):
        x, y = -.21 + c * .14, -.14 + r * .14
        cyl(RG, OL, .062, .062, TL, x, y, 0, n=14)
        cyl(RG, DK, .052, .052, .01, x, y, TL / 2 + .002, n=12)
        cyl(RG, DK, .052, .052, .01, x, y, -TL / 2 - .002, n=12)
for zz in (-.42, 0, .42):                                               # three clamping bands round the cluster
    box(RG, ST, .6, .02, .05, 0, .215, zz); box(RG, ST, .6, .02, .05, 0, -.215, zz)
    box(RG, ST, .02, .45, .05, .3, 0, zz); box(RG, ST, .02, .45, .05, -.3, 0, zz)
for sx in (-1, 1): cyl(RG, ST, .04, .04, .06, sx * .33, 0, 0, axis='x', n=12)   # trunnions
box(RG, OL, .02, .2, .02, -.32, -.2, -.1)                               # elevation arc on the left
# toothed elevation sector under the left trunnion: a flat quarter disc
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.26, depth=.015, location=V(-.35, 0, 0)); o = bpy.context.object; o.rotation_euler = Euler((0, math.pi / 2, 0)); put(o, RG, ST)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.object.mode_set(mode='OBJECT')
import bmesh
bm = bmesh.new(); bm.from_mesh(o.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not (v.co.z < .02 and v.co.y < .02)], context='VERTS')   # keep the lower-rear quarter
bm.to_mesh(o.data); bm.free()
box(RG, GM, .06, .08, .1, -.34, .18, -.38)                              # sight box
box(RG, ST, .2, .03, .05, 0, -.24, -.5)                                 # firing box cable bar
# turret: turntable, yoke arms up to the trunnions, elevating wheel
cyl(RT, ST, .3, .3, .05, 0, -.36, 0, axis='y', n=24)
for sx in (-1, 1): box(RT, OL, .04, .38, .14, sx * .38, -.18, 0)
box(RT, OL, .8, .05, .14, 0, -.33, 0)
cyl(RT, ST, .07, .07, .02, -.43, -.2, .1, axis='x', n=16)
# base: welded stand on a plate in the bed
box(RB, OL, .9, .05, .8, 0, -.93, 0)
cyl(RB, ST, .08, .08, .5, 0, -.65, 0, axis='y', n=16)
def strut(part, m, a, b, r=.016):
    a, b = Vector(V(*a)), Vector(V(*b)); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=r, depth=d.length, location=(a + b) / 2); o = bpy.context.object
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return put(o, part, m)
for a in range(4):
    ang = a * math.pi / 2 + math.pi / 4
    strut(RB, OL, (math.cos(ang) * .36, -.91, math.sin(ang) * .32), (math.cos(ang) * .07, -.5, math.sin(ang) * .07))
for part, objs in P.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        for md in o.modifiers: bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = part; o.data.name = part
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    print(part, len(o.data.polygons), 'faces')
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_apply=True, export_yup=True)
