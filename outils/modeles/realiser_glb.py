"""Rend les robots GLB « réalistes » : glb/... -> glb_realiste/... (mêmes nœuds, mêmes noms, mêmes .joints.json).

Ce que les GLB d'origine n'avaient pas, et que ce script ajoute :
  1. des normales lissées avec arêtes vives (angle de pli), au lieu des facettes plates recalculées par three.js ;
  2. des sommets soudés (fichiers 2 à 3 fois plus légers) ;
  3. de vrais matériaux PBR par pièce, au lieu d'un gris unique par segment :
     - UR5e : couleurs d'origine reprises triangle par triangle des maillages officiels (ur_description, .dae) ;
     - autres : livrée du constructeur (LIVREES ci-dessous), par segment et par composante connexe
       (composantes classées de la plus grande à la plus petite : rang 0 = carter principal).

Usage (depuis « fichier 3D robot ») :
  py -3.12 outils/modeles/realiser_glb.py                 # tous les robots de LIVREES
  py -3.12 outils/modeles/realiser_glb.py kr6 lrmate      # quelques-uns
  py -3.12 outils/modeles/realiser_glb.py --composantes kr6   # GLB de contrôle : une couleur par composante (glb_realiste/_controle/)
"""
import copy, json, os, shutil, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glbio

ICI = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))           # racine du projet
SRC, DST = os.path.join(ICI, 'glb'), os.path.join(ICI, 'glb_realiste')
DAE_UR = os.path.join(ICI, 'sources', 'ur5e_visual')   # maillages officiels UR (BSD-3), voir sources/LISEZMOI.md

# ---------------------------------------------------------------------------
# Matériaux (couleurs en sRGB, converties en linéaire à l'écriture : glTF stocke du linéaire)
# Aluminium : métal « satiné » (m ≈ 0,6-0,7) ; un métal pur ne renvoie que le studio, sombre, et paraît gris foncé
# cc = vernis (KHR_materials_clearcoat), pour les peintures
# ---------------------------------------------------------------------------
MATERIAUX = {
    'jaune_fanuc':    dict(c='#F2C300', m=0.0, r=0.38, cc=0.55, ccr=0.18),
    'orange_kuka':    dict(c='#F26A00', m=0.0, r=0.36, cc=0.6, ccr=0.16),
    'blanc_peint':    dict(c='#E9EAE6', m=0.0, r=0.40, cc=0.5, ccr=0.2),
    'gris_motoman':   dict(c='#D8DBDD', m=0.0, r=0.42, cc=0.45, ccr=0.22),
    'bleu_motoman':   dict(c='#1F4E9C', m=0.0, r=0.38, cc=0.55, ccr=0.18),
    'noir_moteur':    dict(c='#1B1C1E', m=0.25, r=0.48, cc=0.2, ccr=0.35),
    'noir_mat':       dict(c='#141516', m=0.0, r=0.75),
    'gris_fonte':     dict(c='#4A4D52', m=0.35, r=0.5),
    'alu_usine':      dict(c='#D0D3D7', m=0.7, r=0.3),
    'alu_anodise':    dict(c='#B9BEC4', m=0.6, r=0.38),
    'acier':          dict(c='#C4C8CC', m=0.85, r=0.22),
    'caoutchouc':     dict(c='#202123', m=0.0, r=0.85),
    # UR (couleurs des .dae officiels)
    'ur_bleu':        dict(c='#7DADCC', m=0.0, r=0.42, cc=0.35, ccr=0.25),
    'ur_gris_artic':  dict(c='#474747', m=0.2, r=0.45),
    'ur_noir':        dict(c='#090909', m=0.0, r=0.6),
    'ur_gris_tube':   dict(c='#D4D7DB', m=0.55, r=0.33),
    # Delta (pièces imprimées / profilés)
    'pla_blanc':      dict(c='#E8E6E0', m=0.0, r=0.62),
    'pla_gris':       dict(c='#5B5E63', m=0.0, r=0.6),
    'carbone':        dict(c='#1A1B1D', m=0.3, r=0.32, cc=0.8, ccr=0.08),
    'bleu_anodise':   dict(c='#2F5FB3', m=0.85, r=0.33),
}
UR_DAE = {'JointGrey': 'ur_gris_artic', 'Black': 'ur_noir', 'URBlue': 'ur_bleu', 'LinkGrey': 'ur_gris_tube'}

# ---------------------------------------------------------------------------
# Livrées : segment -> matériau par défaut, et exceptions par rang de composante connexe.
# Clé de segment = nom du nœud lien (sans « __visualN »). '*' = tous les segments.
# ---------------------------------------------------------------------------
LIVREES = {
    # KUKA KR 6 R900-2 (KR AGILUS) : tout orange ; boîtier de connexion arrière (rang 0 du socle) noir ; bride gris foncé
    'kr6': dict(src='robots_articules/6axes/kuka_kr6-r900-2.glb', segments={
        '*': 'orange_kuka',
        'base_link': {'*': 'acier', 0: 'noir_moteur', 1: 'orange_kuka'},
        'link_6': 'gris_fonte'}),
    # FANUC LR Mate 200iD : jaune FANUC (photo constructeur), bride noire, petites pièces (vis) en acier
    'lrmate': dict(src='robots_articules/6axes/fanuc_lrmate200id.glb', segments={
        '*': 'jaune_fanuc', 'J4_link': {'*': 'acier', 0: 'jaune_fanuc'}, 'J5_link': {'*': 'acier', 0: 'jaune_fanuc'},
        'J6_link': 'noir_moteur'}),
    # FANUC SR-3iA : corps jaune, gaine de câbles annelée noire, couvercles et joints sombres, axe 3 (vis cannelée) acier
    'sr3ia': dict(src='robots_articules/scara/fanuc_sr-3ia.glb', segments={
        '*': 'jaune_fanuc',
        'base_link': {'*': 'acier', 0: 'caoutchouc', 1: 'jaune_fanuc', 2: 'noir_mat', 3: 'gris_fonte', 4: 'jaune_fanuc', 5: 'jaune_fanuc', 6: 'jaune_fanuc'},
        'J1_link': {'*': 'acier', 0: 'jaune_fanuc', 1: 'caoutchouc', 2: 'noir_mat', 3: 'gris_fonte'},
        'J2_link': {'*': 'acier', 0: 'jaune_fanuc', 1: 'jaune_fanuc', 2: 'noir_mat'},
        'J3_link': 'acier', 'J4_link': 'noir_moteur'}),
    'sia10d': dict(src='robots_urdf/7axes_redondant/motoman_sia10d.glb', segments={
        '*': 'gris_motoman', 'base_link': 'bleu_motoman', 'link_t': 'alu_usine'}),
    'ur5e': dict(src='robots_articules/6axes/universal_robots_ur5e.glb', dae=DAE_UR, segments={'*': 'ur_gris_tube'}),
    'korbinian': dict(src='robots_urdf/delta/delta_korbinian1.glb', segments={'*': 'alu_anodise'},
                      src_mat={0: 'noir_moteur', 1: 'alu_anodise', 2: 'bleu_anodise'}),
    'autorobo': dict(src='robots_urdf/delta/delta_autoroboculture.glb', segments={'*': 'pla_gris'}),
}
# Organes de l'écorché (déjà peints par interieurs_proceduraux.py, Blender ou faire_composant.py) : seulement la géométrie. Liste : le registre
# outils/modeles/organes_atelier.json (integrer_composant.py y inscrit les composants réels)
# « normales_faces » du registre : normales pondérées par l'aire des faces (grands plats sans dégradé au bord des congés)
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'organes_atelier.json'), encoding='utf-8') as _r:
    _ORGANES = {k: (e['fichier'][:-len('.glb')], bool(e.get('normales_faces'))) for k, e in json.load(_r)['organes'].items()}
for _k, (_f, _nf) in _ORGANES.items():
    LIVREES[_k] = dict(src=f'interieurs/proceduraux/{_f}.glb', garder=True, segments={}, normales_faces=_nf)
    # qualité « site » (faire_organes_blender.py --site) : version plus fine, lue par faire_atelier_glb.py --qualite site
    if os.path.isfile(os.path.join(SRC, 'interieurs', 'proceduraux_site', _f + '.glb')):
        LIVREES[_k + '_site'] = dict(src=f'interieurs/proceduraux_site/{_f}.glb', garder=True, segments={}, normales_faces=_nf)
UR_LIENS = {'base_link_inertia': 'base', 'shoulder_link': 'shoulder', 'upper_arm_link': 'upperarm', 'forearm_link': 'forearm',
            'wrist_1_link': 'wrist1', 'wrist_2_link': 'wrist2', 'wrist_3_link': 'wrist3'}


def srgb_lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# ---------------------------------------------------------------------------
# Géométrie
# ---------------------------------------------------------------------------
def souder(tri, eps=2e-6):
    """tri (n,3,3) -> sommets uniques (V,3), faces (n,3)."""
    cle = np.round(tri.reshape(-1, 3) / eps).astype(np.int64)
    _, premier, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True)
    return tri.reshape(-1, 3)[premier], inv.ravel().reshape(-1, 3)


def composantes(F, nv):
    """Étiquette de composante connexe par face (propagation du minimum)."""
    lab = np.arange(nv)
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    while True:
        m = np.minimum(lab[e[:, 0]], lab[e[:, 1]])
        old = lab.copy()
        np.minimum.at(lab, e[:, 0], m); np.minimum.at(lab, e[:, 1], m)
        lab = lab[lab]
        if (lab == old).all():
            break
    return lab[F[:, 0]]


def aires_des_faces(P, F, fn, ln):
    """Aire de la face plane (triangles voisins et coplanaires) à laquelle appartient chaque triangle."""
    aretes = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1); qui = np.tile(np.arange(len(F)), 3)
    ordre = np.lexsort((aretes[:, 1], aretes[:, 0])); a, q = aretes[ordre], qui[ordre]
    i = np.flatnonzero((a[1:] == a[:-1]).all(1)); g, d = q[i], q[i + 1]
    plan = np.einsum('ij,ij->i', fn[g], fn[d]) > 1 - 1e-6; g, d = g[plan], d[plan]
    lab = composantes_union(len(F), g, d)
    return np.bincount(lab, weights=ln / 2, minlength=len(F))[lab]


def nappes(F, fn, angle):
    """Étiquette de nappe par coin de triangle : autour d'un sommet, deux triangles voisins sont de la même nappe si l'arête qu'ils partagent
    plie de moins de `angle` degrés. Une bille à 12 côtés n'a ainsi qu'une normale par sommet, au lieu de quatre."""
    n = len(F); t = np.arange(n)
    aretes = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); qui = np.tile(t, 3)
    coin = np.concatenate([np.stack([3 * t + k, 3 * t + (k + 1) % 3], 1) for k in range(3)])         # coins aux deux bouts de l'arête
    inv = aretes[:, 0] > aretes[:, 1]; aretes[inv] = aretes[inv][:, ::-1]; coin[inv] = coin[inv][:, ::-1]
    ordre = np.lexsort((aretes[:, 1], aretes[:, 0])); a, q, c = aretes[ordre], qui[ordre], coin[ordre]
    i = np.flatnonzero((a[1:] == a[:-1]).all(1)); i = i[np.einsum('ij,ij->i', fn[q[i]], fn[q[i + 1]]) >= np.cos(np.radians(angle))]
    return composantes_union(3 * n, c[i].ravel(), c[i + 1].ravel())


def composantes_union(n, g, d):
    """Étiquette (le plus petit indice) de chaque élément, les couples (g, d) étant réunis."""
    lab = np.arange(n)
    while True:
        m = np.minimum(lab[g], lab[d]); old = lab.copy()
        np.minimum.at(lab, g, m); np.minimum.at(lab, d, m)
        lab = lab[lab]
        if (lab == old).all():
            return lab


def normales_pli(V, F, angle=32.0, faces=False):
    """Normale par coin (n,3,3) : moyenne, pondérée par l'angle au sommet, des faces voisines
    dont la normale s'écarte de moins de `angle` degrés de celle de la face du coin.
    faces : moyenne par nappe (pli de moins de 37° d'une face à la suivante), pondérée aussi par l'aire de la face plane entière :
    un grand plat garde sa normale jusqu'au bord de son congé."""
    P = V[F]                                            # (n,3,3)
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    ln = np.linalg.norm(fn, axis=1); ok = ln > 1e-14
    fn[ok] /= ln[ok, None]; fn[~ok] = 0
    # angle de chaque coin
    ang = np.zeros(F.shape)
    for k in range(3):
        a = P[:, (k + 1) % 3] - P[:, k]; b = P[:, (k + 2) % 3] - P[:, k]
        na, nb = np.linalg.norm(a, axis=1), np.linalg.norm(b, axis=1)
        cs = np.einsum('ij,ij->i', a, b) / np.maximum(na * nb, 1e-20)
        ang[:, k] = np.arccos(np.clip(cs, -1, 1))
    if faces:
        ang *= aires_des_faces(P, F, fn, ln)[:, None]
        lab = nappes(F, fn, 37.0); poids = np.repeat(fn, 3, 0) * ang.ravel()[:, None]
        acc = np.stack([np.bincount(lab, weights=poids[:, k], minlength=F.size) for k in range(3)], 1)[lab]
        l = np.linalg.norm(acc, axis=1); bon = l > 0
        acc[bon] /= l[bon, None]; acc[~bon] = np.repeat(fn, 3, 0)[~bon]
        return acc.reshape(-1, 3, 3), fn
    nc = F.size
    cv = F.ravel(); cf = np.repeat(np.arange(len(F)), 3); ca = ang.ravel()
    ordre = np.argsort(cv, kind='stable'); vs = cv[ordre]
    debut = np.searchsorted(vs, vs, side='left'); fin = np.searchsorted(vs, vs, side='right'); k = fin - debut
    cosmin = np.cos(np.radians(angle))
    acc = np.zeros((nc, 3))
    bloc = 4_000_000
    # parcours par morceaux de coins (triés) pour borner la mémoire
    i0 = 0
    while i0 < nc:
        cum = np.cumsum(k[i0:]); i1 = i0 + max(1, int(np.searchsorted(cum, bloc)))
        idx = np.arange(i0, min(i1, nc)); kk = k[idx]
        ii = np.repeat(idx, kk)
        jj = np.repeat(debut[idx], kk) + (np.arange(kk.sum()) - np.repeat(np.cumsum(kk) - kk, kk))
        fi, fj = cf[ordre[ii]], cf[ordre[jj]]
        garde = np.einsum('ij,ij->i', fn[fi], fn[fj]) >= cosmin
        contrib = fn[fj] * ca[ordre[jj]][:, None] * garde[:, None]
        np.add.at(acc, ordre[ii], contrib)
        i0 = min(i1, nc)
    l = np.linalg.norm(acc, axis=1); bon = l > 1e-12
    acc[bon] /= l[bon, None]
    acc[~bon] = fn[cf[~bon]]
    return acc.reshape(-1, 3, 3), fn


def indexer(Vpos, F, N):
    """Sommets uniques (position soudée, normale quantifiée) -> positions, normales, indices."""
    cv = F.ravel(); n = N.reshape(-1, 3)
    cle = np.concatenate([cv[:, None], np.round(n * 2000).astype(np.int64)], axis=1)
    _, premier, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True)
    pos = Vpos[cv[premier]].astype(np.float32)
    nor = n[premier]; nor = (nor / np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-12)).astype(np.float32)
    return pos, nor, inv.ravel().astype(np.uint32)


# ---------------------------------------------------------------------------
def triangles_prim(j, b, pr):
    P = glbio.accesseur(j, b, pr['attributes']['POSITION']).astype(np.float64)
    I = glbio.accesseur(j, b, pr['indices']).astype(np.int64) if 'indices' in pr else np.arange(len(P))
    return P[I.reshape(-1, 3)]


def realiser(cle, controle=False):
    cfg = LIVREES[cle]
    src = os.path.join(SRC, cfg['src'])
    j, b = glbio.charger(src)
    palette = ['#E6194B', '#3CB44B', '#4363D8', '#F58231', '#911EB4', '#46F0F0', '#F032E6', '#BCF60C', '#FABEBE', '#008080',
               '#E6BEFF', '#9A6324', '#FFFAC8', '#800000', '#AAFFC3', '#808000', '#000075', '#808080']
    mats_utilises, nouveaux_meshes, rapport = {}, [], []
    proprio = {}
    for ni, nd in enumerate(j['nodes']):
        if 'mesh' in nd: proprio.setdefault(nd['mesh'], []).append(ni)
    j_src = copy.deepcopy(j)
    nouv = glbio.Ecrivain(j)   # vide bufferViews/accessors : on réécrit tout (le binaire d'origine reste lisible via b)

    def mat_index(nom):
        if nom not in mats_utilises:
            mats_utilises[nom] = len(mats_utilises)
        return mats_utilises[nom]

    for mi, me in enumerate(j_src['meshes']):
        noms_noeuds = [j['nodes'][ni].get('name', '') for ni in proprio.get(mi, [])]
        lien = noms_noeuds[0].split('__visual')[0] if noms_noeuds else f'mesh{mi}'
        # triangles + matériau par triangle
        tri_l, mat_l = [], []
        if cfg.get('dae') and lien in UR_LIENS:
            import dae
            par_mat, _ = dae.lire(os.path.join(cfg['dae'], UR_LIENS[lien] + '.dae'))
            ref = np.concatenate([triangles_prim(j_src, b, pr) for pr in me['primitives']]).reshape(-1, 3)
            for nom, t in par_mat.items():
                tri_l.append(t); mat_l += [UR_DAE.get(nom, 'ur_gris_tube')] * len(t)
            tout = np.concatenate(tri_l).reshape(-1, 3)
            ecart = np.abs(tout.min(0) - ref.min(0)).max() + np.abs(tout.max(0) - ref.max(0)).max()
            assert ecart < 1e-4, f'{lien} : le .dae ne tombe pas sur le GLB (écart {ecart})'
        else:
            for pr in me['primitives']:
                t = triangles_prim(j_src, b, pr); tri_l.append(t)
                mi_src = pr.get('material', -1)
                if cfg.get('garder'):            # organes : on garde leurs matériaux, on ne refait que la géométrie
                    mat_l += [('src', mi_src)] * len(t)
                elif 'src_mat' in cfg:           # matériau d'origine -> matériau réaliste
                    mat_l += [cfg['src_mat'].get(mi_src, cfg['segments'].get('*'))] * len(t)
        tri = np.concatenate(tri_l)
        V, F = souder(tri)
        # écarte les triangles dégénérés (deux sommets soudés ensemble)
        bon = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
        F = F[bon]
        comp = composantes(F, len(V))
        u, cnt = np.unique(comp, return_counts=True)
        rang_de = {c: r for r, c in enumerate(u[np.argsort(-cnt, kind='stable')])}
        rang = np.array([rang_de[c] for c in comp])
        if mat_l:
            mats = np.empty(len(mat_l), dtype=object); mats[:] = mat_l; mats = mats[bon]
        else:
            seg = cfg['segments'].get(lien, cfg['segments'].get('*'))
            if isinstance(seg, dict):
                defaut = seg.get('*', cfg['segments'].get('*'))
                mats = np.array([seg.get(int(r), defaut) for r in rang], dtype=object)
            else:
                mats = np.array([seg] * len(F), dtype=object)
        if controle:
            mats = np.array([f'c{min(r, len(palette) - 1)}' for r in rang], dtype=object)
        N, _ = normales_pli(V, F, faces=bool(cfg.get('normales_faces')))
        prims = []
        for nom in dict.fromkeys(mats.tolist()):
            sel = np.array([m == nom for m in mats], bool)
            pos, nor, idx = indexer(V, F[sel], N[sel])
            prims.append({'attributes': {'POSITION': nouv.ajouter(pos, 34962, True), 'NORMAL': nouv.ajouter(nor, 34962)},
                          'indices': nouv.ajouter(idx, 34963), 'material': mat_index(nom)})
        nouveaux_meshes.append({'name': lien, 'primitives': prims})
        rapport.append((lien, len(F), len(u), sorted(cnt.tolist(), reverse=True)[:8], sorted(set(map(str, mats.tolist())))))
    j['meshes'] = nouveaux_meshes
    mats_json, ext = [], False
    for nom in mats_utilises:
        if isinstance(nom, tuple):
            mats_json.append(j_src['materials'][nom[1]] if nom[1] >= 0 else {'name': 'defaut'}); continue
        if controle:
            r = int(nom[1:]); col = srgb_lin(palette[r]); d = dict(m=0, r=0.6)
        else:
            d = MATERIAUX[nom]; col = srgb_lin(d['c'])
        m = {'name': nom, 'pbrMetallicRoughness': {'baseColorFactor': [*map(float, col), 1.0], 'metallicFactor': d['m'], 'roughnessFactor': d['r']}}
        if d.get('cc'):
            m['extensions'] = {'KHR_materials_clearcoat': {'clearcoatFactor': d['cc'], 'clearcoatRoughnessFactor': d.get('ccr', 0.2)}}; ext = True
        mats_json.append(m)
    j['materials'] = mats_json
    if ext:
        j['extensionsUsed'] = sorted(set(j.get('extensionsUsed', [])) | {'KHR_materials_clearcoat'})
    for k in ('textures', 'images', 'samplers'):
        j.pop(k, None)
    out_rel = cfg['src'] if not controle else os.path.join('_controle', os.path.basename(cfg['src']))
    out = os.path.join(DST, out_rel)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    nouv.ecrire(out)
    js = src[:-4] + '.joints.json'
    if os.path.isfile(js) and not controle:
        shutil.copy(js, out[:-4] + '.joints.json')
    print(f'{cle}: {os.path.getsize(src)/1e6:.2f} Mo -> {os.path.getsize(out)/1e6:.2f} Mo  {out}')
    for l in rapport:
        print('   ', l[0], 'tri', l[1], 'composantes', l[2], l[3], l[4])
    return out


if __name__ == '__main__':
    args = sys.argv[1:]
    controle = '--composantes' in args
    cles = [a for a in args if not a.startswith('--')] or list(LIVREES)
    for c in cles:
        realiser(c, controle)
