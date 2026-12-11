"""Balayage des courses : compare les pénétrations de plusieurs postures à celles d'une posture de référence.

    py -3.12 outils/audit/comparer_mesures.py <dossier de référence> <dossier des postures> [seuil en mm²]

Chaque sous-dossier du dossier des postures est une mesure complète (extraire_assemblage.py <robot> <dossier> site q1,q2,…,
assemblage.py, rapport_assemblage.py > mesures.txt). Ne sont listées que les pénétrations nouvelles ou aggravées de plus
du seuil (15 mm² par défaut) : ce qui se touche parce que le robot a bougé.
"""
import os
import re
import sys


def penetrations(fichier):
    r, voulu = {}, False
    for ligne in open(fichier, encoding='utf-8'):
        if ligne.startswith('---'):
            voulu = 'recouvrements voulus' in ligne                 # serrages, morceaux d'une même pièce : pas des collisions
        if voulu:
            continue
        m = re.match(r'\s+(\S+)\s+× (\S+)\s+(\d+) mm², profondeur ([\d.]+)', ligne)
        if m:
            r[tuple(sorted(m.group(1, 2)))] = (int(m.group(3)), float(m.group(4)))
    return r


def principal(reference, postures, seuil=15):
    sys.stdout.reconfigure(encoding='utf-8')
    ref = penetrations(os.path.join(reference, 'mesures.txt'))
    for d in sorted(os.listdir(postures)):
        f = os.path.join(postures, d, 'mesures.txt')
        if not os.path.exists(f):
            continue
        p = penetrations(f)
        neuf = {k: v for k, v in p.items() if v[0] > ref.get(k, (0, 0))[0] + float(seuil)}
        print(f'== {d} : {len(p)} pénétrations, {len(neuf)} nouvelles ou aggravées')
        for k, v in sorted(neuf.items(), key=lambda kv: -kv[1][0]):
            print(f'   {k[0][:44]:44s} × {k[1][:44]:44s} {v[0]:5d} mm² (référence {ref.get(k, (0, 0))[0]}), profondeur {v[1]}')


if __name__ == '__main__':
    principal(*sys.argv[1:4])
