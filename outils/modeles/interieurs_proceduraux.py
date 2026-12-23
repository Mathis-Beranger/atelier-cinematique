"""Organes internes des robots, modélisés en paramétrique d'après la documentation technique (voir docs/INTERIEURS.md).
Chaque modèle sort en deux GLB : *_entier.glb et *_ecorche.glb (carters ouverts d'un quart, de 270° à 360°),
plus un *.json : groupes qui bougent (nœuds glTF), rapports de réduction, rôle des pièces.
Repère : mm dans la construction, axe de l'organe = Z ; le nœud racine passe en mètres et met l'axe sur Y (glTF).
Usage : python interieurs_proceduraux.py dossier_de_sortie
Il faut trimesh, shapely, mapbox-earcut."""
import json, math, os, sys
import numpy as np
import trimesh
from shapely.geometry import Polygon, Point, box, MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
from trimesh.visual.material import PBRMaterial
from trimesh.transformations import rotation_matrix as rot, translation_matrix as tr

TAU = 2 * math.pi
# Matériaux : couleur, métal, rugosité, opacité
MAT = {
    'alu':      ('#A7AFB8', 0.75, 0.40, 1), 'alu_noir': ('#34393F', 0.55, 0.45, 1), 'fonte': ('#5E646B', 0.6, 0.6, 1),
    'acier':    ('#C3C8CE', 0.95, 0.25, 1), 'acier_sombre': ('#7C838B', 0.9, 0.35, 1), 'bleui': ('#3D4F66', 0.85, 0.35, 1),
    'cuivre':   ('#B8733A', 0.95, 0.30, 1), 'toles': ('#7A838D', 0.6, 0.45, 1), 'aimant_n': ('#B5524A', 0.6, 0.4, 1),
    'aimant_s': ('#4A6FA8', 0.6, 0.4, 1), 'friction': ('#54483C', 0.0, 0.92, 1), 'pcb': ('#2E7D4F', 0.1, 0.6, 1),
    'puce': ('#1E2226', 0.2, 0.5, 1), 'verre': ('#BFD8EA', 0.1, 0.05, 0.45), 'laiton': ('#C9A24A', 0.9, 0.3, 1),
    'courroie': ('#22262B', 0.0, 0.8, 1), 'carbone': ('#1C1F23', 0.3, 0.35, 1), 'ressort': ('#9AA2AA', 0.9, 0.3, 1),
    'graisse': ('#CDB262', 0.0, 0.35, 1), 'graisse_sk2': ('#B3BD9A', 0.0, 0.35, 1), 'plastique': ('#E4E1DA', 0.0, 0.6, 1), 'orange': ('#D9621A', 0.2, 0.5, 1),
    'peinture_noire': ('#1E2125', 0.1, 0.48, 1), 'alu_brut': ('#B9BEC4', 0.8, 0.34, 1), 'caoutchouc': ('#1A1B1D', 0.0, 0.7, 1),
    'acier_rectifie': ('#D3D8DE', 1.0, 0.16, 1), 'cuivre_emaille': ('#D07A3C', 0.75, 0.28, 1), 'acier_phosphate': ('#8A939E', 0.65, 0.45, 1),
    'del': ('#E9D3B0', 0.0, 0.25, 1),'polyamide': ('#C8BE9C', 0.0, 0.55, 1),      # lentille de la DEL du codeur ; cage et croisillon d'Oldham en polymère
    'acier_brunit': ('#34373B', 0.85, 0.38, 1),                                      # vis ISO 4762 à l'oxyde noir (brunissage)
    'etiquette': ('#E9BE1E', 0.0, 0.42, 1), 'encre': ('#1A1B1D', 0.0, 0.5, 1),       # plaque signalétique jaune (brochure FANUC αi-B / βi-B, p. 2 et 5) et son impression
    'encre_mate': ('#111214', 0.0, 0.95, 1),       # impression d'une étiquette à lire de près : sans reflet, le noir reste noir en vue rasante (hors des fiches de matières photo, dont « encre » est satinée)
    'gaine_rouge': ('#9E2F28', 0.0, 0.55, 1), 'gaine_blanche': ('#D9D7CE', 0.0, 0.55, 1), 'gaine_verte': ('#3E7F3B', 0.0, 0.55, 1), 'gaine_bleue': ('#2D5D9A', 0.0, 0.55, 1),      # fils isolés
    # cartes électroniques (blender/circuit.py) : stratifié verre-époxy, vernis épargne nu et sur cuivre, étain des soudures, condensateur céramique, encre de sérigraphie
    'fr4': ('#A39A63', 0.0, 0.6, 1), 'epargne': ('#0D4A2B', 0.0, 0.32, 1), 'epargne_cuivre': ('#1E6B3D', 0.0, 0.32, 1), 'etain': ('#C4C8CC', 0.95, 0.3, 1),
    'ceramique': ('#9C7C58', 0.0, 0.5, 1), 'serigraphie': ('#DDDED8', 0.0, 0.55, 1), 'resine': ('#3A2A1E', 0.0, 0.4, 1),      # resine : imprégnation des bobines
}
# graisse : Harmonic Grease SK-1A, « jaune » ; graisse_sk2 : Harmonic Grease SK-2, « verte » (catalogue Harmonic Drive, Component Sets,
# tableau 016-4) ; teintes exactes (graisse au savon de lithium, pâle) et brillant déduits

def material(k):
    c, m, r, a = MAT[k]
    # glTF attend des couleurs LINÉAIRES : on convertit le sRGB des codes hexadécimaux
    lin = lambda v: (v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    rgb = [lin(int(c[i:i + 2], 16) / 255) for i in (1, 3, 5)]
    return PBRMaterial(name=k, baseColorFactor=rgb + [a], metallicFactor=m, roughnessFactor=r,
                       alphaMode='BLEND' if a < 1 else None, doubleSided=a < 1)

QUART = box(0, -1e5, 1e5, 0)  # le quart enlevé dans les écorchés : x > 0, y < 0 (face à la vue par défaut une fois en Y-haut)

class Asm:
    def __init__(s, cut):
        s.cut = cut; s.sc = trimesh.Scene(); s.n = {}; s.info = {'groupes': {}, 'pieces': {}}
        R = rot(-math.pi / 2, [1, 0, 0]) @ np.diag([0.001, 0.001, 0.001, 1])   # mm -> m, Z -> Y
        s.sc.graph.update(frame_from=s.sc.graph.base_frame, frame_to='racine', matrix=R)

    def groupe(s, nom, parent='racine', T=None, role=''):
        s.sc.graph.update(frame_from=parent, frame_to=nom, matrix=np.eye(4) if T is None else T)
        s.info['groupes'][nom] = role
        return nom

    def add(s, mesh, mat, nom, parent='racine', T=None, role=''):
        if mesh is None or len(mesh.faces) == 0:
            return
        mesh.visual = trimesh.visual.TextureVisuals(material=material(mat))
        k = s.n.get(nom, 0); s.n[nom] = k + 1
        node = nom if k == 0 else f'{nom}_{k + 1}'
        s.sc.add_geometry(mesh, node_name=node, geom_name=node, parent_node_name=parent, transform=np.eye(4) if T is None else T)
        if role and nom not in s.info['pieces']:
            s.info['pieces'][nom] = role

    # --- primitives (mm, axe Z) ---
    def rev(s, prof, coupe=False, sections=96):
        """Révolution d'un profil fermé [(r, z), ...] autour de Z ; coupe : 270° seulement (quart 270-360° enlevé)."""
        p = list(prof) + ([prof[0]] if prof[0] != prof[-1] else [])
        if coupe and s.cut:
            return trimesh.creation.revolve(np.array(p, float), angle=1.5 * math.pi, cap=True, sections=int(sections * 0.75))  # de 0 à 270° : le quart 270-360° manque
        return trimesh.creation.revolve(np.array(p, float), sections=sections)

    def tube(s, ri, ro, z0, z1, coupe=False, sections=96):
        return s.rev([(ri, z0), (ro, z0), (ro, z1), (ri, z1)], coupe, sections)

    def ext(s, poly, z0, h, coupe=False):
        if coupe and s.cut:
            poly = poly.difference(QUART)
        polys = list(poly.geoms) if isinstance(poly, MultiPolygon) else [poly]
        ms = [trimesh.creation.extrude_polygon(p, h) for p in polys if p.area > 1e-6]
        if not ms:
            return None
        m = trimesh.util.concatenate(ms); m.apply_translation([0, 0, z0]); return m

def disc(r, n=96):
    return Point(0, 0).buffer(r, resolution=max(8, n // 4))

def ring(ri, ro):
    return disc(ro).difference(disc(ri))

def denture(N, m, ext=True, deform=0.0, phase=0.0, k=18, haut=None):
    """Contour d'une roue dentée (N dents, module m) ; ext=False : contour des dents d'une couronne intérieure.
    deform : flexion elliptique (harmonic drive), rayon + deform·cos 2θ."""
    rp = m * N / 2; pts = []; h = m if haut is None else haut
    for i in range(N * k):
        t = i / (N * k) * TAU
        f = float(np.clip(1.55 * math.cos(N * (t - phase)), -1.25, 1.0))
        r = rp + (h * f if ext else -h * f) + deform * math.cos(2 * t)
        pts.append((r * math.cos(t), r * math.sin(t)))
    return Polygon(pts)

def developpante(N, m, add=1.0, ded=1.25, phase=0.0, deform=0.0, jeu=0.06, alpha=math.radians(20), nf=6):
    """Contour d'une roue à profil en développante de cercle (N dents, module m, angle de pression 20°), une dent centrée sur « phase ».
    add, ded : saillie et creux en modules ; jeu : amincissement de la dent au primitif (mm) ; deform : flexion elliptique.
    Sous le cercle de base le flanc est radial. Pour une couronne intérieure, ce contour est celui du trou (ses dents sont les creux
    de la couronne) : add et ded s'échangent et jeu est négatif."""
    if N < 8:
        raise ValueError(f'denture : au moins 8 dents (reçu {N})')
    rp = m * N / 2; rb = rp * math.cos(alpha); ra, rf = rp + add * m, rp - ded * m
    demi_p = (math.pi * m / 2 - jeu) / 2 / rp
    inv = lambda a: math.tan(a) - a
    pas = TAU / N
    demi = lambda r: min(0.48 * pas, max(0.0, demi_p + inv(alpha) - inv(math.acos(min(1.0, rb / max(r, rb))))))
    rayons = [rf] + list(np.linspace(max(rb, rf + 1e-3), ra, nf))
    pts = []
    for i in range(N):
        c = phase + i * pas
        flanc = [(r, demi(r)) for r in rayons]
        pts += [(r, c - d) for r, d in flanc]
        pts += [(ra, c + a) for a in np.linspace(-demi(ra), demi(ra), 4)[1:-1]]
        pts += [(r, c + d) for r, d in flanc[::-1]]
        pts += [(rf, a) for a in np.linspace(c + demi(rf), c + pas - demi(rf), 4)[1:-1]]
    return Polygon([((r + deform * math.cos(2 * t)) * math.cos(t), (r + deform * math.cos(2 * t)) * math.sin(t)) for r, t in pts])

def hd_dentures(Zc, m):
    """(trou denté de la couronne, contour du flexspline ovalisé, 2 dents de moins) : engrènement aux deux bouts du grand axe.
    Dents courtes, comme sur un vrai réducteur harmonique : à 45° de la came, les sommets passent l'un sur l'autre sans se toucher."""
    a = math.radians(28)                                              # angle de pression ouvert : pas d'interférence de flanc
    return (developpante(Zc, m, add=0.75, ded=0.45, jeu=-0.25, alpha=a),
            developpante(Zc - 2, m, add=0.55, ded=0.7, deform=m, jeu=0.25, alpha=a))

def rv_engrenage(Zs=34, Zp=30, m=1.0):
    """(pignon soleil, [3 roues]) du 1er étage du RV, à leur place : chaque roue a son calage pour tomber dans la denture du pignon."""
    ps = math.pi / Zs; entraxe = m * (Zs + Zp) / 2
    roues = []
    for k in range(3):
        a = k * TAU / 3
        fs = ((a - ps) * Zs / TAU) % 1.0                                  # place du point primitif dans le pas du pignon
        pp = a + math.pi - (0.5 - fs) * TAU / Zp                          # son complément dans le pas de la roue
        roues.append(affinity.translate(developpante(Zp, m, phase=pp), entraxe * math.cos(a), entraxe * math.sin(a)))
    return developpante(Zs, m, phase=ps), roues

def cycloide(Np, R, rp, e, n=2400):
    """Profil d'un disque cycloïdal (Np - 1 lobes) roulant dans Np broches de rayon rp sur le cercle R, excentricité e."""
    pts = []
    for i in range(n):
        t = i / n * TAU
        psi = math.atan2(math.sin((1 - Np) * t), R / (e * Np) - math.cos((1 - Np) * t))
        x = R * math.cos(t) - rp * math.cos(t + psi) - e * math.cos(Np * t)
        y = -R * math.sin(t) + rp * math.sin(t + psi) + e * math.sin(Np * t)
        pts.append((x, y))
    return Polygon(pts).buffer(0)

def billes(rm, rb, z, n, ell=None):
    out = []
    for i in range(n):
        t = i / n * TAU
        if ell:
            x, y = ell[0] * math.cos(t), ell[1] * math.sin(t)
        else:
            x, y = rm * math.cos(t), rm * math.sin(t)
        b = trimesh.creation.icosphere(2, rb) if rb > 2.1 else trimesh.creation.uv_sphere(rb, count=[8, 8])   # petites billes allégées
        b.apply_translation([x, y, z]); out.append(b)                         # facettes < 32° dans les deux cas : sphère lisse et soudée
    return trimesh.util.concatenate(out)

def roulement(A, nom, parent, ri, ro, z0, w, coupe=True, role='roulement à billes'):
    rb = (ro - ri) * 0.25; rm = (ri + ro) / 2; zc = z0 + w / 2
    # Bagues à gorge de roulement : épaulements à 0,55 rb du cercle des centres, gorge à 1,04 rb (la bille y est à moitié logée)
    rg, ep, c = 1.04 * rb, 0.55 * rb, min(0.35, 0.08 * (ro - ri))               # c : chanfrein des arêtes extérieures
    a0 = math.acos(ep / rg)
    gorge = lambda s: [(rm + s * rg * math.cos(a), zc + rg * math.sin(a)) for a in np.linspace(-a0, a0, 11)]
    ext_ = [(ro, z0 + c), (ro, z0 + w - c), (ro - c, z0 + w), (rm + ep, z0 + w)] + gorge(1)[::-1] + [(rm + ep, z0), (ro - c, z0)]
    int_ = [(ri, z0 + w - c), (ri, z0 + c), (ri + c, z0), (rm - ep, z0)] + gorge(-1) + [(rm - ep, z0 + w), (ri + c, z0 + w)]
    A.add(A.rev(ext_, coupe, 64), 'acier_rectifie', nom + '_bague_ext', parent, role=role + ' (bague extérieure)')
    A.add(A.rev(int_, False, 64), 'acier_rectifie', nom + '_bague_int', parent, role=role + ' (bague intérieure)')
    nb = max(6, int(TAU * rm / (2.7 * rb)))
    A.add(billes(rm, rb, zc, nb), 'acier', nom + '_billes', parent, role=role + ' (billes)')
    # Cage à encliquetage en polyamide : un talon d'un côté, des griffes entre les billes
    trous = unary_union([Point(rm * math.cos(k * TAU / nb), rm * math.sin(k * TAU / nb)).buffer(1.12 * rb, resolution=6) for k in range(nb)])
    bande = ring(rm - 0.3 * rb, rm + 0.3 * rb)
    cage = [A.ext(bande.difference(trous), zc - 0.35 * rb, 1.45 * rb), A.ext(bande, zc + 1.1 * rb, 0.3 * rb)]
    A.add(trimesh.util.concatenate(cage), 'polyamide', nom + '_cage', parent, role=role + ' (cage : tient l’écart entre les billes)')

def helice(r, pas, z0, z1, rf, n_par_tour=48):
    tours = (z1 - z0) / pas; n = int(tours * n_par_tour) + 2
    path = np.array([[r * math.cos(i / n_par_tour * TAU), r * math.sin(i / n_par_tour * TAU), z0 + (z1 - z0) * i / (n - 1)] for i in range(n)])
    return trimesh.creation.sweep_polygon(Point(0, 0).buffer(rf, resolution=4), path)

# =====================================================================================
# 1) Servomoteur AC synchrone à aimants (axe 1 à 3 d'un 6 axes, SCARA) : bride carrée, corps carré à angles arrondis (peint),
#    stator feuilleté bobiné, rotor à aimants, 2 roulements, frein à manque de courant, codeur absolu, connecteurs coudés.
#    Extérieur (2026-12-07) dessiné comme les servomoteurs industriels actuels (bride de 84 mm, corps de 69 mm de côté, capot codeur) ;
#    il tient dans l'ancienne enveloppe (rayon 42 hors coins de bride, longueur 144) : contacts du Delta inchangés.
def carre_arrondi(demi, r):
    return box(-demi + r, -demi + r, demi - r, demi - r).buffer(r, resolution=12)

def bobinage_dents(A, g, rf=0.52):
    """Fils de cuivre émaillé des 12 bobines : dans chaque encoche, 2 × 6 fils par côté de bobine ; aux deux bouts, les mêmes fils
    contournent leur dent (bobinage concentré). Écorché : les fils du quart enlevé sont omis."""
    rayons = np.linspace(21.2, 26.8, 6); ecarts = (0.9, 2.0)                  # place radiale et écart à l'axe de l'encoche (mm)
    point = lambda r, t, enc: np.array([r * math.cos(enc) - t * math.sin(enc), r * math.sin(enc) + t * math.cos(enc)])
    enleve = lambda p: A.cut and p[0] > -rf and p[1] < rf
    droits = []
    for k in range(12):
        for r in rayons:
            for t in (-2.0, -0.9, 0.9, 2.0):
                p = point(r, t, k * TAU / 12)
                if not enleve(p):
                    droits.append(trimesh.creation.cylinder(rf, 70, sections=6).apply_translation([p[0], p[1], 49]))
    A.add(trimesh.util.concatenate(droits), 'cuivre_emaille', 'bobinage', g, role='bobinage triphasé concentré : une bobine par dent, deux côtés de bobine par encoche')
    section = Polygon([(rf * math.cos(k * TAU / 6), rf * math.sin(k * TAU / 6)) for k in range(6)])
    for z0, s in ((14, -1), (84, 1)):
        tetes = []
        for k in range(12):                                                   # dent entre l'encoche k et la suivante
            for r in rayons:
                for t, h in zip(ecarts, (2.0, 4.4)):                          # la spire extérieure passe au-dessus de l'intérieure
                    u = np.linspace(0, 1, 7)
                    a, b = point(r, t, k * TAU / 12), point(r, -t, (k + 1) * TAU / 12)
                    ra, aa, ab = math.hypot(*a), math.atan2(a[1], a[0]), math.atan2(b[1], b[0])
                    da = (ab - aa) % TAU
                    xy = np.array([[ra * math.cos(aa + da * x), ra * math.sin(aa + da * x)] for x in u])
                    if not enleve(xy[3]) and not enleve(xy[0]) and not enleve(xy[-1]):
                        z = z0 + s * (0.25 + h * np.minimum(1.0, 1.9 * np.sin(math.pi * u)))
                        tetes.append(trimesh.creation.sweep_polygon(section, np.column_stack([xy, z])))
        A.add(trimesh.util.concatenate(tetes), 'cuivre_emaille', 'tete_bobines', g, role='têtes de bobines (courtes : chaque bobine entoure une seule dent)')

def servomoteur(A, parent='racine', T=None, nom='servo'):
    g = A.groupe(nom, parent, T, 'servomoteur AC (fixe)')
    rot_ = A.groupe(nom + '_rotor', g, role='rotor : tourne à la vitesse moteur (rapport × réducteur)')
    # Carter : corps carré peint, alésé pour le stator ; bride en alu brut à quatre trous ; bague arrière ; capot du codeur
    A.add(A.ext(carre_arrondi(34.5, 13).difference(disc(31.5)), 0, 104, True), 'peinture_noire', 'carter', g, role='carter (corps peint, section carrée)')
    trous = unary_union([Point(sx * 33, sy * 33).buffer(3.6, resolution=8) for sx in (-1, 1) for sy in (-1, 1)])
    A.add(A.ext(carre_arrondi(42, 7).difference(disc(16)).difference(trous), -12, 12, True), 'alu_brut', 'bride', g, role='bride carrée de fixation sur le réducteur')
    A.add(A.ext(carre_arrondi(37, 13).difference(disc(31.5)), -1.5, 1.5, True), 'alu_brut', 'bride_epaulement', g, role='épaulement de la bride')
    A.add(A.tube(12, 16, -16, -12, True), 'alu_brut', 'centrage', g, role='centrage de la bride')
    A.add(A.ext(carre_arrondi(34.5, 13).difference(disc(10)), 104, 3, True), 'alu_brut', 'flasque_arriere', g, role='flasque arrière')
    A.add(A.ext(carre_arrondi(33.5, 12.5), 107, 20, True), 'peinture_noire', 'capot_codeur', g, role='capot du codeur')
    A.add(A.ext(carre_arrondi(30.5, 11), 127, 4, True), 'peinture_noire', 'capot_codeur_dessus', g, role='capot du codeur')
    A.add(trimesh.creation.box([0.6, 26, 40]).apply_translation([34.8, 0, 52]), 'alu_brut', 'plaque', g, role='plaque signalétique')
    # Stator : tôles feuilletées à 12 dents, encoches semi-fermées (becs de dent). Bobinage concentré « sur dents » (2026-12-07,
    # docs/PHYSIQUE.md § 3.1) : une bobine par dent, donc deux côtés de bobine par encoche, séparés par un isolant, et des têtes
    # de bobines courtes qui ne font que contourner leur dent (pas de chignon continu comme sur un bobinage réparti).
    tour = lambda p, a: affinity.rotate(p, a, origin=(0, 0))
    enc = [tour(box(20.2, -2.9, 27.8, 2.9).union(box(18.9, -0.9, 20.3, 0.9)), k * 30) for k in range(12)]
    # Feuilletage : 16 paquets de tôles, séparés par une gorge en retrait (les tôles réelles, de 0,35 mm, seraient invisibles)
    tole = disc(31.5, 64).difference(disc(19, 48)).difference(unary_union(enc)).simplify(0.03)
    joint = tole.buffer(-0.35, join_style='mitre')
    h = 70 / 16
    paquets = [A.ext(tole, 14 + h * i, h - 0.35 if i < 15 else h, True) for i in range(16)] + [A.ext(joint, 14 + h * i - 0.35, 0.35, True) for i in range(1, 16)]
    A.add(trimesh.util.concatenate(paquets), 'toles', 'stator', g, role='stator : paquet de tôles feuilletées (12 dents, encoches semi-fermées)')
    bobinage_dents(A, g)
    secteur =lambda r0, r1, a0, a1: Polygon([(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for r, a in
                                               [(r0, a) for a in np.linspace(a0, a1, 10)] + [(r1, a) for a in np.linspace(a1, a0, 10)]])
    # Rotor : arbre, culasse, 8 aimants néodyme N/S
    A.add(A.rev([(0, -48), (6, -48), (6, -14), (7, -14), (7, 118), (0, 118)], False, 48), 'acier', 'arbre', rot_, role='arbre moteur')
    A.add(A.tube(7, 15, 16, 82), 'acier_sombre', 'culasse_rotor', rot_, role='culasse du rotor')
    for k in range(8):
        a0, a1 = k * 45 + 2, k * 45 + 43
        arc = Polygon([(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for r, a in
                       [(15, a) for a in np.linspace(a0, a1, 12)] + [(18.4, a) for a in np.linspace(a1, a0, 12)]])
        A.add(A.ext(arc, 17, 64), 'aimant_n' if k % 2 else 'aimant_s', 'aimant', rot_, role='aimant permanent NdFeB (pôles N et S alternés)')
    roulement(A, 'roulement_avant', g, 7, 16, -11, 9)
    roulement(A, 'roulement_arriere', g, 7, 16, 105, 7)
    # Frein à manque de courant : électroaimant fixe, armature poussée par ressorts, disque de friction sur l'arbre
    # Construction d'un frein à ressorts de servomoteur (2026-12-07, docs/PHYSIQUE.md § 3.2, d'après Kendrion) : culasse en acier doux
    # à gorge annulaire (la bobine y est logée, ouverte vers l'armature), ressorts dans des puits du pôle intérieur, armature guidée
    # par trois colonnettes (elle coulisse sans tourner), disque à deux garnitures sur un moyeu cannelé (le disque flotte axialement).
    cercle = lambda r, t, rr: Point(r * math.cos(math.radians(t)), r * math.sin(math.radians(t))).buffer(rr, resolution=6)
    puits = unary_union([cercle(15, k * 60 + 30, 2.1) for k in range(6)])
    culasse = [A.ext(ring(10, 30), 92, 1.6, True), A.ext(ring(27.2, 30), 93.6, 6, True), A.ext(ring(10, 19.6).difference(puits), 93.6, 6, True)]
    A.add(trimesh.util.concatenate([c for c in culasse if c is not None]), 'fonte', 'frein_electroaimant', g, role='frein : culasse de l’électroaimant (gorge de la bobine, puits des ressorts)')
    A.add(A.tube(20, 26.8, 93.9, 99.3, True), 'cuivre', 'frein_bobine', g, role='frein : bobine annulaire (sous tension, elle attire l’armature)')
    guides = unary_union([cercle(29, k * 120 + 60, 2.3) for k in range(3)])
    A.add(A.ext(ring(10.5, 30).difference(guides), 99.9, 1.5, True), 'acier', 'frein_armature', g, role='frein : armature (plaquée sur le disque par les ressorts hors tension)')
    for k in range(3):
        t = math.radians(k * 120 + 60)
        if not (A.cut and 270 < k * 120 + 60 < 360):
            A.add(trimesh.creation.cylinder(1.9, 4.4, sections=16).apply_translation([29 * math.cos(t), 29 * math.sin(t), 101.8]), 'acier_sombre', 'frein_colonnette', g, role='frein : colonnette de guidage de l’armature (fixe l’entrefer)')
    cannele = denture(18, 0.9, True, haut=0.6)                                 # moyeu cannelé (18 dents) : le disque y coulisse et tourne avec l'arbre
    A.add(A.ext(cannele.difference(disc(7)), 101.6, 2.3), 'acier_sombre', 'frein_moyeu', rot_, role='frein : moyeu cannelé, claveté sur l’arbre')
    A.add(A.ext(ring(0, 26.4).difference(cannele.buffer(0.12)), 102.25, 0.9), 'acier', 'frein_disque', rot_, role='frein : disque porte-garnitures (coulisse sur le moyeu cannelé)')
    for z in (101.6, 103.15):
        A.add(A.tube(17, 26.4, z, z + 0.65), 'friction', 'frein_garniture', rot_, role='frein : garniture de friction (une par face du disque)')
    for k in range(6):
        t = k * 60 + 30
        if not (A.cut and 270 < t < 360):
            A.add(helice(1.5, 1.1, 94.2, 99.9, 0.33, 16).apply_translation([15 * math.cos(math.radians(t)), 15 * math.sin(math.radians(t)), 0]), 'ressort', 'frein_ressort', g, role='frein : ressorts de pression (dans les puits de la culasse)')
    # Codeur optique absolu (2026-12-07, docs/PHYSIQUE.md § 3.3) : disque de verre sur son moyeu, piste incrémentale (traits radiaux) et
    # pistes absolues en code de Gray ; d'un côté du disque la DEL et sa lentille, de l'autre le réticule fixe et les photodiodes
    # (sous la carte) ; étrier de la tête de lecture, carte électronique, pile de sauvegarde du compte de tours.
    A.add(A.tube(7, 10.5, 113.4, 117.6, False, 48), 'alu', 'codeur_moyeu', rot_, role='codeur : moyeu du disque (centré sur l’arbre)')
    A.add(A.tube(9.5, 22, 116, 117), 'verre', 'codeur_disque', rot_, role='codeur : disque de verre gradué')
    traits = [secteur(19.5, 21.4, k * 3, k * 3 + 1.5) for k in range(120)]                           # piste incrémentale : 120 traits (dessin simplifié)
    for r0, n in ((17.1, 16), (14.9, 8), (12.7, 4), (10.9, 2)):                                       # pistes absolues : code de Gray (décalées d'un quart de période)
        traits += [secteur(r0, r0 + 1.6, (k + 0.25) * 360 / n, (k + 0.75) * 360 / n) for k in range(n)]
    A.add(trimesh.util.concatenate([A.ext(t, 117, 0.12) for t in traits]), 'puce', 'codeur_piste', rot_, role='codeur : pistes gravées (incrémentale au bord, absolues en code de Gray)')
    etrier = [trimesh.creation.box([2.4, 11, 8.8]).apply_translation([24.6, 0, 116.6]), trimesh.creation.box([14.2, 11, 1.2]).apply_translation([18.7, 0, 112.8])]
    A.add(trimesh.util.concatenate(etrier), 'alu_noir', 'codeur_tete', g, role='codeur : étrier de la tête de lecture (porte la DEL sous le disque)')
    A.add(trimesh.creation.box([8.5, 6, 1.2]).apply_translation([16.5, 0, 114.0]), 'puce', 'codeur_del', g, role='codeur : diode électroluminescente infrarouge (éclaire le disque par-dessous)')
    A.add(trimesh.creation.icosphere(2, 2.0).apply_transform(np.diag([1, 1, 0.6, 1])).apply_translation([16.5, 0, 114.7]), 'del', 'codeur_del', g, role='codeur : lentille de la DEL (faisceau parallèle)')
    fentes = unary_union([box(12.5 + k * 2, -3.6, 13.3 + k * 2, 3.6) for k in range(5)])
    A.add(A.ext(box(11.2, -4.6, 22.2, 4.6).difference(fentes), 117.5, 0.35), 'acier_sombre', 'codeur_reticule', g, role='codeur : réticule fixe (masque à fentes, au ras du disque)')
    A.add(trimesh.creation.box([9.6, 8.4, 1.5]).apply_translation([16.7, 0, 120.25]), 'puce', 'codeur_photodiodes', g, role='codeur : barrette de photodiodes (sous la carte, face au réticule)')
    A.add(A.ext(disc(31).difference(disc(8)), 121, 1.6, True), 'pcb', 'codeur_carte', g, role='codeur : carte électronique')
    for x, y, w, h in ((-14, -6, 8, 8), (-4, 10, 6, 4), (-20, 8, 5, 3)):
        A.add(A.ext(box(x, y, x + w, y + h), 122.6, 1.2), 'puce', 'codeur_puce', g, role='codeur : composants')
    A.add(trimesh.creation.cylinder(4, 14, sections=24).apply_transform(rot(math.pi / 2, [0, 1, 0])).apply_translation([-12, -18, 125]), 'laiton', 'pile_multitour', g, role='pile : garde le compte de tours hors tension (codeur absolu multitour)')
    # Connecteurs puissance et codeur : embases sur le dessus, prises coudées vers l'arrière (bagues moletées)
    A.add(trimesh.creation.box([34, 8, 30]).apply_translation([0, 38.5, 88]), 'peinture_noire', 'bornier', g, role='embase des connecteurs')
    for x, r in ((-8.5, 6.5), (9.5, 5.2)):
        A.add(trimesh.creation.cylinder(r, 9, sections=32).apply_transform(rot(-math.pi / 2, [1, 0, 0])).apply_translation([x, 47, 88]), 'acier_sombre', 'connecteur', g, role='bague du connecteur')
        A.add(trimesh.creation.cylinder(r * 0.92, 12, sections=32).apply_transform(rot(-math.pi / 2, [1, 0, 0])).apply_translation([x, 57, 88]), 'peinture_noire', 'connecteur', g, role='prise coudée')
        A.add(trimesh.creation.cylinder(r * 0.92, 18, sections=32).apply_translation([x, 61, 97 + r * 0.2]), 'peinture_noire', 'connecteur', g, role='prise coudée')
    return g

# =====================================================================================
# 2) Réducteur à onde de déformation (Harmonic Drive) : couronne fixe (Zc dents), flexspline (Zf = Zc − 2),
#    générateur d'onde elliptique sur roulement souple. Rapport Zf / (Zc − Zf) avec la couronne fixe.
def harmonic(A, parent='racine', T=None, nom='hd', Zc=62, m=0.8):
    Zf = Zc - 2; d = m * (Zc - Zf) / 2     # flexion radiale = demi-différence des diamètres primitifs
    g = A.groupe(nom, parent, T, 'réducteur harmonique')
    cs = A.groupe(nom + '_couronne', g, role='couronne rigide (circular spline) : fixe')
    fs = A.groupe(nom + '_flexspline', g, role=f'flexspline : sortie, tourne de −1/{Zf // (Zc - Zf)} du générateur')
    wg = A.groupe(nom + '_generateur_onde', g, role='générateur d’onde : entrée (arbre moteur)')
    rpc = m * Zc / 2
    A.add(A.ext(ring(0, rpc + 9).difference(hd_dentures(Zc, m)[0]).difference(unary_union(
        [Point((rpc + 5.5) * math.cos(k * TAU / 8 + 0.2), (rpc + 5.5) * math.sin(k * TAU / 8 + 0.2)).buffer(1.6) for k in range(8)])), 0, 10, True),
        'acier', 'couronne_dentee', cs, role=f'couronne : {Zc} dents intérieures')
    # Flexspline : couronne de dents déformée en ellipse, jupe mince, diaphragme et moyeu de sortie
    rpf = m * Zf / 2; ri = rpf - 2.2 * m
    A.add(A.ext(hd_dentures(Zc, m)[1].difference(Polygon([((ri + d * math.cos(2 * t)) * math.cos(t), (ri + d * math.cos(2 * t)) * math.sin(t)) for t in np.linspace(0, TAU, 360, endpoint=False)])), 0.5, 9), 'acier', 'flexspline_dents', fs, role=f'flexspline : {Zf} dents, en prise sur le grand axe de l’ellipse')
    A.add(A.rev([(ri - 0.1, 9.5), (ri + 0.6, 9.5), (ri + 0.6, 30), (ri + 0.6, 31), (9, 31), (9, 33), (8, 33), (8, 29.5), (ri - 0.1, 29.5)], True), 'acier', 'flexspline_jupe', fs, role='flexspline : jupe mince et diaphragme (se déforme)')
    A.add(A.tube(5, 12, 29.5, 38, True), 'acier_sombre', 'moyeu_sortie', fs, role='moyeu de sortie')
    # Générateur d'onde : came elliptique, roulement souple (bague mince + billes), moyeu d'entrée
    a, b = ri - 0.2 + d, ri - 0.2 - d       # intérieur du flexspline au grand et au petit axe
    ell = lambda A_, B_: Polygon([(A_ * math.cos(t), B_ * math.sin(t)) for t in np.linspace(0, TAU, 240, endpoint=False)])
    A.add(A.ext(ell(a, b).difference(ell(a - 0.9, b - 0.9)), 1.5, 7), 'acier', 'roulement_souple_bague', wg, role='roulement souple : bague extérieure mince (suit l’ellipse)')
    rb = 1.6; ap, bp = a - 0.9 - rb, b - 0.9 - rb                       # ellipse des centres des billes
    A.add(billes(0, rb, 5, 22, ell=(ap, bp)), 'acier', 'roulement_souple_billes', wg, role='roulement souple : billes')
    # Détails du générateur d'onde (2026-12-07, docs/PHYSIQUE.md § 3.4, catalogue Harmonic Drive) : cage du roulement souple (peigne
    # en polymère qui tient l'écart des billes), bague intérieure mince frettée sur la came, et accouplement d'Oldham entre le moyeu
    # et la came : le croisillon coulisse dans deux directions perpendiculaires et rattrape le défaut d'alignement de l'arbre moteur.
    alveoles = unary_union([Point(ap * math.cos(k * TAU / 22), bp * math.sin(k * TAU / 22)).buffer(rb + 0.12, resolution=6) for k in range(22)])
    A.add(A.ext(ell(ap + 0.5, bp + 0.5).difference(ell(ap - 0.5, bp - 0.5)).difference(alveoles), 3.3, 3.4), 'polyamide', 'roulement_souple_cage', wg, role='roulement souple : cage (tient l’écart entre les billes)')
    ac, bc = a - 0.9 - 2 * rb - 0.8, b - 0.9 - 2 * rb - 0.8             # la came, sous la bague intérieure de 0,8 mm
    A.add(A.ext(ell(ac + 0.8, bc + 0.8).difference(ell(ac, bc)), 1.5, 7), 'acier', 'roulement_souple_bague', wg, role='roulement souple : bague intérieure mince (frettée sur la came)')
    A.add(A.ext(ell(ac, bc).difference(disc(9.4)).difference(box(-2.2, -12.6, 2.2, 12.6)), 1.5, 7), 'acier_phosphate', 'came_elliptique', wg, role='came elliptique du générateur d’onde (deux rainures pour le croisillon d’Oldham)')
    croisillon = ring(6.3, 9.2).union(box(-2, -12.4, 2, 12.4).difference(disc(6.3))).difference(box(-8.4, -1.7, 8.4, 1.7))
    A.add(A.ext(croisillon, 2, 4.6), 'polyamide', 'oldham', wg, role='accouplement d’Oldham : croisillon flottant entre le moyeu et la came')
    moyeu = [A.tube(4, 6.1, -6, 7, False, 48), A.ext(box(-8.2, -1.55, 8.2, 1.55).difference(disc(5)), 2, 4.6)]
    A.add(trimesh.util.concatenate(moyeu), 'acier_sombre', 'moyeu_entree', wg, role='moyeu d’entrée (serré sur l’arbre moteur ; ses deux tenons entraînent le croisillon)')
    # Unité complète (2026-12-07), comme les « unités » Harmonic Drive des robots (type CSG-2UH) : un roulement à rouleaux croisés porte le
    # bras (efforts radiaux, axiaux et moments) ; sa bague intérieure et la bride de sortie sont vissées au fond du flexspline ; sa bague
    # extérieure, par une entretoise, à la couronne. Joint à lèvre côté sortie. Même enveloppe que le réducteur seul (rayon 34, z de −6 à 38).
    rx_i, rx_o, zr0, zr1 = rpf + 1.2, rpc + 9, 18.5, 29          # bagues de 2,8 mm ; entre elles, la couronne de rouleaux
    A.add(A.tube(rx_o - 2.8, rx_o, zr0, zr1, True), 'acier', 'rouleaux_croises_bague_ext', cs, role='roulement à rouleaux croisés : bague extérieure (fixe)')
    A.add(A.tube(rx_i, rx_i + 2.8, zr0 - 1, zr1 + 1, True), 'acier', 'rouleaux_croises_bague_int', fs, role='roulement à rouleaux croisés : bague intérieure (tourne avec la sortie)')
    rm_, zc_, n_ = (rx_i + rx_o) / 2, (zr0 + zr1) / 2, 34
    rouleaux = []
    for k in range(n_):
        t = k * TAU / n_
        er, ez = np.array([math.cos(t), math.sin(t), 0.0]), np.array([0.0, 0.0, 1.0])
        ax = (er + (1 if k % 2 else -1) * ez) / math.sqrt(2)                      # axes alternés à ±45° : les rouleaux se croisent
        c = trimesh.creation.cylinder(1.45, 2.9, sections=12)
        R_ = trimesh.geometry.align_vectors([0, 0, 1], ax); c.apply_transform(R_); c.apply_translation(rm_ * er + zc_ * ez); rouleaux.append(c)
    A.add(trimesh.util.concatenate(rouleaux), 'acier', 'rouleaux_croises_rouleaux', fs, role='roulement à rouleaux croisés : rouleaux (axes croisés à 90°)')
    A.add(A.tube(rx_o - 2.8, rx_o, 10, zr0, True), 'acier_sombre', 'entretoise', cs, role='entretoise entre couronne et roulement')
    A.add(A.tube(12, rx_i + 2.8, 31, 36, True), 'alu', 'bride_sortie', fs, role='bride de sortie (on y visse le segment mené)')
    A.add(A.tube(rx_i + 3, rx_o - 3, zr1 + 0.2, zr1 + 2, True), 'caoutchouc', 'joint_levre', cs, role='joint à lèvre : garde la graisse, arrête la poussière')
    vis_ = [trimesh.creation.cylinder(1.6, 2.4, sections=12).apply_translation([(rx_i - 3) * math.cos(k * TAU / 8 + 0.2), (rx_i - 3) * math.sin(k * TAU / 8 + 0.2), 37.2]) for k in range(8)]
    A.add(trimesh.util.concatenate(vis_), 'acier_sombre', 'vis_bride', fs, role='vis de la bride de sortie (8 × M3)')
    A.info.setdefault('rapports', {})[nom] = {'entree': nom + '_generateur_onde', 'sortie': nom + '_flexspline', 'fixe': nom + '_couronne', 'rapport': Zf / (Zc - Zf), 'sens': 'inverse'}
    return g

# =====================================================================================
# 3) Réducteur RV (cycloïdal à deux étages, type Nabtesco) : pignon d'entrée, 3 roues sur 3 vilebrequins,
#    2 disques cycloïdaux décalés de 180°, couronne à broches (une de plus que de lobes), porte-satellites de sortie.
def rv(A, parent='racine', T=None, nom='rv', Np=40, R=60.0, rp=3.0, e=1.3):
    g = A.groupe(nom, parent, T, 'réducteur RV')
    bo = A.groupe(nom + '_boitier', g, role='boîtier et broches : fixe')
    so = A.groupe(nom + '_sortie', g, role='porte-satellites : sortie')
    en = A.groupe(nom + '_entree', g, role='pignon d’entrée : arbre moteur')
    Zs, Zp = 34, 30; rcrank = (Zs + Zp) / 2                  # 1er étage : soleil 34 dents, 3 roues de 30 dents, module 1
    pignon, roues = rv_engrenage(Zs, Zp)
    # Boîtier : couronne à rainures, broches
    A.add(A.ext(ring(R + 1.2, R + 17).union(ring(R + 1.2, R + 17)).difference(unary_union([Point(R * math.cos(k * TAU / Np), R * math.sin(k * TAU / Np)).buffer(rp) for k in range(Np)])), 2, 30, True), 'fonte', 'boitier', bo, role=f'boîtier : {Np} rainures de broches')
    A.add(A.ext(ring(R + 8, R + 22), 12, 8, True), 'fonte', 'bride_boitier', bo, role='bride de fixation du boîtier')
    for k in range(Np):
        t = k * TAU / Np
        A.add(A.rev([(0, 2), (rp - 0.6, 2), (rp, 2.6), (rp, 31.4), (rp - 0.6, 32), (0, 32)], False, 16).apply_translation([R * math.cos(t), R * math.sin(t), 0]), 'acier_rectifie', 'broche', bo, role=f'broches ({Np}) : dents de la couronne')
    # Disques cycloïdaux : Np − 1 lobes, décalés de +e et −e
    cyc = cycloide(Np, R, rp, e)
    for i, (z0, s) in enumerate(((4, 1), (18, -1))):
        dg = A.groupe(f'{nom}_disque_{i + 1}', g, tr([s * e, 0, 0]), role=f'disque cycloïdal {i + 1} : orbite d’excentricité e (déphasé de 180°)')
        trous = unary_union([Point(rcrank * math.cos(k * TAU / 3), rcrank * math.sin(k * TAU / 3)).buffer(9.2) for k in range(3)] +
                            [Point(rcrank * math.cos(k * TAU / 3 + TAU / 6), rcrank * math.sin(k * TAU / 3 + TAU / 6)).buffer(10 + e) for k in range(3)] + [disc(14)])
        A.add(A.ext(cyc.difference(trous), z0, 10), 'acier', 'disque_cycloidal', dg, role=f'disque cycloïdal : {Np - 1} lobes')
    # Vilebrequins : arbre, deux cames excentrées (±e), roulements à aiguilles, roue d'entrée du 2e étage
    for k in range(3):
        t = k * TAU / 3
        vg = A.groupe(f'{nom}_vilebrequin_{k + 1}', g, tr([rcrank * math.cos(t), rcrank * math.sin(t), 0]), role=f'vilebrequin {k + 1} : tourne sur lui-même (rapport du 1er étage) et entraîne les disques')
        A.add(A.rev([(0, -14), (5, -14), (5, 36), (0, 36)], False, 32), 'acier', 'vilebrequin_arbre', vg, role='vilebrequin')
        for z0, s in ((4, 1), (18, -1)):
            A.add(trimesh.creation.cylinder(8, 10, sections=40).apply_translation([s * e, 0, z0 + 5]), 'acier_sombre', 'came_excentrique', vg, role='came excentrée')
            A.add(A.tube(8, 9.2, z0 + 0.5, z0 + 9.5, False, 40).apply_translation([s * e, 0, 0]), 'laiton', 'aiguilles', vg, role='roulement à aiguilles')
        roue = affinity.translate(roues[k], -rcrank * math.cos(t), -rcrank * math.sin(t))
        A.add(A.ext(roue.difference(disc(5)), -12, 7),'acier', 'roue_1er_etage', vg, role=f'roue de {Zp} dents (1er étage)')
    # Porte-satellites (sortie) : deux plateaux reliés par 3 colonnes qui traversent les disques
    A.add(A.ext(disc(R - 4).difference(unary_union([Point(rcrank * math.cos(k * TAU / 3), rcrank * math.sin(k * TAU / 3)).buffer(5.5) for k in range(3)] + [disc(12)])), -3, 6, False), 'acier_phosphate', 'plateau_avant', so, role='porte-satellites : plateau côté entrée')
    A.add(A.ext(disc(R - 4).difference(unary_union([Point(rcrank * math.cos(k * TAU / 3), rcrank * math.sin(k * TAU / 3)).buffer(5.5) for k in range(3)] + [disc(10)])), 29, 8, True), 'acier_phosphate', 'plateau_sortie', so, role='porte-satellites : plateau de sortie (on y fixe le bras)')
    for k in range(3):
        t = k * TAU / 3 + TAU / 6
        A.add(trimesh.creation.cylinder(9.5, 26, sections=32).apply_translation([rcrank * math.cos(t), rcrank * math.sin(t), 16]), 'acier_phosphate', 'colonne', so, role='colonne du porte-satellites')
    roulement(A, 'roulement_principal_avant', bo, R - 5, R + 1.5, -3, 6, True, 'roulement principal à contact oblique')
    roulement(A, 'roulement_principal_arriere', bo, R - 5, R + 1.5, 30, 6, True, 'roulement principal à contact oblique')
    # Entrée : arbre et pignon soleil
    A.add(A.rev([(0, -60), (6, -60), (6, -4), (0, -4)], False, 32), 'acier', 'arbre_entree', en, role='arbre d’entrée (moteur)')
    A.add(A.ext(pignon.difference(disc(6)), -12, 7), 'acier', 'pignon_entree', en, role=f'pignon soleil {Zs} dents')
    r1 = Zp / Zs; ratio = 1 + r1 * Np                       # RV : i = 1 + (Zp/Zs)·Np  (boîtier fixe, sortie sur le porte-satellites)
    A.info.setdefault('rapports', {})[nom] = {'entree': nom + '_entree', 'sortie': nom + '_sortie', 'fixe': nom + '_boitier', 'rapport': round(ratio, 2),
        'premier_etage': round(r1, 3), 'excentricite_mm': e, 'broches': Np, 'lobes': Np - 1,
        'animation': 'entrée θ ; vilebrequins tournent de −θ·Zs/Zp autour de leur axe, en orbitant avec la sortie ; disques : translation e·(cos φ, sin φ) avec φ = angle des vilebrequins, plus la rotation de sortie ; sortie θ/i'}
    return g

# =====================================================================================
# 4) Vis à billes cannelée du SCARA (axes 3 et 4) : une seule tige, écrou de vis (monte/descend) et écrou de
#    cannelure (tourne), chacun entraîné par son moteur et sa courroie crantée.
def poulie(A, N, rp, z0, h, alesage, phase):
    """Poulie crantée (dents basses, type HTD) de rayon primitif rp, une dent centrée sur « phase », avec ses deux joues."""
    dents = A.ext(denture(N, 2 * rp / N, True, phase=phase, haut=0.6).difference(disc(alesage)), z0 + 0.9, h - 1.8)
    joues = [A.ext(ring(alesage, rp + 2.4), z, 0.9) for z in (z0, z0 + h - 0.9)]
    return trimesh.util.concatenate([dents] + joues)

def courroie_pas(c1, r1, c2, r2, pas):
    """(pas ajusté, nombre de dents) d'une courroie fermée autour de deux poulies : la longueur primitive compte un nombre entier de pas."""
    C = math.dist(c1, c2); g = math.acos((r1 - r2) / C)
    L = 2 * C * math.sin(g) + r1 * (TAU - 2 * g) + r2 * 2 * g
    n = round(L / pas)
    return L / n, n

def courroie(c1, r1, c2, r2, pas):
    """Courroie crantée (contour 2D) et calage des deux poulies. Crans trapézoïdaux de 1,3 mm sur la face intérieure, dos à 2 mm du
    primitif. Rend (polygone, angle d'une gorge de la poulie 1, angle d'une gorge de la poulie 2)."""
    C = math.dist(c1, c2); g = math.acos((r1 - r2) / C); b = math.atan2(c2[1] - c1[1], c2[0] - c1[0])
    p, n = courroie_pas(c1, r1, c2, r2, pas)
    a1, brin, a2 = r1 * (TAU - 2 * g), C * math.sin(g), r2 * 2 * g           # arc 1, brin droit, arc 2, brin droit
    u = lambda a: np.array([math.cos(a), math.sin(a)])

    def point(s):                                                            # (point primitif, normale sortante), sens direct
        if s < a1:
            t = b + g + s / r1
            return c1 + r1 * u(t), u(t)
        s -= a1
        if s < brin:
            return c1 + r1 * u(b - g) + (c2 + r2 * u(b - g) - c1 - r1 * u(b - g)) * s / brin, u(b - g)
        s -= brin
        if s < a2:
            t = b - g + s / r2
            return c2 + r2 * u(t), u(t)
        s -= a2
        return c2 + r2 * u(b + g) + (c1 + r1 * u(b + g) - c2 - r2 * u(b + g)) * s / brin, u(b + g)

    c1, c2 = np.array(c1, float), np.array(c2, float)
    dos, crans = [], []
    for i in range(n * 8):
        s = i * p / 8
        q, nq = point(s)
        cran = min(1.0, max(0.0, (0.3 - abs((s / p) % 1.0 - 0.5)) / 0.12))   # 0 : fond ; 1 : sommet du cran (au milieu du pas)
        dos.append(q + 2.0 * nq); crans.append(q + (0.75 - 1.3 * cran) * nq)
    s2 = a1 + brin
    gorge1 = b + g + 0.5 * p / r1
    gorge2 = b - g + ((math.ceil(s2 / p - 0.5) + 0.5) * p - s2) / r2
    return Polygon(dos).difference(Polygon(crans)), gorge1, gorge2

def vis_cannelee(A, parent='racine', T=None, nom='scara_j3j4'):
    g = A.groupe(nom, parent, T, 'vis à billes cannelée (SCARA axes 3 et 4)')
    tige = A.groupe(nom + '_tige', g, role='tige : monte et descend (axe 3), tourne (axe 4)')
    ev = A.groupe(nom + '_ecrou_vis', g, role='écrou de vis à billes : tourné par le moteur 3 (mouvement vertical)')
    ec = A.groupe(nom + '_ecrou_cannelure', g, role='écrou de cannelure : tourné par le moteur 4 (rotation de la tige)')
    A.add(A.rev([(0, -160), (10, -160), (10, 170), (0, 170)], False, 48), 'acier', 'tige', tige, role='tige rectifiée')
    A.add(helice(10.1, 16, -155, 165, 1.3, 36), 'acier_sombre', 'gorge_helicoidale', tige, role='gorge hélicoïdale de la vis à billes (pas 16 mm)')
    for k in range(3):
        A.add(trimesh.creation.box([2.2, 2.2, 325]).apply_translation([9.6 * math.cos(k * TAU / 3 + 0.5), 9.6 * math.sin(k * TAU / 3 + 0.5), 5]), 'acier_sombre', 'cannelure', tige, role='cannelures à billes (empêchent la tige de tourner dans l’écrou de cannelure)')
    A.add(A.rev([(10.4, 20), (18, 20), (18, 56), (27, 56), (27, 62), (10.4, 62)], True), 'acier_sombre', 'ecrou_vis', ev, role='écrou de vis à billes (billes recirculées)')
    A.add(billes(10.9, 1.2, 38, 22), 'acier', 'billes_vis', ev, role='billes de la vis')
    pas = TAU * 24 / 40                                                       # même pas sur les poulies de 40 et de 16 dents
    courroies = [courroie((0, 0), 24, (92, cy), 9.6, pas) for cy in (-26, 26)]
    phase = lambda gorge, N: gorge - math.pi / N                              # une dent de poulie à un demi-pas d'une gorge
    A.add(poulie(A, 40, 24, 64, 10, 11, phase(courroies[0][1], 40)), 'alu', 'poulie_vis', ev, role='poulie crantée 40 dents')
    A.add(A.rev([(10.4, 100), (17, 100), (17, 134), (26, 134), (26, 140), (10.4, 140)], True), 'acier_sombre', 'ecrou_cannelure', ec, role='écrou de cannelure à billes')
    A.add(poulie(A, 40, 24, 88, 10, 11, phase(courroies[1][1], 40)), 'alu', 'poulie_cannelure', ec, role='poulie crantée 40 dents')
    # Détails des deux écrous (2026-12-07, docs/PHYSIQUE.md § 3.6, THK BNS) : joints racleurs aux deux bouts, tube de recirculation
    # des billes sur l'écrou de vis, trois rangées de billes dans l'écrou de cannelure (en face des trois cannelures de la tige).
    for z in (18.4, 62):
        A.add(A.tube(10.3, 14.5, z, z + 1.6, True), 'caoutchouc', 'ecrou_vis_joint', ev, role='joint racleur de l’écrou de vis (garde la graisse, chasse la poussière)')
    arc = np.array([[19.3 * math.cos(t), 19.3 * math.sin(t), 24 + 16 * (t - 1.9) / 1.6] for t in np.linspace(1.9, 3.5, 24)])
    arc = np.concatenate([[[17 * math.cos(1.9), 17 * math.sin(1.9), 24]], arc, [[17 * math.cos(3.5), 17 * math.sin(3.5), 40]]])
    A.add(trimesh.creation.sweep_polygon(Point(0, 0).buffer(1.7, resolution=4), arc), 'acier', 'ecrou_vis_recirculation', ev, role='tube de recirculation : ramène les billes au début de leur circuit')
    for z in (98.4, 140):
        A.add(A.tube(10.3, 14.5, z, z + 1.6, True), 'caoutchouc', 'ecrou_cannelure_joint', ec, role='joint racleur de l’écrou de cannelure')
    rangs = [trimesh.creation.icosphere(1, 1.2).apply_translation([10.9 * math.cos(k * TAU / 3 + 0.5), 10.9 * math.sin(k * TAU / 3 + 0.5), 104 + j * 3.4]) for k in range(3) for j in range(9)]
    A.add(trimesh.util.concatenate(rangs), 'acier', 'ecrou_cannelure_billes', ec, role='billes de la cannelure (trois rangées, une par cannelure de la tige)')
    roulement(A, 'roulement_ecrou_vis', g, 18, 26, 44, 10, True, 'roulement de l’écrou de vis')
    roulement(A, 'roulement_ecrou_cannelure', g, 17, 25, 122, 10, True, 'roulement de l’écrou de cannelure')
    # Deux moteurs côte à côte et leurs courroies
    for k, (cy, z, n) in enumerate(((-26, 64, '3'), (26, 88, '4'))):
        c = (92, cy)
        mg = A.groupe(f'{nom}_moteur_{n}', g, tr([c[0], c[1], 0]), role=f'moteur de l’axe {n}')
        A.add(A.rev([(0, z + 12), (15, z + 12), (15, z + 70), (12, z + 74), (0, z + 74)], False, 48), 'alu_noir', 'moteur_corps', mg, role=f'servomoteur de l’axe {n}')
        A.add(A.ext(box(-17, -17, 17, 17).difference(disc(4)), z + 10, 3), 'alu', 'moteur_bride', mg, role='bride du moteur')
        pm = A.groupe(f'{nom}_poulie_moteur_{n}', mg, role=f'poulie motrice de l’axe {n} : tourne 2,5 fois plus vite que l’écrou')
        A.add(poulie(A, 16, 9.6, z, 10, 3, phase(courroies[k][2], 16)), 'alu', 'poulie_moteur', pm, role='poulie motrice 16 dents')
        A.add(A.ext(courroies[k][0], z + 1, 8), 'courroie','courroie_crantee', g, role=f'courroie crantée de l’axe {n} (rapport 40/16 = 2,5)')
    A.info.setdefault('rapports', {})[nom] = {'poulies': '16 → 40 dents (2,5)', 'pas_vis_mm': 16,
        'animation': 'axe 4 seul : tourner l’écrou de cannelure ET l’écrou de vis du même angle (sinon la tige monte) ; axe 3 : tourner l’écrou de vis seul ; z = pas × tours relatifs'}
    return g

# =====================================================================================
# 5) Delta : bout d'avant-bras (deux tiges carbone, coupelles sur rotules, ressorts qui les tiennent serrées)
#    et 4e axe télescopique à deux cardans.
def delta_details(A, parent='racine', nom='delta'):
    g = A.groupe(nom + '_rotules', parent, tr([0, 0, 0]), 'liaison rotule de l’avant-bras')
    for s in (-1, 1):
        y = s * 30
        A.add(trimesh.creation.icosphere(3, 6).apply_translation([0, y, 0]), 'acier', 'rotule_bille', g, role='bille de la rotule (sur la barre du coude)')
        A.add(A.rev([(0, 2), (4, 2), (7.6, -1), (7.6, -4), (6.2, -4), (6.2, -1), (0, 6)], False, 40).apply_transform(rot(math.pi, [1, 0, 0])).apply_translation([0, y, 0]), 'plastique', 'rotule_coupelle', g, role='coupelle de la rotule')
        A.add(trimesh.creation.cylinder(4.5, 170, sections=24).apply_translation([0, y, -95]), 'carbone', 'tige_carbone', g, role='tige d’avant-bras en carbone')
    A.add(trimesh.creation.box([8, 60, 3]).apply_translation([0, 0, 0]), 'acier', 'barre_coude', g, role='barre du coude (porte les deux billes)')
    for z in (-14, -176):
        sp = helice(2.4, 1.6, -22, 22, 0.45, 18).apply_transform(rot(math.pi / 2, [1, 0, 0])).apply_translation([0, 0, z])
        A.add(sp, 'ressort', 'ressort_rappel', g, role='ressort qui serre les deux coupelles sur leurs billes')
    # 4e axe : arbre télescopique (tube + barre cannelée) entre deux cardans
    ax = A.groupe(nom + '_axe4', parent, tr([140, 0, 0]), 'arbre télescopique du 4e axe (rotation de l’outil)')
    def cardan(z, n):
        cg = A.groupe(f'{nom}_cardan_{n}', ax, tr([0, 0, z]), role='cardan')
        for zz, a in ((7, 0), (-7, math.pi / 2)):
            A.add(A.rev([(0, zz - 3 * np.sign(zz)), (6, zz - 3 * np.sign(zz)), (6, zz), (0, zz)], False, 32), 'acier', 'chape_moyeu', cg, role='chape')
            for s in (-1, 1):
                A.add(trimesh.creation.box([3, 4, 9]).apply_transform(rot(a, [0, 0, 1])).apply_translation([s * 5 * math.cos(a), s * 5 * math.sin(a), zz * 0.5]), 'acier', 'chape_oreille', cg, role='oreilles de la chape')
        A.add(trimesh.creation.cylinder(1.4, 12, sections=12).apply_transform(rot(math.pi / 2, [0, 1, 0])), 'acier_sombre', 'croisillon', cg, role='croisillon')
        A.add(trimesh.creation.cylinder(1.4, 12, sections=12).apply_transform(rot(math.pi / 2, [1, 0, 0])), 'acier_sombre', 'croisillon', cg, role='croisillon')
    cardan(0, 1); cardan(-190, 2)
    A.add(A.tube(5, 7, -100, -10), 'alu', 'tube_telescopique', ax, role='tube extérieur')
    A.add(A.ext(Polygon([(5 * math.cos(t) * (1 if (i // 6) % 2 else 0.8), 5 * math.sin(t) * (1 if (i // 6) % 2 else 0.8)) for i, t in enumerate(np.linspace(0, TAU, 72, endpoint=False))]), -180, 120), 'acier', 'barre_cannelee', ax, role='barre cannelée (coulisse dans le tube)')
    return g

# =====================================================================================
# 6) Articulation de cobot (type poignet de 6 axes ou axe de SCARA) : moteur sans carcasse sur arbre creux,
#    frein, codeur moteur, Harmonic Drive, roulement à rouleaux croisés, codeur de sortie, carte de commande.
def articulation_cobot(A, parent='racine', nom='cobot'):
    g = A.groupe(nom, parent, role='articulation intégrée de cobot')
    r = A.groupe(nom + '_rotor', g, role='rotor sur arbre creux : vitesse moteur')
    A.add(A.rev([(40.5, -42), (46, -42), (46, 98), (40.5, 98)], True), 'alu', 'carter', g, role='carter de l’articulation')
    A.add(A.tube(30, 46, 98, 104, True), 'alu', 'couvercle_arriere', g, role='couvercle arrière')
    # Moteur sans carcasse (couple) : stator collé dans le carter, rotor à aimants
    enc = [affinity.rotate(box(25.5, -2.2, 33, 2.2), k * 20, origin=(0, 0)) for k in range(18)]
    A.add(A.ext(ring(25, 40.5).difference(unary_union(enc)), 22, 34, True), 'toles', 'stator_sans_carcasse', g, role='moteur couple sans carcasse : stator (18 encoches)')
    A.add(A.ext(unary_union([e.buffer(-0.45) for e in enc]), 22, 34, True), 'cuivre', 'bobinage', g, role='bobinage')
    for z0, z1 in ((17, 22), (56, 61)):
        A.add(A.rev([(26, z0), (33, z0), (33, z1), (26, z1)], True), 'cuivre', 'tete_bobines', g, role='têtes de bobines')
    A.add(A.tube(11, 21.2, 20, 60), 'acier_sombre', 'culasse_rotor', r, role='culasse du rotor')
    for k in range(10):
        a0, a1 = k * 36 + 2, k * 36 + 34
        arc = Polygon([(rr * math.cos(math.radians(a)), rr * math.sin(math.radians(a))) for rr, a in [(21.2, a) for a in np.linspace(a0, a1, 10)] + [(24.4, a) for a in np.linspace(a1, a0, 10)]])
        A.add(A.ext(arc, 22, 34), 'aimant_n' if k % 2 else 'aimant_s', 'aimant', r, role='aimants (10 pôles)')
    A.add(A.tube(8.5, 11, -6, 100, False, 48), 'acier', 'arbre_creux_moteur', r, role='arbre creux du moteur (porte le générateur d’onde)')
    A.add(A.tube(5.5, 7.5, -40, 106, False, 40), 'plastique', 'tube_passage_cables', g, role='tube fixe : passage des câbles au centre')
    roulement(A, 'roulement_moteur', g, 11, 18, 64, 6)
    # Frein (à manque de courant) et codeur moteur
    A.add(A.tube(14, 34, 72, 80, True), 'fonte', 'frein', g, role='frein à manque de courant')
    A.add(A.tube(12, 32, 81, 83), 'friction', 'frein_disque', r, role='disque de frein')
    A.add(A.tube(11, 30, 88, 88.8), 'verre', 'codeur_moteur_disque', r, role='codeur moteur (haute résolution, côté rapide)')
    A.add(A.ext(disc(39).difference(disc(12)), 92, 1.6, True), 'pcb', 'carte_commande', g, role='carte variateur et codeurs (commande du moteur dans le bras)')
    for x, y, w, h in ((-28, -10, 12, 12), (-10, 22, 9, 6), (16, -24, 10, 8)):
        A.add(A.ext(box(x, y, x + w, y + h), 93.6, 1.8), 'puce', 'composant', g, role='composants de puissance et de calcul')
    # Harmonic Drive à l'avant et sortie
    harmonic(A, g, tr([0, 0, -30]) @ rot(math.pi, [1, 0, 0]) @ tr([0, 0, -14]), nom + '_hd', Zc=82, m=0.7)
    s = A.groupe(nom + '_sortie', g, role='bride de sortie (vitesse divisée par le rapport du Harmonic Drive)')
    A.add(A.tube(9, 40, -68, -60, True), 'alu', 'bride_sortie', s, role='bride de sortie')
    # Capteur de couple à rayons : moyeu vissé à la sortie du réducteur, jante vissée à la bride ; les quatre rayons fléchissent sous le
    # couple et des jauges de contrainte collées sur leur face mesurent cette flexion (pont de Wheatstone)
    rayons = [affinity.rotate(box(17, -2.6, 33, 2.6), k * 90 + 45, origin=(0, 0)) for k in range(4)]
    A.add(A.ext(unary_union([ring(9, 18), ring(32, 40)] + rayons), -60, 5, True), 'acier_rectifie', 'capteur_couple_flexion', s, role='capteur de couple : corps d’épreuve (moyeu, quatre rayons, jante)')
    for k in range(4):
        jauge = affinity.rotate(box(22, -1.8, 28, 1.8), k * 90 + 45, origin=(0, 0))
        A.add(A.ext(jauge, -55, 0.25), 'laiton', 'capteur_couple_jauge', s, role='capteur de couple : jauge de contrainte collée sur un rayon')
    A.add(A.tube(30, 31, -43, -42.2), 'verre', 'codeur_sortie_anneau', s, role='codeur de sortie (absolu, mesure la position réelle après le réducteur)')
    A.add(A.ext(box(30, -4, 38, 4), -42, 4), 'puce', 'codeur_sortie_tete', g, role='codeur de sortie : tête de lecture')
    roulement(A, 'roulement_rouleaux_croises', g, 33, 40.5, -44, 8, True, 'roulement à rouleaux croisés (porte les efforts du bras)')
    return g

MODELES = {
    'servomoteur_ac': lambda A: servomoteur(A),
    'harmonic_drive': lambda A: harmonic(A),
    'reducteur_rv': lambda A: rv(A),
    'scara_vis_a_billes_cannelee': lambda A: vis_cannelee(A),
    'delta_rotules_et_axe4': lambda A: delta_details(A),
    'articulation_cobot': lambda A: articulation_cobot(A),
}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    seuls = sys.argv[2:]                                           # noms de MODELES à refaire (par défaut : tous)
    os.makedirs(out, exist_ok=True)
    for nom, f in MODELES.items():
        if seuls and nom not in seuls:
            continue
        for cut in (False, True):
            A = Asm(cut); f(A)
            p = os.path.join(out, f'{nom}_{"ecorche" if cut else "entier"}.glb')
            A.sc.export(p)
            tri = sum(len(g.faces) for g in A.sc.geometry.values())
            print(f'{os.path.basename(p):45} {len(A.sc.graph.nodes_geometry):4} pièces {tri:7} tri {os.path.getsize(p) / 1e6:5.2f} Mo')
        json.dump(A.info, open(os.path.join(out, nom + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
