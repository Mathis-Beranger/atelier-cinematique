"""Pack « décor réaliste » de l'atelier (2026-12-07) : lumière d'une vraie usine (HDRI), fond photographié, matières photo PBR,
modèles d'atelier (Poly Haven CC0, Gazebo Fuel). Tout vient de ressources/ (licences : ressources/manifeste.json).

    py -3.12 outils/modeles/faire_decor.py            → glb_decor/decor.bin + glb_decor/decor.json (sommaire lisible : contenu, tailles)
    py -3.12 outils/construire.py             → base64 dans atelier_autonome.html (bloc <script id="decor-atelier">)

Format de decor.bin (lu par decorInit() dans la page) : 'DCR1', longueur du JSON (uint32), JSON (UTF-8, complété à 4), données.
JSON : vues (tranches [début, longueur] des données), images (vue, type MIME), env (RGBE compressé zlib, déjà tourné pour une scène
Z en haut), fond (photo équirectangulaire déjà passée par le tone mapping ACES de three.js, rangée du bas d'abord), matieres (cartes
répétables + taille d'un carreau en mm), modeles (matières + primitives : positions int16, normales int8, uv uint16, indices ; zlib).
Les images des matières répétables et du fond sont rangées du bas vers le haut (v = 0 en bas, comme une texture three.js) ;
celles des modèles restent dans le sens glTF (v = 0 en haut, texture.flipY = false).
"""
import io, json, os, struct, sys, zlib
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hdr

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
RAC = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
RES = os.path.join(RAC, 'ressources')
SORTIE = os.path.join(RAC, 'glb_decor')

# ---------------------------------------------------------------- réglages (à l'œil, sur captures)
HDRI = 'empty_warehouse_01'        # entrepôt neutre, rampes LED : reflets propres, sans teinte
LACET = 2.2                        # rad : tourne l'usine autour de Z (ce qu'on voit derrière le robot, d'où vient la lumière)
ENV_W, ENV_H = 768, 384            # éclairage et reflets (PMREM : faces de cube de 256 px au plus)
FOND_W = 4096                      # fond photographié (4096 × 2048)
EXPO_FOND = 1.0                    # exposition du fond (tone mapping ACES de three.js r128, comme la scène)
HAUTEUR_PRISE = 1700               # mm : hauteur de l'appareil au-dessus du sol (projection du fond sur le sol)
RAYON_FOND = 22000                 # mm : rayon du dôme (murs de l'entrepôt)

# Matières répétables : dossier, taille de l'image, taille d'un carreau (mm)
MATIERES = {
    'beton': ('textures_ambientcg/Concrete/Concrete042A', 1024, 2400),
    'carton': ('textures_ambientcg/Cardboard/Cardboard002', 512, 700),
    'bois': ('textures_ambientcg/Wood/Planks021', 512, 1100),
    'alu': ('textures_ambientcg/Metal/Metal009', 512, 500),
    'caoutchouc': ('textures_ambientcg/Rubber/Rubber004', 512, 350),
    'larmee': ('textures_ambientcg/Diamond_Plate/DiamondPlate008A', 512, 700),
    'usure': ('textures_ambientcg/Surface_Imperfections/SurfaceImperfections014', 512, 900),
}

# Modèles : chemin (dossier glTF ou .glb), taille max des images, échelle supplémentaire
MODELES = {
    'etagere': ('atelier_polyhaven/rangement/steel_frame_shelves_03', 512, 1),
    'etagere_etroite': ('atelier_polyhaven/rangement/steel_frame_shelves_02', 512, 1),
    'rack_use': ('atelier_polyhaven/rangement/worn_metal_rack', 512, 1),
    'servante': ('atelier_polyhaven/rangement/metal_tool_chest', 512, 1),
    'chariot_outils': ('atelier_polyhaven/rangement/tool_cart', 512, 1),
    'chariot': ('atelier_polyhaven/rangement/industrial_storage_cart', 512, 1),
    'fut_bleu': ('atelier_polyhaven/rangement/Barrel_01', 256, 1),
    'fut': ('atelier_polyhaven/rangement/Barrel_02', 256, 1),
    'bac': ('atelier_polyhaven/rangement/industrial_pastic_container', 256, 1),
    'carton': ('atelier_polyhaven/rangement/cardboard_box_01', 256, 1),
    'diable': ('atelier_polyhaven/rangement/hand_truck', 256, 1),
    'coffret': ('atelier_polyhaven/equipement/power_box_01', 256, 1),
    'armoire_elec': ('atelier_polyhaven/equipement/utility_box_02', 512, 1),
    'etau': ('atelier_polyhaven/equipement/bench_vice_01', 256, 1),
    'poste_soudure': ('atelier_polyhaven/equipement/portable_welding_cart', 512, 1),
    'extincteur': ('atelier_polyhaven/batiment/korean_fire_extinguisher_01', 256, 1),
    'alarme': ('atelier_polyhaven/batiment/fire_alarm', 128, 1),
    'panneau_sol': ('atelier_polyhaven/batiment/WetFloorSign_01', 256, 1),
    'cle': ('atelier_polyhaven/outillage/adjustable_wrench', 128, 1),
    'pince': ('atelier_polyhaven/outillage/pliers', 128, 1),
    'tournevis': ('atelier_polyhaven/outillage/screwdriver', 128, 1),
    'metre': ('atelier_polyhaven/outillage/measuring_tape_01', 128, 1),
    'bloc_notes': ('atelier_polyhaven/outillage/clipboard', 256, 1),
    'burette': ('atelier_polyhaven/outillage/oil_tin', 128, 1),
    'visseuse': ('atelier_polyhaven/outillage/Drill_01', 128, 1),
    'multimetre': ('atelier_polyhaven/outillage/retro_multimeter', 256, 1),
    'chariot_elevateur': ('atelier_gazebo/Forklift/base_visual.glb', 512, 1),
    'rack_palettes': ('atelier_gazebo/Pallet_Rack/base_visual.glb', 512, 1),
    'palette': ('atelier_gazebo/Pallet_Standard/base_visual.glb', 256, 1),
    'transpalette': ('atelier_gazebo/Pallet_Jack/base_visual.glb', 256, 1),
    # postes des ateliers (glb/, catalogue botrail CC0-1.0 : outils/telechargement/telecharger_botrail.py), utilisés par src/postes/stations.js
    'soudage_source': ('../glb/postes/soudage/daihen_wb-p352l-r2.glb', 256, 1),
    'soudage_devidoir': ('../glb/postes/soudage/daihen_cm-7403-r2.glb', 256, 1),
}
ZUP = {'chariot_elevateur', 'rack_palettes', 'palette', 'transpalette', 'soudage_source', 'soudage_devidoir'}     # modèles Gazebo : déjà Z en haut dans le glTF
# Écartés (maillages trop lourds pour le fichier, pas d'outil de simplification ici) : perceuse à colonne (58 000 triangles), caisse plastique (22 000)


# ---------------------------------------------------------------- données
class Pack:
    def __init__(self):
        self.morceaux, self.taille, self.vues, self.images = [], 0, [], []

    def vue(self, data):
        while self.taille % 4:
            self.morceaux.append(b'\0'); self.taille += 1
        self.vues.append([self.taille, len(data)]); self.morceaux.append(data); self.taille += len(data)
        return len(self.vues) - 1

    def image(self, im, qualite=82, png=False):
        b = io.BytesIO()
        if png: im.save(b, 'PNG', optimize=True)
        else: im.convert('RGB').save(b, 'JPEG', quality=qualite, optimize=True, progressive=False)
        self.images.append({'vue': self.vue(b.getvalue()), 'mime': 'image/png' if png else 'image/jpeg'})
        return len(self.images) - 1

    def ecrire(self, chemin, J):
        J['vues'] = self.vues; J['images'] = self.images
        js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        while len(js) % 4: js += b' '
        with open(chemin, 'wb') as f:
            f.write(b'DCR1'); f.write(struct.pack('<I', len(js))); f.write(js)
            for m in self.morceaux: f.write(m)


def carre(im, S):
    """Redimensionne (le plus grand côté à S, côtés en puissances de 2)."""
    w, h = im.size
    k = S / max(w, h)
    W = max(4, 2 ** round(np.log2(max(1, w * k)))); H = max(4, 2 ** round(np.log2(max(1, h * k))))
    return im.resize((W, H), Image.LANCZOS)


# ---------------------------------------------------------------- lumière et fond
def aces(x):
    """ACESFilmicToneMapping de three.js r128 (avec l'exposition déjà appliquée)."""
    x = x / 0.6
    A = np.array([[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]])
    B = np.array([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]])
    v = x @ A.T
    v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081)
    return np.clip(v @ B.T, 0, 1)


def srgb(x):
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 0.0031308), 1 / 2.4) - 0.055)


def lumiere(P, J):
    f2 = hdr.lire(os.path.join(RES, 'hdri', HDRI + '_2k.hdr'))
    env = hdr.zup(f2, ENV_W, ENV_H, LACET)
    brut = np.ascontiguousarray(hdr.vers_rgbe(env).transpose(2, 0, 1)).tobytes()     # plans R, G, B, E à la suite : se compresse mieux
    zb = zlib.compress(brut, 9)
    J['env'] = {'vue': P.vue(zb), 'w': ENV_W, 'h': ENV_H, 'plans': True, 'nom': HDRI, 'lacet': LACET}
    src = os.path.join(RES, 'hdri', HDRI + '_4k.hdr')
    f = hdr.lire(src) if os.path.exists(src) else f2
    if f.shape[1] != FOND_W: f = hdr.reduire(f, FOND_W, FOND_W // 2)
    ldr = srgb(aces(f.astype(np.float64) * EXPO_FOND))
    im = Image.fromarray((ldr * 255 + 0.5).astype(np.uint8)).transpose(Image.FLIP_TOP_BOTTOM)
    J['fond'] = {'image': P.image(im, 84), 'lacet': LACET, 'hauteur': HAUTEUR_PRISE, 'rayon': RAYON_FOND, 'expo': EXPO_FOND}
    print(f'lumière : env {ENV_W}×{ENV_H} ({len(zb) / 1e6:.2f} Mo), fond {FOND_W}×{FOND_W // 2}')


# ---------------------------------------------------------------- matières répétables
def carte(dossier, suffixe):
    for f in os.listdir(dossier):
        if f.endswith(suffixe): return os.path.join(dossier, f)
    return None


def matieres(P, J):
    J['matieres'] = {}
    for nom, (rel, S, carreau) in MATIERES.items():
        d = os.path.join(RES, rel)
        c, n, r, ao, m = (carte(d, s) for s in ('_Color.jpg', '_NormalGL.jpg', '_Roughness.jpg', '_AmbientOcclusion.jpg', '_Metalness.jpg'))
        haut = lambda im: im.transpose(Image.FLIP_TOP_BOTTOM)          # rangée du bas d'abord (v = 0 en bas)
        e = {'taille': carreau}
        if c and nom != 'usure': e['map'] = P.image(haut(carre(Image.open(c).convert('RGB'), S)), 82)
        if n: e['normal'] = P.image(haut(carre(Image.open(n).convert('RGB'), S)), 88)
        if nom == 'usure':                                                  # rugosité tirée des taches de la carte de couleur : de 0,62 à 1 × la rugosité de la matière
            l = np.asarray(carre(Image.open(c).convert('L'), S), float); l = (l - np.percentile(l, 2)) / max(1, np.percentile(l, 98) - np.percentile(l, 2))
            r_img = Image.fromarray((255 * (1 - 0.38 * np.clip(l, 0, 1))).astype(np.uint8))
            e['arm'] = P.image(haut(Image.merge('RGB', (Image.new('L', r_img.size, 255), r_img, Image.new('L', r_img.size, 0)))), 90); e['metal'] = False
        elif r:                                                             # R = occlusion, G = rugosité, B = métal (comme glTF)
            R_ = carre(Image.open(r).convert('L'), S)
            A_ = carre(Image.open(ao).convert('L'), S) if ao else Image.new('L', R_.size, 255)
            M_ = carre(Image.open(m).convert('L'), S) if m else Image.new('L', R_.size, 0)
            e['arm'] = P.image(haut(Image.merge('RGB', (A_.resize(R_.size), R_, M_.resize(R_.size)))), 88)
            e['metal'] = bool(m)
        J['matieres'][nom] = e
        print(f'matière {nom:12s} {S} px, carreau {carreau} mm')
    # Grain : les taches de « usure » ramenées entre 0,8 et 1 (canal G) : remplace le bruit dessiné de wkGrain() sous toutes les matières des ateliers
    r = np.asarray(carre(Image.open(carte(os.path.join(RES, MATIERES['usure'][0]), '_Color.jpg')).convert('L'), 256), float)
    r = np.clip((r - np.percentile(r, 2)) / max(1, np.percentile(r, 98) - np.percentile(r, 2)), 0, 1)
    g = (204 + 51 * r).astype(np.uint8)
    J['grain'] = P.image(Image.merge('RGB', (Image.new('L', (256, 256), 255), Image.fromarray(g), Image.new('L', (256, 256), 0))).transpose(Image.FLIP_TOP_BOTTOM), 90)


# ---------------------------------------------------------------- modèles glTF / GLB
_DT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8, 5122: np.int16, 5120: np.int8}
_NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def charger_gltf(chemin):
    """Rend (json, binaire, lire_image(i) → PIL)."""
    if chemin.endswith('.glb'):
        with open(chemin, 'rb') as fh:
            b = fh.read()
        n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); o = 20 + n
        bn = struct.unpack('<I', b[o:o + 4])[0]; binaire = b[o + 8:o + 8 + bn]; base = os.path.dirname(chemin)
    else:
        with open(chemin, encoding='utf-8') as fh:
            J = json.load(fh)
        base = os.path.dirname(chemin)
        with open(os.path.join(base, J['buffers'][0]['uri']), 'rb') as fh:
            binaire = fh.read()

    def img(i):
        im = J['images'][i]
        if 'uri' in im: return Image.open(os.path.join(base, im['uri']))
        v = J['bufferViews'][im['bufferView']]
        return Image.open(io.BytesIO(binaire[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))
    return J, binaire, img


def acc(J, B, i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]
    dt, nc = np.dtype(_DT[a['componentType']]), _NC[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride'); t = dt.itemsize * nc; n = a['count']
    if st and st != t and n:
        brut = np.frombuffer(B, np.uint8, (n - 1) * st + t, o)
        brut = brut[(np.arange(n)[:, None] * st + np.arange(t)).ravel()]
        x = np.frombuffer(brut.tobytes(), dt).reshape(n, nc)
    else:
        x = np.frombuffer(B, dt, n * nc, o).reshape(n, nc)
    x = x.astype(np.float64)
    if a.get('normalized'):
        x = np.maximum(x / {5121: 255, 5123: 65535, 5120: 127, 5122: 32767}.get(a['componentType'], 1), -1.0)
    return x[:, 0] if nc == 1 else x


def mat4(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1]); M = np.eye(4)
    M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                          [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(s)[None, :]
    M[:3, 3] = n.get('translation', [0, 0, 0]); return M


YUP_ZUP = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)      # glTF (Y en haut, m) → atelier (Z en haut, mm)


def modele(P, nom, rel, S, ech, zup=False):
    chemin = os.path.join(RES, rel)
    if os.path.isdir(chemin): chemin = os.path.join(chemin, [f for f in os.listdir(chemin) if f.endswith('.gltf')][0])
    J, B, img = charger_gltf(chemin)
    par_mat = {}
    def walk(i, M):
        n = J['nodes'][i]; M = M @ mat4(n)
        if 'mesh' in n:
            for p in J['meshes'][n['mesh']]['primitives']:
                if p.get('mode', 4) != 4: continue
                A = p['attributes']; pos = acc(J, B, A['POSITION'])
                idx = acc(J, B, p['indices']).astype(np.int64) if 'indices' in p else np.arange(len(pos))
                nrm = acc(J, B, A['NORMAL']) if 'NORMAL' in A else None
                uv = acc(J, B, A['TEXCOORD_0']) if 'TEXCOORD_0' in A else np.zeros((len(pos), 2))
                L = M[:3, :3]; w = pos @ L.T + M[:3, 3]
                if nrm is None:
                    nrm = np.zeros_like(w); t = idx.reshape(-1, 3); fn = np.cross(w[t[:, 1]] - w[t[:, 0]], w[t[:, 2]] - w[t[:, 0]])
                    for k in range(3): np.add.at(nrm, t[:, k], fn)
                else:
                    nrm = nrm @ np.linalg.inv(L)
                    if np.linalg.det(L) < 0: idx = idx.reshape(-1, 3)[:, ::-1].ravel()
                nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
                par_mat.setdefault(p.get('material', -1), []).append((w, nrm, uv, idx))
        for c in n.get('children', []): walk(c, M)
    for r in J['scenes'][J.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    # Z en haut, mm, origine au centre du dessous
    allp = []
    for k, L in par_mat.items():
        Q = np.eye(3) if zup else YUP_ZUP
        par_mat[k] = [((w @ Q.T) * 1000 * ech, n @ Q.T, uv, i) for w, n, uv, i in L]; allp += [x[0] for x in par_mat[k]]
    allp = np.concatenate(allp); lo, hi = allp.min(0), allp.max(0); org = np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]])
    cache, mats, prims, octets = {}, [], [], 0
    def tex(i, S, coul):
        if i is None: return None
        key = (i, coul)
        if key not in cache:
            im = img(J['textures'][i]['source']); a = im.mode in ('RGBA', 'LA') and coul
            im = carre(im.convert('RGBA' if a else 'RGB'), S)
            if a and np.asarray(im)[..., 3].min() > 250: im = im.convert('RGB'); a = False
            cache[key] = P.image(im, 82 if coul else 88, png=a)
        return cache[key]
    for k, L in par_mat.items():
        m = J['materials'][k] if k >= 0 else {}
        pb = m.get('pbrMetallicRoughness', {}); ti = lambda d: d['index'] if d else None
        e = {'nom': m.get('name', ''), 'c': pb.get('baseColorFactor', [1, 1, 1, 1]), 'r': pb.get('roughnessFactor', 1), 'm': pb.get('metallicFactor', 1),
             'map': tex(ti(pb.get('baseColorTexture')), S, True), 'normal': tex(ti(m.get('normalTexture')), S, False)}
        mr, oc = ti(pb.get('metallicRoughnessTexture')), ti(m.get('occlusionTexture'))
        if mr is not None and oc is not None and J['textures'][mr]['source'] != J['textures'][oc]['source']:
            e['arm'] = tex(mr, S, False); e['ao'] = tex(oc, S, False)
        else: e['arm'] = tex(mr if mr is not None else oc, S, False)
        e['aoOk'] = oc is not None; e['mrOk'] = mr is not None
        if m.get('alphaMode') == 'MASK': e['alphaTest'] = m.get('alphaCutoff', 0.5)
        if m.get('alphaMode') == 'BLEND': e['blend'] = True
        if m.get('doubleSided'): e['double'] = True
        mats.append(e)
        w = np.concatenate([x[0] for x in L]) - org; n = np.concatenate([x[1] for x in L]); uv = np.concatenate([x[2] for x in L])
        off = np.cumsum([0] + [len(x[0]) for x in L])[:-1]; idx = np.concatenate([x[3] + o for x, o in zip(L, off)])
        c = (w.min(0) + w.max(0)) / 2; h = np.maximum((w.max(0) - w.min(0)) / 2, 1e-3)
        qp = np.round((w - c) / h * 32767).astype(np.int16); qn = np.round(n * 127).astype(np.int8)
        u0 = uv.min(0); su = np.maximum(uv.max(0) - u0, 1e-6); qu = np.round((uv - u0) / su * 65535).astype(np.uint16)
        qi = idx.astype(np.uint16 if len(w) < 65536 else np.uint32)
        pad = lambda b: b + b'\0' * (-len(b) % 4)
        data = pad(qp.tobytes()) + pad(qn.tobytes()) + qu.tobytes() + qi.tobytes()
        z = zlib.compress(data, 9); octets += len(z)
        prims.append({'mat': len(mats) - 1, 'vue': P.vue(z), 'nv': len(w), 'ni': len(qi), 'i32': len(w) >= 65536,
                      'c': [round(x, 3) for x in c], 'h': [round(x, 4) for x in h], 'u0': [float(x) for x in u0], 'su': [float(x) for x in su]})
    dim = hi - lo
    tri = sum(p['ni'] for p in prims) // 3
    print(f'modèle {nom:18s} {tri:6d} tri  {dim[0]:6.0f} × {dim[1]:6.0f} × {dim[2]:6.0f} mm  maillage {octets / 1e3:6.0f} Ko')
    return {'mats': mats, 'prims': prims, 'dim': [round(x, 1) for x in dim], 'source': rel}


def main():
    os.makedirs(SORTIE, exist_ok=True)
    P, J = Pack(), {'version': 1}
    lumiere(P, J)
    matieres(P, J)
    J['modeles'] = {}
    for nom, (rel, S, ech) in MODELES.items():
        J['modeles'][nom] = modele(P, nom, rel, S, ech, nom in ZUP)
    chemin = os.path.join(SORTIE, 'decor.bin'); P.ecrire(chemin, J)
    som = {k: v for k, v in J.items() if k not in ('vues', 'images')}
    for k, v in som.get('modeles', {}).items():
        v = dict(v); v['octets'] = sum(P.vues[p['vue']][1] for p in v['prims']) + sum(P.vues[P.images[i]['vue']][1] for m in v['mats'] for i in {m.get(x) for x in ('map', 'normal', 'arm', 'ao')} if i is not None)
        v.pop('prims'); v.pop('mats'); som['modeles'][k] = v
    with open(os.path.join(SORTIE, 'decor.json'), 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(som, fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    print(f'→ {chemin} : {os.path.getsize(chemin) / 1e6:.2f} Mo ({len(P.images)} images, {len(P.vues)} vues)')


if __name__ == '__main__':
    main()
