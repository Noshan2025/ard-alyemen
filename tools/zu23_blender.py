# ZU-23-2 twin 23 mm AA gun for the technicals. Built in game axes (x right, y up, z forward) and converted to Blender's.
# Three parts, all with their origin on the trunnion point: 'base' (bolted to the truck bed), 'turret' (traverses), 'gun' (elevates).
import bpy, math, sys
from mathutils import Vector, Euler
bpy.ops.wm.read_factory_settings(use_empty=True)
def M(name, col, rough, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[((col >> s) & 255) / 255 for s in (16, 8, 0)], 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
OL, ST, DK, SEAT, GL = M('olive', 0x4c5235, .72, .15), M('steel', 0x1f2021, .42, .65), M('dark', 0x0c0c0c, .9), M('seat', 0x1e1d1a, .85), M('glass', 0x1d2a30, .08, .9)
P = {'base': [], 'turret': [], 'gun': []}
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
G, T, B = 'gun', 'turret', 'base'
# ---------------- gun: two 2A14 autocannons on the cradle ----------------
BY = .2
for sx in (-1, 1):
    x = sx * .17
    box(G, OL, .13, .2, 1.05, x, BY, .05)                                    # receiver
    box(G, OL, .145, .035, .8, x, BY + .1, .1)                               # top cover
    for k in (-.3, .05, .4): box(G, ST, .135, .01, .02, x, BY + .12, k)     # cover latches
    box(G, ST, .015, .06, .7, x - sx * .07, BY - .02, .05)                   # side rail (inner)
    cyl(G, ST, .045, .045, .12, x, BY, -.53)                                 # buffer at the back
    cyl(G, ST, .03, .03, .04, x, BY, -.6)
    cyl(G, OL, .062, .058, .3, x, BY, .725)                                  # barrel housing / recoil sleeve
    cyl(G, ST, .04, .031, 1.75, x, BY, 1.75)                                 # barrel
    for zz in (1.0, 1.55, 2.1): cyl(G, ST, .043, .043, .03, x, BY, zz)       # barrel bands
    box(G, ST, .018, .018, .2, x, BY + .085, 1.35); [box(G, ST, .015, .05, .015, x, BY + .06, 1.35 + k) for k in (-.085, .085)]  # carrying handle
    cyl(G, ST, .05, .054, .27, x, BY, 2.76)                                  # flash hider
    for zz in (2.68, 2.76, 2.84):
        for a in range(4):
            ang = a * math.pi / 2 + math.pi / 4
            box(G, DK, .016, .016, .05, x + math.cos(ang) * .05, BY + math.sin(ang) * .05, zz, bevel=0)
    cyl(G, DK, .036, .036, .01, x, BY, 2.896)                                # bore
    # 50-round box magazine on the outer side, with ribs, lid and feed throat
    ax = sx * .315
    box(G, OL, .15, .34, .56, ax, BY - .02, .02)
    box(G, OL, .16, .03, .58, ax, BY + .16, .02)
    for k in (-.18, .0, .18): box(G, OL, .158, .3, .02, ax, BY - .03, .02 + k)
    box(G, ST, .03, .05, .04, ax + sx * .08, BY + .1, .02)                   # latch
    box(G, OL, .09, .08, .2, sx * .235, BY + .06, .05)                       # feed throat
    box(G, DK, .07, .18, .1, x, BY - .17, .28, rx=-.35)                      # spent-case chute
box(G, OL, .2, .1, .95, 0, .1, .05)                                          # cradle between the guns
box(G, OL, .56, .06, .08, 0, .12, .52)                                       # front brace
box(G, OL, .56, .06, .08, 0, .08, -.4)                                       # rear brace
cyl(G, ST, .05, .05, 1.06, 0, 0, 0, axis='x')                                # trunnion axle
# ZAP-23 sight on the left: body on an arm out of the cradle, collimator head with its ring and glass
box(G, OL, .3, .05, .08, -.36, .24, -.1)
box(G, OL, .13, .22, .26, -.52, .36, -.12)
box(G, OL, .2, .17, .06, -.52, .52, .0)
ring(G, ST, .065, .012, -.52, .52, .035)
box(G, GL, .11, .11, .01, -.52, .52, .036, bevel=0)
cyl(G, ST, .035, .035, .08, -.52, .4, -.29)                                  # eyepiece
cyl(G, DK, .036, .036, .005, -.52, .4, -.332)
# ---------------- turret: upper carriage that traverses ----------------
cyl(T, OL, .62, .62, .07, 0, -.33, 0, axis='y', n=28)                        # turntable
for sx in (-1, 1):
    box(T, OL, .06, .44, .62, sx * .53, -.1, -.02)                           # cheek plates
    cyl(T, OL, .095, .095, .1, sx * .53, 0, 0, axis='x')                     # trunnion bearings
    # balancing spring housing, slanting up and forward along the outside of each cheek
    cyl(T, OL, .042, .04, .42, sx * .6, -.12, .2, rot=Euler((.3, 0, 0)))
    cyl(T, ST, .018, .018, .14, sx * .6, .13, .27, rot=Euler((.3, 0, 0)))
    sxs = sx * .74
    box(T, OL, .3, .05, .08, sx * .6, -.27, -.12)                            # seat arm
    cyl(T, ST, .025, .025, .26, sxs, -.18, -.12, axis='y', n=10)             # seat post
    box(T, SEAT, .34, .05, .3, sxs, -.05, -.12, bevel=.015)                  # seat pan
    box(T, SEAT, .3, .26, .04, sxs, .1, -.29, rx=-.2, bevel=.015)            # back rest
    box(T, ST, .05, .04, .5, sx * .66, -.4, .1, rx=.12)                      # footrest bar
    box(T, ST, .3, .03, .14, sxs, -.42, .38)                                 # footrest
box(T, OL, 1.0, .1, .12, 0, -.25, -.36)                                      # rear cross member
box(T, OL, 1.0, .08, .1, 0, -.27, .3)                                        # front cross member
# hand wheels for elevation and traverse in front of the left seat, and the firing pedal
for (x, y, z, ax) in ((-.6, .0, .22, 'z'), (-.66, -.16, .14, 'x')):
    ring(T, ST, .1, .011, x, y, z, ax)
    cyl(T, ST, .012, .012, .2, x, y, z, axis='y' if ax == 'z' else 'z', n=6)
    cyl(T, ST, .015, .015, .1, x + (.0 if ax == 'z' else -.05), y + (.08 if ax == 'z' else .08), z + (-.05 if ax == 'z' else 0), axis=ax, n=6)
box(T, ST, .08, .02, .14, -.7, -.36, .3, rx=-.3)
# ---------------- base: platform bolted to the bed and the pedestal ----------------
box(B, OL, 1.5, .06, 1.5, 0, -.9, 0)
cyl(B, OL, .3, .26, .52, 0, -.62, 0, axis='y', n=24)
cyl(B, ST, .5, .5, .05, 0, -.385, 0, axis='y', n=28)                         # race ring
for a in range(4):
    ang = a * math.pi / 2 + math.pi / 4
    box(B, OL, .04, .3, .4, math.cos(ang) * .38, -.75, math.sin(ang) * .38, ry=-ang + math.pi / 2)
for (x, z) in ((-.68, -.68), (.68, -.68), (-.68, .68), (.68, .68)): cyl(B, ST, .025, .025, .03, x, -.86, z, axis='y', n=8)
# ---------------- join each part and smooth by angle ----------------
for part, objs in P.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        for md in o.modifiers: bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = part; o.data.name = part
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    print(part, len(o.data.polygons), 'faces')
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_apply=True, export_yup=True)
