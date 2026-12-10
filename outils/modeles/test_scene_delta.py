"""Petites pièces du Delta (étape 7, 2026-12-10) dans Chromium : visserie, joints, bouchons, platines (src/app/09_scene.js, piecesDelta).

Reconstruit le HTML, puis évalue des contrôles dans la page (le pilote et ses outils viennent de test_scene_robots.py, qu'on ne modifie pas).
Les tests sont sautés s'il n'y a pas de Playwright.

Ce qu'on vérifie :
  - le nombre de pièces de chaque fiche, au rayon de base par défaut (200) et aux deux bouts du curseur (120 et 300) : le modèle se reconstruit sans erreur ;
  - les places : les douze vis du capot sont sur le contour de la collerette, à 68 de l'enveloppe des centres, à égale distance les unes des autres et à trois fois la même place
    quand on tourne de 120° ; les vis M10 sont sur leur oreille, hors de la collerette ; les vis M12 sont dans la patte, à travers les platines ;
  - les connecteurs R3.MPi / R3.FBi : les embases sont sur le dos de chaque moteur, les prises posées sur elles, le câble de puissance part du manchon de sa prise et celui du codeur le rejoint ;
  - les bras sont en tissu de carbone (matière « carbonTissu », texture dessinée à l'exécution, sans couture : sa période de quatre mèches divise la tuile) ;
  - aucun volume nouveau ne gêne un volume mobile : sur une grille de postures de tout l'intervalle des articulations (θ de −40° à 95°, postures que DELTA.poseErr accepte),
    la distance de chaque point des tiges, rotules, bras et de la plateforme à chaque pièce nouvelle (et aux câbles des moteurs) reste positive (le jeu le plus faible est affiché).
"""
import json, os, subprocess, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_scene_robots import PILOTE, PY, RACINE

FICHES = ['delta_vis_capot', 'delta_joint_vis_capot', 'delta_joint_creux', 'delta_vis_bloc', 'delta_bouchon_huile', 'delta_vis_bras', 'delta_cache_vk',
          'delta_bride_bras', 'delta_bague_bras', 'delta_platine_cadre', 'delta_vis_m12', 'delta_embase_puissance', 'delta_prise_puissance', 'delta_embase_codeur', 'delta_prise_codeur']

CONTROLES = {
    # [nombre de groupes, nombre d'enfants, nombre de maillages] de chaque fiche nouvelle, au rayon de base 200 puis 120 et 300 (modèle reconstruit), puis retour à 200
    'comptes': """(() => { selectRobot('delta');
        const R = ROBOTS.find(r => r.id === 'delta'), FI = %s, out = {}, rb0 = DELTA.Rb;
        const lire = () => { const c = {}; FI.forEach(f => c[f] = [0, 0, 0]);
          R.body.root.traverse(o => { const f = o.userData.fi; if (!FI.includes(f)) return;
            if (o.isMesh) { if (!(o.parent && o.parent.userData.fi === f)) c[f][0]++; c[f][1]++; c[f][2]++; return; }
            c[f][0]++; c[f][1] += o.children.length; o.traverse(m => { if (m.isMesh) c[f][2]++; }); }); return c; };
        for (const rb of [200, 120, 300, 200]) { DELTA.Rb = rb; rebuildBody(R); out[rb + (out[rb] ? 'b' : '')] = lire(); }
        DELTA.Rb = rb0; rebuildBody(R); return out; })()""" % json.dumps(FICHES),
    # places : repère du robot, au rayon de base 200
    'places': """(() => { selectRobot('delta');
        const R = ROBOTS.find(r => r.id === 'delta'), root = R.body.root, S = DELTA_SITE, ears = R.body.ears, V = (x, y, z) => new THREE.Vector3(x, y, z);
        const capPoly = ears.flatMap(e => [e[0] * 0.55, e[1] * 0.55]); root.updateMatrixWorld(true);
        const grp = f => { const L = []; root.traverse(o => { if (o.userData.fi === f && !o.isMesh) L.push(o); }); return L; };
        const centre = (o, d) => { const b = new THREE.Box3().setFromObject(o); return b.getCenter(V(0, 0, 0)); };
        // douze vis du capot : leur place est celle de leur enfant (groupe posé en x, y, z)
        const vc = grp('delta_vis_capot')[0].children.map(c => c.position.toArray());
        const d68 = vc.map(p => polyDist(p[0], p[1], capPoly)), ang = vc.map(p => Math.atan2(p[1], p[0]));
        const pas = vc.map((p, i) => { const q = vc[(i + 1) % vc.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
        const rot = vc.map(p => { const c = Math.cos(2 * Math.PI / 3), s = Math.sin(2 * Math.PI / 3), x = c * p[0] - s * p[1], y = s * p[0] + c * p[1];
          return Math.min(...vc.map(q => Math.hypot(q[0] - x, q[1] - y))); });
        // vis M10 : leurs têtes (groupes enfants hors rondelles) sont-elles sur l'oreille et hors de la collerette ?
        const m10 = []; grp('delta_vis_bloc').forEach(g => g.children.forEach(c => { if (!c.isMesh) { const p = c.position; m10.push([p.x, p.y, p.z, Math.min(...ears.map(e => Math.hypot(p.x - e[0], p.y - e[1]) - e[2])), polyDist(p.x, p.y, capPoly)]); } }));
        // vis M12 : dans la patte, sur les platines
        const m12 = grp('delta_vis_m12')[0].children.map(c => c.position.toArray());
        const plat = []; root.traverse(o => { if (o.userData.fi === 'delta_platine_cadre' && o.isMesh) plat.push(new THREE.Box3().setFromObject(o)); });
        const tab = S.carter.tab, pat = [Math.min(...tab.map(c => c[0] - c[2])), Math.max(...tab.map(c => c[0] + c[2])), Math.min(...tab.map(c => c[1] - c[2])), Math.max(...tab.map(c => c[1] + c[2]))];
        return { vc, d68, pas, rot, m10, m12, plat: plat.map(b => [b.min.toArray(), b.max.toArray()]), pat, poutre: S.boxes[3], carter: [S.carter.z0, S.carter.z1] };
    })()""",
    # connecteurs : boîtes dans le repère du pivot de leur moteur (x radial, y selon l'axe du moteur, z vertical), au rayon de base 200, plus la matière des bras et la tuile du tissu
    'connecteurs': """(() => { selectRobot('delta');
        const R = ROBOTS.find(r => r.id === 'delta'), body = R.body, root = body.root; root.updateMatrixWorld(true);
        const boite = (o, pv) => { const bx = new THREE.Box3(), M = new THREE.Matrix4().copy(pv.matrixWorld).invert();
          o.traverse(m => { if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); bx.union(new THREE.Box3().copy(m.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, m.matrixWorld))); });
          return [bx.min.toArray(), bx.max.toArray()]; };
        const proche = o => { const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); let k = 0, d = 1e9;
          body.pivs.forEach((p, i) => { const e = p.getWorldPosition(new THREE.Vector3()).distanceTo(c); if (e < d) { d = e; k = i; } }); return k; };
        const out = { embase_p: [], prise_p: [], embase_c: [], prise_c: [], dos: [], cables: [], bras: [], tissu: null };
        const cle = { delta_embase_puissance: 'embase_p', delta_prise_puissance: 'prise_p', delta_embase_codeur: 'embase_c', delta_prise_codeur: 'prise_c' };
        root.traverse(g => { const k = cle[g.userData.fi]; if (!k || g.isMesh) return; const i = proche(g), sv = g.parent.parent;
          out[k][i] = { sur_le_moteur: !!(sv && sv.userData.servoDelta), boite: boite(g, body.pivs[i]) }; });
        body.pivs.forEach((p, i) => { const sv = p.children.find(c => c.userData.servoDelta), bx = new THREE.Box3(), M = new THREE.Matrix4().copy(p.matrixWorld).invert();       // dos du moteur : y le plus grand de son enveloppe, sans les embases
          sv.traverse(m => { if (!m.isMesh) return; for (let a = m; a !== sv; a = a.parent) if (a.userData.fi) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
            bx.union(new THREE.Box3().copy(m.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, m.matrixWorld))); }); out.dos[i] = bx.max.y; });
        root.children.forEach(o => { if (o.isMesh && o.material === T.M.cable) { const loc = pt => { const w = o.localToWorld(pt.clone()); let k = body.pivs[0], d = 1e9; body.pivs.forEach(p => { const e = p.getWorldPosition(new THREE.Vector3()).distanceTo(w); if (e < d) { d = e; k = p; } }); return k.worldToLocal(w).toArray(); };
          const pa = o.geometry.parameters.path; out.cables.push([o.geometry.parameters.radius, loc(pa.getPoint(0)), loc(pa.getPoint(1))]); } });
        body.swings.forEach(sw => sw.traverse(m => { if (m.isMesh && m.userData && m.parent === sw && m.geometry.type === 'ExtrudeGeometry') out.bras.push(m.material === T.M.carbonTissu); }));
        const t = T.M.carbonTissu.map; out.tissu = { repeat: t.repeat.toArray(), w: t.image.width, h: t.image.height, wrap: [t.wrapS, t.wrapT], coat: T.M.carbonTissu.clearcoat };
        return out; })()""",
    # balayage : jeu minimal entre les volumes mobiles (tiges, rotules, bras, plateforme) et chaque famille de pièces nouvelles, sur une grille de postures acceptées par DELTA.poseErr
    'balayage': """(() => { selectRobot('delta');
        const R = ROBOTS.find(r => r.id === 'delta'), body = R.body, root = body.root, S = DELTA_SITE, V = (x, y, z) => new THREE.Vector3(x, y, z);
        const q0 = (R.qv || R.q).slice(), capPoly = body.ears.flatMap(e => [e[0] * 0.55, e[1] * 0.55]);
        root.updateMatrixWorld(true);
        const FAM = { capot: ['delta_vis_capot', 'delta_joint_vis_capot'], bloc: ['delta_vis_bloc'], bouchons: ['delta_bouchon_huile'], bride: ['delta_bride_bras', 'delta_bague_bras'], fixation: ['delta_platine_cadre', 'delta_vis_m12'], connecteurs: ['delta_embase_puissance', 'delta_embase_codeur', 'delta_prise_puissance', 'delta_prise_codeur'] };
        // une boîte par enfant direct de chaque groupe (une vis et sa rondelle, une bague…), serrée autour d'elle ; pour les pièces portées par un pivot (bouchons, bride, bague), dans le
        // repère du pivot, où elles sont alignées sur les axes (dans le monde, la boîte d'une bague penchée serait bien plus grosse qu'elle)
        const boite = (o, pv) => { const bx = new THREE.Box3(), M = pv ? new THREE.Matrix4().copy(pv.matrixWorld).invert() : new THREE.Matrix4();
          o.traverse(m => { if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); bx.union(new THREE.Box3().copy(m.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, m.matrixWorld))); }); return bx; };
        const proche = o => { const c = new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0)); let k = body.pivs[0], d = 1e9; body.pivs.forEach(p => { const e = p.getWorldPosition(V(0, 0, 0)).distanceTo(c); if (e < d) { d = e; k = p; } }); return k; };
        const boites = [];
        for (const [fam, L] of Object.entries(FAM)) root.traverse(g => { if (!L.includes(g.userData.fi)) return;
          const pv = body.pivs.includes(g.parent) ? g.parent : (/^delta_(prise|embase)/.test(g.userData.fi) ? proche(g) : null);        // une prise est dans le repère jumeau du pivot de son moteur, une embase dans celui du servomoteur : dans les deux cas on compte dans le repère du pivot
          if (g.isMesh) { boites.push([fam, boite(g, pv), pv]); return; }
          g.children.forEach(c => boites.push([fam, boite(c, pv), pv])); });
        const bd = (p, b) => Math.hypot(Math.max(b.min.x - p.x, 0, p.x - b.max.x), Math.max(b.min.y - p.y, 0, p.y - b.max.y), Math.max(b.min.z - p.z, 0, p.z - b.max.z));
        const lip = (p) => Math.hypot(Math.max(polyDist(p.x, p.y, capPoly) - 82, 0), Math.max(84.5 - p.z, 0, p.z - 88.5));              // collerette du capot
        const cordon = (p) => Math.max(Math.hypot(polyDist(p.x, p.y, capPoly) - 76.5, p.z - 83) - 3, 0);                                   // joint torique
        const cache = (p, piv) => { const l = piv.worldToLocal(p.clone()); return Math.hypot(Math.max(Math.hypot(l.x, l.z) - 28.5, 0), Math.max(-29.5 - l.y, l.y + 20, 0)); };     // cache et vis du bras : cylindre autour de l'axe
        const balles = []; root.traverse(o => { if (o.isMesh && o.userData.fi === 'rotule') balles.push(o); });
        // câbles des moteurs et de la baie : sommets de leurs tubes (sur la surface), rayon de la section retiré ; une boîte englobante écarte d'emblée les points lointains
        const cables = []; root.children.forEach(o => { if (o.isMesh && o.material === T.M.cable) { const p = o.geometry.getAttribute('position'), r = o.geometry.parameters.radius, v = [], m = o.matrixWorld;
          for (let i = 0; i < p.count; i += 2) v.push(V(p.array[3 * i], p.array[3 * i + 1], p.array[3 * i + 2]).applyMatrix4(m)); cables.push([v, new THREE.Box3().setFromPoints(v), r]); } });
        const mini = { capot: 1e9, collerette: 1e9, cordon: 1e9, bloc: 1e9, bouchons: 1e9, bride: 1e9, fixation: 1e9, cache_bras: 1e9, connecteurs: 1e9, cables: 1e9 }, pire = {};
        const note = (k, d, q) => { if (d < mini[k]) { mini[k] = d; pire[k] = q.map(v => Math.round(v)); } };
        const tp = new THREE.Vector3(), a = V(0, 0, 0), b = V(0, 0, 0), pts = [];
        const gr = [-40, -25, -10, 5, 20, 35, 50, 65, 80, 95]; let n = 0;
        for (const q1 of gr) for (const q2 of gr) for (const q3 of gr) {
          const q = [q1, q2, q3]; if (DELTA.poseErr(q)) continue; n++;
          body.set(q); R.g3.updateMatrixWorld(true); pts.length = 0;
          body.rods.forEach(r => { r.localToWorld(a.set(0, -0.5, 0)); r.localToWorld(b.set(0, 0.5, 0)); const L = a.distanceTo(b), k = Math.ceil(L / 30); for (let i = 0; i <= k; i++) pts.push([a.clone().lerp(b, i / k), S.rodR]); });
          balles.forEach(o => pts.push([o.getWorldPosition(V(0, 0, 0)), S.ballR + 2]));
          body.swings.forEach(sw => { for (let i = 0; i <= 12; i++) { const x = DELTA.La * i / 12, r = 28 + (20 - 28) * i / 12; for (const y of [-15, 0, 15]) for (const z of [-r, 0, r]) pts.push([sw.localToWorld(V(x, y, z)), 0]); } });
          pts.push([body.plat.getWorldPosition(V(0, 0, 0)), 80]);
          for (const [p, rad] of pts) {
            note('collerette', lip(p) - rad, q); note('cordon', cordon(p) - rad, q);
            for (const [v, bb, r] of cables) { if (bb.distanceToPoint(p) - rad > 60) continue; let d = 1e9; for (const w of v) d = Math.min(d, w.distanceTo(p)); note('cables', d - rad - 4, q); }      // 4 mm : demi-pas des sommets
            const pl = body.pivs.map(pv => pv.worldToLocal(p.clone()));
            for (const [fam, bx, pv] of boites) note(fam, bd(pv ? pl[body.pivs.indexOf(pv)] : p, bx) - rad, q);
            body.pivs.forEach(piv => { if (p.distanceTo(piv.getWorldPosition(tp)) < 120) note('cache_bras', cache(p, piv) - rad, q); });
          }
        }
        R.body.set(q0); R.g3.updateMatrixWorld(true);
        return { postures: n, mini, pire };
    })()""",
}


class SceneDelta(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if subprocess.run(PY + ['-c', 'import playwright'], capture_output=True).returncode:
            raise unittest.SkipTest('pas de Playwright sur ce poste')
        subprocess.run(PY + [os.path.join(RACINE, 'outils', 'construire.py')], check=True, capture_output=True)
        url = 'file:///' + os.path.join(RACINE, 'atelier_autonome.html').replace(os.sep, '/').lstrip('/')
        r = subprocess.run(PY + ['-X', 'utf8', '-c', PILOTE, url], input=json.dumps(CONTROLES), capture_output=True, text=True, encoding='utf-8', timeout=420)
        ligne = next((l for l in r.stdout.splitlines() if l.startswith('@@')), None)
        if ligne is None:
            raise RuntimeError(r.stderr[-1500:])
        cls.res = json.loads(ligne[2:])

    def val(self, nom):
        v = self.res[nom]
        if isinstance(v, dict) and 'erreur' in v:
            self.fail(v['erreur'])
        return v

    def test_aucune_erreur_console(self):
        self.assertEqual(self.res['erreurs_console'], [])

    def test_nombre_de_pieces_a_tous_les_rayons_de_base(self):
        c = self.val('comptes')
        # fiche : [groupes, enfants, maillages] à Rb = 200 (complet)
        attendu = {
            'delta_vis_capot': [1, 12, None], 'delta_joint_vis_capot': [1, 24, None], 'delta_joint_creux': [1, 1, 1], 'delta_vis_bloc': [3, 24, None],
            'delta_bouchon_huile': [3, 12, None], 'delta_vis_bras': [3, 36, None], 'delta_cache_vk': [3, 3, 3], 'delta_bride_bras': [3, 3, 3], 'delta_bague_bras': [3, 3, 3],
            'delta_platine_cadre': [2, 2, 2], 'delta_vis_m12': [1, 2, None]}
        for f, (g, e, m) in attendu.items():
            self.assertEqual(c['200'][f][:2], [g, e], f)
            self.assertEqual(c['200b'][f], c['200'][f], f'{f} : le modèle reconstruit n\'est pas identique')
            if m is not None:
                self.assertEqual(c['200'][f][2], m, f)
        # aux bouts du curseur : tout le reste est là ; les vis M10 qui tomberaient sous la collerette du capot sont omises (à Rb = 120, les oreilles sont presque sous le capot :
        # il n'en reste aucune), elles sont toutes là à Rb = 300
        for rb in ('120', '300'):
            for f in attendu:
                if f == 'delta_vis_bloc':
                    self.assertLessEqual(c[rb][f][1], 24, f'{f} à Rb = {rb}')
                else:
                    self.assertEqual(c[rb][f][:2], c['200'][f][:2], f'{f} à Rb = {rb}')
        self.assertEqual(c['300']['delta_vis_bloc'][1], 24)

    def test_vis_du_capot_regulieres_sur_la_collerette(self):
        p = self.val('places')
        self.assertEqual(len(p['vc']), 12)
        for d in p['d68']:
            self.assertAlmostEqual(d, 68, delta=0.05)                       # sur le contour élargi de 68
        pas = p['pas']
        self.assertLess(max(pas) / min(pas), 1.5)                           # douze vis, pas d'amas ni de trou
        for e in p['rot']:
            self.assertLess(e, 0.05)                                        # la même répartition tournée de 120°

    def test_vis_m10_sur_les_oreilles_hors_de_la_collerette(self):
        p = self.val('places')
        self.assertEqual(len(p['m10']), 12)
        for x, y, z, d_oreille, d_capot in p['m10']:
            self.assertLess(d_oreille, -10)                                 # la rondelle (Ø 20) tient dans le cercle de l'oreille
            self.assertGreater(d_capot, 82 + 10)                            # hors de la collerette (r 82), rondelle comprise
            self.assertAlmostEqual(z, 82)

    def test_vis_m12_dans_la_patte_a_travers_les_platines(self):
        p = self.val('places')
        z1 = p['carter'][1]
        self.assertEqual(len(p['m12']), 2)
        pat, B = p['pat'], p['poutre']
        self.assertEqual(len(p['plat']), 2)
        for (x, y, z) in p['m12']:
            self.assertTrue(pat[0] + 20 < x < pat[1] and pat[2] < y < pat[3])          # au moins 20 de prise en bout de patte
            self.assertTrue(any(mn[0] <= x <= mx[0] and mn[1] <= y <= mx[1] for mn, mx in p['plat']))
        for mn, mx in p['plat']:
            self.assertAlmostEqual(mn[2], z1, delta=0.01)                   # posées sur la patte (dessus du bâti)
            self.assertAlmostEqual(mx[2], B[5], delta=0.01)                 # et au niveau du dessus de la poutre
            self.assertAlmostEqual(mn[0], B[1], delta=0.01)                 # contre la poutre

    def test_connecteurs_sur_le_dos_des_moteurs_cables_branches(self):
        c = self.val('connecteurs')
        for k in ('embase_p', 'embase_c', 'prise_p', 'prise_c'):
            self.assertEqual(len([e for e in c[k] if e]), 3, k)                                  # un de chaque par moteur
        for i in range(3):
            dos = c['dos'][i]
            for k in ('embase_p', 'embase_c'):
                mn, mx = c[k][i]['boite']
                self.assertTrue(c[k][i]['sur_le_moteur'])                                       # l'embase est accrochée au servomoteur : elle le suit dans la vue éclatée
                self.assertAlmostEqual(mn[1], dos, delta=0.1)                                    # posée sur le dos du moteur
                self.assertTrue(-21 <= mn[0] and mx[0] <= 21 and -21 <= mn[2] and mx[2] <= 21, f'{k} {i} : hors du dos du moteur {mn} {mx}')
            # la prise de puissance coiffe son embase (même axe, posée sur la platine de 3 mm), celle du codeur de même
            for p, e in (('prise_p', 'embase_p'), ('prise_c', 'embase_c')):
                self.assertAlmostEqual(c[p][i]['boite'][0][1], c[e][i]['boite'][0][1] + 3, delta=0.1, msg=p)
                self.assertAlmostEqual((c[p][i]['boite'][0][0] + c[p][i]['boite'][1][0]) / 2, 0, delta=0.1)
            # les deux connecteurs ne se touchent pas (la platine de puissance finit à z = −3, celle du codeur commence à z = −7)
            self.assertLess(c['embase_c'][i]['boite'][1][2], c['embase_p'][i]['boite'][0][2] - 2)
        # câbles : les trois de puissance (rayon 5) naissent dans le manchon de leur prise (y de 133,5 à 146,5), ceux du codeur (rayon 2) dans le capot de la leur
        r5 = [(d, f) for r, d, f in c['cables'] if r == 5]
        r2 = [(d, f) for r, d, f in c['cables'] if r == 2]
        self.assertEqual((len(r5), len(r2)), (3, 3))
        for (x, y, z), _ in r5:
            self.assertAlmostEqual(x, 0, delta=0.1); self.assertAlmostEqual(z, 8, delta=0.1); self.assertTrue(133.5 < y < 146.6, y)       # dans le manchon de la prise de puissance
        for (x, y, z), (xf, yf, zf) in r2:
            self.assertAlmostEqual(x, 0, delta=0.1); self.assertAlmostEqual(z, -13, delta=0.1); self.assertTrue(126.5 < y < 134, y)        # dans le manchon de la prise du codeur
            self.assertAlmostEqual(xf, 0, delta=0.1); self.assertAlmostEqual(yf, 162, delta=0.1); self.assertAlmostEqual(zf, 22, delta=0.1)   # et finit dans le câble de puissance

    def test_bras_en_tissu_de_carbone_sans_couture(self):
        c = self.val('connecteurs')
        self.assertEqual(c['bras'], [True, True, True])                                          # les trois bras
        t = c['tissu']
        self.assertEqual(t['w'], t['h'])
        self.assertEqual(t['wrap'], [1000, 1000])                                                # THREE.RepeatWrapping
        self.assertAlmostEqual(t['repeat'][0], 1 / 44.8, places=6)                               # 16 mèches de 2,8 mm par tuile ; le sergé a une période de 4 mèches : 44,8 / 4 = 11,2 mm
        self.assertEqual(t['coat'], 1)                                                           # vernis brillant

    def test_aucune_piece_nouvelle_ne_gene_un_volume_mobile(self):
        b = self.val('balayage')
        self.assertGreater(b['postures'], 200)
        for k, d in b['mini'].items():
            self.assertGreater(d, 0.5, f'{k} : jeu {d:.2f} mm à la posture {b["pire"].get(k)}')
        print('\n  jeu le plus faible sur', b['postures'], 'postures :', {k: round(v, 1) for k, v in b['mini'].items()})


if __name__ == '__main__':
    unittest.main()
