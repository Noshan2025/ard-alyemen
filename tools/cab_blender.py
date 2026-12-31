# Driver cab interior (Land Cruiser 79 / Hilux style) in cab space: x right, y up, z forward; the driver sits at x .42.
import bpy, math, sys
from mathutils import Vector, Euler
bpy.ops.wm.read_factory_settings(use_empty=True)
def M(name, col, rough, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[((col >> s) & 255) / 255 for s in (16, 8, 0)], 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
DASH, PL, FAB, CHR, FACE, DK, VINYL = M("dash", 0x1d1b18, .8), M("plast", 0x2e2a25, .7), M("fab", 0x9a8f7c, .95), M("chrome", 0x9a9a95, .3, .9), M("face", 0xd9d2c0, .6), M("dark", 0x0c0c0c, .9), M("vinyl", 0x4a3f33, .6)
P = {"cab": [], "roof": [], "wheel": []}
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
from mathutils import Vector
C, R, W = 'cab', 'roof', 'wheel'
def prism(part, m, pts, x0, x1, bevel=.004):
    # a profile in the side view (z, y) pushed across the cab from x0 to x1
    me = bpy.data.meshes.new('p'); o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    bm = bmesh.new(); vs = [bm.verts.new(V(x0, y, z)) for (z, y) in pts]; f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=Vector(V(x1 - x0, 0, 0)), verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    bpy.context.view_layer.objects.active = o; return put(o, part, m, bevel)
def disc(part, m, r, x, y, z, n=24, tilt=0.0):
    bpy.ops.mesh.primitive_circle_add(vertices=n, radius=r, fill_type='NGON', location=V(x, y, z)); o = bpy.context.object
    o.rotation_euler = Euler((math.pi / 2 + tilt, 0, 0)); return put(o, part, m)
def strut(part, m, a, b, r=.016, n=8):
    a, b = Vector(V(*a)), Vector(V(*b)); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=d.length, location=(a + b) / 2); o = bpy.context.object
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return put(o, part, m)
# ---- dashboard: padded top raked to the glass, rounded lip, flat lower face ----
prism(C, PL, [(.78, 1.28), (.78, 1.5), (.74, 1.55), (.76, 1.6), (.82, 1.625), (1.08, 1.66), (1.08, 1.28)], -.84, .84, bevel=.012)
prism(C, DASH, [(.73, 1.3), (.73, 1.49), (.78, 1.49), (.78, 1.3)], -.84, .84)     # lower face
# instrument binnacle over the driver: a hood with the four dials under it
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.2, depth=.16, location=V(.42, 1.56, .78)); o = bpy.context.object; o.rotation_euler = Euler((math.pi / 2, 0, 0)); o.scale = (1, 1, .55)
bpy.ops.object.transform_apply(scale=True, rotation=True)
bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 1.56 - .005], context='VERTS'); bm.to_mesh(o.data); bm.free(); put(o, C, DASH)
box(C, DK, .38, .12, .02, .42, 1.6, .775, bevel=0)                               # cluster backing
for (x, y, r) in ((.335, 1.605, .052), (.505, 1.605, .052), (.42, 1.645, .022), (.42, 1.57, .022)):
    disc(C, FACE, r, x, y, .762); ring(C, CHR, r + .004, .004, x, y, .761)
    for k in range(9):
        a = -2.2 + k * 4.4 / 8; box(C, DK, .003, r * .22, .001, x + math.sin(a) * r * .8, y + math.cos(a) * r * .8, .7605, rz=-a, bevel=0)  # scale marks
# centre stack: two round vents, the radio, three heater knobs
for x in (-.13, .13): cyl(C, DK, .04, .04, .02, x, 1.545, .735, n=18); ring(C, CHR, .041, .004, x, 1.545, .726)
box(C, DK, .2, .055, .02, 0, 1.465, .728, bevel=.002); box(C, FACE, .07, .016, .002, -.04, 1.47, .717, bevel=0)
for x in (-.06, 0, .06): cyl(C, CHR, .014, .014, .02, x, 1.385, .725, n=10)
# glovebox lid and side vents
box(C, PL, .42, .12, .01, -.45, 1.4, .726, bevel=.003); box(C, CHR, .06, .012, .012, -.45, 1.44, .72, bevel=0)
for sx in (-1, 1): cyl(C, DK, .035, .035, .02, sx * .76, 1.55, .735, n=16)
# steering column with its shroud and the two stalks
hub = Vector((.42, 1.5, .6)); ax = Vector((0, -math.sin(.45), math.cos(.45)))
strut(C, PL, tuple(hub + ax * .05), tuple(hub + ax * .32), r=.045, n=12)
for sx in (-1, 1): strut(C, PL, tuple(hub + ax * .1 + Vector((sx * .04, 0, 0))), tuple(hub + ax * .1 + Vector((sx * .14, .02, -.02))), r=.008, n=6)
# windscreen frame: A-pillars, header, scuttle strip; the rear-view mirror
for sx in (-1, 1): strut(C, PL, (sx * .84, 1.63, 1.07), (sx * .8, 2.08, .8), r=.035, n=8)
box(C, PL, 1.66, .02, .05, 0, 1.66, 1.07, bevel=0)
box(C, PL, 1.66, .06, .05, 0, 2.09, .8)
strut(C, PL, (0, 2.08, .8), (0, 2.0, .76), r=.008); box(C, PL, .26, .07, .025, 0, 1.98, .755, bevel=.01); box(C, CHR, .23, .05, .002, 0, 1.98, .742, bevel=0)
# doors: card, armrest, pull handle, window crank, sill
for sx in (-1, 1):
    box(C, VINYL, .04, .46, 1.1, sx * .87, 1.4, .2, bevel=.01)
    box(C, PL, .08, .05, .34, sx * .83, 1.42, .18, bevel=.01)
    box(C, CHR, .015, .02, .08, sx * .845, 1.52, .5, bevel=0)
    cyl(C, PL, .03, .03, .015, sx * .845, 1.3, .38, axis='x', n=12); box(C, PL, .012, .012, .07, sx * .835, 1.3, .35, bevel=0)
    box(C, PL, .06, .04, 1.3, sx * .87, 1.645, .25, bevel=.008)
    box(C, PL, .06, .6, .07, sx * .86, 1.84, -.4)                               # B-pillar
# back wall below the rear window
box(C, VINYL, 1.76, .32, .04, 0, 1.5, -.44)
# floor: tunnel, the gear lever and the shorter transfer lever with their boots
box(C, DASH, .3, .12, .6, 0, 1.18, .42)
for (x, z, L, k) in ((.05, .42, .24, .032), (-.06, .32, .17, .025)):
    cyl(C, DK, .045, .02, .06, x, 1.26, z, axis='y', n=10)
    strut(C, CHR, (x, 1.26, z), (x, 1.26 + L, z - .08), r=.009)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=k, location=V(x, 1.26 + L, z - .08)); put(bpy.context.object, C, DASH)
# seats: shaped cushion and backrest with a headrest
for sx in (-1, 1):
    box(C, FAB, .5, .14, .52, sx * .42, 1.3, -.05, bevel=.04)
    box(C, FAB, .5, .62, .12, sx * .42, 1.66, -.34, rx=-.12, bevel=.04)
    box(C, FAB, .26, .16, .09, sx * .42, 2.06, -.39, bevel=.03)
# roof (closed cab only): liner, header over the back window, two sun visors folded up
box(R, FAB, 1.76, .03, 1.5, 0, 2.13, .32, bevel=0)
box(R, PL, 1.76, .06, .05, 0, 2.08, -.43)
for sx in (-1, 1): box(R, VINYL, .42, .02, .18, sx * .42, 2.1, .68, bevel=.008)
# ---- steering wheel (in its own plane, x right, y up; turns about z) ----
bpy.ops.mesh.primitive_torus_add(major_radius=.19, minor_radius=.019, major_segments=36, minor_segments=8, location=(0, 0, 0)); o = bpy.context.object
o.rotation_euler = Euler((math.pi / 2, 0, 0)); put(o, W, DASH)                     # torus lies in game XY
for deg in (95, -95, 150, -150):                                                # four spokes: two across, two down to the rim
    a = math.radians(deg); strut(W, PL, (math.sin(a) * .04, math.cos(a) * .04 - .01, 0), (math.sin(a) * .18, math.cos(a) * .18, 0), r=.013, n=8)
box(W, PL, .12, .09, .05, 0, -.01, .0, bevel=.02)                                # horn pad
box(W, FACE, .03, .012, .002, 0, -.01, -.027, bevel=0)
for part, objs in P.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        for md in o.modifiers: bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = part; o.data.name = part
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    print(part, len(o.data.polygons), 'faces')
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_apply=True, export_yup=True)
