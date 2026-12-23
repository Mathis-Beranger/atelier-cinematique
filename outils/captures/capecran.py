"""Captures de l'interface entière, à plusieurs tailles de fenêtre, avec relevé des débordements (voir docs/INTERFACE_V3.md).

py -3.12 outils/captures/capecran.py [--sombre] [--site] sortie prefixe LxH[,LxH…] plan [plan …]
  plan = nom:robot[:js]    js évalué avant la capture (ex. "outil:r6:repChoisir(cur,'outil');refresh()")
Pour chaque image : panneaux qui sortent de la fenêtre, qui se chevauchent, ou colonnes à faire défiler.
"""
import os, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
from playwright.sync_api import sync_playwright
from ouvrir import adresse, attendre, page_atelier

MESURE = """() => {
  const int = document.documentElement.classList.contains('insp-on');      // écran Intérieur : il couvre l'atelier, seuls ses panneaux comptent
  const vus = [...document.querySelectorAll('header.top > *, ' + (int ? '.insp-top, .insp-ctl, .insp-g .pan, .insp-d .pan, .insp-volets, #inspIci, #inspAtt' : '.phrase, #dock, #band .pan, #volets, #side, #drawer, #panel, #pad, #hud, #guide, .cb-g, #ici, #charge'))].filter(e => e.offsetWidth && getComputedStyle(e).visibility !== 'hidden');
  const nom = e => e.id || e.className.split(' ').pop(), R = vus.map(e => {
    let b = e.getBoundingClientRect(), c = e.closest('.col, .insp-col'); b = { l: b.left, t: b.top, r: b.right, b: b.bottom };
    if (c && getComputedStyle(c).display !== 'contents') { const k = c.getBoundingClientRect(); b.t = Math.max(b.t, k.top); b.b = Math.min(b.b, k.bottom); } return b; });
  const out = [];
  R.forEach((a, i) => {
    if (a.l < -1 || a.t < -1 || a.r > innerWidth + 1 || a.b > innerHeight + 1) out.push('sort : ' + nom(vus[i]));
    R.forEach((b, j) => { if (j > i && a.b > a.t && b.b > b.t && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) out.push(nom(vus[i]) + ' × ' + nom(vus[j])); });
  });
  document.querySelectorAll(int ? '.insp-col' : '#band .col').forEach(c => { if (c.clientHeight && c.scrollHeight - c.clientHeight > 1) out.push('défile ' + c.className + ' de ' + (c.scrollHeight - c.clientHeight)); });
  vus.forEach(e => e.querySelectorAll('h2, p, b, small, .nom, button:not(.mot)').forEach(t => { if (t.offsetWidth && t.scrollWidth - t.clientWidth > 1 && getComputedStyle(t).display !== 'inline') out.push('coupé : ' + t.textContent.trim().slice(0, 40)); }));
  document.querySelectorAll('#band .rg').forEach(r => { if (!r.offsetWidth || !r.querySelector('.champ')) return; const n = r.querySelector('.nom').getBoundingClientRect(), m = r.querySelector('em'), c = r.querySelector('.champ').getBoundingClientRect(); const x = m.textContent ? m.getBoundingClientRect().left : c.left + 6; if (n.right > x) out.push('nom sous valeur : ' + r.querySelector('.nom').textContent); });
  return out; }"""

args = [a for a in sys.argv[1:] if not a.startswith('--')]
out, pre, tailles, plans = args[0], args[1], args[2].split(','), args[3:]
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b, pg, errs = page_atelier(p, adresse(site='--site' in sys.argv))
    if '--sombre' in sys.argv:
        pg.evaluate("() => setTheme('dark')")
    for taille in tailles:
        l, h = map(int, taille.split('x')); pg.set_viewport_size({'width': l, 'height': h})
        for plan in plans:
            nom, r, js = (plan.split(':', 2) + [''])[:3]
            pg.evaluate(f"() => {{ aspectSet('robot'); ecranSet('piloter'); selectRobot('{r}'); robotReset(cur); UI.agi = false; {js} }}"); attendre(pg, r); pg.wait_for_timeout(1500)
            f = f'{pre}_{taille}_{nom}.png'; pg.screenshot(path=os.path.join(out, f)); print('→', f, pg.evaluate(MESURE) or 'rien à signaler')
    print('erreurs :', errs[:10] or 'aucune')
    b.close()
