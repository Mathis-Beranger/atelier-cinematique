"""Page systemes-communication (bus CAN) : exemples de l'article, essais, calculs refaits en Python, dessin en 3D et à plat, réglages aux extrêmes."""
import math, random, re, unittest
from pilote import PageDuGlossaire

# Le temps de la page à la main : il n'avance que par avance(secondes, images par seconde), la page se redessine quand même. Une erreur de dessin est rendue à la page, sans bloquer la suite ; la 3D, lente sans carte graphique, n'est dessinée qu'à la fin de chaque avance
HORLOGE = """(() => { const vrai = requestAnimationFrame.bind(window); let V = 1000, F = [], id = 0, arme = false; const sert = () => { const f = F; F = []; for (const [, c] of f) try { c(V); } catch (e) { setTimeout(() => { throw e; }); } };
  window.requestAnimationFrame = c => { F.push([++id, c]); if (!arme) { arme = true; vrai(() => { arme = false; sert(); }); } return id; }; window.cancelAnimationFrame = i => { F = F.filter(f => f[0] !== i); }; performance.now = () => V;
  let en3d = false, B; Object.defineProperty(window, 'Bus3D', { get: () => B, set: b => { B = b; const P = b.Scene.prototype, dessine = P.image; P.image = function (e) { (en3d ? dessine : P.montage).call(this, e); }; } });
  window.avance = (s, hz) => { for (let i = 1, n = Math.round(s * hz); i <= n; i++) { en3d = i === n; V += 1000 / hz; sert(); } en3d = false; }; })();"""
# Ce que chaque toile a écrit depuis son dernier effacement : [texte, x, y, couleur]
ECRITS = """(P => { const f = P.fillText, e = P.clearRect; P.fillText = function (s, x, y, ...a) { (this.canvas.ecrits = this.canvas.ecrits || []).push([String(s), x, y, this.fillStyle]); return f.call(this, s, x, y, ...a); };
  P.clearRect = function (...a) { this.canvas.ecrits = []; return e.apply(this, a); }; })(CanvasRenderingContext2D.prototype);"""
SANS_3D = "(P => { const g = P.getContext; P.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; })(HTMLCanvasElement.prototype);"
NOMS = ['Arrêt d’urgence', 'Moteurs', 'Écran', 'Caméra', 'Batterie']
FILTRES = [(0x600, 0x6FF), (0, 0x0FF), (0, 0x3FF), (0x400, 0x4FF), (0x500, 0x5FF)]      # identifiants gardés par chaque nœud
IDS = [0x010, 0x100, 0x080, 0x200, 0x300]


# ---------- Les calculs, refaits autrement ----------
def crc15(bits):
    """Reste de la division de M(x)·x^15 par x^15 + x^14 + x^10 + x^8 + x^7 + x^4 + x^3 + 1 (Bosch, CAN Specification 2.0)."""
    g, m = sum(1 << k for k in (15, 14, 10, 8, 7, 4, 3, 0)), int(bits, 2) << 15
    while m.bit_length() > 15:
        m ^= g << (m.bit_length() - 16)
    return m


def trame(ident, octets):
    """Les bits d'une trame, bourrage compris, puis le CRC. Un bit de bourrage est écrit a (0) ou b (1)."""
    nu = f'0{ident:011b}000{len(octets):04b}' + ''.join(f'{v:08b}' for v in octets); crc = crc15(nu); bus = ''
    for b in nu + f'{crc:015b}':
        bus += b; lu = bus.replace('a', '0').replace('b', '1')
        if lu.endswith(('00000', '11111')): bus += 'b' if b == '0' else 'a'
    return bus + '101' + '1' * 7 + '111', crc


def en_bits(t):
    return t.replace('a', '0').replace('b', '1')


def bout_de_ligne(debit, ra, rb, m, droite):
    """Le signal d'un bout du bus par la méthode des caractéristiques (Bergeron), pas de 2,5 ns : ligne de 40 m et 120 Ω, émetteur de 5 V à travers 90 Ω au mètre m. Rend [V, pas par bit], à partir du front reçu."""
    Z, n, bits = 120, round(400_000 / debit), [0, 1, 0, 1, 1, 0, 1, 0]; a, b = 2 * m, 80 - 2 * m; T = n * 8 + max(a, b)
    vs, ia, ib, vg, vd, jg, jd = ([0.0] * T for _ in range(7)); ha = lambda L, J, t, d: L[t - d] + Z * J[t - d] if t >= d else 0.0
    for t in range(T):
        hg, hd = ha(vs, ia, t, a), ha(vs, ib, t, b); vg[t], vd[t] = hg / 2 if ra else hg, hd / 2 if rb else hd; jg[t], jd[t] = (vg[t] - hg) / Z, (vd[t] - hd) / Z      # 120 Ω absorbe tout, un bout libre renvoie tout
        ea, eb, g = ha(vg, jg, t, a), ha(vd, jd, t, b), 0 if t // n < 8 and bits[t // n] else 1 / 90
        vs[t] = ((ea + eb) / Z + 5 * g) / (2 / Z + g); ia[t], ib[t] = (vs[t] - ea) / Z, (vs[t] - eb) / Z
    return ((vd[b:], vg[a:])[0 if droite else 1])[:n * 8], n


class SystemesCommunication(PageDuGlossaire, unittest.TestCase):
    PAGE, ETAPES = 'systemes-communication', ['bus', 'trame', 'arbitrage', 'blocage']

    # ---------- Aides ----------
    def lente(self, taille='ordi', etape=None, avant='', **ctx):
        """La page avec le temps à la main."""
        return self.ouvre(taille, etape, avant=HORLOGE + ECRITS + avant, **ctx)

    def avance(self, g, s, hz=20):
        """20 images par seconde : le pas le plus long que la page accepte."""
        g.evaluate('([s, h]) => avance(s, h)', [s, hz]); self.image(g); self.image(g)

    def onglet(self, g, i):
        g.locator('.onglets [role=tab]').nth(i).click(); self.image(g)

    def plus(self, g, *cotes):
        for c in cotes: self.clique(g, 'Aller plus loin', '.cote.' + c)

    def noeuds(self, g):
        """Ce que fait chaque nœud, d'après son nom accessible."""
        return [n.split('. Envoyer')[0] for n in g.eval_on_selector_all('.nd', "B => B.map(b => b.getAttribute('aria-label'))")]

    def droite(self, g):
        return self.lu(g, '.cote.d:not(.cache)')

    def composant(self, g):
        """Le programme de la page, calculs et composant, sans affichage : C.N le réseau, C.A l'arbitrage, C.B le blocage."""
        return g.evaluate_handle("js => new Function('DCLogic', js + '\\n;return new Component({});')(class { constructor(p) { this.props = p; } setState(o) { Object.assign(this.state, o); } })", 'class Component extends'.join(re.sub(r'@image\([^)]*\)', '', s) for s in self.source()))

    def cases(self, g, ligne):
        """La frise de l'arbitrage : 0 pour A, puis les autres nœuds, le bus en dernier."""
        return ''.join(g.evaluate("l => { const T = [...document.querySelectorAll('.tab .bit')].map(b => b.innerText.trim()); return T.slice(l < 0 ? T.length + 10 * l : 10 * l).slice(0, 10); }", ligne))

    def bits_dessines(self, g):
        """Les bits écrits sur la trame dessinée, dans l'ordre de lecture ; ceux de bourrage (en blanc sur bleu) sont écrits a et b."""
        E = g.evaluate("""() => { const c = document.querySelector('.scene canvas[role=img]'), a = document.querySelector('.app').getBoundingClientRect(), t = document.querySelector('.trame').getBoundingClientRect();
          return c.ecrits.filter(e => /^[01]$/.test(e[0]) && e[2] > t.top - a.top && e[2] < t.bottom - a.top); }""")
        return ''.join(e[0] if e[3] != '#ffffff' else 'ab'[int(e[0])] for e in sorted(E, key=lambda e: (round(e[2]), e[1])))

    # ---------- Toutes les commandes ----------
    def test_actionne_bus(self):
        self.actionne(self.ouvre(), 0)

    def test_actionne_trame(self):
        self.actionne(self.ouvre(), 1)

    def test_actionne_arbitrage(self):
        self.actionne(self.ouvre(), 2)

    def test_actionne_blocage(self):
        self.actionne(self.ouvre(), 3)

    # ---------- Étape 1 : le bus ----------
    def test_essais_du_bus(self):
        """Un message passe ; un nœud débranché ne reçoit rien et ne gêne pas les autres ; une résistance en moins : l'écho, et des bits encore bien lus."""
        g = self.lente(); envoie = ['Arrêt d’urgence, envoie', 'Moteurs', 'Écran', 'Caméra', 'Batterie']; recu = ['Arrêt d’urgence, envoie', 'Moteurs, gardent le message', 'Écran, garde le message', 'Caméra, ignore le message', 'Batterie, ignore le message']
        self.assertEqual(self.noeuds(g), envoie, 'avant l’arrivée du message'); self.avance(g, 4.5); self.assertEqual(self.noeuds(g), recu); self.assertIn('STOP 0x010 Tout le monde reçoit le message. Les moteurs et l’écran le gardent, les autres l’ignorent.', self.droite(g))
        self.clique(g, 'Un nœud débranché'); self.avance(g, 4.5); self.assertEqual(self.noeuds(g), recu[:2] + ['Écran, débranché'] + recu[3:]); self.assertIn('L’écran est débranché : rien n’arrive. Les autres reçoivent quand même.', self.droite(g))
        self.clique(g, 'Rebrancher : Écran'); self.assertEqual(self.noeuds(g), recu)
        self.clique(g, 'Une résistance en moins'); self.avance(g, 6.5); self.assertEqual(self.noeuds(g), recu); self.plus(g, 'd'); t = self.droite(g)
        for m in ('Il manque une résistance : au bout du bus le signal rebondit et revient en écho.', 'Sur un bus court le message passe encore', '= 60 Ω', 'une seule = 120 Ω', 'retour au 1 : retard de 0,3 µs'): self.assertIn(m, t)
        self.assertIn('Bits envoyés 0 1 0 1 1 0 1 0. Bits lus 0 1 0 1 1 0 1 0.', g.get_attribute('.signal canvas', 'aria-label')); self.plus(g, 'g'); self.clique(g, 'aucune'); self.avance(g, 6.5)
        self.assertEqual(self.noeuds(g)[1:], [n + ', illisible' for n in NOMS[1:]]); self.assertIn('il devient illisible. Tous les nœuds jettent le message.', self.droite(g)); self.assertIn('retour au 1 : trop lent', self.droite(g)); self.assertIn('Bits lus 0 0 0 0 0 0 0 0.', g.get_attribute('.signal canvas', 'aria-label'))
        self.clique(g, 'Réduire', '.cote.g'); self.clique(g, 'Un message passe'); self.avance(g, 4.5); self.assertEqual(self.noeuds(g), recu); self.assertEqual(g.erreurs, [])

    def test_chaque_noeud_parle(self):
        """Un clic sur chaque nœud, dans la scène : son message, son identifiant, et qui le garde d'après les filtres. Les moteurs arrêtés envoient 0 m/s."""
        g = self.lente(); dits = ['STOP', '1,2 m/s', 'démarre', 'colis vu', '80 %']
        for i in (2, 1, 3, 4, 0, 1):
            g.locator('.nd').nth(i).click(); self.avance(g, 6.5); mot = '0 m/s' if i == 1 and dits[0] == '' else dits[i]; dits[0] = '' if i == 0 else dits[0]
            self.assertIn(f'{mot} 0x{IDS[i]:03X}', self.droite(g)); garde = [j for j in range(5) if j != i and FILTRES[j][0] <= IDS[i] <= FILTRES[j][1]]
            self.assertEqual([j for j, n in enumerate(self.noeuds(g)) if 'garde' in n], garde, NOMS[i]); self.assertIn('envoie', self.noeuds(g)[i])

    def test_phrases_du_bus_a_tous_les_reglages(self):
        """Tous les branchements, résistances, nombres de nœuds et émetteurs, quatre identifiants : la phrase, les accords et la mention « le message passe encore » suivent le calcul."""
        g = self.ouvre(); P = g.evaluate("""C => { const L = []; C.state.onglet = 'bus'; for (let nb = 2; nb <= 5; nb++) for (let env = 0; env < nb; env++) for (let p = 0; p < 1 << nb; p++) for (const [ra, rb] of [[1, 1], [1, 0], [0, 1], [0, 0]]) for (const id of [0x010, 0x250, 0x450, 0x700]) {
          Object.assign(C.N, { nb, env, id, ra: !!ra, rb: !!rb, prise: C.N.prise.map((_, i) => i >= nb || !!(p >> i & 1)) }); C.calculeR(); C.zR = null; const v = C.ditR(); L.push([nb, env, p, ra + rb, id, v[0], C.N.R.gardent, C.valsBus().nuance]); } return L; }""", self.composant(g))
        LES, FEM = ['l’arrêt d’urgence', 'les moteurs', 'l’écran', 'la caméra', 'la batterie'], {3, 4}; self.assertGreater(len(P), 4000)
        def liste(L): s = ' et '.join([', '.join(LES[i] for i in L[:-1])] * (len(L) > 1) + [LES[L[-1]]]); return s[0].upper() + s[1:]
        def coupes(L): return f"{liste(L)} {'sont' if len(L) > 1 or L == [1] else 'est'} débranché{'e' * (set(L) <= FEM)}{'s' * (len(L) > 1 or L == [1])}"
        for nb, env, p, r, ident, dit, gardent, nuance in P:
            autres = [i for i in range(nb) if i != env]; la = [i for i in autres if p >> i & 1]; G = [i for i in la if FILTRES[i][0] <= ident <= FILTRES[i][1]]; self.assertEqual(gardent, G)
            if not p >> env & 1: voulu = coupes([env]) + ' : le message ne sort pas.'
            elif not la: voulu = 'Aucun autre nœud n’est branché : personne ne répond.'
            elif not r: voulu = 'Sans résistance le signal rebondit : il devient illisible. Tous les nœuds jettent le message.'
            elif r == 1: voulu = 'Il manque une résistance : au bout du bus le signal rebondit et revient en écho.'
            elif len(la) < len(autres): voulu = coupes([i for i in autres if i not in la]) + f" : rien n’arrive. {'Les autres reçoivent' if len(la) > 1 else 'L’autre reçoit'} quand même."
            elif not G: voulu = 'Tout le monde reçoit le message. Personne ne le garde.'
            else: k = len(la) - len(G); voulu = f"Tout le monde reçoit le message. {liste(G)} le garde{'nt' * (len(G) > 1 or G == [1])}" + ('.' if not k else ', les autres l’ignorent.' if k > 1 else ', l’autre l’ignore.')
            self.assertEqual(dit.replace('\u00a0', ' '), voulu, (nb, env, p, r, ident)); self.assertEqual(nuance, r == 1 and bool(la) and bool(p >> env & 1), (nb, env, p, r))

    def test_ligne_et_ses_echos(self):
        """Le signal au bout du bus, comparé à un calcul par la méthode des caractéristiques, à tous les débits, pour chaque émetteur (à 500 et 1000 kbit/s) et chaque résistance retirée : 2 V, 2,9 V ou 5 V, retard du retour au 1, bits lus."""
        g = self.ouvre(); M = self.calcul(g, 'ligne', 'pos')
        for debit, E in ((125, [3]), (250, [1]), (500, range(5)), (1000, range(5))):
            for i in E:
                m, e = g.evaluate('([M, i]) => [Math.round(M.pos(i) * 40), M.pos(i)]', [M, i])
                for ra, rb, vue, v0 in ((1, 1, 1, 2), (1, 0, 0, 20 / 7), (0, 1, 1, 20 / 7), (0, 0, 1, 5)):
                    with self.subTest(debit=debit, emetteur=NOMS[i], ra=ra, rb=rb):
                        P = g.evaluate('([M, ...a]) => { const S = M.ligne(...a); return { V: [...S.V], n: S.n, lus: S.lus, bon: S.bon, retour: Number.isFinite(S.retour) ? S.retour : -1 }; }', [M, debit, ra, rb, e, vue]); V, n = bout_de_ligne(debit, ra, rb, m, vue); L = P['V']
                        self.assertEqual((P['n'] * 2, len(L) * 2), (n, len(V)))
                        loin = [k for k in range(1, len(L) - 1) if not min(V[2 * k - 2:2 * k + 3]) - 1e-6 <= L[k] <= max(V[2 * k - 2:2 * k + 3]) + 1e-6]; self.assertEqual(loin, [], 'courbes différentes, à un pas de 5 ns près'); self.assertAlmostEqual(L[-3], v0, delta=.15 if ra or rb else .5)      # fin du dernier 0
                        lus = [0 if v > .9 else 1 if v < .5 else None for v in (V[int((k + .875) * n)] for k in range(8))]; self.assertEqual(P['lus'], lus); self.assertEqual(P['bon'], ra + rb > 0)
                        retard = 0 if ra and rb else -1 if not ra + rb else 2 * (40 - m if ra else m) * .005; self.assertAlmostEqual(P['retour'], retard, delta=.011)      # aller et retour jusqu'au bout libre, à 5 ns par mètre

    def test_meme_message_en_3d_et_a_plat(self):
        """Sans WebGL, le dessin à plat dit la même chose que la 3D et se règle pareil : un clic sur un nœud, sur une résistance, sur « rebrancher »."""
        P = [self.lente(), self.lente(avant=SANS_3D)]; self.assertEqual([g.evaluate("(c => !!(c.getContext('webgl2') || c.getContext('webgl')))(document.querySelector('.scene3'))") for g in P], [True, False])
        def gestes(g): yield; self.clique(g, 'Un nœud débranché'); yield; self.clique(g, 'Rebrancher : Écran'); g.locator('.nd').nth(3).click(); yield; self.clique(g, 'Retirer la résistance de 120 ohms du bout droite'); yield; self.clique(g, 'Retirer la résistance de 120 ohms du bout gauche'); yield; self.clique(g, 'Remettre la résistance de 120 ohms du bout droite'); self.clique(g, 'Un message passe'); yield
        for k, _ in enumerate(zip(*map(gestes, P))):
            vus = []
            for g in P:
                self.avance(g, 7); mots = {e[0] for e in g.evaluate("document.querySelector('.scene canvas[role=img]').ecrits")}; toile = {m: sum(e[0] == m for e in g.evaluate("document.querySelector('.scene canvas[role=img]').ecrits")) for m in ('garde', 'ignore', 'illisible')}
                self.assertLessEqual({'Batterie', 'Écran', 'Caméra'}, mots | {''}); vus.append((self.noeuds(g), self.lu(g, '.cote.d:not(.cache)'), g.eval_on_selector_all('.bout, .rebranche', "B => B.map(b => b.getAttribute('aria-label'))"), toile))
            self.assertEqual(vus[0], vus[1], f'geste {k}'); self.assertEqual(sum(vus[0][3].values()), sum('gard' in n or 'ignor' in n or 'illisible' in n for n in vus[0][0]), 'réponses dessinées')
        self.assertEqual(P[0].erreurs, []); self.assertEqual([e for e in P[1].erreurs if 'creating WebGL context' not in e], [])

    def test_a_plat_a_toutes_les_largeurs(self):
        """Sans WebGL, de 320 à 1920 pixels, pendant qu'on élargit et qu'on change d'étape, et même dans une zone presque nulle : aucune erreur (rayon négatif), rien ne dépasse."""
        for taille in ('ordi', 'tel'):
            g = self.lente(taille, avant=SANS_3D); self.avance(g, 4.5); bon = lambda ou: self.assertEqual([e for e in g.erreurs if 'creating WebGL context' not in e], [], ou)
            for k, w in enumerate(range(320, 1921, 80) if taille == 'ordi' else range(320, 941, 62)):
                g.set_viewport_size({'width': w, 'height': (844, 600, 420)[k % 3]}); g.evaluate('avance(.05, 60)'); self.image(g); self.assertLessEqual(g.evaluate('document.documentElement.scrollWidth - innerWidth'), 0, w); bon(w)
                if k % 4 == 0: self.onglet(g, 1); self.onglet(g, 0); bon(w)
            for o in (0, 1):
                self.onglet(g, o)
                for w, h in ((900, 0), (900, 60), (900, 144), (60, 400), (71, 220), (130, 300), (300, 100)):
                    g.evaluate("([w, h]) => { for (const e of document.querySelectorAll('.centre, .trame')) e.style.cssText = `width:${w}px!important;min-height:0!important` + (e.matches('.centre') ? `;height:${h}px!important;align-self:start` : ''); }", [w, h]); self.image(g); g.evaluate('avance(.05, 60)'); bon((w, h))
                g.evaluate("for (const e of document.querySelectorAll('.centre, .trame')) e.style.cssText = ''"); self.image(g)

    def test_arriver_en_pause_sur_le_bus(self):
        """La page ouverte à une autre étape puis mise en pause : « Le bus » montre le message arrivé, comme le dit sa phrase."""
        g = self.lente(etape='trame'); self.clique(g, 'Pause'); self.onglet(g, 0); self.image(g); self.assertEqual(self.noeuds(g)[1:3], ['Moteurs, gardent le message', 'Écran, garde le message'])
        self.assertEqual(sum(e[0] == 'garde' for e in g.evaluate("document.querySelector('.scene canvas[role=img]').ecrits")), 2, 'réponses dessinées')

    def test_le_mot_suit_les_octets(self):
        """La charge et la vitesse affichées sont celles des octets envoyés, modifiés à l'étape « La trame »."""
        g = self.lente(); g.locator('.nd').nth(4).click(); self.assertIn('80 % 0x300', self.droite(g)); self.onglet(g, 1); self.plus(g, 'g'); c = g.locator('.hexs input').first; self.assertEqual(c.input_value(), '50'); c.fill('32'); c.press('Enter'); self.onglet(g, 0); self.assertIn('50 % 0x300', self.droite(g))
        self.plus(g, 'g'); self.regle(g, 'Octets de données', 0); self.assertNotIn('%', self.droite(g)); g.locator('.nd').nth(1).click(); self.assertIn('1,2 m/s 0x100', self.droite(g)); self.regle(g, 'Octets de données', 1); self.assertNotIn('m/s', self.droite(g))

    # ---------- Étape 2 : la trame ----------
    def test_trames_au_hasard(self):
        """1500 trames (graine 20261225) : CRC, bourrage, champs et longueur, bit par bit. Puis la trame publiée par dbcutility : 0x123, octets 11 22, CRC 0x04B7, 2 bits de bourrage, 62 bits sans l'IFS."""
        h = random.Random(20261225); L = [(0x123, [0x11, 0x22]), (0, []), (2047, [255] * 8), (0, [0] * 8)]
        for _ in range(1500):
            f = h.random() < .6; L.append((h.randrange(2048) if f else h.choice((0, 31, 1984, 2047, 0x555)), [h.randrange(256) if f else h.choice((0, 255, 15, 240, 1, 128)) for _ in range(h.randrange(9))]))
        g = self.ouvre(); P = g.evaluate("([M, L]) => L.map(([i, d]) => { const T = M.trameCan(i, d); return { t: T.B.map(b => 'ab01'[b.v + (b.plus ? 0 : 2)]).join(''), crc: T.crc, u: T.utiles, a: T.ajout, nu: M.sansPlus(T).B.map(b => b.v).join(''), F: T.F.map(f => [f.cle, f.n, f.bits.filter(b => !b.plus).map(b => b.v).join('')]) }; })", [self.calcul(g, 'trameCan', 'sansPlus'), L])
        for (i, d), p in zip(L, P):
            t, crc = trame(i, d); n = 8 * len(d); self.assertEqual((p['t'], p['crc'], p['u'], p['u'] + p['a']), (t, crc, 47 + n, len(t)), (i, d)); self.assertEqual(p['nu'], re.sub('[ab]', '', t)); self.assertLessEqual(len(t), 55 + 10 * len(d))
            self.assertIsNone(re.search('0{6}|1{6}', en_bits(t)[:-13])); self.assertEqual([c for c in p['F'] if c[0] != 'don'], [['sof', 1, '0'], ['id', 11, f'{i:011b}'], ['rtr', 1, '0'], ['ide', 1, '0'], ['r0', 1, '0'], ['dlc', 4, f'{len(d):04b}'], ['crc', 15, f'{crc:015b}'], ['del1', 1, '1'], ['ack', 1, '0'], ['del2', 1, '1'], ['eof', 7, '1' * 7], ['ifs', 3, '111']])
            self.assertEqual([c for c in p['F'] if c[0] == 'don'], [['don', n, ''.join(f'{v:08b}' for v in d)]] if d else [])
        self.assertEqual((P[0]['crc'], P[0]['a'], en_bits(P[0]['t'])[:-3]), (0x04B7, 2, '00010010001100000110000100010010001000001100101101111011111111'))

    def test_trame_lue_a_l_ecran(self):
        """Les bits dessinés sont ceux du calcul indépendant, bourrage en bleu compris, sur une ligne comme sur plusieurs ; le total, le CRC et la durée aussi."""
        h = random.Random(7)
        for taille in ('ordi', 'tel'):
            g = self.lente(taille, etape='trame'); self.plus(g, 'g', 'd')
            for n in (0, 1, 3, 8):
                ident, octets = h.randrange(2048), [h.choice((0, 255, h.randrange(256))) for _ in range(n)]; self.regle(g, 'Identifiant du message', ident); self.regle(g, 'Octets de données', n)
                for k, v in enumerate(octets): c = g.locator('.hexs input').nth(k); c.fill(f'{v:02x}'); c.press('Enter')
                self.image(g); self.image(g); t, crc = trame(ident, octets); self.assertEqual(self.bits_dessines(g), t, (taille, ident, octets)); plus = len(re.findall('[ab]', t)); self.assertIn(f'{47 + 8 * n} + {plus} de bourrage = {len(t)} bits', self.droite(g)); self.assertIn(f'= {len(t) * 2} µs', self.droite(g))
                g.locator('.champ[aria-label^="CRC"]').first.click(); self.image(g); self.assertIn(f'CRC 15 bits 0x{crc:04X}', self.droite(g))
            self.clique(g, 'Bits de bourrage'); self.image(g); self.assertEqual(self.bits_dessines(g), re.sub('[ab]', '', t)); self.assertEqual(g.erreurs, [])

    def test_essais_de_la_trame(self):
        """Chaque essai en un clic, puis champ par champ ; « Que des 0 » : 10 bits de bourrage sur 89."""
        g = self.lente(etape='trame'); self.plus(g, 'd')
        for essai, ident, octets, total in (('Huit octets', 700, [1, 60, 162, 0, 127, 16, 228, 5], '111 + 8 de bourrage = 119 bits'), ('Que des 0', 0, [0] * 4, '79 + 10 de bourrage = 89 bits'), ('Un seul octet', 16, [1], '55 + 4 de bourrage = 59 bits')):
            self.clique(g, essai); self.image(g); self.assertEqual(self.bits_dessines(g), trame(ident, octets)[0]); self.assertIn(total, self.droite(g)); self.assertIn('SOF 1 bit Départ', self.droite(g)); self.avance(g, 3); self.assertIn(f'Identifiant 11 bits {ident}', self.droite(g))
        vus = []
        for _ in range(13): vus.append(g.inner_text('.cote.d:not(.cache) h2')); self.clique(g, 'Champ suivant')
        self.assertEqual(vus, ['Identifiant', 'RTR', 'IDE', 'r0', 'DLC', 'Données', 'CRC', 'Délimiteur', 'ACK', 'Délimiteur', 'EOF', 'IFS', 'SOF'])

    def test_octets_saisis_n_importe_comment(self):
        """Les cases hexadécimales : minuscules, un seul chiffre, vide, lettres hors de l'hexadécimal. Le bit de données suit."""
        g = self.lente(etape='trame'); self.plus(g, 'g'); c = g.locator('.hexs input').first
        for saisi, garde, v in (('a5', 'A5', 0xA5), ('7', '7', 7), ('', '', 0), ('zz', '', 0), ('Ff', 'FF', 255)): c.fill(saisi); c.press('Enter'); self.image(g); self.image(g); self.assertEqual((c.input_value(), self.bits_dessines(g)), (garde, trame(16, [v])[0]), saisi)
        self.assertEqual(g.erreurs, [])

    # ---------- Étape 3 : qui parle ? ----------
    def test_exemple_de_l_article(self):
        """812 contre 808 : mêmes bits jusqu'au 7 ; au bit 8, A envoie 1, lit 0 et se tait ; le bus porte l'identifiant de C, qui gagne."""
        g = self.lente(etape='arbitrage'); self.assertEqual([self.cases(g, i) for i in (0, 1)], ['1100101100', '1100101000']); self.avance(g, .5); self.assertEqual(self.cases(g, -1), '1100101'); self.assertIn('pas encore décidé', self.droite(g))
        self.avance(g, 1); self.assertIn('A envoie 1 et C envoie 0 : le 0 écrase le 1.', self.droite(g)); self.assertEqual(g.locator('.bit.perd').count(), 0, 'A se tait avant d’avoir lu')
        self.avance(g, .5); self.assertIn('C identifiant 808 A a envoyé 1 mais il lit 0 : il se tait.', self.droite(g)); self.assertEqual(g.evaluate("[...document.querySelectorAll('.tab .bit')].findIndex(b => b.matches('.perd'))"), 7, 'la case du bit 8 de A')
        self.avance(g, 6); self.assertEqual(self.cases(g, -1), '1100101000'); self.assertIn('808 est plus petit que 812 : C passe et A réessaiera.', self.droite(g))

    def test_essais_de_l_arbitrage(self):
        g = self.lente(etape='arbitrage'); self.plus(g, 'g')
        for essai, fige, fin in (('808 contre 812', 'C a envoyé 1 mais il lit 0', '808 est plus petit que 812 : A passe'), ('Deux fois 808', 'C’est interdit sur un vrai bus', 'Personne'), ('812 contre 513', 'A a envoyé 1 mais il lit 0', '513 est plus petit que 812 : C passe'), ('812 contre 808', 'A a envoyé 1 mais il lit 0', '808 est plus petit que 812 : C passe')):
            self.clique(g, essai); self.avance(g, 1.5); self.assertIn(fige, self.droite(g), essai); self.avance(g, {'812 contre 513': 12, 'Deux fois 808': 1}.get(essai, 5)); self.assertIn(fin, self.droite(g), essai)
        self.clique(g, 'Un 3e nœud'); self.avance(g, 1.5); self.assertIn('B a envoyé 1 mais il lit 0 : il se tait.', self.droite(g)); self.assertEqual(self.cases(g, 1), '1101001000'); self.clique(g, 'Parasite'); self.assertIn('leur écart ne bouge pas', self.droite(g)); self.assertTrue(g.is_visible('.dock.bits canvas'))

    def test_le_plus_petit_gagne_toujours(self):
        """400 tirages à deux ou trois nœuds (graine 5) : le bus porte le plus petit identifiant ; chacun se tait à son premier 1 contre un 0 du bus. Le parasite ne change pas l'écart."""
        h = random.Random(5); L = [[f'{h.randrange(1024):010b}' for _ in range(h.choice((2, 3)))] for _ in range(400)]; g = self.ouvre(); M = self.calcul(g, 'arbitre', 'departs', 'centres', 'fils')
        P = g.evaluate("""([M, L]) => L.map(l => { const R = M.arbitre(l.map(s => [...s].map(Number))); R.V = M.departs(R.bus); R.C = M.centres(R.bus); let e = 0, d = 0; for (let u = 0; u < 10; u += .02) { const [a, b] = M.fils(R, u, true), [c, f] = M.fils(R, u, false); e = Math.max(e, Math.abs(a - b - c + f)); d = Math.max(d, Math.abs(a - c)); } return [R.bus.join(''), R.perdu, R.restent, e, d]; })""", [M, L])
        for l, (bus, perdu, restent, ecart, fil) in zip(L, P):
            m = min(l); self.assertEqual(bus, m); self.assertEqual(restent, [i for i, s in enumerate(l) if s == m]); self.assertEqual(perdu, [None if s == m else next(k for k in range(10) if s[k] != m[k]) for s in l]); self.assertLess(ecart, 1e-9); self.assertGreater(fil, .8)

    # ---------- Étape 4 : le blocage ----------
    def test_exemples_du_blocage(self):
        """500 kbit/s : 1 bit = 2 µs, 135 bits, 270 µs d'attente au pire, 540 µs en tout ; débit doublé, moitié moins ; sans données ou sans bourrage, 94, 110 et 222 µs."""
        g = self.lente(etape='blocage'); self.plus(g, 'd')
        def lit(*m): t = self.droite(g); [self.assertIn(x, t) for x in m]
        lit('L’arrêt attend 270 µs La trame vient de partir', '1 bit = 1 500 000 bit/s = 2 µs', 'trame = 135 × 2 = 270 µs', 'total = 270 + 270 = 540 µs'); self.assertIn('La trame en cours : 135 bits soit 111 + 24 de bourrage', self.lu(g, '.dock:not(.cache)'))
        self.clique(g, 'Débit doublé'); lit('L’arrêt attend 135 µs', '= 1 µs', 'total = 135 + 135 = 270 µs'); self.clique(g, 'Au milieu de la trame'); lit('attente = 270 − 135 = 135 µs', 'total = 135 + 270 = 405 µs', 'Il laisse passer le reste')
        self.clique(g, 'Le pire moment'); lit('total = 270 + 270 = 540 µs'); self.plus(g, 'g'); self.clique(g, 'aucun'); lit('trame = 111 × 2 = 222 µs'); self.regle(g, 'Données de la trame en cours', 0); lit('trame = 47 × 2 = 94 µs'); self.clique(g, 'maximal'); lit('trame = 55 × 2 = 110 µs'); self.regle(g, 'Instant de l’appui', 100); lit('L’arrêt attend 0 µs La trame vient de finir : il part tout de suite.')

    def test_blocage_a_tous_les_reglages(self):
        """Attente et total comparés au calcul direct : longueur maximale 55 + 10 bits par octet (Davis et coll.), attente = ce qui reste de la trame. La frise tient dans son axe."""
        g = self.ouvre(); P = g.evaluate("""([M, C]) => { const L = []; for (const d of [125, 250, 500, 1000]) for (let n = 0; n < 9; n++) for (const max of [false, true]) for (const a of [0, 1, 37, 50, 99, 100]) for (const n2 of [0, 8]) { const R = M.blocage(d, n, max, a / 100, n2); C.B.R = R; L.push([d, n, max, a, n2, R.appui, R.d1, R.attente, R.total, R.fin, C.axeVoulu(), M.tramePire(n, max).B.length]); } return L; }""", [self.calcul(g, 'blocage', 'tramePire'), self.composant(g)])
        for d, n, plein, a, n2, appui, d1, attente, total, fin, axe, dessines in P:
            b = lambda k: 55 + 10 * k if plein else 47 + 8 * k; D1, D2 = b(n) * 1000 / d, b(n2) * 1000 / d; A = math.floor(a / 100 * D1 + .5)
            for x, y in ((appui, A), (d1, D1), (attente, D1 - A), (total, D1 - A + D2), (fin, D1 + D2)): self.assertAlmostEqual(x, y, places=6, msg=(d, n, plein, a, n2))
            self.assertGreater(axe, fin); self.assertEqual(dessines, b(n))

    def test_appuyer_pendant_la_trame(self):
        """Le bouton rouge pendant que la trame passe : l'appui est à cet instant, l'attente est le reste de la trame. Trame passée : on repart au pire moment."""
        g = self.lente(etape='blocage'); self.plus(g, 'd'); self.clique(g, 'Le pire moment'); self.avance(g, 1.5); g.locator('.stop').click(); self.image(g); t = self.droite(g); a = int(re.search(r'attente = 270 − (\d+)', t)[1]); self.assertTrue(85 <= a <= 95, a); self.assertIn(f'attend {270 - a} µs', t); self.assertIn(f'= {540 - a} µs', t)
        self.avance(g, 4); g.locator('.stop').click(); self.assertIn('attend 270 µs', self.droite(g)); self.clique(g, 'Au milieu'); self.avance(g, 2.1); self.assertNotIn('enfonce', g.get_attribute('.stop', 'class')); self.avance(g, .3); self.assertIn('enfonce', g.get_attribute('.stop', 'class'))

    # ---------- Le temps ----------
    def test_meme_resultat_a_30_et_a_144_images(self):
        """Les quatre étapes, aux mêmes instants : la page dit et dessine la même chose, quelle que soit la cadence de l'écran."""
        def film(hz):
            g = self.lente(); F = []
            for o, T in enumerate(((1, 2, 2, 2.2, 4), (.95, 1.9, 3.8, 5.7, 5.7), (.5, 1, 1, 3, 2.5, 4.5), (1, 1, 1, 6.5, 3.5))):
                self.onglet(g, o)
                if o == 3: self.clique(g, 'Au milieu')
                for t in T: self.avance(g, t, hz); F.append((o, self.noeuds(g), self.droite(g), g.get_attribute('.stop', 'class') if o == 3 else '', sorted(e[0] for e in g.evaluate("document.querySelector('.scene canvas[role=img]').ecrits") if o == 2)))
            return F
        A, B = film(30), film(144); self.assertGreater(len({str(f) for f in A}), 14, 'la page devrait changer')
        for a, b in zip(A, B): self.assertEqual(a, b)

    def test_pause(self):
        """En pause, dix secondes plus tard rien n'a bougé ; « Lecture » repart ; les boutons d'étape avancent d'un cran."""
        g = self.lente(); vu = lambda: (self.noeuds(g), self.droite(g), g.evaluate("document.querySelector('.scene canvas[role=img]').ecrits.map(e => e[0]).join()"), self.lu(g, '.tab'))
        for o in range(4):
            self.onglet(g, o); self.avance(g, 2.5); self.clique(g, 'Pause'); a = vu(); self.avance(g, 10); self.assertEqual(vu(), a, self.ETAPES[o]); self.clique(g, 'Lecture'); self.avance(g, 3.4); self.assertNotEqual(vu(), a, self.ETAPES[o]) if o < 3 else None
        self.onglet(g, 2); self.clique(g, '812 contre 808'); self.avance(g, .5); vus = [len(self.cases(g, -1))]
        for b in ['Bit suivant'] * 4 + ['Bit précédent']: self.clique(g, b); vus.append(len(self.cases(g, -1)))
        self.assertEqual(vus, [8, 9, 10, 10, 1, 1]); self.onglet(g, 0); self.clique(g, 'Étape suivante'); self.assertIn('Lecture', g.eval_on_selector_all('.barre button', "B => B.map(b => b.getAttribute('aria-label'))"))

    def test_longue_duree(self):
        """Une heure de chaque étape, calculée d'un trait : l'animation boucle et reste dans ses bornes."""
        g = self.ouvre(); r = g.evaluate("""C => { C.T = { marche: true }; const N = C.N, A = C.A, B = C.B, L = C.L, tours = [0, 0, 0, 0]; let av = [0, 0, A.t, B.t]; for (let i = 0; i < 72000; i++) { C.pasR(.05); C.pasT(.05); C.pasA(.05); C.pasB(.05); const m = [N.etape, L.k, A.t, B.t]; m.forEach((v, k) => { if (v < av[k]) tours[k]++; }); av = m; if (![N.t, N.angle, N.vit, A.t, B.t, B.axe, L.t].every(Number.isFinite) || N.etape > 3 || L.k > 12 || A.t > 10 || B.t > B.R.bits) return null; } return tours; }""", self.composant(g))
        self.assertIsNotNone(r)
        for tours, periode in zip(r, (1.3 + 2.456 + 1.9 + 4.2, 26.8, 10 + 3 + 5, 270 / 30 + 4)): self.assertAlmostEqual(tours, 3600 / periode, delta=.03 * 3600 / periode)


if __name__ == '__main__':
    unittest.main()
