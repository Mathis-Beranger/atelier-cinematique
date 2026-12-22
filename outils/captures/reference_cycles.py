"""Référence de l'image photographique : le même cadrage, la même géométrie, les mêmes sources et les mêmes matières calculés par Blender Cycles.
py -3.12 outils/captures/reference_cycles.py <dossier> [html|site] [--echantillons 512] [--echelle 0.5] robot:nom[=js] …
Pour chaque sujet : ouvre l'inspecteur, exporte la scène vue par le lanceur de rayons (triangles en mm, matières, sources, appareil), calcule la référence dans Blender
(--background, lancer de chemins, 8 rebonds, sans débruitage) et compare en luminances linéaires, avant la courbe de réponse.
Détail fin (grain, usure, cartes de normales, vernis plastique → métal) : coupé des deux côtés (PHOTO.nu), pour comparer le calcul de lumière et non les textures.
Sorties : <nom>_atelier.png, <nom>_cycles.png (même courbe de réponse), <nom>_ecart.png (rapport des luminances), et les chiffres à l'écran."""
import base64, json, os, subprocess, sys
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from ouvrir import GPU, adresse, attendre
A = sys.argv[1:]
def option(k, d):
    if k not in A: return d
    i = A.index(k); v = A[i + 1]; del A[i:i + 2]; return type(d)(v)
ECH, ECHELLE = option('--echantillons', 512), option('--echelle', 0.5)
SORTIE, HTML = os.path.abspath(A[0]), 'atelier_autonome.html' if A[1] == 'html' else A[1]
BLENDER = os.path.expandvars(r'%LOCALAPPDATA%/Programs/Blender/blender-4.5.17-windows-x64/blender.exe')
os.makedirs(SORTIE, exist_ok=True)

# La scène telle que le lanceur de rayons la voit : lue dans ses propres tables (PHOTO.exporter), donc aucune différence de modèle possible
JS_LINEAIRE = """() => { const P = PHOTO, gl = PHG.gl, Z = P.tailles, f = new Float32Array(4 * Z.W * Z.H); phEtat(); gl.bindFramebuffer(gl.FRAMEBUFFER, phCibles(Z.cS)); gl.readBuffer(gl.COLOR_ATTACHMENT0);
  gl.readPixels(0, 0, Z.W, Z.H, gl.RGBA, gl.FLOAT, f); phRendre(); const E = %d, w = Math.floor(Z.W / E), h = Math.floor(Z.H / E), o = new Float32Array(3 * w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < E; j++) for (let i = 0; i < E; i++) { const k = 4 * ((y * E + j) * Z.W + x * E + i); s += f[k + c] / Math.max(1, f[k + 3]); } o[3 * (y * w + x) + c] = s / (E * E); }
  const b = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return { w, h, d: btoa(s) }; }"""
JS_SCENE = """() => { const P = PHOTO, S = P.S, L = photoPieces('insp'), G = [], M = [], mats = new Map(), b64 = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
  const geo = new Map(), I = [], mw = new THREE.Matrix4(), mi = new THREE.Matrix4();
  L.forEach(e => { const g = e.o.geometry, k = photoCle(g); if (!mats.has(e.m)) { mats.set(e.m, mats.size); const R = new Float32Array(64); photoLigne(e.m, R, 0, () => ({ n: -1, mode: 0, c: -1, taille: 1 })); M.push({ nom: e.m.name, r: [...R] }); }
    if (!geo.has(k)) { const x = photoEntree(g).J; if (!x.n) return; const lire = (S, d) => { const R = new Float32Array(d * x.n); for (let i = 0; i < x.n; i++) for (let c = 0; c < d; c++) R[d * i + c] = S.a[S.s * i + S.o + c] * S.k; return R; };
      const n = x.idx ? x.idx.length : x.n, ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = x.idx ? x.idx[i] - x.i0 : i; geo.set(k, G.length); G.push({ p: b64(lire(x.pos, 3)), n: b64(lire(x.nor, 3)), i: b64(ix) }); }
    const N = e.o.isInstancedMesh ? e.o.count : 1; for (let j = 0; j < N; j++) { mw.copy(e.o.matrixWorld); if (e.o.isInstancedMesh) { e.o.getMatrixAt(j, mi); mw.multiply(mi); } I.push({ g: geo.get(k), m: mats.get(e.m), t: mw.elements.slice(), v: e.voile, d: !!(e.m.map && e.m.transparent) || /^decal/.test(e.m.name || '') }); } });
  const c = INSP.camera; return { G, M, I, cam: { m: c.matrixWorld.elements.slice(), p: c.projectionMatrix.elements.slice() }, W: P.tailles.W, H: P.tailles.H, sources: S.sources, sol: S.sol, solC: S.solC, solR: S.solR, fond: S.fond, ciel: PHOTO_PLATEAU.ciel, cielC: PHOTO_PLATEAU.cielC, rep: S.rep, dalle: S.dalle, dalleZ: S.dalleZ, murC: S.murC, rebonds: P.rebonds, expo: S.expo }; }"""

def courbe(c):
    f = lambda x: (x * (1.20 * x + 0.020)) / (x * (1.13 * x + 0.50) + 0.075)
    l = c @ np.array([0.2126, 0.7152, 0.0722]); a = f(c); b = c * (f(l) / np.maximum(l, 1e-6))[..., None]
    y = np.clip(0.45 * a + 0.55 * np.minimum(b, 1), 0, 1)
    return np.where(y < 0.0031308, y * 12.92, 1.055 * np.maximum(y, 1e-6) ** (1 / 2.4) - 0.055)

def png(nom, y): Image.fromarray((np.clip(y, 0, 1) * 255 + 0.5).astype(np.uint8)[::-1]).save(os.path.join(SORTIE, nom))

sujets = []
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=GPU)
    pg = b.new_page(viewport={'width': 1920, 'height': 1080}, device_scale_factor=2)
    pg.goto(adresse(HTML if HTML != 'site' else None, HTML == 'site') + '?photo=1'); attendre(pg)
    pg.evaluate("() => { if (typeof guideClose === 'function') guideClose(); PHOTO.nu = true; }")
    ouvert = None
    for a in A[2:]:
        tete, _, js = a.partition('='); r, _, nom = tete.partition(':')
        if r != ouvert: pg.evaluate("(r) => { if (INSP.on) inspClose(); selectRobot(r); }", r); attendre(pg, r); pg.evaluate("(r) => inspOpen(byId[r])", r); attendre(pg, r); pg.wait_for_timeout(2500); ouvert = r
        if js: pg.evaluate('() => { ' + js + ' }'); attendre(pg)
        pg.evaluate("() => photoArret()"); pg.wait_for_timeout(500)
        pg.wait_for_function('() => window.photoPret === true || PHOTO.erreur', timeout=300000)
        im = pg.evaluate(JS_LINEAIRE % round(1 / ECHELLE)); d = np.frombuffer(base64.b64decode(im['d']), np.float32).reshape(im['h'], im['w'], 3)
        np.save(os.path.join(SORTIE, nom + '_atelier.npy'), d)
        json.dump(pg.evaluate(JS_SCENE), open(os.path.join(SORTIE, nom + '_scene.json'), 'w')); sujets.append(nom); print('exporté :', nom, flush=True)
    b.close()
for nom in sujets:
    subprocess.run([BLENDER, '--background', '--factory-startup', '--python', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reference_cycles_blender.py'), '--', os.path.join(SORTIE, nom + '_scene.json'), os.path.join(SORTIE, nom + '_cycles.npy'), str(ECH), str(ECHELLE)], check=True, stdout=subprocess.DEVNULL)
    a, c = np.load(os.path.join(SORTIE, nom + '_atelier.npy')), np.load(os.path.join(SORTIE, nom + '_cycles.npy'))
    h, w = min(a.shape[0], c.shape[0]), min(a.shape[1], c.shape[1]); a, c = a[:h, :w], c[:h, :w]; expo = json.load(open(os.path.join(SORTIE, nom + '_scene.json')))['expo']
    png(nom + '_atelier.png', courbe(a * expo)); png(nom + '_cycles.png', courbe(c * expo)); L = np.array([0.2126, 0.7152, 0.0722]); la, lc = a @ L, c @ L
    # moyennes sur des pavés de 8 pixels : le bruit des deux calculs s'y éteint, l'écart de lumière reste
    k = 8; pave = lambda x: x[:h // k * k, :w // k * k].reshape(h // k, k, w // k, k).mean((1, 3)); pa, pc = pave(la), pave(lc); q = np.log2(np.maximum(pa, 1e-4) / np.maximum(pc, 1e-4))
    r = np.clip(np.repeat(np.repeat(q, k, 0), k, 1), -1, 1); im = np.stack([0.5 + 0.5 * r, 0.5 - 0.0 * r - 0.35 * abs(r), 0.5 - 0.5 * r], -1); png(nom + '_ecart.png', im)
    ya, yc = courbe(a * expo), courbe(c * expo); print(f"{nom} : luminance moyenne atelier / Cycles {la.mean() / lc.mean():.4f} ; pavés de 8 px : médiane {2 ** np.median(q):.3f}, 90 % des pavés entre {2 ** np.percentile(q, 5):.3f} et {2 ** np.percentile(q, 95):.3f} ; écart moyen à l'écran {abs(pave(ya.mean(-1)) - pave(yc.mean(-1))).mean() * 255:.2f} / 255", flush=True)
