"""Extrait d'un robot, tel que l'inspecteur le montre, tout ce qu'il faut pour auditer son assemblage (assemblage.py).

    py -3.12 outils/audit/extraire_assemblage.py <robot : scara|r6|r3|r2|delta> <dossier de sortie> [site|chemin du HTML autonome] [posture : q1,q2,…]

Ouvre « ?inspecter=<robot> » (par défaut sur le site, dist/, servi en local : c'est lui qui a les organes en pleine qualité), puis écrit :
  pieces.json  : une entrée par maille (pièce d'organe, pièce codée, matière d'un segment) : unité de l'inspecteur, fiche, organe (clé,
                 modèle, axe), segment, matière, nombre de triangles, place dans geometrie.bin, et sa matrice (repère du robot) à la posture
                 de référence (celle de l'inspecteur, ou la posture donnée : d'autres points de la course) puis avec chaque articulation avancée seule d'un pas (1° ou 1 mm) : le mouvement de chaque pièce ;
  geometrie.bin : les triangles de toutes les mailles, en mm dans le repère du robot à la posture de référence (float32, 9 par triangle).
Playwright n'est pas dans outils/.venv : ce script tourne avec le Python du système, comme les captures.
"""
import base64, json, os, sys
from playwright.sync_api import sync_playwright

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(ICI), 'captures'))
from ouvrir import GPU, adresse, attendre  # noqa: E402

PREPARE = """pose => {
  const Q0 = pose || INSP.q0.slice();
  inspSetEx(0); inspDrive(Q0.slice()); INSP.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(INSP.root.matrixWorld).invert();
  const rel = o => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld).toArray();
  const chemin = o => { const L = []; for (let p = o.parent; p && p !== INSP.root; p = p.parent) if (p.name) L.push(p.name); return L.slice(0, 4); };
  window.AUD = { M: INSP.meshes.slice(), rel };
  const R = INSP.R, pas = R.joints.map(j => 1);
  const poses = [Q0.slice()].concat(R.joints.map((j, i) => { const q = Q0.slice(); q[i] += pas[i]; return q; }));
  const mats = poses.map(q => { inspDrive(q); INSP.root.updateMatrixWorld(true); return AUD.M.map(rel); });
  inspDrive(Q0.slice()); INSP.root.updateMatrixWorld(true);
  return { robot: R.id, q0: Q0, ex: INSP.ex, articulations: R.joints.map(j => Object.fromEntries(Object.entries(j).filter(([k, v]) => typeof v !== 'object' && typeof v !== 'function'))),
    mailles: AUD.M.map((o, k) => { const u = o.userData.unit, g = o.geometry, n = g.index ? Math.min(g.drawRange.count, g.index.count - g.drawRange.start) : Math.min(g.drawRange.count, g.attributes.position.count);
      return { k, unite: u.id, fiche: u.key, base: u.base, piece: u.piece, seg: u.seg, cat: u.cat, couche: u.layer, organe: u.org ? { cle: u.org.key, modele: u.org.mod, axe: u.org.i ?? null, uid: u.org.uid } : null,
        matiere: (o.material.userData.ibase || o.material).name || null, nom: o.name || null, chemin: chemin(o), triangles: Math.floor(n / 3) * (o.isInstancedMesh ? o.count : 1), deforme: !!(o.userData.flex || o.morphTargetInfluences),
        matrices: mats.map(m => m[k]) }; }) };
}"""

# triangles d'une maille, dans le repère du robot (mm) : base64 de float32. Une maille à instances (dents d'une courroie, étiquettes de l'écorché) est dépliée : une copie par instance.
MAILLE = """k => { const o = AUD.M[k], g = o.geometry, P = g.attributes.position, I = g.index ? g.index.array : null, a = g.drawRange.start,
    n = 3 * Math.floor((I ? Math.min(g.drawRange.count, I.length - a) : Math.min(g.drawRange.count, P.count - a)) / 3), R = new THREE.Matrix4().fromArray(AUD.rel(o)), v = new THREE.Vector3();
  const copies = o.isInstancedMesh ? Array.from({ length: o.count }, (_, c) => { const m = new THREE.Matrix4(); o.getMatrixAt(c, m); return m.premultiply(R); }) : [R];
  const out = new Float32Array(3 * n * copies.length); let j = 0;
  for (const m of copies) for (let i = 0; i < n; i++, j += 3) { v.fromBufferAttribute(P, I ? I[a + i] : a + i).applyMatrix4(m); out[j] = v.x; out[j + 1] = v.y; out[j + 2] = v.z; }
  const b = new Uint8Array(out.buffer); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
  return btoa(s); }"""


def principal(robot, sortie, html='site', pose=None):
    os.makedirs(sortie, exist_ok=True)
    url = adresse(html) + '?inspecter=' + robot
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, args=GPU if sys.platform == 'win32' else [])
        pg = b.new_page(viewport={'width': 1200, 'height': 800})
        erreurs = []
        pg.on('pageerror', lambda e: erreurs.append(str(e)))
        pg.goto(url); attendre(pg)
        pg.wait_for_function('() => typeof INSP !== "undefined" && INSP.on && INSP.units && INSP.units.length > 0 && robotComplet(INSP.R, 2) && window.atelierCalme === true', timeout=120000)
        pg.wait_for_timeout(500)
        D = pg.evaluate(PREPARE, [float(v) for v in pose.split(',')] if pose else None)
        debut = 0
        with open(os.path.join(sortie, 'geometrie.bin'), 'wb') as f:
            for m in D['mailles']:
                octets = base64.b64decode(pg.evaluate(MAILLE, m['k']))
                assert len(octets) == m['triangles'] * 36, (m['k'], len(octets), m['triangles'])
                f.write(octets)
                m['debut'] = debut
                debut += m['triangles']
        b.close()
    D['source'] = html
    D['erreurs'] = erreurs
    with open(os.path.join(sortie, 'pieces.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(D, f, ensure_ascii=False)
        f.write('\n')
    print(f'{robot} : {len(D["mailles"])} mailles, {len({m["unite"] for m in D["mailles"]})} unités, {debut} triangles ; éclaté {D["ex"]} ; erreurs : {erreurs or "aucune"}')


if __name__ == '__main__':
    principal(*sys.argv[1:5])
