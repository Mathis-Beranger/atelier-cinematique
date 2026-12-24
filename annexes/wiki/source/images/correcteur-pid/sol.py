"""Sol en béton de la page correcteur-pid : la texture Concrete034 d'ambientCG (CC0, https://ambientcg.com/view?id=Concrete034), réduite et adoucie.

    py -3.12 sol.py <Concrete034_2K-JPG_Color.jpg> <sol.webp>
"""
import sys
from PIL import Image, ImageStat

im = Image.open(sys.argv[1]).convert('L').resize((560, 560), Image.LANCZOS)      # carreau qui se répète sans couture, comme l'original
m = ImageStat.Stat(im).mean[0]
im = im.point(lambda v: max(0, min(255, round(216 + (v - m) * .62))))
Image.merge('RGB', [im.point(lambda v, k=k: min(255, round(v * k))) for k in (1.004, 1, .985)]).save(sys.argv[2], quality=72, method=6)
