"""Réducteur harmonique de l'atelier, construit dans Blender d'après la documentation Harmonic Drive LLC :
unité CSF-20-30-2UH (jeu de composants CSF-20, rapport 30, monté dans son carter à roulement à rouleaux croisés).

Lancé par outils/modeles/faire_organes_blender.py :
    blender -b --factory-startup -P reducteur_harmonique.py -- <matieres.json> <sortie.glb> <roles.json> [<dossier d'aperçus> [<finesse>]]

Sources (cotes en mm) :
  [C] catalogue « Component Sets CSG/CSF, Engineering Data » (harmonicdrive.net) : fig. 040-1 (coupe), fig. 040-3 (générateur
      d'onde des CSF-20 à 90 : séparateur de billes, roulement, came, croisillon d'Oldham, rondelle de frottement, circlip, moyeu),
      tableau 041-1, colonne 20 : φA 70, B 33,5, C1 21,5, C2 12, D 3, E 3, F 7,5, H1 20,1, φI 55 (rapport 30), φJ 32, φK 16,
      R × φS = 8 × 5,5 sur T1 24, φa 53 (dégagement minimal du carter autour de la flexspline), chanfreins d1 d2 C0,4, d3 C0,5.
  [U] catalogue « Gear Units CSG/CSF » (harmonicdrive.net) : fig. 128-1 (coupe de l'unité), tableau 129-1, colonne 20, série
      CSF : φA 93, B 45,5, C 38, D 7,5, E 28, F 10, H 5, L 1,1, M1 9, N 20,1, φO 72, φR1 14, φT 56, φU 12, V 13,8, W 4,
      φX 32 et Y-Z 8 × M6, φb 82 et c-φd 6 × 5,5, joints toriques h 40,64 × 1,14 et i S67, φy 21, r 23, t 2,4.
Cohérence vérifiée : avec la face d'entrée du carter en z = −7,5 et C = 38, la face de sortie tombe en z = 30,5 ; la face de la
flexspline (C1 = 21,5 depuis la face A en z = 0) est alors à 9 mm de la face de sortie, la cote M1 ; la collerette commence à
28 mm (E). Seul écart : l'unité place le générateur d'onde 3 mm plus loin que le jeu de composants (D = 7,5 contre C2 − F = 4,5) ;
on suit l'unité (N = 20,1 : le générateur va de z = −15 à 5,1).
Ce que la documentation ne donne pas, déduit et signalé comme tel :
  - denture : 62 et 60 dents de module 0,8 (rapport 30, flexion radiale 0,8 mm, celle de l'atelier) ; profil « S » de Harmonic
    Drive Systems (catalogue, p. 009 ; brevets US 4 823 638 et US 7 694 607 : têtes homothétiques de rapport ½ de la trajectoire
    des dents, κ = 1), calculé par denture_s.py ; pieds, jeu (0,25 mm par dent au primitif), jeu au fond (0,12 module) et
    dépouille de tête (0,08 module) déduits ;
  - graisse : Harmonic Grease SK-1A, la graisse standard d'un CSF-20 de rapport 30 (tableau 016-5), « jaune » (tableau 016-4) ;
    posée là où la fig. 048-2 la demande : creux des deux dentures (« fill toothbed »), roulement du générateur (« pack ») ;
    épaisseur et teinte exacte déduites ;
  - parois de la flexspline : jupe 0,5 mm, couronne 0,66 mm sous le pied des dents, fond 0,6 mm épaissi au pied du moyeu (ordres de
    grandeur des brevets Harmonic Drive : paroi ≈ 0,006 à 0,01 D, fond ≈ 0,008 à 0,015 D, pied du fond ≥ 3 fois le fond) ;
  - roulement du générateur (24 billes de 4 mm), rouleaux croisés (42 rouleaux de 3,6 mm), joint à lèvre, vis ISO 4762.
Déformation (modèle posé au repos, grand axe sur x) : la flexspline, la bague extérieure du roulement souple et le peigne sont des
anneaux à fibre neutre inextensible (meca_blender.anneau_souple : w = d cos 2θ, v = −(d/2) sin 2θ, sections tournées de
β = (3d / 2rn) sin 2θ) ; c'est la loi d'où le brevet Harmonic Drive Systems US 7 694 607 tire la trajectoire des dents en crémaillère
(x = ½mn(η − κ sin η), y = κmn(1 − cos η), η = 2θ, ici κ = 1). La came et la bague intérieure, rigides, sont simplement ovales.
Repère : axe z, entrée (moteur) vers −z, sortie vers +z ; grand axe de l'ellipse sur x, comme l'atelier (meca.js : MECA.hd).
"""
import json
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import denture_s as ds  # noqa: E402
import meca_blender as mb  # noqa: E402
import spec_composant as sc  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:]
MATIERES, SORTIE, ROLES = argv[:3]
APERCU = argv[3] if len(argv) > 3 and argv[3] else None
# Finesse (2026-12-09) : multiplie les segments des révolutions et des cercles, les points des arcs et des flancs de dents. 1 : fichier
# autonome (96 segments sur la collerette φ93 : écart de corde ≈ 0,02 mm) ; 2 : site (≈ 0,006 mm). faire_organes_blender.py --finesse.
FIN = float(argv[4]) if len(argv) > 4 and argv[4] else 1.0
TAU = 2 * math.pi
K_DENT = 6 if FIN == 1 else 8             # points par flanc de dent (denture S : écart de corde < 0,01 mm sur des dents de 1,6 mm de haut)
N_BOULE = (18, 10) if FIN == 1 else (24, 13)   # segments et points de méridien d'une bille φ4

# ----- cotes -----
m, Zc, Zf = 0.8, 62, 60
d = m * (Zc - Zf) / 2                     # flexion radiale 0,8 mm (grand axe sur x)
Z_ENTREE, Z_SORTIE = -7.5, 30.5           # faces du carter [U] C = 38
Z_DENTS = (-7.5, 3.0)                     # denture de la couronne : F + E = 10,5 [C]
Z_FS = (-7.4, 3.0)                        # couronne de dents de la flexspline
Z_FOND, Z_MOYEU = 18.5, 21.5              # fond de la flexspline, face de son moyeu (C1 = 21,5 ; D = 3) [C]
Z_GO = (-15.0, 5.1)                       # générateur d'onde, N = 20,1 [U]
FOND, RELIEF, JEU = 0.12, 0.08, 0.25     # denture S : jeu au fond, dépouille de tête (modules), amincissement de chaque dent (mm)
R_PIED_FS = m * Zf / 2 - m * (1 + FOND)   # pied des dents de la flexspline (23,10 ; ds.rayons)
R_INT_FS = 22.44                          # intérieur de la couronne de dents (0,66 mm de matière sous le pied)
GRAISSE = 0.3                             # graisse au fond des creux des dentures (modules : 0,24 mm) [déduit]
ZB, RB, RBILLE, NBILLES = -3.0, 19.84, 2.0, 24     # billes du roulement souple
RC, ZRC, RROUL, NROUL = 27.2, 21.7, 1.8, 42        # rouleaux croisés
# Anneaux souples (fibre neutre inextensible, mb.anneau_souple) : rayon de la fibre neutre, au milieu de la paroi. Mêmes valeurs dans
# src/inspecteur/meca.js (MECA.hd.rn), qui rejoue la déformation pendant l'animation (outils/modeles/test_organes.py les compare).
RN = {'flexspline_dents': (R_INT_FS + R_PIED_FS) / 2,       # couronne de dents : paroi de 22,44 au pied des dents (23,10)
      'flexspline_graisse': (R_INT_FS + R_PIED_FS) / 2,     # graisse des creux de la flexspline : portée par la même paroi
      'flexspline_jupe': (22.5 + 23.0) / 2,                 # jupe de 0,5 mm
      'roulement_souple_bague_ext': (21.34 + R_INT_FS) / 2,  # bague extérieure du roulement souple, frettée dans la flexspline
      'roulement_souple_cage': (18.6 + 21.1) / 2,           # peigne : il suit les billes
      'roulement_souple_cage_graisse': (18.6 + 21.1) / 2}   # graisse entre les billes : elle suit le peigne

mb.scene_vide()
mb.matieres(json.load(open(MATIERES, encoding='utf-8')))
racine = mb.groupe('racine')
racine.scale = (0.001, 0.001, 0.001)
hd = mb.groupe('hd', racine)
cs = mb.groupe('hd_couronne', hd)
fs = mb.groupe('hd_flexspline', hd)
go = mb.groupe('hd_generateur_onde', hd)
ROLES_G = {'hd': 'réducteur harmonique CSF-20-30-2UH', 'hd_couronne': 'couronne rigide (circular spline) et carter : fixes',
           'hd_flexspline': f'flexspline et bride de sortie : tournent de −1/{Zf // (Zc - Zf)} du générateur',
           'hd_generateur_onde': 'générateur d’onde : entrée (arbre moteur)'}
ROLES_P = {}


def piece(nom, VF, mat, parent, role):
    ob = mb.objet(nom, VF[0], VF[1], mat, parent)
    ROLES_P.setdefault(nom.rstrip('_0123456789') if nom.endswith('_2') else nom, role)
    return ob


def n_(k):
    """Nombre de segments à la finesse FIN (inchangé à 1)."""
    return k if FIN == 1 else max(3, int(round(k * FIN)))


def rev(profil, n=96):
    return mb.revolution(profil, n_(n))


def arc(cx, cz, r, a0, a1, k=10):
    return [(cx + r * math.cos(a), cz + r * math.sin(a)) for a in np.linspace(a0, a1, n_(k))]


def boite(x0, x1, y0, y1, z0, z1):
    return mb.prisme([np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])], [(z0, None), (z1, None)])


def tourne(VF, a):
    V = VF[0].copy()
    c, s = math.cos(a), math.sin(a)
    V[:, 0], V[:, 1] = c * VF[0][:, 0] - s * VF[0][:, 1], s * VF[0][:, 0] + c * VF[0][:, 1]
    return V, VF[1]


def trou(r, z0, z1, x, y, c, n=24):
    """Perçage débouchant de rayon r entre les faces z0 et z1, ébavuré par une fraisure à 45° de c à chaque bout (cote non publiée : déduite)."""
    V, F = mb.revolution([(0, z0 - 1), (r + c + 1, z0 - 1), (r, z0 + c), (r, z1 - c), (r + c + 1, z1 + 1), (0, z1 + 1)], n_(n))
    V[:, 0] += x
    V[:, 1] += y
    return V, F


def lamage(r, R, z_bas, z_fond, z_face, x, y, c, n=24):
    """Trou de passage de rayon r depuis z_bas, lamage de rayon R de z_fond à la face z_face (vers +z), arête d'entrée cassée de c à 45°."""
    V, F = mb.revolution([(0, z_bas), (r, z_bas), (r, z_fond), (R, z_fond), (R, z_face - c), (R + c + 0.6, z_face + 0.6), (0, z_face + 0.6)], n_(n))
    V[:, 0] += x
    V[:, 1] += y
    return V, F


def taraudage(r, z_fond, z_face, x, y, sens=1, n=24):
    """Trou taraudé (diamètre de perçage 2r) avec son chanfrein d'entrée, ouvert sur la face z_face (sens +1 : face vers +z)."""
    e = 0.35 * r
    if sens > 0:
        p = [(0, z_fond - 0.6 * r), (r, z_fond), (r, z_face - e), (r + e, z_face + 0.01), (r + e, z_face + 1), (0, z_face + 1)]
    else:
        p = [(0, z_face - 1), (r + e, z_face - 1), (r + e, z_face - 0.01), (r, z_face + e), (r, z_fond), (0, z_fond + 0.6 * r)]
    V, F = mb.revolution(p, n_(n))
    V[:, 0] += x
    V[:, 1] += y
    return V, F


def vis_chc(nom, d_, L, z_appui, sens, positions, parent, role, mat='acier_brunit'):
    """Vis à tête cylindrique à six pans creux ISO 4762 : tête dk × k, six pans s, tige d × L ; la tête est en appui sur z_appui
    et tournée vers −sens (sens +1 : la tige part vers +z)."""
    dk, k, s = {3: (5.5, 3.0, 2.5), 5: (8.5, 5.0, 4.0), 6: (10.0, 6.0, 5.0)}[d_]
    rk, r = dk / 2, d_ / 2
    c = 0.08 * dk
    p = [(0, -k), (rk - c, -k), (rk, -k + c), (rk, -0.2), (rk - 0.2, 0), (r, 0), (r, L - 0.4 * r), (r - 0.4 * r, L), (0, L)]
    V, F = mb.revolution(p, n_(12 if d_ < 4 else 20))
    t = mb.hexagone(s, -k - 0.1, -k + 0.6 * k)
    parts = []
    for (x, y) in positions:
        v = V.copy(); v[:, 0] += x; v[:, 1] += y
        h = t[0].copy(); h[:, 0] += x; h[:, 1] += y
        if sens < 0:
            v[:, 2] *= -1; h[:, 2] *= -1
            parts.append(((v[:, :] + [0, 0, z_appui]), [f[::-1] for f in F]))
            parts.append(((h + [0, 0, z_appui]), [f[::-1] for f in t[1]]))
        else:
            parts.append((v + [0, 0, z_appui], F))
            parts.append((h + [0, 0, z_appui], t[1]))
    tetes = [parts[i] for i in range(0, len(parts), 2)]
    six = [parts[i] for i in range(1, len(parts), 2)]
    ob = piece(nom, mb.fusion(*tetes), mat, parent, role)
    return mb.percer(ob, *six)


# =====================================================================================================================
# 1) Couronne rigide intégrée au carter (fixe) [U] : collerette φ93 × 10, col φ73, centrage d'entrée φ56, denture intérieure
dents_cs = mb.oriente(ds.profil(Zc, m, 'int', jeu=JEU, fond=FOND, relief=RELIEF, k=K_DENT), ccw=False)
r_tete_cs, r_pied_cs = ds.rayons(Zc, m, 'int', fond=FOND, relief=RELIEF)
anneau = mb.prisme([mb.cercle(26.5, n_(186)), dents_cs],
                   [(Z_DENTS[0], mb.chanfrein_radial(0.3, r_tete_cs, r_pied_cs, vers_axe=False)), (Z_DENTS[0] + 0.3, None),
                    (Z_DENTS[1] - 0.3, None), (Z_DENTS[1], mb.chanfrein_radial(0.3, r_tete_cs, r_pied_cs, vers_axe=False))])
corps = rev([(26.2, -8.5), (27.6, -8.5), (28.0, -8.1), (28.0, Z_ENTREE), (46.0, Z_ENTREE), (46.5, -7.0), (46.5, 2.0), (46.0, 2.5),
             (36.9, 2.5), (36.5, 2.9), (36.5, 7.5), (27.15, 7.5), (26.75, 7.1), (26.75, 3.0), (26.0, 3.0), (26.0, Z_ENTREE),
             (26.2, -7.7)], 96)
couronne = piece('couronne_dentee', corps, 'acier', cs, f'couronne rigide : {Zc} dents intérieures, carter à collerette φ93 (fixe)')
mb.unir(couronne, anneau)
trous = [trou(2.75, Z_ENTREE, 2.5, 41 * math.cos(a), 41 * math.sin(a), 0.4) for a in np.arange(6) * TAU / 6 + TAU / 12]
# taraudages au nominal de leur vis (filets en prise non dessinés) : au diamètre de perçage, la vis mordait dans l'acier et y laissait un rectangle noir en coupe
trous += [taraudage(1.55, -1.0, 7.5, 32.5 * math.cos(a), 32.5 * math.sin(a), n=14) for a in np.arange(12) * TAU / 12 + TAU / 24]
trous += [rev([(33.8, Z_ENTREE - 0.1), (35.8, Z_ENTREE - 0.1), (35.8, Z_ENTREE + 1.3), (33.8, Z_ENTREE + 1.3)], 96)]
mb.percer(couronne, *trous)
lettres = []                              # désignation gravée au laser sur la tranche de la collerette, de deux côtés [déduit : place et taille non publiées]
contours, larg = sc.texte_contours('CSF-20-30-2UH')
for a0 in (0, math.pi):
    for L in contours:
        P = [np.asarray(q) * 3 / sc.H_LETTRE for q in L]
        xm = (P[0][:, 0].min() + P[0][:, 0].max()) / 2
        V, F = mb.prisme([mb.oriente(q - [xm, 1.5], ccw=k == 0) for k, q in enumerate(P)], [(46.48, None), (46.52, None)])
        t = a0 + (xm - larg * 1.5 / sc.H_LETTRE) / 46.5
        s, c = math.sin(t), math.cos(t)
        lettres.append((V @ np.array([[-s, c, 0], [0, 0, 1], [c, s, 0]]) + [0, 0, -2.5], F))
piece('couronne_marquage', mb.fusion(*lettres), 'encre', cs, 'désignation gravée au laser sur la tranche de la collerette')
piece('graisse_couronne', ds.graisse_film(Zc, m, 'int', GRAISSE, Z_DENTS[0] + 0.25, Z_DENTS[1] - 0.25, graine=1, jeu=JEU, fond=FOND, k=K_DENT), 'graisse', cs,
      'graisse SK-1A au fond des creux de la couronne (« remplir la denture », fig. 048-2)')
piece('joint_torique_entree', rev(arc(34.8, Z_ENTREE + 0.36, 0.95, 0, TAU, 10)[:-1], 96), 'caoutchouc', cs,       # posé au fond de sa gorge (1,3), il dépasse de 0,6 : la bride du moteur l'écrase
      'joint torique côté moteur (i : S67) : étanchéité du carter')

# 2) Flexspline (sortie) : couronne de 60 dents ovalisée, jupe mince, fond et moyeu [C]
r_tete_fs, r_pied_fs = ds.rayons(Zf, m, 'ext', fond=FOND, relief=RELIEF)
dents_fs = mb.oriente(ds.profil(Zf, m, 'ext', jeu=JEU, fond=FOND, relief=RELIEF, k=K_DENT), ccw=True)
ch = mb.chanfrein_radial(0.3, r_pied_fs, r_tete_fs, vers_axe=True)
fsd = piece('flexspline_dents', mb.prisme([dents_fs, mb.oriente(mb.cercle(R_INT_FS, n_(180)), ccw=False)],
                                          [(Z_FS[0], ch), (Z_FS[0] + 0.3, None), (Z_FS[1] - 0.3, None), (Z_FS[1], ch)]),
            'acier', fs, f'flexspline : {Zf} dents, en prise aux deux bouts du grand axe de l’ellipse')
mb.deformer(fsd, d, rn=RN['flexspline_dents'])
fsg = piece('flexspline_graisse', ds.graisse_film(Zf, m, 'ext', GRAISSE, Z_FS[0] + 0.25, Z_FS[1] - 0.25, graine=2, jeu=JEU, fond=FOND, k=K_DENT), 'graisse', fs,
            'graisse SK-1A au fond des creux de la flexspline (« remplir la denture », fig. 048-2)')
mb.deformer(fsg, d, rn=RN['flexspline_graisse'])
zs = [3.6, 16.0]                          # conicité linéaire en z : une paroi droite reste droite, inutile de la recouper
jupe = ([(R_INT_FS, 3.0), (23.3, 3.0), (23.0, 3.6)] + [(23.0, z) for z in zs[1:]]
        + arc(20.5, 16.0, 2.5, 0, math.pi / 2, 6)[1:] + [(16.4, Z_FOND), (16.0, Z_FOND + 0.4), (16.0, Z_MOYEU - 0.5),
                                                         (15.5, Z_MOYEU), (8.5, Z_MOYEU), (8.0, Z_MOYEU - 0.5), (8.0, 14.0),
                                                         (8.5, 13.5), (14.5, 13.5), (15.0, 14.0), (15.0, 16.0), (16.2, 16.8),
                                                         (18.5, 17.9)]
        + arc(20.5, 15.9, 2.0, math.pi / 2, 0, 6) + [(22.5, z) for z in zs[::-1] if z < 15.85])
fsj = piece('flexspline_jupe', rev(jupe, 128), 'acier', fs,
            'flexspline : jupe mince et fond, se déforment (conicité) ; moyeu de sortie φ32 percé de 8 trous φ5,5')
mb.percer(fsj, *[mb.cylindre(2.75, 13.0, 22.0, n_(24), 12 * math.cos(a), 12 * math.sin(a)) for a in np.arange(8) * TAU / 8])
# flexion entière au bord denté, nulle au fond (z = 18) ; le moyeu du fond (r < 16,5), rigide, n'en reçoit rien (même loi : meca.js, MECA.hd.cone)
mb.deformer(fsj, d, poids=lambda r, z: np.clip((18.0 - z) / (18.0 - Z_FS[1]), 0, 1) * np.clip((r - 16.5) / 3.0, 0, 1),
            rn=RN['flexspline_jupe'])

# 3) Bride de sortie, roulement à rouleaux croisés, joint à lèvre (tournent avec la sortie, bague extérieure fixe) [U]
bride = piece('bride_sortie', rev([(7.0, Z_MOYEU), (7.0, Z_SORTIE - 0.6), (7.6, Z_SORTIE), (22.4, Z_SORTIE), (22.9, Z_SORTIE - 0.5),
                                   (24.3, Z_SORTIE - 0.5), (24.3, 26.2), (23.4, 25.6), (23.4, 19.6), (23.0, 19.2), (17.4, 19.2),
                                   (17.0, 19.6), (17.0, Z_MOYEU)], 112), 'acier', fs,
              'bride de sortie : on y visse le segment mené (8 × M6 sur φ32, centrage φ45, alésage φ14)')
outils = [taraudage(2.5, Z_MOYEU - 0.1, Z_SORTIE, 16 * math.cos(a), 16 * math.sin(a)) for a in np.arange(8) * TAU / 8 + TAU / 16]
outils += [taraudage(2.53, 29.0, Z_MOYEU, 12 * math.cos(a), 12 * math.sin(a), sens=-1) for a in np.arange(8) * TAU / 8]
outils += [rev([(20.3, Z_SORTIE - 0.9), (21.6, Z_SORTIE - 0.9), (21.6, Z_SORTIE + 0.1), (20.3, Z_SORTIE + 0.1)], 112)]
mb.percer(bride, *outils)
piece('joint_torique_sortie', rev(arc(20.95, Z_SORTIE - 0.33, 0.57, 0, TAU, 10)[:-1], 80), 'caoutchouc', fs,
      'joint torique de la face de sortie (h : 40,64 × 1,14)')
g = RROUL * math.sqrt(2)                   # creux des gorges en V à 90° : le rouleau touche les deux flancs
piece('rouleaux_croises_bague_int', rev([(23.42, 19.4), (25.6, 19.4), (26.0, 19.8), (26.0, ZRC - (26.0 - (RC - g))), (RC - g, ZRC),
                                          (26.0, ZRC + (26.0 - (RC - g))), (26.0, 23.6), (25.6, 24.0), (23.42, 24.0)], 112),     # 23,42 : deux surfaces emboîtées au même rayon se rayent en coupe
      'acier_rectifie', fs, 'roulement à rouleaux croisés : bague intérieure (tourne avec la sortie)')
bext = piece('rouleaux_croises_bague_ext', rev([(27.4, 7.52), (35.6, 7.52), (36.0, 7.9), (36.0, 28.9), (35.5, 29.4 - 0.0),
                                                (29.5, 29.4), (29.0, 28.9), (29.0, 26.6), (28.4, 26.0),
                                                (28.4, ZRC + (RC + g - 28.4)), (RC + g, ZRC), (28.4, ZRC - (RC + g - 28.4)),
                                                (28.4, 19.9), (27.0, 18.5), (27.0, 7.9)], 120), 'acier_rectifie', cs,
             'roulement à rouleaux croisés : bague extérieure φ72, vissée sur le carter (fixe)')
# trou de passage et lamage d'un seul outil : deux cylindres superposés laissaient la moitié des lamages non percés (têtes de vis noyées dans l'acier)
mb.percer(bext, *[lamage(1.7, 2.8, 7.0, 26.2, 29.4, 32.5 * math.cos(a), 32.5 * math.sin(a), 0.3) for a in np.arange(12) * TAU / 12 + TAU / 24])
rl = []
for k in range(NROUL):
    t = k * TAU / NROUL
    V, F = mb.revolution([(0, -1.7), (RROUL - 0.25, -1.7), (RROUL, -1.45), (RROUL, 1.45), (RROUL - 0.25, 1.7), (0, 1.7)], n_(16))
    a = math.radians(45 if k % 2 else -45)        # axes alternés à ±45° dans le plan (rayon, z) : les rouleaux se croisent
    x, z = V[:, 0] * math.cos(a) + V[:, 2] * math.sin(a), -V[:, 0] * math.sin(a) + V[:, 2] * math.cos(a)
    W = np.c_[x + RC, V[:, 1], z + ZRC]
    rl.append(tourne((W, F), t))
piece('rouleaux_croises_rouleaux', mb.fusion(*rl), 'acier_rectifie', fs,
      f'roulement à rouleaux croisés : {NROUL} rouleaux φ3,6, axes croisés à 90° (efforts radiaux, axiaux et moment)')
piece('joint_levre', rev([(28.98, 26.62), (28.98, 29.2), (26.4, 29.2), (26.4, 28.6), (24.35, 27.9), (24.35, 27.3), (26.9, 28.0),
                          (27.2, 26.62)], 112), 'caoutchouc', cs, 'joint à lèvre : garde la graisse, arrête la poussière')
vis_chc('vis_bride', 5, 15.3, 13.5, 1, [(12 * math.cos(a), 12 * math.sin(a)) for a in np.arange(8) * TAU / 8], fs,
        'vis du fond de la flexspline sur la bride de sortie (8 × M5 ISO 4762)')
vis_chc('vis_bague_ext', 3, 25.7, 26.2, -1, [(32.5 * math.cos(a), 32.5 * math.sin(a)) for a in np.arange(12) * TAU / 12 + TAU / 24],
        cs, 'vis de la bague extérieure sur le carter (12 × M3 ISO 4762, têtes noyées)')

# 4) Générateur d'onde (entrée) [C] fig. 040-3 : roulement souple, came, croisillon d'Oldham, rondelle, circlip, moyeu
z0, z1 = -6.8, 0.8
h = math.sqrt((RBILLE + 0.08) ** 2 - 1.5 ** 2)
be = piece('roulement_souple_bague_ext', rev([(21.64, z0), (22.14, z0), (R_INT_FS - 0.02, z0 + 0.3), (R_INT_FS - 0.02, z1 - 0.3), (22.14, z1),
                                              (21.64, z1), (21.34, z1 - 0.3), (21.34, ZB + h)]
                                             + arc(RB, ZB, RBILLE + 0.08, math.asin(h / (RBILLE + 0.08)), -math.asin(h / (RBILLE + 0.08)), 9)[1:-1]
                                             + [(21.34, ZB - h), (21.34, z0 + 0.3)], 120), 'acier_rectifie', go,
           'roulement souple : bague extérieure mince, frettée dans la flexspline (prend l’ellipse, tourne avec la flexspline)')
bi = piece('roulement_souple_bague_int', rev([(17.54, z0), (18.04, z0), (18.34, z0 + 0.3), (18.34, ZB - h)]
                                             + arc(RB, ZB, RBILLE + 0.08, math.pi + math.asin(h / (RBILLE + 0.08)),
                                                   math.pi - math.asin(h / (RBILLE + 0.08)), 9)[1:-1]
                                             + [(18.34, ZB + h), (18.34, z1 - 0.3), (18.04, z1), (17.54, z1), (17.24, z1 - 0.3),
                                                (17.24, z0 + 0.3)], 120), 'acier_rectifie', go,
           'roulement souple : bague intérieure mince, frettée sur la came (tourne avec l’entrée)')
# billes : chacune reste ronde, son centre suit l'ellipse comme un point du peigne au rayon RB (fibre neutre : pas de rotation β)
boule = mb.revolution([(RBILLE * math.cos(a), RBILLE * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, N_BOULE[1])], N_BOULE[0])
billes = []
for k in range(NBILLES):
    t = k * TAU / NBILLES
    cx, cy, _ = mb.anneau_souple(RB, t, d, RB)
    V = boule[0].copy()
    V += [cx, cy, ZB]
    billes.append((V, boule[1]))
piece('roulement_souple_billes', mb.fusion(*billes), 'acier_rectifie', go,
           f'roulement souple : {NBILLES} billes φ4 (avec le peigne, elles tournent à 0,43 fois la vitesse de la came)')
pas = TAU / NBILLES
doigts = [tourne(boite(18.7, 21.0, -0.5, 0.5, -5.0, 0.2), (k + 0.5) * pas) for k in range(NBILLES)]
cage = piece('roulement_souple_cage', rev([(18.6, 0.0), (21.1, 0.0), (21.1, 0.7), (18.6, 0.7)], 120), 'polyamide', go,
             'séparateur de billes en peigne (côté sortie des billes)')
mb.unir(cage, *doigts)
came = piece('came_elliptique', rev([(11.3, z0), (16.94, z0), (17.22, z0 + 0.3), (17.22, z1 - 0.3), (16.94, z1), (11.3, z1),
                                     (11.0, z1 - 0.3), (11.0, z0 + 0.3)], 144), 'acier', go,
             'came elliptique (plug) : ovalise le roulement souple ; deux rainures pour le croisillon d’Oldham')
mb.percer(came, boite(11.6, 15.6, -2.1, 2.1, -1.3, 1.0), boite(-15.6, -11.6, -2.1, 2.1, -1.3, 1.0))
# bague extérieure et peigne : anneaux souples (la matière glisse le long de l'ellipse) ; bague intérieure et came : solidaires de
# l'entrée, simplement ovales
# graisse bourrée dans le roulement (fig. 048-2 : « pack with grease ») : un bourrelet continu entre les deux bagues, côté entrée (le
# peigne est côté sortie) ; les billes en sortent d'un quart de leur diamètre, la graisse remonte le long des bagues (ménisque : creux de
# 0,7 mm sur ± 1,46 mm), sa surface est inégale (étalée à la main) ; il suit le peigne. Épaisseur non publiée, déduite
L_GR, H_GR, Z_GR = 1.46, 0.7, ZB - 1.0
cg = piece('roulement_souple_cage_graisse', ds.graisse_bourrelet(RB, L_GR, ZB, Z_GR, H_GR, graine=3), 'graisse', go,
           'graisse SK-1A bourrée entre les billes du roulement souple (fig. 048-2)')
mb.deformer(be, d, rn=RN['roulement_souple_bague_ext'])
mb.deformer(cage, d, rn=RN['roulement_souple_cage'])
mb.deformer(cg, d, rn=RN['roulement_souple_cage_graisse'])
mb.deformer(bi, d)
mb.deformer(came, d, rmin=13.5, rmax=17.24)
old = piece('oldham', rev([(11.3, 1.0), (15.2, 1.0), (15.5, 1.3), (15.5, 4.6), (15.2, 4.9), (11.3, 4.9), (11.0, 4.6), (11.0, 1.3)], 96),
            'polyamide', go, 'accouplement d’Oldham : croisillon (insert) entre le moyeu et la came, rattrape le défaut d’alignement')
mb.unir(old, boite(11.8, 15.4, -1.9, 1.9, -1.1, 1.2), boite(-15.4, -11.8, -1.9, 1.9, -1.1, 1.2))
mb.percer(old, boite(-2.2, 2.2, 10.4, 13.8, 0.8, 5.2), boite(-2.2, 2.2, -13.8, -10.4, 0.8, 5.2))
moyeu = piece('moyeu_entree', rev([(6.0, Z_GO[0] + 0.5), (6.5, Z_GO[0]), (10.0, Z_GO[0]), (10.5, Z_GO[0] + 0.5), (10.5, -8.15),
                                   (10.1, -8.15), (10.1, -7.4), (10.5, -7.4), (10.5, Z_GO[1] - 0.5), (10.0, Z_GO[1]),
                                   (6.5, Z_GO[1]), (6.0, Z_GO[1] - 0.5)], 96), 'acier', go,
              'moyeu d’entrée φ21, alésage φ12 H7 et rainure de clavette 4 (serré sur l’arbre moteur) ; ses deux tenons entraînent le croisillon')
mb.unir(moyeu, boite(-2.0, 2.0, 10.2, 13.4, 1.4, Z_GO[1]), boite(-2.0, 2.0, -13.4, -10.2, 1.4, Z_GO[1]))
mb.percer(moyeu, boite(5.0, 7.8, -2.0, 2.0, Z_GO[0] - 1, Z_GO[1] + 1))
piece('rondelle_frottement', rev([(10.6, -7.4), (13.8, -7.4), (13.8, -6.85), (10.6, -6.85)], 96), 'acier', go,
      'rondelle de frottement : tient la came en place sans la freiner')
ext = [(12.4 * math.cos(a), 12.4 * math.sin(a)) for a in np.linspace(math.radians(18), math.radians(342), n_(120))]
inn = [(10.15 * math.cos(a), 10.15 * math.sin(a)) for a in np.linspace(math.radians(342), math.radians(18), n_(120))]
clip = piece('circlip', mb.prisme([np.array(ext + inn)], [(-8.1, None), (-7.45, None)]), 'acier_brunit', go,
             'circlip (anneau élastique pour arbre) : arrête la rondelle et la came sur le moyeu')
mb.unir(clip, *[mb.cylindre(1.25, -8.1, -7.45, n_(32), 12.75 * math.cos(a), 12.75 * math.sin(a)) for a in (math.radians(22), -math.radians(22))])
mb.percer(clip, *[mb.cylindre(0.55, -8.3, -7.2, n_(20), 12.75 * math.cos(a), 12.75 * math.sin(a)) for a in (math.radians(22), -math.radians(22))])

# ----- export -----
mb.exporter(SORTIE, racine)
json.dump({'groupes': ROLES_G, 'pieces': ROLES_P,
           'rapports': {'hd': {'entree': 'hd_generateur_onde', 'sortie': 'hd_flexspline', 'fixe': 'hd_couronne', 'rapport': Zf / (Zc - Zf),
                               'sens': 'inverse'}}},
          open(ROLES, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('[organe] exporté :', SORTIE, sum(len(o.data.polygons) for o in mb.SC.objects if o.type == 'MESH'), 'faces')

if APERCU:
    import apercu
    # éclaté le long de l'axe (mm) : générateur d'onde vers l'entrée, flexspline puis bride et roulement vers la sortie
    apercu.rendre(APERCU, 'hd', {'moyeu_entree': -106, 'circlip': -86, 'rondelle_frottement': -76, 'came_elliptique': -58,
                                 'roulement_souple_bague_ext': -58, 'roulement_souple_bague_int': -58, 'roulement_souple_billes': -58,
                                 'roulement_souple_cage': -47, 'oldham': -33, 'vis_bague_ext': 14, 'flexspline_dents': 46,
                                 'flexspline_jupe': 46, 'vis_bride': 46, 'bride_sortie': 82, 'rouleaux_croises_bague_int': 82,
                                 'rouleaux_croises_rouleaux': 82, 'joint_torique_sortie': 92}, z_bas=-15.0,
                  gros_plans=[(-1.0, [('onde', (0, 0, -1.0), -90, 72, 0.21, 85),                 # coupe à mi-denture : l'ellipse entière
                                      ('engrenement', (23.6, 0, -1.0), -150, 62, 0.045, 100),     # dents en prise au bout du grand axe (x)
                                      ('petit_axe', (0, 23.6, -1.0), -60, 62, 0.045, 100)])])     # au petit axe (y) : dents dégagées
