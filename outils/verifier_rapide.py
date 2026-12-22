"""Contrôle rapide pendant le travail : construit le fichier autonome, puis joue les tests de calcul et ceux de l'interface, et relève les erreurs de la page.

py -3.12 outils/verifier_rapide.py [filtre]     filtre : n'affiche en détail que les tests dont le groupe ou le nom contient ce texte
Ne remplace pas outils/verifier.py (ateliers, animations, labos, ?debug, inspecteurs, site), obligatoire avant de rendre. Code de sortie : 0 si tout passe, 1 sinon.
"""
import os, subprocess, sys, time
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, 'captures'))
from playwright.sync_api import sync_playwright
from ouvrir import adresse, page_atelier

JEU = """async () => {
  for (const R of ROBOTS) await robotPret(R.id);
  const out = [], essai = (nom, f) => { try { const r = f(); if (r && r.out) out.push(...r.out); } catch (e) { out.push({ groupe: nom, nom: 'exécution', ok: false, detail: e.message }); } };
  essai('Calculs', selfTestRun); essai('Interface', () => selfTestEcran(out)); essai('Recherche', () => selfTestFind(out));
  return out; }"""

t0 = time.time()
if subprocess.run([sys.executable, os.path.join(ICI, 'construire.py')]).returncode:
    sys.exit(1)
filtre = sys.argv[1].lower() if len(sys.argv) > 1 else None
with sync_playwright() as p:
    b, pg, errs = page_atelier(p, adresse())
    res = pg.evaluate(JEU)
    pg.wait_for_timeout(300)
    b.close()
for t in res:
    if not t['ok'] or filtre and filtre in (t['groupe'] + ' ' + t['nom']).lower():
        print('  ✓' if t['ok'] else '  ✗', t['groupe'], '·', t['nom'], ':', t['detail'])
for e in errs:
    print('  ✗ page :', e)
ok = bool(res) and all(t['ok'] for t in res) and not errs
print(f"{'OK' if ok else 'ÉCHEC'} : {sum(t['ok'] for t in res)} / {len(res)} tests, {len(errs)} erreur(s) de page, {time.time() - t0:.0f} s (contrôle rapide)")
sys.exit(0 if ok else 1)
