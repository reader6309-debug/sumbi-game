"""Build skinned characters for 숨비 in Blender (bpy).

Body: one continuous mesh from a skin-modifier skeleton + subdivision, so the torso,
limbs, hands and feet flow into each other (no capsule seams). Head: a shaped sphere
with jaw, cranium and flattened face; eyes, brows, nose, mouth and ears are real
geometry. Hair is built from tapered, flattened clumps like a stylised game character.
Clothing is painted onto the body by region and puffed out via the skin radii.

Everything is joined into one skinned mesh per character, weighted to a simple
humanoid armature, and exported as GLB. Animation is done procedurally in three.js.

Blender axes: +Z up, character faces -Y (glTF export turns this into +Z forward, +Y up).
"""
import math, sys
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'public/models'


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough=0.8, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1.0)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


def srgb(h):
    c = [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


# ------------------------------------------------------------------ skeleton
def joints(spec):
    """Animal Crossing proportions: the head is almost half the height, the body a
    short rounded bean, stubby legs, short arms that hang slightly out."""
    J = {
        'pelvis': (0, 0, 0.33), 'waist': (0, 0.0, 0.40), 'chest': (0, 0.0, 0.47), 'upchest': (0, 0.0, 0.535),
        'neck0': (0, 0.0, 0.585), 'neck1': (0, 0.0, 0.62),
        'hip.L': (0.068, 0, 0.29), 'knee.L': (0.07, -0.005, 0.17), 'ankle.L': (0.07, 0.005, 0.065),
        'ball.L': (0.072, -0.05, 0.035), 'toe.L': (0.072, -0.085, 0.035),
        'shoulder.L': (0.115, 0.0, 0.535), 'elbow.L': (0.185, 0.005, 0.455), 'wrist.L': (0.235, -0.005, 0.38),
        'palm.L': (0.25, -0.01, 0.345), 'finger.L': (0.256, -0.012, 0.315), 'thumb.L': (0.24, -0.04, 0.35),
    }
    for k in list(J):
        if k.endswith('.L'):
            x, y, z = J[k]
            J[k[:-2] + '.R'] = (-x, y, z)
    return {k: Vector(v) for k, v in J.items()}


EDGES = [('pelvis', 'waist'), ('waist', 'chest'), ('chest', 'upchest'), ('upchest', 'neck0'), ('neck0', 'neck1')]
for S in ('L', 'R'):
    EDGES += [('pelvis', f'hip.{S}'), (f'hip.{S}', f'knee.{S}'), (f'knee.{S}', f'ankle.{S}'), (f'ankle.{S}', f'ball.{S}'), (f'ball.{S}', f'toe.{S}'),
              ('upchest', f'shoulder.{S}'), (f'shoulder.{S}', f'elbow.{S}'), (f'elbow.{S}', f'wrist.{S}'), (f'wrist.{S}', f'palm.{S}'),
              (f'palm.{S}', f'finger.{S}'), (f'wrist.{S}', f'thumb.{S}')]


def body_mesh(spec, J):
    R = {  # (width x, depth y) skin radii
        'pelvis': (0.125, 0.105), 'waist': (0.118, 0.1), 'chest': (0.122, 0.1), 'upchest': (0.108, 0.09),
        'neck0': (0.05, 0.05), 'neck1': (0.048, 0.048),
        'hip': (0.058, 0.058), 'knee': (0.052, 0.052), 'ankle': (0.048, 0.05), 'ball': (0.052, 0.04), 'toe': (0.044, 0.034),
        'shoulder': (0.044, 0.044), 'elbow': (0.04, 0.04), 'wrist': (0.036, 0.036), 'palm': (0.045, 0.036),
        'finger': (0.036, 0.03), 'thumb': (0.018, 0.018),
    }
    for k, v in spec.get('radii', {}).items():
        R[k] = v
    used = {a for e in EDGES for a in e}
    names = [n for n in J if n in used]
    me = bpy.data.meshes.new('skel')
    me.from_pydata([J[n] for n in names], [(names.index(a), names.index(b)) for a, b in EDGES], [])
    ob = bpy.data.objects.new('skel', me)
    bpy.context.collection.objects.link(ob)
    sk = ob.modifiers.new('Skin', 'SKIN')
    sk.branch_smoothing = 0.6
    sk.use_smooth_shade = True
    for i, n in enumerate(names):
        key = n.split('.')[0]
        rx, ry = R[key]
        d = me.skin_vertices[0].data[i]
        d.radius = (rx, ry)
        d.use_root = (n == 'pelvis')
    sub = ob.modifiers.new('Sub', 'SUBSURF')
    sub.levels = 3
    dg = bpy.context.evaluated_depsgraph_get()
    m2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    return m2


# ------------------------------------------------------------------ head & face
def uv_sphere(bm, center, r, seg=40, rings=28, scale=(1, 1, 1)):
    ret = bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    vs = ret['verts']
    for v in vs:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) + Vector(center)
    return vs


def head_bm(spec, H):
    bm = bmesh.new()
    r = spec.get('head_r', 0.125)
    vs = uv_sphere(bm, (0, 0, 0), r, 56, 40)
    for v in vs:
        x, y, z = v.co
        x *= 1.08; y *= 1.0; z *= 1.0
        if z < 0:  # jaw narrows toward a soft chin
            t = min(1, -z / (r * 1.1))
            x *= 1 - 0.16 * t ** 1.8
            if y > 0: y *= 1 - 0.35 * t ** 1.4
        if y > 0: y *= 1.07; z += 0.01 * (y / r)  # rounder back of the skull
        if y < -0.06:  # flatter face plane
            y = -0.06 + (y + 0.06) * 0.85
        # cheeks
        if y < -0.02 and -0.06 < z < 0.0:
            x *= 1.03
        v.co = Vector((x, y, z)) + H
    return bm


def add_face(bm, head_bvh, H, spec, tag):
    """eyes, brows, nose, mouth, ears; returns list of (verts, material) to tag"""
    out = []
    def surf(x, z):
        hit = head_bvh.ray_cast(Vector((x, -0.5, z)) + Vector((0, 0, 0)), Vector((0, 1, 0)))
        return hit[0]
    ex, ez = spec.get('eye_x', 0.05), H.z + spec.get('eye_z', -0.006)
    for s in (1, -1):
        p = surf(s * ex, ez)
        if p is None: continue
        n = (p - H).normalized()
        # Animal-Crossing eye: a flat glossy black oval with two white glints
        ev = uv_sphere(bm, p + Vector((0, 0.0035, 0)), 1.0, 20, 14, (0.017, 0.006, 0.024))
        out.append((ev, 'pupil'))
        hv = uv_sphere(bm, p + Vector((s * -0.005, -0.0028, 0.008)), 1.0, 10, 8, (0.0055, 0.002, 0.0065))
        out.append((hv, 'eye_hi'))
        hv2 = uv_sphere(bm, p + Vector((s * 0.004, -0.0024, -0.009)), 1.0, 8, 6, (0.0028, 0.0015, 0.0028))
        out.append((hv2, 'eye_hi'))
        # brow
        bv = []
        for i in range(7):
            u = i / 6
            q = surf(s * (ex - 0.013 + u * 0.026), ez + 0.042 + 0.004 * math.sin(u * math.pi))
            if q is None: continue
            bv += uv_sphere(bm, q + Vector((0, 0.0, 0)), 1.0, 6, 4, (0.006, 0.002, 0.0032))
        out.append((bv, 'brow'))
        # ear
        ev = uv_sphere(bm, H + Vector((s * spec.get('head_r', 0.125) * 0.98, 0.012, -0.004)), 1.0, 14, 10, (0.01, 0.02, 0.026))
        out.append((ev, 'skin'))
        # blush
        q = surf(s * 0.07, ez - 0.03)
        if q is not None:
            cv = uv_sphere(bm, q + Vector((0, 0.0025, 0)), 1.0, 14, 10, (0.022, 0.003, 0.014))
            out.append((cv, 'blush'))
    # nose
    q = surf(0, ez - 0.026)
    if q is not None:
        nv = uv_sphere(bm, q + Vector((0, 0.002, 0)), 1.0, 12, 8, (0.008, 0.008, 0.007))
        out.append((nv, 'skin'))
    # mouth: a gentle smile made of small beads
    mv = []
    for i in range(9):
        u = i / 8 - 0.5
        q = surf(u * 0.024, ez - 0.05 + 0.006 * (u * 2) ** 2)
        if q is None: continue
        mv += uv_sphere(bm, q + Vector((0, 0.0005, 0)), 1.0, 6, 4, (0.0035, 0.0018, 0.0022))
    out.append((mv, 'mouth'))
    return out


def tube(bm, pts, r0, r1, flat=0.55, center=None, seg=10):
    """tapered, flattened tube along points (for hair clumps, straps, scarves)"""
    vs_all, rings = [], []
    n = len(pts)
    for i, p in enumerate(pts):
        t = i / (n - 1)
        d = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        out = (p - center).normalized() if center is not None else Vector((0, 0, 1))
        side = d.cross(out).normalized()
        up = side.cross(d).normalized()
        r = r0 + (r1 - r0) * (t ** 1.2)
        ring = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            v = bm.verts.new(p + side * math.cos(a) * r + up * math.sin(a) * r * flat)
            ring.append(v)
        rings.append(ring)
        vs_all += ring
    for i in range(n - 1):
        for k in range(seg):
            a, b = rings[i][k], rings[i][(k + 1) % seg]
            c, d = rings[i + 1][(k + 1) % seg], rings[i + 1][k]
            bm.faces.new((a, b, c, d))
    tip = bm.verts.new(pts[-1] + (pts[-1] - pts[-2]).normalized() * r1)
    for k in range(seg):
        bm.faces.new((rings[-1][k], rings[-1][(k + 1) % seg], tip))
    cap = bm.faces.new(list(reversed(rings[0])))
    return vs_all + [tip]


def bez(a, b, c, n=12):
    return [a * (1 - t) ** 2 + b * 2 * (1 - t) * t + c * t * t for t in (i / (n - 1) for i in range(n))]


def hair_player(bm, H, r):
    """chunky, smooth Animal-Crossing hair: a rounded shell plus soft sculpted lobes"""
    out = []
    shell = uv_sphere(bm, H + Vector((0, 0.012, 0.016)), 1.0, 48, 32, (r * 1.18, r * 1.12, r * 1.08))
    for v in shell:  # tuck the face area and the underside inside the skull: clean rounded hairline
        d = v.co - H
        face = d.y < -0.02 and d.z < 0.045 and abs(d.x) < r * 0.88
        if face or d.z < -0.075:
            v.co = H + d * 0.72
    out.append((shell, 'hair'))
    # side-swept fringe: three overlapping lobes, biggest on the right
    # each lobe is a flattened disc laid onto the forehead and tilted to follow it
    for x, z, sx, sz, rot in ((-0.06, 0.052, 0.055, 0.04, 0.35), (0.0, 0.06, 0.06, 0.045, 0.05), (0.065, 0.048, 0.065, 0.05, -0.4)):
        c0 = H + Vector((x, 0, z))
        dirn = Vector((x * 1.2, -1.0, z * 0.8)).normalized()
        c0 = H + dirn * r * 1.02 + Vector((0, 0, z * 0.2))
        vs = uv_sphere(bm, Vector((0, 0, 0)), 1.0, 22, 14, (sx, 0.016, sz))
        tilt = Matrix.Rotation(rot, 4, 'Y') @ Matrix.Rotation(-0.35, 4, 'X')
        face = dirn.to_track_quat('-Y', 'Z').to_matrix().to_4x4()
        for v in vs:
            v.co = c0 + (face @ tilt @ v.co.to_4d()).to_3d()
        out.append((vs, 'hair'))
    # sideburn lobes and a full back
    out.append((uv_sphere(bm, H + Vector((0, r * 0.55, -0.035)), 1.0, 24, 16, (r * 0.95, r * 0.6, r * 0.6)), 'hair'))
    # a single cowlick tuft
    top = H + Vector((0.02, 0.0, r * 1.06))
    out.append((tube(bm, bez(top, top + Vector((0.01, 0.02, 0.05)), top + Vector((0.03, 0.05, 0.04)), 8), 0.016, 0.004, 0.6, H), 'hair'))
    return out


def hood(bm, H, r):
    vs = uv_sphere(bm, H + Vector((0, 0.01, 0.006)), 1.0, 96, 64, (r * 1.1, r * 1.16, r * 1.16))
    # instead of cutting a hole (jagged edge), tuck the face area inside the skull:
    # the hood's lip then rolls smoothly inward around the face
    for v in vs:
        d = v.co - H
        e = (d.x / 0.088) ** 2 + ((d.z + 0.005) / 0.108) ** 2
        if d.y < 0 and e < 1.25:
            k = max(0.0, min(1.0, (1.25 - e) / 0.35))
            v.co = H + d * (1 - 0.3 * k)
    # the hood continues into the suit's neck: extend bottom verts down
    for v in vs:
        if v.co.z < H.z - r * 0.9:
            v.co.z -= 0.04
            v.co.x *= 0.85; v.co.y *= 0.85
    return [(vs, 'suit')]


def goggles(bm, H, r):
    out = []
    for s in (1, -1):
        c = H + Vector((s * 0.043, -r * 0.98, r * 0.6))
        out.append((uv_sphere(bm, c, 1.0, 20, 12, (0.032, 0.016, 0.03)), 'lens'))
        ring = []
        for k in range(12):
            a = 2 * math.pi * k / 12
            ring.append(c + Vector((math.cos(a) * 0.034, 0.003, math.sin(a) * 0.032)))
        out.append((tube(bm, ring + [ring[0]], 0.006, 0.006, 1.0, None, 6), 'rubber'))
    band = [H + Vector((math.cos(a) * r * 1.04, math.sin(a) * r * 1.09, r * 0.6 + 0.012 * math.sin(a))) for a in [math.pi * (0.0 + 2.0 * i / 30) for i in range(31)]]
    out.append((tube(bm, band, 0.009, 0.009, 0.5, None, 6), 'rubber'))
    return out


def knit_cap(bm, H, r):
    vs = uv_sphere(bm, H + Vector((0, 0.01, 0.025)), 1.0, 40, 24, (r * 1.12, r * 1.16, r * 1.08))
    bmesh.ops.delete(bm, geom=[v for v in vs if v.co.z < H.z + 0.03], context='VERTS')
    vs = [v for v in vs if v.is_valid]
    # rib texture: ripple the surface
    for v in vs:
        d = v.co - H
        a = math.atan2(d.y, d.x)
        v.co += d.normalized() * 0.003 * math.sin(a * 36)
    cuff = [H + Vector((math.cos(a) * r * 1.1, math.sin(a) * r * 1.15 + 0.008, 0.035)) for a in [2 * math.pi * i / 40 for i in range(41)]]
    return [(vs, 'cap'), (tube(bm, cuff, 0.02, 0.02, 1.0, None, 8), 'cap')]


# ------------------------------------------------------------------ character assembly
BONES = [  # name, head joint, tail joint, parent
    ('hips', 'pelvis', 'waist', None), ('spine', 'waist', 'chest', 'hips'), ('chest', 'chest', 'upchest', 'spine'),
    ('neck', 'neck0', 'neck1', 'chest'), ('head', 'neck1', 'headtop', 'neck'),
]
for S in ('L', 'R'):
    BONES += [(f'upperarm.{S}', f'shoulder.{S}', f'elbow.{S}', 'chest'), (f'forearm.{S}', f'elbow.{S}', f'wrist.{S}', f'upperarm.{S}'),
              (f'hand.{S}', f'wrist.{S}', f'finger.{S}', f'forearm.{S}'),
              (f'thigh.{S}', f'hip.{S}', f'knee.{S}', 'hips'), (f'shin.{S}', f'knee.{S}', f'ankle.{S}', f'thigh.{S}'),
              (f'foot.{S}', f'ankle.{S}', f'toe.{S}', f'shin.{S}')]


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length, t


def build(spec):
    reset()
    J = joints(spec)
    H = J['neck1'] + Vector((0, -0.004, spec.get('head_r', 0.125) * 0.55))
    J['headtop'] = H + Vector((0, 0, 0.14))
    B, K = spec.get('B', 1.0), spec.get('K', 1.9)  # body scale, head scale

    # materials
    M = {k: mat(k, srgb(c), r, mt) for k, (c, r, mt) in spec['mats'].items()}
    M.update({
        'skin': mat('skin', srgb(spec['skin']), 0.62), 'eye_white': mat('eye_white', srgb(0xf7f4ee), 0.25),
        'iris': mat('iris', srgb(spec.get('iris', 0x4a2e1e)), 0.3), 'pupil': mat(spec.get('eye_mat', 'pupil'), srgb(spec.get('eye', 0x120c0a)), 0.2),
        'eye_hi': mat('eye_hi', srgb(0xffffff), 0.1), 'lash': mat('lash', srgb(0x1a1310), 0.6),
        'brow': mat('brow', srgb(spec.get('brow', 0x2a1d16)), 0.8), 'mouth': mat('mouth', srgb(0x8a3a34), 0.6),
        'blush': mat('blush', srgb(spec.get('blush', 0xe8907e)), 0.8),
    })
    names = list(M)

    # ---- body: paint clothing zones on faces
    bme = body_mesh(spec, J)
    bm = bmesh.new(); bm.from_mesh(bme)
    zone = spec['zone']
    part = bm.verts.layers.int.new('part')  # 0 body (skinned), 1 head (rigid)
    for f in bm.faces:
        c = f.calc_center_median()
        zn = zone(c, J)
        f.material_index = names.index(spec.get('rename', {}).get(zn, zn))
        f.smooth = True

    # ---- head and attachments
    hb = head_bm(spec, H)
    tmp = bpy.data.meshes.new('h'); hb.to_mesh(tmp)
    bvh = BVHTree.FromBMesh(hb)
    hb.free()
    hv = bm.verts.new
    # copy head mesh into main bmesh
    off = len(bm.verts)
    nf0 = len(bm.faces)
    bm.from_mesh(tmp)
    bm.verts.index_update(); bm.faces.index_update()
    bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    head_faces = [bm.faces[i] for i in range(nf0, len(bm.faces))]
    for f in head_faces:
        f.material_index = names.index('skin'); f.smooth = True
        for v in f.verts: v[part] = 1
    pieces = add_face(bm, bvh, H, spec, None)
    for extra in spec.get('extras', []):
        pieces += extra(bm, H, spec.get('head_r', 0.125), J)
    for vs, mname in pieces:
        idx = names.index(spec.get('rename', {}).get(mname, mname))
        vset = set(vs)
        for v in vs:
            if not v.is_valid: continue
            v[part] = 0 if mname in ('scarf', 'pack', 'pack2', 'strap', 'lead', 'collar') or (mname == 'rubber' and v.co.z < H.z - 0.2) else 1
            for f in v.link_faces:
                if all(u in vset for u in f.verts):
                    f.material_index = idx; f.smooth = True
    # attachments flagged to a body bone (backpack, belt) via spec
    bm.normal_update()

    me = bpy.data.meshes.new(spec['name'])
    bm.to_mesh(me)
    bm.free()
    for m in M.values(): me.materials.append(m)
    ob = bpy.data.objects.new(spec['name'], me)
    bpy.context.collection.objects.link(ob)

    # ---- armature
    arm = bpy.data.armatures.new('rig')
    ao = bpy.data.objects.new('rig', arm)
    bpy.context.collection.objects.link(ao)
    bpy.context.view_layer.objects.active = ao
    ao.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for n, h, t, p in BONES:
        b = arm.edit_bones.new(n)
        b.head = J[h]; b.tail = J[t]
        if p: b.parent = eb[p]; b.use_connect = False
        eb[n] = b
    bpy.ops.object.mode_set(mode='OBJECT')

    # ---- weights: smooth falloff to nearby bone segments, same side only
    groups = {n: ob.vertex_groups.new(name=n) for n, *_ in BONES}
    segs = [(n, J[h], J[t]) for n, h, t, _ in BONES]
    pl = me.attributes['part'].data if 'part' in me.attributes else None
    rigid = spec.get('rigid', {})  # region fn -> bone
    for v in me.vertices:
        p = v.co
        if pl is not None and pl[v.index].value == 1:
            groups['head'].add([v.index], 1.0, 'REPLACE'); continue
        rb = None
        for fn, bone in rigid.items():
            if fn(p, J): rb = bone; break
        if rb:
            groups[rb].add([v.index], 1.0, 'REPLACE'); continue
        ws = []
        for n, a, b in segs:
            if n == 'head': continue
            if n.endswith('.L') and p.x < -0.02: continue
            if n.endswith('.R') and p.x > 0.02: continue
            d, t = seg_dist(p, a, b)
            # arms only influence verts that are actually on the arm
            if n.startswith('upperarm') and abs(p.x) < 0.085: continue
            if n.startswith('thigh') and p.z > J['waist'].z: continue
            w = math.exp(-(d / 0.055) ** 2)
            ws.append((w, n))
        ws.sort(reverse=True)
        ws = ws[:3]
        tot = sum(w for w, _ in ws) or 1
        for w, n in ws:
            if w / tot > 0.02:
                groups[n].add([v.index], w / tot, 'REPLACE')
    # final proportions: shrink the body, enlarge the head about its neck joint
    n1 = J['neck1']
    for v in me.vertices:
        if pl is not None and pl[v.index].value == 1:
            v.co = n1 * B + (v.co - n1) * K
        else:
            v.co = v.co * B
    bpy.context.view_layer.objects.active = ao
    bpy.ops.object.mode_set(mode='EDIT')
    for b in arm.edit_bones:
        if b.name == 'head':
            b.head = n1 * B; b.tail = n1 * B + (J['headtop'] - n1) * K
        else:
            b.head = b.head * B; b.tail = b.tail * B
    bpy.ops.object.mode_set(mode='OBJECT')
    mod = ob.modifiers.new('Armature', 'ARMATURE'); mod.object = ao
    ob.parent = ao

    bpy.ops.object.select_all(action='DESELECT')
    ao.select_set(True); ob.select_set(True)
    path = f"{OUT}/char_{spec['name']}.glb"
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_skins=True,
                              export_animations=False, export_yup=True, export_apply=False)
    print('exported', path, len(me.vertices), 'verts')


# ------------------------------------------------------------------ the cast
def proj(p, a, b):
    ab = b - a
    return (p - a).dot(ab) / ab.length_squared


def zone_player(c, J):
    for S in ('L', 'R'):
        if proj(c, J[f'elbow.{S}'], J[f'wrist.{S}']) > 1.02 and (c.x > 0) == (S == 'L') and (c - J[f'palm.{S}']).length < 0.075: return 'skin'
    if c.z > J['neck0'].z: return 'skin'
    if c.z < J['ankle.L'].z + 0.03:
        return 'sole' if c.z < 0.035 else 'shoe'
    if c.z < J['pelvis'].z - 0.07: return 'pants'
    return 'jacket'


def zone_haenyeo(c, J):
    for S in ('L', 'R'):
        if proj(c, J[f'elbow.{S}'], J[f'wrist.{S}']) > 1.04 and (c.x > 0) == (S == 'L') and (c - J[f'palm.{S}']).length < 0.075: return 'skin'
    return 'suit'


def zone_samchon(c, J):
    for S in ('L', 'R'):
        if proj(c, J[f'elbow.{S}'], J[f'wrist.{S}']) > 1.0 and (c.x > 0) == (S == 'L') and (c - J[f'palm.{S}']).length < 0.075: return 'skin'
    if c.z > J['neck0'].z: return 'skin'
    if c.z < J['ankle.L'].z + 0.03: return 'shoe'
    if c.z < J['pelvis'].z - 0.06: return 'pants'
    # wrap collar of the jeogori
    return 'galot'


def scarf(bm, H, r, J):
    n0 = J['neck0'] + Vector((0, 0, 0.02))
    ring = [n0 + Vector((math.cos(a) * 0.065, math.sin(a) * 0.06, 0.006 * math.sin(a * 2))) for a in [2 * math.pi * i / 24 for i in range(25)]]
    tail = bez(n0 + Vector((0.035, -0.06, -0.01)), n0 + Vector((0.055, -0.1, -0.06)), n0 + Vector((0.05, -0.105, -0.15)), 10)
    return [(tube(bm, ring, 0.03, 0.03, 0.8, None, 12), 'scarf'), (tube(bm, tail, 0.03, 0.026, 0.4, None, 10), 'scarf')]


def backpack(bm, H, r, J):
    c = J['chest'] + Vector((0, 0.135, 0.01))
    vs = uv_sphere(bm, c, 1.0, 20, 14, (0.095, 0.045, 0.1))
    for v in vs:  # squarer
        d = v.co - c
        v.co = c + Vector((math.copysign(abs(d.x / 0.095) ** 0.6 * 0.095, d.x), d.y, math.copysign(abs(d.z / 0.1) ** 0.7 * 0.1, d.z)))
    flap = uv_sphere(bm, c + Vector((0, 0.02, 0.06)), 1.0, 16, 10, (0.09, 0.035, 0.045))
    straps = []
    for s in (1, -1):
        pts = bez(J['upchest'] + Vector((s * 0.06, 0.09, 0.02)), J['upchest'] + Vector((s * 0.085, -0.06, 0.02)), J['chest'] + Vector((s * 0.08, -0.105, -0.07)), 10)
        straps.append((tube(bm, pts, 0.01, 0.01, 0.35, None, 6), 'strap'))
    return [(vs, 'pack'), (flap, 'pack2')] + straps


def weight_belt(bm, H, r, J):
    w = J['waist'] + Vector((0, 0, -0.02))
    ring = [w + Vector((math.cos(a) * 0.122, math.sin(a) * 0.104, 0)) for a in [2 * math.pi * i / 30 for i in range(31)]]
    out = [(tube(bm, ring, 0.011, 0.011, 0.8, None, 6), 'rubber')]
    for a in (-2.2, -1.2, -0.3, 0.6, 1.5, 2.6):
        p = w + Vector((math.cos(a) * 0.125, math.sin(a) * 0.108, 0))
        out.append((uv_sphere(bm, p, 1.0, 10, 6, (0.02, 0.015, 0.017)), 'lead'))
    return out


def tie_cord(bm, H, r, J):
    p = J['chest'] + Vector((0.035, -0.1, 0.03))
    return [(tube(bm, bez(p, p + Vector((0.012, -0.012, -0.05)), p + Vector((0.02, -0.006, -0.11)), 8), 0.008, 0.006, 0.4, None, 6), 'collar')]


rigid_pack = {lambda p, J: p.y > 0.11 and p.z > J['pelvis'].z: 'chest'}

# ------------------------------------------------------------------ one base body, many outfits
# Every character (player, villagers, haenyeo, monsters, spirits) shares the same body,
# head and face. Only the outfit changes: which material each body region wears,
# accessories, colours and patterns. Pattern names after '#' are drawn by the game's shader
# (stripe, wave, dots, veins, quilt), with the second colour after ':'.

def outfit_zone(o):
    def z(c, J):
        for S in ('L', 'R'):
            if proj(c, J[f'elbow.{S}'], J[f'wrist.{S}']) > 1.02 and (c.x > 0) == (S == 'L') and (c - J[f'palm.{S}']).length < 0.075:
                return o.get('hands', 'skin')
        if c.z > J['neck0'].z: return o.get('neck', 'skin')
        if c.z < J['ankle.L'].z + 0.03: return o.get('shoe', 'skin')
        if o.get('shorts') and c.z < J['knee.L'].z + 0.02: return o.get('legs', 'skin')
        if c.z < J['pelvis'].z - 0.06: return o.get('bottom', o['top'])
        if o.get('belt') and abs(c.z - J['waist'].z) < 0.018: return o['belt']
        return o['top']
    return z


def headscarf(bm, H, r, J):
    """물수건: the white cloth older haenyeo tied over the hair"""
    vs = uv_sphere(bm, H + Vector((0, 0.01, 0.015)), 1.0, 40, 26, (r * 1.15, r * 1.12, r * 1.1))
    for v in vs:
        d = v.co - H
        if (d.y < -0.01 and d.z < 0.05 and abs(d.x) < r * 0.9) or d.z < -0.06:
            v.co = H + d * 0.72
    knot = uv_sphere(bm, H + Vector((0, r * 1.1, 0.02)), 1.0, 12, 8, (0.035, 0.03, 0.03))
    tails = [tube(bm, bez(H + Vector((s * 0.02, r * 1.12, 0.0)), H + Vector((s * 0.05, r * 1.25, -0.05)), H + Vector((s * 0.06, r * 1.2, -0.11)), 8), 0.018, 0.012, 0.35, None, 8) for s in (1, -1)]
    return [(vs, 'scarf_w'), (knot, 'scarf_w')] + [(t, 'scarf_w') for t in tails]


def old_goggles(bm, H, r, J):
    """족세눈: the small round twin goggles of the older generation"""
    out = []
    for s in (1, -1):
        c = H + Vector((s * 0.04, -r * 1.0, r * 0.55))
        out.append((uv_sphere(bm, c, 1.0, 16, 10, (0.024, 0.012, 0.022)), 'lens'))
        ring = [c + Vector((math.cos(a) * 0.026, 0.002, math.sin(a) * 0.024)) for a in [2 * math.pi * k / 12 for k in range(13)]]
        out.append((tube(bm, ring, 0.005, 0.005, 1.0, None, 6), 'brass'))
    return out


def horns(bm, H, r, J):
    out = []
    for s in (1, -1):
        base = H + Vector((s * 0.05, -0.01, r * 0.95))
        pts = bez(base, base + Vector((s * 0.03, 0.0, 0.05)), base + Vector((s * 0.06, 0.02, 0.07)), 8)
        out.append((tube(bm, pts, 0.02, 0.003, 1.0, None, 10), 'horn'))
    return out


def kelp_hair(bm, H, r, J):
    """검은 숨에 물든 잡귀: strands of dark kelp hanging from the head"""
    out = []
    for i in range(9):
        a = math.pi * (0.15 + 0.7 * i / 8) + math.pi
        p0 = H + Vector((math.cos(a) * r * 0.9, -math.sin(a) * r * 0.7 + 0.02, r * 0.75))
        out.append((tube(bm, bez(p0, p0 + Vector((math.cos(a) * 0.04, 0.03, -0.06)), p0 + Vector((math.cos(a) * 0.05, 0.05, -0.2 - 0.03 * (i % 3))), 10), 0.016, 0.005, 0.4, None, 6), 'kelp'))
    return out


def camellia_crown(bm, H, r, J):
    out = []
    for i in range(7):
        a = math.pi * (0.2 + 0.6 * i / 6)
        p = H + Vector((math.cos(a) * r * 0.95, -math.sin(a) * r * 0.35, r * 0.82 + 0.01 * math.sin(a * 3)))
        out.append((uv_sphere(bm, p, 1.0, 10, 8, (0.022, 0.022, 0.016)), 'petal'))
        out.append((uv_sphere(bm, p + Vector((0, -0.006, 0.01)), 1.0, 6, 4, (0.007, 0.007, 0.006)), 'stamen'))
    return out


hood_x = lambda bm, H, r, J: hood(bm, H, r)
goggles_x = lambda bm, H, r, J: goggles(bm, H, r)
hair_x = lambda bm, H, r, J: hair_player(bm, H, r)

SUIT = {'top': 'suit', 'bottom': 'suit', 'shoe': 'suit', 'neck': 'suit', 'hands': 'skin', 'belt': 'suit'}
CAST = [
    dict(name='player', skin=0xf0c7a6, zone=outfit_zone({'top': 'jacket#quilt:1b2640', 'bottom': 'pants', 'shoe': 'shoe'}),
         radii={'chest': (0.14, 0.115), 'upchest': (0.125, 0.105), 'waist': (0.135, 0.112), 'shoulder': (0.052, 0.052), 'elbow': (0.048, 0.048), 'wrist': (0.044, 0.044)},
         mats={'jacket#quilt:1b2640': (0x26344f, 0.78, 0), 'pants': (0x3c4a63, 0.9, 0), 'shoe': (0xe9e6de, 0.6, 0),
               'hair': (0x2a1d16, 0.55, 0), 'scarf': (0xd8a237, 0.9, 0), 'pack': (0x8a3c2c, 0.75, 0), 'pack2': (0x6e2e22, 0.75, 0), 'strap': (0x2a2522, 0.7, 0)},
         extras=[hair_x, scarf, backpack], rigid=rigid_pack),
    # --- haenyeo: same body; suit colour, trim pattern and gear differ
    dict(name='haenyeo', skin=0xc38c69, brow=0x6a625c, zone=outfit_zone(SUIT),
         mats={'suit': (0x1d1f23, 0.55, 0), 'lens': (0xa9d6e2, 0.08, 0.2), 'rubber': (0x2b2b2e, 0.5, 0), 'lead': (0x7d7f86, 0.35, 0.7)},
         extras=[hood_x, goggles_x, weight_belt]),
    dict(name='haenyeo_sang', skin=0xcf9a74, brow=0x2a1d16, zone=outfit_zone(SUIT),
         mats={'suit#stripe:e8742c': (0x22304a, 0.55, 0), 'lens': (0xa9d6e2, 0.08, 0.2), 'rubber': (0x2b2b2e, 0.5, 0), 'lead': (0x7d7f86, 0.35, 0.7)},
         extras=[hood_x, goggles_x, weight_belt], rename={'suit': 'suit#stripe:e8742c'}),
    dict(name='haenyeo_wave', skin=0xc89470, brow=0x4a3d35, zone=outfit_zone(SUIT),
         mats={'suit#wave:3fb3a8': (0x1c2a2e, 0.55, 0), 'lens': (0xa9d6e2, 0.08, 0.2), 'rubber': (0x2b2b2e, 0.5, 0), 'lead': (0x7d7f86, 0.35, 0.7)},
         extras=[hood_x, goggles_x, weight_belt], rename={'suit': 'suit#wave:3fb3a8'}),
    # 1950s-60s 물옷: white cotton 물소중이 (shorts) and 물적삼, 물수건 on the head, 족세눈
    dict(name='haenyeo_old', skin=0xb98262, brow=0x8a8078, zone=outfit_zone({'top': 'cotton', 'bottom': 'cotton', 'shoe': 'skin', 'shorts': True}),
         mats={'cotton#dots:d9d2c2': (0xf1ece0, 0.95, 0), 'scarf_w': (0xf4f0e6, 0.95, 0), 'lens': (0xa9d6e2, 0.08, 0.2), 'brass': (0xb8933e, 0.4, 0.7)},
         extras=[headscarf, old_goggles], rename={'cotton': 'cotton#dots:d9d2c2'}),
    dict(name='samchon', skin=0xc6906a, brow=0x3d3530, zone=outfit_zone({'top': 'galot', 'bottom': 'pants', 'shoe': 'shoe'}),
         radii={'waist': (0.13, 0.115), 'pelvis': (0.132, 0.11)},
         mats={'galot': (0xa9632f, 0.95, 0), 'pants': (0x8c5428, 0.95, 0), 'collar': (0x7a4720, 0.95, 0), 'shoe': (0x2a2420, 0.7, 0), 'cap': (0x3c4a5d, 0.95, 0)},
         extras=[lambda bm, H, r, J: knit_cap(bm, H, r), tie_cord]),
    # --- monsters and spirits wear the same body too
    dict(name='japgwi', skin=0x2c2438, brow=0x120d18, eye=0xff6a3a, eye_mat='eye_glow', blush=0x5a2a5a,
         zone=outfit_zone({'top': 'blight#veins:9b5cff', 'bottom': 'blight#veins:9b5cff', 'shoe': 'blight#veins:9b5cff', 'hands': 'skin', 'neck': 'skin'}),
         mats={'blight#veins:9b5cff': (0x1a1622, 0.6, 0), 'horn': (0x3b3330, 0.5, 0), 'kelp': (0x2a3320, 0.45, 0)},
         extras=[horns, kelp_hair]),
    dict(name='jeongryeong', skin=0xeaf6f2, brow=0x9fc9c2, eye=0x1d5a63, blush=0x9fe0d6,
         zone=outfit_zone({'top': 'robe#wave:bfeee6', 'bottom': 'robe#wave:bfeee6', 'shoe': 'skin'}),
         mats={'robe#wave:bfeee6': (0xf6fbf8, 0.7, 0), 'petal': (0xc4142a, 0.55, 0), 'stamen': (0xf2c33a, 0.5, 0)},
         extras=[camellia_crown]),
]

for spec in CAST:
    build(spec)
