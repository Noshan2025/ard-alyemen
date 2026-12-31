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
PARTS = {}; CUR = [KIND]
def V(x, y, z): return (x, -z, y)
def put(o, m, bevel=0.0):
    o.data.materials.append(m); PARTS.setdefault(CUR[0], []).append(o)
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
def strut(m, a, b, r=.01, n=10):
    a, b = Vector(V(*a)), Vector(V(*b)); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=d.length, location=(a + b) / 2); o = bpy.context.object
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return put(o, m)
def sph(m, r, x, y, z, half=False):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=10, radius=r, location=V(x, y, z)); o = bpy.context.object
    if half:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -1e-4], context='VERTS'); bm.to_mesh(o.data); bm.free()
    return put(o, m)

if KIND == 'kon':
    # Konkurs/Kornet as in the photos: the launch tube with black rubber end caps and clamp bands rides on top of the big sight and
    # guidance box; under the box the swivel post with the trigger handle and the forward handle, the tripod folded along the post
    KH, KT = M('khaki', 0x857c4c, .65), M('khaki_tube', 0x77703f, .6)
    yt = .17
    cyl(KT, .068, .068, 1.18, 0, yt, -.33, n=32)                                                   # launch tube
    for z, r in ((.27, .078), (-.93, .078)): cyl(RB, r, r, .045, 0, yt, z, n=32)                   # black rubber end caps
    cyl(BK, .06, .06, .004, 0, yt, .295, n=28); cyl(BK, .06, .06, .004, 0, yt, -.955, n=28)
    for z in (.12, -.18, -.62): ring(ST, .07, .005, 0, yt, z)                                     # clamp bands
    for z in (.12, -.18): box(ST, .012, .02, .02, .068, yt + .02, z, bevel=0)                      # band buckles
    box(KT, .1, .03, .16, 0, yt - .085, .0, bevel=.004)                                            # rear cradle under the tube
    box(KT, .05, .03, .06, 0, yt - .08, -.55, bevel=.004)                                          # front cable box
    box(BK, .1, .012, .14, 0, yt - .068, -.32, bevel=0)                                            # dark strip on top of the tube saddle
    # sight / guidance box
    box(KH, .14, .17, .42, 0, -.03, -.13, bevel=.012)
    for z in (-.02, -.2): box(KH, .145, .13, .002, 0, -.03, z, bevel=0)                            # panel seams
    box(KH, .006, .06, .08, .074, -.02, -.24, bevel=.003); box(ST, .008, .012, .02, .077, .0, -.26, bevel=0)   # side hatch and its latch
    box(KH, .006, .05, .1, .074, -.06, -.04, bevel=.003)
    box(BK, .11, .1, .004, 0, -.02, -.342, bevel=0); box(GL, .09, .08, .004, 0, -.02, -.345, bevel=0)  # front window
    box(KH, .12, .008, .1, 0, .06, -.4, rx=-.35, bevel=.002)                                       # flip-up front cover
    cyl(RB, .028, .03, .08, .0, -.0, .12, n=18); cyl(BK, .02, .02, .004, 0, -.0, .161, n=16)       # rubber eyepiece at the back
    cyl(KH, .03, .03, .04, 0, -.0, .09, n=18)
    cyl(BK, .018, .018, .02, -.08, -.02, -.1, axis='x', n=14)                                      # focus knob
    box(BK, .03, .05, .02, -.06, .085, -.0, bevel=.003)                                            # the blue-black display block between box and tube
    strut(ST, (-.07, -.05, .04), (-.05, .05, .0), r=.006)                                          # cable loop
    # swivel post, handles, folded tripod
    cyl(KH, .028, .028, .2, 0, -.215, -.15, axis='y', n=16)
    box(KH, .09, .05, .09, 0, -.13, -.15, bevel=.006)                                              # azimuth head
    prism(BK, [(.06, -.115), (.06, -.135), (.03, -.24), (-.02, -.24), (.0, -.135), (-.02, -.115)], -.022, .022, bevel=.006)   # trigger handle
    box(ST, .006, .03, .008, 0, -.14, -.03, rx=.3, bevel=0)
    strut(KH, (0, -.13, -.2), (0, -.19, -.33), r=.012); cyl(RB, .016, .016, .12, 0, -.19, -.35, axis='x', n=12)   # forward handle
    cyl(ST, .02, .02, .03, 0, -.31, -.15, axis='y', n=12)
    CUR[0] = 'kon_legs_f'                                                                          # tripod folded along the post, for carrying
    for a in (-.35, .35, 0):
        strut(KH, (0, -.3, -.15), (math.sin(a) * .05, -.62, -.15 + (.08 if a == 0 else -.03)), r=.011)
    CUR[0] = 'kon_legs_d'                                                                          # tripod spread on the ground (0.8 m below the post's foot)
    for (fx, fz) in ((0, -.62), (-.34, .12), (.34, .12)):
        strut(KH, (0, -.31, -.15), (fx, -.8, fz), r=.012); box(ST, .04, .012, .05, fx, -.8, fz, bevel=.002)
        strut(KH, (fx * .4, -.5, -.15 + (fz + .15) * .4), (0, -.42, -.15), r=.006)                 # leg braces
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
    # Glock 17 Gen 4 from the photos: millimetre profile (x from the back of the slide forwards, y up from the slide's underside)
    k = .00102; Z = lambda x: .015 - x * k; Y = lambda y: .0114 + y * k
    pr = lambda m, pts, w, bev=.0012, cx=0: prism(m, [(Z(x), Y(y)) for (x, y) in pts], cx - w / 2, cx + w / 2, bevel=bev)
    SLD, FRM, HOLE, STL = M('slide', 0x2c2d30, .38, .7), M('frame', 0x19191a, .78), M('hole', 0x050505, .9), M('pin', 0x8a8c90, .3, .9)
    # slide: square top, bevelled nose, rear serrations, ejection port with the barrel hood in it, the sights
    pr(SLD, [(0, 0), (0, 24), (2, 26), (179, 26), (186, 20), (186, 5), (183, 0)], .0255)
    for i in range(10): pr(HOLE, [(11 + i * 3, 3), (11 + i * 3, 23.5), (12.3 + i * 3, 23.5), (12.3 + i * 3, 3)], .0262, 0)   # rear serrations
    pr(HOLE, [(52, 25), (52, 26.6), (100, 26.6), (100, 25)], .013, 0, cx=.004)                 # ejection port opening
    pr(STL, [(54, 24.6), (54, 26.3), (98, 26.3), (98, 24.6)], .011, 0, cx=.004)                # barrel hood in the port
    cyl(HOLE, .0052, .0052, .004, 0, Y(12), Z(186) - .001, n=16)                                # the bore
    pr(FRM, [(3, 26), (3, 31), (5, 32), (12, 32), (13, 26)], .011, .0005)                       # rear sight
    pr(HOLE, [(4, 28), (4, 32.2), (12, 32.2), (12, 28)], .0035, 0)
    pr(FRM, [(162, 26), (163, 31), (167, 31), (168, 26)], .0035, .0003)                         # front sight
    box(CR, .0015, .0015, .001, 0, Y(29.5), Z(168) - .0006, bevel=0)
    # frame and grip, measured off the photo: dust cover and rail, the grip raked well back with finger grooves, the beavertail
    pr(FRM, [(-3, -6), (185, 0), (185, -11), (116, -11), (64, -19), (62, -24), (58, -36), (55, -44), (56, -52), (52, -60), (53, -68), (48, -77),
             (49, -85), (44, -94), (39, -105), (-17, -104), (-16, -90), (-11, -60), (-6, -30), (-9, -18), (-9, -11), (-3, -6)][1:] + [(3, 0)], .03, .002)
    for i in range(3): pr(HOLE, [(128 + i * 16, -7), (128 + i * 16, -11.2), (135 + i * 16, -11.2), (135 + i * 16, -7)], .0305, 0)   # rail slots
    pr(FRM, [(116, -11), (115, -36), (110, -36), (111, -13)], .016, .001)                       # trigger guard, squared front
    pr(FRM, [(115, -36), (111, -41), (86, -41), (68, -31), (62, -24), (66, -24), (84, -36), (110, -36)], .016, .001)
    pr(FRM, [(82, -13), (80, -25), (76, -32), (73, -31), (76, -24), (77, -13)], .006, .0005)     # trigger
    pr(HOLE, [(78, -15), (77.2, -24), (78.8, -24), (79.8, -15)], .0064, 0)                      # its safety blade
    pr(FRM, [(39, -104), (41, -112), (-19, -112), (-17, -104)], .032, .0015)                    # magazine base plate
    pr(FRM, [(92, -2), (92, 1.5), (101, 1.5), (101, -2)], .0015, 0, cx=-.0155)                  # slide stop on the left
    for sx in (-1, 1): pr(STL, [(53, -6), (53, -2), (60, -2), (60, -6)], .001, 0, cx=sx * .0155)    # takedown lever
    pr(FRM, [(55, -27), (55, -34), (61, -34), (61, -27)], .002, 0, cx=-.016)                     # magazine catch
    for (x, y) in ((88, -6), (78, -9)):
        for sx in (-1, 1): cyl(STL, .0016, .0016, .001, sx * .0152, Y(y), Z(x), axis='x', n=10)
    for r in range(9):                                                                           # grip texture
        y = -40 - r * 6.5; xb = -6 + (y + 30) * .167; xf = 58 + (y + 36) * .28; x = xb + 7
        while x < xf - 9:
            for sx in (-1, 1): box(HOLE, .0008, .0032, .0032, sx * .0151, Y(y), Z(x), bevel=0)
            x += 5.5
for name, P in PARTS.items():
    for o in P:
        bpy.context.view_layer.objects.active = o
        for md in o.modifiers: bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in P: o.select_set(True)
    bpy.context.view_layer.objects.active = P[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35)); print(name, len(o.data.polygons), 'faces')
if len(sys.argv) > 3 and sys.argv[-3] == 'deployed': bpy.data.objects['kon_legs_f'].hide_render = True
elif 'kon_legs_d' in bpy.data.objects: bpy.data.objects['kon_legs_d'].hide_render = True
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_apply=True, export_yup=True)
