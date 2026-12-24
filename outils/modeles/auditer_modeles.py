"""Audit chiffré de tous les GLB de glb/, glb_realiste/ et glb_atelier/ : géométrie, matières, textures, licence.
Écrit glb/audit.json (non versionné) après CHAQUE fichier (reprise après coupure), puis refait l'annexe chiffrée de
docs/AUDIT_MODELES_3D.md entre ses deux repères. Un seul modèle en mémoire à la fois. Ne modifie aucun modèle.

Mesures :
  - aretes_vives_pct : part des arêtes (entre deux triangles) pliées d'au moins 60° : angle droit sans chanfrein ;
  - courbes_non_lissees_pct : parmi les arêtes pliées de 1 à 30° (surfaces courbes), part où les normales sont dédoublées
    (ou absentes) : on y verra des facettes ;
  - tri_par_m2 : triangles / surface, après correction de l'unité probable (heuristique sur la plus grande dimension).

Usage : outils/.venv/Scripts/python.exe outils/modeles/auditer_modeles.py [--refaire]     (il ne faut que numpy)"""
import collections, glob, json, os, re, struct, sys
import numpy as np
from glbio import COMPACT, decompacter

ICI = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))           # racine du projet
DOSSIERS = ('glb', 'glb_realiste', 'glb_atelier')
VERSION = 3                                                          # à augmenter quand une mesure change : tout est refait
DEBUT, FIN = '<!-- annexe:debut (écrite par outils/modeles/auditer_modeles.py) -->', '<!-- annexe:fin -->'

_DT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
_NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


# ----- lecture -----
def texte(f):
    """Contenu d'un fichier texte UTF-8, fichier refermé aussitôt."""
    with open(f, encoding='utf-8') as h:
        return h.read()


def accesseur(j, b, i):
    """Comme glbio.accesseur, plus les entiers signés et normalisés (KHR_mesh_quantization des modèles d'atelier)."""
    a = j['accessors'][i]
    if 'sparse' in a or 'bufferView' not in a:
        raise ValueError('accesseur creux ou sans données : non géré')
    bv = j['bufferViews'][a['bufferView']]
    dt, nc = np.dtype(_DT[a['componentType']]), _NC[a['type']]
    o, taille = bv.get('byteOffset', 0) + a.get('byteOffset', 0), dt.itemsize * nc
    pas = bv.get('byteStride') or taille
    n = a['count']
    brut = np.frombuffer(b, np.uint8, (n - 1) * pas + taille if n else 0, o)
    if pas != taille and n:
        brut = brut[(np.arange(n)[:, None] * pas + np.arange(taille)).ravel()]
    arr = np.frombuffer(brut.tobytes(), dt).reshape(n, nc)
    if a.get('normalized'):
        arr = np.maximum(arr / np.iinfo(dt).max, -1.0)
    return arr


def matrice(n):
    if 'matrix' in n:
        return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    M = np.eye(4)
    M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                          [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                          [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1]))
    M[:3, 3] = n.get('translation', [0, 0, 0])
    return M


def instances(j):
    """[(nom de la racine, index de maillage, matrice monde)] de la scène. Un nœud qui est son propre ancêtre (cycle,
    interdit par glTF) lève ValueError au lieu de faire tourner le parcours sans fin."""
    noeuds = j.get('nodes', [])
    scenes = j.get('scenes') or [{'nodes': list(range(len(noeuds)))}]
    out, pile = [], [(r, np.eye(4), noeuds[r].get('name', f'n{r}'), frozenset())
                     for r in scenes[j.get('scene', 0)].get('nodes', [])]
    while pile:
        i, P, racine, ancetres = pile.pop()
        if i in ancetres:
            raise ValueError(f'nœud {i} parmi ses propres ancêtres : hiérarchie cyclique')
        n = noeuds[i]
        W = P @ matrice(n)
        if 'mesh' in n:
            out.append((racine, n['mesh'], W))
        ancetres = ancetres | {i}
        pile += [(c, W, racine, ancetres) for c in n.get('children', [])]
    return out


def hors_norme(chemin):
    """Constantes NaN / Infinity dans le JSON du GLB : Python les accepte, JSON.parse (donc les navigateurs) les refuse."""
    vues = []
    with open(chemin, 'rb') as h:
        n = struct.unpack('<I', h.read(16)[12:])[0]
        h.read(4)
        json.loads(h.read(n), parse_constant=lambda c: vues.append(c) or 0)
    return sorted(set(vues))


# ----- mesures -----
def aretes(P, F, N):
    """(arêtes partagées, dont vives ≥ 60°, arêtes de courbure 1-30°, dont non lissées). Sommets soudés par position."""
    if not len(F):
        return np.zeros(4, np.int64)
    pas = max(float(np.ptp(P, axis=0).max()), 1e-12) * 1e-6
    _, w = np.unique(np.round((P - P.min(0)) / pas).astype(np.int64), axis=0, return_inverse=True)
    w = w.ravel()
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    ln = np.linalg.norm(fn, axis=1)
    G = w[F]
    bon = (ln > 0) & (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 2] != G[:, 0])
    F, G, fn = F[bon], G[bon], fn[bon] / ln[bon, None]
    if not len(F):
        return np.zeros(4, np.int64)
    a, b = F.ravel(), F[:, [1, 2, 0]].ravel()                      # demi-arêtes (sommets d'origine)
    inverse = w[a] > w[b]
    a, b = np.where(inverse, b, a), np.where(inverse, a, b)        # a : bout de plus petit numéro soudé
    cle = w[a] * (int(w.max()) + 1) + w[b]
    ordre = np.argsort(cle, kind='stable')
    _, deb, nb = np.unique(cle[ordre], return_index=True, return_counts=True)
    deux = deb[nb == 2]
    h1, h2 = ordre[deux], ordre[deux + 1]                          # le triangle d'une demi-arête h est h // 3
    ang = np.degrees(np.arccos(np.clip((fn[h1 // 3] * fn[h2 // 3]).sum(1), -1, 1)))
    courbe = (ang > 1) & (ang < 30)
    if N is None:
        dur = courbe
    else:
        u = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
        seuil = np.cos(np.radians(3))                              # 3° : au-delà du bruit des normales sur int8
        dur = courbe & (((u[a[h1]] * u[a[h2]]).sum(1) < seuil) | ((u[b[h1]] * u[b[h2]]).sum(1) < seuil))
    return np.array([len(h1), int((ang >= 59.9).sum()), int(courbe.sum()), int(dur.sum())], np.int64)


def triangles(idx, mode):
    """Liste de triangles (n, 3) d'une primitive glTF : 4 liste, 5 bande, 6 éventail. Dans une bande, un triangle sur
    deux est retourné pour garder la même orientation que ses voisins (spécification glTF 2.0, § 3.7.2.1)."""
    k = np.arange(max(len(idx) - 2, 0))
    if mode == 5:
        impair = (k % 2).astype(bool)
        return np.stack([idx[np.where(impair, k + 1, k)], idx[np.where(impair, k, k + 1)], idx[k + 2]], 1)
    if mode == 6:
        return np.stack([np.full(len(k), idx[0] if len(idx) else 0), idx[k + 1], idx[k + 2]], 1)
    return idx[:len(idx) // 3 * 3].reshape(-1, 3)


def pct(n, d):
    return round(100.0 * float(n) / float(d), 1) if d else 0.0


def taille_image(d):
    """(largeur, hauteur) lue dans l'en-tête PNG, JPEG ou WebP ; None si le format est inconnu."""
    if d[:8] == b'\x89PNG\r\n\x1a\n' and len(d) >= 24:
        return struct.unpack('>II', d[16:24])
    if d[:2] == b'\xff\xd8':
        o, L = 2, len(d)
        while o + 2 <= L:
            while o < L and d[o] == 0xFF:
                o += 1
            if o >= L:
                break
            m = d[o]; o += 1
            if m == 0xD9 or m == 0xDA:
                break
            if 0xD0 <= m <= 0xD8 or m == 0x01:
                continue
            if o + 2 > L:
                break
            n = struct.unpack('>H', d[o:o + 2])[0]
            if 0xC0 <= m <= 0xCF and m not in (0xC4, 0xC8, 0xCC) and n >= 7 and o + 7 <= L:
                h, w = struct.unpack('>HH', d[o + 3:o + 7])
                return w, h
            if n < 2 or o + n > L:
                break
            o += n
    if d[:4] == b'RIFF' and d[8:12] == b'WEBP' and len(d) >= 30:
        if d[12:16] == b'VP8X':
            return 1 + int.from_bytes(d[24:27], 'little'), 1 + int.from_bytes(d[27:30], 'little')
        if d[12:16] == b'VP8 ':
            return tuple(v & 0x3FFF for v in struct.unpack('<HH', d[26:30]))
        if d[12:16] == b'VP8L':
            v = int.from_bytes(d[21:25], 'little')
            return 1 + (v & 0x3FFF), 1 + ((v >> 14) & 0x3FFF)
    return None


def matieres(j, b):
    tex = dict.fromkeys(('couleur', 'normale', 'rugosite_metal', 'occlusion', 'emission'), 0)
    pbr, vernis, sg = [], 0, 0
    for m in j.get('materials', []):
        p, ext = m.get('pbrMetallicRoughness', {}), m.get('extensions', {})
        s = ext.get('KHR_materials_pbrSpecularGlossiness')
        sg += s is not None
        vernis += 'KHR_materials_clearcoat' in ext
        tex['couleur'] += 'baseColorTexture' in p or bool(s and 'diffuseTexture' in s)
        tex['normale'] += 'normalTexture' in m
        tex['rugosite_metal'] += 'metallicRoughnessTexture' in p or bool(s and 'specularGlossinessTexture' in s)
        tex['occlusion'] += 'occlusionTexture' in m
        tex['emission'] += 'emissiveTexture' in m
        pbr.append({'metal': p.get('metallicFactor', 1), 'rugosite': p.get('roughnessFactor', 1),
                    'couleur': [round(v, 3) for v in p.get('baseColorFactor', [1, 1, 1, 1])]})
    pixels = 0
    for im in j.get('images', []):
        if 'bufferView' in im:
            bv = j['bufferViews'][im['bufferView']]
            o = bv.get('byteOffset', 0)
            t = taille_image(b[o:o + bv['byteLength']])
            pixels = max(pixels, max(t) if t else 0)
    return {'materiaux': len(pbr), 'textures': tex, 'images': len(j.get('images', [])), 'texture_max_px': pixels,
            'pbr': pbr, 'vernis': vernis, 'spec_gloss': sg}


def echelle_probable(d):
    """(unité supposée, facteur vers le mètre) d'après la plus grande dimension : glTF impose le mètre, pas tous les auteurs."""
    if d <= 0:
        return 'vide', 1.0
    if d <= 25:
        return 'm', 1.0
    if d <= 500:
        return 'cm ?', 0.01
    return 'mm ?', 0.001


def analyser(chemin, par_racine=False, unite=None):
    """Mesures d'un GLB. unite = (nom, facteur) quand elle est connue (modèles d'atelier : mm)."""
    with open(chemin, 'rb') as h:
        raw = h.read()
    assert raw[:4] == b'glTF', chemin
    nj = struct.unpack('<I', raw[12:16])[0]
    vues = []
    j = json.loads(raw[20:20 + nj], parse_constant=lambda c: vues.append(c) or 0)
    o = 20 + nj
    bn = struct.unpack('<I', raw[o:o + 4])[0] if o < len(raw) else 0
    b = raw[o + 8:o + 8 + bn]
    if COMPACT in j.get('extensionsRequired', ()):               # GLB de l'atelier : audité une fois déplié
        j, b = decompacter(j, b)
    faux = sorted(set(vues))
    cache, tot = {}, collections.defaultdict(lambda: {'triangles': 0, 'sommets': 0, 'surface': 0.0, 'aretes': np.zeros(4, np.int64)})
    lo, hi = np.full(3, np.inf), np.full(3, -np.inf)
    n_inst, lignes, avec_n, avec_uv, n_prim = 0, 0, 0, 0, 0
    for racine, im, W in instances(j):
        n_inst += 1
        for k, p in enumerate(j['meshes'][im]['primitives']):
            mode = p.get('mode', 4)
            if mode not in (4, 5, 6):                                # points et lignes
                lignes += 1
                continue
            att = p['attributes']
            if (im, k) not in cache:
                P = accesseur(j, b, att['POSITION']).astype(float)
                F = accesseur(j, b, p['indices']).astype(np.int64).ravel() if 'indices' in p else np.arange(len(P))
                F = triangles(F, mode)
                N = accesseur(j, b, att['NORMAL']).astype(float) if 'NORMAL' in att else None
                if not np.isfinite(P).all():
                    raise ValueError('positions non finies (NaN ou infini)')
                cache[im, k] = (P, F, aretes(P, F, N))
            P, F, ar = cache[im, k]
            n_prim += 1
            avec_n += 'NORMAL' in att
            avec_uv += 'TEXCOORD_0' in att
            if not len(F):
                continue
            X = P @ W[:3, :3].T + W[:3, 3]
            utiles = X[np.unique(F)]
            lo, hi = np.minimum(lo, utiles.min(0)), np.maximum(hi, utiles.max(0))
            t = tot[racine]
            t['triangles'] += len(F)
            t['sommets'] += len(P)
            t['surface'] += float(np.linalg.norm(np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]), axis=1).sum() / 2)
            t['aretes'] += ar
    dims = (hi - lo) if np.isfinite(lo).all() else np.zeros(3)
    nom_u, f = unite or echelle_probable(float(dims.max()))

    def resume(t):
        s = t['surface'] * f * f
        a = t['aretes']
        return {'triangles': int(t['triangles']), 'sommets': int(t['sommets']), 'surface': round(t['surface'], 6),
                'tri_par_m2': round(t['triangles'] / s) if s > 0 else 0,
                'aretes_vives_pct': pct(a[1], a[0]), 'courbes_non_lissees_pct': pct(a[3], a[2])}

    somme = {'triangles': 0, 'sommets': 0, 'surface': 0.0, 'aretes': np.zeros(4, np.int64)}
    for t in tot.values():
        for k in somme:
            somme[k] = somme[k] + t[k]
    presence = lambda n: 'aucune' if not n else ('toutes' if n == n_prim else 'partielles')
    r = resume(somme)
    r.update(noeuds=n_inst, primitives_non_triangles=lignes, normales=presence(avec_n), uv=presence(avec_uv),
             dims=[round(float(v), 4) for v in dims], unite=nom_u, dims_m=[round(float(v) * f, 3) for v in dims],
             extensions=j.get('extensionsUsed', []))
    r.update(matieres(j, b))
    if faux:
        r['alerte'] = f"JSON non conforme ({', '.join(faux)}) : refusé par les navigateurs"
    if par_racine:
        r['racines'] = {k: resume(v) for k, v in tot.items()}
    return r


# ----- licences -----
class Licences:
    """glb/catalogue.json, puis _licences/<nom>.licenses.json, puis CREDITS.md du dossier. glb_realiste hérite de glb."""

    def __init__(self, racine):
        self.racine = racine
        try:
            L = json.loads(texte(os.path.join(racine, 'glb', 'catalogue.json')))
        except (OSError, ValueError):
            L = []
        self.catalogue = {'glb/' + e['fichier']: e['licence'] for e in L if e.get('licence') not in (None, '', '?')}
        self.fiches = {}                                            # organes construits depuis une fiche de composant : nom -> fiche
        self._credits = {}
        for f in glob.glob(os.path.join(racine, 'outils', 'modeles', 'specs', '*.json')):
            try:
                ident = json.loads(texte(f))['identite']
                self.fiches[ident['nom']] = f"{ident.get('fabricant', '?')}, fiche outils/modeles/specs/{os.path.basename(f)}"
            except (OSError, ValueError, KeyError, TypeError):
                pass

    def de(self, rel):
        if rel.startswith('glb_atelier/'):
            return 'Apache-2.0 (LR Mate) + CC0-1.0 (SR-3iA) + organes du projet : voir CREDITS.md'
        if rel.startswith('glb_realiste/_controle/'):
            nom = os.path.basename(rel)
            return next((v for k, v in self.catalogue.items() if k.startswith('glb/robots') and k.endswith('/' + nom)), '?')
        if rel.startswith('glb_realiste/'):
            rel = 'glb/' + rel[len('glb_realiste/'):]
        dossier, nom = os.path.dirname(rel), os.path.basename(rel)
        credit = self._credit(dossier, nom)
        if credit:                                                   # CC BY : l'auteur compte autant que la licence
            return credit
        if rel in self.catalogue:
            return self.catalogue[rel]
        m = re.match(r'glb/interieurs/proceduraux(?:_site)?/(.+?)(?:_entier|_ecorche)?\.glb$', rel)
        if m and m.group(1) in self.fiches:                         # construit par faire_composant.py d'après la doc du fabricant
            return f'libre (modélisé pour ce projet, d\'après la documentation {self.fiches[m.group(1)]})'
        f = os.path.join(self.racine, dossier, '_licences', nom[:-4] + '.licenses.json')
        if os.path.exists(f):
            spdx = collections.Counter(re.findall(r'"spdx"\s*:\s*"([^"]+)"', texte(f)))
            if spdx:
                return ' + '.join(k for k, _ in spdx.most_common())
        return '?'

    def _credit(self, dossier, nom):
        if dossier not in self._credits:
            f = os.path.join(self.racine, dossier, 'CREDITS.md')
            c = {}
            if os.path.exists(f):
                for ligne in texte(f).splitlines():
                    nm = re.search(r'\*\*([^*]+)\*\*', ligne)
                    m = re.search(r' par (.+?) \(https?://.*?licence ([^,]+?)(?:,|\.\s|$)', ligne) if nm else None
                    if nm and m:
                        c[nm.group(1)] = f'{m.group(2).strip()} ({m.group(1).strip()})'
            self._credits[dossier] = c
        return self._credits[dossier].get(nom)


# ----- parcours -----
# Dossier d'essai de faire_composant.py : composants construits depuis leur fiche (outils/modeles/specs/), pas encore intégrés. Ils
# sont refaits à chaque essai et leur contrôle est écrit à côté (<nom>_controle.md) ; les auditer ferait changer l'annexe versionnée à
# chaque essai local. Intégré (faire_composant.py --sortie glb/interieurs/proceduraux), un composant est audité comme les autres organes.
HORS_AUDIT = ('glb/interieurs/composants/', 'glb/interieurs/composants_site/')       # finesse 1 et 2 (site)


def lister(racine):
    return sorted(r for r in (os.path.relpath(f, racine).replace('\\', '/')
                              for d in DOSSIERS for f in glob.glob(os.path.join(racine, d, '**', '*.[gG][lL][bB]'), recursive=True))
                  if not r.startswith(HORS_AUDIT))


def sauver(chemin, fichiers):
    tmp = chemin + '.tmp'
    with open(tmp, 'w', encoding='utf-8', newline='\n') as h:
        json.dump({'version': VERSION, 'fichiers': fichiers}, h, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, chemin)                                          # jamais de JSON à moitié écrit


def auditer(racine, sortie, refaire=False, journal=None):
    """Rend ({chemin: mesures ou {'erreur': …}}, nombre de fichiers (ré)analysés)."""
    try:
        d = json.loads(texte(sortie))
        vieux = d['fichiers'] if d.get('version') == VERSION and not refaire else {}
    except (OSError, ValueError, KeyError):
        vieux = {}
    lic, res, n = Licences(racine), {}, 0
    liste = lister(racine)
    liste_set = set(liste)
    for i, rel in enumerate(liste):
        f = os.path.join(racine, rel)
        st = os.stat(f)
        signature = [st.st_size, st.st_mtime_ns]
        e = vieux.get(rel)
        analyse = not e or 'erreur' in e or e.get('signature') != signature
        if analyse:
            n += 1
            try:
                atelier = rel.startswith('glb_atelier/')
                e = analyser(f, par_racine=atelier, unite=('mm', 0.001) if atelier else None)
            except Exception as ex:                                  # un fichier illisible est listé, sans arrêter l'audit
                e = {'erreur': f'{type(ex).__name__} : {ex}'}
            e['signature'] = signature
            if journal:
                journal(f'[{i + 1}/{len(liste)}] {rel} : ' + (e['erreur'] if 'erreur' in e else f"{e['triangles']} triangles"))
        e['mo'] = round(st.st_size / 1e6, 2)
        e['licence'] = lic.de(rel)
        res[rel] = e
        # les entrées pas encore revues restent dans le JSON : une coupure ne les perd pas
        if analyse:
            sauver(sortie, {**{k: v for k, v in vieux.items() if k in liste_set}, **res})
    sauver(sortie, res)
    return res, n


# ----- annexe Markdown -----
def famille(rel):
    p = rel.split('/')
    if p[0] != 'glb':
        return p[0]
    return '/'.join(p[:min(len(p) - 1, 2)]) or 'glb'


def _k(n):
    return f'{n / 1000:.0f} k' if n >= 10000 else (f'{n / 1000:.1f} k'.replace('.', ',') if n >= 1000 else str(n))


def _textures(e):
    t = e['textures']
    s = ' '.join(f'{c}{t[k]}' for k, c in (('couleur', 'C'), ('normale', 'N'), ('rugosite_metal', 'R'), ('occlusion', 'O'),
                                           ('emission', 'E')) if t[k])
    return f"{s} ≤{e['texture_max_px']}" if s else '—'


def _pbr(e):
    if not e['pbr']:
        return '—'
    plage = lambda k: (lambda a, b: f'{a:.2g}' if a == b else f'{a:.2g}-{b:.2g}')(min(p[k] for p in e['pbr']), max(p[k] for p in e['pbr']))
    return f"{plage('metal')} / {plage('rugosite')}" + (' +vernis' if e['vernis'] else '') + (' (spéc.-brillance)' if e['spec_gloss'] else '')


def annexe(res):
    L = ['## Annexe : mesures fichier par fichier', '',
         'Textures : nombre de matériaux avec C couleur, N normales, R rugosité-métal, O occlusion, E émission, puis plus grand côté en pixels.',
         'Dimensions en mètres après correction de l’unité probable (« cm ? », « mm ? » : le fichier n’est pas en mètres).', '']
    fam = collections.defaultdict(list)
    for rel in res:
        fam[famille(rel)].append(rel)
    L += ['### Totaux par famille', '', '| Famille | Fichiers | Illisibles | Triangles (médiane) | Avec texture couleur | Avec normal map | Avec rugosité | Sans normales |',
          '|---|---|---|---|---|---|---|---|']
    for k, v in fam.items():
        ok = [res[r] for r in v if 'erreur' not in res[r]]
        tri = int(np.median([e['triangles'] for e in ok])) if ok else 0
        compte = lambda c: sum(1 for e in ok if e['textures'][c])
        L.append(f"| `{k}` | {len(v)} | {len(v) - len(ok)} | {_k(tri)} | {compte('couleur')} | {compte('normale')} | {compte('rugosite_metal')} | "
                 f"{sum(1 for e in ok if e['normales'] == 'aucune')} |")
    L.append('')
    alertes = [f"- `{r}` : {e['alerte']}" for r, e in res.items() if 'alerte' in e]
    if alertes:
        L += ['### Fichiers en défaut', ''] + alertes + ['']
    for k, v in fam.items():
        L += [f'### `{k}`', '', '| Fichier | Mo | Tri. | Som. | Nœuds | Mat. | Normales | UV | Textures | Métal / rugosité | Dimensions (m) | Tri./m² | Vives % | Non liss. % | Licence |',
              '|---|' + '---|' * 14]
        for rel in v:
            e, nom = res[rel], rel[len(k) + 1:]
            if 'erreur' in e:
                L.append(f"| `{nom}` | {e['mo']} | illisible : {e['erreur'].replace('|', '/')} |" + ' |' * 11 + f" {e['licence']} |")
                continue
            dims = ' × '.join(f'{x:g}' for x in e['dims_m']) + ('' if e['unite'] in ('m', 'mm') else f" ({e['unite']})")
            if rel.startswith('glb_atelier/'):
                dims = 'repères locaux'
            L.append(f"| `{nom}` | {e['mo']} | {_k(e['triangles'])} | {_k(e['sommets'])} | {e['noeuds']} | {e['materiaux']} | {e['normales']} | {e['uv']} | "
                     f"{_textures(e)} | {_pbr(e)} | {dims} | {_k(e['tri_par_m2'])} | {e['aretes_vives_pct']:g} | {e['courbes_non_lissees_pct']:g} | {e['licence']} |")
        L.append('')
        for rel in v:
            if 'racines' in res[rel]:
                L += [f'Détail de `{rel}` par modèle embarqué :', '', '| Modèle | Tri. | Som. | Tri./m² | Vives % | Non liss. % |', '|---|---|---|---|---|---|']
                L += [f"| `{n}` | {_k(r['triangles'])} | {_k(r['sommets'])} | {_k(r['tri_par_m2'])} | {r['aretes_vives_pct']:g} | {r['courbes_non_lissees_pct']:g} |"
                      for n, r in sorted(res[rel]['racines'].items())]
                L.append('')
    return '\n'.join(L).rstrip() + '\n'


def ecrire_annexe(res, doc):
    t = texte(doc) if os.path.exists(doc) else f'# Audit des modèles 3D\n\n{DEBUT}\n{FIN}\n'
    if DEBUT not in t or FIN not in t:
        raise SystemExit(f'{doc} : repères de l’annexe introuvables, rien n’est écrit')
    avant, reste = t.split(DEBUT, 1)
    apres = reste.split(FIN, 1)[1]
    with open(doc, 'w', encoding='utf-8', newline='\n') as h:
        h.write(f'{avant}{DEBUT}\n\n{annexe(res)}\n{FIN}{apres}')


def principal():
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding='utf-8')
    res, n = auditer(ICI, os.path.join(ICI, 'glb', 'audit.json'), refaire='--refaire' in sys.argv, journal=lambda m: print(m, flush=True))
    ecrire_annexe(res, os.path.join(ICI, 'docs', 'AUDIT_MODELES_3D.md'))
    err = {k: v['erreur'] for k, v in res.items() if 'erreur' in v}
    print(f"\n{len(res)} fichiers GLB, {n} analysés cette fois, {len(err)} illisibles, "
          f"{sum(v.get('triangles', 0) for v in res.values())} triangles au total")
    for k, v in res.items():
        if 'alerte' in v:
            print(f"  ALERTE {k} : {v['alerte']}")
    for k, v in err.items():
        print(f'  ILLISIBLE {k} : {v}')
    print(f"licence inconnue : {sum(v['licence'] == '?' for v in res.values())}")


if __name__ == '__main__':
    principal()
