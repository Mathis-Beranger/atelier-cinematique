"""Planche « côte à côte » de deux captures de même cadrage (fichier autonome à gauche, site à droite, par exemple).

    outils/.venv/Scripts/python.exe outils/captures/cote_a_cote.py sortie.png gauche.png droite.png ["titre gauche" "titre droite"] [--zoom x,y,l,h]

--zoom : recadre les deux images sur le rectangle x, y, l, h (pixels) puis l'agrandit, pour juger un détail (facettes, dents).
Il faut Pillow (outils/.venv).
"""
import sys
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
from PIL import Image, ImageDraw, ImageFont

a = [x for x in sys.argv[1:]]
zoom = None
if '--zoom' in a:
    i = a.index('--zoom'); zoom = [int(v) for v in a[i + 1].split(',')]; del a[i:i + 2]
sortie, g, d = a[:3]
titres = a[3:5] if len(a) >= 5 else ['fichier autonome', 'site']
I = [Image.open(p).convert('RGB') for p in (g, d)]
if zoom:
    x, y, l, h = zoom
    k = max(1, round(1200 / l))
    I = [im.crop((x, y, x + l, y + h)).resize((l * k, h * k), Image.LANCZOS) for im in I]
w, h = I[0].size
bande = 44
P = Image.new('RGB', (2 * w + 12, h + bande), (245, 246, 248))
try:
    f = ImageFont.truetype('segoeui.ttf', 24)
except OSError:
    f = ImageFont.load_default()
D = ImageDraw.Draw(P)
for k, (im, t) in enumerate(zip(I, titres)):
    P.paste(im, (k * (w + 12), bande))
    D.text((k * (w + 12) + 14, 8), t, fill=(20, 23, 26), font=f)
P.save(sortie)
print('→', sortie)
