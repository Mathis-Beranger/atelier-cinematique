"""Captures 3840 × 2160 des matières photo (src/app/09_matieres_photo.js) dans l'inspecteur, interface masquée : un robot entier, un ensemble
(servo, hd, rv, vis…) ou un sous-ensemble, de près. Un seul Chromium pour toutes les vues.

    py -3.12 outils/captures/capmatieres.py captures/<date>_<sujet> r6 r6:servo r6:servo/codeur r2:hd "r6:servo@0.6,1,-0.8,0.5"
    options : --sans (rendu de référence : ?matieres=0, pour l'avant / après), --auto (qualité Auto au lieu d'ultra), --autonome,
              --js "…" (exécuté après l'ouverture), --variante nom=js (une image de plus par vue, pour un réglage), --liste (ensembles et sous-ensembles de chaque robot demandé), --taille 3840x2160

Vue : robot[:ensemble[/sous-ensemble]][@recul[,dx,dy,dz]] ; recul : 1 = l'objet emplit l'image ; dx, dy, dz : direction d'où l'on regarde."""
import argparse, os, re, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from ouvrir import adresse, attendre, page_atelier

MASQUE = '#insp > *:not(#inspGl):not(:has(#inspGl)), #inspTip, #inspLabs, #charge { display: none !important; } #inspGl { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; }'
PRET = "() => window.atelierCalme !== false && (!window.PHM_ETAT || PHM_ETAT())"


def main():
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('dossier'); ap.add_argument('vues', nargs='+')
    ap.add_argument('--sans', action='store_true'); ap.add_argument('--auto', action='store_true'); ap.add_argument('--autonome', action='store_true')
    ap.add_argument('--js', default=''); ap.add_argument('--liste', action='store_true'); ap.add_argument('--taille', default='3840x2160'); ap.add_argument('--suffixe', default='')
    ap.add_argument('--variante', action='append', default=[], help='nom=js : une image de plus par vue, après ce js (essais de réglage)')
    a = ap.parse_args(); L, H = map(int, a.taille.split('x')); os.makedirs(a.dossier, exist_ok=True)
    vues = []
    for v in a.vues:
        m = re.fullmatch(r'(\w+)(?::([\w-]+))?(?:/([\w-]+))?(?:@([-\d.,]+))?', v)
        if not m: sys.exit('vue illisible : ' + v)
        n = [float(x) for x in (m[4] or '').split(',') if x]; vues.append((v, m[1], m[2], m[3], n[0] if n else None, n[1:4] if len(n) >= 4 else None))
    with sync_playwright() as p:
        url = adresse(None if a.autonome else 'site') + f'?inspecter={vues[0][1]}' + ('' if a.auto else '&qualite=ultra') + ('&matieres=0' if a.sans else '')
        b, pg, errs = page_atelier(p, url, L, H); pg.add_style_tag(content=MASQUE)
        pg.evaluate("() => { guideClose(); INSP.peelTo = null; INSP.exTo = null; INSP.labs = false; inspLabels(); window.inspResize = () => { const w = innerWidth, h = innerHeight; T.renderer.setSize(w, h, false); Object.assign(INSP, { w, h, free: { w, h } }); INSP.camera.aspect = w / h; INSP.camera.clearViewOffset(); INSP.camera.updateProjectionMatrix(); }; inspResize(); if (typeof PHM !== 'undefined') window.PHM_ETAT = () => PHM.etat !== 1 && !PHM.travail && !PHM.equipe; }")
        if a.js: print(pg.evaluate(a.js))
        def pret():
            attendre(pg); pg.wait_for_timeout(1200); pg.wait_for_function(PRET, timeout=120000); pg.wait_for_timeout(900)
        pret()
        t0 = time.time()
        for nom, rob, ens, sous, recul, d in vues:
            pg.evaluate("(r) => { if (INSP.R.id !== r) { INSP.vers = r; inspChanger(byId[r]); } }", rob)
            pg.wait_for_function("(r) => INSP.R && INSP.R.id === r", arg=rob, timeout=120000); pret()
            if a.liste:
                print(rob, pg.evaluate("() => { const S = {}; INSP.units.forEach(u => { if (u.org) S[u.org.key] = 1; }); return Object.keys(S).map(k => { const u = INSP.units.find(u => u.org && u.org.key === k); inspFocus(u.org); return k + ' : ' + (INSP.foc.subs || []).map(s => s.id).join(', '); }); }")); continue
            r = pg.evaluate("""([ens, sous, k, d]) => {
              const dir = d ? new THREE.Vector3(...d) : undefined; let U = INSP.units;
              if (ens) { const u = INSP.units.find(u => u.org && (u.org.key === ens || orgFam(u.org.key) === ens)); if (!u) return 'ensemble inconnu : ' + ens; inspFocus(u.org); U = INSP.units.filter(x => x.org === u.org);
                if (sous) { const s = (INSP.foc.subs || []).find(s => s.id === sous); if (!s) return 'sous-ensemble inconnu : ' + sous; inspSelect(s.units, null, true, null, s); U = s.units; } }
              else if (INSP.foc) inspFocus(null);
              INSP.exTo = null; window.__cadre = () => { INSP.cam = null; inspFrameTo(inspBox(U), k || 1.05, dir); if (INSP.cam) { INSP.camera.position.copy(INSP.cam.p1); INSP.controls.target.copy(INSP.cam.c1); INSP.cam = null; INSP.controls.update(); }
                // le sujet seul, opaque : ni pelure, ni surbrillance, ni voisins
                INSP.peelTo = null; INSP.peel = 0; inspPeelSync(); const S = new Set(U), J = new Set(); INSP.units.forEach(u => u.meshes.forEach(m => { m.visible = S.has(u); m.material = inspVar(m.userData.m0, 'L0' + (u.hollow ? 'h' : '')); J.add(m.material); }));
                J.forEach(m => { const o = m.userData.o0 ?? 1; m.opacity = o; m.transparent = o < 1 || m.userData.decal; m.depthWrite = o >= 1; m.needsUpdate = true; }); }; return ''; }""", [ens, sous, recul, d])
            if r: print(nom, ':', r); continue
            pg.wait_for_timeout(1600); pg.evaluate("() => { __cadre(); }"); pret()
            f = os.path.join(a.dossier, re.sub(r'[^\w-]+', '_', nom).strip('_') + a.suffixe + '.png'); pg.screenshot(path=f); print(f'{f} ({time.time() - t0:.0f} s)')
            for x in a.variante:
                n, js = x.split('=', 1); pg.evaluate(js); pret(); pg.screenshot(path=f[:-4] + '_' + n + '.png')
        print(pg.evaluate("() => { const r = T.renderer; return [r.domElement.width + 'x' + r.domElement.height, r.info.programs.length + ' programmes', typeof PHM !== 'undefined' ? 'PHM ' + PHM.etat + ', fiches ' + PHM.ids.size + ', cartes ' + PHM.lu.size + ', repères ' + (PHM.n0 || 0) : ''].join(' ; '); }"), errs[:12]); b.close()


if __name__ == '__main__':
    main()
