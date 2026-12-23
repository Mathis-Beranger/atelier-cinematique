"""Modèles réalistes de l'atelier : glb_realiste/ → glb_atelier/atelier_modeles.glb (+ .b64.txt pour l'inclure dans le HTML).

Chaque robot choisi est déformé pour tomber EXACTEMENT sur les cotes de l'atelier (les leçons, le MGD et le MGI ne changent pas) :
  - SCARA  : FANUC SR-3iA, bras 1 allongé 200 → 250, posé sur une rehausse de 216 mm (bride à 66 mm au-dessus du point piloté) ; bas de
             la tige et butées de l'axe 3 d'après FANUC, tige allongée de 80 mm pour la course de l'atelier (250 mm ; le robot : 200 mm) ;
  - 3R     : FANUC SR-3iA à l'échelle 0,75, bras 150 → 170 et 150 → 130, axe 4 = θ3 (l'équerre et le stylo sont dessinés dans l'atelier) ;
  - 6 axes : FANUC LR Mate 200iD, bras 330 → 300, avant-bras 335 → 300, décalages d'épaule (50) et de coude (35) ramenés sur l'axe
             par cisaillement progressif, nez du poignet raccourci (bride à 48,5 mm du centre W, comme la bride de l'atelier).
  - organes (servomoteur, Harmonic Drive, réducteur RV) pour le 2R et le Delta « de labo », sans les pièces invisibles les plus lourdes.

Les étirements gardent les moyeux ronds : seule la partie entre deux moyeux s'allonge ou se raccourcit (application affine par morceaux).
Les normales suivent la déformation (inverse transposée du jacobien, calculé par différences finies).

Repère de sortie : celui de l'atelier, Z vers le haut, en mm. Un nœud par robot (r6, scara, r3), un enfant par segment (seg0…seg6) dont les sommets
sont exprimés dans le repère du groupe correspondant de l'atelier à q = 0. Organes : nœud par organe, enfants « fixe » et « tourne ».
Normales en int16 normalisés (KHR_mesh_quantization), codées sur 2 × 11 bits dans le fichier (glbio.compacter) : sur 8 bits, leur pas de 0,45° faisait des bandes dans les reflets.

Réalisme (2026-12-07) :
  - occlusion ambiante précalculée par sommet (lancer de rayons Embree, 160 rayons par sommet, portée limitée) : elle assombrit
    les creux, les jonctions entre segments, le pied du robot. Rangée dans le 4e nombre des normales (qui servait de bourrage)
    et déclarée comme attribut glTF « _AO » (SHORT normalisé, même vue) : le fichier ne grossit pas ;
  - marquages (« FANUC », « SR-3iA ») : copies des triangles de la peinture sous un rectangle, décollées de 0,25 mm,
    avec des coordonnées de texture projetées ; matériau « decal|<texte>|<couleur> », dont l'atelier dessine la texture ;
  - visserie (2026-12-08) : une tête à six pans creux noyée dans chaque lamage vide des carters du LR Mate (visserie.py) ;
  - plaques signalétiques et triangles de danger (2026-12-08) : décalques « @plaque:<robot> » et « @danger », dessinés par l'atelier ;
  - « FANUC Robot LR Mate » sur l'avant-bras : c'est le lettrage EN RELIEF du modèle CAO (0,2 mm), peint en noir (lettrage()).
  Il faut trimesh et embreex pour l'occlusion et les décalques : ils sont dans outils/.venv (voir le README) ; sans eux, le GLB
  sort sans occlusion ni décalques (le lettrage peint reste).
  - cartes de détail (2026-12-09, cuisson.py + cuisson_blender.py) : Blender déplie chaque modèle dans un atlas et y cuit une carte
    de normales qui arrondit les arêtes vives et une carte de masques (occlusion fine, arêtes saillantes, creux) ; l'atelier en tire
    l'usure des arêtes et la poussière des creux. Sans Blender, le GLB sort sans ces cartes.

Deux qualités (2026-12-09), mêmes modèles, mêmes cotes :
  - « autonome » (par défaut) : glb_atelier/atelier_modeles.glb, un seul GLB embarqué en base64 dans atelier_autonome.html ; budget
    serré (le fichier autonome reste sous 50 Mo) ;
  - « site » (--qualite site) : glb_site/, un GLB par modèle et par niveau (robots/<robot>.glb ; organes/<organe>.glb pour ce que
    l'atelier montre, organes/<organe>_interieur.glb pour ce que seuls l'écorché et l'inspecteur montrent), les cartes cuites à part
    en WebP (partagées par les deux fichiers d'un organe), et glb_site/sommaire.json, que lit outils/construire.py --site. Organes
    plus fins (glb/interieurs/proceduraux_site/ s'il existe : faire_organes_blender.py --site, puis realiser_glb.py), atlas cuits
    plus fins (cuisson.py, familles « *_site »). Les robots y sont ceux du fichier autonome, sauf le capot du bras 2 du SCARA
    (2026-12-10) : une vraie coque de 3 mm, creuse, à part avec ce qu'elle emporte (GROUPES_SITE, carters.py) ; de même le socle, son
    coffret arrière et sa plaque, le bras 1, son capot de l'axe 1 et le couvercle du réducteur J2 (socle_bras1_sr3ia : fonte d'aluminium
    de 3,2 mm, intérieur en fonte brute).

Les GLB sont écrits compacts (2026-12-21, extension ATELIER_compact : glbio.compacter), quatre à cinq fois plus légers ; glbio.charger les rend
comme des GLB ordinaires.

Usage : outils/.venv/Scripts/python.exe outils/modeles/faire_atelier_glb.py [--qualite site]     (≈ 1 min ; 5 à 10 min la première fois : cuisson)
        outils/.venv/Scripts/python.exe outils/modeles/faire_atelier_glb.py --recoder            (repasse en compact les GLB déjà là, ≈ 1 min)
"""
import json, os, re, sys
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from glbio import charger, accesseur, Ecrivain, compacter, emballer, est_compact
from visserie import poser_vis, tete_chc, tete_hex
from cuisson import cuire
from carters import (contour_plan, coque, composantes, couper, effacer_marches, extruder, faces_dans_forme, fermer, fleches, garder, nervure, normale_milieu, normales_ponderees, orienter, percer,
                     percer_forme, reparer_trous, revolution, sans_eclats, souder)

ICI = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))           # racine du projet
SRC = os.path.join(ICI, 'glb_realiste')
OUT = os.path.join(ICI, 'glb_atelier')
OUT_SITE = os.path.join(ICI, 'glb_site')

# Organes (registre versionné, écrit aussi par integrer_composant.py) : fichier, groupes, occlusion, niveau du site, champs de l'atelier
REGISTRE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'organes_atelier.json')


def registre(chemin=REGISTRE):
    with open(chemin, encoding='utf-8') as f:
        return json.load(f)['organes']


REG = registre()
# Réglages par qualité. organes : dossiers des organes, du préféré au repli (sous glb_realiste/ pour les GLB, glb/ pour les rôles) ;
# ao_organes : {organe: (portée de l'occlusion des sommets, Lmin du raffinement)} ; cuisson : familles de cuisson.REGLAGES.
QUALITES = {
    'autonome': dict(organes=('interieurs/proceduraux',), ao_organes={k: tuple(e['ao']['autonome']) for k, e in REG.items()},
                     cuisson={'robot': 'robot', 'organe': 'organe'}),
    'site': dict(organes=('interieurs/proceduraux_site', 'interieurs/proceduraux'),
                 ao_organes={k: tuple(e['ao']['site']) for k, e in REG.items()},
                 cuisson={'robot': 'robot_site', 'organe': 'organe_site'}),
}
QUALITE = QUALITES['autonome']
ROBOTS = ('r6', 'scara', 'r3')
# Origines des groupes de l'atelier à q = 0 (build6R, buildScara, build3R de src/app/09_scene.js) ; segment absent : origine (0, 0, 0)
PLACES = {'r6': {'seg2': (0, 0, 330), 'seg3': (0, 0, 630), 'carter_j3': (0, 0, 630), 'couvercle_j3': (0, 0, 630), 'seg4': (135, 0, 630), 'avant_bras': (135, 0, 630), 'bras1': (0, 0, 330), 'seg5': (300, 0, 630), 'poignet': (300, 0, 630), 'seg6': (300, 0, 630)},
          'scara': {'seg1': (0, 0, 392), 'seg2': (250, 0, 422), 'capot2': (250, 0, 422), 'capot2_dessus': (250, 0, 422), 'bras2': (250, 0, 422), 'seg4': (450, 0, 300),
                    'bras1': (0, 0, 392), 'capot_j1': (0, 0, 392), 'couvercle_j2': (0, 0, 392)},
          'r3': {'seg2': (170, 0, 0), 'capot2': (170, 0, 0), 'capot2_dessus': (170, 0, 0), 'bras2': (170, 0, 0), 'seg3': (300, 0, 0)}}


def niveau_site(modele, groupe):
    """Niveau de chargement du site : « atelier » (lu avant la première image : robots, et organes visibles du 2R et du Delta) ou
    « interieur » (lu à la première ouverture de l'écorché ou de l'inspecteur : la vis du SCARA, que l'écorché seul montre, et les
    pièces de détail des organes)."""
    if modele in ROBOTS:
        return 'atelier'
    return 'interieur' if REG.get(modele, {}).get('niveau') == 'interieur' or groupe.startswith('detail') else 'atelier'


def mat_noeud(n):
    if 'matrix' in n:
        return np.array(n['matrix'], float).reshape(4, 4).T
    M = np.eye(4)
    x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M[:3, :3] = R * np.array(n.get('scale', [1, 1, 1]))
    M[:3, 3] = n.get('translation', [0, 0, 0])
    return M


# glTF (Y vers le haut, m) → atelier (Z vers le haut, mm)
Y2Z = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)


def lire(chemin):
    """Rend {nom de nœud: [(positions mm Z-haut, normales, indices, matériau glTF dict)]} pour les maillages, en coordonnées monde."""
    j, b = charger(chemin)
    out = {}

    def walk(i, P, parents):
        n = j['nodes'][i]
        W = P @ mat_noeud(n)
        nom = n.get('name', f'n{i}')
        if 'mesh' in n:
            L = []
            Nm = np.linalg.inv(W[:3, :3]).T
            for p in j['meshes'][n['mesh']]['primitives']:
                v = accesseur(j, b, p['attributes']['POSITION']).astype(float)
                nn = accesseur(j, b, p['attributes']['NORMAL']).astype(float)
                ix = accesseur(j, b, p['indices']).astype(np.int64) if 'indices' in p else np.arange(len(v))
                w = (W[:3, :3] @ v.T).T + W[:3, 3]
                wn = (Nm @ nn.T).T
                pos = 1000 * (Y2Z @ w.T).T
                nor = (Y2Z @ wn.T).T
                nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-12
                L.append((pos, nor, ix, j['materials'][p.get('material', 0)]))
            out[nom] = {'prims': L, 'parents': parents}
        for c in n.get('children', []):
            walk(c, W, parents + [nom])

    for r in j['scenes'][0]['nodes']:
        walk(r, np.eye(4), [])
    return out


# ----- déformations -----
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def pl(x, src, dst):
    """Affine par morceaux entre les points src → dst, pente 1 au-delà des bouts (les moyeux ne sont que translatés)."""
    x = np.asarray(x, float)
    y = np.interp(x, src, dst)
    y = np.where(x < src[0], x - src[0] + dst[0], y)
    return np.where(x > src[-1], x - src[-1] + dst[-1], y)


def deformer(pos, nor, f):
    """Applique f (N×3 → N×3) aux positions ; normales par l'inverse transposée du jacobien (différences finies)."""
    p2 = f(pos)
    e = 0.01
    J = np.stack([(f(pos + e * np.eye(3)[k]) - p2) / e for k in range(3)], axis=2)   # J[:, i, k] = ∂f_i/∂x_k
    n2 = np.linalg.solve(np.transpose(J, (0, 2, 1)), nor[..., None])[..., 0]
    n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-12
    return p2, n2


def allonge_3r(x, d, a=48.0, b=102.0):
    """Bras du Plan 3R allongé (d > 0) ou raccourci (d < 0) de d mm entre x = a et x = b, sans pli : pente 1 aux deux bouts (l'étirement par morceaux de `pl` cassait le profil du
    capot du bras 2 en x = 82 : une encoche en travers du dessus)."""
    x = np.asarray(x, float)
    u = np.clip((x - a) / (b - a), 0.0, 1.0)
    return x + d * u * u * (3.0 - 2.0 * u)


def champ(fx=None, fy=None, fz=None):
    """Déformation composante par composante : chaque fonction reçoit (x, y, z) et rend la nouvelle coordonnée."""
    def f(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        return np.c_[fx(x, y, z) if fx else x, fy(x, y, z) if fy else y, fz(x, y, z) if fz else z]
    return f


# ----- un robot -----
def robot(chemin, plan, echelle=1.0):
    """plan : {lien: (segment, origine du lien dans le monde FANUC à q=0 (mm), f(local) → local atelier)}"""
    src = lire(chemin)
    segs = {}
    for lien, (seg, org, f) in plan.items():
        nom = lien + '__visual0'
        if nom not in src:
            raise SystemExit(f'{chemin} : pas de nœud {nom}')
        for pos, nor, ix, mat in src[nom]['prims']:
            loc = pos * echelle - np.asarray(org, float)
            p2, n2 = deformer(loc, nor, f) if f else (loc, nor)
            segs.setdefault(seg, []).append((p2, n2, ix, mat))
    return segs


def lrmate():
    # Repères des groupes de l'atelier à q = 0 (build6R) : j1 (0,0,0) ; j2 (0,0,330) ; j3 (0,0,630) ; j4 (135,0,630) ; j5 = j6 (300,0,630)
    # Le LR Mate à q = 0 : J2 en (50,0,330), J3 en (50,0,660), J4 en (50,0,695), J5 en (385,0,695), bride à 80 mm de J5.
    # Nez du poignet : 20…80 → 20…48,5. La pente passe de 1 à 0,475 sans coin, de 10 à 30 (écart de 1,3 mm au plus avec la ligne brisée) : un coin y taillait en polygone le bout de la chape et le corps
    # du poignet, ronds dans la CAO.
    pente = (48.5 - 20) / (80 - 20)
    cw = lambda u: np.where(u < 10, u, np.where(u < 30, u - (1 - pente) * (u - 10) ** 2 / 40, 20 + (u - 20) * pente))
    plan = {
        'base_link': (0, (0, 0, 0), None),
        # tourelle : le haut (moyeu de J2, à x = 50) glisse progressivement de −50 pour que l'axe 2 coupe l'axe 1
        'J1_link': (1, (0, 0, 0), champ(fx=lambda x, y, z: x - 50 * ss(175, 262, z))),
        # bras : 330 → 300 entre les moyeux
        'J2_link': (2, (50, 0, 330), champ(fz=lambda x, y, z: pl(z, [75, 255], [75, 225]))),
        # coude : l'avant (vers l'avant-bras) descend de 35 mm pour que l'axe 4 passe par l'axe 3 ; l'arrière (moteur de J4) ne bouge pas
        'J3_link': (3, (50, 0, 660), champ(fz=lambda x, y, z: z - 35 * ss(5, 86, x))),
        # avant-bras : 335 → 300 entre les moyeux, puis nez du poignet ; repère de j4 à 135 mm du coude
        'J4_link': (4, (50, 0, 695), champ(fx=lambda x, y, z: 300 + cw(pl(x, [110, 290], [110, 255]) - 300) - 135)),
        'J5_link': (5, (385, 0, 695), champ(fx=lambda x, y, z: cw(x))),
        'J6_link': (6, (385, 0, 695), champ(fx=lambda x, y, z: cw(x))),
    }
    segs = robot(os.path.join(SRC, 'robots_articules/6axes/fanuc_lrmate200id.glb'), plan)
    # tourelle : CAO trouée et cousue par des éclats de quelques centièmes (961 triangles de moins de 0,2 mm de haut sur 5 507), que la courbure des carters ouvrait en traits noirs
    P, N, F, m = segs[1][0]
    P, N, F = reparer_trous(P, N, orienter(P, F)[0])
    P, N, F, _ = sans_eclats(P, N, F)
    segs[1][0] = (*_peau_nette(P, N, F), m)
    return segs


SR = os.path.join(SRC, 'robots_articules/scara/fanuc_sr-3ia.glb')
# Tige du SR-3iA (THK BNS 2020, pas 20 mm). À J3 = 0, FANUC met son bout à 150 mm et son haut à 558 mm au-dessus de la face d'appui de
# l'embase ([FANUC-SR] fig. 3.2 (a)), comme la CAO. Sa butée côté plus (collier de 10 mm) est 3 mm sous sa surface d'appui, le dessous
# du nez (fig. 8.3 (a) : c'est le zéro de J3), et 29 mm au-dessus du bout (fig. 7.2.4 (a)) : 150 + 29 + 10 + 3 = 192, le dessous du nez
# de la CAO. La CAO dessine ce bas d'un seul bloc noir (J4_link : bout ϕ 18 de z 150 à 178, collier ϕ 40 de 178 à 190 et sa vis). Il est
# remplacé par le bout de la tige en acier (ϕ 20, lisse : hors course, il ne passe jamais dans les écrous ; déduit) et la butée aux cotes
# FANUC (collier ϕ 38, comme celui du haut dans la CAO), avec sa vis de serrage (M3, déduite ; sur le flanc du collier, fig. 7.2.4 (a)).
# La course de l'atelier (d3 de 0 à 250 mm, cote sacrée) dépasse celle du robot (200 mm, [FANUC-SR] § 3.1) : le collier du haut (butée
# côté moins) s'enfonçait dans le capot au-delà de d3 = 186 mm. La tige est allongée de quatre pas entiers (80 mm, recopie d'une tranche
# au-dessus de z 366 de son repère : la rainure continue) ; le collier touche le capot à d3 = 265,7 mm.
# La CAO la dessine φ 21,6, ses gorges en relief (un cordon, pas un creux : elles se lisaient comme un filet peint) : les deux livraisons ont la vraie tige, tige_cannelee.
TIGE_DEPART = np.pi                                                             # azimut de la gorge en z 112 de la tige : départ de l'hélice de la fiche (z 5, 0°), tourné du demi-tour
TIGE_VIS = [(-14.9, -11.0, 100.0), (-14.9, -11.0, 549.0)]                       # vis de serrage des deux colliers, tête vers −y
# Groupes des robots que seul le site a (test_atelier_glb.py)
GROUPES_SITE = {'scara': ('capot2', 'capot2_dessus', 'socle', 'coffret', 'plaque_ar', 'bras1', 'capot_j1', 'couvercle_j2', 'bras2'),
                'r3': ('capot2', 'capot2_dessus', 'socle', 'coffret', 'plaque_ar', 'bras1', 'capot_j1', 'couvercle_j2', 'bras2'),
                'r6': ('embase', 'couv_piles', 'panneau_conn', 'tourelle', 'bras1', 'carter_j3', 'couvercle_j3', 'avant_bras', 'poignet')}


# Habillage du SR-3iA que la scène dessine elle-même, pour le SCARA comme pour le Plan 3R (09_scene.js : gaineSR, dosSocleSR, prisesCapotSR) : la CAO le réduit à des
# cylindres lisses. Sont retirés, dans les deux livraisons : la gaine extérieure (deux moitiés figées et leur bille jaune au sommet), ses deux embouts, l'entrée de câble de la
# plaque arrière et les trois prises du capot du bras 2. Environ 10 000 triangles de moins par robot.


def sans_habillage(segs, s, z_seg0, z_capot):
    """Retire des segments d'un SR-3iA (échelle s) les solides de l'habillage. z_seg0 : hauteur au-dessus de laquelle la peinture du segment 0 est la bille de la gaine ;
    z_capot : hauteur au-dessus de laquelle l'acier du segment 2 est un embout ou une prise du capot. Rend le nombre de triangles retirés."""
    def dehors(seg, nom, lo, hi):
        if nom == 'caoutchouc':
            return True
        if seg == 0:
            return (nom == 'jaune_fanuc' and lo[2] > z_seg0) or (nom == 'acier' and hi[0] < s * -80.0 and lo[0] < s * -100.0)
        return seg == 2 and nom == 'acier' and lo[2] > z_capot
    n = 0
    for seg in (0, 1, 2):
        garde = []
        for pos, nor, ix, mat in segs[seg]:
            F = np.asarray(ix, np.int64).reshape(-1, 3)
            bon = [c for c in composantes(pos, F) if not dehors(seg, mat.get('name'), pos[F[c]].reshape(-1, 3).min(0), pos[F[c]].reshape(-1, 3).max(0))]
            n += len(F) - sum(len(c) for c in bon)
            if bon:
                P, N, G = _sous_maillage(pos, nor, F, np.concatenate(bon))
                garde.append((P, N, G.ravel(), mat))
        segs[seg] = garde
    return n


# Tige THK BNS 2020 dessinée par la fiche vis_a_billes_cannelee_thk_bns2020.json (d 20, db 14, pas 20 ; trois cannelures à 90° + k × 120°) : maillage réglé sur les lignes des gorges
# (une ligne par bord et par fond, le long de l'hélice et des cannelures), donc des arêtes nettes pour quatre à cinq fois moins de triangles que la soustraction booléenne de Blender.
# Profil d'une gorge : ogive de deux arcs de rayon 0,52 × 3,175 qui portent la bille à 45° (catalogue THK : gorges en ogive ; conformité 0,52 : fiche). Fond à φ 17,54 pour un diamètre
# de fond de filet dc = 17,5 au catalogue (p. A15-306). Bords cassés d'un arrondi de 0,25 mm (ébavurage après rectification, DÉDUIT).
TIGE_THK = dict(r=10.0, rb=7.0, pas=20.0, rc=10.375, rs=0.52 * 3.175, bille=3.175 / 2, casse=0.25, z_ref=112.0, cannelures=(270.0, 30.0, 150.0))


def tige_cannelee(z0, z1, zg0, zg1, lignes, n_plat, p=TIGE_THK, creuse=False):
    """Tige à une gorge hélicoïdale et trois cannelures droites entre zg0 et zg1, lisse au-delà. lignes : abscisses des lignes d'une demi-gorge, en fraction de sa demi-largeur (0 à 1,
    bord cassé non compris) ; n_plat : pans entre deux cannelures. Repère de la tige du SCARA (demi-tour de la fiche déjà fait). Rend (P, N, F) ; normales exactes de chaque surface."""
    r, rs, pas = p['r'], p['rs'], p['pas']
    e = (rs - p['bille']) / np.sqrt(2)                                                         # décalage du centre de chaque arc : contact à 45°
    rc = p['rc'] + e
    d1 = np.sqrt(rs ** 2 - (rc - r + 0.85 * p['casse']) ** 2) - e                              # bord de l'arc, juste sous le rayon de la tige
    d2 = d1 + p['casse']
    arc = lambda u: rc - np.sqrt(np.maximum(rs ** 2 - (np.minimum(u, d1) + e) ** 2, 0.0))
    creux = lambda u: np.where(u <= d1, arc(u), np.minimum(r, arc(d1) + (u - d1) * (r - arc(d1)) / p['casse']))
    demi = np.array(sorted({-f for f in lignes} | set(lignes))) * d1
    demi = np.r_[-d2, demi, d2]
    cosl = np.cos(np.arctan(pas / (2 * np.pi * p['rc'])))
    # lignes de longitude : cannelures (bords, fonds) et pans entre elles
    ec = np.array(sorted(np.radians(p['cannelures'])))
    th = []
    for a in ec:
        th += list(a + demi / r) + list(np.linspace(a + d2 / r, a + 2 * np.pi / 3 - d2 / r, n_plat + 1)[1:-1])
    th = np.array(th + [th[0] + 2 * np.pi])
    # lignes d'hélice : gorge puis plat, répétées de tour en tour
    axe_h = lambda t: p['z_ref'] + pas * (t - TIGE_DEPART) / (2 * np.pi)                       # hauteur de la gorge à l'azimut t
    v = np.concatenate([n * pas + demi / cosl for n in range(int(np.floor((zg0 - axe_h(th[-1])) / pas)) - 1, int(np.ceil((zg1 - axe_h(th[0])) / pas)) + 2)])
    T, V = np.meshgrid(th, v, indexing='ij')
    Z = np.clip(V + axe_h(T), zg0, zg1)
    dh = ((Z - axe_h(T) + pas / 2) % pas - pas / 2) * cosl                                     # écart signé à l'axe de la gorge, à celui de la cannelure
    da = ((T - ec[0] + np.pi / 3) % (2 * np.pi / 3) - np.pi / 3) * r
    R = np.minimum(np.minimum(creux(np.abs(dh)), creux(np.abs(da))), r)
    X = np.stack([R * np.cos(T), R * np.sin(T), Z], -1)
    # deux triangles par maille ; les deux gorges ayant le même profil, leur rencontre suit la diagonale où |dh| = |da| : c'est elle qui coupe la maille
    i, j = (k.ravel() for k in np.meshgrid(np.arange(len(th) - 1), np.arange(len(v) - 1), indexing='ij'))
    memes = (da[i, j] + da[i + 1, j]) * (dh[i, j] + dh[i, j + 1]) > 0
    a, b, c, d = (i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)
    coins = lambda *q: np.stack([np.stack(x, 1) for x in q], 1)
    M = np.concatenate([coins(a, b, c)[memes], coins(a, c, d)[memes], coins(a, b, d)[~memes], coins(b, c, d)[~memes]])
    I, J = M[..., 0], M[..., 1]
    Q = X[I, J]
    bon = np.linalg.norm(np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]), axis=1) > 1e-6
    I, J, Q = I[bon], J[bon], Q[bon]
    # surface de chaque triangle : gorge ou cannelure (la plus creuse), flanc gauche ou droit de l'ogive ; normale exacte de cette surface à chaque sommet
    mh, ma = dh[I, J].mean(1), da[I, J].mean(1)
    can = np.abs(ma) < np.abs(mh)
    s = np.sign(np.where(can, ma, mh))[:, None]
    u = np.clip(np.where(can[:, None], da[I, J], dh[I, J]) * s, 0.0, None)
    pente = np.where(u > d1 + 1e-3, 0.0, (np.minimum(u, d1) + e) / np.sqrt(rs ** 2 - (np.minimum(u, d1) + e) ** 2)) * s      # dR / d(écart) ; bord cassé : fondu de l'arc au cylindre
    t, rr = T[I, J], R[I, J]
    gt = np.where(can[:, None], r / rr, -pas * cosl / (2 * np.pi * rr))
    gz = np.where(can[:, None], 0.0, cosl)
    n = np.stack([np.cos(t) + pente * gt * np.sin(t), np.sin(t) - pente * gt * np.cos(t), -pente * gz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    cle = np.c_[np.round(Q.reshape(-1, 3) / 1e-3), np.round(n.reshape(-1, 3) / 2e-3)].astype(np.int64)
    _, un, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True)
    F = inv.ravel().reshape(-1, 3)
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    P, N = Q.reshape(-1, 3)[un], n.reshape(-1, 3)[un]
    n = 48 if not creuse else 72
    rb, fond = p['rb'] if creuse else 0.0, arc(0.0) - 0.1
    corps = [(P, N, F), revolution((0.0, 0.0), [(rb, z0), (r - 0.4, z0), (r, z0 + 0.4), (r, zg0), (fond, zg0)], n, ferme=False),
             revolution((0.0, 0.0), [(fond, zg1), (r, zg1), (r, z1 - 0.4), (r - 0.4, z1), (rb, z1)], n, ferme=False)]
    if creuse:
        corps.append(revolution((0.0, 0.0), [(rb, z1), (rb, z0)], 48, ferme=False))
    return _assembler(corps)


def tige_scara(acier, fine):
    """Tige du SCARA (repère de la tige) et ses deux colliers de butée. fine : finesse du site."""
    ra = TIGE_THK['r'] + 0.03                                                # alésage du collier, vu par les gorges qui passent dessous
    collier = lambda z: revolution((0.0, 0.0), [(ra, z - 4.5), (ra + 0.5, z - 5.0), (18.5, z - 5.0), (19.0, z - 4.5), (19.0, z + 4.5), (18.5, z + 5.0), (ra + 0.5, z + 5.0), (ra, z + 4.5),
                                                (ra, z - 4.5)], 72 if fine else 48, ferme=False)
    lignes, n_plat = ((0.0, 0.36, 0.7, 1.0), 18) if fine else ((0.0, 0.6, 1.0), 7)
    # les gorges finissent sous les colliers (z 100 et 549), qui cachent leur bout
    P, N, F = _assembler([tige_cannelee(66.0, 554.0, 101.0, 552.0, lignes, n_plat, creuse=fine), collier(100.0), collier(549.0)])
    return (P.astype(np.float32), N.astype(np.float32), F.ravel(), acier)


def bouts_ronds(segs, L, s=1.0, z=0.0, n_a=48, n_c=5):
    """Bouts du bras 1 du SR-3iA (segment 1, axes J1 en x = 0 et J2 en x = L, échelle s, dessous à la hauteur z). La CAO amincit ses congés jusqu'à un point à l'azimut 180° (axe 1)
    et 0° (axe 2) : une arête vive, vue de profil comme une encoche. Les deux demi-bouts sont refaits de révolution, congés constants de 8 et 3 mm (ceux de la CAO en x = 0)."""
    k = next(i for i, q in enumerate(segs[1]) if q[3].get('name') == 'jaune_fanuc')
    P, N, F, mat = segs[1][k]
    M = [(np.asarray(P, float), np.asarray(N, float), np.asarray(F).reshape(-1, 3))]
    t = np.radians(np.linspace(0, 90, n_c + 1))
    for cx, sens, R, h in ((0.0, -1, 64.0 * s, 54.0 * s), (L, 1, 58.0 * s, 30.0 * s)):
        M[0] = garder(*M[0], lambda c: sens * (c[:, 0] - cx) < 0)
        rb, rh = 3.0 * s, 8.0 * s
        q = np.r_[np.c_[R - rb + rb * np.sin(t), rb - rb * np.cos(t), np.sin(t), -np.cos(t)],
                  np.c_[R - rh + rh * np.cos(t), h - rh + rh * np.sin(t), np.cos(t), np.sin(t)]]      # profil (r, z) et ses normales, du plat du dessous au plat du dessus
        a = np.radians(np.linspace(-90, 90, n_a + 1)) + (np.pi if sens < 0 else 0.0)
        ca, sa = np.cos(a), np.sin(a)
        Pn = np.concatenate([np.c_[cx + r * ca, r * sa, np.full(n_a + 1, z + h1)] for r, h1, _, _ in q])
        Nn = np.concatenate([np.c_[nr * ca, nr * sa, np.full(n_a + 1, nz)] for _, _, nr, nz in q])
        i = np.arange(n_a); j = i[1:]; m = n_a + 1; o = (len(q) - 1) * m      # les deux plats en éventail depuis un bout du diamètre : ils se raccordent à la CAO par une seule arête
        Fn = [np.c_[0 * j, j + 1, j], np.c_[o + 0 * j, o + j, o + j + 1]]
        for b in range(0, o, m):
            Fn += [np.c_[b + i, b + i + 1, b + m + i + 1], np.c_[b + i, b + m + i + 1, b + m + i]]
        M.append((Pn, Nn, np.concatenate(Fn)))
    P, N, F = _assembler(M)
    segs[1][k] = (P, N, F.ravel(), mat)


def sr3ia_scara():
    # Rehausse de 216 mm : la bride (tool0, à 150 mm sur le SR-3iA) tombe à Z0 + 66 = 366 mm, au-dessus de la pince de l'atelier.
    # Groupes de l'atelier : j1 (0,0,392) ; j2 (250,0,422) ; j3 = j4 au point piloté (450,0,300) à q = 0.
    p = 216
    plan = {
        'base_link': (0, (0, 0, -p), None),
        'J1_link': (1, (0, 0, 176), champ(fx=lambda x, y, z: pl(x, [64, 142], [64, 192]))),     # bras 1 : 200 → 250
        'J2_link': (2, (200, 0, 206), None),
        'J3_link': (4, (400, 0, 150 - 66), None),                                               # tige cannelée : tourne avec q4, coulisse avec d3
    }                                                                   # J4_link (bout et butée d'un bloc noir) : remplacé, voir tige_scara
    segs = robot(SR, plan)
    bouts_ronds(segs, 250.0)
    sans_habillage(segs, 1.0, 700.0, 170.0)
    segs[4] = [tige_scara(next(q[3] for q in segs[4] if q[3].get('name') == 'acier'), fine=False)]
    Pv, Nv, Fv = _assembler([tete_chc(c, (0, -1, 0), 2.75, 3.0) for c in TIGE_VIS])
    segs[4].append((Pv, Nv, Fv.ravel(), VIS_ACIER))
    return segs


# Capot du bras 2 du SR-3iA (« J2 arm cover » A290-7116-X402, [FANUC-SR] fig. 7.3.3 (a)), site seul. La CAO le dessine plein, posé sur un
# fond plat (z 47,5 du repère du bras 2). Il devient une coque de résine de 3 mm (matière et épaisseur déduites : FANUC serre ses vis M4 à
# 2,0 et 0,8 N·m, sous les 2,8 à 4,0 N·m qu'il prescrit pour une vis M4 en acier dans du métal, [FANUC-SR] annexe B), percée pour la tige
# (rayon 11,5 : la tige, r 10,8, y passe ; un trou plus large ouvrirait un jour autour d'elle, la bague du haut étant noyée dans le capot
# côté J2) et sous le presse-étoupe de la gaine (rayon 9 : deux câbles de φ 4,8), avec :
#   - quatre bossages pour les vis du capot (A290-7116-X409), posées par-dessous ([FANUC-SR] fig. 7.3.2 (a), vue A : deux près de l'axe J2,
#     deux vers le nez) ; axes à 7 mm du bord, pour que le bossage (φ 9, trou φ 3,4 de vis autotaraudeuse M4, déduits) s'appuie sur la paroi ;
#   - trois nervures de 1,8 mm × 6 mm sous le dessus (déduites : 0,6 fois la paroi), entre les moteurs J3 et J4 et au-dessus d'eux ;
#   - le panneau rond des connecteurs (φ 72, déduit de la fig. 7.3.3 (a)) et ses 4 vis M4 × 8 (A97L-0218-0504#M4X8, tête basse déduite), sur ses axes pour laisser la place des prises
#     de la fig. 5.2 (b), vue C (dessinées par la scène : prisesCapotSR).
# L'intérieur (peau intérieure, chants, bossages, nervures) est en résine brute (teinte déduite) et ne prend pas l'atlas cuit.
CAPOT_EP, CAPOT_BAS = 3.0, 47.5
CAPOT_TROUS = {'tige': ((200.0, 0.0), 11.5), 'gaine': ((0.0, 0.0), 9.0)}
CAPOT_VIS = [(43.9, 52.0), (43.9, -52.0), (164.0, 47.8), (164.0, -47.8)]
CAPOT_BOSSAGE = [(1.7, CAPOT_BAS), (4.5, CAPOT_BAS), (4.5, CAPOT_BAS + 16), (1.7, CAPOT_BAS + 16)]
CAPOT_NERVURES = [[(30, 0), (150, 0)], [(70, -44), (70, 44)], [(125, -42), (125, 42)]]
PANNEAU = dict(centre=(70.0, 0.0), r=36.0, ep=1.6)
RESINE = {'name': 'resine_brute', 'pbrMetallicRoughness': {'baseColorFactor': [0.05, 0.052, 0.056, 1], 'metallicFactor': 0.0,
          'roughnessFactor': 0.72}, 'sans_atlas': True}
VIS_ACIER = {'name': 'vis_acier', 'pbrMetallicRoughness': {'baseColorFactor': [0.09, 0.09, 0.1, 1], 'metallicFactor': 0.85, 'roughnessFactor': 0.38}}
# Capot du bras 2, deux jeux de cotes (repère du segment 2). nerv : (hauteur, épaisseur) des nervures ; tol : tolérance sous le fond pour classer les faces du capot ;
# z_acier : au-dessus, l'acier (presse-étoupe, prises) appartient au capot ; z_rayon : hauteur d'où part le rayon qui cherche le dessous du dessus (dans la cavité), z_defaut : repli.
# nez : le capot de la CAO est trop bas au-dessus de la tige pour la vraie vis à billes cannelée (THK BNS 2020 : l'écrou de cannelure monte à z 150 du bras 2, son roulement
# φ 72 à z 147, sous un plafond de 115 à 127). Décision de Mathis (2026-12-11) : rehausser le nez. Les hauteurs du capot au-dessus de son plan de joint sont multipliées par k
# à moins de r0 de la tige, le facteur revenant à 1 à r1 (raccord lisse), et plafonnées en douceur à z_max (dessus presque plat, sous le dôme des moteurs, z 193) : le dôme des moteurs, le panneau des connecteurs et le presse-étoupe ne bougent pas. Ce que le capot
# porte près de la tige (bague) monte d'un bloc avec lui. Site seul ; le Plan 3R, sans vis à billes, garde la forme de la CAO.
CAPOT_NEZ = dict(c=(200.0, 0.0), r0=45.0, r1=115.0, k=1.8, z_max=160.0)
CAPOT_SR3IA = dict(seg='seg2', nez=CAPOT_NEZ, ep=CAPOT_EP, bas=CAPOT_BAS, tol=1.0, trous=CAPOT_TROUS, vis=CAPOT_VIS, bossage=CAPOT_BOSSAGE, nervures=CAPOT_NERVURES, nerv=(6.0, 1.8),
                   panneau=PANNEAU, z_acier=100.0, z_rayon=100.0, z_defaut=150.0)


def capot_3r():
    """Cotes du capot du bras 2 du Plan 3R : celles du SR-3iA × 0,75, déduites. Le modèle r3 est la CAO du SR-3iA mise à l'échelle 0,75 (z du repère du bras 2 : 0,75 (206 + z du
    SR-3iA)) puis le bras 2 est raccourci de 20 mm au-delà de x = 125 et comprimé, sans pli, entre x = 46 et 125 (allonge_3r, `J2_link` de sr3ia_3r) : toute abscisse du SR-3iA passe par x3."""
    s = 0.75
    x3 = lambda x: float(allonge_3r(s * x, -20.0, 46.0, 125.0))
    z3 = lambda z: s * (206.0 + z)
    bas = z3(CAPOT_BAS)
    # panneau des prises : la CAO compresse les prises (x 42,4 à 58,6, y ±16,1) ; disque de r 24 centré sur elles (le SR-3iA : r 36 autour de x 70, soit r 27 au 3R : trop large pour
    # le plat compressé, qui va de x 20 à 80) ; ses vis, à 45° sur un cercle de 0,825 r, sont posées par la scène (build3R)
    cx, r = 50.5, 24.0
    return dict(seg='seg2', ep=s * CAPOT_EP, bas=bas, tol=s * 1.0,
                trous={'gaine': ((0.0, 0.0), s * 9.0)},                          # l'arbre de l'axe 3 s'arrête sous le capot (ARBRE_3R) : pas de trou de tige
                vis=[(x3(x), s * y) for x, y in CAPOT_VIS],
                bossage=[(s * 1.7, bas), (s * 4.5, bas), (s * 4.5, bas + s * 16), (s * 1.7, bas + s * 16)],
                nervures=[[(x3(x), s * y) for x, y in chemin] for chemin in CAPOT_NERVURES], nerv=(s * 6.0, s * 1.8),
                panneau=dict(centre=(cx, 0.0), r=r, ep=s * 1.6),
                z_acier=z3(100.0), z_rayon=z3(100.0), z_defaut=z3(150.0))


def _sous_maillage(pos, nor, F, garder):
    """Faces gardées d'une prim et leurs seuls sommets, renumérotés."""
    F = F[garder]
    u, inv = np.unique(F.ravel(), return_inverse=True)
    return pos[u], nor[u], inv.reshape(-1, 3)


def _assembler(morceaux):
    P, N, F, o = [], [], [], 0
    for p, n, f in morceaux:
        P.append(p); N.append(n); F.append(np.asarray(f).reshape(-1, 3) + o); o += len(p)
    return np.concatenate(P), np.concatenate(N), np.concatenate(F)


def _panneau(ext, c, r, ep, n_r=7, n_a=144, ch=0.35):
    """Plaque mince qui épouse le dessus du capot (lancers de rayon vers le bas sur la peau extérieure ext), épaisseur ep, chant droit, arête du dessus chanfreinée de ch."""
    import trimesh
    tm = trimesh.Trimesh(ext[0], ext[2], process=False)
    rr = np.linspace(0, r - ch, n_r + 1)[1:]
    a = np.linspace(0, 2 * np.pi, n_a, endpoint=False)
    xy = np.r_[[c], np.concatenate([np.c_[c[0] + q * np.cos(a), c[1] + q * np.sin(a)] for q in rr])]
    loc, idx, _ = tm.ray.intersects_location(np.c_[xy, np.full(len(xy), 400.0)], np.tile([0, 0, -1.0], (len(xy), 1)), multiple_hits=False)
    z = np.full(len(xy), np.nan); z[idx] = loc[:, 2]
    if np.isnan(z).any():
        raise SystemExit('panneau des connecteurs : un rayon manque le capot')
    haut = np.c_[xy, z + ep]
    F = [[0, 1 + (i + 1) % n_a, 1 + i] for i in range(n_a)]
    for k in range(n_r - 1):
        b0, b1 = 1 + k * n_a, 1 + (k + 1) * n_a
        for i in range(n_a):
            j = (i + 1) % n_a
            F += [[b0 + i, b0 + j, b1 + j], [b0 + i, b1 + j, b1 + i]]
    F = np.array(F)
    fn = np.cross(haut[F[:, 1]] - haut[F[:, 0]], haut[F[:, 2]] - haut[F[:, 0]])
    F[fn[:, 2] < 0] = F[fn[:, 2] < 0][:, ::-1]
    fn = np.cross(haut[F[:, 1]] - haut[F[:, 0]], haut[F[:, 2]] - haut[F[:, 0]])
    Nh = np.zeros_like(haut); np.add.at(Nh, F.ravel(), np.repeat(fn, 3, axis=0))
    Nh /= np.linalg.norm(Nh, axis=1, keepdims=True)
    # chanfrein, puis chant jusqu'à 0,3 mm sous la peau du capot
    b0 = haut[1 + (n_r - 1) * n_a:]
    nb = np.c_[np.cos(a), np.sin(a), np.zeros(n_a)]
    bh = b0 + ch * nb - [0, 0, ch]
    bb = bh - [0, 0, ep - ch + 0.3]
    i = np.arange(n_a); j = (i + 1) % n_a
    Fc = np.r_[np.c_[i, n_a + i, n_a + j], np.c_[i, n_a + j, j]]
    nc = (nb + [0, 0, 1.0]) / np.sqrt(2)
    return _assembler([(haut, Nh, F), (np.r_[b0, bh], np.r_[nc, nc], Fc), (np.r_[bh, bb], np.r_[nb, nb], Fc)]), z


def _rehausse(p):
    """Rehausse du nez du capot (CAPOT_NEZ) : rend la fonction (x, y, z) → z. Au-dessus du plan de joint, la hauteur h est multipliée par k à moins de r0 de la tige (par 1
    au-delà de r1), puis plafonnée en douceur à z_max (moyenne d'ordre −8) ; ce qui était déjà plus haut ne descend pas."""
    nez = p.get('nez')
    if not nez:
        return lambda x, y, z: np.asarray(z, float)
    H = nez['z_max'] - p['bas']

    def zr(x, y, z):
        x, y, z = (np.asarray(v, float) for v in (x, y, z))
        u = np.clip((nez['r1'] - np.hypot(x - nez['c'][0], y - nez['c'][1])) / (nez['r1'] - nez['r0']), 0.0, 1.0)
        h = np.maximum(z - p['bas'], 1e-6)
        he = h * (1.0 + (nez['k'] - 1.0) * u * u * (3.0 - 2.0 * u))
        hp = (he ** -8 + H ** -8) ** (-1 / 8)
        return np.where(z > p['bas'], p['bas'] + np.maximum(h, hp), z)
    return zr


def capot_sr3ia(g, p=CAPOT_SR3IA, coulees=None):
    """Coupe le segment 2 du SR-3iA (groupes {nom: prims}, modifiés en place) en « seg2 » (bas du bras, moyeu J2, nez, joint), « capot2 »
    (coque, intérieur, bossages, nervures) et « capot2_dessus » (ce que le capot emporte : presse-étoupe, connecteurs, bague de la tige,
    panneau des connecteurs). p : cotes (CAPOT_SR3IA, ou capot_3r() pour le Plan 3R, dont le carénage est celui du SR-3iA × 0,75).
    coulees : pièces de fonderie_sr3ia.couler_sr3ia ; « capot » donne alors la peau extérieure.
    Rend un résumé."""
    import trimesh
    reste, capot, dessus = [], [], []
    ext = None
    etire = _rehausse(p)
    for pos, nor, ix, mat in g[p['seg']]:
        F = np.asarray(ix, np.int64).reshape(-1, 3)
        zc = pos[F].mean(1)[:, 2]
        nom = mat.get('name')
        if nom == 'jaune_fanuc':
            haut = zc > p['bas'] - p['tol']
            reste.append((*_sous_maillage(pos, nor, F, ~haut), mat))
            P, N, Fc = _sous_maillage(pos, nor, F, haut)
            if p.get('nez'):                                              # nez rehaussé : hauteurs étirées au-dessus du plan de joint, normales redressées
                P = np.c_[P[:, :2], etire(P[:, 0], P[:, 1], P[:, 2])].astype(P.dtype)
                fn = np.cross(P[Fc[:, 1]] - P[Fc[:, 0]], P[Fc[:, 2]] - P[Fc[:, 0]])          # normales lissées refaites sur la forme rehaussée (sommets soudés par position)
                _, inv = np.unique(np.round(P, 3), axis=0, return_inverse=True)
                acc = np.zeros((inv.max() + 1, 3)); np.add.at(acc, inv.ravel()[Fc.ravel()], np.repeat(fn, 3, axis=0))
                Nn = acc[inv.ravel()]
                vif = np.einsum('ij,ij->i', Nn / np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9), N) < 0.6          # arêtes vives de la CAO : normale d'origine gardée
                Nn[vif] = N[vif]
                N = (Nn / np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)).astype(np.float32)
            if coulees and p.get('nez'):
                import fonderie_sr3ia as fs
                P, N, Fc = fs.capot_regulier(P, N, Fc, p['bas'])
            coulee = coulees['capot'](P, N, Fc) if coulees else None
            for (c, r) in p['trous'].values():
                P, N, Fc = percer(P, N, Fc, c, r)
            ext, inte = coque(P, N, Fc, p['ep'], p['bas'], trous=[c for c, _ in p['trous'].values()])
            ext = _sous_maillage(*ext, np.ones(len(ext[2]), bool))          # sans les sommets du fond retiré
            peau = (ext[0], ext[1], ext[2].ravel(), mat)
            if coulee:
                import fonderie_sr3ia as fs
                for (c, r) in p['trous'].values():
                    coulee = percer(*coulee, c, r)
                ext = fs.ouvrir(coulee, 2, p['bas'] + fs.LEVRE, +1)
                inte = fs.chant(ext, inte, 2, p['bas'], p['bas'] + fs.LEVRE, -1); peau = fs.prim(ext, mat)
            capot.append(peau)
            pieces = [inte] + [revolution(v, p['bossage'], 24) for v in p['vis']]
            ti = trimesh.Trimesh(inte[0], inte[2], process=False)

            def dessous_du_dessus(x, y, ti=ti):
                loc, _, _ = ti.ray.intersects_location([[x, y, p['z_rayon']]], [[0, 0, 1.0]])
                return float(loc[:, 2].min()) + 0.3 if len(loc) else p['z_defaut']          # chant noyé de 0,3 mm dans la paroi
            for chemin in p['nervures']:
                n = max(2, int(np.linalg.norm(np.subtract(chemin[-1], chemin[0])) / 4) + 1)
                pts = np.linspace(chemin[0], chemin[-1], n)
                pieces.append(nervure(pts, dessous_du_dessus, *p['nerv']))
            Pi, Ni, Fi = _assembler(pieces)
            capot.append((Pi, Ni, Fi.ravel(), RESINE))
        elif nom == 'acier':
            haut = zc > p['z_acier']
            reste.append((*_sous_maillage(pos, nor, F, ~haut), mat))
            Pd, Nd, Fd = _sous_maillage(pos, nor, F, haut)
            if p.get('nez') and len(Fd):                                  # chaque pièce portée monte d'un bloc, de ce que monte le capot sous son pied
                Pd = Pd.copy()
                for c in composantes(Pd, Fd):
                    i = np.unique(Fd[c])
                    z0 = float(Pd[i, 2].min())
                    Pd[i, 2] += float(etire(Pd[i, 0].mean(), Pd[i, 1].mean(), z0)) - z0
            if len(Fd):
                dessus.append((Pd, Nd, Fd, mat))
        else:
            reste.append((pos, nor, F, mat))
    # panneau des connecteurs ; ses vis sont posées par la scène (visPanneauSR), d'équerre sur la pente du capot
    pan = p['panneau']
    (Pp, Np, Fp), _ = _panneau(ext, pan['centre'], pan['r'], pan['ep'])
    noir = next(m for _, _, _, m in reste if m.get('name') == 'noir_mat')
    dessus.append((Pp, Np, Fp, noir))
    g[p['seg']] = [(q, n, np.asarray(f).ravel(), m) for q, n, f, m in reste]
    g['capot2'] = capot
    g['capot2_dessus'] = [(q, n, np.asarray(f).ravel(), m) for q, n, f, m in dessus]
    nt = lambda L: sum(len(np.asarray(p[2]).ravel()) // 3 for p in L)
    return f'capot du bras 2 : {nt(capot)} triangles, dessus {nt(g["capot2_dessus"])}, reste du segment {nt(g[p["seg"]])}'


# Socle et bras 1 du SR-3iA (étape 7, site seul). La CAO les dessine pleins ; la fonderie les coule creux (paroi déduite : 3,2 mm, la même
# que la bande de paroi de l'écorché en coupe, docs/INTERIEURS.md § 6). Chaque pièce que FANUC démonte a son groupe ([FANUC-SR] fig. 7.3.x) :
#   - socle       : coque du fût (réunion du cylindre r 66 et du bossage arrière, deux solides de la CAO), ouverte sous la semelle et sur le
#                   logement du réducteur J1 (r 48 sur le dessus, déduit du réducteur : r 46), percée à l'arrière pour le coffret ;
#   - coffret     : coque du coffret arrière (CAO « gris_fonte »), fermée sauf à l'arrière, percée sur le socle, sous le presse-étoupe (r 12) ;
#                 quatre bossages taraudés (φ 9) pour les vis de la plaque ;
#   - plaque_ar   : plaque de raccordement de l'axe 1, vissée à l'arrière du coffret par quatre vis M4 × 12 (déduites) ; l'entrée de câble, les raccords d'air et la borne
#                 de terre sont à la scène (dosSocleSR). SR-3iA :
#                 percée d'une fenêtre à la taille du corps du boîtier à piles (PLAQUE_PILES, fenetre_traversante) que son capuchon (organe piles4c,
#                 scène) ferme ; il prend la place du couvercle carré noir de la CAO, retiré. 3R : plaque pleine et couvercle noir de la CAO ;
#   - bras1       : coque du bras 1, ouverte sous l'axe J1 (r 28 : passage des câbles), sous et sur l'axe J2 (r 48), quatre bossages pour les
#                 vis du capot de l'axe 1 et le joint torique de ce capot (déduit : le capot est un capot d'étanchéité) ;
#   - capot_j1    : capot de l'axe 1 (disque de la CAO, retourné à 144 pans, chanfreiné), percé pour ses quatre vis, posées par la scène (M4 × 14 déduites) ;
#   - couvercle_j2: couvercle du réducteur J2 sous le bras 1 (CAO « gris_fonte » du bras 1), creusé en godet.
# Chaîne de l'axe 1 (audit d'assemblage du 2026-12-11, docs/AUDIT_ASSEMBLAGE_SR3IA.md ; SR-3iA seul, DÉDUITE : FANUC ne dessine pas l'intérieur du socle) :
#   - portée du fût (SOCLE_PORTEE) : collerette de fonderie r 43,5 à la paroi, z 322,77 à 329,27 (la face de la bride du moteur, reculé de 5 mm), sous le bord de la bride d'adaptation du moteur (φ 109,
#     scène : scara_bride_j1), qui s'y visse ; son alésage laisse descendre la bride carrée de 60 du moteur (demi-diagonale 42,4). L'ouverture du dessus
#     passe de r 48 à r 56 : la bride d'adaptation et le réducteur descendent par là ;
#   - moyeu du bras 1 (BRAS1_MOYEU) : bossage venu de fonderie qui ferme l'ouverture r 28 du plancher, descend de 12,2 mm dans le fût jusqu'à la bride de
#     sortie du réducteur (φ 48,6, face à z 379,8 : son joint torique y est serré de 0,2 mm) et s'épaissit de 2,8 mm en dessus pour les têtes des huit vis M6 qui le serrent sur cette bride (scène : vis_moyeu_j1) ;
#   - le fût s'arrête 0,8 mm sous le bras 1 : le bras ne porte que sur le roulement à rouleaux croisés du réducteur.
# Déduits : la paroi, les ouvertures (r 56 pour le réducteur J1 et sa bride, r 48 pour l'axe J2), les bossages, la matière brute
# de l'intérieur (fonte d'aluminium, teinte et rugosité), les vis. La CAO reste la référence des formes extérieures : la peau extérieure est la sienne.
SOCLE_EP = 3.2
SOCLE_X_PLAQUE = -125.63                       # plan de joint du coffret et de sa plaque (la CAO arrondit les 6 mm arrière : aucun sommet sur ce plan)
SOCLE_FEN = (-38.0, 262.0, 38.0, 381.0)        # fenêtre de passage entre le socle et le coffret : y −38 à 38, z 262 à 381 (déduite)
COFFRET_PRESSE_ETOUPE = ((-104.5, 0.0), 12.0)  # presse-étoupe du toit du coffret (CAO : y ±17, x −121,5 à −87,5)
PLAQUE_VIS = [(50.3, 237.0), (-50.3, 237.0), (50.3, 372.0), (-50.3, 372.0)]       # (y, z) des quatre vis de la plaque
# Fenêtre du boîtier à piles (organe « piles4c », site seul ; fiche outils/modeles/specs/boitier_piles_4c_fanuc.json). FANUC ouvre la plaque à la taille du
# cadre du boîtier et la ferme du capuchon de même taille ([FANUC-SR] § 7.3.1, fig. 7.3.1 (a), p. 75 ; fig. 5.2 (b), vue A, p. 57). Cotes DÉDUITES de ces
# figures, calées sur la hauteur de la plaque (fig. 1.2 (a) : 168,9 mm contre 166 à la CAO) : capuchon et bride 89,7 × 77,0 mm, corps carré de 71,7
# (fiche, a_r) ; fenêtre = corps + 0,3 mm de jeu de chaque côté, soit 72,4 (coins de r 4,9 = 4,6 + 0,3). Centre z 262 : le haut du capuchon tombe à z 300,5
# sur la figure (298,5 à 300, ± 2) et sa bride (z 223,5 à 300,5) reste sur la partie plane de la face arrière (z 223,3 à 382,7) ; y 0 (le capuchon de la
# figure est décalé de 9 mm vers l'entrée de câble sur une plaque plus large que celle de la CAO : à y +9 il mordrait la vis du bas, qui ne peut aller plus loin).
# maille : arête maximale de la face arrière de la plaque avant le calcul de l'occlusion (sa triangulation de CAO, des triangles de 150 mm, ne suit plus l'ombre des raccords
# depuis que le couvercle noir, qui la rendait dense, a disparu : elle s'étirait en traînées sur toute la face).
PLAQUE_PILES = dict(y=0.0, z=262.0, cote=72.4, r=4.9, maille=10.0)
BRAS1_J1, BRAS1_J2 = ((0.0, 0.0), 28.0), ((250.0, 0.0), 48.0)
SOCLE_PORTEE = (43.5, 63.2, 322.77, 329.27)     # collerette du fût sous la bride d'adaptation du moteur J1 : r intérieur, r (noyé de 0,4 dans la paroi), z bas, z haut
# Trous des vis (rayon du cercle, azimut de la première, nombre, rayon du trou = rayon nominal de la vis) : six M4 de la bride d'adaptation dans la portée du fût, débouchants ;
# huit M6 du moyeu du bras 1, trous de passage vers les taraudages de la bride de sortie du réducteur. Places : celles des vis de la scène (buildScara).
PORTEE_VIS, MOYEU_VIS = (50.5, 48.0, 6, 2.0), (16.0, 22.5, 8, 3.0)
BRAS1_MOYEU = (24.3, 12.2, 26.0, 6.0)          # moyeu du bras 1 : r de la bride de sortie du réducteur, descente sous le plancher, r et hauteur du bossage du dessus
FONTE = {'name': 'fonte_brute', 'pbrMetallicRoughness': {'baseColorFactor': [0.30, 0.305, 0.315, 1], 'metallicFactor': 0.1,
         'roughnessFactor': 0.82}, 'sans_atlas': True}
# Socle, coffret, plaque, bras 1, capot de l'axe 1 et couvercle J2, deux jeux de cotes. Le SR-3iA : repère des segments du SCARA (socle sur la rehausse : z 216 à 754 ;
# bras 1 : z du repère du segment). fut : r du cylindre, boîte (x0, y0, x1, y1) du bossage arrière, congé de ses angles, z du fût (haut et bas) ; semelle_zmax :
# hauteur sous laquelle la peinture reste sur le segment ; poche : r de l'ouverture du dessus ; fen : fenêtre vers le coffret ;
# de la plaque ; bossage_coffret, tige_plaque (r, L), tete_plaque (r, h) : vis de la plaque (tetes : False si la scène les dessine, comme au 3R)
# bras : z_rayon (cavité), bossage (r, L, noyé), joint (z, R, section), zj2 (plan du couvercle J2).
SOCLE_SR3IA = dict(ep=SOCLE_EP, fut=dict(r=66.0, boite=(-80.0, -52.0, -14.0, 52.0), conge=8.0, z=(228.0, 391.2)), semelle_zmax=228.5, poche=56.0, fen=SOCLE_FEN,
                   portee=SOCLE_PORTEE, moyeu=BRAS1_MOYEU, portee_vis=PORTEE_VIS, moyeu_vis=MOYEU_VIS,
                   x_plaque=SOCLE_X_PLAQUE, presse_etoupe=COFFRET_PRESSE_ETOUPE, plaque_vis=PLAQUE_VIS, piles=PLAQUE_PILES, tetes=True,
                   bossage_coffret=(4.5, 14.0), tige_plaque=(2.0, 15.0), tete_plaque=(3.5, 2.8), j1=BRAS1_J1, j2=BRAS1_J2, z_rayon=20.0, bossage_bras=(4.5, 9.0, 0.4),
                   joint=(54.6, 31.5, 1.2), zj2=0.0)


# Plan 3R : chaque actionneur creux Harmonic Drive est vissé des deux côtés ([HD-FHA] p. 9 : FHA-11C, bride carrée de 60, quatre trous φ 4,5 sur φ 70, centrage φ 59 h7 × 10, face de
# sortie à 13,5 de la face d'appui, six M4 × 5 sur φ 33 ; FHA-8C, bride de 50, quatre φ 3,4 sur φ 58, centrage φ 49 h7 × 10, sortie à 13, six M3 × 5 sur φ 25,5). Cotes des fonderies DÉDUITES :
#   - axe 1 : collerette du fût (z 114 à 122) alésée au centrage ; la bride s'y appuie par-dessous, quatre M4 × 20 montent dedans. Le moyeu du bras 1 descend de 4,5 mm sous son
#     plancher (z 132) jusqu'à la face de sortie (z 127,5) ; six M4 × 12 posées par le dessus, sous le capot de l'axe 1. Percé au centre (φ 8,6) pour les câbles de l'arbre creux ;
#   - axe 2 : l'actionneur est porté par le bras 2 (sa bride sur le fond du moyeu, z 161,5, quatre M3 × 16) ; sa sortie (z 148,5) est vissée au fond d'une cuvette du toit du bras 1
#     par six M3 × 10 posées par-dessous, couvercle de l'axe 2 ôté.
# Les azimuts sont ceux des trous des actionneurs, posés par la scène (build3R : axe 1 tourné de 120°, axe 2 de 0°, retourné). Mêmes nombres dans FIX3R (09_scene.js).
def _cercle(r, a0, n):
    a = np.radians(a0 + 360.0 / n * np.arange(n))
    return np.c_[r * np.cos(a), r * np.sin(a)]


PORTEE_3R, PORTEE_VIS_3R = (29.6, 47.4, 114.0, 122.0), (35.0, 75.0, 4, 2.0)
MOYEU_3R, MOYEU_VIS_3R = (20.5, 4.5, 22.0, 4.5), (16.5, 30.0, 6, 2.0)
ASSISE_J2_3R = ((170.0, 0.0), [(3.3, 143.0), (36.2, 143.0), (36.2, 154.35), (33.6, 154.35), (33.6, 148.5), (3.3, 148.5)], [(x, y, 1.5, 148.5, 143.0) for x, y in _cercle(12.75, 30.0, 6)])


def socle_3r():
    """Cotes des carters creux du Plan 3R : celles du SR-3iA × 0,75, déduites (le modèle r3 est la CAO du SR-3iA à l'échelle 0,75, sans rehausse : le segment 0 part de z = 0 et le
    segment 1 de z = 0 aussi, son plan du couvercle J2 étant à 0,75 × 176 = 132 ; le bras 1 est allongé de 150 à 170, J2 à x = 170). Pas de raccords d'air (l'arbre creux du FHA-8C ne passe
    que les deux câbles). Vis de la plaque : M3 × 10 (ISO 4762 : tête φ 5,5 × 3), la M4 × 12 du SR-3iA × 0,75 ramenée à la taille normalisée voisine, comme celles de pieces3R."""
    s = 0.75
    z0 = lambda z: s * (z - 216.0)                                  # repère du segment 0 : SR-3iA (rehausse de 216) → 3R
    return dict(ep=s * SOCLE_EP, fut=dict(r=s * 66.0, boite=tuple(s * v for v in (-80.0, -52.0, -14.0, 52.0)), conge=s * 8.0, z=(z0(228.0), z0(392.0) - 0.6)),
                semelle_zmax=z0(228.5), poche=s * 48.0,
                fen=(s * SOCLE_FEN[0], z0(SOCLE_FEN[1]), s * SOCLE_FEN[2], z0(SOCLE_FEN[3])), x_plaque=s * SOCLE_X_PLAQUE,
                presse_etoupe=((s * COFFRET_PRESSE_ETOUPE[0][0], 0.0), s * COFFRET_PRESSE_ETOUPE[1]), plaque_vis=[(s * y, z0(z)) for y, z in PLAQUE_VIS], piles=None, tetes=True,
                portee=PORTEE_3R, portee_vis=PORTEE_VIS_3R, moyeu=MOYEU_3R, moyeu_vis=MOYEU_VIS_3R, moyeu_trou=4.3, zj1=s * 176.0, assise_j2=ASSISE_J2_3R,
                bossage_coffret=(s * 4.5, s * 14.0), tige_plaque=(1.5, 10.0), tete_plaque=(2.75, 3.0),
                j1=((0.0, 0.0), s * 28.0), j2=((170.0, 0.0), s * 48.0), z_rayon=s * 176.0 + s * 20.0, bossage_bras=(s * 4.5, s * 9.0, 0.4),
                joint=(s * 176.0 + s * 54.6, s * 31.5, s * 1.2), zj2=s * 176.0)


def _vers(piece, a, d):
    """Pièce (P, N, F) modélisée le long de +z, posée en a et tournée pour que +z regarde d."""
    P, N, F = piece
    d = np.asarray(d, float); d = d / np.linalg.norm(d)
    v = np.cross([0.0, 0.0, 1.0], d); c = d[2]; s2 = v @ v
    if s2 < 1e-12:
        R = np.eye(3) if c > 0 else np.diag([1.0, -1.0, -1.0])
    else:
        K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        R = np.eye(3) + K + K @ K * ((1 - c) / s2)
    return P @ R.T + np.asarray(a, float), N @ R.T, F


def _goujon(a, d, r, L, n=18):
    """Cylindre plein de rayon r et de longueur L, de a le long de d (tige de vis, bossage)."""
    return _vers(revolution((0, 0), [(0, 0), (r, 0), (r, L), (0, L)], n), a, d)


def _percer_trous(piece, trous):
    """Trous de vis verticaux dans une pièce de fonderie (P, N, F) prise seule (bossage, moyeu, portée : une seule face du dessus et une seule du dessous dans la colonne du
    trou). trous : [(x, y, r, z_haut, z_bas, borgne)] ; le trou est au diamètre nominal de la vis (filet non dessiné : la tige y est en contact). Borgne : percé par le
    dessus, fond plat ; sinon débouchant. La paroi du trou a les 16 sommets du perçage. Rend (P, N, F)."""
    from shapely.geometry import Point
    P, N, F = piece
    parois = []
    for x, y, r, zh, zb, borgne in trous:
        r = r / np.cos(np.pi / 16)                                # 16 pans circonscrits : les plats sont tangents à la tige, qui ne mord pas la matière
        f = Point(x, y).buffer(r, quad_segs=4)
        P, N, F = percer_forme(P, N, F, f, axe=2, sens=1)
        if not borgne:
            P, N, F = percer_forme(P, N, F, f, axe=2, sens=-1)
        parois.append(revolution((x, y), [(r, zh), (r, zb)] + ([(0.0, zb)] if borgne else []), 16, ferme=False))
    return _assembler([(P, N, F)] + parois)


def tige_thk_sr3ia(g):
    """Site seul : la tige du SCARA à la finesse du site, creuse (φ 14). Mêmes gorges que celles de la fiche THK BNS 2020 (tige_cannelee) : la pièce « tige » de l'organe vis2020 est
    « absente », elle est au robot. Elle remplace le maillage booléen de Blender (28 000 triangles, 38 700 après l'occlusion)."""
    acier = next(q[3] for q in g['seg4'] if q[3].get('name') == 'acier')
    rect = next(m for *_, m in lire(os.path.join(SRC, 'interieurs', 'proceduraux', ORGANES['vis2020'][0]))['tige']['prims'])          # acier rectifié de la fiche
    neuve = tige_scara(rect, fine=True)
    g['seg4'] = [q for q in g['seg4'] if q[3].get('name') != 'acier'] + [neuve]
    # la bague du dessus du capot, pleine dans la CAO, est alésée à φ 21 pour la tige (jeu de 0,5 mm au rayon ; repère du bras 2 : la tige est en x = 200)
    percer_trous_vis(g, None, {'capot2_dessus': [[200.0, 0.0, 175.0, 2, -1, 10.5, 20.0, 'tige']]})
    return f'tige THK BNS 2020 : {len(neuve[2]) // 3} triangles'


TROUS_VIS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'trous_vis.json')


def percer_trous_vis(g, robot, T=None):
    """Perce dans les groupes de fonderie d'un robot les trous des vis relevées par outils/audit/trous_de_vis.py (trous_vis.json : par groupe,
    [x, y, z sous la tête, axe, sens, rayon, longueur, fiche], repère du groupe). Le long de chaque vis, les faces qu'elle traverse sont découpées
    (percer_forme, 16 pans circonscrits à la tige) ; chaque traversée de matière (d'une face d'entrée à la face de sortie suivante, ou jusqu'à la
    pointe : trou borgne à fond plat) reçoit sa paroi : dans la primitive percée si elle y entre et en sort (le solide reste fermé), en fonte brute entre deux peaux d'une coque. Les faces hors de la portée de la vis ne sont pas touchées."""
    from shapely.geometry import Point
    main = T is not None
    if T is None:                                                        # T : trous donnés à la main (alésage de la bague de la tige), même forme que le relevé
        if not os.path.exists(TROUS_VIS):
            return 'trous de vis : pas de relevé'
        with open(TROUS_VIS, encoding='utf-8') as f:
            T = json.load(f).get(robot, {})
    n = 0
    for nom, trous in T.items():
        if nom not in g:
            continue
        prims, parois, dans = [list(q) for q in g[nom]], [], {}      # dans : parois qui ferment le solide d'une même primitive (plaque, pièce pleine)
        for tr in trous:
            x, y, z, axe, sens, r, lon = tr[:7]; rt = tr[8] if len(tr) > 8 else 0.0
            if not main and lon < 2.5 * r:                                            # tête relevée seule (empreinte) : pas une tige
                continue
            perm = [(1, 2, 0), (2, 0, 1), (0, 1, 2)][axe]; perm = list(perm); c = np.array([x, y, z], float); u0, v0, t0 = c[perm]
            qs = 4 if r < 6 else 12; pans = 4 * qs                      # 16 pans pour une vis, 48 pour un alésage
            R = r / np.cos(np.pi / pans)
            forme = Point(u0, v0).buffer(R, quad_segs=qs)
            lam = rt > 1.3 * r                                           # tête plus large que la tige : lamage si elle est noyée dans la pièce
            Rt = rt / np.cos(np.pi / pans) + 0.05; forme_t = Point(u0, v0).buffer(Rt, quad_segs=qs)
            a, b = sorted((t0 - sens * (3.0 if lam else 1.0), t0 + sens * (lon + 0.3)))
            coupes = []                                                  # (cote le long de l'axe, +1 : la vis entre dans la matière, −1 : elle en sort)
            for iq, q in enumerate(prims):
                if not main and q[3].get('name') in ('acier', 'vis_acier'):          # les vis elles-mêmes, quand la CAO les range dans le groupe de la pièce
                    continue
                P, N, F = np.asarray(q[0], float), np.asarray(q[1], float), np.asarray(q[2], np.int64).reshape(-1, 3)
                tc = P[F][:, :, axe]
                k = (tc.min(1) >= a) & (tc.max(1) <= b)
                if not k.any():
                    continue
                Q = P[F[k]][:, :, perm]                                  # triangles de la portée, dans (u, v, t)
                e1, e2 = Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]
                nn = np.cross(e1, e2); d = nn[:, 2]
                ok = np.abs(d) > 0.3 * np.linalg.norm(nn, axis=1)
                w = np.array([u0, v0]) - Q[:, 0, :2]
                det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
                with np.errstate(divide='ignore', invalid='ignore'):
                    s1 = (w[:, 0] * e2[:, 1] - w[:, 1] * e2[:, 0]) / det; s2 = (e1[:, 0] * w[:, 1] - e1[:, 1] * w[:, 0]) / det
                touche = ok & (s1 >= 0) & (s2 >= 0) & (s1 + s2 <= 1)
                if not touche.any():
                    continue
                for i in np.flatnonzero(touche):
                    coupes.append((float(Q[i, 0, 2] + s1[i] * e1[i, 2] + s2[i] * e2[i, 2]), -1 if np.sign(d[i]) == sens else 1, iq))
                sub = garder(P, N, F[k], lambda m: np.ones(len(m), bool)); reste = garder(P, N, F[~k], lambda m: np.ones(len(m), bool)) if (~k).any() else None
                haut = sens * (sub[0][sub[2]][:, :, axe].mean(1) - t0) < -0.05 if lam else np.zeros(len(sub[2]), bool)      # faces au-dessus du dessous de tête
                morceaux = []
                for sel, f in ((haut, forme_t), (~haut, forme)):
                    if sel.any():
                        m = garder(sub[0], sub[1], sub[2][sel], lambda c: np.ones(len(c), bool))
                        for s in (1, -1):
                            m = percer_forme(*m, f, axe=axe, sens=s)
                        morceaux.append(m)
                P2, N2, F2 = _assembler(morceaux + ([reste] if reste is not None else []))
                q[0], q[1], q[2] = P2, N2, np.asarray(F2).ravel()
            vus, uniques = set(), []                                     # axe de la vis sur l'arête commune de deux triangles d'une même face : une seule coupe
            for t, e, iq in coupes:
                if (round(t, 2), e) not in vus:
                    vus.add((round(t, 2), e)); uniques.append((t, e, iq))
            coupes = sorted(uniques, key=lambda e: sens * e[0])
            pointe, ring = t0 + sens * lon, np.array(forme.exterior.coords)[:-1]
            # traversées de matière : de l'entrée où la vis passe du vide à la matière jusqu'à la sortie qui la rend au vide (les solides emboîtés,
            # bossage noyé dans un toit, comptent pour un) ; sans sortie avant la pointe, le trou est borgne
            passes, fond, debut = [], 0, None                           # (entrée, fin, borgne, primitive de l'entrée si la sortie est la sienne, sinon None)
            for t, e, iq in coupes:
                if e == 1 and fond == 0:
                    debut = (t, iq)
                fond = max(0, fond + e)
                if e == -1 and fond == 0 and debut is not None:
                    passes.append((debut[0], t, False, debut[1] if iq == debut[1] else None)); debut = None
            if debut is not None:
                passes.append((debut[0], pointe, True, debut[1]))
            ou = lambda iq: parois if iq is None else dans.setdefault(iq, [])
            if lam and passes and sens * (passes[0][0] - t0) < -0.05:   # lamage : paroi au rayon de la tête jusqu'au dessous de tête, puis portée annulaire
                te = passes[0][0]; passes[0] = (t0, *passes[0][1:])
                rg, ri = np.array(forme_t.exterior.coords)[:-1], np.array(forme.exterior.coords)[:-1]; m = len(rg)
                Pw = np.zeros((4 * m, 3)); Nw = np.zeros_like(Pw)
                for j, (rr, tt) in enumerate(((rg, te), (rg, t0), (rg, t0), (ri, t0))):
                    Pw[j * m:(j + 1) * m, perm[0]] = rr[:, 0]; Pw[j * m:(j + 1) * m, perm[1]] = rr[:, 1]; Pw[j * m:(j + 1) * m, axe] = tt
                Nw[:2 * m, perm[0]] = np.tile((u0 - rg[:, 0]) / Rt, 2); Nw[:2 * m, perm[1]] = np.tile((v0 - rg[:, 1]) / Rt, 2); Nw[2 * m:, axe] = -sens
                Fw = np.array([[o + j, o + (j + 1) % m, o + m + j] for o in (0, 2 * m) for j in range(m)] + [[o + (j + 1) % m, o + m + (j + 1) % m, o + m + j] for o in (0, 2 * m) for j in range(m)])
                fl = np.einsum('ij,ij->i', np.cross(Pw[Fw[:, 1]] - Pw[Fw[:, 0]], Pw[Fw[:, 2]] - Pw[Fw[:, 0]]), Nw[Fw].sum(1)) < 0
                Fw[fl] = Fw[fl][:, ::-1]
                ou(passes[0][3]).append((Pw, Nw, Fw))
            for t, fin, borgne, iq in passes:
                if abs(fin - t) < 0.05:
                    continue
                m = len(ring)
                Pw = np.zeros((2 * m + (m + 1 if borgne else 0), 3)); Nw = np.zeros_like(Pw)
                for j, tt in enumerate((t, fin)):
                    Pw[j * m:(j + 1) * m, perm[0]] = ring[:, 0]; Pw[j * m:(j + 1) * m, perm[1]] = ring[:, 1]; Pw[j * m:(j + 1) * m, axe] = tt
                    Nw[j * m:(j + 1) * m, perm[0]] = (u0 - ring[:, 0]) / R; Nw[j * m:(j + 1) * m, perm[1]] = (v0 - ring[:, 1]) / R
                Fw = [[j, (j + 1) % m, m + j] for j in range(m)] + [[(j + 1) % m, m + (j + 1) % m, m + j] for j in range(m)]
                if borgne:
                    Pw[2 * m:3 * m] = Pw[m:2 * m]; Pw[3 * m, perm[0]], Pw[3 * m, perm[1]], Pw[3 * m, axe] = u0, v0, fin
                    Nw[2 * m:, axe] = -sens
                    Fw += [[2 * m + j, 2 * m + (j + 1) % m, 3 * m] for j in range(m)]
                Fw = np.array(Fw)
                fl = np.einsum('ij,ij->i', np.cross(Pw[Fw[:, 1]] - Pw[Fw[:, 0]], Pw[Fw[:, 2]] - Pw[Fw[:, 0]]), Nw[Fw].sum(1)) < 0
                Fw[fl] = Fw[fl][:, ::-1]
                ou(iq).append((Pw, Nw, Fw))
            n += 1
        for iq, L in dans.items():
            q = prims[iq]
            P2, N2, F2 = _assembler([(np.asarray(q[0], float), np.asarray(q[1], float), np.asarray(q[2]).reshape(-1, 3))] + L)
            q[0], q[1], q[2] = P2, N2, np.asarray(F2).ravel()
        if parois:
            Pp, Np_, Fp = _assembler(parois)
            prims.append([Pp, Np_, np.asarray(Fp).ravel(), FONTE])
        g[nom] = [tuple(q) for q in prims]
    return f'trous de vis : {n} percés'


def _tore(centre, R, t, n=40, m=14):
    """Joint torique : cercle de rayon t à la distance R de l'axe z, centré en z = centre[2]."""
    prof = [(R + t * np.cos(a), centre[2] + t * np.sin(a)) for a in np.linspace(0, 2 * np.pi, m, endpoint=False)]
    P, N, F = revolution((centre[0], centre[1]), prof, n)
    return P, N, F


def subdiviser(P, N, F, L, garde=None):
    """Coupe en leur milieu les arêtes plus longues que L (maillage conforme, forme et normales inchangées) des triangles que garde(P[F]) retient (tous, par défaut) :
    l'occlusion par sommet n'a de précision que celle du maillage, et le raffinement adaptatif (raffiner) ne voit pas un creux plus petit que ses triangles. Rend
    (P, N, F) avec F à plat (n, 3) ; les sommets des triangles non retenus sont gardés tels quels.
    Truc : raffiner coupe une arête si la « mesure » au milieu s'écarte de la moyenne de ses bouts ; avec |X|², l'écart au milieu vaut |ab|² / 4 (> 16 pour une arête de plus
    de 8 mm), donc toute arête plus longue que L est coupée, à chaque tour, jusqu'à ce qu'il n'en reste plus."""
    F = np.asarray(F, np.int64).reshape(-1, 3)
    m = np.ones(len(F), bool) if garde is None else np.asarray(garde(P[F]), bool)
    idx = np.unique(F[m])
    loc = -np.ones(len(P), np.int64); loc[idx] = np.arange(len(idx))
    P2, N2, F2, _ = raffiner(P[idx], N[idx], loc[F[m]], (P[idx] ** 2).sum(1), lambda X, Nn: (X ** 2).sum(1), L, 0.5, tours=12)
    glob = np.r_[idx, len(P) + np.arange(len(P2) - len(idx))]
    return np.r_[P, P2[len(idx):]], np.r_[N, N2[len(idx):]], np.r_[F[~m], glob[F2.reshape(-1, 3)]]


def fenetre_traversante(P, N, F, forme, x_ar, x_av):
    """Perce une fenêtre de forme quelconque (polygone shapely dans le plan (y, z)) de part en part dans une plaque normale à x, entre les plans x_ar (face arrière)
    et x_av (face avant), et en habille le chant. percer_forme ôte les faces des deux plans qui sont dans la forme et coupe celles qui chevauchent son contour ; les
    deux boucles libres qui en résultent (une par face, aux sommets différents) sont reliées par une bande de triangles qui prend chacune de leurs arêtes une fois :
    ni trou ni T, normales vers l'axe de la fenêtre (ombrage à plat : le chant est caché derrière la bride). Les faces de la CAO ne sont pas exactement planes
    (quelques sommets à 0,05 mm du plan) : les boucles se reconnaissent à leur connexité, non à leur x. Rend (P, N, F), étanche si la plaque l'était."""
    from shapely.geometry import Point
    P, N, F = percer_forme(P, N, F, forme, axe=0, sens=-1)
    P, N, F = percer_forme(P, N, F, forme, axe=0, sens=+1)
    F = np.asarray(F, np.int64).reshape(-1, 3)
    _, W = np.unique(np.round(P / 1e-3).astype(np.int64), axis=0, return_inverse=True)
    W = W.ravel()
    G = W[F]
    E = np.stack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]], 1).reshape(-1, 2)
    cle = np.minimum(E[:, 0], E[:, 1]) * (int(W.max()) + 1) + np.maximum(E[:, 0], E[:, 1])
    _, inv, cnt = np.unique(cle, return_inverse=True, return_counts=True)
    libres = E[cnt[inv.ravel()] == 1]
    Pw = np.zeros((int(W.max()) + 1, 3)); Pw[W] = P
    pere = {}

    def racine(u):
        while pere.setdefault(u, u) != u:
            pere[u] = pere[pere[u]]; u = pere[u]
        return u
    for u, w in libres:
        pere[racine(int(u))] = racine(int(w))
    comp = {}
    for u in np.unique(libres):
        comp.setdefault(racine(int(u)), []).append(int(u))
    if len(comp) != 2:
        raise ValueError(f'fenêtre : {len(comp)} boucles libres au lieu de 2 (x {x_ar} et {x_av})')
    bord, L = forme.exterior, forme.exterior.length
    ctr = np.array(forme.centroid.coords[0])
    boucles = []
    for v in sorted(comp.values(), key=lambda c: Pw[c, 0].mean()):             # la plus en arrière d'abord
        v = np.array(v)
        t = np.array([bord.project(Point(Pw[i, 1], Pw[i, 2])) for i in v])
        o = np.argsort(t)
        boucles.append((v[o], t[o]))
    (a, ta), (b, tb) = boucles
    na, nb = len(a), len(b)
    ta2, tb2 = np.r_[ta, ta[0] + L], np.r_[tb, tb[0] + L]
    tri, i, j = [], 0, 0
    while i < na or j < nb:                                       # fermeture à fil : on avance sur la boucle dont le prochain sommet est le plus proche
        pa = ta2[i + 1] if i < na else np.inf
        pb = tb2[j + 1] if j < nb else np.inf
        if pa <= pb:
            tri.append((a[i % na], a[(i + 1) % na], b[j % nb])); i += 1
        else:
            tri.append((b[j % nb], a[i % na], b[(j + 1) % nb])); j += 1
    tri = np.asarray(tri)
    Q = Pw[tri]
    n = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0])
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    vers_axe = np.c_[np.zeros(len(tri)), ctr[0] - Q.mean(1)[:, 1], ctr[1] - Q.mean(1)[:, 2]]
    tri[(n * vers_axe).sum(1) <= 0] = tri[(n * vers_axe).sum(1) <= 0][:, ::-1]
    Q = Pw[tri]
    n = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0])
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    Pn = Q.reshape(-1, 3)
    return np.r_[P, Pn], np.r_[N, np.repeat(n, 3, axis=0)], np.r_[F, np.arange(len(Pn)).reshape(-1, 3) + len(P)]


def socle_bras1_sr3ia(g, p=SOCLE_SR3IA, coulees=None):
    """Remplace les carters pleins du socle et du bras 1 du SR-3iA par des coques de fonderie et leurs pièces démontables (groupes
    {nom: prims}, modifiés en place : voir le commentaire ci-dessus). p : cotes (SOCLE_SR3IA, ou socle_3r() pour le Plan 3R, dont le carénage
    est celui du SR-3iA × 0,75) ; coulees : pièces de fonderie_sr3ia.couler_sr3ia, qui donnent les peaux extérieures. Rend un résumé."""
    import trimesh
    from shapely.geometry import Point, box
    import fonderie_sr3ia as fs
    coulees = coulees or {}
    prim = lambda seg, nom: [q for q in g[seg] if q[3].get('name') == nom]
    mat = lambda seg, nom: prim(seg, nom)[0][3]
    nt = lambda L: sum(len(np.asarray(p[2]).ravel()) // 3 for p in L)
    mesh = lambda q: (q[0], q[1], np.asarray(q[2], np.int64).reshape(-1, 3))
    propre = lambda ext: _sous_maillage(*ext, np.ones(len(ext[2]), bool))            # sans les sommets des faces retirées
    jaune, gris, noir = (mat('seg0', n) for n in ('jaune_fanuc', 'gris_fonte', 'noir_mat'))
    ep, xp, fut_p = p['ep'], p['x_plaque'], p['fut']
    z_bas, z_haut = fut_p['z']

    # ----- socle -----
    P, N, F = mesh(prim('seg0', 'jaune_fanuc')[0])
    reste = []                                                  # la semelle reste sur le segment
    for c in composantes(P, F):
        Q = P[F[c]].reshape(-1, 3)
        if Q[:, 2].max() <= p['semelle_zmax']:
            reste.append(c)
    semelle = _sous_maillage(P, N, F, np.concatenate(reste))
    fut = Point(0, 0).buffer(fut_p['r'], quad_segs=16).union(box(*fut_p['boite']).buffer(-fut_p['conge']).buffer(fut_p['conge'], quad_segs=6))
    P, N, F = extruder(fut, z_bas, z_haut)
    poche = Point(0, 0).buffer(p['poche'], quad_segs=16)
    fen = box(*p['fen'])                                        # plan (y, z) : l'axe du trou est x
    P, N, F = percer_forme(P, N, F, poche, axe=2, sens=1)
    P, N, F = percer_forme(P, N, F, fen, axe=0, sens=-1)
    ext, inte = coque(P, N, F, ep, fond=(2, -1, z_bas), trous=[(2, poche), (0, fen)])
    ext = propre(ext)
    if p.get('portee'):                                         # collerette où se visse la bride d'adaptation du moteur de l'axe 1
        r0, r1, za, zb = p['portee']
        rv, a0, nv, rt = p['portee_vis']                         # trous des vis de la bride d'adaptation (scène : scara_vis_portee_j1)
        aa = np.radians(a0 + 360.0 / nv * np.arange(nv))
        collerette = _percer_trous(revolution((0.0, 0.0), [(r0, za), (r1, za), (r1, zb), (r0, zb)], 64), [(rv * np.cos(a), rv * np.sin(a), rt, zb, za, False) for a in aa])
        inte = _assembler([inte, collerette])
    peau, sem = (ext[0], ext[1], ext[2].ravel(), jaune), [(semelle[0], semelle[1], semelle[2].ravel(), jaune)]
    if 'socle' in coulees:                                      # semelle et fût d'une seule fonte, séparés dans le congé du pied
        zc = z_bas + fs.SEMELLE
        ext = fs.percer_peau(fs.ouvrir(coulees['socle'], 2, zc, +1), [(poche, 2, 1), (fen, 0, -1)])
        inte = fs.chant(ext, inte, 2, z_bas, zc, -1)
        peau, sem = fs.prim(ext, jaune), fs.semelle(coulees['socle'], zc, jaune)
    socle = [peau, (inte[0], inte[1], inte[2].ravel(), FONTE)]

    # ----- coffret et plaque arrière -----
    Pg, Ng, Fg = mesh(prim('seg0', 'gris_fonte')[0])
    Pg, Ng, Fg = couper(Pg, Ng, Fg, xp, axe=0)
    Pc, Nc, Fc = garder(Pg, Ng, Fg, lambda c: c[:, 0] > xp)
    Pc[:, 0] = np.minimum(Pc[:, 0], fut_p['boite'][0])             # la CAO enfonce le coffret de 4 mm dans le fût et la semelle : il s'arrête à leur face arrière, où il s'appuie
    Pp, Np, Fp = garder(Pg, Ng, Fg, lambda c: c[:, 0] < xp)
    Pp, Np, Fp = fermer(Pp, Np, Fp, 0, xp, +1)
    (cx, cy), cr = p['presse_etoupe']
    trou = Point(cx, cy).buffer(cr, quad_segs=16)
    avant = Pc[Pc[:, 0] > fut_p['boite'][0] - 1e-3]                  # ouvert sur toute sa face avant : la paroi arrière du fût le ferme (sa fenêtre laisse passer les câbles et le boîtier à piles)
    (ya, za), (yb, zb) = avant[:, 1:].min(0) + 1.5 * ep, avant[:, 1:].max(0) - 1.5 * ep
    fen_c = box(ya, za, yb, zb).buffer(-fut_p['conge']).buffer(fut_p['conge'], quad_segs=6)
    Pc, Nc, Fc = percer_forme(Pc, Nc, Fc, fen_c, axe=0, sens=1)
    Pc, Nc, Fc = percer_forme(Pc, Nc, Fc, trou, axe=2, sens=1)
    extc, intc = coque(Pc, Nc, Fc, ep, fond=(0, -1, xp), trous=[(0, fen_c), (2, trou)])
    extc = propre(extc)
    peau = (extc[0], extc[1], extc[2].ravel(), gris)
    if 'coffret' in coulees:                                      # coffret et plaque : la même fonte, coupée au milieu de sa rainure
        extc = fs.percer_peau(fs.ouvrir(coulees['coffret'], 0, xp, +1), [(fen_c, 0, 1), (trou, 2, 1)])
        intc = fs.chant(extc, intc, 0, xp, xp, -1); peau = fs.prim(extc, gris)
        Pp, Np, Fp = fs.couper_net(*coulees['coffret'], 0, xp, -1)
        Pp, Np, Fp = fs.aplanir((Pp, Np, Fp), 0, float(Pg[:, 0].min()), -1)
    bossages = [_goujon((xp, y, z), (1, 0, 0), *p['bossage_coffret']) for y, z in p['plaque_vis']]
    Pb, Nb, Fb = _assembler([intc] + bossages)
    coffret = [peau, (Pb, Nb, Fb.ravel(), FONTE)]
    x_face = float(Pp[:, 0].min())                                # face arrière de la plaque (CAO : −132 au SR-3iA)
    ouv = p.get('piles')
    if ouv:                                                       # boîtier à piles du site : fenêtre à la taille de son corps, fermée par son capuchon (scène)
        hf, rf = ouv['cote'] / 2, ouv['r']
        Pp, Np, Fp = fenetre_traversante(Pp, Np, Fp, box(ouv['y'] - hf, ouv['z'] - hf, ouv['y'] + hf, ouv['z'] + hf).buffer(-rf).buffer(rf, quad_segs=8), x_face, xp)
        if 'coffret' not in coulees:                                 # plaque coulée : sa face arrière n'a plus d'occlusion de sommets (adoucir_ao), et la couper seule l'ouvrirait de fissures en T
            Pp, Np, Fp = subdiviser(Pp, Np, Fp, ouv['maille'], lambda Q: (Q[:, :, 0] < x_face + 0.1).all(1))      # la face arrière seule : la face avant est dans le coffret
    plaque = [fs.prim((Pp, Np, Fp), gris) if 'coffret' in coulees else (Pp, Np, Fp.ravel(), gris)] + ([] if ouv else [(q[0], q[1], np.asarray(q[2]).ravel(), noir) for q in prim('seg0', 'noir_mat')])
    if p['tetes']:
        rt, ht = p['tete_plaque']
        tetes = [tete_chc((x_face, y, z), (-1, 0, 0), rt, ht) for y, z in p['plaque_vis']]
        tiges = [_goujon((x_face + 0.3, y, z), (1, 0, 0), *p['tige_plaque']) for y, z in p['plaque_vis']]
        vis = _assembler(tetes + tiges)
        plaque.append((*vis[:2], vis[2].ravel(), VIS_ACIER))

    # ----- bras 1 -----
    P, N, F = mesh(prim('seg1', 'jaune_fanuc')[0])
    formes = []
    for (c, r), sens in ((p['j1'], 1), (p['j2'], 1), (p['j1'], -1), (p['j2'], -1)):
        f = Point(*c).buffer(r, quad_segs=16)
        P, N, F = percer_forme(P, N, F, f, axe=2, sens=sens)
        formes.append((2, f))
    extb, intb = coque(P, N, F, ep, trous=formes)
    extb = propre(extb)
    ti = trimesh.Trimesh(intb[0], intb[2], process=False)
    pa, _, fa = mesh(prim('seg1', 'acier')[0])
    vis_xy = [pa[fa[c]].reshape(-1, 3).mean(0)[:2] for c in composantes(pa, fa)]
    rb, Lb, noye = p['bossage_bras']
    pieces = [intb]
    for x, y in vis_xy:
        loc, _, _ = ti.ray.intersects_location([[x, y, p['z_rayon']]], [[0, 0, 1.0]])
        zt = float(loc[loc[:, 2] > p['z_rayon']][:, 2].min()) + noye          # dessous du toit (le bossage s'y noie de 0,4 mm)
        pieces.append(_goujon((x, y, zt - Lb), (0, 0, 1), rb, Lb))
    if p.get('moyeu'):                                          # moyeu : bouche l'ouverture du plancher (mêmes 64 sommets que percer_forme) et descend à la bride de sortie
        (cx, cy), rt = p['j1']
        rb, hb, rd, hd = p['moyeu']
        zm, rp = p.get('zj1', 0.0), p.get('moyeu_trou', 0.0)      # hauteur du plancher ; passage des câbles sur l'axe (3R)
        rv, a0, nv, rtv = p['moyeu_vis']                          # trous de passage des vis du moyeu (scène : vis_moyeu_j1)
        aa = np.radians(a0 + 360.0 / nv * np.arange(nv))
        pieces.append(_percer_trous(revolution((cx, cy), [(rp, zm - hb), (rb, zm - hb), (rb, zm), (rt, zm), (rt, zm + ep), (rd, zm + ep), (rd, zm + hd), (rp, zm + hd)], 64),
                                    [(cx + rv * np.cos(a), cy + rv * np.sin(a), rtv, zm + hd, zm - hb, False) for a in aa]))
    if p.get('assise_j2'):                                      # 3R : cuvette du toit où se visse la bride de sortie de l'actionneur de l'axe 2
        (cx, cy), prof, vis2 = p['assise_j2']
        pieces.append(_percer_trous(revolution((cx, cy), prof, 64), [(cx + x, cy + y, r, zh, zb, False) for x, y, r, zh, zb in vis2]))
    Pi, Ni, Fi = _assembler(pieces)
    zj, Rj, tj = p['joint']
    joint = _tore((0.0, 0.0, zj), Rj, tj)
    peau = (extb[0], extb[1], extb[2].ravel(), mat('seg1', 'jaune_fanuc'))
    if 'bras1' in coulees:
        peau = fs.prim(fs.percer_peau(coulees['bras1'], [(formes[0][1], 2, 1), (formes[1][1], 2, 1), (formes[2][1], 2, -1), (formes[3][1], 2, -1)]), peau[3])
    bras1 = [peau, (Pi, Ni, Fi.ravel(), FONTE), (*joint[:2], joint[2].ravel(), CAOUTCHOUC)]
    # capot de l'axe 1 : disque noir de la CAO ; les têtes de la CAO (φ 8, sans empreinte) sont remplacées par les vis de la scène (vis_capot_j1)
    toit = np.array([-np.inf, -np.inf, float(extb[0][:, 2].max())])          # la CAO enfonce le disque de 2 mm dans le toit du bras : il se pose dessus
    # Il est tourné au rayon et à la hauteur de la CAO (144 pans au lieu de 64), son arête du dessus chanfreinée de 0,5 mm (× l'échelle)
    capot = []
    for q in prim('seg1', 'noir_mat'):
        lo, hi = np.maximum(q[0], toit).min(0), np.asarray(q[0]).max(0); r, ch = (hi - lo)[0] / 2, (hi - lo)[0] / 168
        disque = revolution(((lo + hi)[0] / 2, (lo + hi)[1] / 2), [(0, lo[2]), (r, lo[2]), (r, hi[2] - ch), (r - ch, hi[2]), (0, hi[2])], 144)
        capot.append((disque[0], disque[1], disque[2].ravel(), q[3]))
    # couvercle du réducteur J2 : godet ouvert vers le bras (plan zj2), de la CAO (disque, un peu plus bas que le plan)
    zj2 = p['zj2']
    Pq, Nq, Fq = mesh(prim('seg1', 'gris_fonte')[0])
    Pq, Nq, Fq = couper(Pq, Nq, Fq, zj2)
    Pq, Nq, Fq = garder(Pq, Nq, Fq, lambda c: c[:, 2] < zj2)
    extq, intq = coque(Pq, Nq, Fq, ep, fond=(2, 1, zj2))
    extq = propre(extq)
    peau = (extq[0], extq[1], extq[2].ravel(), mat('seg1', 'gris_fonte'))
    if 'couvercle_j2' in coulees:
        extq = fs.ouvrir(coulees['couvercle_j2'], 2, zj2, -1); intq = fs.chant(extq, intq, 2, zj2, zj2, +1); peau = fs.prim(extq, peau[3])
    couvercle = [peau, (intq[0], intq[1], intq[2].ravel(), FONTE)]

    g['seg0'] = sem + [(q[0], q[1], np.asarray(q[2]).ravel(), q[3]) for q in prim('seg0', 'acier')]
    del g['seg1']                                               # tout le segment 1 de la CAO est dans les groupes bras1, capot_j1 et couvercle_j2
    g['socle'], g['coffret'], g['plaque_ar'] = socle, coffret, plaque
    g['bras1'], g['capot_j1'], g['couvercle_j2'] = bras1, capot, couvercle
    for k in list(g):                                           # un segment dont tout est passé dans d'autres groupes (bras 2) ne laisse pas de maille vide
        g[k] = [q for q in g[k] if len(q[2])]
        if not g[k]:
            del g[k]
    return (f'socle {nt(socle)} tri, coffret {nt(coffret)}, plaque {nt(plaque)}, bras 1 {nt(bras1)}, capot J1 {nt(capot)}, couvercle J2 '
            f'{nt(couvercle)} ; reste seg0 {nt(g["seg0"])}')


# Corps du bras 2 du SR-3iA (audit d'assemblage du 2026-12-11, docs/AUDIT_ASSEMBLAGE_SR3IA.md ; site seul). La CAO le dessine en trois solides pleins : la dalle peinte
# (z 18 à 44,5 du repère du bras 2, tout le contour), le moyeu de l'axe 2 (cylindre r 61,5, z 0 à 30) et le nez conique sous la tige (r 16 à 30, z −14 à 20), plus le joint du
# capot, une plaque pleine de 6 mm sur tout le contour. Le moteur J2, la couronne du réducteur J2, l'écrou de vis et la tige y étaient noyés. Le groupe « bras2 » en fait une cuve
# de fonderie de 3,2 mm, ouverte en haut sous le capot ; la peau extérieure reste celle de la CAO. DÉDUIT (FANUC ne dessine pas l'intérieur du bras 2) :
#   - moyeu J2 : fond épais (z −0,8 à 13,2). Dessous, un centrage plat (r 14,2 à 46,5) porte sur la couronne du CSF-20-30-2UH, qui s'y visse ; dessus, la bride du moteur J2
#     (β0.2iS, reculé de 7,5 mm : scène) s'y pose, son centrage φ 30 dans un lamage de 2,7, son collet φ 20 et le moyeu d'entrée du réducteur dans l'alésage φ 28,4 ;
#   - nez : REFAIT, la forme de la CAO ne tient pas. Le cône de la CAO (r 16 en z −14 à r 30 en z 20) est plus étroit que le roulement de l'écrou de vis (THK BNS 2020 : corps φ 62,
#     z 4 à 32, bride φ 78 de 6 mm). Il devient un logement : cylindre r 34,2 de z 1 à la dalle, alésé à φ 62,1 pour le corps du roulement, sur un cône de r 16 (z −14, comme la CAO)
#     à r 34,2 ; percé pour la tige (r 11,5) ; une portée annulaire (r 31,05 à 41, jusqu'à z 32) prolonge l'alésage sous la bride φ 78 ;
#   - six bossages taraudés sous les vis de la plaque du moteur J3 (PLAQUE_J3) ; deux colonnettes (φ 9, jusqu'à z 94,5) sous les deux trous de bride du moteur J4 (β0.2iS, sur φ 46,
#     dans l'axe du bras, entre les brins de sa courroie) ; quatre bossages traversés
#     par les vis du capot ; palier de l'écrou de cannelure : couronne (r 23 à 45,5, z 91 à 99) sur deux colonnes (φ 8) de part et d'autre des poulies ;
#   - joint du capot : un cordon de 4 mm de large sur le bord de la cuve, au lieu de la plaque pleine.
# Reste : l'écrou de cannelure (z 87 à 150) dépasse du nez du capot (plafond à z 115 autour de la tige) : voir l'audit.
# Plaque du moteur J3 (fiche plaque_moteur_j3_sr3ia.json : six vis M5 aux places mesurées sur la fig. 3 (b) de FANUC, repère de la plaque, x vers J2). Lue telle quelle, sa vis B
# tombait dans un brin de la courroie de l'axe 3 (poulies Gates de 16 et 40 dents, moteur décalé de 26 mm). DÉDUIT : le y de la figure est compté vers l'autre flanc du bras (plaque en
# miroir, comme dans le générateur de la fiche) : les six vis et leurs bossages dégagent la courroie de 1,8 mm au moins, la plaque reste à 5 mm des parois.
# Les bossages (φ 9) montent jusque sous la plaque (z 62,97) ; trous borgnes M5 de 14,5 mm (les vis descendent de 14 mm sous la plaque).
PLAQUE_J3 = dict(axe=(97.432, 26.0), vis=[(-43.75, -18.0), (-43.75, 10.0), (27.75, -16.75), (27.75, 17.0), (43.75, -12.25), (43.75, 12.5)], r=4.5, z=62.97, trou=(2.5, 14.5))          # z : dessous de la plaque (poulie motrice à z 49 du bras 2, large de 13,97)


def _vis_plaque_j3(p=PLAQUE_J3):
    """Places des six vis de la plaque du moteur J3 dans le repère du bras 2 (la plaque regarde J2 : demi-tour)."""
    return [(p['axe'][0] - x, p['axe'][1] - y) for x, y in p['vis']]


BRAS2_SR3IA = dict(ep=SOCLE_EP, z_dalle=(18.0, 44.5), j2=dict(r=61.5, vis=[(-16.263, 16.263), (16.263, -16.263)], trou=(2.0, 6.0), fond=13.2, centrage=(15.05, 2.7), alesage=14.2, portee=(46.5, -0.8)),
                   nez=dict(c=(200.0, 0.0), tige=11.5, r_bas=16.0, z_bas=-14.0, r=34.2, z_cyl=1.0, alesage=31.05, portee=(41.0, 32.0)),
                   bossages=[(v, PLAQUE_J3['r'], PLAQUE_J3['z'], PLAQUE_J3['trou'][1], PLAQUE_J3['trou'][0]) for v in _vis_plaque_j3()] + [
                             ((120.432, -26.0), 4.5, 94.5, 6.0), ((74.432, -26.0), 4.5, 94.5, 6.0), ((200.0, 43.5), 4.0, 91.5), ((200.0, -43.5), 4.0, 91.5)]
                            + [(v, 4.5, 44.5) for v in CAPOT_VIS],
                   palier=((200.0, 0.0), 23.0, 45.5, 91.0, 99.0), joint=(44.5, 47.5, 4.0))


def cordon_joint(bord, large, retrait=0.4, sigma=3.0, pas=0.5):
    """Cordon du joint du capot : anneau de la largeur donnée, en retrait de la peau (le joint est pincé entre les deux fontes, il ne les affleure pas). Le contour de la CAO est un
    polygone à facettes inégales, qui se voyaient une à une sur le noir : il est rééchantillonné et lissé (gaussienne de sigma mm, tracé fermé), puis allégé à 5 µm près."""
    from shapely.geometry import Polygon
    ligne = bord.exterior
    n = int(ligne.length / pas)
    xy = np.array([ligne.interpolate(i / n, normalized=True).coords[0] for i in range(n)])
    f = np.exp(-2.0 * (np.pi * np.fft.fftfreq(n, ligne.length / n) * sigma) ** 2)
    xy = np.fft.ifft(np.fft.fft(xy, axis=0) * f[:, None], axis=0).real
    net = Polygon(xy).simplify(0.005)
    return net.buffer(-retrait, quad_segs=16).difference(net.buffer(-retrait - large, quad_segs=16))


def _dalle_coulee(coulee, inte, trous, z1, mat):
    """Peau extérieure du corps du bras 2 tirée de la pièce coulée (fonderie_sr3ia), ouverte sous le capot et percée ; rend la prim et la peau intérieure au chant refait."""
    import fonderie_sr3ia as fs
    zc = z1 - fs.LEVRE
    ext = fs.percer_peau(fs.ouvrir(coulee, 2, zc, -1), [(f, 2, -1) for f in trous])
    return fs.prim(ext, mat), fs.chant(ext, inte, 2, z1, zc, +1)


def bras2_sr3ia(g, p=BRAS2_SR3IA, coulees=None):
    """Remplace le corps plein du bras 2 du SR-3iA (ce que capot_sr3ia laisse dans « seg2 ») par une cuve de fonderie et ses portées (groupe « bras2 », voir le commentaire
    ci-dessus). Rend un résumé."""
    from shapely.geometry import Point
    ep = p['ep']
    mesh = lambda q: (q[0], q[1], np.asarray(q[2], np.int64).reshape(-1, 3))
    nt = lambda L: sum(len(np.asarray(p[2]).ravel()) // 3 for p in L)
    propre = lambda ext: _sous_maillage(*ext, np.ones(len(ext[2]), bool))
    par_nom = {}
    for q in g['seg2']:
        par_nom.setdefault(q[3].get('name'), []).append(q)
    (jaune,), (acier,), (noir,) = par_nom['jaune_fanuc'], par_nom['acier'], par_nom['noir_mat']
    z0, z1 = p['z_dalle']
    J, Nz = p['j2'], p['nez']
    cn = Nz['c']
    # ----- dalle : ouverte en haut, percée en dessous sur le moyeu J2 et sur le nez -----
    P, N, F = mesh(jaune)
    trou_j2 = Point(0.0, 0.0).buffer(J['r'] - ep, quad_segs=16)
    trou_nez = Point(*cn).buffer(Nz['alesage'], quad_segs=16)
    for f in (trou_j2, trou_nez):
        P, N, F = percer_forme(P, N, F, f, axe=2, sens=-1)
    ext, inte = coque(P, N, F, ep, fond=(2, 1, z1), trous=[(2, trou_j2), (2, trou_nez)])
    ext = propre(ext)
    peau = (ext[0], ext[1], ext[2].ravel(), jaune[3])
    if coulees and 'dalle' in coulees:
        peau, inte = _dalle_coulee(coulees['dalle'], inte, (trou_j2, trou_nez), z1, jaune[3])
    zf = z0 + ep                                                  # plancher de la cuve
    # ----- moyeu J2 et nez : les deux solides « acier » de la CAO -----
    Pa, Na, Fa = mesh(acier)
    moyeu = nez = None
    for c in composantes(Pa, Fa):
        Q = Pa[Fa[c]].reshape(-1, 3)
        if abs(Q[:, 2].min()) < 0.1 and abs(np.abs(Q[:, 0]).max() - J['r']) < 0.5:
            moyeu = _sous_maillage(Pa, Na, Fa, c)
        elif Q[:, 2].min() < -10:
            nez = _sous_maillage(Pa, Na, Fa, c)
    assert moyeu is not None and nez is not None, 'bras 2 : moyeu J2 ou nez de la CAO introuvable'          # le nez de la CAO n'est pas repris (logement, plus bas)
    # moyeu : coupé au bas de la dalle, sans dessus, fond percé à l'alésage
    Pm, Nm, Fm = couper(*moyeu, z0)
    Pm, Nm, Fm = garder(Pm, Nm, Fm, lambda c: c[:, 2] < z0)
    Pm, Nm, Fm = percer_forme(Pm, Nm, Fm, Point(0.0, 0.0).buffer(J['alesage'], quad_segs=16), axe=2, sens=-1)
    rc, hc = J['centrage']
    rp, zp = J['portee']
    ri = J['r'] - ep
    # peau intérieure (normales vers la cavité) : paroi, siège du moteur, lamage du centrage, alésage ; dessous : centrage plat sur la couronne (normales vers le bas)
    dedans_j2 = revolution((0.0, 0.0), [(ri, zf), (ri, J['fond']), (rc, J['fond']), (rc, J['fond'] - hc), (J['alesage'], J['fond'] - hc), (J['alesage'], zp)], 64, ferme=False)
    rtj, ptj = J['trou']                                           # deux trous borgnes M4 dans le siège : vis de bride du moteur J2 (scène, ROLL_J2)
    dedans_j2 = _percer_trous(dedans_j2, [(x, y, rtj, J['fond'], J['fond'] - ptj, True) for x, y in J['vis']])
    sous_j2 = revolution((0.0, 0.0), [(J['alesage'], zp), (rp, zp), (rp, 0.0)], 64, ferme=False)
    # nez : logement du roulement de l'écrou de vis, à la place du cône de la CAO (peau extérieure : normales dehors ; peau intérieure : vers la cavité)
    ra, zb, rn, zc, tg = Nz['alesage'], Nz['z_bas'], Nz['r'], Nz['z_cyl'], Nz['tige']
    Pn, Nn, Fn = revolution(cn, [(tg, zb), (Nz['r_bas'], zb), (rn, zc), (rn, z0)], 64, ferme=False)
    pente = (rn - Nz['r_bas']) / (zc - zb)
    r_int = lambda z: Nz['r_bas'] + pente * (z - zb) - ep * float(np.hypot(1.0, pente))      # peau intérieure du cône : parallèle à la peau extérieure, à ep (mesuré perpendiculairement)
    z_i = zb + (ra - r_int(zb)) / pente                                          # où l'alésage la rejoint (sous le corps du roulement, qui commence à z 4)
    r_f = r_int(zb + ep)                                                         # son rayon au-dessus du fond
    dedans_nez = revolution(cn, [(ra, zf), (ra, z_i), (max(r_f, tg + 1.0), zb + ep), (tg, zb + ep), (tg, zb)], 64, ferme=False)
    # ----- portées et bossages, posés sur le plancher (noyés de 0,4 mm) -----
    pr1, pz = Nz['portee']
    pieces = [inte, dedans_j2, dedans_nez, revolution(cn, [(ra, zf - 0.4), (pr1, zf - 0.4), (pr1, pz), (ra, pz)], 64)]
    for (x, y), r, zh, *trou in p['bossages']:                    # trou : profondeur du trou borgne M4 d'une colonnette (vis de bride du moteur J4)
        b = _goujon((x, y, zf - 0.4), (0, 0, 1), r, zh - zf + 0.4, 24)
        pieces.append(_percer_trous(b, [(x, y, trou[1] if len(trou) > 1 else 2.0, zh, zh - trou[0], True)]) if trou else b)
    cp, ra, rb, za, zb = p['palier']
    pieces.append(revolution(cp, [(ra, za), (rb, za), (rb, zb), (ra, zb)], 64))
    Pi, Ni, Fi = _assembler(pieces)
    # ----- joint du capot : cordon sur le bord de la cuve -----
    Pj, _, Fj = mesh(noir)
    bord = contour_plan(Pj, Fj, 2, np.ones(len(Fj), bool))
    ja, jb, jl = p['joint']
    cordon = extruder(cordon_joint(bord, jl), ja, jb)
    bras2 = [peau, (Pm, Nm, Fm.ravel(), acier[3]), (*sous_j2[:2], sous_j2[2].ravel(), acier[3]), (Pn, Nn, Fn.ravel(), acier[3]),
             (Pi, Ni, Fi.ravel(), FONTE), (cordon[0], cordon[1], cordon[2].ravel(), noir[3])]
    g['seg2'] = [q for q in g['seg2'] if q[3].get('name') not in ('jaune_fanuc', 'acier', 'noir_mat')]
    g['bras2'] = bras2
    return f'bras 2 : cuve {nt(bras2)} triangles ; reste du segment {nt(g["seg2"])}'


# Corps du bras 2 du Plan 3R (2026-12-21, site seul). Même CAO × 0,75 (dalle z 168 à 187,875, moyeu r 46,1, nez conique r 12 à 22,5), mais ce n'est pas un SCARA : pas de vis à billes, pas de
# moteurs J3 et J4 du SR-3iA. La cuve de 2,4 mm porte, DÉDUIT :
#   - le fond du moyeu (z 155,1 à 161,5), alésé à φ 49,2 pour le centrage du FHA-8C (voir PORTEE_3R), 0,6 mm au-dessus du toit du bras 1 ;
#   - le nez, REFAIT en boîtier de broche : l'axe 3 tourne sans coulisser. Deux roulements 61902 (15 × 28 × 7, ISO 15) dans un alésage φ 28, z 147,5 à 172,5, joint à lèvre au bas ; la peau
#     (r 18 puis r 22,5) laisse 4 mm de paroi autour du roulement du bas, que le cône de la CAO (r 13,4 à cette hauteur) coupait ;
#   - quatre bossages taraudés M4 sous les colonnettes de la platine du moteur 3 (scène : axe3R), quatre bossages sous les vis du capot ;
#   - le joint du capot, cordon de 3 mm sur le bord de la cuve.
# L'arbre de l'axe 3 (ARBRE_3R) remplace, dans les deux livraisons, la tige du SR-3iA, qui n'avait rien à faire là : il sort du nez en φ 18, porte une bride φ 38 × 8 (quatre M4 sur φ 28)
# et s'arrête sous le capot, au-dessus de son écrou de serrage (KM2, M15 × 1).
BRAS2_3R = dict(ep=2.4, z_dalle=(168.0, 187.875), j2=dict(r=46.125, bas=155.1, siege=161.5, alesage=24.6, vis=_cercle(29.0, 45.0, 4), trou=(1.5, 6.2)),
                nez=dict(c=(130.0, 0.0), alesage=14.0, passage=9.5, z=(144.0, 147.5, 173.0), peau=[(17.2, 144.0), (18.0, 144.8), (18.0, 151.0), (22.5, 158.0)], tour=20.5, vis=_cercle(17.3, 45.0, 4)),
                bossages=[((78.0 + dx, dy), 5.5, 173.0, 2.0) for dx in (-19.0, 19.0) for dy in (-22.0, 22.0)], capot=3.4, joint=(187.9, 190.1, 3.0))
ARBRE_3R = [(0.0, 70.0), (18.6, 70.0), (19.0, 70.4), (19.0, 77.6), (18.6, 78.0), (10.6, 78.0), (9.0, 79.6), (9.0, 147.0), (8.5, 147.5), (7.5, 147.5), (7.5, 194.4), (6.9, 195.0), (0.0, 195.0)]


def bras2_3r(g, p=BRAS2_3R, coulees=None):
    """Remplace le corps plein du bras 2 du Plan 3R (ce que capot_sr3ia laisse dans « seg2 ») par une cuve de fonderie (groupe « bras2 »). Rend un résumé."""
    from shapely.geometry import Point
    ep = p['ep']
    mesh = lambda q: (q[0], q[1], np.asarray(q[2], np.int64).reshape(-1, 3))
    nt = lambda L: sum(len(np.asarray(p[2]).ravel()) // 3 for p in L)
    un = lambda nom: next(q for q in g['seg2'] if q[3].get('name') == nom)
    jaune, acier, noir = un('jaune_fanuc'), un('acier'), un('noir_mat')
    z0, z1 = p['z_dalle']
    J, Nz = p['j2'], p['nez']
    cn, zf, ri = Nz['c'], z0 + ep, J['r'] - ep
    P, N, F = mesh(jaune)
    trous = [Point(0.0, 0.0).buffer(ri, quad_segs=16), Point(*cn).buffer(Nz['alesage'], quad_segs=16)]
    for f in trous:
        P, N, F = percer_forme(P, N, F, f, axe=2, sens=-1)
    ext, inte = coque(P, N, F, ep, fond=(2, 1, z1), trous=[(2, f) for f in trous])
    ext = _sous_maillage(*ext, np.ones(len(ext[2]), bool))
    peau = (ext[0], ext[1], ext[2].ravel(), jaune[3])
    if coulees and 'dalle' in coulees:
        peau, inte = _dalle_coulee(coulees['dalle'], inte, trous, z1, jaune[3])
    # peau extérieure usinée : moyeu de l'axe 2 et boîtier de broche
    dehors = _assembler([revolution((0.0, 0.0), [(J['alesage'], J['bas']), (J['r'] - 0.6, J['bas']), (J['r'], J['bas'] + 0.6), (J['r'], z0)], 64, ferme=False),
                         revolution(cn, [(Nz['passage'], Nz['z'][0])] + Nz['peau'] + [(Nz['peau'][-1][0], z0)], 64, ferme=False)])
    siege = _percer_trous(revolution((0.0, 0.0), [(ri, zf), (ri, J['siege']), (J['alesage'], J['siege']), (J['alesage'], J['bas'])], 64, ferme=False),
                          [(x, y, J['trou'][0], J['siege'], J['siege'] - J['trou'][1], True) for x, y in J['vis']])
    ra, (zb, zr, zh) = Nz['alesage'], Nz['z']
    broche = [revolution(cn, [(ra, zf), (ra, zr), (Nz['passage'], zr), (Nz['passage'], zb)], 64, ferme=False),
              _percer_trous(revolution(cn, [(ra, zf - 0.4), (Nz['tour'], zf - 0.4), (Nz['tour'], zh), (ra, zh)], 64),
                            [(cn[0] + x, cn[1] + y, 1.5, zh, z0, True) for x, y in Nz['vis']])]          # quatre M3 du flasque qui retient les roulements
    boss = [_percer_trous(_goujon((x, y, zf - 0.4), (0, 0, 1), r, zt - zf + 0.4, 24), [(x, y, rt, zt, z0, False)]) for (x, y), r, zt, rt in p['bossages']]
    boss += [_goujon((x, y, zf - 0.4), (0, 0, 1), p['capot'], z1 - zf + 0.4, 20) for x, y in capot_3r()['vis']]
    dedans = _assembler([inte, siege] + broche + boss)
    Pj, _, Fj = mesh(noir)
    bord = contour_plan(Pj, Fj, 2, np.ones(len(Fj), bool))
    ja, jb, jl = p['joint']
    cordon = extruder(cordon_joint(bord, jl), ja, jb)
    g['bras2'] = [peau] + [(q[0], q[1], np.asarray(q[2]).ravel(), m) for q, m in ((dehors, acier[3]), (dedans, FONTE), (cordon, noir[3]))]
    g['seg2'] = [q for q in g['seg2'] if q[3].get('name') not in ('jaune_fanuc', 'acier', 'noir_mat')]
    if not g['seg2']:
        del g['seg2']
    return f'bras 2 : cuve {nt(g["bras2"])} triangles'


# Têtes de vis de la semelle dessinées par la CAO du SR-3iA (quatre, dans la matière « acier » du segment 0 : φ 14 × 6 au SCARA, φ 10,5 × 4,5 au 3R, décalées de 2 à 4 mm des places du
# manuel). Sur le site, la scène les remplace par de vraies vis (visSemelle, 09_scene.js) et les retire au chargement ; l'occlusion du modèle les voyait pourtant, et la cuisson les
# gravait dans l'atlas : un disque sombre restait sur la semelle, que la vue éclatée met à nu. Elles sont donc retirées ici, avant l'occlusion, avec le même critère que visSemelle
# (triangles dont les trois sommets sont dans la tranche [z, z + hc] et dont le centre est à moins de rc + 0,5 d'un des cao). Le fichier autonome les garde : visSemelle les filtre.
def sans_tetes_semelle(g, z, hc, rc, cao, seg='seg0'):
    """Retire de g[seg] (matière « acier ») les têtes de vis de la CAO ; rend un résumé. Échoue si elles ne sont pas toutes les quatre trouvées."""
    sortie, retire = [], 0
    for prim in g[seg]:
        pos, nor, ix, mat = prim[:4]
        if mat.get('name') != 'acier':
            sortie.append(prim)
            continue
        F = np.asarray(ix, np.int64).reshape(-1, 3)
        zz = pos[F][:, :, 2]
        cen = pos[F].mean(1)[:, :2]
        d = np.min([np.hypot(cen[:, 0] - cx, cen[:, 1] - cy) for cx, cy in cao], axis=0)
        tete = (zz > z - 0.05).all(1) & (zz < z + hc + 0.05).all(1) & (d < rc + 0.5)
        n_tetes = len(composantes(pos, F[tete])) if tete.any() else 0
        assert n_tetes == len(cao), f'{seg} : {n_tetes} têtes de vis trouvées pour {len(cao)}'
        retire += int(tete.sum())
        P, N, Fr = _sous_maillage(pos, nor, F, ~tete)
        sortie.append((P, N, Fr.ravel(), mat))
    g[seg] = sortie
    return f'têtes de vis de la semelle : {retire} triangles retirés'


# Structure intérieure des coques du LR Mate (2026-12-21, site seul). Les coques creusées depuis la CAO ne tenaient ni les réducteurs ni les moteurs : rien ne reliait la couronne d'un
# réducteur au segment qui la porte, ni sa sortie au segment qu'elle mène. Chaque articulation reçoit donc les voiles et les moyeux que la fonderie coule avec le carter. FANUC ne publie pas
# ces formes : elles sont DÉDUITES des faces d'appui et des cercles de vis des réducteurs ([HD-CSF-C] tableau 041-1 ; [HD-CSF-U]), avec la paroi des coques (3 à 6 mm), et de la place que laissent
# les pièces voisines. Toutes sont de la même fonte que la peau intérieure et partent, dans la vue éclatée, avec leur carter.
def _section(P, F, axe, a):
    """Contour extérieur (polygone shapely, repère de percer_forme) de la section d'un volume plein par le plan axe = a."""
    import trimesh
    from shapely.geometry import LineString, Polygon
    from shapely.ops import unary_union
    n, o = np.zeros(3), np.zeros(3)
    n[axe], o[axe] = 1.0, a
    u = {0: [1, 2], 1: [2, 0], 2: [0, 1]}[axe]
    L = trimesh.intersections.mesh_plane(trimesh.Trimesh(P, np.asarray(F).reshape(-1, 3), process=False), n, o)
    t = unary_union([LineString(s_[:, u]) for s_ in L if np.linalg.norm(s_[0] - s_[1]) > 1e-4]).buffer(0.1, quad_segs=2)       # les fentes de moins de 0,2 mm de la CAO se referment
    q = max(t.geoms, key=lambda g: Polygon(g.exterior).area) if t.geom_type == 'MultiPolygon' else t
    return Polygon(q.exterior).buffer(-0.1, join_style=2).simplify(0.02)


def _voile(poly, ronds, axe, a0, a1):
    """Voile plan de a0 à a1 le long de l'axe : le polygone (repère de percer_forme) moins des trous ronds [((u, v), rayon)]. Rend (P, N, F)."""
    from carters import extruder_axe
    from shapely.geometry import Point
    for c, r in ronds:
        poly = poly.difference(Point(*c).buffer(r, quad_segs=16 if r > 6 else 6))
    if poly.geom_type != 'Polygon':
        poly = max(poly.geoms, key=lambda g: g.area)
    return extruder_axe(poly.simplify(0.05), axe, a0, a1)


def _secteur(profil, a0, a1, n):
    """Secteur de révolution fermé, d'axe z, de a0 à a1 degrés en n pas : profil [(r, z)] simple, parcouru dans le sens trigonométrique, r > 0. Rend (P, N, F)."""
    import mapbox_earcut as earcut
    a = np.radians(np.linspace(a0, a1, n + 1))
    P, N, F, o = [], [], [], 0
    for (r0, z0), (r1, z1) in zip(profil, profil[1:] + profil[:1]):
        L = np.hypot(r1 - r0, z1 - z0); nr, nz = (z1 - z0) / L, -(r1 - r0) / L
        nn = np.c_[nr * np.cos(a), nr * np.sin(a), np.full(n + 1, nz)]
        P += [np.c_[r0 * np.cos(a), r0 * np.sin(a), np.full(n + 1, z0)], np.c_[r1 * np.cos(a), r1 * np.sin(a), np.full(n + 1, z1)]]; N += [nn, nn]
        i = np.arange(n) + o; m = n + 1
        F += [np.c_[i, i + 1, i + m + 1], np.c_[i, i + m + 1, i + m]]; o += 2 * m
    q = np.asarray(profil, float)
    T = np.asarray(earcut.triangulate_float64(q, np.array([len(q)], np.uint32)), np.int64).reshape(-1, 3)
    e = lambda t: np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]])
    T[e(T) < 0] = T[e(T) < 0][:, ::-1]
    for t, s in ((a[0], +1), (a[-1], -1)):                                        # plats des deux bouts : normale vers l'extérieur du secteur
        P.append(np.c_[q[:, 0] * np.cos(t), q[:, 0] * np.sin(t), q[:, 1]]); N.append(np.tile([s * np.sin(t), -s * np.cos(t), 0.0], (len(q), 1)))
        F.append((T if s > 0 else T[:, ::-1]) + o); o += len(q)
    return np.concatenate(P), np.concatenate(N), np.concatenate(F)


def _axe_y(piece, x=0.0, z=0.0):
    """Pièce modélisée le long de +z, couchée le long de +y, son axe passant par (x, z) : un angle a de la révolution devient la direction (cos a, sin a) du plan (x, −z)."""
    return _vers(piece, (x, 0.0, z), (0, 1, 0))


def _sous_peau(peau, plein):
    """Peau intérieure (P, N, F) d'une coque, sans les faces qui sortent du volume plein = (P, F) : dans une languette plus mince que deux parois, la peau intérieure
    d'un côté traverse la peau extérieure de l'autre et s'y voit en éclats sombres. Une face est retirée si l'un de ses dix points, reculé de 0,05 mm vers la matière, est dehors."""
    import trimesh
    m = trimesh.Trimesh(np.asarray(plein[0], float), np.asarray(plein[1], np.int64).reshape(-1, 3), process=False)
    np.random.seed(0)                                                              # contains tire au sort la direction des rayons douteux
    q = np.array([[1, 1, 1], [1.8, .6, .6], [.6, 1.8, .6], [.6, .6, 1.8], [1.38, 1.38, .24], [1.38, .24, 1.38], [.24, 1.38, 1.38], [2.94, .03, .03], [.03, 2.94, .03], [.03, .03, 2.94]]) / 3
    F = np.asarray(peau[2], np.int64).reshape(-1, 3); T = np.asarray(peau[0], float)[F]
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); L = np.linalg.norm(n, axis=1)
    S = np.einsum('qk,fkj->fqj', q, T) - 0.05 * (n / (L[:, None] + 1e-12))[:, None]
    dedans = m.contains(S.reshape(-1, 3)).reshape(len(F), -1).all(1)
    return peau[0], peau[1], F[dedans | (L < 1e-6)]


def _peau_coulee(coulee, percages=(), fonds=()):
    """Peau extérieure d'une coque tirée de la pièce coulée (fonderie_lrmate.py), à la place de celle de la CAO : ouverte comme elle. percages : [(forme, axe, sens, nz_min, garde)]
    (percer_forme ; garde : fonction des centres des faces, ou None) ; fonds : [(axe, plan)], plats que la coque laisse ouverts. Rend la prim (P, N, F à plat, sans matière)."""
    P, N, F = coulee[0], coulee[1], np.asarray(coulee[2], np.int64).reshape(-1, 3)
    for axe, plan in fonds:
        F = F[~(np.abs(P[F][:, :, axe] - plan) < 1e-3).all(1)]
    for forme, axe, sens, nz, garde in percages:
        F = np.asarray(F, np.int64).reshape(-1, 3)
        k = np.ones(len(F), bool) if garde is None else garde(P[F].mean(1))
        P, N, Fk = percer_forme(P, N, F[k], forme, axe=axe, sens=sens, nz_min=nz)
        F = np.concatenate([np.asarray(Fk, np.int64).reshape(-1, 3), F[~k]])
    e = _sous_maillage(P, N, np.asarray(F, np.int64).reshape(-1, 3), np.ones(len(F), bool))
    return e[0], e[1], e[2].ravel()


def _degager_lamages(inte, coulee, vis, appuis):
    """Peau intérieure (P, N, F) d'une coque sans ce qui sort de la pièce coulée : les lamages refaits au rond (fonderie_lrmate.lamages) mordent de quelques dixièmes sur elle."""
    from fonderie_lrmate import EVASEMENT, LAMAGE
    P, N, F = _sous_peau(inte, (coulee[0], coulee[2]))
    c = np.asarray(P)[np.asarray(F).reshape(-1, 3)]
    dans = np.zeros(c.shape[:2], bool)
    for a in appuis:
        h = np.sign(a) * (c[..., 1] - a)                                        # hauteur au-dessus de l'appui
        for x, z in vis:
            dans |= (np.hypot(c[..., 0] - x, c[..., 2] - z) < LAMAGE + 0.6 + EVASEMENT * np.maximum(h, 0.0)) & (h > -1.5)
    return P, N, np.asarray(F).reshape(-1, 3)[~dans.any(1)]


COULEE = {'fonderie': True}                                    # extras d'une prim coulée : ses normales sont celles de la surface, elles ne se refont pas (normales_carters, finitions_lrmate)


def _avec(peau, pieces):
    """Peau intérieure (P, N, F) d'une coque réunie à ses voiles et moyeux, sommets de même place et de même normale (à 18° près) réunis. Rend (P, N, F à plat)."""
    from carters import souder
    P, N, F = _assembler([(peau[0], peau[1], np.asarray(peau[2], np.int64).reshape(-1, 3))] + [(p, n, np.asarray(f, np.int64).reshape(-1, 3)) for p, n, f in pieces])
    W = souder(P); o = np.argsort(W, kind='stable'); vers = np.arange(len(P))
    for g in np.split(o, np.nonzero(np.diff(W[o]))[0] + 1):
        reste = list(g)
        while len(reste) > 1:
            a = reste[0]; pris = [b for b in reste if N[a] @ N[b] > 0.95]
            vers[pris] = a; reste = [b for b in reste[1:] if b not in pris]
    F = vers[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]
    u, i = np.unique(F, return_inverse=True)
    return P[u], N[u], i.ravel()


# Embase du LR Mate 200iD (étape 7, site seul). Le modèle CAO est un volume plein, fermé, dont la fonderie ne fait qu'une coque. Sur le site, l'embase
# devient une coque de fonderie de 3,2 mm (déduite, la même que celle du SR-3iA et que la bande de paroi de l'écorché en coupe, docs/INTERIEURS.md § 6) ;
# sa peau extérieure est celle de la CAO. Trois groupes de plus, démontables :
#   - couv_piles    : couvercle du boîtier de piles (« Battery box cover », [FANUC-LR] fig. 7.3.1 (a)), face +y. La CAO le dessine par une rainure de 0,5 mm
#                     de large et 3 mm de fond, autour d'une face plane (|x| ≤ 42,1 ; z 20,5 à 134,5) : cette empreinte est relevée sur la CAO, le carter y est
#                     percé et le couvercle est un prisme de cette empreinte. Épaisseur de 4 mm, DÉDUITE : la rainure de la CAO n'a que 3 mm de fond, mais le
#                     joint A290-7142-X249 (1 mm) se pose sous le couvercle, sur la bride du boîtier (faisceau6R : joint, couvercle intérieur, piles) ;
#   - panneau_conn  : panneau de connecteurs de l'axe 1 (« Connector panel », fig. 8.1 (a)), arrière. Même méthode : rainure de 0,6 mm de large et 4,2 mm de
#                     fond autour d'une plaque (|y| ≤ 56,5 ; z 13,5 à 146,5) ; la plaque est un prisme de 4,2 mm, qui emporte le connecteur multibroche et les deux
#                     raccords d'air Rc1/4 de la CAO (en acier : la CAO les peint en jaune) et leurs six têtes de vis ;
#   - seg0          : la semelle (pied de fixation, z ≤ 15,5), pleine : c'est le pas de la CAO entre le pied (y ±95) et le fût (y ±92).
# Déduits : la paroi, l'épaisseur du couvercle, la matière brute de l'intérieur (fonte d'aluminium), l'ouverture du dessus (r 45 : le logement du réducteur
# J1, rg 42 dans l'atelier) et le passage de la gaine en hélice (r 9,5 à 56 mm de l'axe, 229° : tracé de faisceau6R). Mesurés sur la CAO : les deux empreintes.
LR_EP = 3.2
LR_SEMELLE_Z = 15.48                                 # plan de coupe entre le pied et le fût (le pied porte la saillie de 3 mm autour du fût, à z 15)
LR_COUV_FOND = 88.0                                  # dessous du couvercle des piles (y)
LR_PAN_FOND = -99.0                                  # dessous du panneau de connecteurs (x) ; sa face est à x = −103,2
LR_PAN_FACE = -103.2
LR_PAN_Z0 = 16.5                                     # bas du panneau (la plaque de la CAO commence à 13,5)
LR_POCHE = ((0.0, 0.0), 66.0)                        # ouverture du dessus de l'embase : le réducteur de l'axe 1 et, autour de lui, tout l'anneau que balaie la gaine en hélice (rayon 56, gaine
                                                     # de 8,5, jeu de 1,5) quand l'axe 1 va d'une butée à l'autre ; une ouverture à la place de la gaine à q1 = 0 la laissait couper la tôle
LR_GAINE = (56.0 * np.cos(np.radians(229.0)), 56.0 * np.sin(np.radians(229.0)))              # axe des deux serre-câbles de la gaine (faisceau6R : H.rho, H.f0)
LR_RACCORDS = (26.6, (56.0, 86.0), 4.95)              # y, z, rayon : tiges des deux raccords d'air Rc1/4 au travers du panneau
LR_GOUPILLE = ((0.0, -72.0), 4.0)                    # (x, y), rayon : goupille élastique de la butée de l'axe 1, plantée dans le dessus du socle
LR_SERRE = 11.5                                      # rayon des serre-câbles à rotule (faisceau6R)
# Voile qui porte le CSF-20-30-2UH de l'axe 1 : posé sur sa collerette (φ 93, face à z 140 ; six vis M5 sur φ 82, [HD-CSF-U]), il va jusqu'à la paroi du fût et tient la rotule basse de la gaine
LR_S0_VOILE = dict(z=(140.0, 146.0), bord=84.0, alesage=38.6, vis=(41.0, 2.5, 30.0), rotule=150.0)


def embase_lrmate(g, coulee=None, couvercle=None):
    """Remplace le fût plein de l'embase du LR Mate (segment 0 des groupes g = {nom: prims}, modifiés en place) par une coque de fonderie, son couvercle
    des piles et son panneau de connecteurs : voir le commentaire ci-dessus. coulee : embase et semelle coulées (fonderie_lrmate.embase), qui donnent la peau extérieure ;
    couvercle : fonction (empreinte) → couvercle coulé. Rend un résumé."""
    from shapely.geometry import Point, box
    from carters import contour_plan, extruder_axe, faces_dans_forme, normales_faces
    prim = lambda seg, nom: [p for p in g[seg] if p[3].get('name') == nom]
    nt = lambda L: sum(len(np.asarray(p[2]).ravel()) // 3 for p in L)
    jaune, acier = prim('seg0', 'jaune_fanuc')[0], prim('seg4', 'acier')[0][3]
    vis = prim('seg0', 'vis_acier')[0]
    P, N, F = jaune[0], jaune[1], np.asarray(jaune[2], np.int64).reshape(-1, 3)
    # ----- semelle (pied) : sous le plan de coupe, fermée par un couvercle plat
    Pc, Nc, Fc = couper(P, N, F, LR_SEMELLE_Z, axe=2)
    sem = garder(Pc, Nc, Fc, lambda c: c[:, 2] < LR_SEMELLE_Z)
    sem = fermer(*sem, 2, LR_SEMELLE_Z, +1)
    P, N, F = garder(Pc, Nc, Fc, lambda c: c[:, 2] > LR_SEMELLE_Z)
    fn, _ = normales_faces(P, F)
    cen = P[F].mean(1)
    # ----- empreintes du couvercle des piles (face y = 92 dans la rainure) et du panneau (face x = −103,2) relevées sur la CAO
    cov = contour_plan(P, F, 1, (fn[:, 1] > 0.99) & (np.abs(cen[:, 1] - 92.0) < 0.05) & (np.abs(cen[:, 0]) < 42.3))
    pan = contour_plan(P, F, 0, (fn[:, 0] < -0.99) & (np.abs(cen[:, 0] - LR_PAN_FACE) < 0.05) & (np.abs(cen[:, 1]) < 56.8))
    # Le panneau commence au-dessus du bord bas de la fenêtre (LR_PAN_Z0) : plus bas, la rainure de la CAO finit en arrondis de moins de 1 mm qui, décalés de la paroi,
    # donnent des sommets aberrants ; la plaque garde donc une lèvre de 3 mm en bas, dans l'embase, comme le cadre de la CAO.
    pan = pan.intersection(box(-200, LR_PAN_Z0, 200, 400))
    fen_c, fen_p = cov.buffer(0.5, join_style=2), pan.buffer(0.6, join_style=2)          # contour extérieur des rainures
    lat_c = (np.abs(fn[:, 1]) < 0.3) & (cen[:, 1] > LR_COUV_FOND + 0.9) & (cen[:, 1] < 92.1) & faces_dans_forme(P, F, fen_c, 1)
    lat_p = (np.abs(fn[:, 0]) < 0.3) & (cen[:, 0] > LR_PAN_FACE - 0.1) & (cen[:, 0] < LR_PAN_FOND + 0.1) & faces_dans_forme(P, F, fen_p, 0)
    quinc = cen[:, 0] < LR_PAN_FACE - 0.05                                                 # connecteur multibroche et raccords : au-delà de la plaque
    # ----- quincaillerie du panneau : fermée sur la face de la plaque
    Pq, Nq, Fq = garder(P, N, F, lambda c: c[:, 0] < LR_PAN_FACE - 0.05)
    Pq, Nq, Fq = fermer(Pq, Nq, Fq, 0, LR_PAN_FACE, +1)
    # ----- corps : retire les parois des rainures et la quincaillerie, perce les faces du dessus des fenêtres, du logement du réducteur et du passage
    u, inv = np.unique(F[~(lat_c | lat_p | quinc)].ravel(), return_inverse=True)
    Pb, Nb, Fb = P[u], N[u], inv.reshape(-1, 3)
    poche = Point(*LR_POCHE[0]).buffer(LR_POCHE[1], quad_segs=24)
    goup = Point(*LR_GOUPILLE[0]).buffer(LR_GOUPILLE[1], quad_segs=8)
    for forme, axe, sens in ((fen_c, 1, +1), (fen_p, 0, -1), (poche, 2, +1), (goup, 2, +1)):
        Pb, Nb, Fb = percer_forme(Pb, Nb, Fb, forme, axe=axe, sens=sens)
    ext, inte = coque(Pb, Nb, Fb, LR_EP, fond=(2, -1, LR_SEMELLE_Z), trous=[(2, poche), (2, goup), (1, fen_c), (0, fen_p)])
    # La peau intérieure ne descend pas sous la semelle (les sommets voisins du plan de coupe, décalés de la paroi, descendaient jusqu'à 3 mm plus bas : sur les arêtes
    # de la CAO qui y finissent en pente) et ne dépasse pas la boîte de la peau extérieure (un sommet de l'arrondi du cadre du panneau, décalé de 1 mm en dehors).
    lo, hi = ext[0].min(0), ext[0].max(0)
    inte = _sous_peau((np.clip(inte[0], np.maximum(lo, [-1e9, -1e9, LR_SEMELLE_Z]), hi), inte[1], inte[2]), (jaune[0], jaune[2]))
    ext = _sous_maillage(*ext, np.ones(len(ext[2]), bool))
    V = LR_S0_VOILE
    z0, z1 = V['z']; rv, tv, av = V['vis']
    rot = np.sqrt(LR_SERRE ** 2 - (V['rotule'] - z1) ** 2)                                   # la rotule repose sur l'arête haute de son trou
    vis6 = [(rv * np.cos(np.radians(av + 60 * k)), rv * np.sin(np.radians(av + 60 * k))) for k in range(6)]
    contour = _section(jaune[0], jaune[2], 2, (z0 + z1) / 2).buffer(-LR_EP / 2).intersection(Point(0, 0).buffer(V['bord'], quad_segs=24))
    voile = _voile(contour, [((0, 0), V['alesage']), (LR_GAINE, rot)] + [(c, tv) for c in vis6], 2, z0, z1)
    tetes = [tete_chc((x, y, z1), (0, 0, 1), 4.25, 5.0) for x, y in vis6]
    dedans = _avec(inte, [voile])
    T = _assembler([(np.asarray(t[0]), np.asarray(t[1]), np.asarray(t[2]).reshape(-1, 3)) for t in tetes])
    peau = (ext[0], ext[1], ext[2].ravel(), jaune[3])
    if coulee is not None:
        from fonderie import couper_net, ecarter, recoudre
        Pk = ecarter(coulee[0], 2, LR_SEMELLE_Z)
        sem = recoudre(*couper_net(Pk, coulee[1], coulee[2], 2, LR_SEMELLE_Z, -1))
        haut = garder(*couper(Pk, coulee[1], coulee[2], LR_SEMELLE_Z, axe=2), lambda c: c[:, 2] > LR_SEMELLE_Z)
        peau = (*_peau_coulee(haut, [(fen_c, 1, +1, 0.3, lambda c: c[:, 1] > 85.0), (fen_p, 0, -1, 0.3, lambda c: c[:, 0] < -98.0), (poche, 2, +1, 0.3, None), (goup, 2, +1, 0.3, None)]), jaune[3], COULEE)
    fut = [peau, (*dedans, FONTE), (T[0], T[1], T[2].ravel(), VIS_ACIER)]
    # ----- couvercle et panneau : prismes des empreintes
    cp = extruder_axe(cov, 1, LR_COUV_FOND, 92.0)
    yr, zr, rr = LR_RACCORDS
    pp = _voile(pan, [((yr, z), rr) for z in zr], 0, LR_PAN_FACE, LR_PAN_FOND)
    couv = [(cp[0], cp[1], cp[2].ravel(), jaune[3])]
    if couvercle is not None:
        q = couvercle(cov, LR_COUV_FOND, 92.0); couv = [(q[0], q[1], np.asarray(q[2]).ravel(), jaune[3], COULEE)]
        jp = extruder_axe(fen_c.buffer(-0.02, join_style=2).difference(cov.buffer(0.02, join_style=2)), 1, LR_COUV_FOND + 0.5, 91.2)        # tranche du joint A290-7142-X249, dans le jour du couvercle
        couv.append((jp[0], jp[1], np.asarray(jp[2]).ravel(), CAOUTCHOUC))
    panneau = [(pp[0], pp[1], pp[2].ravel(), jaune[3]), (Pq, Nq, Fq.ravel(), acier), (vis[0], vis[1], np.asarray(vis[2]).ravel(), vis[3])]
    g['seg0'] = [(sem[0], sem[1], np.asarray(sem[2]).ravel(), jaune[3], *([COULEE] if coulee is not None else []))]
    g['embase'], g['couv_piles'], g['panneau_conn'] = fut, couv, panneau
    return f'embase {nt(fut)} tri, couvercle {nt(couv)}, panneau {nt(panneau)}, semelle {nt(g["seg0"])}'


# Carter de l'axe 3 du LR Mate (étape 7, site seul). La CAO est un volume plein ; la fonderie le coule creux (paroi déduite de 3,2 mm). Le carter se ferme à l'arrière
# par un couvercle ([FANUC-LR] fig. 8.1 (b), « J3 casing cover » : 4 vis M4 × 10, 2,0 N·m, joint torique A290-7142-X409) : c'est le dôme arrière. Les quatre lamages de la CAO
# (faces de 4 × 11 mm tournées vers l'arrière, aux coins du dôme) sont les fonds où portent les têtes des vis : MESURÉS, leur plan a pour normale (−cos 10°, 0, sin 10°),
# ajustée sur les 36 faces des plots, et passe à 46,319 mm de l'origine du segment (les plots sont à ± 0,25 mm de ce plan : la CAO n'est pas plus précise). Le plan de joint est
# parallèle, 4,65 mm plus bas (déduit : vis M4 × 10, sous tête de 10 mm : la bride du couvercle en porte environ la moitié, l'autre moitié prend dans le carter ; la valeur
# exacte est choisie à plus de 30 µm de tout sommet des deux peaux, pour que la coupe ne produise aucune face aplatie). Groupes :
#   - carter_j3    : le corps en coque, peau extérieure de la CAO, intérieur en fonte brute, chant plan sur le plan de joint ;
#   - couvercle_j3 : le dôme arrière avec ses quatre lamages, en coque ; il part dans la direction de la normale du plan, après ses quatre vis ;
#   - seg3         : le joint torique du couvercle, déduit (φ 2,4 comme celui du capot de l'axe 1 du SR-3iA, au milieu de la paroi, dans le plan de joint).
# Ouvertures : là où une pièce traverse la paroi, et seulement là (règle de l'étape 7). Chacune est l'enveloppe convexe de la pièce prise à mi-épaisseur de la paroi, plus 1,5 mm de jeu
# (déduit) : le faisceau (gaine, câbles, tuyaux de `faisceau6R`) entre par le flanc +y, sur l'axe 3 (passe-câble, rond de rayon LR_PASSE_CABLE plus le jeu, coaxial au trou
# de la joue +y du bras 1 : il ne se décale pas quand le carter tourne), et sort par la face avant, dans l'arbre creux de l'axe 4 (LR_J4_PALIER). Au flanc −y,
# le bossage est alésé pour le moyeu mené (LR_J3_MOYEU) ; au flanc +y, la goupille de la butée a son trou (LR_J3_BUTEE). Le CSF-11 et le moteur de l'axe 4 sont entièrement dans
# le carter ; le CSF-14 et sa courroie sont dans la joue −y du bras 1 depuis le 2026-12-21, et le fond du carter est refermé.
LR_J3_COUPE = 41.67                                  # plan de joint (d = −n·p, n = (−cos 10°, 0, sin 10°)) : 4,65 sous les quatre plots (d = 46,319, MESURÉ), à plus de 30 µm de tout sommet des deux peaux (une CAO en a partout)
LR_J3_ANGLE = 10.0
LR_J3_JEU = 1.5                                      # jeu autour de la pièce qui traverse la paroi (déduit)
LR_J3_AV_X = 86.9                                    # plan médian de la paroi avant ; le trou y est celui de l'arbre creux de l'axe 4 (LR_J4_PALIER)
LR_J3_BUTEE = ((56.0, -8.0), 4.0)                     # (x, z), rayon : goupille de la butée de l'axe 3 dans le flanc +y (pieces6R, 09_scene.js), serrée dans son trou
# Moyeu mené de l'axe 3 (2026-12-21) : le bossage −y du carter (φ 84, y −64 à −72) entre de 4,8 mm dans la joue du bras 1 ; il est alésé, et un moyeu de fonte y reçoit le moyeu de la flexspline
# du CSF-14 (face à y = −66, six vis M4 sur φ 17, [HD-CSF-C] tableau 041-1) et porte la bague intérieure du roulement de l'articulation (φ 70). Profil (r, y) autour de l'axe 3 ; DÉDUIT.
LR_J3_MOYEU = [(0.0, -66.0), (12.0, -66.0), (12.0, -67.9), (19.5, -67.9), (19.5, -79.8), (35.0, -79.8), (35.0, -72.0), (41.5, -72.0), (41.5, -61.5), (0.0, -61.5)]
LR_J3_FLANC = -63.05                                 # flanc −y du carter : le bossage de la CAO, étiré avec le bras, n'est plus rond et tournerait dans la lèvre du bras 1
LR_J3_ALESAGE = 34.8                                 # trou du bossage : la paroi du moyeu (r 35) le remplit
# Cloison de l'axe 4 : le βiS 0.4 (sans frein, [FANUC-LR] fig. 3.1 (a) : 60 × 75) est vissé derrière elle (centrage φ 50, quatre vis M5 sur φ 70), la couronne du CSF-11 devant (huit vis
# M2,5 sur φ 35). x : face du moteur, fond du centrage, face de la couronne ; z au-dessus de z0 seulement : le faisceau passe dessous.
LR_J4_CLOISON = dict(x=(36.0, 39.5, 46.3), z=35.0, z0=1.0, centrage=25.05, passage=12.0, vis_m=(35.0, 2.5, 35.0), vis_c=(17.5, 1.25, 8, 0.0))       # vis : rayon du cercle, rayon du trou, …, angle du premier (y vers z)
# Palier de l'arbre creux de l'axe 4 (roulement 6807, φ 35 × 47 × 7) : bossage de la face avant, dedans, sur l'axe 4 de l'atelier (z = 0)
LR_J4_PALIER = dict(r=(23.5, 27.0), x=(77.5, 86.0), trou=18.2)
LR_J3_FENTE = 0.7                                    # jour entre les lèvres du carter et du couvercle (joint torique comprimé entre les deux, déduit)
LR_J3_JOINT = 1.2                                    # rayon de la section du joint torique (φ 2,4, déduit)
NOIR_MARQUAGE = {'name': 'noir_marquage', 'pbrMetallicRoughness': {'baseColorFactor': [0.012, 0.012, 0.013, 1], 'metallicFactor': 0.0, 'roughnessFactor': 0.4}, 'sans_atlas': True}
CAOUTCHOUC = {'name': 'caoutchouc', 'pbrMetallicRoughness': {'baseColorFactor': [0.02, 0.02, 0.022, 1], 'metallicFactor': 0.0, 'roughnessFactor': 0.72}, 'sans_atlas': True}


def _tourner_y(P, N, deg):
    """Rotation autour de y de l'angle deg (x' = x cos − z sin, z' = x sin + z cos) des positions et des normales. Rend (P', N')."""
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg))
    R = np.array([[c, 0.0, -s], [0.0, 1.0, 0.0], [s, 0.0, c]])
    return np.asarray(P, float) @ R.T, np.asarray(N, float) @ R.T


def _tube_boucle(pts, rayon, n=10):
    """Tube de section circulaire le long d'une boucle fermée de points 3D (anneaux de n sommets, repère de Frenet approché). Rend (P, N, F) fermé."""
    pts = np.asarray(pts, float); m = len(pts)
    T = np.roll(pts, -1, 0) - np.roll(pts, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None]
    ref = np.array([0.0, 0.0, 1.0]) if abs(T[:, 2]).max() < 0.9 else np.array([0.0, 1.0, 0.0])
    U = np.cross(T, ref); U /= np.linalg.norm(U, axis=1)[:, None]
    V = np.cross(T, U)
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    N_ = np.cos(a)[None, :, None] * U[:, None, :] + np.sin(a)[None, :, None] * V[:, None, :]
    P = pts[:, None, :] + rayon * N_
    i, j = np.meshgrid(np.arange(m), np.arange(n), indexing='ij')
    a0 = i * n + j; a1 = ((i + 1) % m) * n + j; b0 = i * n + (j + 1) % n; b1 = ((i + 1) % m) * n + (j + 1) % n
    F = np.r_[np.c_[a0.ravel(), a1.ravel(), b1.ravel()], np.c_[a0.ravel(), b1.ravel(), b0.ravel()]]
    return P.reshape(-1, 3), N_.reshape(-1, 3), F


def carter_j3_lrmate(g, coulee=None):
    """Remplace le carter plein de l'axe 3 du LR Mate (segment 3 des groupes g, modifiés en place) par une coque, son couvercle arrière et son joint torique : voir le commentaire
    ci-dessus. On coupe le volume plein au plan de joint (repère tourné de 10° autour de y : le plan devient x' = −d), on ferme chaque moitié par un plat, puis on creuse
    chacune (coque, fond = le plat) : le chant de la paroi reste dans le plan de joint et rejoint exactement les deux peaux. Rend un résumé."""
    import trimesh
    from carters import revolution
    from shapely.geometry import LineString, Point, box
    from shapely.ops import polygonize, unary_union
    jaune = [p for p in g['seg3'] if p[3].get('name') == 'jaune_fanuc'][0]
    nt = lambda L: sum(len(np.asarray(p[2]).ravel()) // 3 for p in L)
    c10, s10 = np.cos(np.radians(LR_J3_ANGLE)), np.sin(np.radians(LR_J3_ANGLE))
    d = LR_J3_COUPE
    P, N = _tourner_y(jaune[0], jaune[1], LR_J3_ANGLE)
    F = np.asarray(jaune[2], np.int64).reshape(-1, 3)
    P, N, F = fermer(*garder(*couper(P, N, F, LR_J3_FLANC, axe=1), lambda c: c[:, 1] > LR_J3_FLANC), 1, LR_J3_FLANC, -1)          # sans le bossage étiré : LR_J3_MOYEU le refait rond
    F = np.asarray(F, np.int64).reshape(-1, 3)
    # ----- ouvertures, dans le repère tourné (x' = c x − s z, z' = s x + c z) : le trou garde l'axe du repère tourné, à 10° près de celui de la paroi (écart de 0,6 mm sur 3,2)
    f_y = Point(0.0, 0.0).buffer(LR_PASSE_CABLE + LR_J3_JEU, quad_segs=16)                                                      # flanc +y : rond sur l'axe 3, le même en (z', x')
    f_av = Point(0.0, s10 * LR_J3_AV_X).buffer(LR_J4_PALIER['trou'], quad_segs=16)                                               # face avant : l'arbre creux de l'axe 4, forme en (y, z')
    f_c = Point(0.0, 0.0).buffer(LR_J3_ALESAGE, quad_segs=16)                                                                    # bossage −y : le moyeu mené, forme en (z', x')
    (xb, zb), rb = LR_J3_BUTEE
    f_bu = Point(s10 * xb + c10 * zb, c10 * xb - s10 * zb).buffer(rb, quad_segs=8)                                               # butée, forme en (z', x')
    # ----- coupe du volume plein en deux moitiés fermées
    # (écartées de LR_J3_FENTE : le joint torique, au milieu de la paroi, porte entre les deux lèvres et se voit au fond de la fente)
    da, db = d - LR_J3_FENTE / 2, d + LR_J3_FENTE / 2
    Pc, Nc, Fc = couper(P, N, F, -da, axe=0)
    corps = fermer(*garder(Pc, Nc, Fc, lambda c: c[:, 0] > -da), 0, -da, -1)
    Pc, Nc, Fc = couper(P, N, F, -db, axe=0)
    couv = fermer(*garder(Pc, Nc, Fc, lambda c: c[:, 0] < -db), 0, -db, +1)
    # ----- le corps est percé puis creusé, le couvercle creusé ; chaque chant reste dans le plan de joint
    Pb, Nb, Fb = corps
    for forme, axe, sens in ((f_y, 1, +1), (f_bu, 1, +1), (f_av, 0, +1), (f_c, 1, -1)):
        Pb, Nb, Fb = percer_forme(Pb, Nb, Fb, forme, axe=axe, sens=sens)
    cp = coque(Pb, Nb, Fb, LR_EP, fond=(0, -1, -da), trous=[(1, f_y), (1, f_bu), (0, f_av), (1, f_c)], cone=0.4, dedans=(corps[0], corps[2]))
    cv = coque(*couv, LR_EP, fond=(0, +1, -db), cone=0.4, dedans=(couv[0], couv[2]))
    cp, cv = (cp[0], _sous_peau(cp[1], (corps[0], corps[2]))), (cv[0], _sous_peau(cv[1], (couv[0], couv[2])))
    morceaux = {}
    for nom, (e, i) in (('corps', cp), ('couvercle', cv)):
        Pe, Ne = _tourner_y(e[0], e[1], -LR_J3_ANGLE)
        Pi, Ni = _tourner_y(i[0], i[1], -LR_J3_ANGLE)
        ee = _sous_maillage(Pe, Ne, np.asarray(e[2], np.int64).reshape(-1, 3), np.ones(len(e[2]), bool))
        peau = (ee[0], ee[1], ee[2].ravel(), jaune[3])
        if coulee is not None:                                                  # même découpe sur la pièce coulée : flanc, plan de joint, ouvertures
            from fonderie import couper_net
            Pk, Nk = _tourner_y(coulee[0], coulee[1], LR_J3_ANGLE)
            Pk, Nk, Fk = couper_net(Pk, Nk, coulee[2], 1, LR_J3_FLANC, +1)
            plan, cote = (-da, +1) if nom == 'corps' else (-db, -1)
            m = couper_net(Pk, Nk, Fk, 0, plan, cote)
            trous = [(f_y, 1, +1, 0.3, None), (f_bu, 1, +1, 0.3, None), (f_av, 0, +1, 0.3, None), (f_c, 1, -1, 0.3, None)] if nom == 'corps' else []
            q = _peau_coulee(m, trous, [(0, plan)]); peau = (*_tourner_y(q[0], q[1], -LR_J3_ANGLE), q[2], jaune[3], COULEE)
        morceaux[nom] = [peau, (Pi, Ni, np.asarray(i[2], np.int64).ravel(), FONTE)]
    # ----- joint torique : au milieu de la paroi, suivant le contour du plan de joint
    seg = trimesh.intersections.mesh_plane(trimesh.Trimesh(P, F, process=False), np.array([1.0, 0, 0]), np.array([-d, 0, 0]))
    poly = max(polygonize(unary_union([LineString(np.round(s_[:, 1:], 4)) for s_ in seg])), key=lambda q: q.area)       # section du volume plein, repère (y, z')
    anneau = poly.buffer(-LR_EP / 2, join_style=1).simplify(0.25)
    c = np.asarray(anneau.exterior.coords)[:-1]
    pts = np.c_[np.full(len(c), -d), c[:, 0], c[:, 1]]
    Pj, Nj, Fj = _tube_boucle(pts, LR_J3_JOINT)
    Pj, Nj = _tourner_y(Pj, Nj, -LR_J3_ANGLE)
    if np.einsum('ij,ij->i', Pj[Fj[:, 0]], np.cross(Pj[Fj[:, 1]], Pj[Fj[:, 2]])).sum() < 0:         # normales vers l'extérieur
        Fj = Fj[:, ::-1]
    # ----- moyeu de l'axe 3, cloison et palier de l'axe 4 (repère du segment)
    C = LR_J4_CLOISON
    xa, xb, xc = C['x']; zc = C['z']; rm, tm, am = C['vis_m']
    cont = _section(jaune[0], jaune[2], 0, xa).intersection(_section(jaune[0], jaune[2], 0, xc)).buffer(-LR_EP / 2).intersection(box(-200, C['z0'], 200, 200))      # le toit descend vers l'avant
    vm = [((rm * np.cos(np.radians(am + 90 * k)), zc + rm * np.sin(np.radians(am + 90 * k))), tm) for k in range(4)]
    rc, tc, nc, ac = C['vis_c']
    ang = [np.radians(ac + 360 * k / nc) for k in range(nc)]
    vc = [((rc * np.cos(t), zc + rc * np.sin(t)), tc) for t in ang]
    cloison = [_voile(cont, [((0, zc), C['centrage'])] + vm, 0, xa, xb), _voile(cont, [((0, zc), C['passage'])] + vm + vc, 0, xb, xc)]
    pal = revolution((0.0, 0.0), [(LR_J4_PALIER['r'][0], LR_J4_PALIER['x'][0]), (LR_J4_PALIER['r'][1], LR_J4_PALIER['x'][0]), (LR_J4_PALIER['r'][1], LR_J4_PALIER['x'][1]),
                                  (LR_J4_PALIER['r'][0], LR_J4_PALIER['x'][1])], 48)
    moyeu = _axe_y(revolution((0.0, 0.0), LR_J3_MOYEU, 64))
    P_, N_, F_, m_ = morceaux['corps'][1]
    morceaux['corps'][1] = (*_avec((P_, N_, F_), cloison + [_vers(pal, (0, 0, 0), (1, 0, 0)), moyeu]), m_)
    tetes = [tete_chc((8.5 * np.cos(np.radians(60 * k + 5)), LR_J3_MOYEU[-1][1], 8.5 * np.sin(np.radians(60 * k + 5))), (0, 1, 0), 3.5, 4.0) for k in range(6)]
    tetes += [tete_chc((xc + 5.0, rc * np.cos(t), zc + rc * np.sin(t)), (1, 0, 0), 2.25, 2.5) for t in ang]
    T = _assembler([(np.asarray(t[0]), np.asarray(t[1]), np.asarray(t[2]).reshape(-1, 3)) for t in tetes])
    morceaux['corps'].append((T[0], T[1], T[2].ravel(), VIS_ACIER))
    g['carter_j3'], g['couvercle_j3'] = morceaux['corps'], morceaux['couvercle']
    g['seg3'] = [(Pj, Nj, Fj.ravel(), CAOUTCHOUC)]
    return f'carter {nt(g["carter_j3"])} tri, couvercle {nt(g["couvercle_j3"])}, joint {nt(g["seg3"])}'


# Avant-bras du LR Mate (étape 7, site seul) : la CAO pleine devient une coque de fonderie de 3,2 mm (déduite), intérieur en fonte brute. Groupe `avant_bras` ; le segment ne garde
# que le bouchon d'acier (prise de l'axe 5) et sert d'ancre à la liste des groupes. La CAO a un défaut local au bout arrière (des feuillets de moins de 1 mm autour de x −47 à −42,
# y −3, z −49, dont les arêtes ne se referment pas) : l'avant-bras est coupé à x = −41,95 et refermé par un plat, ce qui le raccourcit de 2,5 mm à l'arrière (la face arrière
# de la CAO est à −44,5, avec un liseré de 1,5 mm jusqu'à −48,5). Ouvertures : là où une pièce traverse la paroi, et seulement là (règle de l'étape 7) ; chacune est l'enveloppe
# convexe de la pièce prise à mi-épaisseur de la paroi, plus 1,5 mm de jeu (déduit), mesurée sur les maillages du modèle en posture zéro :
#   - face arrière (x = −40,35) : l'arbre creux de l'axe 4, vissé contre elle, et le toron qui passe dedans ;
#   - paroi intérieure de la joue −y de la chape (y = −30,8) : le corps du réducteur CSF-8 de l'axe 5, de rayon 15 centré à x = 165 ;
#   - paroi intérieure de la joue +y (face plane y = 30,6 ; plan y = 32,2) : le roulement du poignet (61803, φ 26), dans un alésage à sa cote, sans jeu.
# Le fond de la chape (x = 109,4) n'est plus percé (2026-12-12) : la courroie de l'axe 6 le traversait ; les courroies des axes 5 et 6 passent maintenant dans les joues
# creuses (poignet6R, 09_scene.js), qui s'ouvrent sur le tube de l'avant-bras.
# Pas de passage au dessus : les moteurs des axes 5 et 6 sont entièrement dans la coque. Leurs amorces de câble (8 mm, ORG.servo40f.cx) finissent à z 39 sous la peau
# intérieure du toit (46,8) ; elles passaient au travers du toit avec les 20 mm de l'ancienne amorce, que la fente du toit laissait sortir (retirée le 2026-12-10).
LR_AB_COUPE = -41.95
LR_AB_ARRIERE = 11.6                                                                             # rayon, sur l'axe 4 : le trou (13,1 avec le jeu) prolonge l'arbre creux de l'axe 4 (φ 26, arbreJ4, 09_scene.js)
LR_AB_JOUE = ((0.0, 165.0), 15.0)                                                               # ((z, x), rayon)
LR_AB_PALIER = ((0.0, 165.0), 13.0)                                                             # ((z, x), rayon) : alésage du roulement 61803, sans jeu


def avant_bras_lrmate(g, coulee=None, lettres=None):
    """Remplace l'avant-bras plein du LR Mate (segment 4 des groupes g, modifiés en place) par une coque percée des trois passages ci-dessus. Rend un résumé."""
    from shapely.geometry import Point
    jaune = [p for p in g['seg4'] if p[3].get('name') == 'jaune_fanuc'][0]
    nt = lambda L: sum(len(np.asarray(p[2]).ravel()) // 3 for p in L)
    P, N, F = jaune[0], jaune[1], np.asarray(jaune[2], np.int64).reshape(-1, 3)
    Pc, Nc, Fc = couper(P, N, F, LR_AB_COUPE, axe=0)
    plein = fermer(*garder(Pc, Nc, Fc, lambda c: c[:, 0] > LR_AB_COUPE), 0, LR_AB_COUPE, -1)
    jeu = LR_J3_JEU
    f_ar = Point(0.0, 0.0).buffer(LR_AB_ARRIERE + jeu, quad_segs=16)
    (zc, xc), rj = LR_AB_JOUE
    f_jo = Point(zc, xc).buffer(rj + jeu, quad_segs=16)
    (zp, xp), rp = LR_AB_PALIER
    f_pa = Point(zp, xp).buffer(rp, quad_segs=16)
    Pb, Nb, Fb = percer_forme(*plein, f_ar, axe=0, sens=-1)
    # chaque joue seule : la face extérieure de l'autre joue regarde du même côté (jusqu'au 2026-12-12, le passage du CSF-8 trouait aussi la face extérieure de la joue +y)
    for forme, sens, garde in ((f_jo, +1, lambda y: y < 0), (f_pa, -1, lambda y: y > 0)):
        Fb = np.asarray(Fb, np.int64).reshape(-1, 3)
        cote = garde(Pb[Fb].mean(1)[:, 1])
        Pb, Nb, Fo = percer_forme(Pb, Nb, Fb[cote], forme, axe=1, sens=sens)
        Fb = np.concatenate([np.asarray(Fo, np.int64).reshape(-1, 3), Fb[~cote]])
    ext, inte = coque(Pb, Nb, Fb, LR_EP, trous=[(0, f_ar), (1, f_jo), (1, f_pa)], cone=0.4, dedans=(plein[0], plein[2]))
    inte = _sous_peau(inte, (plein[0], plein[2]))
    e = _sous_maillage(ext[0], ext[1], np.asarray(ext[2], np.int64).reshape(-1, 3), np.ones(len(ext[2]), bool))
    peau = [(e[0], e[1], e[2].ravel(), jaune[3])]
    if coulee is not None:
        peau = [(*_peau_coulee(coulee, [(f_ar, 0, -1, 0.3, None), (f_jo, 1, +1, 0.3, lambda c: c[:, 1] < 0), (f_pa, 1, -1, 0.3, lambda c: c[:, 1] > 0)]), jaune[3], COULEE),
                (lettres[0], lettres[1], lettres[2].ravel(), NOIR_MARQUAGE)]
    g['avant_bras'] = [*peau, (inte[0], inte[1], np.asarray(inte[2], np.int64).ravel(), FONTE)]
    g['seg4'] = [p for p in g['seg4'] if p[3].get('name') != 'jaune_fanuc']
    return f'avant-bras {nt(g["avant_bras"])} tri'


# Poignet du LR Mate (segment 5, repère de j5 : origine au centre W, axe 5 selon y, axe 6 selon x ; site seul, 2026-12-12) : la CAO pleine devient une coque de fonderie
# de 3,2 mm (déduite), intérieur en fonte brute, groupe `poignet` ; le segment garde la bague d'acier du nez. Le schéma du poignet est déduit (poignet6R, 09_scene.js).
#   - Rogné aux plans y = ±29,95 : côté +y, la CAO pose un tambour (r 36,4, de y 17,2 à 33,7) et un moyeu (r 29,3, jusqu'à 35,7) qui entraient de 4,4 mm dans la joue +y
#     de l'avant-bras (face plane à y = 30,6 ; 7 821 mm² relevés par l'audit d'assemblage) ; jeu de 0,65 mm avec la joue. Le tambour touche les deux pattes du nez (de x 29
#     à 45, y jusqu'à ±35, z ±18) au-dessus de y = 30 : elles sont rognées avec lui, et celle de −y aussi, pour garder le nez symétrique (60 mm de large au lieu de 70).
#   - Ouvertures (règle de l'étape 7 : là où une pièce traverse la paroi, 1,5 mm de jeu) : face −y (y = −28,5) pour le corps du CSF-8 de l'axe 5 (r 15) ; nouvelle face +y
#     (y = 29,95) pour l'arbre de l'axe 6 (r 3) ; fond du nez (face x = 42,8) pour la sortie du CSF-8 de l'axe 6 (r 15), vissée à la bride.
#   - Dedans, de la même fonte : la cuvette du CSF-8 de l'axe 5 (alésage r 16,6 de la face −y à y = −10,7, où sa sortie est vissée sur un fond de 1,6 mm ; paroi de 1,5 mm,
#     r 18,1 : le pignon de sortie de 13 dents, à r ≥ 16,2 de l'axe 5, ne descend qu'à y −8,6) et le moyeu du roulement 61803 (r 8,5, alésé à r 4,5, de la paroi à
#     y = 35,6).
#   - Lèvre du nez : la CAO y loge la bride de sortie (r 20,4, de x 42,8 à 48,5) dans un lamage de r 20,0 sur 3 mm, à fond contre la face x = 42,8 : 0,4 mm
#     d'interférence sur une pièce qui tourne avec l'axe 6 (869 mm² relevés). Les sommets du lamage sont écartés à r 20,9 et sa face recule à x = 42,3 : 0,5 mm de jeu
#     de rotation (déduit), sans toucher à la topologie.
#   - Logement du CSF-8 de l'axe 6 : la peau intérieure, décalée de la face y = 17,2 du disque, forme au pied du tambour un plan y ≈ 14 qui coupait de 1 mm la couronne
#     du réducteur (r 15 autour de l'axe 6, x de 25 à 29,5 : 41 mm² relevés). Ses sommets en face de la couronne reculent à y = 16,5 (jeu de 1,5 mm), dans le tambour.
#   - Bossages des vis du nez : les douze vis et goupilles d'acier de la CAO (cercle de r 32 autour de l'axe 6, tiges de r 1,23, têtes de r 1,75, de x 30,45 à 40,9)
#     courent dans l'épaisseur de la paroi, parallèles à elle : dans la coque, elles chevauchaient la peau intérieure (576 mm² relevés). Autour de chacune, la peau
#     intérieure est ramenée à r ≤ 29,45 de l'axe 6 (32 − 1,75 − 0,8 de jeu, déduit) partout où elle passe à moins de r + 2,8 mm de l'axe d'une vis : un bossage
#     par vis, qui porte le taraudage. Pousser seulement ce qui est dans le cylindre de la vis laissait des cordes de la peau la recouper (maillage de 1,2 mm) ; épaissir
#     tout le tour repliait la peau au pied du tambour et sur les côtés rognés. Les trous ne sont pas modélisés : les vis sont enterrées dans la paroi, sans face à
#     traverser (percer_trous_vis n'y peut rien), et l'audit les compte dedans.
LR_PG_BOSSAGE = 0.8
LR_PG_LOGEMENT6 = ((22.0, 33.0), 16.5)                                          # x de la zone, r autour de l'axe 6 (couronne r 15 + jeu)
LR_PG_LAMAGE = (42.8, 45.9, 20.0, 20.4)                                         # x du fond, x de la lèvre, r du lamage de la CAO, r de la bride
LR_PG_JEU_BRIDE = 0.5
LR_PG_RAS = 29.95                                                               # ±30 tombait sur un cas dégénéré de couper (52 arêtes libres)
LR_PG_CSF = 15.0
LR_PG_ARBRE6 = 3.0
LR_PG_CUVETTE = [(0.0, -10.7), (16.6, -10.7), (16.6, -27.6), (18.1, -27.6), (18.1, -9.1), (0.0, -9.1)]        # (r, y) autour de l'axe 5
LR_PG_MOYEU = [(4.5, 26.6), (8.5, 26.6), (8.5, 35.6), (4.5, 35.6)]                                             # (r, y)


def _vis_du_nez(seg5):
    """Vis et goupilles d'acier du nez du poignet (primitive acier du segment 5, repère de j5) : [((x min, x max), centre (y, z), rayon)], groupées par angle autour de l'axe 6."""
    P = np.concatenate([p[0] for p in seg5 if p[3].get('name') == 'acier'])
    th = np.degrees(np.arctan2(P[:, 2], P[:, 1])) % 360
    o = np.argsort(th)
    G = np.split(o, np.where(np.diff(th[o]) > 6.0)[0] + 1)
    if len(G) > 1 and th[o[0]] + 360.0 - th[o[-1]] < 6.0:
        G[0] = np.r_[G[0], G[-1]]; G = G[:-1]
    vis = []
    for k in G:
        Q = P[k]; c = Q[:, 1:].mean(0)
        vis.append(((Q[:, 0].min(), Q[:, 0].max()), c, np.hypot(Q[:, 1] - c[0], Q[:, 2] - c[1]).max()))
    return vis


def poignet_lrmate(g, couler=None):
    """Remplace le poignet plein du LR Mate (segment 5 des groupes g, modifiés en place) par une coque rognée et percée comme ci-dessus. Rend un résumé."""
    from shapely.geometry import Point
    jaune = [p for p in g['seg5'] if p[3].get('name') == 'jaune_fanuc'][0]
    nt = lambda L: sum(len(np.asarray(p[2]).ravel()) // 3 for p in L)
    P, N, F = jaune[0].copy(), jaune[1], np.asarray(jaune[2], np.int64).reshape(-1, 3)
    x0, x1, rl, rb = LR_PG_LAMAGE
    r = np.hypot(P[:, 1], P[:, 2])
    fond = (np.abs(P[:, 0] - x0) < 0.01) & (r < rb + 0.05)
    levre = (P[:, 0] > x0 - 0.1) & (P[:, 0] < x1) & (r > rl - 0.1) & (r < rb + 0.1)
    P[levre, 1:] *= ((rb + LR_PG_JEU_BRIDE) / r[levre])[:, None]
    P[fond, 0] = x0 - LR_PG_JEU_BRIDE
    coulee = couler(P, N, F) if couler else None                                  # avant de rogner : les faces rognées gardent leur arête nette
    for s in (+1, -1):
        Pc, Nc, Fc = couper(P, N, np.asarray(F, np.int64).reshape(-1, 3), s * LR_PG_RAS, axe=1)
        P, N, F = fermer(*garder(Pc, Nc, Fc, lambda c: s * c[:, 1] < LR_PG_RAS), 1, s * LR_PG_RAS, s)
    plein = (P, N, np.asarray(F, np.int64).reshape(-1, 3))
    jeu = LR_J3_JEU
    f_csf = Point(0.0, 0.0).buffer(LR_PG_CSF + jeu, quad_segs=16)                # plan (z, x)
    f_ar6 = Point(0.0, 0.0).buffer(LR_PG_ARBRE6 + jeu, quad_segs=8)              # plan (z, x)
    f_nez = Point(0.0, 0.0).buffer(LR_PG_CSF + jeu, quad_segs=16)                # plan (y, z)
    Pb, Nb, Fb = percer_forme(*plein, f_nez, axe=0, sens=+1)
    for forme, sens, garde in ((f_csf, -1, lambda y: y < 0), (f_ar6, +1, lambda y: y > 0)):
        Fb = np.asarray(Fb, np.int64).reshape(-1, 3)
        cote = garde(Pb[Fb].mean(1)[:, 1])
        Pb, Nb, Fo = percer_forme(Pb, Nb, Fb[cote], forme, axe=1, sens=sens)
        Fb = np.concatenate([np.asarray(Fo, np.int64).reshape(-1, 3), Fb[~cote]])
    ext, inte = coque(Pb, Nb, Fb, LR_EP, trous=[(0, f_nez), (1, f_csf), (1, f_ar6)], cone=0.4, dedans=(plein[0], plein[2]))
    e = _sous_maillage(ext[0], ext[1], np.asarray(ext[2], np.int64).reshape(-1, 3), np.ones(len(ext[2]), bool))
    peau = (e[0], e[1], e[2].ravel(), jaune[3])
    if coulee is not None:
        from fonderie import couper_net
        q = coulee
        for s in (+1, -1):
            q = couper_net(*q[:3], 1, s * LR_PG_RAS, -s)
        peau = (*_peau_coulee(q, [(f_nez, 0, +1, 0.3, None), (f_csf, 1, -1, 0.3, lambda c: c[:, 1] < 0), (f_ar6, 1, +1, 0.3, lambda c: c[:, 1] > 0)]), jaune[3], COULEE)
    (xa, xb), rl = LR_PG_LOGEMENT6
    Pi = np.array(inte[0], float)
    W0 = souder(Pi)                                                              # les sommets soudés bougent ensemble (sinon deux copies voisines changent de case)
    lg = (Pi[:, 0] > xa) & (Pi[:, 0] < xb) & (np.abs(Pi[:, 2]) < rl) & (Pi[:, 1] > 0) & (np.hypot(Pi[:, 1], Pi[:, 2]) < rl)
    Pi[lg, 1] = np.sqrt(rl ** 2 - Pi[lg, 2] ** 2)
    vis = _vis_du_nez(g['seg5'])
    rlim = min(np.hypot(*v[1]) - v[2] for v in vis) - LR_PG_BOSSAGE                # sous le cercle de vis, tête comprise
    r6 = np.hypot(Pi[:, 1], Pi[:, 2])
    pres = np.zeros(len(Pi), bool)
    for (x0v, x1v), c, rv in vis:                                                # près d'une vis seulement (bossage, jupe de 2 mm) : ailleurs la paroi garde sa forme
        pres |= (Pi[:, 0] > x0v - 0.3) & (Pi[:, 0] < x1v + 0.3) & (np.hypot(Pi[:, 1] - c[0], Pi[:, 2] - c[1]) < rv + LR_PG_BOSSAGE + 2.0)
    k = pres & (r6 > rlim)
    Pi[k, 1:] *= (rlim / r6[k])[:, None]
    rep = np.zeros((int(W0.max()) + 1, 3)); rep[W0] = Pi
    inte = _sous_peau((rep[W0], inte[1], inte[2]), (plein[0], plein[2]))
    dedans = _assembler([inte, _vers(revolution((0.0, 0.0), LR_PG_CUVETTE, 48), (0, 0, 0), (0, 1, 0)), _vers(revolution((0.0, 0.0), LR_PG_MOYEU, 32), (0, 0, 0), (0, 1, 0))])
    g['poignet'] = [peau, (dedans[0], dedans[1], dedans[2].ravel(), FONTE)]
    g['seg5'] = [p for p in g['seg5'] if p[3].get('name') != 'jaune_fanuc']
    return f'poignet {nt(g["poignet"])} tri'


# Tourelle du LR Mate (segment 1 ; étape 7, site seul) : la CAO pleine devient une coque de fonderie de 3,2 mm (déduite), intérieur en fonte brute, groupe `tourelle`. La CAO n'est pas
# étanche (487 arêtes libres en 67 groupes : des trous d'un seul triangle, des fentes de 0,1 mm, 17 triangles à l'envers) : orienter, puis reparer_trous (carters.py) la ferment avant
# la coque. Le dessous (plan de joint avec l'embase, z = 170, face plane de 22 610 mm²) est ouvert, comme le dessus de l'embase ; le moyeu mené et son
# voile (LR_S1_MOYEU, plus haut) relient la coque à la sortie du réducteur de l'axe 1. Ouverture : là où une pièce traverse la paroi, et seulement là (règle de l'étape 7) ; enveloppe convexe de la
# pièce à mi-épaisseur de la paroi, plus 1,5 mm de jeu (déduit), mesurée sur les maillages du modèle en posture zéro :
#   - paroi intérieure de l'oreille +y (face plane y = 78 ; plan y = 79,6) : le passe-câble du faisceau, sur l'axe 2 (rayon 11,5 plus le jeu). Le faisceau monte du socle
#     dans l'oreille creuse +y et passe dans le bras 1 sur l'axe de l'articulation : le trou est coaxial à l'axe 2, il ne se décale pas quand le bras tourne (un passage par le
#     toit de la tourelle, comme avant le 2026-12-12, arrivait dans le fond du bras 1, qui tourne). Seules les faces de y > 0 sont percées ;
#   - paroi intérieure de l'oreille −y (face plane y = −78 ; plan y = −79,6) : le moyeu du bras 1 (rayon 55 autour de l'axe 2, il entre de 9 mm dans l'oreille), le moteur de
#     l'axe 2 et sa fiche de puissance (jusqu'à 55,9 de l'axe). Un seul rond, de rayon 55 plus le jeu. Seules les faces de y < 0 sont percées : la face extérieure de l'oreille
#     +y regarde aussi vers +y.
# Les réducteurs CSF-20 de l'axe 1 (dessous) et de l'axe 2 (dans le moyeu du bras 1) et les moteurs des axes 1 et 2 sont dans la coque ou sous son fond ; le capuchon du moteur de
# l'axe 2 est à 3,8 mm de la peau extérieure de l'oreille −y (jeu de 0,6 mm sur la peau intérieure, mesuré).
LR_TOUR_FOND = 170.0
LR_TOUR_OREILLE = ((330.0, 0.0), 55.0)                                                           # ((z, x), rayon), plan y = −79,6
LR_PASSE_CABLE = 11.5                                                                            # rayon du serre-câble à rotule du faisceau sur l'axe 2 (faisceau6R, 09_scene.js)
LR_TOUR_PASSAGE = ((330.0, 0.0), LR_PASSE_CABLE)                                                 # ((z, x), rayon), plan y = +79,6
# Moyeu mené de l'axe 1 : disque vissé sur la sortie du CSF-20 (face à z 168, huit taraudages M5 sur φ 32, [HD-CSF-U]), fût de r 40 à 44 qui monte à l'intérieur de la gaine en hélice (r ≥ 47,5),
# voile z 196 à 200 jusqu'aux parois, qui tient la rotule haute de la gaine ; dessous, une patte porte l'ergot de la butée (faisceau6R : z 171 à 183).
LR_S1_MOYEU = dict(face=168.0, disque=5.5, fut=(40.0, 44.0), voile=(196.0, 200.0), vis=(16.0, 2.5, 12.4), rotule=198.0, ergot=(14.0, 10.0, 72.0, 183.0))
# Support du moteur et de la couronne de l'axe 2 : fourreau de r 43,5 à 47 autour du moteur, coulé avec la paroi extérieure de l'oreille −y, qui traverse sans la toucher la face du moyeu du
# bras 1 (r 49,5) et porte la bride d'adaptation (brideMoteur60) sur sa collerette (r 40,4 à 47, dégagée des angles abattus de la bride du moteur : 40,1). Ouvert dessous de 70° : les connecteurs et leurs câbles.
# y : fond contre la paroi (le haut finit plus tôt : la paroi y rentre), collerette, face de la bride.
LR_S1_FOURREAU = dict(r=(40.4, 43.5, 47.0), y=(-111.0, -108.0, -10.0, 2.0), secteurs=((-55.0, 48.0, 0), (48.0, 132.0, 1), (132.0, 235.0, 0)))


def tourelle_lrmate(g, coulee=None):
    """Remplace la tourelle pleine du LR Mate (segment 1 des groupes g, modifiés en place) par une coque de 3,2 mm, ouverte sous le plan de joint z = 170 et percée
    des passages LR_TOUR_OREILLE et LR_TOUR_PASSAGE. La CAO est réparée d'abord (orienter, reparer_trous). Groupe `tourelle`. Rend un résumé."""
    from shapely.geometry import Point
    jaune = [p for p in g['seg1'] if p[3].get('name') == 'jaune_fanuc'][0]
    nt = lambda L: sum(len(np.asarray(p[2]).ravel()) // 3 for p in L)
    P, N, F = jaune[0], jaune[1], np.asarray(jaune[2], np.int64).reshape(-1, 3)
    F = orienter(P, F)[0]
    P, N, F = reparer_trous(P, N, F)                             # comblements déjà dans le bon sens
    Pb, Nb, Fb = P, N, F
    trous, percages = [], []
    for ((zc, xc), ro), signe in ((LR_TOUR_OREILLE, -1), (LR_TOUR_PASSAGE, +1)):
        f = Point(zc, xc).buffer(ro + LR_J3_JEU, quad_segs=16)
        Fb = np.asarray(Fb, np.int64).reshape(-1, 3)
        cote = signe * Pb[Fb].mean(1)[:, 1] > 0                     # une oreille à la fois : sa paroi intérieure regarde vers l'autre (sens −signe)
        Pb, Nb, Fo = percer_forme(Pb, Nb, Fb[cote], f, axe=1, sens=-signe)
        Fb = np.concatenate([np.asarray(Fo, np.int64).reshape(-1, 3), Fb[~cote]])
        trous.append((1, f)); percages.append((f, 1, -signe, 0.3, lambda c, signe=signe: (signe * c[:, 1] > 0) & (np.abs(c[:, 1]) < 82.0)))      # la paroi intérieure seule, pas le joint du couvercle
    ext, inte = coque(Pb, Nb, Fb, LR_EP, fond=(2, -1, LR_TOUR_FOND), trous=trous, cone=0.4, dedans=(P, F))
    inte = _sous_peau(inte, (P, F))
    e = _sous_maillage(ext[0], ext[1], np.asarray(ext[2], np.int64).reshape(-1, 3), np.ones(len(ext[2]), bool))
    from carters import revolution
    from shapely.geometry import box
    M, V = LR_S1_MOYEU, LR_S1_FOURREAU
    zf, zd, (r0, r1), (z0, z1) = M['face'], M['face'] + M['disque'], M['fut'], M['voile']
    rv, tv, av = M['vis']
    vis8 = [(rv * np.cos(np.radians(av + 45 * k)), rv * np.sin(np.radians(av + 45 * k))) for k in range(8)]
    lx, ly, ye, zp = M['ergot']
    rot = np.sqrt(LR_SERRE ** 2 - ((z1 - z0) / 2) ** 2)
    contour = _section(P, F, 2, z0).intersection(_section(P, F, 2, z1)).buffer(-LR_EP / 2)
    if coulee is not None:                                                      # le voile s'arrête avant le lamage du bas du couvercle, refait plus large
        from fonderie_lrmate import TOURELLE_APPUI, TOURELLE_VIS
        for x, z in TOURELLE_VIS:
            if abs(z - (z0 + z1) / 2) < 14.0:
                contour = contour.difference(box(x - 8.5, -130.0, x + 8.5, TOURELLE_APPUI + 3.5))
    pieces = [_voile(Point(0, 0).buffer(r0 + 0.2, quad_segs=16), [((0, 0), 6.5)] + [(c, tv) for c in vis8], 2, zf, zd),
              revolution((0.0, 0.0), [(r0, zf), (r1, zf), (r1, z1), (r0, z1)], 64),
              _voile(contour, [((0, 0), r1 - 0.2), (LR_GAINE, rot)], 2, z0, z1),
              _voile(box(-lx / 2, ye - ly / 2, lx / 2, ye + ly / 2).buffer(1.5, quad_segs=4), [], 2, zp, z0 + 0.2)]
    (rc, ri, re), (yf, yh, yc, yb) = V['r'], V['y']
    for a0, a1, haut in V['secteurs']:                                          # angles comptés de +x vers +z ; _axe_y retourne le sens de z
        fond = yh if haut else yf
        pieces.append(_axe_y(_secteur([(ri, fond), (re, fond), (re, yb), (rc, yb), (rc, yc), (ri, yc)], -a1, -a0, max(6, int((a1 - a0) / 6))), 0.0, LR_TOUR_PASSAGE[0][0]))
    tetes = [tete_chc((x, y, zd), (0, 0, 1), 4.25, 5.0) for x, y in vis8]
    T = _assembler([(np.asarray(t[0]), np.asarray(t[1]), np.asarray(t[2]).reshape(-1, 3)) for t in tetes])
    peau = (e[0], e[1], e[2].ravel(), jaune[3])
    if coulee is not None:
        peau = (*_peau_coulee(coulee, percages, [(2, LR_TOUR_FOND)]), jaune[3], COULEE)
        inte = _degager_lamages(inte, coulee, TOURELLE_VIS, (TOURELLE_APPUI,))
    g['tourelle'] = [peau, (*_avec(inte, pieces), FONTE), (T[0], T[1], T[2].ravel(), VIS_ACIER)]
    g['seg1'] = [p for p in g['seg1'] if p[3].get('name') != 'jaune_fanuc']
    return f'tourelle {nt(g["tourelle"])} tri'


# Bras 1 du LR Mate (segment 2 ; étape 7, site seul) : la CAO étanche (13 748 sommets, 22 290 triangles, 5,87 dm³) devient une coque de fonderie de 3,2 mm (déduite) fermée, intérieur en fonte brute,
# groupe `bras1`, repère du segment 2 (origine sur l'axe de J2, z = 330). Le bras est en fourche : un corps bas (y de −87 à 77, z de −66 à 190), une plaque (y ±113,5) et deux joues pleines (y de ±64 à
# ±113,5) qui montent à z 351 de part et d'autre du carter J3. Le moteur de l'axe 3 (servo60f4), sa courroie (dans la joue −y) et ses câbles sont entièrement dedans : pas d'ouverture pour eux.
# Ouvertures : là où une pièce traverse la paroi, et seulement là ; enveloppe convexe de la pièce à mi-épaisseur de la paroi, plus 1,5 mm de jeu (déduit), mesurée sur les maillages du modèle en posture zéro :
#   - face intérieure de la joue −y (face plane y = −64 ; plan y = −65,6) : le bossage −y du carter J3, sur l'axe 3 (LR_B1_LOGEMENT) ;
#   - flanc +y du moyeu (face plane y = 77 ; plan y = 75,4) : le passe-câble du faisceau qui vient de la tourelle, sur l'axe 2 (rond de rayon LR_PASSE_CABLE plus le jeu,
#     coaxial au trou de la paroi de l'oreille +y de la tourelle) ;
#   - face intérieure de la joue +y (face plane y = 68 ; plan y = 69,6) : le passe-câble du faisceau sur l'axe 3 (rond de rayon LR_PASSE_CABLE plus le jeu, coaxial au trou
#     du flanc +y du carter J3) ; le faisceau descend dans la joue creuse jusqu'à l'axe. Seules les faces de y > 0 sont percées (la face extérieure de la joue −y regarde aussi
#     vers −y) ;
#   - face −y du moyeu (face plane y = −87 ; plan y = −85,4) : le moteur de l'axe 2 (servo60f, 60 × 60 à pans coupés, coins à 37,7 de l'axe), qui est dans l'oreille −y de la
#     tourelle, et les câbles de ses fiches coudées (brancherJ2, 09_scene.js : jusqu'à 47,9 de l'axe). Rond de rayon 48 plus le jeu, sur l'axe 2 : le bras tourne autour du
#     moteur, qui est tenu par la tourelle. (Jusqu'au 2026-12-12, un carré de 63 mm : en tournant de 45°, ses bords coupaient les coins du moteur.)
LR_B1_LOGEMENT = ((300.0, 0.0), 41.5)                                                                      # ((z, x), rayon), plan y = −65,6 : bossage −y du carter J3 (r 42), jeu de 1 mm
# Moyeu mené de l'axe 2 : disque vissé sur la sortie du CSF-20-30-2UH (face à y 51,8), fût jusqu'au flanc +y du moyeu du bras, ouvert de 72° du côté où sort le faisceau.
LR_S2_MOYEU = dict(face=51.8, r_sortie=24.0, disque=(53.4, 57.2), fut=(36.0, 40.5), fond=74.6, ouvert=(88.0, 160.0), vis=(16.0, 2.5, 12.4))
# Logement du CSF-14 de l'axe 3, coulé avec la joue −y : la couronne (φ 50, face de montage à y = −83,5) y est vissée du côté de la courroie, la bague extérieure du roulement (φ 86) est dans
# l'alésage. Profil (r, y) autour de l'axe 3.
LR_S2_LOGEMENT = [(19.5, -83.5), (46.4, -83.5), (46.4, -66.0), (43.0, -66.0), (43.0, -80.0), (19.5, -80.0)]
# Cloison du moteur de l'axe 3 (βiS 0.4 avec frein, à 172 mm sous l'axe 3 et 14 mm en arrière, courroieJ3 dans 09_scene.js) : plan y −83,5 à −75,5, centrage φ 50, quatre vis M5 sur φ 70
LR_S2_CLOISON = dict(y=(-83.5, -75.5), centre=(128.0, -14.0), z=(88.0, 170.0), centrage=25.05, vis=(35.0, 2.5, 43.0))       # vis : cercle, trou, angle de la première (z vers x ; 45 − LR_J3.roulis de 09_scene.js)
LR_B1_PASSAGE = ((0.0, 0.0), LR_PASSE_CABLE)                                                              # ((z, x), rayon), plan y = 75,4
LR_B1_JOUE = ((300.0, 0.0), LR_PASSE_CABLE)                                                                # ((z, x), rayon), plan y = 69,6 : axe 3 (a2 = 300)
LR_B1_MOTEUR = ((0.0, 0.0), 48.0)                                                                          # ((z, x), rayon), plan y = −85,4


def bras1_lrmate(g, coulee=None):
    """Remplace le bras 1 plein du LR Mate (segment 2 des groupes g, modifiés en place) par une coque de 3,2 mm percée des quatre passages ci-dessus. Groupe `bras1`. Rend un résumé."""
    from shapely.geometry import Point
    jaune = [p for p in g['seg2'] if p[3].get('name') == 'jaune_fanuc'][0]
    nt = lambda L: sum(len(np.asarray(p[2]).ravel()) // 3 for p in L)
    P, N, F = jaune[0], jaune[1], np.asarray(jaune[2], np.int64).reshape(-1, 3)
    # (forme, axe, sens, nz_min, côté) ; côté +1 (−1) : seules les faces de y > 0 (y < 0)
    rond = lambda c: Point(*c[0]).buffer(c[1], quad_segs=16)
    formes = [(rond(LR_B1_PASSAGE), 1, +1, 0.3, 0), (rond(LR_B1_JOUE), 1, -1, 0.3, +1), (rond(LR_B1_MOTEUR), 1, -1, 0.3, -1), (rond(LR_B1_LOGEMENT), 1, +1, 0.3, -1)]
    Pb, Nb, Fb = P, N, F
    trous, percages = [], []
    for f, axe, sens, nz, cote in formes:
        f = f.buffer(LR_J3_JEU, quad_segs=8)
        Fb = np.asarray(Fb, np.int64).reshape(-1, 3)
        k = Pb[Fb].mean(1)[:, 1] * cote >= 0
        Pb, Nb, Fk = percer_forme(Pb, Nb, Fb[k], f, axe=axe, sens=sens, nz_min=nz)
        Fb = np.concatenate([np.asarray(Fk, np.int64).reshape(-1, 3), Fb[~k]])
        trous.append((axe, f)); percages.append((f, axe, sens, nz, lambda c, cote=cote: (c[:, 1] * cote >= 0) & (np.abs(c[:, 1]) < 90.0)))       # sans les lèvres des joints, à y ±92,5
    ext, inte = coque(Pb, Nb, Fb, LR_EP, trous=trous, cone=0.4, dedans=(P, F))
    inte = _sous_peau(inte, (P, F))
    e = _sous_maillage(ext[0], ext[1], np.asarray(ext[2], np.int64).reshape(-1, 3), np.ones(len(ext[2]), bool))
    from carters import revolution
    from shapely.geometry import box
    M, C, a2 = LR_S2_MOYEU, LR_S2_CLOISON, LR_B1_LOGEMENT[0][0]
    yf, (y0, y1), (r0, r1), (o0, o1) = M['face'], M['disque'], M['fut'], M['ouvert']
    rv, tv, av = M['vis']
    vis8 = [(rv * np.sin(np.radians(av + 45 * k)), rv * np.cos(np.radians(av + 45 * k))) for k in range(8)]          # (z, x)
    disque = Point(0, 0).buffer(r1, quad_segs=16)
    pieces = [_voile(Point(0, 0).buffer(M['r_sortie'], quad_segs=16), [(c, tv) for c in vis8], 1, yf, y0 + 0.1), _voile(disque, [(c, tv) for c in vis8], 1, y0, y0 + 0.8),
              _voile(disque, [(c, 4.6) for c in vis8], 1, y0 + 0.7, y1),                                             # têtes M5 noyées : le toron passe juste au-dessus
              _axe_y(_secteur([(r0, y1 - 0.1), (r1, y1 - 0.1), (r1, M['fond']), (r0, M['fond'])], -o0, 360.0 - o1, 48)),
              _axe_y(revolution((0.0, 0.0), LR_S2_LOGEMENT, 64), 0.0, a2)]
    (yc0, yc1), (zc, xc), (za, zb), (d, tm, am) = C['y'], C['centre'], C['z'], C['vis']
    cont = _section(P, F, 1, yc0).intersection(_section(P, F, 1, yc1)).buffer(-LR_EP / 2).intersection(box(za, -200, zb, 200))
    pieces.append(_voile(cont, [((zc, xc), C['centrage'])] + [((zc + d * np.sin(np.radians(am + 90 * k)), xc + d * np.cos(np.radians(am + 90 * k))), tm) for k in range(4)], 1, yc0, yc1))
    tetes = [tete_chc((22.0 * np.cos(np.radians(60 * k)), -89.5, a2 + 22.0 * np.sin(np.radians(60 * k))), (0, -1, 0), 2.75, 3.0) for k in range(6)]      # M3 : couronne du CSF-14
    tetes += [tete_chc((x, y0 + 0.8, z), (0, 1, 0), 4.25, y1 - y0 - 0.9) for z, x in vis8]
    T = _assembler([(np.asarray(t[0]), np.asarray(t[1]), np.asarray(t[2]).reshape(-1, 3)) for t in tetes])
    peau = (e[0], e[1], e[2].ravel(), jaune[3])
    if coulee is not None:
        from fonderie_lrmate import BRAS1_APPUI, BRAS1_VIS
        peau = (*_peau_coulee(coulee, percages), jaune[3], COULEE)
        inte = _degager_lamages(inte, coulee, BRAS1_VIS, (-BRAS1_APPUI, BRAS1_APPUI))
    g['bras1'] = [peau, (*_avec(inte, pieces), FONTE), (T[0], T[1], T[2].ravel(), VIS_ACIER)]
    g['seg2'] = [p for p in g['seg2'] if p[3].get('name') != 'jaune_fanuc']
    return f'bras 1 {nt(g["bras1"])} tri'


# Finitions extérieures du LR Mate (2026-12-21), sur la CAO pleine du fichier autonome comme sur les coques du site.
# Prises de l'avant-bras ([FANUC-LR] fig. 5.1 (b), mesurée en vectoriel à 2,116 mm par point) : connecteur EE φ 27,6 à 9 mm de l'axe, sur une platine de 55 × 59 tenue par quatre vis à
# six pans de 7 (M4, DÉDUIT de l'empreinte) sur rondelles de φ 9 ; derrière, les sept orifices M5 des électrovannes et de l'air : 1B, 2B, 3B, AIR1 à 10 mm de l'axe, le premier à 36 mm du
# connecteur, au pas de 16 ; 1A, 2A, 3A à 20 mm de l'axe, en quinconce. À la livraison, chacun est fermé par un bouchon hexagonal à fente (page 75, note 1). Les abscisses suivent l'avant-bras
# raccourci de l'atelier (145 / 180 entre x = −25 et 120). Hauteurs des têtes et des bouchons : DÉDUITES.
LR_EE = dict(centre=(46.3, 9.0), z=50.0, r=15.0, vis=(16.4, 23.6), k=145.0 / 180.0, bouchons=[(-36, 10), (-52, 10), (-68, 10), (-84, 10), (-44, 20), (-60, 20), (-76, 20)])


def _teindre(prims, test, mat):
    """Passe à la matière mat les faces jaunes d'une liste de prims dont le centre vérifie test(centres) ; rend la liste."""
    out = []
    for p in prims:
        if len(p) > 4 and p[4].get('fonderie'):                                        # peau coulée : la CAO y a déjà perdu ses prises
            out.append(p); continue
        F = np.asarray(p[2], np.int64).reshape(-1, 3)
        k = test(p[0][F].mean(1)) if p[3].get('name') == 'jaune_fanuc' else np.zeros(len(F), bool)
        for q, m in ((~k, p[3]), (k, mat)):
            if q.any():
                a, b, f = _sous_maillage(p[0], p[1], F, q)
                out.append((a, b, f.ravel(), m))
    return out


def _peau_nette(P, N, F, seuil=0.5, angle=45.0):
    """Refait les normales aberrantes d'une peau de CAO bien orientée (la tourelle du LR Mate a 315 faces à coin faux, dont 206 à l'envers : éclats noirs à l'écran) : un coin dont la
    normale s'écarte de plus de 60° de celle de sa face reçoit la moyenne, pondérée par les aires, des faces de ce point à moins de `angle` de la sienne. Rend (P, N, F à plat)."""
    F = np.asarray(F, np.int64).reshape(-1, 3).copy()
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    u = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
    W = souder(P)
    faux = (np.einsum('ijk,ik->ij', N[F], u) < seuil) & (np.linalg.norm(n, axis=1) > 1e-6)[:, None]
    voisins, Pn, Nn = {}, [], []
    for f, w in enumerate(W[F]):
        for k in w:
            voisins.setdefault(int(k), []).append(f)
    c = np.cos(np.radians(angle))
    for f, k in zip(*np.nonzero(faux)):
        v = np.array(voisins[int(W[F[f, k]])])
        m = n[v[(u[v] @ u[f]) > c]].sum(0)
        Pn.append(P[F[f, k]]); Nn.append(m / (np.linalg.norm(m) + 1e-12)); F[f, k] = len(P) + len(Pn) - 1
    if Pn:
        P, N = np.concatenate([P, Pn]), np.concatenate([N, Nn])
    return P, N, F.ravel()


def _chanfreine(poly, z0, z1, c):
    """Prisme droit d'axe z sur un polygone convexe, de z0 à z1, arête du dessus cassée à 45° sur c. Sans dessous. Rend (P, N, F)."""
    from shapely.geometry.polygon import orient
    A = np.asarray(orient(poly.simplify(0.01), 1.0).exterior.coords)[:-1]; n = len(A)
    t = np.roll(A, -1, 0) - A; t /= np.linalg.norm(t, axis=1)[:, None]; m = np.c_[t[:, 1], -t[:, 0]]                       # normales des côtés, vers l'extérieur
    u, d = np.roll(m, 1, 0), c * np.ones(n); k = d / (1.0 + (u * m).sum(1)); B = A - (u + m) * k[:, None]                    # contour rentré de c
    P, N, F = [], [], []
    for i in range(n):
        j = (i + 1) % n
        for Q, nor in (([(*A[i], z0), (*A[j], z0), (*A[j], z1 - c), (*A[i], z1 - c)], (*m[i], 0.0)), ([(*A[i], z1 - c), (*A[j], z1 - c), (*B[j], z1), (*B[i], z1)], (*(m[i] / np.sqrt(2)), np.sqrt(0.5)))):
            o = len(P); P += Q; N += [nor] * 4; F += [(o, o + 1, o + 2), (o, o + 2, o + 3)]
    o = len(P); P += [(*b, z1) for b in B]; N += [(0.0, 0.0, 1.0)] * n; F += [(o, o + i, o + i + 1) for i in range(1, n - 1)]
    return np.asarray(P, float), np.asarray(N, float), np.asarray(F, np.int64)


def finitions_lrmate(g):
    """Connecteur EE et ses vis, bouchons des orifices d'air, prises du dos de l'embase en acier, normales de la tourelle (groupes g, modifiés en place). Rend un résumé."""
    from shapely.geometry import Point, Polygon, box
    acier = [p for p in g['seg4'] if p[3].get('name') == 'acier'][0][3]
    E, bras = LR_EE, 'avant_bras' if 'avant_bras' in g else 'seg4'
    (cx, cy), z = E['centre'], E['z']
    g[bras] = _teindre(g[bras], lambda c: (c[:, 2] > z + 0.25) & (np.hypot(c[:, 0] - cx, c[:, 1] - cy) < E['r']), acier)
    for i, p in enumerate(g[bras]):                                                  # la coque creusait aussi le connecteur (CAO d'un seul tenant) : il est plein
        if p[3].get('name') == 'fonte_brute':
            F = np.asarray(p[2], np.int64).reshape(-1, 3); T = p[0][F]
            dans = (T[..., 2] > z - 1.0).all(1) & (np.hypot(T[..., 0] - cx, T[..., 1] - cy) < E['r']).all(1)
            e = _sous_maillage(p[0], p[1], F, ~dans)
            g[bras][i] = (e[0], e[1], e[2].ravel(), p[3])
    # connecteur EE : le corps de la CAO est un cylindre plein ; embase à visser DÉDUITE à la même place et au même encombrement (écrou de 24 sur plats, φ 20, 14 mm de haut)
    dehors = lambda c: ~((c[:, 2] > z + 0.25) & (np.hypot(c[:, 0] - cx, c[:, 1] - cy) < E['r']))
    for s in {bras, 'seg4'}:
        r = [(p, np.asarray(p[2], np.int64).reshape(-1, 3)) for p in g[s]]
        r = [(p, F, dehors(p[0][F].mean(1)) if p[3].get('name') == 'acier' else np.ones(len(F), bool)) for p, F in r]
        g[s] = [p if k.all() else (*(lambda e: (e[0], e[1], e[2].ravel()))(_sous_maillage(p[0], p[1], F, k)), p[3]) for p, F, k in r if k.any()]
    filet = [q for i in range(7) for q in ((9.45, z + 6.0 + i), (10.0, z + 6.25 + i), (10.0, z + 6.5 + i), (9.45, z + 6.75 + i))]      # M20 × 1, en anneaux
    L = [tete_hex((cx, cy, z + 0.6), 24.0, 3.6),
         revolution((cx, cy), [(10.6, z + 4.0), (10.6, z + 5.1), (10.3, z + 5.4), (9.45, z + 5.4)] + filet + [(9.45, z + 13.2), (9.0, z + 13.7), (8.4, z + 13.7), (8.2, z + 13.5), (8.2, z + 11.0)], 64, ferme=False)]
    contacts = [(cx + r * np.cos(a + 2 * np.pi * k / n), cy + r * np.sin(a + 2 * np.pi * k / n)) for r, n, a in ((2.3, 3, 0.0), (5.6, 9, 0.2)) for k in range(n)]      # 12 contacts femelles : la fiche est une Hirose RM15WTPZ-12P ([FANUC-LR])
    G = [revolution((cx, cy), [(14.6, z - 0.1), (14.6, z + 0.4), (14.4, z + 0.6), (11.0, z + 0.6)], 48, ferme=False),
         _voile(Point(cx, cy).buffer(8.21, quad_segs=12), [(c, 0.95) for c in contacts], 2, z + 11.0, z + 12.3)]                   # joint sous l'écrou ; isolant en retrait, percé
    L += [revolution(c, [(0.95, z + 12.1), (0.6, z + 12.1), (0.6, z + 9.5), (0.0, z + 9.5)], 14, ferme=False) for c in contacts]
    six = lambda x, y, plats: Polygon([(x + plats / np.sqrt(3) * np.sin(np.radians(60 * k)), y + plats / np.sqrt(3) * np.cos(np.radians(60 * k))) for k in range(6)])      # une pointe vers +y
    for sx in (-1, 1):
        for sy in (-1, 1):                                                            # rondelle à arêtes cassées, tête H à chanfrein conique
            x, y = cx + sx * E['vis'][0], cy + sy * E['vis'][1]
            L += [revolution((x, y), [(4.5, z - 0.1), (4.5, z + 0.65), (4.35, z + 0.8), (3.0, z + 0.8)], 32, ferme=False), tete_hex((x, y, z + 0.8), 7.0, 2.8)]
    for dx, y in E['bouchons']:                                                       # joint, base hexagonale, puis deux moitiés chanfreinées de part et d'autre de la fente
        x = cx + dx * E['k']; h = six(x, y, 7.0)
        G.append(revolution((x, y), [(4.3, z - 0.1), (4.3, z + 0.35), (4.1, z + 0.5), (3.0, z + 0.5)], 28, ferme=False))
        L.append(_voile(h, [], 2, z + 0.4, z + 1.9))
        L += [_chanfreine(h.intersection(box(x - 9, y + s * 5.0 - 4.4, x + 9, y + s * 5.0 + 4.4)), z + 1.9, z + 3.0, 0.3) for s in (-1, 1)]
    for M, mat in ((L, acier), (G, CAOUTCHOUC)):
        P, N, F = _assembler([(p, n, np.asarray(f, np.int64).reshape(-1, 3)) for p, n, f in M])
        g[bras].append((P, N, F.ravel(), mat))
    if 'seg0' in g and 'embase' not in g:                                             # fichier autonome : la CAO pleine a ses prises dans la peinture
        g['seg0'] = _teindre(g['seg0'], lambda c: (c[:, 0] < LR_PAN_FACE - 0.05) & (c[:, 2] > LR_SEMELLE_Z), acier)
    seg = 'tourelle' if 'tourelle' in g else 'seg1'
    for i, p in enumerate(g[seg]):
        if p[3].get('name') == 'jaune_fanuc' and len(p) == 4:
            F = orienter(p[0], np.asarray(p[2], np.int64).reshape(-1, 3))[0] if seg == 'seg1' else p[2]
            g[seg][i] = (*_peau_nette(p[0], p[1], F), p[3])
    return f'finitions : {sum(len(f) for _, _, f in L)} de visserie et de bouchons'

def sr3ia_3r():
    # Échelle 0,75 ; bras 150 → 170 et 150 → 130 ; la bride (tool0) est figée à 70 mm au-dessus de la feuille.
    # Groupes de l'atelier : j1 (0,0,0) ; j2 (170,0,0) ; j3 (300,0,0) ; le stylo est à 80 mm de l'axe de j3.
    s, zf = 0.75, 70
    plan = {
        'base_link': (0, (0, 0, 0), None),
        'J1_link': (1, (0, 0, 0), champ(fx=lambda x, y, z: allonge_3r(x, 20.0))),
        'J2_link': (2, (150, 0, 0), champ(fx=lambda x, y, z: allonge_3r(x, -20.0, 46.0, 125.0))),
        'J3_link': (3, (300, 0, 150 * s - zf), None),
    }                                                                   # la tige du SR-3iA (J3_link) ne donne que sa matière ; J4_link (bout et butée) n'est pas repris
    segs = robot(SR, plan, s)
    bouts_ronds(segs, 170.0, s, 132.0)
    sans_habillage(segs, s, s * 484.0, 250.0)                           # au 3R, l'acier du capot compte aussi la bague de la tige (z 259 à 268)
    P, N, F = _percer_trous(revolution((0.0, 0.0), ARBRE_3R, 64, ferme=False),
                            [(x, y, 2.2, 78.0, 70.0, False) for x, y in _cercle(14.0, 45.0, 4)])      # quatre passages M4 de la bride (scène : r3_vis_bride)
    segs[3] = [(P, N, np.asarray(F).ravel(), next(q[3] for q in segs[3] if q[3].get('name') == 'acier'))]
    return segs


# ----- organes -----
# clé : (fichier, groupes mobiles {groupe : nœuds parents}, nœuds de carter (en verre dans l'écorché), nœuds retirés, groupes à part {groupe : préfixes})
# « retirés » : sous-chaîne du nom, ou ^préfixe. Tout le reste va dans le groupe « fixe ». Lu dans le registre (organes_atelier.json) : le servomoteur
# garde son bornier à part (les FANUC le laissent : il sortirait du carter) ; le réducteur harmonique CSF-20-30-2UH (Blender) réserve visserie, joints
# toriques, rondelle et circlip à l'inspecteur ; la vis du SCARA n'embarque pas la tige (celle du SR-3iA).
ORGANES = {k: (e['fichier'], {g: tuple(v) for g, v in e.get('mobiles', {}).items()}, tuple(e.get('carters', ())), tuple(e.get('retires', ())),
               {g: tuple(v) for g, v in e.get('apart', {}).items()}) for k, e in REG.items()}
# L'occlusion des organes est calculée organe monté : au fond d'un réducteur, elle éteint presque toute la lumière (les aciers n'ont que
# des reflets, donc ils deviennent noirs), et elle reste cuite quand l'inspecteur écarte les pièces. On la ramène entre AO_ORGANE et 1.
AO_ORGANE = 0.8
# Groupes qui tournent autour d'un axe décalé de celui de l'organe : leurs sommets sont écrits par rapport à cet axe (l'atelier pose le
# groupe à cette place et fait tourner chaque maille sur elle-même).
# La tige de la vis et sa gorge sont celles du modèle du SCARA : l'inspecteur ne les montre pas (INSP_SKIP), elles ne sont pas embarquées
ABSENTES = {k: tuple(e['absentes']) for k, e in REG.items() if e.get('absentes')}
PIVOTS = {k: {g: tuple(v) for g, v in e['pivots'].items()} for k, e in REG.items() if e.get('pivots')}


def organe(cle):
    """Groupes d'un organe. Les pièces « retirées » de l'écorché de l'atelier (billes, ressorts, puces…) vont dans les groupes
    « detail » (fixes) et « detail_<mobile> » (qui tournent avec le groupe mobile) : l'atelier ne les charge pas, l'inspecteur si.
    Chaque prim porte le nom de sa pièce ({'piece': nom}) : l'écriture en garde les bornes (extras « pieces » de la primitive)."""
    f, mobiles, carter, retire, apart = ORGANES[cle]
    src = lire(source_organe(f))
    out = {}
    for nom, d in src.items():
        if nom in ABSENTES.get(cle, ()):
            continue
        groupe = next((g for g, par in mobiles.items() if any(t in d['parents'] for t in par)), None)             or next((g for g, pre in apart.items() if nom.startswith(pre)), 'fixe')
        if any(nom.startswith(r[1:]) if r.startswith('^') else r in nom for r in retire):
            groupe = 'detail' if groupe in ('fixe', 'bornier') else 'detail_' + groupe
        for pos, nor, ix, mat in d['prims']:
            pos = pos - np.array(PIVOTS.get(cle, {}).get(groupe, (0, 0, 0)), float)
            m = dict(mat)
            if any(nom == c or nom.startswith(c + '_') for c in carter):
                m['name'] = m.get('name', 'mat') + '|carter'
            if nom.startswith(tuple(REG[cle].get('sans_atlas', ()))):      # marquages, soudures, billes, ressorts : occlusion par sommet, l'atlas va aux grandes surfaces
                m['sans_atlas'] = True
            out.setdefault(groupe, []).append((pos, nor, ix, m, {'piece': nom}))
    return out


def source_organe(f, racine=SRC):
    """Le GLB d'un organe dans la qualité choisie : le premier dossier de QUALITE['organes'] qui l'a (le site retombe sur les organes
    du fichier autonome tant qu'ils n'ont pas de version plus fine)."""
    for d in QUALITE['organes']:
        p = os.path.join(racine, *d.split('/'), f)
        if os.path.exists(p):
            return p
    return os.path.join(racine, *QUALITE['organes'][-1].split('/'), f)


def roles_organe(cle):
    """{pièce: rôle} et {groupe: rôle} écrits par interieurs_proceduraux.py (fiches de l'inspecteur)."""
    j = source_organe(ORGANES[cle][0].replace('_entier.glb', '.json'), os.path.join(ICI, 'glb'))       # écrit à côté des GLB d'origine (pas dans glb_realiste)
    if not os.path.exists(j):
        return {}
    d = json.load(open(j, encoding='utf-8'))
    return {'pieces': d.get('pieces', {}), 'groupes': d.get('groupes', {})}


# ----- occlusion ambiante -----
def _intersecteur(P, F):
    import trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    return RayMeshIntersector(trimesh.Trimesh(P, F, process=False))


def _directions(K):
    """K directions de l'hémisphère z > 0, pondérées en cosinus (spirale de Fibonacci projetée : méthode de Malley)."""
    k = np.arange(K) + 0.5
    r, phi = np.sqrt(k / K), k * np.pi * (3 - np.sqrt(5))
    return r, phi, np.sqrt(np.maximum(0, 1 - r * r))


class Occlusion:
    """Occlusion ambiante par lancer de rayons sur une scène fixe (triangles en coordonnées monde, plus un sol éventuel).
    Un rayon touché à la distance d occulte de 1 − (d / portée)² (0 au-delà) ; directions pondérées en cosinus autour de la normale."""

    def __init__(self, P, F, portee, sol=None, K=160):
        if sol is not None:                                        # sol : z (grand carré) ou (z, x0, x1, y0, y1) (rectangle : platine, rehausse)
            if np.isscalar(sol):
                c, L = P.mean(0), 4 * np.ptp(P[:, :2], axis=0).max() + 1000
                sol = (sol, c[0] - L, c[0] + L, c[1] - L, c[1] + L)
            zs, x0, x1, y0, y1 = sol
            Q = np.array([[x0, y0, zs], [x1, y0, zs], [x1, y1, zs], [x0, y1, zs]])
            F = np.concatenate([F, np.array([[0, 1, 2], [0, 2, 3]]) + len(P)]); P = np.concatenate([P, Q])
        self.inter = _intersecteur(P, F)
        self.portee, self.eps, self.K = portee, portee * 0.004, K
        self.r, self.phi, self.z = _directions(K)

    def __call__(self, X, Nn):
        K, ao = self.K, np.ones(len(X))
        a = np.where(np.abs(Nn[:, :1]) < 0.9, [[1.0, 0, 0]], [[0, 1.0, 0]])
        T1 = np.cross(Nn, a); T1 /= np.linalg.norm(T1, axis=1, keepdims=True) + 1e-12
        T2 = np.cross(Nn, T1)
        lot = max(1, 1_500_000 // K)
        for s in range(0, len(X), lot):
            e = slice(s, min(len(X), s + lot)); n = e.stop - e.start
            # même jeu de directions pour tous les points (pas de tirage aléatoire) : deux sommets voisins de normales proches
            # voient presque les mêmes rayons, l'occlusion varie donc continûment (pas de grain ni de stries sur les faces longues)
            cx, cy = np.broadcast_to(self.r * np.cos(self.phi), (n, K)), np.broadcast_to(self.r * np.sin(self.phi), (n, K))
            D = (cx[..., None] * T1[e][:, None] + cy[..., None] * T2[e][:, None] + self.z[None, :, None] * Nn[e][:, None]).reshape(-1, 3)
            O = np.repeat(X[e] + self.eps * Nn[e], K, axis=0)
            _, idx_ray, loc = self.inter.intersects_id(O, D, multiple_hits=False, return_locations=True)
            occ = np.zeros(len(O))
            if len(idx_ray):
                d = np.linalg.norm(loc - O[idx_ray], axis=1)
                occ[idx_ray] = np.clip(1 - (d / self.portee) ** 2, 0, 1)
            ao[e] = 1 - occ.reshape(n, K).mean(1)
        return ao


CARTERS = ('jaune_fanuc', 'gris_fonte', 'fonte_brute')          # peaux de fonderie : normales pondérées par les faces, arêtes recoupées sur la surface courbe


def normales_carters(groupes):
    """Normales des peaux de fonderie d'un robot refaites (carters.normales_ponderees), groupes modifiés en place. Rend un résumé."""
    n = 0
    for nom, L in groupes.items():
        for i, p in enumerate(L):
            if p[3].get('name') in CARTERS and len(p) == 4:
                P, N, F = normales_ponderees(p[0], p[1], p[2])
                if nom == 'tourelle': P, N, F, _ = effacer_marches(P, N, F)          # CAO dont les surfaces ne se rejoignent pas
                n += len(P)
                L[i] = (P, N, F.ravel(), p[3])
    return f'normales des carters : {n} sommets'


def raffiner(P, N, F, A, f_ao, Lmin, seuil, tours=6, courbe=False):
    """Raffinement adaptatif : une arête plus longue que Lmin est coupée en son milieu si l'occlusion mesurée au milieu s'écarte de plus
    de seuil de la moyenne de ses bouts (sinon l'interpolation entre sommets suffit). Les arêtes coupées sont partagées par leurs deux
    triangles, qui sont redécoupés selon le nombre d'arêtes coupées (1 → 2, 2 → 3, 3 → 4 triangles) : maillage conforme, forme inchangée.
    courbe (carters) : le milieu est pris sur la surface courbe que les triangles remplacent (carters.fleches) et non sur la corde ; une arête vive est alors coupée des deux côtés à la fois."""
    F = F.reshape(-1, 3).astype(np.int64)
    if courbe:
        W = souder(P); Pw = np.zeros((W.max() + 1, 3)); Pw[W] = P; P = Pw[W]                 # sommets confondus : exactement à la même place
    for _ in range(tours):
        nv = len(P)
        e = np.stack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1)
        k = np.sort(e, axis=2); cle = k[..., 0] * nv + k[..., 1]
        uk, inv = np.unique(cle.ravel(), return_inverse=True); inv = inv.ravel()
        a, b = uk // nv, uk % nv
        c = np.nonzero(np.linalg.norm(P[a] - P[b], axis=1) > Lmin)[0]
        if not len(c):
            break
        mid = (P[a[c]] + P[b[c]]) / 2; nm = N[a[c]] + N[b[c]]; nm /= np.linalg.norm(nm, axis=1, keepdims=True) + 1e-12
        if courbe:
            W = souder(P); Pw = np.zeros((W.max() + 1, 3)); Pw[W] = P
            D = np.zeros((len(uk), 3)); D[inv] = fleches(Pw, W[F], N[F]).reshape(-1, 3)
            mid += D[c]; nm = normale_milieu(N[a[c]], N[b[c]], P[b[c]] - P[a[c]])
        aom = f_ao(mid, nm)
        ok = np.abs(aom - (A[a[c]] + A[b[c]]) / 2) > seuil
        if not ok.any():
            break
        if courbe:                                                 # une arête vive a deux jeux de sommets : coupée d'un côté, elle l'est de l'autre
            cw = np.minimum(W[a[c]], W[b[c]]) * nv + np.maximum(W[a[c]], W[b[c]]); ok = np.isin(cw, cw[ok])
        coupe = c[ok]
        nouv = -np.ones(len(uk), np.int64); nouv[coupe] = nv + np.arange(len(coupe))
        P = np.concatenate([P, mid[ok]]); N = np.concatenate([N, nm[ok]]); A = np.concatenate([A, aom[ok]])
        M = nouv[inv].reshape(-1, 3)                               # M[f, k] : milieu de l'arête (k, k+1) du triangle f, ou −1
        ns = (M >= 0).sum(1)
        out = [F[ns == 0]]
        for n_ in (1, 2):
            s_ = ns == n_
            if not s_.any():
                continue
            f_, m_ = F[s_], M[s_]; i = np.arange(len(f_))
            kk = np.argmax(m_ >= 0, 1) if n_ == 1 else np.argmin(m_ >= 0, 1)   # 1 : l'arête coupée ; 2 : l'arête intacte
            v0, v1, v2 = f_[i, kk], f_[i, (kk + 1) % 3], f_[i, (kk + 2) % 3]
            if n_ == 1:
                m = m_[i, kk]
                out += [np.c_[v0, m, v2], np.c_[m, v1, v2]]
            else:
                m12, m20 = m_[i, (kk + 1) % 3], m_[i, (kk + 2) % 3]
                out.append(np.c_[m12, v2, m20])
                d1 = np.linalg.norm(P[v0] - P[m12], axis=1) <= np.linalg.norm(P[v1] - P[m20], axis=1)   # quadrilatère : la plus courte diagonale
                out += [np.c_[v0, v1, m12][d1], np.c_[v0, m12, m20][d1], np.c_[v0, v1, m20][~d1], np.c_[v1, m12, m20][~d1]]
        s3 = ns == 3
        if s3.any():
            (v0, v1, v2), m = F[s3].T, M[s3]
            out += [np.c_[v0, m[:, 0], m[:, 2]], np.c_[m[:, 0], v1, m[:, 1]], np.c_[m[:, 2], m[:, 1], v2], np.c_[m[:, 0], m[:, 1], m[:, 2]]]
        F = np.concatenate(out)
    return P, N, F.reshape(-1), A


def lisser(A, F, fois=1):
    """Moyenne avec les voisins (enlève le grain du tirage ; ne franchit pas les arêtes vives, où les sommets sont dédoublés)."""
    F = F.reshape(-1, 3)
    for _ in range(fois):
        acc, cnt = A.copy(), np.ones(len(A))
        for a_, b_ in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)):
            np.add.at(acc, F[:, a_], A[F[:, b_]]); np.add.at(cnt, F[:, a_], 1)
        A = acc / cnt
    return A


def tranches(L, n=65535):
    """Coupe une liste de prims [(pos, …)] en paquets de n sommets au plus, sans couper une prim (une pièce reste entière)."""
    t, o = [], 0
    for e in L:
        if t and o + len(e[0]) > n:
            yield t
            t, o = [], 0
        t.append(e)
        o += len(e[0])
    if t:
        yield t


def avec_occlusion(groupes, portee, places=None, sol=None, Lmin=None, seuil=0.1, reglages=None, courbes=()):
    """groupes : {nom: [prims]} d'un même modèle (calculés ensemble) ; rend la même structure, chaque prim raffinée et avec {'ao': …}.
    places : {nom: (x, y, z)} origine de chaque groupe dans le repère du robot à q = 0 (les segments sont stockés dans le repère
    de leur propre groupe : il faut les remettre à leur place pour que chacun voie ses voisins).
    reglages : {matière: (Lmin, seuil)} pour raffiner moins une matière (l'intérieur des coques, qu'on ne voit qu'en écorché).
    courbes : matières dont les arêtes coupées suivent la surface courbe (raffiner)."""
    try:
        import trimesh  # noqa: F401
        from trimesh.ray.ray_pyembree import RayMeshIntersector  # noqa: F401
    except Exception as ex:                                        # pas d'Embree : pas d'occlusion (le GLB reste valable)
        print('  (occlusion ambiante non calculée :', ex, ')')
        return groupes
    places = {g: np.asarray(v, float) for g, v in (places or {}).items()}
    off = lambda g: places.get(g, np.zeros(3))
    Pw, Fw, o = [], [], 0
    for g, L in groupes.items():
        for p in L:
            Pw.append(p[0] + off(g)); Fw.append(p[2].reshape(-1, 3) + o); o += len(p[0])
    occ = Occlusion(np.concatenate(Pw), np.concatenate(Fw), portee, sol=sol)
    Lmin = Lmin or portee / 20
    out, n0, n1 = {}, 0, 0
    for g, L in groupes.items():
        out[g] = []
        for p in L:
            P, N, F = p[0].astype(float), p[1].astype(float), p[2]
            A = occ(P + off(g), N)
            P2, N2, F2, A2 = raffiner(P, N, F, A, lambda X, Nn, g=g: occ(X + off(g), Nn), *(reglages or {}).get(p[3].get('name'), (Lmin, seuil)), courbe=p[3].get('name') in courbes)
            ex = dict(p[4]) if len(p) > 4 else {}
            ex['ao'] = lisser(A2, F2, 2)
            out[g].append((P2, N2, F2, p[3], ex)); n0 += len(P); n1 += len(P2)
    print(f'    {n0} -> {n1} sommets')
    return out


def plancher_ao(groupes, seg, rmax, matieres=('acier', 'acier_rectifie'), plancher=0.82):
    """Relève l'occlusion des sommets d'une matière à moins de rmax de l'axe z : la gorge hélicoïdale de la tige du SR-3iA
    n'a que des reflets (acier), son occlusion cuite la faisait lire comme un filet peint en noir. Le même plancher vaut pour
    l'occlusion fine cuite dans Blender (extras « plancher_ao »)."""
    for p in groupes[seg]:
        if p[3].get('name') in matieres and len(p) > 4 and 'ao' in p[4]:
            près = np.hypot(p[0][:, 0], p[0][:, 1]) < rmax
            p[4]['ao'] = np.where(près, plancher + (1 - plancher) * p[4]['ao'], p[4]['ao'])
            p[4]['plancher_ao'] = np.where(près, plancher, 0.0)
    return groupes


def adoucir_ao(groupes, matieres=('jaune_fanuc', 'gris_fonte'), plancher=0.72):
    """Carénage peint des SR-3iA : relève l'occlusion des sommets à `plancher` au moins (affine : 1 reste 1). Les flancs extrudés et les faces planes percées n'ont que de longs triangles,
    d'un bord occulté (tête de vis, bras au-dessus, semelle) à un bord libre : l'interpolation y dessinait des traînées. L'ombre de contact reste dans la carte fine cuite dans Blender.
    La face arrière de la plaque, plane et dégagée, n'a plus d'occlusion de sommets : les raccords qui s'y posent sont dessinés par la scène.
    Le flanc du bras 1 non plus : l'ombre que le coffret et son presse-étoupe y portaient à q = 0 tournait avec le bras, et s'y lisait en dents de scie (triangles hauts comme le flanc)."""
    for g, L in groupes.items():
        for p in L:
            if p[3].get('name') in matieres and len(p) > 4 and 'ao' in p[4]:
                p[4]['ao'] = plancher + (1 - plancher) * p[4]['ao']
                if g == 'plaque_ar':
                    p[4]['ao'] = np.where(p[1][:, 0] < -0.9, 1.0, p[4]['ao'])
                if g in ('bras1', 'seg1') and p[3].get('name') == 'jaune_fanuc':
                    p[4]['ao'] += (1 - p[4]['ao']) * np.clip((0.7 - np.abs(p[1][:, 2])) / 0.35, 0.0, 1.0)
    return groupes


# ----- marquages -----
def marquage(groupes, seg, origine, direction, haut, largeur, hauteur, texte, couleur='#111111', peinture=('jaune_fanuc',),
             profondeur=25, decol=0.25):
    """Ajoute à groupes[seg] une prim « decal » : les triangles de peinture vus depuis origine le long de direction, dans un rectangle
    largeur × hauteur (mm) centré sur le point touché, « haut » donnant le sens du texte. Coordonnées de texture : u le long de la
    largeur (gauche → droite vu depuis origine), v vers le haut."""
    d = np.asarray(direction, float); d /= np.linalg.norm(d)
    h = np.asarray(haut, float); h -= d * (h @ d); h /= np.linalg.norm(h)
    dr = np.cross(d, h)                                           # vers la droite pour un observateur qui regarde le long de d
    prims = [p for p in groupes[seg] if p[3].get('name') in peinture]
    P = np.concatenate([p[0] for p in prims]); F, o = [], 0
    for p in prims:
        F.append(p[2].reshape(-1, 3) + o); o += len(p[0])
    inter = _intersecteur(P, np.concatenate(F))
    loc, _, _ = inter.intersects_location(np.asarray([origine], float), d[None], multiple_hits=False)
    if not len(loc):
        raise SystemExit(f'marquage {texte} : le rayon ne touche pas {seg}')
    c = loc[0]
    for k, p in enumerate(groupes[seg]):
        if p[3].get('name') not in peinture:
            continue
        pos, nor, ix = p[0], p[1], p[2].reshape(-1, 3)
        q = pos - c
        u, v, w = q @ dr, q @ h, q @ d
        # triangles qui chevauchent le rectangle (les grandes faces planes de CAO le débordent : hors du rectangle, la texture est
        # transparente), tournés vers l'observateur, tous leurs sommets près de la surface touchée
        U, V = u[ix], v[ix]
        a_, b_, c_ = pos[ix[:, 0]], pos[ix[:, 1]], pos[ix[:, 2]]
        fn = np.cross(b_ - a_, c_ - a_); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
        tri = ((U.max(1) > -largeur / 2) & (U.min(1) < largeur / 2) & (V.max(1) > -hauteur / 2) & (V.min(1) < hauteur / 2)
               & (np.abs(w[ix]) < profondeur).all(1) & (fn @ -d > 0.25))
        if not tri.any():
            continue
        sel = ix[tri]; garde = np.unique(sel); renum = -np.ones(len(pos), np.int64); renum[garde] = np.arange(len(garde))
        ex = p[4] if len(p) > 4 else {}
        uv = np.c_[u[garde] / largeur + 0.5, 0.5 - v[garde] / hauteur].astype(np.float32)   # v vers le bas de l'image (convention glTF)
        nex = {'uv': uv}
        if 'ao' in ex:
            nex['ao'] = ex['ao'][garde]
        mat = {'name': f'decal|{texte}|{couleur}|{largeur:g}x{hauteur:g}', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0.0,
               'roughnessFactor': 0.42}}
        groupes[seg].append((pos[garde] + decol * nor[garde], nor[garde], renum[sel].reshape(-1), mat, nex))
    return groupes



def lettrage(groupes, seg, cote, x0, x1, z0, z1, peinture=('jaune_fanuc',), nom='noir_marquage', relief=0.08):
    """Peint en noir le lettrage EN RELIEF que porte le maillage CAO (« FANUC Robot LR Mate » sur les flancs de l'avant-bras du
    LR Mate 200iD, 0,2 mm de haut) : les triangles de la bande x0..x1 × z0..z1 du flanc cote (signe de y) qui touchent le dessus
    des lettres (|y| maximal de la bande, à relief près) passent dans une prim de matière nom. Lettres nettes, sans texture."""
    out = []
    for p in groupes[seg]:
        if p[3].get('name') not in peinture:
            out.append(p); continue
        pos, nor, ix = p[0], p[1], p[2].reshape(-1, 3)
        cen = pos[ix].mean(1)
        bande = (cen[:, 0] > x0) & (cen[:, 0] < x1) & (cen[:, 2] > z0) & (cen[:, 2] < z1) & (cen[:, 1] * cote > 0)
        if not bande.any():
            out.append(p); continue
        Y = pos[:, 1] * cote
        haut = Y[ix[bande]].max()
        tri = bande & (Y[ix].max(1) > haut - relief)
        ex = p[4] if len(p) > 4 else {}
        out.append((pos, nor, ix[~tri].reshape(-1), p[3], ex))
        sel = ix[tri]; garde = np.unique(sel); renum = -np.ones(len(pos), np.int64); renum[garde] = np.arange(len(garde))
        nex = {'ao': ex['ao'][garde]} if 'ao' in ex else {}
        mat = {'name': nom, 'pbrMetallicRoughness': {'baseColorFactor': [0.012, 0.012, 0.013, 1], 'metallicFactor': 0.0, 'roughnessFactor': 0.4}}
        out.append((pos[garde], nor[garde], renum[sel].reshape(-1), mat, nex))
        print(f'  lettrage {seg} côté {cote:+d} : {int(tri.sum())} triangles (dessus des lettres |y| = {haut:.2f})')
    groupes[seg] = out
    return groupes


# ----- écriture -----
def recoder():
    """Repasse en GLB compacts les fichiers déjà là (glb_atelier/, glb_site/) sans refaire les modèles."""
    chemins = [os.path.join(OUT, 'atelier_modeles.glb')] + sorted(os.path.join(r, f) for r, _, fs in os.walk(OUT_SITE) for f in fs if f.endswith('.glb'))
    for p in chemins:
        with open(p, 'rb') as fh:
            avant = fh.read()
        octets = avant if est_compact(avant) else emballer(*compacter(*charger(p)))
        if octets != avant:
            with open(p, 'wb') as fh:
                fh.write(octets)
        print(f'  {os.path.relpath(p, ICI):44s} {len(avant) / 1e6:6.2f} → {len(octets) / 1e6:6.2f} Mo')


def ecrire(modeles, chemin, cartes=None, externes=None):
    """cartes : {modèle: {'normales': WebP, 'occlusion': WebP}} (cuisson.py) ; les matières des prims cuites (clé « _cuisson ») les
    reçoivent en normalTexture (arêtes arrondies, pente x / z et y / z) et occlusionTexture (occlusion fine, niveaux de gris).
    externes : {modèle: {carte: uri}} : ces images ne sont pas dans le GLB, il les désigne par leur chemin relatif (site)."""
    j = {'asset': {'version': '2.0', 'generator': 'faire_atelier_glb.py'},
         'extensionsUsed': ['KHR_mesh_quantization', 'KHR_materials_clearcoat'] + (['EXT_texture_webp'] if cartes else []),
         'extensionsRequired': ['KHR_mesh_quantization'], 'scenes': [{'nodes': []}], 'scene': 0, 'nodes': [], 'meshes': [], 'materials': []}
    E = Ecrivain(j)
    mats, tex = {}, {}

    def texture(modele, carte):
        if (modele, carte) not in tex:
            if externes and modele in externes:
                j.setdefault('images', []).append({'uri': externes[modele][carte], 'mimeType': 'image/webp'})
            else:
                j.setdefault('images', []).append({'bufferView': E.ajouter_octets(cartes[modele][carte]), 'mimeType': 'image/webp'})
            j.setdefault('textures', []).append({'extensions': {'EXT_texture_webp': {'source': len(j['images']) - 1}}})
            tex[(modele, carte)] = len(j['textures']) - 1
        return tex[(modele, carte)]

    def materiau(m):
        mm = {k: v for k, v in m.items() if k in ('name', 'pbrMetallicRoughness', 'extensions', 'alphaMode', 'doubleSided', 'emissiveFactor')}
        if m.get('_cuisson') and cartes and m['_cuisson'] in cartes:
            mm['normalTexture'] = {'index': texture(m['_cuisson'], 'normales')}
            mm['occlusionTexture'] = {'index': texture(m['_cuisson'], 'occlusion')}
        nom, cle, k = m.get('name', '?'), m.get('name', '?'), 0
        while cle in mats:                                   # même nom : même matière si tout le reste est égal, sinon un suffixe « #n »
            if json.dumps(j['materials'][mats[cle]], sort_keys=True) == json.dumps(dict(mm, name=cle), sort_keys=True):
                return mats[cle]
            k += 1; cle = f'{nom}#{k}'
        mm['name'] = cle
        mats[cle] = len(j['materials']); j['materials'].append(mm)
        return mats[cle]

    stats = {}
    for nom_modele, enfants in modeles:
        racine = {'name': nom_modele, 'children': []}
        j['nodes'].append(racine); ir = len(j['nodes']) - 1; j['scenes'][0]['nodes'].append(ir)
        for nom_enf, prims in enfants.items():
            par_mat = {}
            for t in prims:
                pos, nor, ix, mat = t[:4]
                par_mat.setdefault(materiau(mat), []).append((pos, nor, ix, t[4] if len(t) > 4 else {}))
            primitives = []
            # une matière trop lourde est coupée, entre deux pièces, en primitives de moins de 65 536 sommets : indices uint16
            for im, L in [(im, t) for im, L0 in par_mat.items() for t in tranches(L0)]:
                P, N, I, A, UV, o, pieces, oi = [], [], [], [], [], 0, [], 0
                cuit = 'normalTexture' in j['materials'][im]
                for pos, nor, ix, ex in L:
                    P.append(pos); N.append(nor); I.append(ix + o); o += len(pos)
                    A.append(ex.get('ao', np.ones(len(pos)))); UV.append(ex.get('uv'))
                    if ex.get('piece'):                                   # bornes de la pièce dans les indices (inspecteur)
                        if pieces and pieces[-1][0] == ex['piece'] and pieces[-1][1] + pieces[-1][2] == oi:
                            pieces[-1][2] += len(ix)
                        else:
                            pieces.append([ex['piece'], oi, len(ix)])
                    oi += len(ix)
                P = np.concatenate(P).astype(np.float32); N = np.concatenate(N); I = np.concatenate(I); A = np.concatenate(A)
                N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
                Nq = np.round(np.c_[N, np.clip(np.round(A * 127), 0, 127) / 127] * 32767).astype(np.int16)      # 4e nombre : occlusion ambiante (128 pas)
                I = I.astype(np.uint16 if len(P) < 65536 else np.uint32)
                ip = E.ajouter(P, 34962, minmax=True)
                # normales : vue à pas de 8 octets, accesseur VEC3 int16 normalisé ; occlusion : même vue, décalage 6, SCALAR int16 normalisé
                in_ = E.ajouter(Nq.reshape(-1).view(np.uint8), 34962)
                bvn = j['accessors'][in_]['bufferView']
                j['bufferViews'][bvn]['byteStride'] = 8
                j['accessors'][in_].update({'componentType': 5122, 'type': 'VEC3', 'count': len(P), 'normalized': True})
                j['accessors'].append({'bufferView': bvn, 'byteOffset': 6, 'componentType': 5122, 'type': 'SCALAR', 'count': len(P), 'normalized': True})
                attrs = {'POSITION': ip, 'NORMAL': in_, '_AO': len(j['accessors']) - 1}
                if all(u is not None for u in UV):
                    U = np.concatenate(UV).astype(np.float32)
                    if cuit and U.min() >= 0 and U.max() <= 1:
                        # atlas cuit : uint16 normalisés (KHR_mesh_quantization), 1/65535 ≈ 0,03 pixel d'un atlas de 2048
                        attrs['TEXCOORD_0'] = E.ajouter(np.round(U * 65535).astype(np.uint16), 34962)
                        j['accessors'][attrs['TEXCOORD_0']]['normalized'] = True
                    else:                                                     # décalques : coordonnées hors de [0, 1]
                        attrs['TEXCOORD_0'] = E.ajouter(U, 34962)
                ii = E.ajouter(I, 34963)
                primitives.append({'attributes': attrs, 'indices': ii, 'material': im})
                if pieces:
                    primitives[-1]['extras'] = {'pieces': pieces}
                stats[nom_modele] = stats.get(nom_modele, 0) + len(P)
            j['meshes'].append({'name': f'{nom_modele}/{nom_enf}', 'primitives': primitives})
            j['nodes'].append({'name': nom_enf, 'mesh': len(j['meshes']) - 1})
            racine['children'].append(len(j['nodes']) - 1)
        if nom_modele in ORGANES:
            racine['extras'] = {'roles': roles_organe(nom_modele)}
        else:
            racine['extras'] = {'courbe': {'': 0.04, 'fonte_brute': 0.12}}      # flèche (mm) au-delà de laquelle une machine forte recoupe les arêtes, par matière (decCourber, 09_decodage.js)
            if nom_modele in ('r6', 'scara', 'r3'):                # peaux coulées (fonderie_lrmate.py, fonderie_sr3ia.py) : facettes déjà fines, qu'un recoupage bombait de 0,2 à 0,5 mm au bord des congés
                racine['extras']['courbe'].update(jaune_fanuc=9.0, gris_fonte=9.0)
    E.ecrire(chemin, compact=True)                           # glbio.compacter
    return stats


def principal(qualite='autonome', seuls=None):
    """seuls (site) : noms des modèles à refaire (robots ou organes) ; les autres ne sont ni calculés ni réécrits, et le sommaire garde leurs lignes."""
    global QUALITE
    if seuls:
        connus = set(ROBOTS) | set(ORGANES)
        inconnus = sorted(seuls - connus)
        if inconnus:
            raise SystemExit(f'--seuls : modèles inconnus ({", ".join(inconnus)}) ; attendus : {", ".join(sorted(connus))}')
    veut = lambda k: not seuls or k in seuls
    QUALITE, site = QUALITES[qualite], qualite == 'site'
    print(f'qualité « {qualite} »')
    os.makedirs(OUT, exist_ok=True)
    sg = lambda d: {f'seg{k}': v for k, v in sorted(d.items())}
    # Occlusion calculée sur tout le robot à q = 0 (les segments voisins comptent), avec le sol ou la platine sous l'embase.
    print('occlusion ambiante...')
    P6, PS, P3 = PLACES['r6'], PLACES['scara'], PLACES['r3']
    if veut('r6'):
        brut6 = sg(lrmate())
        print(f"  visserie du LR Mate : {poser_vis(brut6, ('jaune_fanuc',), axe_encoches=1, encoche=dict(aire_max=125.0, rmax=9.0, paroi=0.38))} vis")      # avant l'occlusion : les têtes l'ont aussi
        import fonderie_lrmate as fl
        coulees = fl.couler_lrmate(brut6, qualite)                          # peaux extérieures en pièces coulées ; une pièce refusée garde celle de la CAO
        if site:
            print('  ' + embase_lrmate(brut6, coulees.get('embase'), coulees.get('couv_piles')))
            print('  ' + tourelle_lrmate(brut6, coulees.get('tourelle')))
            print('  ' + bras1_lrmate(brut6, coulees.get('bras1')))
            print('  ' + carter_j3_lrmate(brut6, coulees.get('carter_j3')))
            print('  ' + avant_bras_lrmate(brut6, coulees.get('avant_bras'), coulees.get('lettres')))
            print('  ' + poignet_lrmate(brut6, coulees.get('poignet')))
        else:
            print('  ' + fl.poser_pleins(brut6, coulees))
        print('  ' + fl.etiqueter(brut6))
        print('  ' + finitions_lrmate(brut6))
        print('  ' + normales_carters(brut6))
        r6 = avec_occlusion(brut6, 90, places=P6, sol=0.0, courbes=CARTERS, reglages={'jaune_fanuc': (5.5, 0.18), 'acier': (4.5, 0.3), 'vis_acier': (4.5, 0.3), 'fonte_brute': (45.0, 0.45)})      # l'occlusion fine est dans l'atlas
    else:
        r6 = {}
    if veut('scara'):
        import fonderie_sr3ia as fs
        brut_s = sg(sr3ia_scara())
        coulees = fs.couler_sr3ia(brut_s, SOCLE_SR3IA, 1.0)              # peaux extérieures en pièces coulées ; une pièce refusée garde celle de la CAO
        if not site:
            print('  SCARA, ' + fs.poser_pleins(brut_s, coulees, BRAS2_SR3IA['joint']))
        if site:
            print('  SCARA, ' + sans_tetes_semelle(brut_s, 228.0, 6.0, 7.0, [(-64, -58), (-64, 58), (60, -58), (60, 58)]))
            print('  ' + capot_sr3ia(brut_s, coulees=coulees))
            print('  ' + bras2_sr3ia(brut_s, coulees=coulees))
            print('  ' + socle_bras1_sr3ia(brut_s, coulees=coulees))
            print('  SCARA, ' + percer_trous_vis(brut_s, 'scara'))
            print('  SCARA, ' + tige_thk_sr3ia(brut_s))
        print('  SCARA, ' + fs.etiqueter(brut_s))
        print('  SCARA, ' + normales_carters(brut_s))
        scara = avec_occlusion(brut_s, 90, places=PS, sol=(216.0, -150, 55, -62, 62), courbes=CARTERS)
        plancher_ao(scara, 'seg4', 25.0)           # la tige et ses colliers coulissent : l'ombre du bras à d3 = 0 ne doit pas les suivre
        adoucir_ao(scara)
    else:
        scara = {}
    if veut('r3'):
        import fonderie_sr3ia as fs
        brut_3 = sg(sr3ia_3r())
        coulees = fs.couler_sr3ia(brut_3, socle_3r(), 0.75)
        if not site:
            print('  3R, ' + fs.poser_pleins(brut_3, coulees, BRAS2_3R['joint']))
        if site:                                                       # le 3R : le carénage du SR-3iA × 0,75, mêmes fonctions, cotes de socle_3r / capot_3r
            print('  3R, ' + sans_tetes_semelle(brut_3, 9.0, 4.5, 5.25, [(-48, -43.5), (-48, 43.5), (45, -43.5), (45, 43.5)]))
            print('  3R, ' + capot_sr3ia(brut_3, capot_3r(), coulees))
            print('  3R, ' + bras2_3r(brut_3, coulees=coulees))
            print('  3R, ' + socle_bras1_sr3ia(brut_3, socle_3r(), coulees))
            print('  3R, ' + percer_trous_vis(brut_3, 'r3'))
        print('  3R, ' + normales_carters(brut_3))
        r3 = avec_occlusion(brut_3, 70, places=P3, sol=0.0, courbes=CARTERS)
        plancher_ao(r3, 'seg3', 9.3)               # arbre de l'axe 3 : rayon 9
        adoucir_ao(r3)
    else:
        r3 = {}
    # Marquages : « FANUC » le long du bras du LR Mate (de bas en haut) et sur les flancs du capot du bras 2 des SR-3iA ; désignations
    try:
        import trimesh  # noqa: F401
        from trimesh.ray.ray_pyembree import RayMeshIntersector  # noqa: F401
        embree = True
    except Exception:                                              # les décalques visent la peinture par lancer de rayon
        embree = False; print('  (décalques « FANUC » et « SR-3iA » non posés : il faut trimesh et embreex)')
    if seuls:                                                      # les décalques visent des modèles occlus : seuls ceux qu'on refait
        assert embree, '--seuls demande trimesh et embreex'
    marq = lambda m, *a, **k: marquage(m, *a, **k) if any(m is x and veut(n) for x, n in ((r6, 'r6'), (scara, 'scara'), (r3, 'r3'))) else None
    for s in (-1, 1):
        if veut('r6') and not any(p[3].get('name') == 'noir_marquage' for p in r6.get('avant_bras', r6['seg4'])):      # avant-bras coulé : lettres déjà posées (fonderie_lrmate.lettres)
            lettrage(r6, 'avant_bras' if 'avant_bras' in r6 else 'seg4', s, 3, 141, -6.5, 6.5)  # « FANUC Robot LR Mate » : relief du modèle CAO, peint
        if not embree:
            continue
        marq(r6, 'bras1' if 'bras1' in r6 else 'seg2', (-12, s * 400, 195), (0, -s, 0), (s, 0, 0), 150, 33, 'FANUC')
        marq(scara, 'capot2' if 'capot2' in scara else 'seg2', (105, s * 400, 120), (0, -s, 0), (0, 0, 1), 150, 33, 'FANUC')
        marq(scara, 'bras1' if 'bras1' in scara else 'seg1', (150, s * 400, 15), (0, -s, 0), (0, 0, 1), 52, 12, 'SR-3iA')
        marq(r3, 'capot2' if 'capot2' in r3 else 'seg2', (79, s * 400, 234), (0, -s, 0), (0, 0, 1), 112, 25, 'FANUC')
    # Plaques signalétiques et triangles « attention » : mêmes lancers de rayon, la texture est dessinée par l'atelier (glbDecal)
    if embree:
        # étiquette du LR Mate : au bas du flanc −y de l'embase, sur le pan incliné de 26,5° ([FANUC-LR] p. p-2) ; désignations des orifices d'air, sur l'avant-bras (fig. 5.1 (b))
        marq(r6, 'embase' if 'embase' in r6 else 'seg0', (-187.8, -344.5, 40), (0.4462, 0.8949, 0), (0, 0, 1), 60, 24, '@plaque:r6', '#ffffff', decol=0.35)
        marq(r6, 'avant_bras' if 'avant_bras' in r6 else 'seg4', (-2, 15, 400), (0, 0, -1), (0, 1, 0), 50, 40, '@orifices', '#17181A')
        marq(r3, 'socle' if 'socle' in r3 else 'seg0', (-44.7, -400, 52), (0, 1, 0), (0, 0, 1), 19, 9.5, '@plaque:r3', '#ffffff', decol=0.35)
        marq(r3, 'socle' if 'socle' in r3 else 'seg0', (-44.7, -400, 78), (0, 1, 0), (0, 0, 1), 17, 15.3, '@danger', '#ffffff')
    # occlusion des sommets des organes : portée et longueur d'arête au-delà de laquelle on recoupe (QUALITES) ; le réducteur harmonique,
    # modélisé dans Blender, est déjà fin : dans le fichier autonome, ses arêtes ne sont recoupées qu'au-delà de 12 mm
    # organes du site seul (registre : « qualites »: ["site"]) : le fichier autonome pose à leur place un alias de taille (« repli »)
    organes = [(k, avec_occlusion(organe(k), QUALITE['ao_organes'][k][0], places=PIVOTS.get(k), Lmin=QUALITE['ao_organes'][k][1],
                                  seuil=0.15)) for k in ORGANES if qualite in REG[k].get('qualites', QUALITES) and veut(k)]
    # Cartes de détail cuites dans Blender (cuisson.py) : arêtes arrondies et occlusion fine. L'occlusion des sommets, pas encore
    # relevée pour les organes, y sert de visibilité (les faces cachées prennent moins de place dans l'atlas).
    cartes = {}
    fr, fo = QUALITE['cuisson']['robot'], QUALITE['cuisson']['organe']
    a_cuire = [c for c in [('r6', r6, fr, P6, 0.0), ('scara', scara, fr, PS, (216.0, -150, 55, -62, 62)), ('r3', r3, fr, P3, 0.0)] if veut(c[0])]
    a_cuire += [(k, g, fo, PIVOTS.get(k), None) for k, g in organes]
    cuits = {}
    for nom, groupes, famille, places, sol in a_cuire:
        # « atlas_site » (registre) : plafond de l'atlas d'un petit organe du site, que le texel du site (0,06 mm) mènerait à 4096 px
        cap = REG.get(nom, {}).get('atlas_site') if qualite == 'site' else None
        # « rayon_aretes » (registre) : arêtes de fonderie d'un organe à carter moulé et peint, plus rondes que les arêtes usinées de la famille
        cuits[nom], c = cuire(nom, groupes, famille, places=places, sol=sol, res_max=cap, rayon=REG.get(nom, {}).get('rayon_aretes'))
        if c:
            cartes[nom] = c
    for k, _ in organes:
        for prims in cuits[k].values():
            for p in prims:
                if len(p) > 4 and 'ao' in p[4]:
                    p[4]['ao'] = AO_ORGANE + (1 - AO_ORGANE) * p[4]['ao']
    if veut('r6'):                                                 # après la cuisson, où l'occlusion des sommets donne leur place aux faces cachées
        for p in (p for L in cuits['r6'].values() for p in L):
            if p[3].get('name') == 'jaune_fanuc' and len(p) > 4 and 'ao' in p[4]:
                a = p[4]['ao']; p[4]['ao'] = a + 0.35 * (1 - a) * ss(0.05, 0.25, a)      # lamages : l'ombre d'un sommet, plus large que celle de l'atlas, noircissait la lèvre ; un jour entre deux pièces (près de 0) reste noir
    modeles = [(k, cuits[k]) for k in ROBOTS if veut(k)] + [(k, cuits[k]) for k, _ in organes]
    for k, c in cartes.items():
        print(f'  cartes {k:6s} : normales {len(c["normales"]) / 1e6:.2f} Mo, occlusion {len(c["occlusion"]) / 1e6:.2f} Mo')
    if site:
        ecrire_site(modeles, cartes, partiel=bool(seuls))
        return
    assert not seuls, '--seuls : site seulement (le fichier autonome est un seul GLB)'
    chemin = os.path.join(OUT, 'atelier_modeles.glb')
    stats = ecrire(modeles, chemin, cartes)
    taille = os.path.getsize(chemin)
    for k, v in stats.items():
        print(f'  {k:6s} {v:7d} sommets')
    print(f'{chemin} : {taille / 1e6:.2f} Mo ({taille * 4 / 3 / 1e6:.2f} Mo en base64)')


def ecrire_site(modeles, cartes, dossier=OUT_SITE, partiel=False):
    """glb_site/ : par modèle, un GLB par niveau (niveau_site) et ses deux cartes en WebP à part ; sommaire.json pour construire.py.
    Chaque fichier n'est réécrit que si son contenu change (un modèle refait ne touche pas aux autres) ; les fichiers que le
    sommaire ne liste plus sont retirés. partiel (--seuls) : modeles ne contient que les modèles refaits ; les lignes des autres sont reprises du
    sommaire en place, à leur rang, et rien n'est retiré."""
    os.makedirs(dossier, exist_ok=True)
    fichiers, ecrits = [], []

    def poser(chemin, octets):
        p = os.path.join(dossier, *chemin.split('/'))
        os.makedirs(os.path.dirname(p), exist_ok=True)
        identique = False
        if os.path.exists(p) and os.path.getsize(p) == len(octets):
            with open(p, 'rb') as fh:
                identique = fh.read() == octets
        if not identique:
            with open(p, 'wb') as fh:
                fh.write(octets)
            ecrits.append(chemin)

    for k, groupes in modeles:
        sous = 'robots' if k in ROBOTS else 'organes'
        par_niveau = {}
        for g, prims in groupes.items():
            par_niveau.setdefault(niveau_site(k, g), {})[g] = prims
        ordre = [n for n in ('atelier', 'interieur') if n in par_niveau]
        externes = None
        if k in cartes:
            externes = {k: {c: f'{k}_{c}.webp' for c in ('normales', 'occlusion')}}
            for c in ('normales', 'occlusion'):
                poser(f'{sous}/{k}_{c}.webp', cartes[k][c])
                fichiers.append({'chemin': f'{sous}/{k}_{c}.webp', 'niveau': ordre[0], 'genre': 'image'})
        for n in ordre:
            nom = f'{sous}/{k}.glb' if n == ordre[0] else f'{sous}/{k}_{n}.glb'
            tmp = os.path.join(dossier, '_tmp.glb')
            ecrire([(k, par_niveau[n])], tmp, cartes, externes)
            with open(tmp, 'rb') as fh:
                octets = fh.read()
            os.remove(tmp)
            poser(nom, octets)
            fichiers.append({'chemin': nom, 'niveau': n, 'genre': 'glb', 'groupes': [f'{k}/{g}' for g in par_niveau[n]]})
    if partiel:
        with open(os.path.join(dossier, 'sommaire.json'), encoding='utf-8') as fh:
            anciens = json.load(fh)['fichiers']
        neufs = {f['chemin']: f for f in fichiers}
        assert set(neufs) <= {f['chemin'] for f in anciens}, '--seuls : un fichier nouveau, refaire la chaîne entière'
        refaits = {f'{sous}/{k}' for k, _ in modeles for sous in ('robots', 'organes')}
        perdus = [f['chemin'] for f in anciens if f['chemin'] not in neufs and re.sub(r'(_normales|_occlusion|_interieur)?\.(glb|webp)$', '', f['chemin']) in refaits]
        assert not perdus, f'--seuls : fichiers qui disparaissent ({perdus}), refaire la chaîne entière'
        fichiers = [neufs.get(f['chemin'], f) for f in anciens]
    fichiers.sort(key=lambda f: ('atelier', 'interieur').index(f['niveau']))                    # tri stable : l'ordre des modèles reste
    voulus = {os.path.normcase(os.path.join(dossier, *f['chemin'].split('/'))) for f in fichiers}
    for r, ds, fs in os.walk(dossier):
        if r == dossier and 'matieres' in ds:
            ds.remove('matieres')                                        # cartes des matières photo : écrites et tenues par matieres_photo.py
        for f in fs:
            p = os.path.join(r, f)
            if f != 'sommaire.json' and os.path.normcase(p) not in voulus and not partiel:
                os.remove(p); print('  retiré :', os.path.relpath(p, dossier))
    S = {'format': 'atelier-site/1', 'note': 'écrit par outils/modeles/faire_atelier_glb.py --qualite site ; lu par outils/construire.py --site',
         'fichiers': fichiers}
    poser('sommaire.json', (json.dumps(S, ensure_ascii=False, indent=1) + '\n').encode('utf-8'))
    total = 0
    for f in fichiers:
        t = os.path.getsize(os.path.join(dossier, *f['chemin'].split('/'))); total += t
        print(f'  {f["chemin"]:34s} {f["niveau"]:9s} {t / 1e6:6.2f} Mo')
    print(f'{dossier} : {len(fichiers)} fichiers, {total / 1e6:.2f} Mo ; réécrits : {", ".join(ecrits) or "aucun"}')


if __name__ == '__main__':
    a = sys.argv[1:]
    q = a[a.index('--qualite') + 1] if '--qualite' in a else 'autonome'
    if q not in QUALITES:
        raise SystemExit(f'qualité inconnue : {q} (autonome ou site)')
    if '--recoder' in a:
        recoder()
    else:
        principal(q, set(a[a.index('--seuls') + 1].split(',')) if '--seuls' in a else None)
