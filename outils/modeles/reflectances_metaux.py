"""Réflectance des métaux, calculée de leurs indices optiques mesurés n + ik (table PH_METAUX de src/photo/sujet.js, docs/RENDU_PHOTO.md).
py -3.12 -I outils/modeles/reflectances_metaux.py <dossier des .yml de refractiveindex.info>
Fichiers (base refractiveindex.info, domaine public CC0, https://github.com/polyanskiy/refractiveindex.info-database, dossier database/data) :
  Fe, Cr, Ni : P. B. Johnson, R. W. Christy, Phys. Rev. B 9, 5056 (1974) ; Cu, Au : id., Phys. Rev. B 6, 4370 (1972) ; Al : A. D. Rakić et al., Appl. Opt. 37, 5271 (1998), modèle de Lorentz-Drude ;
  laiton Cu 70 Zn 30 et Fe3O4 : M. R. Querry, Contractor Report CRDC-CR-85034 (1985).
Pour chaque métal : F0 (incidence normale) et teinte à 82° (rapport de la réflectance vraie à la loi de Schlick à cos θ = 1/7), en sRGB linéaire, sous l'illuminant D65,
avec les fonctions colorimétriques CIE 1931 en forme analytique (C. Wyman, P.-P. Sloan, P. Shirley, JCGT 2(2), 2013)."""
import math, os, re, sys

D65 = dict(zip(range(380, 731, 10), [49.98, 54.65, 82.75, 91.49, 93.43, 86.68, 104.86, 117.01, 117.81, 114.86, 115.92, 108.81, 109.35, 107.80, 104.79, 107.69, 104.41, 104.05, 100.0, 96.33,
                                    95.79, 88.69, 90.01, 89.60, 87.70, 83.29, 83.70, 80.03, 80.21, 82.28, 78.28, 69.72, 71.61, 74.35, 61.60, 69.89]))
def g(x, m, a, b): return math.exp(-0.5 * ((x - m) * (a if x < m else b)) ** 2)
def cie(l):
    return (0.362 * g(l, 442.0, 0.0624, 0.0374) + 1.056 * g(l, 599.8, 0.0264, 0.0323) - 0.065 * g(l, 501.1, 0.0490, 0.0382),
            0.821 * g(l, 568.8, 0.0213, 0.0247) + 0.286 * g(l, 530.9, 0.0613, 0.0322), 1.217 * g(l, 437.0, 0.0845, 0.0278) + 0.681 * g(l, 459.0, 0.0385, 0.0725))
def fresnel(n, k, c):      # lumière non polarisée, air → métal
    e, r = complex(n, k) ** 2, None; q = (e - (1 - c * c)) ** 0.5
    return 0.5 * (abs((c - q) / (c + q)) ** 2 + abs((e * c - q) / (e * c + q)) ** 2)
def lire(f):
    T = [tuple(map(float, l.split())) for l in open(f, encoding='utf-8') if re.match(r'^\s+[\d.]+(e[-+]?\d+)?\s+[\d.eE+-]+\s+[\d.eE+-]+\s*$', l)]
    def nk(l):
        l /= 1000
        for a, b in zip(T, T[1:]):
            if a[0] <= l <= b[0]: t = (l - a[0]) / (b[0] - a[0]); return a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])
        raise ValueError(l)
    return nk
def srgb(R):
    X = [sum(R(l) * D65[l] * cie(l)[i] for l in D65) for i in range(3)]; W = [sum(D65[l] * cie(l)[i] for l in D65) for i in range(3)]
    X = [x / w * n for x, w, n in zip(X, W, (0.95047, 1.0, 1.08883))]
    return [3.2404542 * X[0] - 1.5371385 * X[1] - 0.4985314 * X[2], -0.9692660 * X[0] + 1.8760108 * X[1] + 0.0415560 * X[2], 0.0556434 * X[0] - 0.2040259 * X[1] + 1.0572252 * X[2]]
for f in sorted(os.listdir(sys.argv[1])):
    if not f.endswith('.yml'): continue
    nk = lire(os.path.join(sys.argv[1], f)); f0 = srgb(lambda l: fresnel(*nk(l), 1.0)); f82 = srgb(lambda l: fresnel(*nk(l), 1 / 7)); s = [a + (1 - a) * (6 / 7) ** 5 for a in f0]
    print(f'{f:32s} F0 {[round(x, 3) for x in f0]}  F82 {[round(a / b, 3) for a, b in zip(f82, s)]}')
