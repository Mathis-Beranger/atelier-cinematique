"""Textures du site (09_scene.js, src/decor/decor.js) : cartes cuites et relief du décor sur un ou deux canaux, images décodées rendues après leur envoi,
images nettes posées en tâche de fond, et tout relu si la carte graphique est perdue."""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilote_chromium import ScenePage

# ici : fonctions partagées par les contrôles (chacun est évalué seul)
ICI = """const cuites = [...GLB_TEX.values()], decor = DECOR.tex.map(e => e.t), P = T.renderer.properties, partie = t => P.get(t).__version === t.version,
  cotes = () => cuites.map(t => t.cote || 0).concat(decor.map(t => t.cote || 0)), lourdes = () => cuites.concat(decor).filter(t => partie(t) && t.image && t.image.width > 1).length;"""
CONTROLES = {
    'formats': "(() => { " + ICI + """ const n = f => cuites.filter(t => t.format === f).length, relief = new Set(Object.values(DECOR.mats).map(m => m.normal).concat(Object.values(DECOR.models).flatMap(M => M.parts.map(p => p.m.normalMap))).filter(Boolean));
        return { cuites: cuites.length, deux: n(THREE.RGFormat), un: n(THREE.RedFormat), relief: relief.size, reliefDeux: [...relief].filter(t => t.format === THREE.RGFormat).length }; })()""",
    'rendues': "(() => { " + ICI + " return { parties: cuites.concat(decor).filter(partie).length, lourdes: lourdes(), attendues: cuites.filter(t => t.attendue).length }; })()",
    'nettes': """(() => { const N = DONNEES.decor.net, c = i => Math.max(...DECOR.tex.filter(e => e.i === i).map(e => e.t.cote));
        return { fait: !!(DECOR.net && DECOR.net.fait), n: N.images.length, floues: N.images.filter(e => DECOR.tex.some(x => x.i === e.i) && c(e.i) < e.cote).length, reste: DON.images.has(N.fichier) }; })()""",
    'pentes': "(() => { let sans = 0, n = 0; GLB.mats.forEach(m => { if (!m.normalMap) return; n++; const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(sh, T.renderer); if (!sh.fragmentShader.includes('#define PENTES')) sans++; }); return { n, sans, morceau: /ifdef PENTES/.test(THREE.ShaderChunk.normal_fragment_maps) && /ifdef PENTES/.test(THREE.ShaderChunk.clearcoat_normal_fragment_maps) }; })()",
    'perte': "(async () => { " + ICI + """ const W = ms => new Promise(f => setTimeout(f, ms)), avant = cotes().join(), x = T.renderer.getContext().getExtension('WEBGL_lose_context');
        x.loseContext(); await W(500); x.restoreContext(); await W(1500); for (let i = 0; i < 300 && (window.atelierCalme === false || !(DECOR.net && DECOR.net.fait)); i++) await W(100);
        await W(500); return { memes: cotes().join() === avant, attendues: cuites.filter(t => t.attendue).length, perdu: !!T.perdu }; })()""",
}


class TexturesSite(ScenePage, unittest.TestCase):
    CONTROLES, SITE, PARAMS, CALME, PAUSE, DELAI = CONTROLES, True, '?machine=forte&qualite=haute#r6', True, 1000, 200

    def test_canaux(self):
        f = self.val('formats')
        self.assertGreater(f['cuites'], 4); self.assertEqual(f['deux'] + f['un'], f['cuites']); self.assertGreater(f['relief'], 30); self.assertEqual(f['reliefDeux'], f['relief'])

    def test_images_decodees_rendues(self):
        r = self.val('rendues')
        self.assertGreater(r['parties'], 80); self.assertEqual(r['lourdes'], 0); self.assertEqual(r['attendues'], 0)

    def test_images_nettes_posees(self):
        n = self.val('nettes')
        self.assertTrue(n['fait']); self.assertGreater(n['n'], 50); self.assertEqual(n['floues'], 0); self.assertFalse(n['reste'], 'le fichier lu est rendu')

    def test_troisieme_canal_des_pentes(self):
        p = self.val('pentes')
        self.assertTrue(p['morceau']); self.assertGreater(p['n'], 10); self.assertEqual(p['sans'], 0)

    def test_carte_graphique_perdue(self):
        self.assertEqual(self.val('perte'), {'memes': True, 'attendues': 0, 'perdu': False})


if __name__ == '__main__':
    unittest.main()
