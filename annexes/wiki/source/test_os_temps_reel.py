import itertools, random, re, unittest
from fractions import Fraction as F
from pilote import PageDuGlossaire


# ---------- Les mêmes systèmes, calculés autrement ----------
def attente_normale(n, q, t0, cinq=False):
    """Chacun son tour : l'attente d'un appui fait à t0 (pas une milliseconde ronde). Avant l'appui tout tombe sur des millisecondes rondes ;
    après, l'arrêt attend la fin de la tranche en cours puis une tranche de chaque tâche déjà dans la file."""
    T = [dict(tous=0, dur=10**9) for _ in range(5)] if cinq else [dict(tous=10, dur=2), dict(tous=0, dur=10**9)] + [dict(tous=p, dur=30) for p in (150, 200, 240, 300)[:n]]
    file, coeur, use = [], None, 0; reste = [0] * len(T)
    for t in range(int(t0) + 1):
        if coeur is not None:
            reste[coeur] -= 1; use += 1
            if reste[coeur] == 0: coeur = None
            elif use == q:
                use = 0
                if file: file.append(coeur); coeur = None
        for i, d in enumerate(T):
            if reste[i] == 0 and (t % d['tous'] == 0 if d['tous'] else t == 0): reste[i] = d['dur']; file.append(i)
        if coeur is None: coeur, use = file.pop(0), 0
    return min(q - use, reste[coeur]) - (t0 - int(t0)) + sum(min(q, reste[i]) for i in file)


def barre(n, mode, r):
    """Étape 2 : n tâches toujours prêtes, une urgente de 4 ms réveillée à r. [(qui, début, fin)] sur 60 ms, −1 pour l'urgente."""
    q = F(60, n) if mode == 'prio' else F(30, n); file, t, S = [(i, q) for i in range(n)], F(0), []
    while t < 60:
        i, reste = file.pop(0); la = r is not None and t <= r < t + reste
        if i < 0 or not la: S.append((i, t, t + reste)); t += reste; file += [(i, q)] if i >= 0 else []; continue
        if mode == 'tour': S.append((i, t, t + reste)); t += reste; file += [(-1, 4), (i, q)]
        else: S += ([(i, t, r)] if r > t else []) + [(-1, r, r + 4)]; file.insert(0, (i, reste - (r - t))); t = r + 4      # la tâche coupée garde sa place et son reste
        r = None
    return [(i, float(a), float(min(b, 60))) for i, a, b in S if a < 60]


def periodiques(L, mode, q, H):
    """Étape 2, plus loin : qui a le cœur à chaque milliseconde et quand finit chaque réveil. rang : place dans la file."""
    du, faits, rang, fins, qui, file, coeur, use, haut, bas = [0] * len(L), [0] * len(L), {}, [[] for _ in L], [], set(), None, 0, 0, 0
    for t in range(H):
        for i, d in enumerate(L):
            if t >= d['o'] and (t - d['o']) % d['T'] == 0:
                if not du[i] and i != coeur: haut += 1; rang[i] = haut; file.add(i)
                du[i] += d['C']
        if coeur is not None and not du[coeur]: coeur = None
        if coeur is not None and mode == 'tour' and use == q: haut += 1; rang[coeur] = haut; file.add(coeur); coeur = None
        if coeur is not None and mode == 'prio' and file and max(L[i]['p'] for i in file) > L[coeur]['p']: bas -= 1; rang[coeur] = bas; file.add(coeur); coeur = None
        if coeur is None and file: coeur = min(file, key=lambda i: (-L[i]['p'] if mode == 'prio' else 0, rang[i])); file.remove(coeur); use = 0
        qui.append(-1 if coeur is None else coeur)
        if coeur is not None:
            du[coeur] -= 1; use += 1; faits[coeur] += 1
            if faits[coeur] % L[coeur]['C'] == 0: fins[coeur].append(t + 1)
    return qui, fins


def ratees(L, fins, H):
    return sum(1 for i, d in enumerate(L) for j, a in enumerate(range(d['o'], H, d['T'])) if a + d['D'] <= H and (len(fins[i]) <= j or fins[i][j] > a + d['D']))


def vies(P, att, W, H=60):
    """Étape 3 : Arrêt, Moteurs, Affichage en SCHED_FIFO ; l'état de chacune à chaque milliseconde (n, p, x, b, t)."""
    mu, tour = att == 'ressource', [('attend', 7), ('calc', 3)]
    prog = [[('calc', 1), ('attend', 27), ('calc', 4)], [('calc', 2), ('prend',), ('attend', W + 3), ('calc', 1), ('rend',)] + tour * 3 if mu else [('calc', 3)] + tour * 4,
            [('calc', 34)] if att == 'rien' else [('calc', 4), ('prend',), ('calc', 2), ('rend',), ('calc', 9)] if mu else [('calc', 5), ('attend', W), ('calc', 12)]]
    etat, k, reste, fin, prio, rang, out, coeur, tient, veut, haut, bas = ['n'] * 3, [0] * 3, [0] * 3, [None] * 3, list(P), [0] * 3, ['', '', ''], None, None, [], 0, 0

    def suivant(i, pas=1):
        k[i] += pas
        if k[i] < len(prog[i]) and prog[i][k[i]][0] == 'calc': reste[i] = prog[i][k[i]][1]
    for t in range(H):
        for i in range(3):
            if etat[i] == 'n' and t >= (0, 1, 3)[i]: haut += 1; etat[i], rang[i] = 'p', haut; suivant(i, 0)
            elif etat[i] == 'b' and fin[i] is not None and fin[i] <= t: haut += 1; etat[i], rang[i] = 'p', haut; suivant(i)
        while True:
            Q = [i for i in range(3) if etat[i] == 'p']
            if coeur is not None and Q and max(prio[i] for i in Q) > prio[coeur]: bas -= 1; etat[coeur], rang[coeur], coeur = 'p', bas, None; continue
            if coeur is None:
                if not Q: break
                coeur = min(Q, key=lambda i: (-prio[i], rang[i])); etat[coeur] = 'x'
            c = coeur; o = prog[c][k[c]] if k[c] < len(prog[c]) else None
            if o is None: etat[c], coeur = 't', None
            elif o[0] == 'calc':
                if reste[c]: break
                suivant(c)
            elif o[0] == 'attend': etat[c], fin[c], coeur = 'b', t + o[1], None
            elif o[0] == 'prend' and tient is None: tient = c; suivant(c)
            elif o[0] == 'prend': prio[tient] = max(prio[tient], prio[c]); etat[c], fin[c], coeur = 'b', None, None; veut.append(c)
            else:
                prio[c], tient = P[c], None; suivant(c)
                if veut: v = tient = veut.pop(0); haut += 1; etat[v], rang[v] = 'p', haut; suivant(v)
        for i in range(3): out[i] += etat[i]
        if coeur is not None: reste[coeur] -= 1
    return out


VIE = """([M, P, W, att]) => { const mu = att === 'ressource', c = [['sleep', 7], ['calc', 3]], A = att === 'rien' ? [['calc', 34]] : mu ? [['calc', 4], ['prend'], ['calc', 2], ['rend'], ['calc', 9]] : [['calc', 5], [att, W], ['calc', 12]];
  return M.vie([{ nom: 'Arrêt', p: P[0], c: 0, prog: [['calc', 1], ['appui', 27], ['calc', 4]] }, { nom: 'Moteurs', p: P[1], c: 1, prog: mu ? [['calc', 2], ['prend'], ['es', W + 3], ['calc', 1], ['rend'], ...c, ...c, ...c] : [['calc', 3], ...c, ...c, ...c, ...c] }, { nom: 'Affichage', p: P[2], c: 3, prog: A }], 60)
    .map(x => x.seg.map(s => ({ nouvelle: 'n', prete: 'p', execution: 'x', bloquee: 'b', terminee: 't' })[s.e].repeat(s.b - s.a)).join('')); }"""
# Garde les mots que la page écrit dans ses toiles : window.ecrit() les rend tous
ENCRE = """(() => { const P = CanvasRenderingContext2D.prototype, f = P.fillText, v = P.clearRect, M = new Map(); P.clearRect = function (...a) { M.set(this.canvas, []); return v.apply(this, a); };
  P.fillText = function (s, ...a) { if (this.canvas.isConnected) (M.get(this.canvas) || M.set(this.canvas, []).get(this.canvas)).push(s); return f.call(this, s, ...a); }; window.ecrit = () => [...M].filter(([c]) => c.isConnected).map(([, m]) => m.join(' | ')).join(' || ').replace(/\\s/g, ' '); })()"""
# L'horloge de la page à la main : tourne() l'arrête, film(s, i) joue s secondes à i images par seconde
HORLOGE = """(() => { const r = requestAnimationFrame.bind(window), p = performance.now.bind(performance); let F = [], main = false, t = 0; window.requestAnimationFrame = f => main ? F.push(f) : r(f); performance.now = () => main ? t : p();
  window.tourne = () => new Promise(f => r(() => { t = p(); main = true; r(() => r(f)); })); window.film = (s, i) => { for (let k = 0; k < Math.round(s * i); k++) { t += 1000 / i; const G = F; F = []; G.forEach(f => f(t)); } }; })()"""
SANS_WEBGL = "(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : f.call(this, t, ...a); }; })()"
ETAT = dict(n='Nouvelle', p='Prête', x='En exécution', b='Bloquée', t='Terminée')


class OsTempsReel(PageDuGlossaire, unittest.TestCase):
    PAGE, ETAPES = 'os-temps-reel', ['blocs', 'partage', 'etats', 'urgence']

    def fixe(self, etape, loin=False, **k):
        """L'étape sans animation : la page montre tout de suite le résultat."""
        g = self.ouvre(etape=etape, reduced_motion='reduce', **k)
        if loin: self.clique(g, 'Aller plus loin')
        return g

    def valeurs(self, g):
        """Les grandes valeurs du panneau de droite : [OS normal, temps réel]."""
        return [re.sub(r'\s+', ' ', v).strip() for v in g.locator('.cote.d .grand').all_inner_texts()]

    def test_actionne_blocs(self): self.actionne(self.ouvre(), 0)
    def test_actionne_partage(self): self.actionne(self.ouvre(), 1)
    def test_actionne_etats(self): self.actionne(self.ouvre(), 2)
    def test_actionne_urgence(self): self.actionne(self.ouvre(), 3)

    # ---------- Étape 1 : les blocs ----------
    def test_trois_systemes(self):
        g = self.fixe('blocs'); self.assertEqual(self.valeurs(g), ['6 ms']); self.assertIn('Aucun délai garanti', self.lu(g))
        for nom, v, dit in (('Temps réel souple', '≈ 100 µs', 'Presque toujours à l’heure'), ('Temps réel dur', '≈ 10 µs', 'Aucun retard accepté')):
            self.clique(g, nom); self.assertEqual(self.valeurs(g), [v]); self.assertIn(dit, self.lu(g, '.cote.d')); self.regle(g, 'Durée du travail en cours', 10); self.assertEqual(self.valeurs(g), [v])      # le travail du noyau n'y change rien
        self.clique(g, 'OS normal')
        for ms in (10, 1, 0):
            self.regle(g, 'Durée du travail en cours', ms); self.assertEqual(self.valeurs(g), [f'{ms} ms' if ms else '≈ 0 ms']); self.assertIn(f'un PC classique {ms} ms' if ms else 'un PC classique ≈ 0 ms', self.lu(g))

    def test_un_pilote_plante(self):
        """Dans le noyau, il arrête tout ; dans QNX, le reste continue."""
        g = self.fixe('blocs', loin=True); self.clique(g, 'Un pilote plante')
        for nom in ('OS normal', 'Temps réel souple'):
            self.clique(g, nom); self.assertEqual(self.valeurs(g), ['sans fin']); self.assertIn('L’urgence ne passe plus', self.lu(g, '.cote.d'))
        self.clique(g, 'Temps réel dur'); self.assertEqual(self.valeurs(g), ['≈ 10 µs']); self.assertIn('Le noyau continue et l’urgence passe', self.lu(g, '.cote.d')); self.assertIn('bloqué', self.lu(g, '.cote.g'))
        self.clique(g, 'Moins de réglages'); self.assertNotIn('bloqué', self.lu(g, '.cote.g')); self.assertEqual(g.erreurs, [])

    def test_chaque_bloc_au_clavier(self):
        """Chaque pièce de la scène : un contour visible au clavier, pas à la souris, et son rôle en un appui sur Entrée."""
        g = self.fixe('blocs'); contour = "(e => { const s = getComputedStyle(e); return e.matches('.touche') && s.clipPath === 'none' && s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) >= 2; })(document.activeElement)"
        for nom, attendu in (('OS normal', 9), ('Temps réel dur', 10)):
            self.clique(g, nom); T = g.locator('.touche'); n = T.count(); self.assertEqual(n, attendu + 1); g.locator('.essai').last.focus()
            for i in range(n): T.nth(i).focus(); g.keyboard.press('Shift+Tab'); g.keyboard.press('Tab'); self.assertTrue(g.evaluate(contour), i)
            for i in range(1, n):
                t = T.nth(i).get_attribute('aria-label').split(' :')[0]; T.nth(i).focus(); g.keyboard.press('Enter'); self.image(g); d = self.lu(g, '[aria-label="Le bloc choisi"]')
                self.assertIn(t.lower(), d.lower()); self.assertGreater(len(d), len(t) + 40); self.clique(g, 'Fermer')
        b = g.locator('.touche[aria-label*="Ordonnanceur"]').bounding_box(); g.mouse.click(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); self.image(g)
        self.assertIn('choisit quelle tâche a le processeur', self.lu(g)); self.assertFalse(g.evaluate(contour)); self.assertEqual(g.erreurs, [])

    def test_sans_webgl(self):
        """Sans 3D : le même dessin à plat, les mêmes commandes, les autres étapes intactes."""
        g = self.fixe('blocs', avant=SANS_WEBGL + ';' + ENCRE); self.assertEqual(self.valeurs(g), ['6 ms']); e = g.evaluate('ecrit()')
        for mot in ('Applications', 'Noyau', 'Matériel', 'Ordonnanceur', 'Bouton', 'attend 6 ms'): self.assertIn(mot, e)
        self.clique(g, 'Temps réel dur'); self.assertIn('Micro-noyau', g.evaluate('ecrit()')); b = g.locator('.touche[aria-label*="Pilotes"]').bounding_box(); g.mouse.click(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); self.image(g)
        self.assertIn('chaque pilote est un programme à part', self.lu(g))
        for i in (1, 2, 3, 0): g.locator('.onglets [role=tab]').nth(i).click(); self.image(g); self.assertGreater(len(g.evaluate('ecrit()')), 40)
        self.assertEqual([x for x in g.erreurs if 'WebGL' not in x], [])

    # ---------- Étape 2 : le partage ----------
    def test_parts_egales_et_file(self):
        """n tâches : 1/n du temps ; l'urgente fait la queue dans l'OS normal, pas en temps réel. L'exemple de l'article : 5 tâches, 20 %."""
        g = self.fixe('partage', avant=ENCRE); self.assertIn('5 tâches, chacune 1 5 = 20 %', self.lu(g))
        for n, part in ((2, '= 50 %'), (3, '≈ 33 %'), (4, '= 25 %'), (6, '≈ 17 %'), (5, '= 20 %')):
            q = F(30, n); r = (int(16 / q) + F(1, 2)) * q; att = int(next(a for i, a, _ in barre(n, 'tour', r) if i < 0) - float(r) + 1e-6)
            self.regle(g, 'Nombre de tâches', n); self.assertIn(part, self.lu(g)); self.assertEqual(self.valeurs(g), [f'{att} ms', '≈ 0 ms']); self.assertIn(f'la tâche urgente attend {att} ms', g.evaluate('ecrit()'))
        self.assertIn('la tâche urgente coupe la tâche 2', g.evaluate('ecrit()')); self.assertIn('Il ne partage pas', self.lu(g))
        self.clique(g, 'Même priorité'); self.assertIn('partage comme l’OS normal', self.lu(g)); self.assertIn('la tâche urgente coupe la tâche 3', g.evaluate('ecrit()')); self.assertEqual(self.valeurs(g), ['27 ms', '≈ 0 ms'])

    def test_barres_contre_un_autre_calcul(self):
        g = self.ouvre(); M = self.calcul(g, 'decoupe')
        for n, mode in itertools.product(range(2, 7), ('tour', 'prio', 'egale')):
            R = [F(1, 10) + F(17 * k, 10) for k in range(35)] + [F(0), F(30, n)]
            for r, S in zip(R, g.evaluate('([M, n, m, R]) => R.map(r => M.decoupe(n, m, [r]).map(s => [s.k, s.a, s.b]))', [M, n, mode, [float(r) for r in R]])):
                B = barre(n, mode, r); self.assertEqual([s[0] for s in S], [b[0] for b in B], (n, mode, r))
                for s, b in zip(S, B): self.assertAlmostEqual(s[1], b[1], places=6); self.assertAlmostEqual(s[2], b[2], places=6)

    def test_taches_periodiques_contre_un_autre_calcul(self):
        """Les trois essais et 60 lots au hasard : même tâche sur le cœur à chaque milliseconde, mêmes échéances ratées."""
        g = self.ouvre(); M = self.calcul(g, 'partage', 'LOTS'); h = random.Random(3); lots = g.evaluate('M => Object.values(M.LOTS).map(l => l.L.slice(0, l.n))', M)
        lots += [[dict(p=h.choice([1, 10, 50, 50, 90, 99]), T=h.randrange(10, 101, 5), D=h.randint(2, 100), C=h.randint(1, 16), o=h.choice([0, 0, 13])) for _ in range(h.randint(2, 6))] for _ in range(60)]
        for L, mode in itertools.product(lots, ('tour', 'prio')):
            q = h.randint(1, 10); r = g.evaluate('([M, L, m, q]) => { const A = M.partage(L, m, q, 100), R = M.partage(L, m, q, 1000); return [R.qui, A.rates.length, R.part]; }', [M, L, mode, q]); qui, fins = periodiques(L, mode, q, 1000)
            self.assertEqual(r[0], qui, (L, mode, q)); self.assertEqual(r[1], ratees(L, fins, 100), (L, mode, q)); self.assertEqual([round(1000 * p) for p in r[2]], [qui.count(i) for i in range(len(L))])

    def test_essais_du_partage(self):
        """La charge U, les échéances ratées des deux côtés, et la phrase qui va avec."""
        g = self.fixe('partage', loin=True); L = g.evaluate('M => M.LOTS', self.calcul(g, 'LOTS'))
        for nom, cle, ch, rat, dit in (('Surcharge', 'charge', '111', ['8', '2'], 'tout ne peut pas finir à temps'), ('5 tâches égales', 'egal', '100', ['0', '0'], 'le cœur travaille tout le temps'), ('Une urgente parmi 5', 'urgent', '82', ['2', '0'], 'Il reste 18 % de temps libre')):
            T = L[cle]['L'][:5]; self.clique(g, nom); t = self.lu(g); self.assertIn(f'= {ch} %', t); self.assertIn(dit, t); self.assertEqual(self.valeurs(g), rat)
            self.assertEqual(ch, str(round(100 * sum(d['C'] / d['T'] for d in T)))); self.assertEqual(rat, [str(ratees(T, periodiques(T, m, 2, 100)[1], 100)) for m in ('tour', 'prio')])
        # Priorité de l'arrêt au plus bas : c'est lui qui est en retard, et la page le dit
        self.regle(g, 'Priorité de la tâche', 1); self.assertGreater(int(self.valeurs(g)[1]), 0); self.assertIn('essaie d’autres priorités', self.lu(g)); self.regle(g, 'Échéance de la tâche', 2); self.assertIn('Arrêt calcule 3 ms et doit finir en 2 ms : impossible', self.lu(g))

    # ---------- Étape 3 : les états ----------
    def test_cinq_etats_pas_a_pas(self):
        """« Changement suivant » passe par les états de l'autre calcul, dans l'ordre ; les cinq sont vus."""
        g = self.fixe('etats')
        for i, nom in ((2, 'Affichage'), (1, 'Moteurs'), (0, 'Arrêt')):
            self.clique(g, nom, '.cote.g .seg'); suite = ['n']
            for e, _ in itertools.groupby(vies([90, 50, 10], 'es', 8)[i].lstrip('n')): suite += ['p', 'x'] if e == 'x' and suite[-1] != 'p' else [e]      # prête et élue à la même milliseconde
            while g.locator('.nomE').inner_text() != 'Nouvelle': self.clique(g, 'Changement d’avant')
            vu = ['Nouvelle']
            for _ in suite[1:]: self.clique(g, 'Changement suivant'); vu.append(g.locator('.nomE').inner_text())
            self.assertEqual(vu, [ETAT[e] for e in suite], nom); self.assertEqual(set(vu), set(ETAT.values()))
        self.assertEqual(g.erreurs, [])

    def test_priorite_99(self):
        """Sans pause elle garde le cœur jusqu'à la fin ; avec une pause elle le rend. Ce que dit la page suit sched(7) : bloquée ou finie, et SCHED_DEADLINE au-dessus."""
        g = self.fixe('etats', loin=True, avant=ENCRE); temps = lambda: [int(x) for x in re.findall(r'(\d+) ms', self.lu(g, '[aria-label="Temps passé"]'))]
        for nom, att in (('Priorité 99 sans pause', 'rien'), ('Priorité 99 et une pause', 'sleep'), ('Les cinq états', 'es')):
            self.clique(g, nom); v = vies([90, 50, 99 if '99' in nom else 10], att, 8)[2]; self.assertEqual(temps(), [v.count('p'), v.count('x'), v.count('b')], nom); self.assertEqual(g.locator('.nomE').inner_text(), 'Terminée')
            self.assertEqual('que si elle se bloque ou finit' in g.evaluate('ecrit()'), '99' in nom)
        self.assertEqual(vies([90, 50, 99], 'rien', 8)[2], 'nnn' + 'x' * 34 + 't' * 23)
        self.clique(g, 'Priorité 99 sans pause')
        while g.locator('.nomE').inner_text() != 'En exécution': self.clique(g, 'Changement d’avant')
        self.assertIn('aucune des deux autres ne peut lui prendre le cœur', self.lu(g)); self.clique(g, 'Sources'); self.assertIn('Une tâche SCHED_DEADLINE peut encore la couper', self.lu(g))

    def test_vies_contre_un_autre_calcul(self):
        g = self.ouvre(); M = self.calcul(g, 'vie')
        for att, W, P in itertools.product(('es', 'sleep', 'ressource', 'rien'), (4, 8, 20), itertools.product((1, 50, 90, 99), repeat=3)):
            self.assertEqual(g.evaluate(VIE, [M, P, W, att]), vies(P, att, W), (att, W, P))

    # ---------- Étape 4 : l'urgence ----------
    def test_exemple_de_l_article(self):
        """54 ms d'attente avec l'OS normal, presque 0 avec le RTOS ; au pire 3 × 20 + 2 = 62 ms."""
        g = self.fixe('urgence', avant=ENCRE); self.assertEqual(self.valeurs(g), ['54 ms', '≈ 0 ms']); e = g.evaluate('ecrit()'); self.assertIn('l’arrêt attend 54 ms', e); self.assertIn('l’arrêt passe tout de suite : presque 0 ms', e)
        t = self.lu(g); self.assertIn('l’affichage, 2 programmes et les moteurs sont passés avant l’arrêt', t); self.assertIn('avancer de 54 mm', t)
        self.clique(g, 'Aller plus loin'); self.assertIn('OS normal 3 tâches × 20 + moteurs 2 62 ms', self.lu(g)); M = self.calcul(g, 'ordinaire'); t0 = g.evaluate('M => M.ordinaire({ n: 2, q: 20 })', M); self.assertEqual(attente_normale(2, 20, t0), 54)

    def test_attentes_contre_un_autre_calcul(self):
        """Appuis à des instants quelconques : la même attente que l'autre calcul ; toujours 0 avec le RTOS."""
        g = self.ouvre(); M = self.calcul(g, 'attente'); h = random.Random(8)
        for n, q, cinq in [(n, q, False) for n in range(5) for q in (5, 13, 20, 30)] + [(2, 20, True), (0, 7, True)]:
            T = [200 + 1200 * h.random() for _ in range(25)]; A = g.evaluate("([M, c, T]) => ['tour', 'prio'].map(m => T.map(t => M.attente(c, m, t)))", [M, dict(n=n, q=q, cinq=cinq), T])
            for t, a, b in zip(T, *A): self.assertAlmostEqual(a, attente_normale(n, q, t, cinq), places=6, msg=(n, q, cinq, t)); self.assertLess(b, 1e-6)

    def test_la_tache_coupee_reprend(self):
        """RTOS : l'arrêt et les moteurs coupent sans cesse, mais chaque tâche ordinaire garde sa place et finit sa tranche de 20 ms avant la suivante."""
        g = self.ouvre(); B = g.evaluate("M => M.ordonnanceur({ mode: 'prio', tranche: 20, taches: M.scenario(2, false) }).avance(1300.5).bandes().filter(s => s.e === 'execution').sort((a, b) => a.a - b.a).map(s => [s.k, s.a, s.b])", self.calcul(g, 'ordonnanceur', 'scenario'))
        G = [(k, sum(b - a for _, a, b in L)) for k, L in ((k, list(L)) for k, L in itertools.groupby([s for s in B if s[0] != 'moteurs' and s[1] >= 1200], key=lambda s: s[0]))]; self.assertGreater(len(B), 60)
        self.assertEqual([k for k, _ in G[:4]], ['affichage', 'prog1', 'prog2', 'affichage']); self.assertEqual([round(d, 6) for _, d in G[1:4]], [20] * 3); self.assertEqual(sum(b - a for k, a, b in B if k == 'moteurs' and b <= 1300), 260)

    def test_pire_cas(self):
        """La borne affichée est tenue par tous les débuts de tranche et le bouton « au pire moment » l'atteint."""
        g = self.fixe('urgence', loin=True)
        for n, q in ((0, 5), (2, 20), (4, 30), (3, 11)):
            self.regle(g, 'Autres programmes', n); self.regle(g, 'Tranche de temps', q); borne = (n + 1) * q + 2; self.assertIn(f'+ moteurs 2 {borne} ms', self.lu(g)); self.clique(g, 'Appuyer au pire moment'); self.assertEqual(self.valeurs(g), [f'{borne} ms', '≈ 0 ms'])
            self.assertAlmostEqual(max(attente_normale(n, q, t + 1e-3) for t in range(1200, 1200 + 3 * borne)), borne, delta=.01)

    def test_essais_de_l_urgence(self):
        g = self.fixe('urgence', loin=True)
        for nom, pire, dit in (('4 programmes ouverts', 102, '4 programmes'), ('Aucun programme ouvert', 22, 'l’affichage'), ('5 tâches à fond', 100, '5 tâches sont passées avant l’arrêt')):
            self.clique(g, nom); t = self.lu(g); self.assertIn(f' {pire} ms', self.lu(g, '[aria-label="Pire cas"]')); self.assertIn(dit, self.lu(g, '.cote.d .phrase')); self.assertLessEqual(int(self.valeurs(g)[0].split()[0]), pire)
        self.assertIn('100 5 = 20 %', t); self.assertTrue(g.locator('input[aria-label="Autres programmes ouverts"]').is_disabled())
        P = g.evaluate("""M => { const O = M.ordonnanceur({ mode: 'tour', tranche: 20, taches: M.scenario(0, true) }).avance(10000); return [1, 2, 3, 4, 5].map(i => O.bandes().filter(s => s.k === 'tache' + i && s.e === 'execution').reduce((a, s) => a + s.b - s.a, 0) / 100); }""", self.calcul(g, 'ordonnanceur', 'scenario'))
        for p in P: self.assertAlmostEqual(p, 20, places=6)

    def test_quarante_appuis(self):
        """Le nuage écrit la moyenne et le pire de 40 tirages ; un autre tirage change la moyenne, jamais la borne."""
        g = self.fixe('urgence', loin=True, avant=ENCRE); vus = set()
        for _ in range(5):
            e = g.evaluate('ecrit()'); moy, pire = int(re.search(r'moyenne (\d+) ms', e)[1]), int(re.search(r'pire des 40 : (\d+) ms', e)[1]); vus.add((moy, pire)); self.assertLessEqual(pire, 62); self.assertLess(1.3 * moy, pire); self.assertIn('pire des 40 : presque 0 ms', e); self.clique(g, '40 autres')
        self.assertGreater(len(vus), 1)

    def test_bouton_d_arret(self):
        """Chaque appui, à la souris comme au clavier, donne une attente tenue par la borne ; « Même appui » rejoue la même."""
        g = self.fixe('urgence'); vus = set()
        for k in range(8):
            g.locator('.bau').click() if k % 2 else g.locator('.bau').press('Enter'); self.image(g); v = self.valeurs(g); vus.add(v[0]); self.assertEqual(v[1], '≈ 0 ms'); self.assertLessEqual(int(re.search(r'\d+', v[0])[0]), 62)
        self.assertGreater(len(vus), 2); self.assertEqual(g.locator('.commence').count(), 0); self.assertEqual(g.erreurs, [])

    # ---------- Le temps ----------
    def test_pause(self):
        g = self.ouvre(avant=HORLOGE); g.evaluate('tourne()'); voit = lambda: re.sub(r'\s+', ' ', g.inner_text('.cote.d'))
        for i in range(4):
            g.locator('.onglets [role=tab]').nth(i).click(); g.evaluate('film(.6, 60)'); g.locator('.barre .fort').click(); g.wait_for_timeout(50); self.assertIn('Lecture', g.inner_text('.barre')); a = voit(); g.evaluate('film(3, 60)'); g.wait_for_timeout(50)
            self.assertEqual(voit(), a, self.ETAPES[i]); g.locator('.barre .fort').click(); g.wait_for_timeout(50); self.assertIn('Pause', g.inner_text('.barre'))

    def test_meme_film_a_30_et_144_images(self):
        """Quatre instants de chaque étape, à 30 puis à 144 images par seconde : la page dit la même chose. Dessin à plat : des centaines d'images de 3D seraient trop lentes sans carte graphique."""
        def joue(i):
            g = self.ouvre(avant=HORLOGE + ';' + SANS_WEBGL); vu = []
            for e, geste in enumerate(('.barre .stop', '.barre .stop', '.essai >> nth=0', '.bau')):
                g.locator('.onglets [role=tab]').nth(e).click()
                if e == 3: g.locator('.essai.pire').click(); geste = '.barre .outil >> nth=1'      # l'appui au hasard n'est pas le même d'une page à l'autre
                g.wait_for_timeout(60); g.evaluate('tourne()') if not e else None; g.locator(geste).click(); g.wait_for_timeout(30)
                for s in (.97, .83, 1.1, 2.4): g.evaluate(f'film({s}, {i})'); g.wait_for_timeout(40); vu.append((self.ETAPES[e], re.sub(r'\d+(?= ms)', lambda m: str(round(int(m[0]) / 4)), re.sub(r'\s+', ' ', g.inner_text('.cote.d')))))
            self.assertEqual([x for x in g.erreurs if 'WebGL' not in x], []); return vu
        a, b = joue(30), joue(144); self.assertEqual(a, b); self.assertGreater(len(set(a)), 10)


if __name__ == '__main__':
    unittest.main()
