"""Fabrique le modèle 3D de la page moteur-asynchrone (moteur.bin), avec Blender 4.5 :

    blender -b --factory-startup --python annexes/wiki/source/modeles/moteur-asynchrone/fabriquer.py -- [--glb <dossier>] [--apercu <dossier>]

Extérieur (carcasse à ailettes, pattes, boîte à bornes, flasque, capot, pales du ventilateur, vis) : « Electric Motor (high poly) » par Scarecrow_original,
https://sketchfab.com/3d-models/048b9dc3095e44c0883b6b7944ad4916, CC BY 4.0. Modifié : évidé, ouvert d'un quart, allégé, plaque et matières refaites.
Rotor (arbre, anneaux à ailettes, trous des tôles) : « AC Induction Motor - Rotor » par ciobanumihaiioan,
https://sketchfab.com/3d-models/2a46881bb0384c6397b307b4158b7a37, CC BY 4.0. Modifié : mis à l'échelle de la carcasse, arbre épaissi, 28 barres au lieu de 12.
Stator (tôles à encoches, isolants, bobines, frettes) et roulements : construits ici.

Repère de la page : axe du moteur = z, côté bout d'arbre = +z, haut = +y ; unité : 1 cm. L'angle d'une encoche dans la coupe 2D (sens horaire) devient −angle ici.
Fichier produit, compressé par gzip : longueur du sommaire (uint32), sommaire JSON, puis pour chaque pièce : positions (3 × uint16 dans la boîte de la pièce),
normales (2 × int8, octaèdre), clarté (uint8 : part du ciel vue par le sommet), triangles (3 × uint16). Positions et triangles sont écrits en écarts d'une valeur
à la suivante, octets faibles puis octets forts : gzip les réduit d'un tiers de plus.
"""
import gzip, json, math, os, struct, sys
import bmesh, bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, *['..'] * 5))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda nom, defaut: argv[argv.index(nom) + 1] if nom in argv else defaut
GLB = opt('--glb', os.path.join(RACINE, 'glb', 'sketchfab', 'interieurs'))
RAD, TAU = math.pi / 180, 2 * math.pi

# ---------- Cotes (cm) ----------
RS, RA, RO, ZT = 9.2, 6.5, 6.25, 7.0            # tôles du stator : rayon extérieur, alésage ; rotor : rayon ; demi-longueur du paquet
BARRES = 28
QUART = (125 * RAD, 215 * RAD)                  # quart enlevé : côté gauche, entre la boîte à bornes et les pattes
DENT = {24: .85, 36: .58, 48: .44}              # largeur des dents du stator selon le nombre d'encoches
encoches = lambda p: 24 if p == 1 else 12 * p
ORDRE = [(0, 1), (2, -1), (1, 1), (0, -1), (2, 1), (1, -1)]      # U, W', V, U', W, V' (comme dans la page)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


# ---------- Outils ----------
def objet(nom, V, F, mat):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(f) for f in F]); me.update()
    me.materials.append(matiere(mat)); o = bpy.data.objects.new(nom, me); sc.collection.objects.link(o); return o


def matiere(nom):
    return bpy.data.materials.get(nom) or bpy.data.materials.new(nom)


def soude(o, d=1e-4):
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=d); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o


def ferme(o):
    """Bouche les trous d'une peau pour en faire un solide."""
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0)
    b.edges.ensure_lookup_table(); reste = [e for e in b.edges if e.is_boundary]
    if reste:
        bmesh.ops.triangle_fill(b, edges=reste, use_beauty=True)
    bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o


def copie(o, nom=None):
    c = o.copy(); c.data = o.data.copy(); c.name = nom or o.name; sc.collection.objects.link(c); return c


def booleen(o, outil, op, solveur='EXACT'):
    m = o.modifiers.new('b', 'BOOLEAN'); m.object = outil; m.operation = op; m.solver = solveur.split()[0]; m.use_self = solveur.endswith('replis')
    if solveur.startswith('EXACT'):
        m.material_mode = 'TRANSFER'
    g = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(g)); o.modifiers.clear(); o.data = me; return o


def reunit(L, nom):
    """Plusieurs objets en un seul, sans opération : une pièce faite de plusieurs corps."""
    L = [o for o in L if len(o.data.polygons)]
    if not L:
        return None
    if len(L) == 1:
        L[0].name = nom; return L[0]
    with bpy.context.temp_override(active_object=L[0], selected_editable_objects=L, selected_objects=L):
        bpy.ops.object.join()
    L[0].name = nom; return L[0]


def allege(o, ratio):
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
    g = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(g)); o.modifiers.clear(); o.data = me; return o


def chanfrein(o, l, seg=1, ang=40):
    m = o.modifiers.new('c', 'BEVEL'); m.width = l; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = ang * RAD; m.harden_normals = False
    g = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(g)); o.modifiers.clear(); o.data = me; return o


def tour(nom, P, mat, seg=48, a0=0):
    """Solide de révolution autour de z ; P : profil fermé [(r, z)…]."""
    n = len(P); V = [(r * math.cos(a0 + i * TAU / seg), r * math.sin(a0 + i * TAU / seg), z) for i in range(seg) for r, z in P]
    F = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % seg) * n + (j + 1) % n, ((i + 1) % seg) * n + j) for i in range(seg) for j in range(n)]
    return soude(objet(nom, V, F, mat))


def prisme(nom, contour, trous, z0, z1, mat, pas=1):
    """Forme plane percée, tirée de z0 à z1 (pas : nombre de tronçons)."""
    b = bmesh.new(); aretes = []
    for C in [contour, *trous]:
        vs = [b.verts.new((x, y, z0)) for x, y in C]; aretes += [b.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    r = bmesh.ops.triangle_fill(b, edges=aretes, use_beauty=True); faces = [f for f in r['geom'] if isinstance(f, bmesh.types.BMFace)]
    bas = faces; dz = (z1 - z0) / pas
    dessous = [[v.index for v in f.verts] for f in faces]
    b.verts.index_update(); base = [v.co.copy() for v in b.verts]; tris = [[v.index for v in f.verts] for f in faces]; cont = [[v.index for v in e.verts] for e in aretes]; b.free()
    n = len(base); V = [(v.x, v.y, z0 + k * dz) for k in range(pas + 1) for v in base]
    F = [tuple(t) for t in tris] + [tuple(i + pas * n for i in reversed(t)) for t in tris] + [(a + k * n, c + k * n, c + (k + 1) * n, a + (k + 1) * n) for k in range(pas) for a, c in cont]
    return soude(objet(nom, V, F, mat), 1e-5)


pol = lambda r, a: (r * math.cos(a), r * math.sin(a))
cercle = lambda r, n, x=0, y=0, a0=0: [(x + r * math.cos(a0 + i * TAU / n), y + r * math.sin(a0 + i * TAU / n)) for i in range(n)]


# ---------- Modèle de l'extérieur ----------
def importe(fichier):
    avant = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(GLB, fichier))
    return {o.name.split('.')[0]: o for o in set(bpy.data.objects) - avant if o.type == 'MESH'}


def ilots(o, change):
    """Sépare un maillage en corps d'un seul tenant, dans le repère de la page ; rend [(objet, min, max)…]."""
    b = bmesh.new(); b.from_mesh(o.data); b.transform(change @ o.matrix_world); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-3); vus, L = set(), []
    for f in b.faces:
        if f in vus:
            continue
        pile, I = [f], []; vus.add(f)
        while pile:
            g = pile.pop(); I.append(g)
            for h in (h for e in g.edges for h in e.link_faces if h not in vus):
                vus.add(h); pile.append(h)
        ix, V, F = {}, [], []
        for g in I:
            F.append(tuple(ix.setdefault(v, len(ix)) for v in g.verts))
        V = [None] * len(ix)
        for v, i in ix.items():
            V[i] = v.co[:]
        ob = objet(o.name + '_i', V, F, 'peinture'); A = np.array(V); L.append((ob, A.min(0), A.max(0)))
    b.free(); return L


def exterieur():
    M = importe('moteur_asynchrone.glb'); tourne = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))      # Blender (z haut) → page (y haut, +z vers le bout d'arbre)
    P = {}; pose = lambda nom, o, mat: (o.data.materials.clear(), o.data.materials.append(matiere(mat)), P.setdefault(nom, []).append(o))
    for o, a, b in ilots(M['Object_5'], tourne):
        n = len(o.data.polygons)
        if n > 6000: pose('corps', o, 'peinture')
        elif a[2] > 12 and n > 100: pose('flasque', o, 'peinture')
        elif b[2] < -13 and n < 300: pose('pales', o, 'plastique')
        elif b[2] < -12: bpy.data.objects.remove(o)                       # moyeu et bout d'arbre du modèle : refaits plus bas
        elif a[1] > 16: pose('boite', o, 'peinture')
        else: pose('presse', o, 'plastique')
    for o, a, b in ilots(M['Object_3'], tourne):
        n = len(o.data.polygons)
        if n == 1688: bpy.data.objects.remove(o)                          # moyeu creux du modèle : l'arbre plein passe à sa place
        elif n == 1280: pose('flasque', o, 'alu')
        elif a[2] > 13: pose('flasque', o, 'vis')
        elif a[1] > 16: pose('boite', allege(o, .5), 'vis')
        elif b[2] < -12: pose('capot', allege(o, .3), 'vis')
        else: pose('presse', o, 'plastique')
    for o, a, b in ilots(M['Object_4'], tourne):
        pose('capot', allege(soude(o, 1e-3), .3 if len(o.data.polygons) > 9000 else .5), 'peinture')
    for o in M.values():
        bpy.data.objects.remove(o)
    return P


E3 = exterieur()
corps = ferme(soude(E3['corps'][0], 1e-3)); print('corps : bords', sum(e.is_boundary for e in (lambda b: (b.from_mesh(corps.data), b)[1])(bmesh.new()).edges))
# Carcasse évidée : logement du stator, passage de l'arbre, portée du roulement arrière. Dedans : fonte brute
def vide(P, seg=96):
    return tour('vide', P, 'fonte', seg)
booleen(corps, vide([(0, 13.2), (RS, 13.2), (RS, -11.3), (3.6, -11.3), (3.6, -12.2), (0, -12.2)]), 'DIFFERENCE')
booleen(corps, vide([(0, -10), (1.9, -10), (1.9, -14), (0, -14)], 48), 'DIFFERENCE')
chapeau = chanfrein(tour('chapeau', [(1.9, -12.45), (4.0, -12.45), (4.0, -13.05), (3.7, -13.25), (1.9, -13.25)], 'peinture', 64), .05)
E3['corps'] = [corps, chapeau]
# Flasque avant : la peau du modèle, un fond et une portée de roulement derrière (visibles quand il est écarté)
E3['flasque'].append(tour('fond', [(1.9, 15.6), (4.0, 15.6), (4.0, 13.1), (3.45, 13.1), (3.45, 15.2), (1.9, 15.2)], 'fonte', 64))
E3['flasque'].append(tour('voile', [(4.0, 15.2), (9.2, 14.6), (9.7, 13.6), (9.7, 12.55), (9.19, 12.55), (9.0, 13.4), (4.0, 14.7)], 'fonte', 96))


# ---------- Rotor ----------
def rotor():
    M = importe('rotor_moteur_asynchrone.glb'); P = lambda o: np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices])
    A = P(M['Object_7']); d = A[A[:, 0] > .25].mean(0) - A[A[:, 0] < -.25].mean(0); d /= np.linalg.norm(d)
    T = P(M['Object_9']); z = T @ d; bouts = []                           # axe : centre des deux bords extérieurs des anneaux de la cage
    for lim in (z.min() + .02, z.max() - .02):
        c = T[np.abs(z - lim) < .012]; m = np.c_[2 * c, np.ones(len(c))]; s = np.linalg.lstsq(m, (c ** 2).sum(1), rcond=None)[0][:3]; bouts.append(s)
    d = bouts[1] - bouts[0]; d /= np.linalg.norm(d)
    u = np.cross((0, 1, 0), d); u /= np.linalg.norm(u); w = np.cross(d, u); R = np.array([u, w, d])
    zc = (z.min() + z.max()) / 2; o0 = bouts[0] + d * (zc - bouts[0] @ d); pose = lambda A: (A - o0) @ R.T
    # cage : les deux anneaux et leurs ailettes, séparés des 12 barres du modèle
    c = pose(T); k = RO / np.hypot(c[:, 0], c[:, 1]).max(); c *= k; me = M['Object_9'].data; F = [tuple(f.vertices) for f in me.polygons]; za = np.abs(c[:, 2]).max()
    h = 7.0 * 1.0; out = {}; lam = float(np.sort(np.abs(c[:, 2]))[0]); print('cage', k, 'demi-longueur', za, 'r', np.hypot(c[:, 0], c[:, 1]).min())
    for nom, s in (('cage_av', 1), ('cage_ar', -1)):
        o = soude(objet(nom, c, F, 'cuivre'), 2e-3); b = bmesh.new(); b.from_mesh(o.data)
        g = b.verts[:] + b.edges[:] + b.faces[:]; r = bmesh.ops.bisect_plane(b, geom=g, plane_co=(0, 0, s * 7.02), plane_no=(0, 0, s), clear_inner=True, dist=1e-4)
        bmesh.ops.translate(b, verts=b.verts, vec=(0, 0, -.02 * s)); b.to_mesh(o.data); b.free(); out[nom] = o
    # arbre : mêmes épaulements et même rainure que le modèle, diamètres et longueurs repris à la carcasse
    a = pose(A) * k; r = np.hypot(a[:, 0], a[:, 1]); ez = a[:, 2]
    r2 = np.interp(r, [0, .45, .66, 1.05, 1.41, 1.78, 2.2], [0, 1.12, 1.6, 1.78, 2.1, 2.4, 2.65]); a[:, 0] *= r2 / np.maximum(r, 1e-6); a[:, 1] *= r2 / np.maximum(r, 1e-6)
    a[:, 2] = np.interp(ez, [-18.4, -13.3, -11.9, -7.7, 7.7, 11.9, 13.3, 18.4], [-17.3, -13.6, -10.95, -7.7, 7.7, 12.95, 15.55, 22.4])
    out['arbre'] = soude(objet('arbre', a, [tuple(f.vertices) for f in M['Object_7'].data.polygons], 'acier'), 2e-3)
    for o in M.values():
        bpy.data.objects.remove(o)
    return out


ROT = rotor()
def toles_rotor():
    C, pas = [], TAU / BARRES
    for i in range(BARRES):                                               # encoche ouverte : la barre affleure, pour qu'on la voie
        a = i * pas; w = lambda r, l: l / 2 / r
        C += [pol(RO, a - w(RO, .56)), pol(5.55, a - w(5.55, .56)), pol(5.2, a - w(5.2, .4)), pol(5.08, a), pol(5.2, a + w(5.2, .4)), pol(5.55, a + w(5.55, .56)), pol(RO, a + w(RO, .56))]
        C += [pol(RO, a + w(RO, .56) + (pas - 2 * w(RO, .56)) * t) for t in (.33, .67)]
    return prisme('toles_rotor', C, [cercle(2.38, 40)] + [cercle(.62, 20, *pol(3.55, (i + .5) * TAU / 6)) for i in range(6)], -ZT, ZT, 'toles')
ROT['toles_rotor'] = toles_rotor()
def barre():
    w = lambda l, r: (l / 2, r); C = [(-.275, math.sqrt(6.245 ** 2 - .275 ** 2)), (-.275, 5.55), (-.195, 5.21), (0, 5.09), (.195, 5.21), (.275, 5.55), (.275, math.sqrt(6.245 ** 2 - .275 ** 2)), (.1, 6.244), (-.1, 6.244)]
    C = [(y, -x) for x, y in C]; return prisme('barre', C, [], -ZT - .01, ZT + .01, 'barre', 4)      # barre d'angle 0 ; la page la pose 28 fois
ROT['barre'] = barre()


def roulement(nom, zc):
    B = 1.0; L = [tour(nom, [(1.79, zc - B), (2.28, zc - B), (2.28, zc - .35), (2.18, zc), (2.28, zc + .35), (2.28, zc + B), (1.79, zc + B)], 'acier', 56), tour(nom, [(3.42, zc - B), (2.93, zc - B), (2.93, zc - .35), (3.03, zc), (2.93, zc + .35), (2.93, zc + B), (3.42, zc + B)], 'acier', 56)]
    L = [chanfrein(o, .06) for o in L]
    for i in range(9):
        me = bpy.data.meshes.new('bille'); b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=16, v_segments=10, radius=.42); bmesh.ops.translate(b, verts=b.verts, vec=(*pol(2.605, i * TAU / 9), zc)); b.to_mesh(me); b.free(); me.materials.append(matiere('acier'))
        o = bpy.data.objects.new('bille', me); sc.collection.objects.link(o); L.append(o)
    L.append(tour(nom, [(2.5, zc - .5), (2.72, zc - .5), (2.72, zc - .24), (2.5, zc - .24)], 'laiton', 48)); L.append(tour(nom, [(2.5, zc + .24), (2.72, zc + .24), (2.72, zc + .5), (2.5, zc + .5)], 'laiton', 48))
    return reunit(L, nom)
ROT['roulement_av'] = roulement('roulement_av', 14.1)
ROT['roulement_ar'] = roulement('roulement_ar', -12.0)
moyeu = chanfrein(tour('moyeu', [(1.55, -13.8), (2.5, -13.8), (2.7, -14.3), (2.7, -16.9), (2.3, -17.1), (1.55, -17.1)], 'plastique', 48), .06)
ROT['ventilateur'] = reunit([moyeu] + E3.pop('pales'), 'ventilateur')


# ---------- Stator ----------
def profil_encoche(Z, r0=0.0, jeu=0.0):
    """Encoche semi-fermée à dents parallèles : demi-contour (r, demi-largeur)."""
    l = lambda r: max(.05, r * math.sin(math.pi / Z) - DENT[Z] / 2) - jeu
    ouv = {24: .17, 36: .14, 48: .12}[Z]
    return [(RA + r0, ouv), (6.63, ouv), (6.82, l(6.82)), (7.95, l(7.95)), (8.13, l(7.95) * .8), (8.24 - jeu, l(7.95) * .42)]


def toles_stator(Z):
    C, pas = [], TAU / Z
    for e in range(Z):
        a = angle_encoche(e, Z); D = profil_encoche(Z); q = lambda r, y: (r * math.cos(a) - y * math.sin(a), r * math.sin(a) + y * math.cos(a)); bord = math.asin(D[0][1] / RA)
        C += [q(math.sqrt(r * r - y * y) if i < 2 else r, -y) for i, (r, y) in enumerate(D)] + [q(math.sqrt(r * r - y * y) if i < 2 else r, y) for i, (r, y) in reversed(list(enumerate(D)))]
        C += [pol(RA, a + bord + (pas - 2 * bord) * t) for t in (.2, .4, .6, .8)]
    return prisme(f'toles_{Z}', cercle(RS - .02, 120), [C], -ZT, ZT, 'toles')


def angle_encoche(e, Z, q=None):
    """Angle (page) de l'encoche e, dans l'ordre où le stator se parcourt en sens direct ici : la coupe 2D numérote dans l'autre sens."""
    q = Q_ENC[Z] if q is None else q
    return -(math.pi + ((-e) + .5 - q / 2) * TAU / Z)
Q_ENC = {24: 2, 36: 2, 48: 2}


def bobinage(p):
    """Une bobine : un côté dans une encoche « aller » (+), l'autre dans l'encoche « retour » (−) de la même phase, un pas polaire plus loin. Bobines concentriques,
    têtes sur trois étages (U, V, W), pour que chaque phase reste d'un seul tenant et se suive de l'œil."""
    Z = encoches(p); q = Z // (6 * p); ang = lambda e: -(math.pi + (e + .5 - q / 2) * TAU / Z); prof = profil_encoche(Z, 0, .07); hx, xm = (8.14 - 6.9) / 2, (8.14 + 6.9) / 2
    dem = lambda x: np.interp(x, [r for r, _ in prof], [y for _, y in prof]) - .03
    lar = (9.08 - 7.22) / q; et = 1.22; N = 12; ph = {0: [], 1: [], 2: []}; frettes = []; isolants = []
    ha0, ta = dem(xm), (dem(7.95) - dem(6.95)) / (dem(7.95) + dem(6.95))
    larj = min(1.05, .82 * TAU * 6.98 / Z) / 2                                 # demi-largeur d'un brin à la sortie de l'encoche
    for g in range(p):
        for k, belt in ((0, 0), (1, 2), (2, 4)):
            for j in range(q):                                                 # j = 0 : bobine extérieure (la plus longue)
                e1, e2 = belt * q + j + 6 * q * g, (belt + 3) * q + (q - 1 - j) + 6 * q * g
                rj, zt = 7.22 + lar * (q - 1 - j + .5), ZT + .98 + k * et; a1, a2 = ang(e1), ang(e2)                      # a2 < a1 (sens horaire)
                # stations du quart de tour avant : (r, angle, z, demi-épaisseur radiale, demi-largeur, carré, trapèze)
                r0 = 6.98; hr, hz = lar * .47, et * .455; d = min(.5, abs(a2 - a1) * .22) ; dz = .62
                A = [(xm, a1, ZT - .02, hx, ha0, 5, ta), (xm, a1, ZT + .28, hx, ha0, 4.5, ta)]
                if k == 0:
                    A += [(xm + .1, a1 - d * .12, ZT + .55, hx * .72, larj * .98, 3.4, 0), (rj * .55 + xm * .45, a1 - d * .42, zt - .12, (hr + hx * .5) / 2, (larj + hz) / 2, 3, 0)]
                else:
                    A += [(r0 + .22, a1, ZT + .7, .42, larj, 3.4, 0), (r0, a1, zt - 1.15 if k > 1 else zt - .95, .29, larj, 3.2, 0), (r0 + .06, a1 - d * .08, zt - .5, .3, larj, 3, 0), (rj * .5 + r0 * .5, a1 - d * .42, zt - .06, (hr + .3) / 2, (larj + hz) / 2, 3, 0)]
                n = max(5, round(abs(a2 - a1) / RAD / 11)); arc = [(rj, a1 + (a2 - a1) * (d / abs(a2 - a1) + (1 - 2 * d / abs(a2 - a1)) * t / n), zt, hr, hz, 3, 0) for t in range(n + 1)]
                A = courbe(A + arc[:1])[:-1]; av = A + arc + [(r, a2 + (a1 - a), z, h, l, c, t) for r, a, z, h, l, c, t in reversed(A)]
                ar = [(r, a, -z, h, l, c, t) for r, a, z, h, l, c, t in reversed(av)]
                milieu = lambda a, s: [(xm, a, s * z, hx, ha0, 5, ta) for z in (-3.5, 3.5)]
                S = av + [(xm, a2, z, hx, ha0, 5, ta) for z in (3.5, -3.5)] + ar + [(xm, a1, z, hx, ha0, 5, ta) for z in (-3.5, 3.5)]
                ph[k].append(balaye(f'b{p}{k}{g}{j}', S, N, 'UVW'[k], True))
                nb = max(2, round(abs(a2 - a1) * rj / 2.3))
                for i in range(nb):
                    t = (i + .5) / nb; a = arc[0][1] + (arc[-1][1] - arc[0][1]) * t; da = .085 / rj
                    for s in (1, -1):
                        frettes.append(balaye(f'f{p}', [(rj, a + da * u, s * zt, hr * f, hz * f, 3, 0) for u, f in ((1, .98), (0, 1.055), (-1, .98))], 10, 'frette', False))
    b0 = [pt for pt in superellipse(N * 2, hx + .025, ha0 + .025, 5, ta)]
    for e in range(Z):
        a = ang(e); q2 = lambda r, y: (r * math.cos(a) - y * math.sin(a), r * math.sin(a) + y * math.cos(a)); D = profil_encoche(Z, 0, .012)[2:]
        isolants.append(prisme(f'i{p}', [q2(6.7, -D[0][1] * .6)] + [q2(r, -y) for r, y in D] + [q2(r, y) for r, y in reversed(D)] + [q2(6.7, D[0][1] * .6)], [[q2(xm + x, y) for x, y in b0]], -ZT - .32, ZT + .32, 'isolant'))
    return ph, frettes, isolants


def superellipse(n, a, b, e, trap=0):
    L = []
    for i in range(n):
        t = i * TAU / n + TAU / n / 2; c, s = math.cos(t), math.sin(t); x = math.copysign(abs(c) ** (2 / e), c); y = math.copysign(abs(s) ** (2 / e), s); L.append((a * x, b * y * (1 + trap * x)))
    return L


def courbe(S):
    """Deux stations par intervalle, sur une courbe de Catmull-Rom : les coudes des bobines sont arrondis."""
    P = np.array(S, float); out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        out += [tuple(b), tuple(.5 * (2 * b + (c - a) * .5 + (2 * a - 5 * b + 4 * c - d) * .25 + (3 * b - a - 3 * c + d) * .125))]
    return out + [tuple(P[-1])]


def balaye(nom, S, n, mat, boucle):
    """Tube de section variable le long des stations (r, angle, z, demi-épaisseur, demi-largeur, carré, trapèze)."""
    C = np.array([(*pol(r, a), z) for r, a, z, *_ in S]); m = len(C); V = []
    for i in range(m):
        t = (C[(i + 1) % m] - C[i - 1]) if boucle else C[min(i + 1, m - 1)] - C[max(i - 1, 0)]; t /= np.linalg.norm(t); rad = np.array((math.cos(S[i][1]), math.sin(S[i][1]), 0)); N = rad - t * (rad @ t); N /= np.linalg.norm(N); B = np.cross(t, N)
        V += [C[i] + N * x + B * y for x, y in superellipse(n, S[i][3], S[i][4], S[i][5], S[i][6])]
    F = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % m) * n + (j + 1) % n, ((i + 1) % m) * n + j) for i in range(m if boucle else m - 1) for j in range(n)]
    if not boucle:
        F += [tuple(range(n)), tuple(range((m - 1) * n, m * n))[::-1]]
    o = objet(nom, V, F, mat); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o


# ---------- Le quart enlevé ----------
def coin(mat):
    P = [(0, 0), pol(60, QUART[0]), pol(80, (QUART[0] + QUART[1]) / 2), pol(60, QUART[1])]; return prisme('coin', P, [], -40, 40, mat)
COINS = {}
def volume(o):
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.triangulate(b, faces=b.faces); v = b.calc_volume(signed=True); b.free(); return v


def boite_de(o):
    A = np.array([v.co[:] for v in o.data.vertices]); return (A.min(0), A.max(0)) if len(A) else (np.zeros(3), np.zeros(3))


def peint_coupe(o, mat):
    """Les faces posées sur les deux plans de coupe prennent la matière de la section, quel que soit le calcul employé."""
    if not len(o.data.polygons):
        return o
    if mat not in [m.name for m in o.data.materials if m]:
        o.data.materials.append(matiere(mat))
    k = [m.name if m else '' for m in o.data.materials].index(mat); P = np.array([v.co[:] for v in o.data.vertices])
    sur = [np.abs(P[:, 1] * math.cos(q) - P[:, 0] * math.sin(q)) < 2e-3 for q in QUART]
    for f in o.data.polygons:
        if any(s[list(f.vertices)].all() for s in sur):
            f.material_index = k
    return o


def dans_quart(o, d):
    """Sommets situés dans le quart enlevé, à plus de d des deux plans de coupe."""
    P = np.array([v.co[:] for v in o.data.vertices]).reshape(-1, 3); e = [P[:, 1] * math.cos(q) - P[:, 0] * math.sin(q) for q in QUART]
    return (e[0] > d) & (e[1] < -d)


def coupe_sure(o, mat):
    """[sans le quart, le quart seul]. Une coupe ratée rend le coin entier ou perd un morceau : on la reconnaît à la boîte et aux volumes, et on passe au calcul suivant."""
    v0 = volume(o); a0, b0 = boite_de(o)
    for solveur in ('EXACT', 'EXACT replis', 'MANIFOLD', 'FAST'):
        A, B = booleen(copie(o), COINS[mat], 'DIFFERENCE', solveur), booleen(copie(o), COINS[mat], 'INTERSECT', solveur); va, vb = volume(A), volume(B)
        dedans = all((boite_de(x)[0] > a0 - .02).all() and (boite_de(x)[1] < b0 + .02).all() for x in (A, B) if len(x.data.vertices))
        if dedans and abs(va + vb - v0) < .03 * abs(v0) + .01 and not dans_quart(A, .02).any() and dans_quart(B, -.02).all():
            bpy.data.objects.remove(o); return peint_coupe(A, mat), peint_coupe(B, mat)
        COUPES.append((o.name, solveur, round(v0, 2), round(va, 2), round(vb, 2))); [bpy.data.objects.remove(x) for x in (A, B)]
    raise SystemExit(f'coupe impossible : {o.name}')
COUPES = []
def coupe_quart(L, nom, mat):
    """[ouvert, quart] : la pièce sans son quart, et le quart seul ; les faces coupées prennent la matière mat."""
    if mat not in COINS:
        COINS[mat] = coin(mat)
    A, B = [], []
    for o in L:
        if o is None or not len(o.data.polygons):
            continue
        a, b = coupe_sure(o, mat); A.append(a); B.append(b)
    return reunit(A, nom + '.ouvert'), reunit(B, nom + '.quart')


def tranche(L, nom, mat, z, perce=False):
    """Coupe les corps par le plan z : [devant, derrière], les deux faces bouchées avec la matière mat."""
    R = []
    for s in (1, -1):
        D = []
        for o in L:
            c = copie(o); b = bmesh.new(); b.from_mesh(c.data); c.data.materials.append(matiere(mat)); g = b.verts[:] + b.edges[:] + b.faces[:]
            bmesh.ops.bisect_plane(b, geom=g, plane_co=(0, 0, z), plane_no=(0, 0, s), clear_inner=True, dist=1e-5); bord = [e for e in b.edges if e.is_boundary]
            neuves = bmesh.ops.triangle_fill(b, edges=bord, use_beauty=True)['geom'] if perce else bmesh.ops.holes_fill(b, edges=bord, sides=0)['faces']      # perce : contours emboîtés, la face garde son trou
            assert not any(e.is_boundary for e in b.edges), f'{o.name} : tranche ouverte'
            for f in neuves:
                if isinstance(f, bmesh.types.BMFace):
                    f.material_index = len(c.data.materials) - 1
            bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(c.data); b.free(); D.append(c)
        R.append(D)
    for o in L:
        bpy.data.objects.remove(o)
    return R


print('quart : carcasse, capot'); PIECES = {}
def range_(nom, o):
    if o:
        PIECES[nom] = o
def deux(L, nom, mat):
    a, b = coupe_quart(L, nom, mat); range_(nom + '.ouvert', a); range_(nom + '.quart', b)
deux(E3['corps'], 'carcasse', 'section'); deux(E3['capot'], 'capot', 'section')
range_('boite', reunit(E3['boite'] + E3['presse'], 'boite')); range_('flasque', reunit(E3['flasque'], 'flasque'))
for nom, o in ROT.items():
    range_(nom, o)
for Z in (24, 36, 48):
    deux([toles_stator(Z)], f'toles{Z}', 'toles_s')
for p in (1, 2, 3, 4):
    print('bobinage', p); ph, frettes, isolants = bobinage(p)
    for k, L in ph.items():
        av, fond = tranche(L, f'p{p}{"UVW"[k]}', 'UVW'[k] + 's', ZT); deux(av, f'p{p}.{"UVW"[k]}.av', 'UVW'[k] + 's'); deux(fond, f'p{p}.{"UVW"[k]}.fond', 'UVW'[k] + 's')
    fav = [f for f in frettes if f.data.vertices[0].co.z > 0]; far = [f for f in frettes if f not in fav]; deux(fav, f'p{p}.frettes.av', 'frette'); deux(far, f'p{p}.frettes.fond', 'frette')
    av, fond = tranche(isolants, f'p{p}i', 'isolant', ZT, True); deux(av, f'p{p}.isolant.av', 'isolant'); deux(fond, f'p{p}.isolant.fond', 'isolant')


# ---------- Maillage final : triangles, normales, clarté ----------
LISSE = {'peinture': 38, 'fonte': 38, 'acier': 32, 'cuivre': 34, 'barre': 20, 'toles': 25, 'U': 60, 'V': 60, 'W': 60, 'frette': 60, 'isolant': 30}
def triangles(o, maille):
    """Sommets soudés, triangles et matière de chacun ; arêtes plus longues que maille coupées, pour que la clarté varie le long des grandes faces."""
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-3); bmesh.ops.dissolve_degenerate(b, edges=b.edges, dist=1e-3)
    for _ in range(6 if maille else 0):
        L = [e for e in b.edges if e.calc_length() > maille]
        if not L:
            break
        bmesh.ops.subdivide_edges(b, edges=L, cuts=1, use_grid_fill=False); bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 3], quad_method='BEAUTY', ngon_method='BEAUTY')
    bmesh.ops.triangulate(b, faces=b.faces, quad_method='BEAUTY', ngon_method='BEAUTY'); b.verts.index_update()
    V = np.array([v.co[:] for v in b.verts]); F = np.array([[v.index for v in f.verts] for f in b.faces]); M = [o.data.materials[f.material_index].name for f in b.faces]; b.free(); return V, F, M


def normales(V, F, M):
    """Normale de chaque coin : moyenne, pondérée par l'aire, des faces voisines qui tournent de moins que l'angle de la matière."""
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); L = np.linalg.norm(n, axis=1); u = n / np.maximum(L, 1e-12)[:, None]; voisins = [[] for _ in V]
    for f, t in enumerate(F):
        for v in t:
            voisins[v].append(f)
    N = np.zeros((len(F), 3, 3)); seuil = [math.cos(LISSE.get(m, 35) * RAD) for m in M]
    for f, t in enumerate(F):
        for j, v in enumerate(t):
            W = np.array(voisins[v]); W = W[(u[W] @ u[f] > seuil[f]) & np.array([M[w] == M[f] for w in W])]; s = n[W].sum(0) if len(W) else n[f]; l = np.linalg.norm(s); N[f, j] = s / l if l > 1e-12 else u[f]
    return N


ordre = lambda M: {m: i for i, m in enumerate(dict.fromkeys(M))}
def piece(o, maille=0):
    V, F, M = triangles(o, maille); N = normales(V, F, M); aire = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); g = ordre(M); ix = np.argsort([g[m] for m in M], kind='stable'); ix = ix[aire[ix] > 1e-7]
    cle, S, NO, C, T = {}, [], [], [], []
    for f in ix:
        c = V[F[f]].mean(0); t = []
        for j in range(3):
            v, nn = F[f][j], N[f, j]; k = (v, g[M[f]], *np.round(nn * 40).astype(int))
            if k not in cle:
                cle[k] = len(S); S.append(V[v]); NO.append(nn); C.append([c])
            else:
                C[cle[k]].append(c)
            t.append(cle[k])
        T.append(t)
    groupes, i0 = [], 0; mm = [M[f] for f in ix]
    for m in dict.fromkeys(mm):
        k = mm.count(m); groupes.append([m, i0 * 3, k * 3]); i0 += k
    S, NO = np.array(S), np.array(NO); return dict(S=S, N=NO, T=np.array(T), g=groupes, I=np.array([s + (np.mean(c, 0) - s) * .06 for s, c in zip(S, C)]))      # I : point de départ des rayons, un peu à l'intérieur de la face


rng = np.random.default_rng(7); NR = int(opt('--rayons', '48')); u1 = (np.arange(NR) + .5) / NR; u2 = (np.arange(NR) * .6180339887) % 1; HEMI = np.c_[np.sqrt(u1) * np.cos(TAU * u2), np.sqrt(u1) * np.sin(TAU * u2), np.sqrt(1 - u1)]
def arbre_rayons(L):
    V, F, k = [], [], 0
    for q in L:
        V.append(q['S']); F.append(q['T'] + k); k += len(q['S'])
    return BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(F).tolist())


def clarte(q, B, portee):
    """Part du ciel vue de chaque sommet (rayons en cosinus, portée limitée : un creux s'assombrit, une grande cavité garde un peu de lumière)."""
    out = np.empty(len(q['S']))
    for i, (p, n) in enumerate(zip(q['I'], q['N'])):
        a = np.array((0, 0, 1.)) if abs(n[2]) < .9 else np.array((1., 0, 0)); t = np.cross(a, n); t /= np.linalg.norm(t); b = np.cross(n, t); D = HEMI[:, :1] * t + HEMI[:, 1:2] * b + HEMI[:, 2:] * n; o = Vector(p + n * .012); s = 0
        for d in D:
            h = B.ray_cast(o, Vector(d), portee)
            s += 1 if h[0] is None else (h[3] / portee) ** 1.4 * .6
        out[i] = s / NR
    return out


MAILLE = {'carcasse': 7, 'capot': 5, 'flasque': 4, 'arbre': 4, 'toles': 0, 'boite': 4}
G = {nom: piece(o, next((v for k, v in MAILLE.items() if nom.startswith(k)), 0)) for nom, o in PIECES.items()}
fixes = ['carcasse', 'capot']; rot = [n for n in ROT if n != 'barre']
def scene_de(nom):
    """Ce qui fait de l'ombre à une pièce : le rotor pour lui-même (il tourne), le stator de même p pour les bobines, le moteur ouvert ou fermé pour le reste."""
    if nom in ROT:
        return tuple(rot)
    suf = '.quart' if nom.endswith('.quart') else '.ouvert'; p = nom[1] if nom[0] == 'p' and nom[1].isdigit() else {'24': '2', '36': '3', '48': '4'}.get(nom[5:7], '2') if nom.startswith('toles') else '2'
    Z = encoches(int(p)); L = [n for n in G if n.startswith((f'p{p}.', f'toles{Z}.', 'carcasse', 'capot', 'boite')) and (suf == '.quart' or not n.endswith('.quart'))]
    return tuple(L + ['toles_rotor', 'arbre', 'cage_av', 'cage_ar', 'ventilateur'] + (['flasque'] if nom == 'flasque' else []))
cache = {}
for nom, q in G.items():
    k = scene_de(nom)
    if k not in cache:
        cache[k] = arbre_rayons([G[n] for n in k])
    q['c'] = clarte(q, cache[k], 2.6)
print('clarté calculée ; coupes refaites :', COUPES)


# ---------- Écriture ----------
def octaedre(N):
    N = N / np.abs(N).sum(1, keepdims=True); x, y = N[:, 0].copy(), N[:, 1].copy(); b = N[:, 2] < 0; sx, sy = np.where(x >= 0, 1, -1), np.where(y >= 0, 1, -1); xx = np.where(b, (1 - np.abs(y)) * sx, x); yy = np.where(b, (1 - np.abs(x)) * sy, y); return np.round(np.c_[xx, yy] * 127).astype(np.int8)


def ecarts(a):
    d = np.diff(np.r_[0, a.ravel().astype(np.int64)]) % 65536; return (d % 256).astype(np.uint8).tobytes() + (d // 256).astype(np.uint8).tobytes()


somm, blocs, pos = [], [], 0; nt = 0
for nom, q in G.items():
    S = q['S']; a, b = S.min(0), S.max(0); assert len(S) < 65536, nom
    P = np.round((S - a) / np.maximum(b - a, 1e-6) * 65535).astype('<u2'); T = q['T'].astype('<u2'); corps_ = b''.join([ecarts(P.T), octaedre(q['N']).T.tobytes(), np.round(q['c'] * 255).clip(0, 255).astype(np.uint8).tobytes(), ecarts(T)])
    somm.append({'n': nom, 'v': len(S), 't': len(T), 'g': q['g'], 'a': [round(float(x), 4) for x in a], 'b': [round(float(x), 4) for x in b], 'o': pos}); blocs.append(corps_); pos += len(corps_); nt += len(T)
J = json.dumps(somm, separators=(',', ':')).encode(); J += b' ' * (-(len(J) + 4) % 4); brut = struct.pack('<I', len(J)) + J + b''.join(blocs); z = gzip.compress(brut, 9, mtime=0)
with open(os.path.join(ICI, 'moteur.bin'), 'wb') as f:
    f.write(z)
print(f'moteur.bin : {len(G)} pièces, {nt} triangles, {len(brut) / 1e6:.2f} Mo bruts, {len(z) / 1e6:.2f} Mo compressés')
for nom, q in G.items():
    print(f"  {nom:22s} {len(q['S']):6d} {len(q['T']):6d}  {[g[0] for g in q['g']]}  clarté {q['c'].min():.2f} {q['c'].mean():.2f}")
if '--apercu' in argv:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(opt('--apercu', '.'), 'moteur.blend'))
