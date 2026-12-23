"""Vignettes du menu des labos de physique : une photo du modèle 3D de chaque labo, fond transparent. Écrit src/inspecteur/phys_vignettes.js.

py -3.12 outils/captures/vignettes_labos.py [clé…]     clés : seulement ces labos (les autres vignettes sont gardées)
À relancer quand le modèle 3D d'un labo change. Demande Pillow, et atelier_autonome.html à jour (outils/construire.py).
"""
import base64, io, os, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
from PIL import Image
from playwright.sync_api import sync_playwright
from ouvrir import RACINE, adresse, page_atelier

SORTIE = os.path.join(RACINE, 'src', 'inspecteur', 'phys_vignettes.js')
TAILLE = (186, 150)          # trois fois la case du menu (62 × 50 px)
TETE = """// Vignettes du menu des labos (phys.js) : rendus des modèles 3D, fond transparent, WebP de 186 × 150 px au plus.
// Fichier écrit par outils/captures/vignettes_labos.py : ne pas le lire ni le modifier à la main.
"""
PHOTO = """() => { const L = PHYS.lab; L.frame(0.016, performance.now()); return T.renderer.domElement.toDataURL('image/png').split(',')[1]; }"""

garde = dict(re.findall(r"^  (\w+): '([^']+)',$", open(SORTIE, encoding='utf-8').read(), re.M)) if os.path.exists(SORTIE) else {}
with sync_playwright() as p:
    b, pg, errs = page_atelier(p, adresse() + '?inspecter=r6', 1920, 1080)
    cles = pg.evaluate('() => Object.keys(PHYS_LABS)')
    for k in sys.argv[1:] or cles:
        pg.evaluate("k => physOpen(k, inspPhysCtx(null))", k)
        pg.wait_for_timeout(1300)
        im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate(PHOTO)))).convert('RGBA')
        im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox())
        im.thumbnail(TAILLE, Image.LANCZOS)
        f = io.BytesIO()
        im.save(f, 'WEBP', quality=80, method=6)
        garde[k] = 'data:image/webp;base64,' + base64.b64encode(f.getvalue()).decode()
        print(f'{k:10s} {im.width} x {im.height}  {len(f.getvalue()) / 1024:.1f} ko', flush=True)
    b.close()
with open(SORTIE, 'w', encoding='utf-8', newline='\n') as f:
    f.write(TETE + 'const PHYS_VIGNETTES = {\n' + ''.join(f"  {k}: '{garde[k]}',\n" for k in cles if k in garde) + '};\n')
print('erreurs :', errs[:5] or 'aucune')
