"""Outils de modélisation mécanique pour Blender (lancé en ligne de commande, sans interface).

Les pièces sont construites en millimètres, axe de l'organe = z, à partir de profils exacts :
  - revolution(profil (r, z) fermé) : bagues, moyeux, carters, avec leurs chanfreins et congés dans le profil ;
  - prisme(contours 2D, couches) : dentures, cames, croisillons (un contour extérieur et des trous), extrudés en z ; chaque
    couche peut rétrécir le contour (chanfrein d'entrée des dents) ;
  - percer / unir : booléens exacts de Blender (perçages, lamages, taraudages, six pans creux) ;
  - developpante : contour d'une roue à développante de cercle (dents extérieures, ou trou d'une couronne intérieure).
Arêtes vives au-delà de 30° : la normale y est coupée, ailleurs la surface est lissée (cylindres et congés ronds).
Exporté en GLB (Y en haut, mètres) par exporter() : un nœud par pièce, rangé sous des groupes (objets vides).
"""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector, geometry

TAU = 2 * math.pi
SC = bpy.context.scene


# ----- scène et matières -----
def scene_vide():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global SC
    SC = bpy.context.scene
    SC.unit_settings.system = 'METRIC'
    return SC


def srgb_lin(v):
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


MATS = {}


def matieres(table):
    """table : {nom: (« #rrggbb » sRGB, métal, rugosité, opacité)} (celle de interieurs_proceduraux.py)."""
    for nom, (c, m, r, a) in table.items():
        mat = bpy.data.materials.new(nom)
        mat.use_nodes = True
        b = mat.node_tree.nodes['Principled BSDF']
        rgb = [srgb_lin(int(c[i:i + 2], 16) / 255) for i in (1, 3, 5)]
        b.inputs['Base Color'].default_value = rgb + [1.0]
        b.inputs['Metallic'].default_value = m
        b.inputs['Roughness'].default_value = r
        if a < 1:
            b.inputs['Alpha'].default_value = a
            mat.blend_method = 'BLEND' if hasattr(mat, 'blend_method') else None
        MATS[nom] = mat


def groupe(nom, parent=None):
    o = bpy.data.objects.new(nom, None)
    SC.collection.objects.link(o)
    o.parent = parent
    return o


# ----- maillages -----
def lisser(me, angle=30.0):
    """Faces lissées, arêtes vives (angle entre faces > angle) coupées."""
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    lim = math.radians(angle)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        e.smooth = not (len(e.link_faces) != 2 or e.calc_face_angle(0.0) > lim)
    bm.to_mesh(me)
    bm.free()
    me.update()


def objet(nom, V, F, mat, parent=None, angle=30.0):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(int(i) for i in f) for f in F])
    me.update()
    lisser(me, angle)
    ob = bpy.data.objects.new(nom, me)
    SC.collection.objects.link(ob)
    ob.parent = parent
    if mat:
        me.materials.append(MATS[mat])
    return ob


def revolution(profil, n=96, a0=0.0):
    """Profil fermé [(r, z), ...] tourné autour de z. Rend (V, F)."""
    P = np.asarray(profil, float)
    if np.allclose(P[0], P[-1]):
        P = P[:-1]
    k = len(P)
    t = a0 + np.arange(n) * TAU / n
    V = np.stack([np.outer(np.cos(t), P[:, 0]), np.outer(np.sin(t), P[:, 0]), np.tile(P[:, 1], (n, 1))], -1).reshape(-1, 3)
    F = []
    for i in range(n):
        i2 = (i + 1) % n
        for j in range(k):
            j2 = (j + 1) % k
            F.append((i * k + j, i * k + j2, i2 * k + j2, i2 * k + j))
    return V, F


def prisme(contours, couches):
    """contours : [extérieur, trou, trou...] en (m × 2) ; couches : [(z, f)] du bas vers le haut, f(contours) -> contours (ou None).
    Rend (V, F) : bouchons en bas et en haut (triangulés), faces latérales entre couches."""
    nb = [len(c) for c in contours]
    tri = geometry.tessellate_polygon([[Vector((x, y, 0.0)) for x, y in c] for c in contours])
    V, F, base = [], [], []
    for z, f in couches:
        cs = f(contours) if f else contours
        base.append(len(V))
        for c in cs:
            V += [(x, y, z) for x, y in c]
    n = sum(nb)
    F += [tuple(base[0] + i for i in t[::-1]) for t in tri]
    F += [tuple(base[-1] + i for i in t) for t in tri]
    for L in range(len(couches) - 1):
        o0, o1, d = base[L], base[L + 1], 0
        for m in nb:
            for i in range(m):
                i2 = (i + 1) % m
                F.append((o0 + d + i, o0 + d + i2, o1 + d + i2, o1 + d + i))
            d += m
    return np.array(V), F


# Angles (radians) des essais de bouchon_verifie : le contour est tourné avant la triangulation, les indices restent les mêmes
ESSAIS_BOUCHON = (0.0, 0.3713, 1.1197, 2.0371, 2.9113, 4.4021)


def bouchon_verifie(contours):
    """Triangulation d'un bouchon (indices dans la concaténation des contours : extérieur, puis trous), vérifiée : chaque arête
    des contours dans un seul triangle, chaque arête intérieure dans deux, n + 2 (trous) − 2 triangles. tessellate_polygon
    (remplissage par balayage) se trompe parfois sur un contour très fin (denture de 5 000 points : un triangle posé deux fois sur
    une arête de pied) ; on refait alors l'essai sur le contour tourné. Rend (triangles, n° de l'essai, juste)."""
    nb = [len(c) for c in contours]
    attendu = sum(nb) + 2 * (len(contours) - 1) - 2
    bord, o = set(), 0
    for m in nb:
        bord |= {(min(o + i, o + (i + 1) % m), max(o + i, o + (i + 1) % m)) for i in range(m)}
        o += m
    tri = None
    for k, a in enumerate(ESSAIS_BOUCHON):
        ca, sa = math.cos(a), math.sin(a)
        tri = geometry.tessellate_polygon([[Vector((x * ca - y * sa, x * sa + y * ca, 0.0)) for x, y in c] for c in contours])
        if len(tri) != attendu:
            continue
        E = {}
        for t in tri:
            for u, v in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
                e = (min(u, v), max(u, v))
                E[e] = E.get(e, 0) + 1
        if all(E.get(e) == 1 for e in bord) and all(c == 2 for e, c in E.items() if e not in bord):
            return tri, k, True
    return tri, len(ESSAIS_BOUCHON) - 1, False


def prisme_verifie(contours, couches):
    """prisme() dont les bouchons sont triangulés par bouchon_verifie. Rend (V, F, essai, juste)."""
    nb = [len(c) for c in contours]
    tri, essai, juste = bouchon_verifie(contours)
    V, F, base = [], [], []
    for z, f in couches:
        cs = f(contours) if f else contours
        base.append(len(V))
        for c in cs:
            V += [(x, y, z) for x, y in c]
    F += [tuple(base[0] + i for i in t[::-1]) for t in tri]
    F += [tuple(base[-1] + i for i in t) for t in tri]
    for L in range(len(couches) - 1):
        o0, o1, d = base[L], base[L + 1], 0
        for m in nb:
            for i in range(m):
                i2 = (i + 1) % m
                F.append((o0 + d + i, o0 + d + i2, o1 + d + i2, o1 + d + i))
            d += m
    return np.array(V), F, essai, juste


def cylindre(r, z0, z1, n=32, x=0.0, y=0.0):
    V, F = revolution([(0, z0), (r, z0), (r, z1), (0, z1)], n)
    V[:, 0] += x
    V[:, 1] += y
    return V, F


def hexagone(s, z0, z1, x=0.0, y=0.0, a=0.0):
    """Prisme à six pans, s = cote sur plats."""
    R = s / math.sqrt(3)
    c = [(x + R * math.cos(a + k * TAU / 6), y + R * math.sin(a + k * TAU / 6)) for k in range(6)]
    return prisme([np.array(c)], [(z0, None), (z1, None)])


def fusion(*parts):
    V, F, o = [], [], 0
    for v, f in parts:
        V.append(np.asarray(v, float))
        F += [tuple(i + o for i in t) for t in f]
        o += len(v)
    return np.concatenate(V), F


def _booleen(ob, outils, op, solveur='EXACT'):
    V, F = fusion(*outils)
    c = objet('_outil', V, F, None, ob.parent)               # même repère que la pièce
    c.matrix_parent_inverse = ob.matrix_parent_inverse.copy()
    c.location, c.rotation_euler, c.scale = ob.location, ob.rotation_euler, ob.scale
    mod = ob.modifiers.new('b', 'BOOLEAN')
    mod.operation = op
    mod.solver = solveur
    mod.object = c
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.remove(mod)
    old = ob.data
    ob.data = me
    for m in old.materials:
        me.materials.append(m)
    bpy.data.meshes.remove(old)
    bpy.data.objects.remove(c, do_unlink=True)
    me.name = ob.name
    lisser(me)
    return ob


def percer(ob, *outils, solveur='EXACT'):
    return _booleen(ob, outils, 'DIFFERENCE', solveur)


def unir(ob, *outils):
    return _booleen(ob, outils, 'UNION')


def anneau_souple(r, t, a, rn):
    """Anneau mince à fibre neutre inextensible (rayon rn), ovalisé d'une amplitude radiale a au grand axe (θ = 0) : position (x, y)
    du point de matière au repos (r, t). Fibre neutre : w = a cos 2θ (radial), v = −(a/2) sin 2θ (tangentiel : sa longueur ne
    change pas, dv/dθ = −w) ; la section reste normale à la fibre et tourne de β = (v − dw/dθ) / rn = (3a / 2rn) sin 2θ.
    Un point à la distance r − rn de la fibre : radial r + w, tangentiel v + (r − rn) β. Même loi que l'atelier (meca.js, mecaOnde).
    Rend (x, y, β)."""
    c2, s2 = np.cos(2 * t), np.sin(2 * t)
    b = 1.5 * a / rn * s2
    R, s = r + a * c2, -0.5 * a * s2 + (r - rn) * b
    return R * np.cos(t) - s * np.sin(t), R * np.sin(t) + s * np.cos(t), b


def deformer(ob, d, rmin=0.0, rmax=None, poids=None, rn=None):
    """Ovalisation du générateur d'onde : r -> r + d cos 2θ (grand axe sur x), comme l'atelier (meca.js). poids(r, z) en option.
    rn (rayon de la fibre neutre) : anneau inextensible (anneau_souple), la matière glisse aussi le long de l'anneau et les sections
    tournent ; sans rn, déplacement purement radial (pièce rigide ovale : came, bague frettée sur la came)."""
    me = ob.data
    P = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', P)
    P = P.reshape(-1, 3)
    r = np.hypot(P[:, 0], P[:, 1])
    t = np.arctan2(P[:, 1], P[:, 0])
    w = np.ones(len(P)) if poids is None else poids(r, P[:, 2])
    if rmax is not None:
        w = w * np.clip((r - rmin) / max(rmax - rmin, 1e-9), 0, 1)
    if rn is None:
        r2 = r + d * w * np.cos(2 * t)
        P[:, 0], P[:, 1] = r2 * np.cos(t), r2 * np.sin(t)
    else:
        P[:, 0], P[:, 1], _ = anneau_souple(r, t, d * w, rn)
    me.vertices.foreach_set('co', P.ravel())
    me.update()


# ----- denture -----
def chaikin(P, n=1):
    for _ in range(n):
        Q = np.roll(P, -1, 0)
        P = np.stack([0.75 * P + 0.25 * Q, 0.25 * P + 0.75 * Q], 1).reshape(-1, 2)
    return P


def developpante(N, m, phase=0.0, add=1.0, ded=1.25, jeu=0.0, alpha=math.radians(20), deform=0.0, nf=4, adoucir=1):
    """Contour d'une roue à développante (N dents, module m), une dent centrée sur « phase ». Pour une couronne intérieure, c'est
    le contour du trou : ses « dents » sont les creux de la couronne (add et ded s'échangent, jeu négatif). deform : r + deform cos 2θ.
    adoucir : passes de Chaikin (arrondit pieds et sommets, comme le taillage)."""
    rp = m * N / 2
    rb = rp * math.cos(alpha)
    ra, rf = rp + add * m, rp - ded * m
    demi_p = (math.pi * m / 2 - jeu) / 2 / rp
    inv = lambda a: math.tan(a) - a
    pas = TAU / N
    demi = lambda r: min(0.48 * pas, max(0.0, demi_p + inv(alpha) - inv(math.acos(min(1.0, rb / max(r, rb))))))
    rayons = [rf] + list(np.linspace(max(rb, rf + 1e-3), ra, nf))
    pts = []
    for i in range(N):
        c = phase + i * pas
        fl = [(r, demi(r)) for r in rayons]
        pts += [(r, c - d) for r, d in fl]
        pts += [(ra, c + a) for a in np.linspace(-demi(ra), demi(ra), 4)[1:-1]]
        pts += [(r, c + d) for r, d in fl[::-1]]
        pts += [(rf, a) for a in np.linspace(c + demi(rf), c + pas - demi(rf), 4)[1:-1]]
    P = np.array([(r * math.cos(t), r * math.sin(t)) for r, t in pts])
    P = chaikin(P, adoucir)
    if deform:
        r, t = np.hypot(P[:, 0], P[:, 1]), np.arctan2(P[:, 1], P[:, 0])
        r = r + deform * np.cos(2 * t)
        P = np.c_[r * np.cos(t), r * np.sin(t)]
    return P


def cercle(r, n=180, d=0.0):
    t = np.arange(n) * TAU / n
    rr = r + d * np.cos(2 * t)
    return np.c_[rr * np.cos(t), rr * np.sin(t)]


def oriente(P, ccw=True):
    a = 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    return P if (a > 0) == ccw else P[::-1]


def chanfrein_radial(c, rin, rout, vers_axe=True):
    """Couche de chanfrein des dents : les points entre rin et rout (pied → sommet) reculent de c vers le pied."""
    def f(contours, c=c):
        out = []
        for P in contours:
            r, t = np.hypot(P[:, 0], P[:, 1]), np.arctan2(P[:, 1], P[:, 0])
            w = np.clip((r - rin) / (rout - rin), 0, 1) if vers_axe else np.clip((rout - r) / (rout - rin), 0, 1)
            r2 = r - c * w if vers_axe else r + c * w
            out.append(np.c_[r2 * np.cos(t), r2 * np.sin(t)])
        return out
    return f


# ----- export -----
def exporter(chemin, racine):
    """Même convention que interieurs_proceduraux.Asm : pièces en mm, axe z (meca.js les fait tourner autour de leur z local) ;
    le nœud racine porte la mise à l'échelle (mm → m) et le passage Z-haut → Y-haut (−90° autour de x)."""
    racine.rotation_euler = (-math.pi / 2, 0, 0)
    for o in SC.objects:
        o.select_set(o.type in ('MESH', 'EMPTY'))
    bpy.ops.export_scene.gltf(filepath=chemin, export_format='GLB', use_selection=True, export_yup=False, export_apply=True,
                              export_texcoords=False, export_normals=True, export_tangents=False, export_materials='EXPORT',
                              export_extras=False, export_animations=False, export_cameras=False, export_lights=False)
    racine.rotation_euler = (0, 0, 0)
