"""Cartes de détail des modèles de l'atelier, cuites dans Blender (cuisson_blender.py), puis réindexation des prims.

Pour chaque modèle (robot ou organe), Blender déplie les coordonnées de texture de toutes ses pièces dans un seul atlas (les faces
peu visibles y prennent moins de place) et cuit :
  - une carte de normales qui arrondit les arêtes vives (le maillage de CAO a des arêtes coupées au rasoir : elles ne prennent pas
    la lumière, c'est ce qui fait « image de synthèse ») ;
  - une carte d'occlusion fine (creux, jonctions, pied des vis). L'atelier en tire la poussière des creux, et des deux cartes
    l'usure des arêtes saillantes (src/app/09_scene.js, glbAOInject).
Les coutures du dépliage dédoublent des sommets : chaque prim est réindexée (même ordre des triangles, donc les bornes des pièces
de l'inspecteur ne bougent pas) et reçoit ses coordonnées de texture. Le repère tangent se calcule à l'affichage (dérivées d'écran).

Encodage, pour le poids du fichier :
  - normales : WebP sans perte ; R, G = pente (x / z, y / z) de la normale, B = 1. Le nuanceur renormalise (x, y, 1), ce qui rend la
    normale exacte jusqu'à 45° (au-delà, la pente est bornée) ; le canal B constant ne coûte presque rien ;
  - occlusion : WebP en niveaux de gris, à demi-résolution (le signal est lisse), avec perte.
Le résultat est gardé dans glb_realiste/_cuisson/<modèle>_<empreinte>/ : on ne recuit que si le maillage ou les réglages changent.
Blender : variable d'environnement BLENDER, sinon la version portable la plus récente de %LOCALAPPDATA%/Programs/Blender, sinon le PATH.
"""
import glob
import hashlib
import io
import json
import os
import shutil
import subprocess

import numpy as np

ICI = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ICI, 'glb_realiste', '_cuisson')
SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cuisson_blender.py')

# Réglages par famille (longueurs en mm). texel : taille visée d'un pixel de l'atlas sur la pièce (avant la réduction des faces cachées).
COMMUN = dict(angle=66, marge_ilots=0.003, marge_px=8, ech_biseau=16, ech_ao=16, ech_normales=128, ech_occlusion=256, qualite_occlusion=88)
REGLAGES = {
    'robot': dict(COMMUN, texel=0.55, res_max=2048, rayon_normales=1.1, portee_ao=15.0, par_piece=False),
    # robots du site : la peau peinte seule (« sans » : l'intérieur des coques, vu en écorché, garde son occlusion par sommet) et des îlots serrés, pour au moins
    # 3 pixels par mm. Avec les marges de COMMUN (12 px par îlot en 4096, des milliers de petits îlots), l'atlas du 6 axes n'était rempli qu'à 14 % : 0,85 px/mm.
    'robot_site': dict(COMMUN, marge_ilots=0.0007, marge_px=4, texel=0.25, res_max=4096, rayon_normales=1.1, portee_ao=15.0, par_piece=False, sans=['fonte_brute']),
    'organe': dict(COMMUN, texel=0.12, res_max=2048, rayon_normales=0.3, portee_ao=3.0, par_piece=True),
    # qualité « site » (faire_atelier_glb.py --qualite site) : atlas deux fois plus fin, pour les gros plans de l'inspecteur
    'organe_site': dict(COMMUN, texel=0.06, res_max=4096, rayon_normales=0.3, portee_ao=3.0, par_piece=True),
}


def blender():
    b = os.environ.get('BLENDER')
    if b and os.path.exists(b):
        return b
    L = sorted(glob.glob(os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Programs', 'Blender', 'blender-*', 'blender.exe')))
    if L:
        return L[-1]
    return shutil.which('blender')


def coins_sol(P, sol):
    """Rectangle de sol : z (grand carré autour du modèle) ou (z, x0, x1, y0, y1), comme Occlusion de faire_atelier_glb.py."""
    if np.isscalar(sol):
        c, L = P.mean(0), 4 * np.ptp(P[:, :2], axis=0).max() + 1000
        sol = (sol, c[0] - L, c[0] + L, c[1] - L, c[1] + L)
    zs, x0, x1, y0, y1 = sol
    return np.array([[x0, y0, zs], [x1, y0, zs], [x1, y1, zs], [x0, y1, zs]], np.float32)


def a_cuire(mat, sans=()):
    """sans : matières que la famille laisse hors de l'atlas. Les décalques ont déjà leurs coordonnées (et ne doivent pas faire d'ombre à la peinture qu'ils recouvrent). Une matière
    « sans_atlas » (intérieur d'un capot creux, faire_atelier_glb.py) garde son occlusion par sommet et ne prend pas de place dans l'atlas."""
    return not mat.get('name', '').startswith('decal|') and not mat.get('sans_atlas') and mat.get('name') not in sans


def reindexer(prim, ok, uv, nom):
    """Une prim (pos, nor, ix, mat, extras) et, pour ses triangles valides (ok), les coordonnées uv de chaque coin (k × 3 × 2, v vers
    le haut). Un sommet est dédoublé s'il a plusieurs coordonnées (couture) ; l'ordre des triangles ne change pas. Rend la prim avec
    extras['uv'] (v vers le bas, convention glTF) et la matière marquée de son atlas (« _cuisson »)."""
    pos, nor, ix, mat = prim[:4]
    ex = dict(prim[4]) if len(prim) > 4 else {}
    u = np.zeros((len(ok), 3, 2), np.float32); u[ok] = uv
    L, u = ix.reshape(-1), u.reshape(-1, 2)
    q = np.round(np.clip(u, 0, 1) * 65535).astype(np.int64)
    cle = (L.astype(np.int64) << 34) | (q[:, 0] << 17) | q[:, 1]
    _, prem, inv = np.unique(cle, return_index=True, return_inverse=True)
    vid = L[prem]
    if 'ao' in ex:
        ex['ao'] = np.asarray(ex['ao'])[vid]
    ex.pop('plancher_ao', None)                                    # sert à la cuisson seulement
    ex['uv'] = np.c_[u[prem, 0], 1 - u[prem, 1]].astype(np.float32)
    m = dict(mat); m['_cuisson'] = nom
    dt = np.uint32 if (ix.dtype == np.uint16 and len(vid) > 65535) else ix.dtype
    return pos[vid], nor[vid], inv.reshape(-1).astype(dt), m, ex


def encoder(d, R):
    """Images de Blender → WebP de l'atelier (voir l'en-tête). Cache les WebP encodés à côté des PNG."""
    fn_src, fo_src = os.path.join(d, 'normales.png'), os.path.join(d, 'occlusion.png')
    fn_w, fo_w = os.path.join(d, 'normales.webp'), os.path.join(d, f"occlusion_q{R['qualite_occlusion']}.webp")
    if not R['rayon_normales']:                                    # arêtes déjà modélisées : pente nulle partout, inutile d'y mettre un atlas
        from PIL import Image
        b = io.BytesIO(); Image.new('RGB', (8, 8), (128, 128, 255)).save(b, 'WEBP', lossless=True, method=6, quality=100)
        bn = b.getvalue()
    elif os.path.exists(fn_w) and os.path.getmtime(fn_w) >= os.path.getmtime(fn_src):
        with open(fn_w, 'rb') as fh:
            bn = fh.read()
    else:
        from PIL import Image
        n = np.asarray(Image.open(fn_src).convert('RGB'), np.float32) / 127.5 - 1
        pente = np.clip(n[..., :2] / np.maximum(n[..., 2:3], 0.7071), -1, 1)
        rgb = np.dstack([np.round(pente * 127.5 + 127.5), np.full(n.shape[:2], 255.0)]).astype(np.uint8)
        b = io.BytesIO(); Image.fromarray(rgb).save(b, 'WEBP', lossless=True, method=6, quality=100)
        bn = b.getvalue()
        with open(fn_w, 'wb') as fh:
            fh.write(bn)
    if os.path.exists(fo_w) and os.path.getmtime(fo_w) >= os.path.getmtime(fo_src):
        with open(fo_w, 'rb') as fh:
            bo = fh.read()
    else:
        from PIL import Image
        o = Image.open(fo_src).convert('L')
        o = o.resize((o.width // 2, o.height // 2), Image.LANCZOS)
        c = io.BytesIO(); o.save(c, 'WEBP', quality=R['qualite_occlusion'], method=6)
        bo = c.getvalue()
        with open(fo_w, 'wb') as fh:
            fh.write(bo)
    return {'normales': bn, 'occlusion': bo}


def cuire(nom, groupes, famille, places=None, sol=None, pied='seg0', res_max=None, rayon=None):
    """groupes : {enfant: [prims (pos, nor, ix, mat, extras)]} d'un modèle ; l'occlusion des sommets (extras['ao'], 0 caché … 1 libre)
    sert de visibilité pour l'atlas, extras['plancher_ao'] (facultatif, par sommet) relève l'occlusion cuite. L'occlusion fine ne voit
    que l'unité rigide de chaque surface : le groupe (segment d'un robot) ou, pour un organe que l'inspecteur éclate, la pièce. Le sol
    fait de l'ombre au groupe « pied ». res_max : plafond de l'atlas propre à ce modèle (registre : « atlas_site »), sous celui de la famille.
    rayon : rayon des arêtes arrondies propre à ce modèle (mm ; registre : « rayon_aretes »), à la place de celui de la famille ; 0 : pas
    d'arêtes cuites (petit organe dont les chanfreins sont modélisés), sa carte de normales est une image neutre de 8 px.
    Rend (groupes réindexés, {'normales', 'occlusion'} en WebP), ou (groupes, None) sans Blender."""
    exe = blender()
    if not exe:
        print('  (Blender introuvable : pas de cartes de détail)')
        return groupes, None
    R = dict(REGLAGES[famille])
    if res_max:
        R['res_max'] = min(R['res_max'], int(res_max))
    if rayon is not None:
        R['rayon_normales'] = float(rayon)
    places = {g: np.asarray(v, np.float32) for g, v in (places or {}).items()}
    morceaux, Ps, Ns, Fs, As, Us, Bs, unites, v0 = [], [], [], [], [], [], [], {}, 0
    for enf, prims in groupes.items():
        for i, p in enumerate(prims):
            if not a_cuire(p[3], R.get('sans', ())):
                continue
            ix = p[2].reshape(-1, 3)
            ok = (ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])       # triangles dégénérés : Blender les refuse
            Ps.append(p[0].astype(np.float32) + places.get(enf, 0)); Ns.append(p[1].astype(np.float32)); Fs.append(ix[ok] + v0)
            ex = p[4] if len(p) > 4 else {}
            As.append(np.asarray(ex.get('ao', np.ones(len(p[0]))), np.float32))
            Bs.append(np.asarray(ex.get('plancher_ao', np.zeros(len(p[0]))), np.float32))
            cle = (enf, ex.get('piece')) if R['par_piece'] else (enf, None)
            Us.append(np.full(len(p[0]), unites.setdefault(cle, len(unites)), np.int32))
            morceaux.append((enf, i, ok))
            v0 += len(p[0])
    if not morceaux:
        return groupes, None
    P, N, F, A = np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Fs).astype(np.int32), np.concatenate(As)
    U, B = np.concatenate(Us), np.concatenate(Bs)
    tableaux = dict(P=P, N=N, F=F, A=A, U=U, **({'B': B} if B.any() else {}))
    aire = 0.5 * np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1).sum()
    cote = np.sqrt(aire / 0.62) / R['texel']                       # l'atlas rangé est rempli à ≈ 62 %
    R['resolution'] = int(min(R['res_max'], max(512, 2 ** int(np.ceil(np.log2(max(cote, 1.0)))))))
    if sol is not None:
        tableaux['sol'] = coins_sol(P, sol).astype(np.float32)
        tableaux['sol_u'] = np.int32(next((i for (g, _), i in unites.items() if g == pied), 0))

    h = hashlib.sha1()
    for k in sorted(tableaux):
        h.update(k.encode()); h.update(np.ascontiguousarray(tableaux[k]).tobytes())
    with open(SCRIPT, 'rb') as fh:
        h.update(json.dumps(R, sort_keys=True).encode()); h.update(fh.read())
    d = os.path.join(CACHE, f'{nom}_{h.hexdigest()[:12]}')
    if not os.path.exists(os.path.join(d, 'uv.npz')):
        os.makedirs(d, exist_ok=True)
        np.savez(os.path.join(d, 'maillage.npz'), **tableaux)
        with open(os.path.join(d, 'reglages.json'), 'w', encoding='utf-8') as fh:
            json.dump(R, fh, indent=1)
        print(f'  cuisson de « {nom} » dans Blender : {len(F)} triangles, atlas {R["resolution"]} px ({aire / 1e6:.2f} m²)...')
        r = subprocess.run([exe, '-b', '--factory-startup', '-P', SCRIPT, '--', os.path.join(d, 'maillage.npz'), d,
                            os.path.join(d, 'reglages.json')], capture_output=True, text=True, encoding='utf-8', errors='replace')
        with open(os.path.join(d, 'blender.log'), 'w', encoding='utf-8') as fh:
            fh.write(r.stdout + r.stderr)
        if r.returncode or not os.path.exists(os.path.join(d, 'uv.npz')):
            print(r.stdout[-3000:], r.stderr[-3000:])
            raise RuntimeError(f'cuisson de {nom} : Blender a échoué (voir {d}/blender.log)')
        os.remove(os.path.join(d, 'maillage.npz'))
        lignes_c = [l for l in r.stdout.splitlines() if l.startswith('[cuisson')]
        if lignes_c:
            print('   ', lignes_c[-1])
    with np.load(os.path.join(d, 'uv.npz')) as z:
        uv = z['uv'].reshape(-1, 3, 2)

    out = {enf: list(prims) for enf, prims in groupes.items()}
    f0, n0, n1 = 0, 0, 0
    for enf, i, ok in morceaux:
        k = int(ok.sum())
        out[enf][i] = reindexer(out[enf][i], ok, uv[f0:f0 + k], nom)
        f0 += k; n0 += len(groupes[enf][i][0]); n1 += len(out[enf][i][0])
    print(f'    « {nom} » : {n0} -> {n1} sommets (coutures du dépliage), atlas {R["resolution"]} px')
    return out, encoder(d, R)
