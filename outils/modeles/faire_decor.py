"""Pack « décor réaliste » de l'atelier (2026-12-07) : lumière d'une vraie usine (HDRI), fond photographié, matières photo PBR,
modèles d'atelier (Poly Haven CC0, Gazebo Fuel). Tout vient de ressources/ (licences : ressources/manifeste.json).

    outils/.venv/Scripts/python.exe outils/modeles/faire_decor.py     → glb_decor/decor.bin, decor_net.bin et decor.json (sommaire lisible : contenu, tailles)
      [--ressources DOSSIER] : bibliothèque ressources/ d'un autre dossier de travail
    py -3.12 outils/construire.py [--site]    → decor.bin en base64 dans atelier_autonome.html ; les deux paquets à côté de la page dans le site

Deux paquets (2026-12-24) :
  decor.bin      léger, lu avant la première image par les deux livraisons : lumière, fond, maillages, images de 128 à 1024 points ;
  decor_net.bin  site seul : les mêmes images, nettes (NET : la définition utile à l'écran), lues en tâche de fond après la première image,
                 posées une à une à la place des légères (decorNet, src/decor/decor.js), et pas sur une machine lente.

Format (lu par decorLoad() dans la page) : 'DCR1', longueur du JSON (uint32), JSON (UTF-8, complété à 4), données.
JSON de decor.bin : vues (tranches [début, longueur] des données), images (vue, type MIME), env (RGBE compressé zlib, déjà tourné pour une
scène Z en haut), fond (photo équirectangulaire déjà passée par le tone mapping ACES de three.js, rangée du bas d'abord), matieres (cartes
répétables + taille d'un carreau en mm), modeles (matières + primitives), mailles (tous les maillages en un bloc zlib : coder_maille).
JSON de decor_net.bin : vues, images (i : rang de l'image légère qu'elle remplace, vue, type MIME), dans l'ordre où les lire.
Les images des matières répétables et du fond sont rangées du bas vers le haut (v = 0 en bas, comme une texture three.js) ;
celles des modèles restent dans le sens glTF (v = 0 en haut, texture.flipY = false).
"""
import io, json, os, struct, sys, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hdr
from glbio import _apparition, _plans, _rangs, _voisinage, _zigzag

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

Q_COULEUR, Q_DONNEES = 84, 88      # qualité WebP : écart aux images d'origine égal ou inférieur à celui des JPEG d'avant (82 et 88)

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

# Images nettes du site : côté de la carte de couleur et du relief ; la rugosité est à moitié (elle varie moins vite, et ses trois canaux pèsent le double du relief en
# mémoire). Définition utile mesurée dans les vues d'accueil des cinq robots, en 4K : un point d'image par point d'écran. Absent d'ici : l'image légère suffit.
# L'ordre est celui de la lecture : ce qui couvre le plus d'écran d'abord.
NET = {
    'rack_palettes': 2048, 'chariot_elevateur': 2048, 'chariot_outils': 2048, 'etagere': 2048, 'palette': 2048,
    'carton': 1024, 'fut_bleu': 1024, 'fut': 1024, 'bac': 1024, 'etagere_etroite': 1024, 'servante': 1024, 'poste_soudure': 1024, 'rack_use': 1024, 'armoire_elec': 1024,
    'chariot': 1024, 'transpalette': 1024, 'diable': 1024, 'extincteur': 512, 'coffret': 512, 'panneau_sol': 512, 'burette': 512, 'visseuse': 256,
}
NET_MATIERES = {'beton': 2048, 'bois': 1024, 'carton': 1024}


# ---------------------------------------------------------------- données
class Pack:
    def __init__(self):
        self.morceaux, self.taille, self.vues, self.images = [], 0, [], []
        self.nettes = {}                                              # rang de l'image → (image nette, qualité)

    def vue(self, data):
        while self.taille % 4:
            self.morceaux.append(b'\0'); self.taille += 1
        self.vues.append([self.taille, len(data)]); self.morceaux.append(data); self.taille += len(data)
        return len(self.vues) - 1

    def image(self, im, qualite=82, nette=None):
        """Ajoute une image (WebP) ; nette : la même, en plus grand, pour decor_net.bin."""
        self.images.append({'vue': self.vue(webp(im, qualite)), 'mime': 'image/webp'})
        if nette is not None and max(nette.size) > max(im.size): self.nettes[len(self.images) - 1] = (nette, qualite)
        return len(self.images) - 1

    def ecrire(self, chemin, J):
        J['vues'] = self.vues; J['images'] = self.images
        js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        while len(js) % 4: js += b' '
        with open(chemin, 'wb') as f:
            f.write(b'DCR1'); f.write(struct.pack('<I', len(js))); f.write(js)
            for m in self.morceaux: f.write(m)


def webp(im, qualite):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=qualite, method=6)
    return b.getvalue()


# ---------------------------------------------------------------- maillages
def coder_maille(P, N, U, I, ordre_libre=True):
    """Une primitive (positions int16, normales int8, uv uint16, indices), sans perte, en octets qui se compressent bien : sommets confondus réunis, triangles
    rangés de proche en proche (ordre_libre), puis chaque indice compté depuis le premier sommet jamais vu et, colonne par colonne, l'écart de chaque
    sommet au précédent ; plans d'octets séparés. Relu par decDecor (src/app/09_decodage.js). Rend (octets, nombre de sommets, nombre d'indices, indices sur 32 bits)."""
    V = np.concatenate([P.astype(np.int64), N.astype(np.int64), U.astype(np.int64)], 1)
    V, inv = np.unique(V, axis=0, return_inverse=True)
    F = inv.reshape(-1)[I.astype(np.int64)].reshape(-1, 3)
    mieux = None
    for f in (F, _voisinage(F, np.unique(V[:, :3], axis=0, return_inverse=True)[1].reshape(-1), [(0, len(F))])) if ordre_libre else (F,):
        x, vus = _apparition(f.reshape(-1), len(V)); d = np.diff(V[vus], axis=0, prepend=0); g = len(vus) >= 65536
        b = _plans(_rangs(x), 3 if g else 2) + b''.join(_plans(_zigzag(d[:, a], 16), 2) for a in (0, 1, 2)) + b''.join(_plans(d[:, a] & 255, 1) for a in (3, 4, 5)) \
            + b''.join(_plans(_zigzag(d[:, a], 16), 2) for a in (6, 7))
        n = len(zlib.compress(b, 6))
        if mieux is None or n < mieux[0]: mieux = n, b, len(vus), len(x), g
    return mieux[1:]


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
        S2 = NET_MATIERES.get(nom, 0)
        deux = lambda faire, q, s2: P.image(haut(faire(S)), q, haut(faire(s2)) if s2 > S else None)      # l'image légère, et la nette
        if c and nom != 'usure': e['map'] = deux(lambda s: carre(Image.open(c).convert('RGB'), s), Q_COULEUR, S2)
        if n: e['normal'] = deux(lambda s: carre(Image.open(n).convert('RGB'), s), Q_DONNEES, S2)
        if nom == 'usure':                                                  # rugosité tirée des taches de la carte de couleur : de 0,62 à 1 × la rugosité de la matière
            def taches(s):
                l = np.asarray(carre(Image.open(c).convert('L'), s), float); l = (l - np.percentile(l, 2)) / max(1, np.percentile(l, 98) - np.percentile(l, 2))
                g = Image.fromarray((255 * (1 - 0.38 * np.clip(l, 0, 1))).astype(np.uint8))
                return Image.merge('RGB', (Image.new('L', g.size, 255), g, Image.new('L', g.size, 0)))
            e['arm'] = deux(taches, Q_DONNEES, S2); e['metal'] = False
        elif r:                                                             # R = occlusion, G = rugosité, B = métal (comme glTF)
            def ordres(s):
                R_ = carre(Image.open(r).convert('L'), s)
                A_ = carre(Image.open(ao).convert('L'), s) if ao else Image.new('L', R_.size, 255)
                M_ = carre(Image.open(m).convert('L'), s) if m else Image.new('L', R_.size, 0)
                return Image.merge('RGB', (A_.resize(R_.size), R_, M_.resize(R_.size)))
            e['arm'] = deux(ordres, Q_DONNEES, S2 // 2)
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


# Panneau de sol : le modèle (Poly Haven, CC0) est écrit en anglais. Les mots sont repeints en français, à la même place : (centre, hauteur des lettres, rotation, mot, longueur)
PANNEAU_SOL = [((257, 1227), 63, 180, 'ATTENTION', 262), ((257, 825), 63, 180, 'SOL GLISSANT', 296), ((296, 1782), 63, 90, 'ATTENTION', 262), ((698, 1782), 63, 90, 'SOL GLISSANT', 296)]


def franciser_panneau(im):
    """Image de couleur du panneau (2048 × 2048) : l'ancien mot est couvert de la couleur du plastique, le nouveau écrit dans l'encre d'origine."""
    im = im.convert('RGB'); assert im.size == (2048, 2048), im.size
    fond, encre = im.getpixel((1500, 1000)), im.getpixel((257, 903))
    for (x, y), h, rot, mot, long in PANNEAU_SOL:
        demi = (160, 42) if rot == 180 else (42, 160)
        im.paste(fond, (x - demi[0], y - demi[1], x + demi[0], y + demi[1]))
        police = ImageFont.truetype('impact.ttf', 400); b = police.getbbox(mot)              # lettres étroites et grasses, comme l'original
        t = Image.new('L', (b[2] - b[0], b[3] - b[1]), 0); ImageDraw.Draw(t).text((-b[0], -b[1]), mot, 255, police)
        t = t.resize((long, h), Image.LANCZOS).rotate(rot, expand=True)
        im.paste(encre, (x - t.width // 2, y - t.height // 2), t)
    return im


RETOUCHES = {('panneau_sol', True): franciser_panneau}      # (modèle, carte de couleur) → retouche de l'image d'origine


YUP_ZUP = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)      # glTF (Y en haut, m) → atelier (Z en haut, mm)


def modele(P, nom, rel, S, ech, zup, flux):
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
    def tex(i, S, coul, S2):
        if i is None: return None
        key = (i, coul)
        if key not in cache:
            im = img(J['textures'][i]['source']); a = im.mode in ('RGBA', 'LA') and coul
            if (nom, coul) in RETOUCHES: im = RETOUCHES[nom, coul](im); a = False
            im = im.convert('RGBA' if a else 'RGB'); petite = carre(im, S)
            if a and np.asarray(petite)[..., 3].min() > 250: im, petite = im.convert('RGB'), petite.convert('RGB')
            cache[key] = P.image(petite, Q_COULEUR if coul else Q_DONNEES, carre(im, S2) if S2 > S else None)
        return cache[key]
    S2 = NET.get(nom, 0)
    for k, L in par_mat.items():
        m = J['materials'][k] if k >= 0 else {}
        pb = m.get('pbrMetallicRoughness', {}); ti = lambda d: d['index'] if d else None
        e = {'nom': m.get('name', ''), 'c': pb.get('baseColorFactor', [1, 1, 1, 1]), 'r': pb.get('roughnessFactor', 1), 'm': pb.get('metallicFactor', 1),
             'map': tex(ti(pb.get('baseColorTexture')), S, True, S2), 'normal': tex(ti(m.get('normalTexture')), S, False, S2)}
        mr, oc = ti(pb.get('metallicRoughnessTexture')), ti(m.get('occlusionTexture'))
        if mr is not None and oc is not None and J['textures'][mr]['source'] != J['textures'][oc]['source']:
            e['arm'] = tex(mr, S, False, S2 // 2); e['ao'] = tex(oc, S, False, S2 // 2)
        else: e['arm'] = tex(mr if mr is not None else oc, S, False, S2 // 2)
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
        b, nv, ni, i32 = coder_maille(qp, qn, qu, idx, not e.get('blend')); flux.append(b); octets += len(zlib.compress(b, 9))      # verre : l'ordre de ses triangles se voit, il est gardé
        prims.append({'mat': len(mats) - 1, 'nv': nv, 'ni': ni, 'i32': i32,
                      'c': [round(x, 3) for x in c], 'h': [round(x, 4) for x in h], 'u0': [float(x) for x in u0], 'su': [float(x) for x in su]})
    dim = hi - lo
    tri = sum(p['ni'] for p in prims) // 3
    print(f'modèle {nom:18s} {tri:6d} tri  {dim[0]:6.0f} × {dim[1]:6.0f} × {dim[2]:6.0f} mm  maillage {octets / 1e3:6.0f} Ko')
    return {'mats': mats, 'prims': prims, 'dim': [round(x, 1) for x in dim], 'source': rel}


def nettes(P, J):
    """decor_net.bin : les images nettes, dans l'ordre de NET_MATIERES puis de NET."""
    N, L, vus = Pack(), [], set()
    rang = [(J['matieres'][k], 'map normal arm') for k in NET_MATIERES] + [(m, 'map normal arm ao') for k in NET for m in J['modeles'][k]['mats']]
    for e, cartes in rang:
        for i in (e.get(c) for c in cartes.split()):
            if i is None or i in vus or i not in P.nettes: continue
            vus.add(i); im, q = P.nettes[i]; L.append({'i': i, 'cote': max(im.size)} | {'vue': N.vue(webp(im, q)), 'mime': 'image/webp'})
    assert vus == set(P.nettes), 'image nette sans ordre de lecture'
    N.images = L; N.ecrire(os.path.join(SORTIE, 'decor_net.bin'), {'version': 1})
    return N


def main():
    os.makedirs(SORTIE, exist_ok=True)
    P, J, flux = Pack(), {'version': 2}, []
    lumiere(P, J)
    matieres(P, J)
    J['modeles'] = {}
    for nom, (rel, S, ech) in MODELES.items():
        J['modeles'][nom] = modele(P, nom, rel, S, ech, nom in ZUP, flux)
    flux = b''.join(flux); J['mailles'] = {'vue': P.vue(zlib.compress(flux, 9)), 'octets': len(flux)}
    chemin = os.path.join(SORTIE, 'decor.bin'); P.ecrire(chemin, J)
    N = nettes(P, J)
    som = {k: v for k, v in J.items() if k not in ('vues', 'images')}
    for k, v in som.get('modeles', {}).items():
        img = {m.get(x) for m in v['mats'] for x in ('map', 'normal', 'arm', 'ao')} - {None}
        v = dict(v); v['octets_images'] = sum(P.vues[P.images[i]['vue']][1] for i in img)
        v['octets_nettes'] = sum(N.vues[e['vue']][1] for e in N.images if e['i'] in img)
        v.pop('prims'); v.pop('mats'); som['modeles'][k] = v
    som['nettes'] = {'images': len(N.images), 'octets': os.path.getsize(os.path.join(SORTIE, 'decor_net.bin'))}
    with open(os.path.join(SORTIE, 'decor.json'), 'w', encoding='utf-8', newline='\n') as fh:
        json.dump(som, fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    mem = lambda T: sum(w * h * 4 / 3 * o for (w, h), o in T) / 1e6                       # mémoire graphique, niveaux de flou compris
    print(f"→ {chemin} : {os.path.getsize(chemin) / 1e6:.2f} Mo ({len(P.images)} images, maillages {P.vues[J['mailles']['vue']][1] / 1e6:.2f} Mo)")
    print(f"→ decor_net.bin : {som['nettes']['octets'] / 1e6:.2f} Mo ({len(N.images)} images, {mem([(P.nettes[e['i']][0].size, 4) for e in N.images]):.0f} Mo en mémoire sur quatre canaux)")


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == '--ressources': RES = os.path.abspath(sys.argv[2])      # bibliothèque rangée dans un autre dossier de travail (git worktree) ; glb/ est lu à côté
    main()
