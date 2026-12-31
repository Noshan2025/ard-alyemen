# Konkurs (kon), Strela-2 (sam) and Glock 17 (pst) in view-model space: x right, y up, muzzle towards -z. Usage: atw.py -- <kind> out.glb
import bpy, bmesh, math, sys
from mathutils import Vector, Euler
bpy.ops.wm.read_factory_settings(use_empty=True)
KIND = sys.argv[-2]
def lin(c): c = c / 255; return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
def M(name, col, rough, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[lin((col >> s) & 255) for s in (16, 8, 0)], 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
OL, OLD, ST, BK, GL, RB, PO, SL, CR = (M('olive', 0x4c5434, .7), M('olive_dark', 0x353b24, .75), M('steel', 0x1d1e20, .4, .7), M('black', 0x161616, .8),
    M('glass', 0x1a3a4a, .08, .3), M('rubber', 0x101010, .9), M('poly', 0x202020, .75), M('slide', 0x2a2b2d, .35, .75), M('cream', 0xc9b98f, .6))
P = []
def V(x, y, z): return (x, -z, y)
def put(o, m, bevel=0.0):
    o.data.materials.append(m); P.append(o)
    if bevel: md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 1; md.limit_method = 'ANGLE'
    return o
def box(m, w, h, l, x, y, z, rx=0, ry=0, rz=0, bevel=.003):
    bpy.ops.mesh.primitive_cube_add(size=1, location=V(x, y, z)); o = bpy.context.object
    o.scale = (w, l, h); o.rotation_euler = Euler((rx, rz, -ry), 'XYZ'); bpy.ops.object.transform_apply(scale=True); return put(o, m, bevel)
def cyl(m, r1, r2, L, x, y, z, axis='z', n=20):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r2, depth=L, location=V(x, y, z)); o = bpy.context.object
    o.rotation_euler = {'z': Euler((-math.pi / 2, 0, 0)), 'x': Euler((0, math.pi / 2, 0)), 'y': Euler((0, 0, 0))}[axis]   # 'z': r1 at the rear (+z), r2 at the front
    return put(o, m)
def ring(m, R, r, x, y, z, axis='z'):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=24, minor_segments=6, location=V(x, y, z)); o = bpy.context.object
    o.rotation_euler = {'z': Euler((math.pi / 2, 0, 0)), 'x': Euler((0, math.pi / 2, 0)), 'y': Euler((0, 0, 0))}[axis]; return put(o, m)
def prism(m, pts, x0, x1, bevel=.002):
    me = bpy.data.meshes.new('p'); o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new(V(x0, y, z)) for (z, y) in pts])
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=Vector(V(x1 - x0, 0, 0)), verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return put(o, m, bevel)
def sph(m, r, x, y, z, half=False):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=r, location=V(x, y, z)); o = bpy.context.object
    if half:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -1e-4], context='VERTS'); bm.to_mesh(o.data); bm.free()
    return put(o, m)

if KIND == 'kon':
    # 9M113 transport-launch container: olive tube with ribbed bands, flared rear, front cap; the sight and thermal imager on the left, grip and trigger unit under it
    y0 = .02
    cyl(OL, .07, .07, 1.0, 0, y0, -.25, n=28)
    cyl(OLD, .082, .074, .07, 0, y0, .28, n=28); cyl(BK, .07, .07, .005, 0, y0, .318, n=28)   # rear end and its seal
    cyl(OLD, .074, .074, .05, 0, y0, -.77, n=28); cyl(BK, .066, .066, .004, 0, y0, -.797, n=28)
    for z in (.18, -.05, -.32, -.58): ring(OLD, .071, .006, 0, y0, z)
    for z in (.05, -.45): box(OLD, .03, .02, .05, 0, y0 + .075, z, bevel=.004)                   # carry lugs
    box(ST, .02, .14, .02, 0, y0 - .02, -.05, rz=0)                                                # cradle clamp
    box(OLD, .1, .12, .26, -.12, .06, -.02, bevel=.01)                                             # 9S451 sight body
    cyl(OLD, .045, .045, .08, -.12, .07, -.18, n=20); cyl(GL, .038, .038, .004, -.12, .07, -.222, n=20)  # objective with its glass
    cyl(RB, .03, .025, .06, -.12, .075, .14, n=16)                                                 # rubber eyecup
    box(BK, .09, .1, .16, -.12, .17, -.04, bevel=.008)                                             # 1PN65 thermal imager on top
    cyl(BK, .035, .035, .05, -.12, .17, -.14, n=16); cyl(GL, .03, .03, .004, -.12, .17, -.167, n=16)
    box(OLD, .015, .03, .04, -.06, .1, .02, bevel=.002)                                            # mount arm
    prism(BK, [(.06, -.05), (.06, -.07), (.03, -.2), (-.02, -.2), (.0, -.07), (-.02, -.05)], -.022, .022, bevel=.006)   # pistol grip
    box(ST, .006, .03, .008, 0, -.085, -.03, rx=.3, bevel=0)                                       # trigger
    prism(ST, [(.0, -.05), (-.07, -.05), (-.07, -.06), (-.06, -.11), (-.05, -.11), (-.06, -.06), (.0, -.06)], -.005, .005, bevel=0)  # guard
    box(OLD, .04, .04, .08, 0, -.04, .06, bevel=.005)
    box(OLD, .03, .03, .1, 0, -.16, -.35, bevel=.005); box(BK, .03, .1, .03, 0, -.11, -.35, bevel=.004)   # forward hand stop
    for i, z in enumerate((-.1, -.3, -.5)): box(CR, .002, .012, .1, .071, y0 + .02 * (i - 1), z, bevel=0)  # stencilled markings
elif KIND == 'sam':
    # 9K32 Strela-2M: olive launch tube with the seeker dome, the thermal battery ahead of the gripstock, the folding sight frame
    y0 = .02
    cyl(OL, .052, .052, 1.36, 0, y0, -.33, n=28)
    cyl(OLD, .062, .062, .07, 0, y0, -1.0, n=28); sph(GL, .048, 0, y0, -1.03, half=False)          # front ring and the seeker's glass
    cyl(OLD, .06, .066, .06, 0, y0, .38, n=28); cyl(BK, .052, .052, .004, 0, y0, .412, n=28)        # rear flare
    for z in (.2, -.1, -.45, -.8): ring(OLD, .053, .005, 0, y0, z)
    prism(OLD, [(.05, -.04), (.05, -.06), (.02, -.19), (-.03, -.19), (-.01, -.06), (-.03, -.04)], -.025, .025, bevel=.006)  # gripstock
    box(OLD, .05, .03, .16, 0, -.035, .0, bevel=.006)
    box(ST, .007, .03, .008, 0, -.07, -.04, rx=.3, bevel=0)
    prism(ST, [(.0, -.055), (-.075, -.055), (-.075, -.065), (-.06, -.12), (-.05, -.12), (-.065, -.065), (.0, -.065)], -.005, .005, bevel=0)
    cyl(OL, .03, .03, .2, 0, -.13, -.13, axis='y', n=16); cyl(BK, .032, .032, .02, 0, -.235, -.13, axis='y', n=16)   # thermal battery hanging under the tube
    box(OLD, .04, .03, .04, 0, -.03, -.13, bevel=.004)
    box(BK, .004, .08, .004, -.075, .1, -.55, bevel=0); box(BK, .004, .004, .06, -.075, .14, -.55, bevel=0)   # front sight frame
    ring(BK, .022, .003, -.075, .11, -.05); box(BK, .006, .05, .006, -.075, .07, -.05, bevel=0)              # rear sight ring on its post
    box(OLD, .03, .03, .08, -.05, .05, -.3, bevel=.004)                                                     # the IFF lead plate
    for i, z in enumerate((-.2, -.6)): box(CR, .002, .01, .14, .053, y0, z, bevel=0)
    box(OLD, .02, .015, .02, 0, y0 + .055, .1, bevel=.003); box(OLD, .02, .015, .02, 0, y0 + .055, -.7, bevel=.003)  # sling lugs
else:
    # Glock 17: slide with rear serrations, ejection port, polymer frame with rail, raked textured grip, trigger with safety blade, sights
    box(SL, .03, .032, .19, 0, .024, -.08, bevel=.003)
    for k in range(7): box(BK, .031, .024, .002, 0, .022, .0 - k * .006, bevel=0)              # rear serrations
    box(BK, .002, .014, .04, .0155, .028, -.06, bevel=0)
    cyl(BK, .0065, .0065, .006, 0, .024, -.176, n=12)                                           # muzzle
    prism(PO, [(.01, .008), (.01, -.01), (-.17, -.01), (-.17, .002), (-.15, .008)], -.013, .013, bevel=.002)   # frame
    box(PO, .022, .006, .05, 0, -.012, -.14, bevel=0)                                            # rail
    for k in range(3): box(BK, .023, .002, .004, 0, -.015, -.125 - k * .012, bevel=0)
    prism(PO, [(.025, -.005), (.03, -.04), (.04, -.1), (.033, -.112), (-.005, -.112), (-.008, -.1), (-.002, -.045), (-.01, -.012), (-.004, -.005)], -.012, .012, bevel=.003)  # grip
    box(BK, .025, .01, .038, 0, -.116, .016, rx=.2, bevel=.002)                                  # magazine base plate
    prism(PO, [(-.012, -.01), (-.06, -.01), (-.06, -.016), (-.05, -.035), (-.02, -.035), (-.012, -.03)], -.009, .009, bevel=.001)  # trigger guard
    box(BK, .005, .022, .005, 0, -.022, -.028, rx=.2, bevel=0)
    box(BK, .005, .006, .005, 0, .046, -.168, bevel=0); box(CR, .003, .003, .002, 0, .047, -.171, bevel=0)   # front sight and its dot
    for sx in (-1, 1): box(BK, .009, .009, .006, sx * .007, .044, .004, bevel=0)                # rear notch
for o in P:
    bpy.context.view_layer.objects.active = o
    for md in o.modifiers: bpy.ops.object.modifier_apply(modifier=md.name)
bpy.ops.object.select_all(action='DESELECT')
for o in P: o.select_set(True)
bpy.context.view_layer.objects.active = P[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = KIND; o.data.name = KIND
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35)); print(KIND, len(o.data.polygons), 'faces')
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_apply=True, export_yup=True)
