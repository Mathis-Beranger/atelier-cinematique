"""Réduit les rendus de fabrique.py en WebP, 600 pixels par mètre : py -3.12 reduire.py <dossier des PNG>. Affiche les cotes à recopier dans ros2.html (PHOTO)."""
import pathlib, sys
from PIL import Image

E, ICI, K = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent, .6
HAUT, BAS = 134, 718      # lignes du rendu (1000 pixels par mètre) entre lesquelles la bande est visible
ouvre = lambda n: Image.open(E / (n + '.png'))
taille = lambda i, k=K: i.resize((round(i.width * k), round(i.height * k)), Image.LANCZOS)
taille(ouvre('fond').convert('RGB')).save(ICI / 'fond.webp', quality=72, method=6)
# Bande : 1,5 m qui se répètent, les 0,2 m de raccord en fondu
b = ouvre('bande').convert('RGB').crop((150, HAUT, 1850, BAS)); t, r = b.crop((0, 0, 1500, b.height)), b.crop((1500, 0, 1700, b.height))
m = Image.linear_gradient('L').rotate(90).resize((200, b.height)); t.paste(Image.composite(t.crop((0, 0, 200, b.height)), r, m), (0, 0)); taille(t).save(ICI / 'bande.webp', quality=66, method=6)
print('bande', HAUT / 1000, (BAS - HAUT) / 1000)
for i in range(3):      # l'ombre s'éteint avant le bord de l'image, puis on rogne ce qui est vide
    c = ouvre(f'colis{i}').convert('RGBA'); a = c.getchannel('A'); w, h = c.size; f = Image.new('L', c.size)
    f.putdata([min(255, int(min(x, w - 1 - x, y, h - 1 - y) * 4)) for y in range(h) for x in range(w)])
    a = Image.composite(a, Image.new('L', c.size), f).point(lambda v: 0 if v < 7 else v); c.putalpha(a); g, d, dr, bs = a.getbbox(); c = c.crop((g, d, dr, bs))
    taille(c).save(ICI / f'colis{i}.webp', quality=78, method=6); print(f'colis{i}', [round((g - w / 2) / 1000, 3), round((d - h / 2) / 1000, 3), round((dr - g) / 1000, 3), round((bs - d) / 1000, 3)])
c = ouvre('camera'); c = c.crop(c.getbbox()); taille(c, 330 / c.width).save(ICI / 'camera.webp', quality=82, method=6); print('camera', c.size)
for f in sorted(ICI.glob('*.webp')): print(f.name, Image.open(f).size, f.stat().st_size)
