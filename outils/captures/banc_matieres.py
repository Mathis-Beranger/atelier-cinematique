"""Banc d'essai des matières photo : les mêmes pièces d'essai, les mêmes fiches et les mêmes cartes, dans la page et dans Cycles.

    py -3.12 outils/captures/banc_matieres.py captures/<date>_<sujet>              # planche de toutes les fiches (page), puis comparaison page / Cycles
    options : --sans-cycles ; --fiches acier,alu,… (comparaison) ; --rayons 512

Comparaison : douze matières sans défauts (ni rayures, ni poussière), un moyeu tourné et un bloc fraisé, sous l'éclairage de l'inspecteur (INSP_STUDIO).
Cycles suit chaque strie de la carte à raison de plusieurs centaines de rayons par pixel ; la page, elle, lit la carte filtrée, rend à la rugosité la variance perdue
et échantillonne le reflet étiré onze fois. Les deux images doivent se ressembler : c'est la preuve que le calcul rapide est juste. Pour cette comparaison les pièces ne se voient pas entre elles
(banc_cycles.png) ; banc_cycles_complet.png ajoute ombres et reflets d'une pièce dans l'autre, que seul le moteur de lumière photo calcule. Écarts : ecarts.json."""
import argparse, json, math, os, subprocess, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ouvrir import RACINE, adresse, page_atelier
sys.path.insert(0, os.path.join(RACINE, 'outils', 'modeles'))
from capmatieres import MASQUE

COMPARE = 'acier acier_rectifie acier_brunit inox alu laiton alu_brut anodise jaune_fanuc noir_moteur plastique caoutchouc'.split()
PROFIL = [(4, .5), (4.5, 0), (15.4, 0), (16, .6), (16, 7.4), (15.4, 8), (8, 8), (8, 21.4), (7.4, 22), (4.5, 22), (4, 21.5), (4, .5)]      # (rayon, z) en mm
VUE = dict(fov=9.0, dir=(0, -0.62, 0.78))

JS = """([noms, cols, nu, profil, vue]) => {
  if (window.frame && !window.__fr) { window.__fr = window.frame; window.frame = () => {}; }
  const V2 = profil.map(p => new THREE.Vector2(...p)), moyeu = (() => { const P = [], N = [], I = [], n = 160;
    for (let k = 0; k < V2.length - 1; k++) { const a = V2[k], b = V2[k + 1], dr = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dr, dz), nr = dz / l, nz = -dr / l, o = P.length / 3;
      for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); P.push(a.x * c, a.x * s, a.y, b.x * c, b.x * s, b.y); N.push(nr * c, nr * s, nz, nr * c, nr * s, nz); }
      for (let i = 0; i < n; i++) { const q = o + 2 * i; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; })();
  const bloc = new THREE.BoxGeometry(16, 30, 8).toNonIndexed(); bloc.translate(0, 0, 4); const boule = new THREE.SphereGeometry(8, 96, 48);
  const formes = nu ? [[moyeu, -13], [bloc, 15]] : [[boule, -29], [moyeu, -2], [bloc, 25]], pas = nu ? 62 : 82, pasY = nu ? 47 : 60;
  const couleur = n => { const m = GLB.mats.find(m => phmNom(m) === n) || Object.values(T.M).find(m => m.isMeshStandardMaterial && phmNom(m) && phmFiche(phmNom(m)) === phmFiche(n)); return m ? m.color.clone() : new THREE.Color(0.25, 0.27, 0.3); };
  const sc = new THREE.Scene(), L = Math.ceil(noms.length / cols), mats = []; sc.environment = INSP.env;
  const lampe = (c, k, d) => { const l = new THREE.DirectionalLight(c, k); l.position.set(...d).multiplyScalar(2600); sc.add(l); }; lampe(0xfff4e8, INSP_LUM.boite, INSP_STUDIO.boite[0]); lampe(0xeaf2ff, INSP_LUM.contre, INSP_STUDIO.contre[0]); lampe(0xf2f6ff, INSP_LUM.debouchage, INSP_STUDIO.debouchage[0]);
  const info = {}; formes.forEach(([g]) => phmReperes(g, {}));
  noms.forEach((nom, i) => { let k = nom; const f = phmFiche(nom), C = couleur(nom); if (nu) { k = nom + '_nu'; PHM_FICHES[k] = Object.assign({}, f, { ra: 0, do: 0, po: 0, hu: 0, cr: undefined, ar: undefined, voile: 0 }); }
    const m = new THREE.MeshPhysicalMaterial({ color: C, envMap: INSP.env }); if (!phmPoser(m, k)) throw new Error(nom); mats.push(m); info[nom] = { f, teinte: C.toArray() };
    formes.forEach(([g, x]) => { const o = new THREE.Mesh(g, m); o.position.set((i % cols - (cols - 1) / 2) * pas + x, ((L - 1) / 2 - Math.floor(i / cols)) * pasY, g === boule ? 8 : 0); sc.add(o); }); });
  const cam = new THREE.PerspectiveCamera(vue.fov, 16 / 9, 10, 9000), h = Math.max(L * pasY * 0.78 + 12, cols * pas * 9 / 16 * 1.08) / 2, d = h / Math.tan(vue.fov * Math.PI / 360); cam.up.set(0, 0, 1);
  const cible = new THREE.Vector3(0, 0, 5); cam.position.set(...vue.dir).normalize().multiplyScalar(d).add(cible); cam.lookAt(cible); cam.updateMatrixWorld();
  window.__banc = () => { const R = T.renderer; R.setSize(innerWidth, innerHeight, false); R.setClearColor(0x4a4b4d, 1); R.toneMappingExposure = INSP_LUM.expo; R.render(sc, cam); return R.domElement.width + 'x' + R.domElement.height; };
  return { info, studio: INSP_STUDIO, lum: INSP_LUM, formes: formes.map(f => f[1]), pas, pasY, cols, L, cam: { pos: cam.position.toArray(), cible: cible.toArray(), fov: vue.fov }, expo: INSP_LUM.expo, noms,
    ecran: noms.map((n, i) => formes.map(([g, x]) => { const p = new THREE.Vector3((i % cols - (cols - 1) / 2) * pas + x, ((L - 1) / 2 - Math.floor(i / cols)) * pasY, 4).project(cam); return [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5]; })),
    noter: noms.map((n, i) => { const p = new THREE.Vector3((i % cols - (cols - 1) / 2) * pas - 2, ((L - 1) / 2 - Math.floor(i / cols)) * pasY - 26, 0).project(cam); return [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5]; }) }; }"""


def page(dossier, fiches):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b, pg, errs = page_atelier(p, adresse('site') + '?inspecter=r6&qualite=ultra', 3840, 2160); pg.add_style_tag(content=MASQUE)
        pg.wait_for_function("() => PHM.etat === 2 && !PHM.travail && !PHM.equipe", timeout=180000)
        toutes = pg.evaluate("() => Object.keys(PHM_FICHES).filter(k => typeof PHM_FICHES[k] !== 'string')"); infos = {}
        for nom, L, cols, nu in (('banc_toutes', toutes, 9, False), ('banc_page', fiches, 4, True)):
            infos[nom] = pg.evaluate(JS, [L, cols, nu, PROFIL, VUE]); pg.wait_for_timeout(500); pg.wait_for_function('() => !PHM.travail', timeout=180000)
            pg.evaluate('() => __banc()'); pg.wait_for_timeout(2500); print(nom, len(L), 'matières', pg.evaluate('() => __banc()')); pg.wait_for_timeout(400)
            pg.screenshot(path=os.path.join(dossier, nom + '.png'))
        print(errs[:6]); b.close()
    legende(os.path.join(dossier, 'banc_toutes.png'), infos['banc_toutes']); return infos['banc_page']


def legende(f, info):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.open(f).convert('RGB'); d = ImageDraw.Draw(im); police = ImageFont.load_default(30); W, H = im.size
    for n, e in zip(info['noms'], info['noter']): d.text((e[0] * W, e[1] * H), n, fill=(235, 235, 235), font=police, anchor='mm')
    im.save(f)


def ton(lin, expo):
    """ACESFilmicToneMapping de three.js r128, puis sRGB : l'image de Cycles passe par la même courbe que la page."""
    import numpy as np
    A = np.array([[.59719, .35458, .04823], [.076, .90834, .01566], [.0284, .13383, .83777]]); B = np.array([[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605], [-.00327, -.07276, 1.07602]])
    c = (np.maximum(lin, 0) * expo / 0.6) @ A.T; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081); c = np.clip(c @ B.T, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def cycles(dossier, info, rayons):
    import numpy as np
    from PIL import Image
    import cuisson
    info.update(profil=PROFIL, rayons=rayons, cartes=os.path.join(RACINE, 'glb_site', 'matieres'), sortie=os.path.join(tempfile.mkdtemp(), 'banc.npy'))
    j = os.path.join(os.path.dirname(info['sortie']), 'banc.json')
    with open(j, 'w', encoding='utf-8') as f: json.dump(info, f)
    r = subprocess.run([cuisson.blender(), '-b', '--factory-startup', '-P', os.path.join(RACINE, 'outils', 'modeles', 'blender', 'banc_matieres.py'), '--', j], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if not os.path.isfile(info['sortie']): sys.exit((r.stdout + r.stderr)[-3000:])
    def lire(f, nom):
        q = np.load(f); a = q[..., 3:]; c = ton(q[..., :3] / np.maximum(a, 1e-4), info['expo']) * a + (1 - a) * np.array([74, 75, 77]) / 255; c = (np.clip(c, 0, 1) * 255 + .5).astype(np.uint8); Image.fromarray(c).save(os.path.join(dossier, nom + '.png')); return c
    lire(info['sortie'].replace('.npy', '_complet.npy'), 'banc_cycles_complet'); im = lire(info['sortie'], 'banc_cycles')
    # Écart de chaque matière : couleur moyenne (après la courbe) et contraste d'une vignette autour de chaque pièce, page contre Cycles
    pg = np.asarray(Image.open(os.path.join(dossier, 'banc_page.png')).convert('RGB').resize((im.shape[1], im.shape[0]), Image.LANCZOS)).astype(float); im = im.astype(float); H, W = im.shape[:2]; E = {}
    for n, e in zip(info['noms'], info['ecran']):
        L = []
        for x, y in e:
            t = slice(int(y * H - .045 * H), int(y * H + .045 * H)), slice(int(x * W - .02 * W), int(x * W + .02 * W)); a, b = pg[t].reshape(-1, 3), im[t].reshape(-1, 3)
            L.append(dict(page=[round(float(v)) for v in a.mean(0)], cycles=[round(float(v)) for v in b.mean(0)], contraste=[round(float(a.mean(1).std()), 1), round(float(b.mean(1).std()), 1)]))
        E[n] = L; print(f'{n:16s}', ' | '.join(f"page {o['page']} Cycles {o['cycles']} contraste {o['contraste']}" for o in L))
    with open(os.path.join(dossier, 'ecarts.json'), 'w', encoding='utf-8') as f: json.dump(E, f, indent=1)
    planche = Image.new('RGB', (3840, 2160 * 2 + 0)); planche.paste(Image.open(os.path.join(dossier, 'banc_page.png')).convert('RGB').resize((3840, 2160)), (0, 0)); planche.paste(Image.open(os.path.join(dossier, 'banc_cycles.png')).resize((3840, 2160)), (0, 2160)); planche.save(os.path.join(dossier, 'banc_page_sur_cycles.png'))


def main():
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('dossier'); ap.add_argument('--sans-cycles', action='store_true'); ap.add_argument('--fiches', default=','.join(COMPARE)); ap.add_argument('--rayons', type=int, default=512)
    a = ap.parse_args(); os.makedirs(a.dossier, exist_ok=True); info = page(a.dossier, a.fiches.split(','))
    if not a.sans_cycles: cycles(a.dossier, info, a.rayons)


if __name__ == '__main__':
    main()
