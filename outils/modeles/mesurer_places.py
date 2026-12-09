"""Place libre dans les carters des robots de l'atelier, axe par axe : où loger des organes à leur vraie taille.

Les carters sont ceux du GLB de l'atelier (glb_atelier/atelier_modeles.glb : LR Mate 200iD, SR-3iA en SCARA et en 3R, déjà
étirés aux cotes des leçons). Chaque segment y est rangé dans le repère de son groupe ; on remonte le robot à q = 0 (PLACES de
faire_atelier_glb.py). Pour chaque ligne mesurée (un axe d'articulation, ou une place hors axe comme le moteur J3 du LR Mate au
milieu du bras J2), on avance le long de la ligne par pas de PAS mm et, à chaque pas, on lance N_DIR rayons perpendiculaires à
la ligne (Embree) :
  - r      : distance du premier carter rencontré, la plus courte sur les N_DIR directions (rayon du cylindre libre centré sur la ligne) ;
  - d8     : la plus courte dans chacun des 8 secteurs de 45° autour de u (u, u + v, v, …), pour un moteur à bride carrée ;
  - couv   : part des rayons partis de l'intérieur de la CAO (1 : le point est dans le robot ; 0 : dehors).
La CAO est faite de solides fermés qui se chevauchent sans être fusionnés : un rayon ne s'arrête qu'en sortant de leur réunion
(sortie_union), pas sur la face intérieure d'un solide voisin.
Puis, pour chaque longueur L de LONGUEURS, le plus grand cylindre libre de longueur L posé sur la ligne dans la partie enfermée
(couv ≥ COUV_MIN) : {L, r, t0} (t0 : début du cylindre, t0 + L : fin). Les « cloisons » sont les abscisses où la ligne elle-même
traverse une surface (fond d'un carter, plan de joint entre deux segments).

Abscisse t : en mm le long de la direction « dir », depuis le point « o » (celui de l'appel de axe() dans src/app/09_scene.js : la
face où commence le réducteur ; le moteur est du côté des t positifs). Les carters de la CAO sont des surfaces sans épaisseur :
une paroi réelle (3 à 4 mm, docs/INTERIEURS.md § 6) se retranche de r.

Sortie : outils/modeles/places_libres.json (versionné), avec l'empreinte des sommets des robots : test_mesurer_places.py
signale quand les carters ont changé sans nouvelle mesure.

Usage : outils/.venv/Scripts/python.exe outils/modeles/mesurer_places.py        (≈ 10 s ; il faut trimesh et embreex)
"""
import hashlib, json, os, sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbio import charger, accesseur
from faire_atelier_glb import PLACES

ICI = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GLB = os.path.join(ICI, 'glb_atelier', 'atelier_modeles.glb')
SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'places_libres.json')
PAS, N_DIR, COUV_MIN = 1.0, 72, 0.97
LONGUEURS = (15, 20, 25, 30, 35, 40, 50, 60, 75, 90, 110, 130, 160)

# Lignes mesurées. o, dir : repère du robot (mm, q = 0) ; u : direction de référence perpendiculaire (secteurs de d8) ;
# t : plage mesurée ; actuel : place des organes d'aujourd'hui (axe() : réducteur de rayon rg − 3 sur [0, lg], moteur de
# demi-largeur rm − 3 sur [lg, lg + lm]).
LIGNES = {
    'r6': [
        dict(nom='J1', axe=0, o=(0, 0, 160), dir=(0, 0, -1), u=(1, 0, 0), t=(-90, 170), actuel=dict(rg=42, lg=18, rm=30, lm=66),
             note='axe 1, vertical : socle et tourelle (moteur J1 vertical dans le socle, [FANUC-LR] fig. 3.1 (a))'),
        dict(nom='J2', axe=1, o=(0, -40, 330), dir=(0, -1, 0), u=(0, 0, 1), t=(-160, 110), actuel=dict(rg=46, lg=18, rm=32, lm=52),
             note='axe 2 : base J2 (tourelle), moteur coaxial'),
        dict(nom='J3', axe=2, o=(0, -30, 630), dir=(0, -1, 0), u=(1, 0, 0), t=(-140, 100), actuel=dict(rg=38, lg=14, rm=27, lm=40),
             note='axe 3 : réducteur au coude ; le moteur réel est au milieu du bras J2 (ligne J3_moteur)'),
        dict(nom='J3_moteur', axe=2, o=(0, 0, 440), dir=(0, -1, 0), u=(0, 0, 1), t=(-120, 120), segments=('seg2',),
             note='moteur J3 réel : dans le bras J2, ≈ 190 sous l’axe J3 ([FANUC-LR] fig. 3.1 (a), mesuré sur la figure), parallèle à l’axe 3'),
        dict(nom='J4', axe=3, o=(-14, 0, 665), dir=(-1, 0, 0), u=(0, 0, 1), t=(-120, 120), actuel=dict(rg=26, lg=12, rm=22, lm=40),
             note='axe 4 de la CAO (35 au-dessus de l’axe 4 de l’atelier : l’arrière du carter J3 n’est pas abaissé) : moteur J4 à l’arrière du carter J3'),
        dict(nom='J4_avant_bras', axe=3, o=(135, 0, 630), dir=(1, 0, 0), u=(0, 0, 1), t=(-40, 200), segments=('seg4',),
             note='axe 4 de l’atelier dans l’avant-bras (moteurs J5 et J6 côte à côte, réducteur J4 à l’entrée)'),
        dict(nom='J5', axe=4, o=(300, 0, 630), dir=(0, -1, 0), u=(1, 0, 0), t=(-80, 80),
             note='axe 5 réel (y), au poignet : place du réducteur J5 ([FANUC-LR] fig. 3.1 (a) ; NOMENCLATURES § 2.3)'),
        dict(nom='J5_actuel', axe=4, o=(155, 0, 630), dir=(1, 0, 0), u=(0, 0, 1), t=(-30, 140), actuel=dict(rg=22, lg=10, rm=18, lm=40),
             note='place actuelle de l’actionneur J5, couché dans l’avant-bras (faux : réducteur sur l’axe x)'),
        dict(nom='J6', axe=5, o=(332, 0, 630), dir=(1, 0, 0), u=(0, 0, 1), t=(-70, 30), actuel=dict(rg=20, lg=11.4, rm=0, lm=0),
             note='axe 6 : réducteur dans le nez du poignet (actuel : CSF-20 à 0,5 × 0,26)'),
    ],
    'scara': [
        dict(nom='J1', axe=0, o=(0, 0, 380), dir=(0, 0, -1), u=(1, 0, 0), t=(-60, 300), actuel=dict(rg=46, lg=20, rm=36, lm=84),
             note='axe 1, vertical : haut du socle (moteur J1 coaxial, [FANUC-SR] fig. 3.1 (a))'),
        dict(nom='J2', axe=1, o=(250, 0, 382), dir=(0, 0, 1), u=(1, 0, 0), t=(-60, 140), actuel=dict(rg=40, lg=16, rm=30, lm=60),
             note='axe 2, au coude, moteur coaxial'),
        dict(nom='J3_vis', axe=2, o=(450, 0, 407), dir=(0, 0, 1), u=(1, 0, 0), t=(-120, 140), segments=('seg2',),
             note='vis à billes cannelée (écrous de vis et de cannelure), bout du bras J2'),
        dict(nom='J3_moteur', axe=2, o=(358, -26, 407), dir=(0, 0, 1), u=(1, 0, 0), t=(-120, 140), segments=('seg2',),
             note='moteur J3 sur sa plaque (unité J3, [FANUC-SR] p. s-4 fig. 3 (b)) ; place actuelle de mot3'),
        dict(nom='J4_moteur', axe=3, o=(358, 26, 407), dir=(0, 0, 1), u=(1, 0, 0), t=(-120, 140), segments=('seg2',),
             note='moteur J4 ; place actuelle de mot4'),
    ],
    'r3': [
        dict(nom='J1', axe=0, o=(0, 0, 114), dir=(0, 0, -1), u=(1, 0, 0), t=(-60, 120), actuel=dict(rg=34, lg=13, rm=26, lm=56),
             note='axe 1 (SR-3iA à 0,75)'),
        dict(nom='J2', axe=1, o=(170, 0, 140), dir=(0, 0, 1), u=(1, 0, 0), t=(-60, 110), actuel=dict(rg=30, lg=12, rm=22, lm=44),
             note='axe 2'),
        dict(nom='J3', axe=2, o=(248, 0, 175), dir=(0, 0, 1), u=(1, 0, 0), t=(-100, 100), actuel=dict(rg=16, lg=7, rm=13, lm=32),
             note='axe 3 : actionneur dans le bras 2 (place du moteur J4 du SR-3iA)'),
        dict(nom='J3_tige', axe=2, o=(300, 0, 175), dir=(0, 0, 1), u=(1, 0, 0), t=(-110, 80), segments=('seg2',),
             note='axe 3 réel (tige du SR-3iA à 0,75)'),
    ],
}


def robots(chemin=GLB):
    """{robot: (sommets N×3 dans le repère du robot à q = 0, faces M×3, {segment: (début, fin) des faces})} et l'empreinte."""
    j, b = charger(chemin)
    racines = {j['nodes'][i]['name']: j['nodes'][i] for i in j['scenes'][0]['nodes']}
    out, h = {}, hashlib.sha256()
    for nom in PLACES:
        P, F, segs, o = [], [], {}, 0
        for c in racines[nom]['children']:
            n = j['nodes'][c]
            dec = np.array(PLACES[nom].get(n['name'], (0, 0, 0)), float)
            f0 = sum(len(x) for x in F)
            for p in j['meshes'][n['mesh']]['primitives']:
                v = accesseur(j, b, p['attributes']['POSITION']).astype(float)
                ix = accesseur(j, b, p['indices']).astype(np.int64).reshape(-1, 3)
                h.update(v.astype(np.float32).tobytes()); h.update(ix.astype(np.uint32).tobytes())
                P.append(v + dec); F.append(ix + o); o += len(v)
            segs[n['name']] = (f0, sum(len(x) for x in F))
        out[nom] = (np.concatenate(P), np.concatenate(F), segs)
    return out, h.hexdigest()[:16]


def base(d, u):
    d = np.asarray(d, float); d /= np.linalg.norm(d)
    u = np.asarray(u, float); u = u - d * (u @ d); u /= np.linalg.norm(u)
    return d, u, np.cross(d, u)


def sortie_union(intersecteur, normales, origines, directions):
    """Distance où chaque rayon sort de la réunion des volumes fermés de la CAO (-1 : origine hors de tout volume). La CAO est faite
    de solides qui se chevauchent sans être fusionnés (socle du SR-3iA : trois boîtes emboîtées) : la première face touchée peut
    être une face intérieure d'un autre solide. On compte donc, le long du rayon, les entrées (normale contre le rayon) et les
    sorties (normale avec le rayon) : au départ, le rayon est dans (sorties − entrées) solides ; il sort de la réunion quand ce
    compte tombe à 0."""
    loc, ir, it = intersecteur.intersects_location(origines, directions, multiple_hits=True)
    n = len(origines)
    if not len(ir):
        return np.full(n, -1.0)
    dist = np.einsum('ij,ij->i', loc - origines[ir], directions[ir])
    sg = np.sign(np.einsum('ij,ij->i', normales[it], directions[ir])).astype(int)     # +1 sortie, −1 entrée
    o = np.lexsort((dist, ir)); ir, dist, sg = ir[o], dist[o], sg[o]
    total = np.zeros(n, int); np.add.at(total, ir, sg)
    debut = np.searchsorted(ir, np.arange(n))
    cum = np.cumsum(sg); avant = np.where(debut > 0, cum[np.maximum(debut - 1, 0)], 0)
    reste = total[ir] - (cum - avant[ir])                                              # solides encore autour après chaque face
    out = np.full(n, -1.0)
    ok = (reste == 0) & (total[ir] > 0)
    premiers = np.unique(ir[ok], return_index=True)
    out[premiers[0]] = dist[ok][premiers[1]]
    return out


def mesurer(intersecteur, normales, o, d, u, t0, t1, pas=PAS, n=N_DIR):
    """Profil d'une ligne : t, r, d8 (8 × len(t)), couv. Points décalés d'un demi-pas : jamais dans un plan de joint."""
    d, u, v = base(d, u)
    t = np.arange(t0, t1 + 1e-9, pas) + pas / 2
    a = np.arange(n) * 2 * np.pi / n
    D = np.outer(np.cos(a), u) + np.outer(np.sin(a), v)                       # n directions
    O = np.asarray(o, float) + t[:, None] * d                                 # len(t) points
    dist = sortie_union(intersecteur, normales, np.repeat(O, n, axis=0), np.tile(D, (len(t), 1))).reshape(len(t), n)
    dedans = dist >= 0
    dist = np.where(dedans, dist, np.inf)
    secteur = ((a + np.pi / 8) // (np.pi / 4)).astype(int) % 8               # secteur k centré sur l'angle k × 45°
    d8 = np.stack([dist[:, secteur == k].min(1) for k in range(8)])
    return t, dist.min(1), d8, dedans.mean(1)


def cloisons(intersecteur, o, d, t0, t1):
    """Abscisses où la ligne traverse une surface (les deux sens, réunis)."""
    d = np.asarray(d, float) / np.linalg.norm(d)
    depart = np.asarray(o, float) + (t0 - 1) * d
    loc, _, _ = intersecteur.intersects_location(depart[None], d[None], multiple_hits=True)
    ts = sorted(set(round(float((p - np.asarray(o, float)) @ d), 1) for p in loc))
    return [x for x in ts if t0 <= x <= t1]


def enveloppes(t, r, couv, longueurs=LONGUEURS, couv_min=COUV_MIN):
    """Pour chaque L : le cylindre de longueur L, sur la ligne, de plus grand rayon libre, dans la partie enfermée."""
    pas = t[1] - t[0]
    rr = np.where(couv >= couv_min, r, 0.0)
    out = []
    for L in longueurs:
        k = int(round(L / pas))
        if k > len(t):
            continue
        fen = np.lib.stride_tricks.sliding_window_view(rr, k).min(1)
        i = int(np.argmax(fen))
        if fen[i] <= 0:
            continue
        out.append({'L': L, 'r': round(float(fen[i]), 1), 't0': round(float(t[i] - pas / 2), 1)})
    return out


def zone(t, r, a, b):
    m = (t >= a) & (t <= b)
    return round(float(r[m].min()), 1) if m.any() else None


def principal():
    import trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    R, empreinte = robots()
    out = {'format': 'places-libres/1', 'note': 'écrit par outils/modeles/mesurer_places.py ; mm, repère de chaque robot à q = 0',
           'glb_empreinte': empreinte, 'pas': PAS, 'directions': N_DIR, 'couv_min': COUV_MIN, 'robots': {}}
    for nom, lignes in LIGNES.items():
        P, F, segs = R[nom]
        tout = RayMeshIntersector(trimesh.Trimesh(P, F, process=False))
        nt = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        L = []
        for li in lignes:
            if li.get('segments'):
                k = np.concatenate([np.arange(*segs[s]) for s in li['segments']])
                it, nk = RayMeshIntersector(trimesh.Trimesh(P, F[k], process=False)), nt[k]
            else:
                it, nk = tout, nt
            t, r, d8, couv = mesurer(it, nk, li['o'], li['dir'], li['u'], *li['t'])
            e = {k: li[k] for k in ('nom', 'axe', 'o', 'dir', 'u', 'note')}
            e['segments'] = list(li.get('segments') or segs)
            e['enveloppes'] = enveloppes(t, r, couv)
            e['cloisons'] = cloisons(tout, li['o'], li['dir'], *li['t'])
            if li.get('actuel'):
                a = li['actuel']
                e['actuel'] = dict(a, r_reducteur=zone(t, r, 0, a['lg']), r_moteur=zone(t, r, a['lg'], a['lg'] + a['lm']) if a['lm'] else None)
            fin = lambda x: [round(float(v), 1) if np.isfinite(v) else None for v in x]
            e['profil'] = {'t': [round(float(x), 1) for x in t], 'r': fin(r), 'couv': [round(float(c), 2) for c in couv], 'd8': [fin(x) for x in d8]}
            L.append(e)
            s = ', '.join(f"{x['L']}:{x['r']}@{x['t0']}" for x in e['enveloppes'])
            print(f'  {nom:5s} {li["nom"]:14s} {s}')
        out['robots'][nom] = L
    with open(SORTIE, 'w', encoding='utf-8', newline='\n') as f:
        f.write(ecrire_json(out))
    print(SORTIE)


def ecrire_json(d):
    """JSON lisible : une ligne par liste de nombres (profils), le reste indenté."""
    def bloc(x, ind):
        sp = ' ' * ind
        if isinstance(x, dict):
            return '{\n' + ',\n'.join(f'{sp} {json.dumps(k, ensure_ascii=False)}: {bloc(v, ind + 1)}' for k, v in x.items()) + '\n' + sp + '}'
        if isinstance(x, list) and x and all(isinstance(v, (dict, list)) and not (isinstance(v, list) and all(not isinstance(w, (dict, list)) for w in v)) for v in x):
            return '[\n' + ',\n'.join(f'{sp} {bloc(v, ind + 1)}' for v in x) + '\n' + sp + ']'
        return json.dumps(x, ensure_ascii=False, separators=(', ', ': '))
    return bloc(d, 0) + '\n'


if __name__ == '__main__':
    principal()
