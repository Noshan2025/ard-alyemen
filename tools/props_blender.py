# Street props for the market streets, built in game axes (x right, y up, z out of the wall toward the street), origin at the foot.
# One object per prop: shutter (a 3 m roller-shutter bay), tank (rooftop water tank on its stand), cart (vendor's hand cart with fruit).
import bpy, math, sys, random
from mathutils import Euler
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
def M(name, col, rough, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[((col >> s) & 255) / 255 for s in (16, 8, 0)], 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
MAT = {k: M(k, *v) for k, v in {'panel': (0x6a737a, .5, .4), 'housing': (0x8c9196, .5, .5), 'iron': (0x2a2b2c, .6, .5), 'lock': (0x9a8a50, .35, .8),
       'tank': (0x111111, .55, 0), 'wood': (0x7a5230, .8, 0), 'wood2': (0x5c3c22, .85, 0), 'tyre': (0x151515, .9, 0), 'rim': (0x9a9a95, .4, .7),
       'fruitA': (0xe07a1a, .5, 0), 'fruitB': (0xb3201a, .45, 0), 'fruitC': (0x6e9a2a, .55, 0)}.items()}
P = {}
def V(x, y, z): return (x, -z, y)
def put(part, o, m, bevel=0.0):
    o.data.materials.append(MAT[m]); P.setdefault(part, []).append(o)
    if bevel: md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 1; md.limit_method = 'ANGLE'
    return o
def box(part, m, w, h, l, x, y, z, rx=0, ry=0, rz=0, bevel=.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=V(x, y, z)); o = bpy.context.object
    o.scale = (w, l, h); o.rotation_euler = Euler((rx, rz, -ry), 'XYZ'); bpy.ops.object.transform_apply(scale=True); return put(part, o, m, bevel)
AX = {'z': Euler((math.pi / 2, 0, 0)), 'x': Euler((0, math.pi / 2, 0)), 'y': Euler((0, 0, 0))}
def cyl(part, m, r1, r2, length, x, y, z, axis='y', n=16, rot=None):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r2, depth=length, location=V(x, y, z)); o = bpy.context.object
    o.rotation_euler = rot or AX[axis]; return put(part, o, m)
def ring(part, m, R, r, x, y, z, axis='y', n=24):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=n, minor_segments=6, location=V(x, y, z)); o = bpy.context.object
    o.rotation_euler = AX[axis]; return put(part, o, m)
def ball(part, m, r, x, y, z):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=V(x, y, z)); return put(part, bpy.context.object, m)
# ---- shutter: 3 m bay, 2.9 m of slats, the roll housing over it, guide rails, bottom bar with two pull handles and a padlock ----
S = 'shutter'
for k in range(30):
    box(S, 'panel', 2.9, .088, .022, 0, .05 + k * .095 + .044, .05, bevel=.008)
box(S, 'housing', 3.06, .34, .32, 0, 3.07, .16, bevel=.01)
for sx in (-1, 1):
    box(S, 'housing', .06, 2.95, .1, sx * 1.48, 1.47, .05)
    box(S, 'housing', .035, .34, .33, sx * 1.53, 3.07, .16)
box(S, 'iron', 2.92, .07, .05, 0, .07, .07)
for sx in (-.9, .9): box(S, 'iron', .12, .03, .04, sx, .16, .1)
box(S, 'lock', .06, .07, .03, 0, .02, .12); ring(S, 'lock', .022, .005, 0, .075, .12, axis='z', n=12)
# ---- tank: ribbed black polyethylene tank, domed top with a screw lid, outlet low at the side, on an angle-iron stand ----
T = 'tank'
cyl(T, 'tank', .62, .62, 1.2, 0, .55 + .6, 0, n=28)
bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=8, radius=.62, location=V(0, 1.75, 0)); o = bpy.context.object; o.scale = (1, 1, .28); bpy.ops.object.transform_apply(scale=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
for v in o.data.vertices: v.select = v.co.z < 1.749
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='VERT'); bpy.ops.object.mode_set(mode='OBJECT'); put(T, o, 'tank')
for k in range(5): ring(T, 'tank', .625, .018, 0, .7 + k * .25, 0, n=28)
cyl(T, 'tank', .19, .19, .1, 0, 1.92, 0, n=20); cyl(T, 'tank', .2, .2, .03, 0, 1.97, 0, n=20)
cyl(T, 'tank', .03, .03, .2, .66, .7, 0, axis='x', n=8); cyl(T, 'iron', .025, .025, .5, .76, .5, 0, n=8)
cyl(T, 'iron', .64, .64, .05, 0, .53, 0, n=28)
for (x, z) in ((-.45, -.45), (.45, -.45), (-.45, .45), (.45, .45)): box(T, 'iron', .05, .52, .05, x, .26, z)
for sx in (-1, 1):
    box(T, 'iron', .95, .04, .04, 0, .12, sx * .45); box(T, 'iron', .04, .04, .95, sx * .45, .12, 0)
    box(T, 'iron', .03, .03, .7, sx * .45, .3, 0, rx=.62)
# ---- cart: plank bed with raised rails, two spoked bicycle-type wheels, the push handles, a prop leg, a heap of fruit ----
C = 'cart'
box(C, 'wood', 1.7, .06, .9, 0, .78, 0, bevel=.006)
for sz in (-1, 1): box(C, 'wood2', 1.72, .12, .04, 0, .87, sz * .45)
for sx in (-1, 1): box(C, 'wood2', .04, .12, .92, sx * .86, .87, 0)
for sz in (-1, 1): box(C, 'wood2', 2.5, .05, .05, -.3, .72, sz * .38)          # frame rails running back into the handles
for sz in (-1, 1): cyl(C, 'iron', .02, .02, .18, -1.48, .74, sz * .38, axis='x', n=8)  # handle grips
box(C, 'iron', .05, .7, .05, .75, .4, 0)
cyl(C, 'iron', .02, .02, 1.05, 0, .34, 0, axis='z', n=8)                       # axle
for sz in (-1, 1):
    w = sz * .52
    ring(C, 'tyre', .32, .025, 0, .34, w, axis='z', n=28); ring(C, 'rim', .29, .01, 0, .34, w, axis='z', n=28)
    cyl(C, 'rim', .04, .04, .06, 0, .34, w, axis='z', n=10)
    for k in range(12):
        a = k * math.pi / 6; box(C, 'rim', .006, .29, .006, math.cos(a) * .145, .34 + math.sin(a) * .145, w, rz=math.pi / 2 - a, bevel=0)
for k in range(130):
    m = ('fruitA', 'fruitB', 'fruitC')[k % 3]
    x, z = random.uniform(-.75, .75), random.uniform(-.38, .38)
    hgt = .86 + .2 * (1 - (abs(x) / .8) ** 2) * (1 - (abs(z) / .42) ** 2) * random.uniform(.6, 1)
    ball(C, m, random.uniform(.045, .06), x, hgt, z)
for part, objs in P.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        for md in o.modifiers: bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.name = part; o.data.name = part; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    print(part, len(o.data.polygons))
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_apply=True, export_yup=True)
