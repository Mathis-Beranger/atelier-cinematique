"""Dépouille assemblage.json (assemblage.py) : ce qui ne touche rien, les groupes isolés, ce qui se traverse, les appuis entre organes et segments, les mouvements.

    outils/.venv/Scripts/python.exe outils/audit/rapport_assemblage.py <dossier> [flottants] [penetrations] [interfaces] [mouvement] [piece <nom>…]

Sans rubrique : toutes. « piece <nom> » : tout ce que touche ou traverse une pièce (nom tel que les autres rubriques l'affichent).
Deux pièces « se tiennent » si elles ont au moins 0,5 mm² de faces en contact, ou plus de 1 mm² de l'une dans l'autre.
"""
import collections
import json
import os
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def groupe(u):
    o = u['organe']
    return (o['modele'] + '@J' + (str(o['axe'] + 1) if o['axe'] is not None else '-')) if o else 'seg%d' % u['seg']


def symetriques(S):
    sym = {}
    for p in S['paires']:
        q = sym.setdefault(tuple(sorted((p['a'], p['b']))), {'contact': 0, 'dedans': 0, 'prof': 0, 'jeu': None})
        q['contact'] = max(q['contact'], p['contact']); q['dedans'] = max(q['dedans'], p['dedans']); q['prof'] = max(q['prof'], p['profondeur'])
        if p['jeu'] is not None:
            q['jeu'] = p['jeu'] if q['jeu'] is None else min(q['jeu'], p['jeu'])
    return sym


def flottants(S, U, sym):
    lie = lambda q: q['contact'] >= 0.5 or q['dedans'] > 1
    adj = collections.defaultdict(set)
    for (a, b), q in sym.items():
        if lie(q):
            adj[a].add(b); adj[b].add(a)
    jeu_max = S.get('reglages', {}).get('jeu', 1.0)
    print('--- pièces qui ne touchent rien')
    for u in S['unites']:
        if not adj[u['id']]:
            v = sorted((q['jeu'], U[b if a == u['id'] else a]['nom']) for (a, b), q in sym.items() if u['id'] in (a, b) and q['jeu'] is not None)
            print(f"  {u['nom']:46s} aire {u['aire']:8.0f} mm² ; plus proche : " + (f'{v[0][1]} à {v[0][0]:.2f} mm' if v else f'rien à moins de {jeu_max:g} mm'))
    vu, comp = set(), []
    for u in U:
        if u in vu:
            continue
        pile, c = [u], []
        while pile:
            x = pile.pop()
            if x not in vu:
                vu.add(x); c.append(x); pile += adj[x]
        comp.append(c)
    comp.sort(key=len, reverse=True)
    print('--- groupes de pièces qui se tiennent :', [len(c) for c in comp])
    for c in comp[1:]:
        if len(c) > 1:
            print('  groupe isolé :', ', '.join(sorted(U[x]['nom'] for x in c)[:14]) + (' …' if len(c) > 14 else ''))


SERRAGE = 0.3      # mm : en dessous, un recouvrement est un serrage (joint torique écrasé, filet d'une vis dans son taraudage, ajustement)


def penetrations(S, U, sym):
    """Trois listes : entre organes et segments, dans un même organe ou segment, puis les recouvrements voulus (serrages de moins de SERRAGE mm ;
    morceaux d'une même pièce, de même fiche dans le même organe ou segment : collier sur sa gaine, colonnettes d'une entretoise)."""
    voulu = lambda a, b, q: q['prof'] <= SERRAGE or (groupe(U[a]) == groupe(U[b]) and U[a]['fiche'] == U[b]['fiche'])
    L = sorted(((q['dedans'], q['prof'], U[a]['nom'], U[b]['nom'], 2 if voulu(a, b, q) else int(groupe(U[a]) == groupe(U[b]))) for (a, b), q in sym.items()
                if q['dedans'] > 1 and q['prof'] > 0.1), reverse=True)
    for rang, titre in enumerate(('pénétrations entre organes et segments', 'pénétrations dans un même organe ou segment',
                                  f'serrages (moins de {SERRAGE} mm) et morceaux d’une même pièce : recouvrements voulus,')):
        print('---', titre, '(profondeur 5,00 : noyé)')
        for d, pr, a, b, m in L:
            if m == rang:
                print(f'  {a:46s} × {b:46s} {d:8.0f} mm², profondeur {pr:.2f} mm')


def interfaces(S, U, sym):
    I = collections.defaultdict(lambda: [0, 0, []])
    for p in S['paires']:
        a, b = U[p['a']], U[p['b']]
        if groupe(a) == groupe(b) or not (a['organe'] or b['organe']):
            continue
        k = tuple(sorted((groupe(a), groupe(b))))
        I[k][0] += p['contact'] / 2; I[k][1] += p['dedans'] / 2
        if p['contact'] > 5:
            I[k][2].append((round(p['contact']), a['nom'].split('/')[-1] + ' ~ ' + b['nom'].split('/')[-1]))
    print('--- appuis entre un organe et un segment ou un autre organe : aire en contact, aire en pénétration, principaux appuis')
    for k, (c, d, L) in sorted(I.items()):
        print(f'  {k[0]:14s} ↔ {k[1]:14s} contact {c:7.0f} mm², pénétration {d:7.0f} mm² ; ' + ', '.join(f'{n} ({x})' for x, n in sorted(set(L), reverse=True)[:4]))


def mouvement(S, D):
    M = D['mailles']
    print('--- mouvement de chaque pièce d\'organe par rapport au segment qui la porte, articulation avancée seule d\'un pas (1° ou 1 mm)')
    for j, L in enumerate(S['mouvement']):
        R = collections.defaultdict(list)
        for x in L:
            m = M[x['k']]
            if abs(x['angle']) > 1e-4 or x['glisse'] > 1e-4:
                o = m['organe']
                g = (o['modele'] + '@J' + (str(o['axe'] + 1) if o['axe'] is not None else '-')) if o else 'seg%d' % m['seg']
                R[(g, round(x['angle'], 3), round(x['glisse'], 3))].append(m['piece'] or m['fiche'])
        print(f' articulation {j + 1} ({S["articulations"][j].get("label")}) :')
        for (g, a, gl), noms in sorted(R.items()):
            c = collections.Counter(n.rstrip('0123456789').rstrip('_') for n in noms)
            print(f'   {g:14s} {a:9.3f}°' + (f' glisse {gl:.3f} mm' if gl else '') + ' : ' + ', '.join(f'{n} ×{v}' if v > 1 else n for n, v in c.items()))


def piece(S, U, nom):
    print('===', nom)
    for p in S['paires']:
        if p['contact'] <= 1 and p['dedans'] <= 1:
            continue
        if U[p['a']]['nom'] == nom:
            print(f"   → {U[p['b']]['nom']:46s} contact {p['contact']:7.0f} mm², dedans {p['dedans']:7.0f} mm² (profondeur {p['profondeur']:.2f}), jeu {p['jeu']}")
        elif U[p['b']]['nom'] == nom:
            print(f"   ← {U[p['a']]['nom']:46s} contact {p['contact']:7.0f} mm², dedans {p['dedans']:7.0f} mm² (profondeur {p['profondeur']:.2f}), jeu {p['jeu']}")


def principal(a):
    d, quoi = a[0], a[1:]
    with open(os.path.join(d, 'assemblage.json'), encoding='utf-8') as f:
        S = json.load(f)
    U = {u['id']: u for u in S['unites']}
    sym = symetriques(S)
    if 'piece' in quoi:
        for n in quoi[quoi.index('piece') + 1:]:
            piece(S, U, n)
        return
    if not quoi or 'flottants' in quoi:
        flottants(S, U, sym)
    if not quoi or 'penetrations' in quoi:
        penetrations(S, U, sym)
    if not quoi or 'interfaces' in quoi:
        interfaces(S, U, sym)
    if not quoi or 'mouvement' in quoi:
        with open(os.path.join(d, 'pieces.json'), encoding='utf-8') as f:
            mouvement(S, json.load(f))


if __name__ == '__main__':
    principal(sys.argv[1:])
