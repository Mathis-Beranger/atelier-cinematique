import re, unittest
from pilote import PageDuGlossaire

ESSAIS = ['e-p', 'e-pi', 'e-pid', 'e-bruit', 'e-bloque', 'e-charge']
SUIVI = ['l-faible', 'l-fort', 'l-pd', 'l-pid', 'l-roue', 'l-vite']


# Balayage des phrases : réglages tirés au hasard (graine fixe). Chaque affirmation reconnue dans la phrase est confrontée aux faits, recalculés ici ; une phrase sans aucune affirmation vérifiée est un échec.
PHRASES_AXE = r'''n => {
  const al = hasard(11), un = L => L[Math.floor(al() * L.length)], F = [], vus = {}, nb = s => Number(s.replace('−', '-').replace(/\u202f/g, '').replace(',', '.')), pres = (s, x, t) => Math.abs(nb(s) - x) <= t + 1e-9;
  for (let i = 0; i < n; i++) {
    const S = { P: al() < .85 ? 1 : 0, I: al() < .6 ? 1 : 0, D: al() < .5 ? 1 : 0, Kp: un([10, 15, 20, 30, 45, 60, 80]), Ki: un([0, 5, 20, 40, 60, 90, 120]), Kd: un([0, .3, 1, 2.5, 4, 6]), disques: un([0, 1, 2, 2, 3, 4]), cas: un(['', '', 'bruit', 'bloque', 'charge']), filtre: al() < .5 ? 1 : 0, limite: al() < .5 ? 1 : 0 };
    if (S.cas === 'charge') S.disques = 2; const R = simule(S), geste = !S.cas && al() < .35 ? un(['kp', 'ki', 'kd']) : '', G = { kp: 'Kp', ki: 'Ki', kd: 'Kd' }[geste]; let A = null; if (G) { const B = { ...S, [G]: un({ Kp: [10, 30, 80], Ki: [0, 40, 120], Kd: [0, 2.5, 6] }[G]) }; if (B[G] !== S[G]) A = simule(B); }
    const t = typo(phrase(R, A, geste)).replace(/<[^>]+>/g, '').replace(/\u00a0/g, ' '), I = S.I && S.Ki > 0, D = S.D && S.Kd > 0, C = S.disques * 2.3 * 9.81 * .1, J = .204 + .023 * (S.disques + (S.cas === 'charge' ? 2 : 0)), lim = (1.9 + (D ? S.Kd : 0)) * (S.P ? S.Kp : 0) / J, instable = I && S.Ki >= lim, k2 = 2000, sans = o => simule({ ...S, ...o });
    const V = [[/au(cune action|cun effet)/i, () => !S.P && !I && !D && R.pic < .01], [/l’axe ne part pas/, () => !S.P && !I && R.pic < 1], [/ne sait pas où est la consigne/, () => !S.P && !I && D], [/^Sans P, I corrige|sans P, l’axe ne peut pas/, () => !S.P && I], [/oscille sans se calmer/, () => S.P && instable], [/la limite est Ki = ([\d,]+)/, m => pres(m[1], lim, .5) && S.Ki >= lim],
      [/tremble plus que de ± ([\d,]+) N·m, contre ± ([\d,]+)/, m => D && S.filtre && pres(m[1], R.tremble, .05) && pres(m[2], sans({ filtre: 0 }).tremble, .05)], [/la commande tremble de ± ([\d,]+)/, m => D && pres(m[1], R.tremble, .5)], [/ne passe presque pas : ± ([\d,]+)/, m => !D && pres(m[1], R.tremble, .05) && R.tremble < 1],
      [/jusqu’à sa butée, 110°/, () => R.pic > 109.9], [/monte à ([\d,]+)°/, m => pres(m[1], R.pic, .05) && (R.pic <= 109.9 || !S.P)], [/comme sans la cale/, () => !I && Math.abs(R.pic - simule({ ...S, cas: '' }, 4).pic) < .05], [/au lieu de ([\d,]+)° sans la cale/, m => pres(m[1], simule({ ...S, cas: '' }, 5.5).pic, .05)], [/Moteur à sa limite \(40 N·m\)/, () => Math.max(...R.v.slice(0, 1500)) >= 39.99], [/le remède n’a pas à agir/, () => Math.max(...R.v.slice(0, 1500)) < 40], [/I grimpe jusqu’à ([\d,]+) N·m/, m => pres(m[1], Math.max(...R.I), .5)],
      [/descend à ([\d,]+)°/, m => pres(m[1], Math.min(...R.th.slice(k2)), .05)], [/I passe de ([−\d,]+) à ([−\d,]+) N·m/, m => pres(m[1], R.I[k2], .05) && pres(m[2], R.I[R.n], .05)], [/ramène l’axe sur la consigne/, () => Math.abs(R.th[R.n] - 60) < 1.2 && I], [/([−\d,]+)° avant, ([−\d,]+)° après/, m => !I && pres(m[1], 60 - R.th[k2], .05) && pres(m[2], R.erreur, .05)],
      [/il manque encore ([\d,]+)° à la fin/, m => pres(m[1], R.erreur, .05) && R.erreur > 0], [/encore ([\\d,]+)° trop haut/, m => pres(m[1], -R.erreur, .05) && R.erreur < 0], [/l’axe bouge encore/, () => Math.max(...R.th.slice(-600)) - Math.min(...R.th.slice(-600)) > 1.9], [/l’erreur disparaît|L’axe finit sur la consigne|il arrive sur la consigne/, () => Math.abs(R.th[R.n] - 60) < 1.6], [/tenir la charge à la place de P/, () => I && S.disques > 0 && Math.abs(R.I[R.n] - C) < .35 * C], [/elle en tient ([−\\d,]+) N·m sur ([\\d,]+) N·m/, m => I && pres(m[1], R.I[R.n], .05) && pres(m[2], C, .05)],
      [/L’axe s’arrête à ([\d,]+)°/, m => pres(m[1], R.th[R.n], .3) && !I && Math.abs(R.erreur * Math.PI / 180 * S.Kp - C) < .05 * C], [/n’est pas encore arrêté/, () => Math.abs(R.erreur * Math.PI / 180 * S.Kp - C) > .02 * C], [/monte d’abord à ([\d,]+)°/, m => pres(m[1], R.pic, .05) && R.pic > 61], [/ne dépasse presque pas/, () => R.pic <= 61], [/dépasse de ([\d,]+)° au lieu de ([\d,]+)° sans D/, m => D && pres(m[1], R.depasse, .05) && pres(m[2], sans({ D: 0 }).depasse, .05) && nb(m[1]) < nb(m[2])], [/D ne réduit pas le dépassement/, () => D && R.depasse > sans({ D: 0 }).depasse - .35],
      [/dépasse (plus|moins) \(([\d,]+)° → ([\d,]+)°\)/, m => pres(m[2], A.depasse, .05) && pres(m[3], R.depasse, .05) && (m[1] === 'plus') === (R.depasse > A.depasse)], [/erreur finale en (hausse|baisse) \(([\d,]+)° → ([\d,]+)°\)/, m => pres(m[2], Math.abs(A.erreur), .05) && pres(m[3], Math.abs(R.erreur), .05) && (m[1] === 'hausse') === (Math.abs(R.erreur) > Math.abs(A.erreur))], [/plus rapide/, () => R.montee < A.montee], [/plus lent[,.]/, () => R.montee > A.montee], [/, mais elle reste/, () => !I && R.erreur > .7], [/il reste ([\d,]+)° après/, m => I && pres(m[1], Math.abs(R.erreur), .05) && R.oscille <= 1], [/oscille encore à la fin/, () => I && R.oscille > 1], [/presque rien ne change/, () => Math.abs(R.depasse - A.depasse) <= .31 && Math.abs(Math.abs(R.erreur) - Math.abs(A.erreur)) <= .31]];
    let dits = 0; for (const [re, f] of V) { const m = t.match(re); if (m) { dits++; vus[re.source.slice(0, 24)] = (vus[re.source.slice(0, 24)] || 0) + 1; if (!f(m)) F.push([JSON.stringify(S), geste, t, re.source.slice(0, 40)]); } }
    if (!dits || /undefined|\\bnull\\b|NaN|Infinity|−0[,°]0?°?[^,\d]/.test(t)) F.push([JSON.stringify(S), geste, t, 'rien de vérifiable, ou nombre absurde']);
  }
  return { faux: F.slice(0, 12), nombre: F.length, vus };
}'''
PHRASES_ROBOT = r'''n => {
  const al = hasard(23), un = L => L[Math.floor(al() * L.length)], F = [], vus = {}, nb = s => Number(s.replace('−', '-').replace(',', '.')), pres = (s, x, t) => x !== null && Math.abs(nb(s) - Math.abs(x)) <= t + 1e-9, { roule, rayon, phrase, avec, ROBOT } = SUIVEUR;
  const refait = (g, o) => { const h = { ...g, ...o }; let s = controleur.toString(); for (const k of ['Kp', 'Ki', 'Kd', 'V']) s = metsGain(s, k, h[k]); return roule(compile(s), { roue: h.roue, decale: 15 }); };
  const lieu = R => { let k = R.o.length - 1; while (k > 0 && !R.cel[k].some(c => c > 200)) k--; const c = R.c[k]; return !c ? 'en ligne droite' : Math.abs(c - 1 / 330) < 1e-9 ? 'dans le grand virage' : 'dans un virage serré'; };
  for (let i = 0; i < n; i++) {
    const g = { Kp: un([0, 1, 2, 3, 5, 6, 7, 8, 10, 10, 12, 16, 20]), Ki: un([0, 0, 0, 2, 10, 20, 40, 60]), Kd: un([0, 0, .1, .3, .6, .6, 1, 2, 3]), V: un([200, 300, 400, 400, 400, 500, 600, 720, 800, 900]), roue: al() < .25 ? .6 : 1 }, R = avec(g, {}), n1 = al() < .3 ? un(['Kp', 'Ki', 'Kd', 'V']) : ''; let A = null;
    if (n1) { const h = { ...g, [n1]: un({ Kp: [0, 6, 20], Ki: [0, 20, 60], Kd: [0, .6, 3], V: [200, 400, 800] }[n1]) }; if (h[n1] !== g[n1]) A = avec(h, {}); }
    const t = phrase(R, A, n1).replace(/<[^>]+>/g, '').replace(/\u00a0/g, ' '), tour = o => !!refait(g, o).tour, stable = rayon({ ...g, Ki: 0, Kd: 0 }) < 1;
    const V = [[/perd la ligne (en ligne droite|dans le grand virage|dans un virage serré)/, m => R.perdu && m[1] === lieu(R)], [/(?:l’arrête|s’arrête) à ([\d,]+) s/, m => { let k = R.o.findIndex((o, j) => j > 5 && o.erreur === undefined && R.o.slice(j).every(q => q.erreur === undefined)); return pres(m[1], k * .01, .051); }], [/n’a pas suivi tout le circuit|la reprend ailleurs/, () => R.coupe && !R.tour], [/pas fini le tour en 40 s|ne finit pas le tour en 40 s/, () => !R.tour && !R.perdu && !R.coupe],
      [/Avec K([pid]) = ([\d,]+), il finit le tour/, m => !R.tour && tour({ ['K' + m[1]]: nb(m[2]) })], [/À 400 mm\/s, il finit le tour/, () => !R.tour && g.V > 400 && tour({ V: 400 })], [/Avec deux roues égales, il finit/, () => !R.tour && tour({ roue: 1 })], [/^Deux fois plus vite/, () => g.V === 800], [/^La roue gauche ne donne que 60 %/, () => g.roue < 1], [/Gains à zéro/, () => !g.Kp && !g.Ki && !g.Kd], [/il part vers la gauche/, () => R.th[60] > .05], [/il va tout droit/, () => Math.abs(R.th[60]) < 1e-9],
      [/P trop faible/, () => !R.tour && g.Kp < 6], [/P trop fort/, () => R.tour ? !stable : g.Kp > 6], [/P seul ne suffit plus/, () => !stable && !g.Ki && !g.Kd], [/la limite est Kp = ([\d,]+)/, m => rayon({ V: g.V, Kp: nb(m[1]) - .15 }) < 1 && rayon({ V: g.V, Kp: nb(m[1]) + .15 }) > 1 && g.Kp > nb(m[1]) - .06], [/^P suit la ligne/, () => R.tour && stable && !g.Ki && !g.Kd], [/Il zigzague : (\d+) passages/, m => nb(m[1]) === R.zig && R.zig >= 4], [/I est trop forte/, () => !R.tour && g.Ki > 0], [/Il manque de D/, () => !R.tour && g.Kd < .6], [/D est trop forte/, () => !R.tour && g.Kd > .6],
      [/(\d+) passages d’un côté à l’autre, contre (\d+) sans D/, m => nb(m[1]) === R.zig && nb(m[2]) === refait(g, { Kd: 0 }).zig], [/retient la correction/, () => g.Kd > 0 && R.zig < refait(g, { Kd: 0 }).zig], [/ne calme rien de plus/, () => g.Kd > 0 && R.zig >= refait(g, { Kd: 0 }).zig - 2], [/Sans D, il perdait la ligne/, () => R.tour && !tour({ Kd: 0 })], [/Sans I, il la perdait/, () => R.tour && !tour({ Ki: 0 })], [/Mais il zigzague plus : (\d+) passages d’un côté à l’autre, contre (\d+) sans I/, m => nb(m[1]) === R.zig && nb(m[2]) === refait(g, { Ki: 0 }).zig && R.zig > nb(m[2])],
      [/Dans le grand virage, il roule à ([\d,]+) mm/, m => R.tour && pres(m[1], R.virage, .05)], [/P a besoin d’une erreur/, () => g.Kp > 0 && !g.Ki], [/l’écart passe de ([\d,]+) mm \(sans I\) à ([\d,]+) mm/, m => g.Ki > 0 && R.tour && pres(m[1], refait(g, { Ki: 0 }).virage, .05) && pres(m[2], R.virage, .05) && nb(m[2]) < nb(m[1])], [/I ne change presque rien/, () => { const s = refait(g, { Ki: 0 }); return s.virage === null || R.virage === null || Math.abs(R.virage) > Math.abs(s.virage) - .55; }], [/il roule à ([\d,]+) mm de la ligne, même en ligne droite/, m => R.tour && !g.Ki && pres(m[1], R.droit, .05)], [/I compense/, () => g.Ki > 0 && Math.abs(R.droit) < Math.abs(refait(g, { Ki: 0 }).droit)], [/l’écart moyen passe de ([\d,]+) mm \(sans I\) à ([\d,]+) mm/, m => pres(m[1], refait(g, { Ki: 0 }).droit, .05) && pres(m[2], R.droit, .05)], [/En ligne droite, il reste ([\d,]+) mm/, m => pres(m[1], R.droit, .05)], [/à ([\d,]+) mm de la ligne en moyenne|avec ([\d,]+) mm d’écart moyen/, m => R.tour && pres(m[1] || m[2], R.moyen, .05)],
      [/écart moyen en (hausse|baisse) \(([\d,]+) → ([\d,]+) mm\)/, m => R.tour && A.tour && pres(m[2], A.moyen, .05) && pres(m[3], R.moyen, .05) && (m[1] === 'hausse') === (R.moyen > A.moyen)], [/(plus|moins) de passages d’un côté à l’autre \((\d+) → (\d+)\)/, m => nb(m[2]) === A.zig && nb(m[3]) === R.zig && (m[1] === 'plus') === (R.zig > A.zig)], [/tour en ([\d,]+) s au lieu de ([\d,]+) s/, m => pres(m[1], R.tour, .05) && pres(m[2], A.tour, .05)], [/Avant non plus/, () => !R.tour && !A.tour], [/presque rien ne change/, () => Math.abs(R.moyen - A.moyen) <= .31 && Math.abs(R.zig - A.zig) <= 3], [/Reviens vers Kp = 10, Ki = 20, Kd = 0,6 à 400/, () => !R.tour && tour({ Kp: 10, Ki: 20, Kd: .6, V: 400, roue: 1 })]];
    let dits = 0; for (const [re, f] of V) { const m = t.match(re); if (m) { dits++; vus[re.source.slice(0, 24)] = (vus[re.source.slice(0, 24)] || 0) + 1; if (!f(m)) F.push([JSON.stringify(g), n1, t, re.source.slice(0, 40)]); } }
    if (!dits || /undefined|\\bnull\\b|NaN|Infinity/.test(t) || (/finit le tour|Il zigzague|suit la ligne/.test(t) && !/Avec|À 400|cette fois/.test(t) && !R.tour)) F.push([JSON.stringify(g), n1, t, 'rien de vérifiable, ou contradiction']);
  }
  return { faux: F.slice(0, 12), nombre: F.length, vus };
}'''


class CorrecteurPid(PageDuGlossaire, unittest.TestCase):
    PAGE = 'correcteur-pid'

    def mot(self, g, i='#mot'):
        return re.sub(r'\s+', ' ', g.inner_text(i))

    def ligne(self, taille='ordi', **ctx):
        g = self.ouvre(taille, **ctx); g.click('#o-ligne'); g.wait_for_timeout(200); return g

    # ---------- Onglet 1 : l'axe ----------
    def test_ouverture_montre_l_erreur_qui_reste(self):
        g = self.ouvre(); self.assertEqual(g.get_attribute('#e-p', 'aria-pressed'), 'true'); self.assertIn('51,4°', self.mot(g)); self.assertIn('0,15 rad × Kp (30) = 4,5 N·m', self.mot(g))
        g.evaluate('E.t = 3'); g.wait_for_timeout(300); self.assertIn('60° − 51,4° = 8,6°', g.inner_text('#eps')); self.assertIn('4,5 N·m', g.inner_text('#c-p'))

    def test_les_six_essais_affichent_leur_effet(self):
        g = self.ouvre(); attendu = {'e-p': '51,4°', 'e-pi': '78,2°', 'e-pid': '4,2°', 'e-bruit': 'la commande tremble de ± 21 N·m', 'e-bloque': 'butée, 110°', 'e-charge': 'I passe de 4,6 à 9,0 N·m et ramène l’axe'}
        for i in ESSAIS + ESSAIS[::-1]:      # dans les deux sens : un essai ne dépend pas du précédent
            g.click('#' + i); self.assertIn(attendu[i], self.mot(g), i)
            self.assertEqual([e for e in ESSAIS if g.get_attribute('#' + e, 'aria-pressed') == 'true'], [i])
        self.assertEqual(g.erreurs, [])

    def test_interrupteurs_et_gains(self):
        g = self.ouvre(); self.assertFalse(g.is_visible('#ki')); g.click('#on-i'); self.assertTrue(g.is_visible('#ki')); self.assertEqual(g.get_attribute('#e-pi', 'aria-pressed'), 'true')
        g.click('#on-d'); self.assertEqual(g.get_attribute('#e-pid', 'aria-pressed'), 'true')
        for i in ('p', 'i', 'd'):
            g.click('#on-' + i)
        self.assertIn('Aucune action', self.mot(g)); self.assertLess(g.evaluate('E.R.pic'), .001)
        g.click('#on-i'); self.assertIn('Remets P', self.mot(g)); self.assertGreater(g.evaluate('E.R.oscille'), 30)

    def test_curseur_compare_avec_l_essai_d_avant(self):
        g = self.ouvre(); g.evaluate("regle('kp', 60)"); m = self.mot(g)
        for s in ('plus rapide', '7,6° → 18,5°', '8,6° → 4,3°', 'elle reste'):
            self.assertIn(s, m)
        self.assertTrue(g.is_visible('#avant')); self.assertIn('60', g.inner_text('.act.p output'))
        g.focus('#kp'); g.keyboard.press('ArrowRight'); self.assertEqual(g.evaluate('E.R.S.Kp'), 61)

    def test_remedes(self):
        g = self.ouvre(); self.assertFalse(g.is_visible('#filtre')); g.click('#e-bruit'); avant = g.evaluate('E.R.tremble'); g.click('#filtre'); self.assertLess(g.evaluate('E.R.tremble'), avant / 8); self.assertIn('ne tremble plus', self.mot(g))
        g.click('#e-bloque'); self.assertFalse(g.is_visible('#filtre')); self.assertGreater(g.evaluate('E.R.pic'), 109.9); g.click('#limite'); self.assertAlmostEqual(g.evaluate('E.R.pic'), 80.2, delta=.5)
        g.click('#e-bloque'); self.assertEqual(g.get_attribute('#limite', 'aria-pressed'), 'false')      # un essai repart de zéro

    def test_charge(self):
        g = self.ouvre()
        for n, fin in ((0, 60), (1, 55.7), (4, 42.8)):
            g.evaluate(f"regle('masse', {n})"); self.assertAlmostEqual(g.evaluate('E.R.fin'), fin, delta=.1)
        g.click('#e-charge'); self.assertTrue(g.is_disabled('#masse')); g.click('#e-p'); self.assertFalse(g.is_disabled('#masse')); self.assertIn('4,6 kg', g.inner_text('.masse output'))

    def test_phrases_vraies_axe(self):
        g = self.ouvre(); r = g.evaluate(PHRASES_AXE, 400); self.assertEqual(r['nombre'], 0, r['faux']); self.assertGreater(len(r['vus']), 25, r['vus'])

    # ---------- Onglet 2 : le suiveur de ligne ----------
    def test_phrases_vraies_robot(self):
        g = self.ligne(); r = g.evaluate(PHRASES_ROBOT, 400); self.assertEqual(r['nombre'], 0, r['faux']); self.assertGreater(len(r['vus']), 28, r['vus'])

    def test_ligne_les_six_essais(self):
        g = self.ligne(); attendu = {'l-faible': 'P trop faible', 'l-fort': 'zigzague', 'l-pd': 'il roule à 8,0 mm de la ligne', 'l-pid': 'I additionne', 'l-roue': '60 %', 'l-vite': 'Deux fois plus vite'}
        for i in SUIVI + SUIVI[::-1]:
            g.click('#' + i); self.assertIn(attendu[i], self.mot(g, '#l-mot'), i); self.assertEqual([e for e in SUIVI if g.get_attribute('#' + e, 'aria-pressed') == 'true'], [i])
            fini = g.inner_text('#l-tour'); (self.assertIn if i in ('l-faible', 'l-vite') else self.assertNotIn)('pas fini', fini.split('avant')[0], i)
        self.assertEqual(g.erreurs, [])

    def test_ligne_gains_tapes_dans_le_programme(self):
        """Ce qui est tapé dans le code entre dans le texte exécuté, dans le curseur et dans le comportement du robot."""
        g = self.ligne(); g.click('#l-pd'); a = g.evaluate('SUIVEUR.F.R.moyen')
        g.fill('#t-ki', '20'); g.press('#t-ki', 'Enter')
        self.assertIn('const Ki = 20;', g.evaluate('SUIVEUR.F.prog.toString()')); self.assertEqual(g.evaluate("Number($('s-ki').value)"), 20); self.assertEqual(g.get_attribute('#l-pid', 'aria-pressed'), 'true'); self.assertLess(g.evaluate('SUIVEUR.F.R.moyen'), a)
        g.fill('#t-kp', '7,25'); g.press('#t-kp', 'Tab'); self.assertIn('const Kp = 7.25;', g.evaluate('SUIVEUR.F.prog.toString()')); self.assertEqual(g.input_value('#t-kp'), '7.25')
        g.focus('#s-kd'); g.keyboard.press('ArrowRight'); self.assertEqual(g.input_value('#t-kd'), '0.65'); self.assertIn('const Kd = 0.65;', g.evaluate('SUIVEUR.F.prog.toString()'))
        for tape, ecrit in ((',5', '0.5'), ('.25', '0.25'), ('0,0004', '0.0004'), ('1.', '1')):
            g.fill('#t-kd', tape); g.press('#t-kd', 'Enter'); self.assertEqual(g.input_value('#t-kd'), ecrit); self.assertIn(f'const Kd = {ecrit};', g.evaluate('SUIVEUR.F.prog.toString()'))

    def test_ligne_valeur_impossible_refusee(self):
        g = self.ligne(); g.click('#l-pid'); avant = g.evaluate('SUIVEUR.F.texte')
        for v in ('', 'abc', '-3', '1e9', '99999', '6; alert(1)', '<b>', '1.2.3', '.', ',', '0,00004'):
            g.fill('#t-kp', v); g.press('#t-kp', 'Enter'); self.assertEqual(g.input_value('#t-kp'), '10', v); self.assertIn('refusé', self.mot(g, '#l-mot'), v); self.assertEqual(g.evaluate('SUIVEUR.F.texte'), avant)
        self.assertEqual(g.erreurs, []); g.fill('#t-kp', '8'); g.press('#t-kp', 'Enter'); self.assertNotIn('refusé', self.mot(g, '#l-mot'))

    def test_ligne_valeurs_du_moment(self):
        """À côté de chaque ligne du programme : la valeur qu'elle vient de calculer."""
        g = self.ligne(); g.click('#l-pid'); g.click('#lecture'); g.evaluate('SUIVEUR.F.t = 3.4; rafraichir()'); g.wait_for_timeout(200)
        n = lambda i: float(re.match(r'[+−]?[\d,]+', g.inner_text('#d-' + i)).group().replace('−', '-').replace(',', '.'))
        self.assertAlmostEqual(n('P'), 10 * n('erreur'), delta=1); self.assertAlmostEqual(n('commande'), n('P') + n('I') + n('D'), delta=2); self.assertAlmostEqual(n('gauche'), 400 - n('commande'), delta=1); self.assertAlmostEqual(n('droite'), 400 + n('commande'), delta=1)

    def test_ligne_moyenne_arretee_avec_le_robot(self):
        """Ligne perdue : les chiffres s'arrêtent à l'instant où le programme arrête le robot."""
        g = self.ligne(); g.click('#l-faible'); r = g.evaluate("(() => { const R = SUIVEUR.F.R, n = Math.round(R.quand / .01), e = R.ecart.slice(0, n).map(Math.abs); return [R.moyen, e.reduce((a, b) => a + b) / n, R.max, Math.max(...e), R.ecart.length - n]; })()")
        self.assertAlmostEqual(r[0], r[1]); self.assertAlmostEqual(r[2], r[3]); self.assertGreater(r[4], 20)

    def test_ligne_panne_de_roue(self):
        g = self.ligne(); g.click('#l-roue'); self.assertEqual(g.get_attribute('#l-roue75', 'aria-pressed'), 'true'); self.assertAlmostEqual(g.evaluate('SUIVEUR.F.R.droit'), -10, delta=.7)
        g.fill('#t-ki', '20'); g.press('#t-ki', 'Enter'); self.assertLess(abs(g.evaluate('SUIVEUR.F.R.droit')), 1.5); g.click('#l-roue75'); self.assertEqual(g.get_attribute('#l-pid', 'aria-pressed'), 'true')

    # ---------- Les deux onglets ----------
    def test_onglets_clavier_et_adresse(self):
        g = self.ouvre(); g.focus('#o-axe'); g.keyboard.press('ArrowRight'); self.assertTrue(g.is_visible('#circuit')); self.assertFalse(g.is_visible('#bras')); self.assertIn('vitesse réelle', g.inner_text('#allure'))
        g.keyboard.press('ArrowLeft'); self.assertTrue(g.is_visible('#bras')); g = self.ouvre(params='#ligne'); self.assertTrue(g.is_visible('#circuit'))

    def test_instant_regarde_au_clavier_et_a_la_souris(self):
        g = self.ouvre(); g.focus('#pos'); g.keyboard.press('Home'); self.assertFalse(g.evaluate('T.marche')); self.assertEqual(g.evaluate('E.t'), 0); g.keyboard.press('ArrowRight'); self.assertAlmostEqual(g.evaluate('E.t'), .05)
        b = g.locator('#cmd').bounding_box(); g.mouse.click(b['x'] + b['width'] / 2, b['y'] + 50); self.assertTrue(1 < g.evaluate('E.t') < 2)
        g.click('#rejoue'); self.assertTrue(g.evaluate('T.marche')); g.click('#o-ligne'); g.focus('#ecart'); g.keyboard.press('End'); self.assertAlmostEqual(g.evaluate('SUIVEUR.F.t'), g.evaluate('SUIVEUR.F.R.T')); g.wait_for_timeout(100); self.assertRegex(g.get_attribute('#ecart', 'aria-valuetext'), r's : écart')

    def test_images_dessinees(self):
        """Chaque canevas porte vraiment un dessin : assez de couleurs différentes, dans les deux onglets et les deux tailles."""
        couleurs = "i => { const c = $(i), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let k = 0; k < d.length; k += 164) if (d[k + 3]) s.add(d[k] >> 3 << 10 | d[k + 1] >> 3 << 5 | d[k + 2] >> 3); return s.size; }"
        for taille in ('ordi', 'tel'):
            g = self.ouvre(taille); g.wait_for_timeout(700)
            for i, n in (('bras', 60), ('pos', 5), ('cmd', 5)):
                self.assertGreater(g.evaluate(couleurs, i), n, i)
            g.click('#o-ligne'); g.wait_for_timeout(700)
            for i, n in (('circuit', 60), ('ecart', 5), ('loupe', 60)):
                self.assertGreater(g.evaluate(couleurs, i), n, i)

    def test_ligne_mise_en_page(self):
        for taille in ('ordi', 'tel'):
            for theme in ('light', 'dark'):
                g = self.ligne(taille, color_scheme=theme); g.wait_for_timeout(500); self.assertEqual(g.erreurs, []); self.assertLessEqual(g.evaluate('document.documentElement.scrollWidth - innerWidth'), 0)
                self.assertLessEqual(g.evaluate("$('code').scrollWidth - $('code').clientWidth"), 0, 'le programme déborde')
                if taille == 'ordi':
                    self.assertLessEqual(g.evaluate('document.documentElement.scrollHeight - innerHeight'), 0)
        self.assertEqual(g.evaluate("[...document.querySelectorAll('#p-ligne *')].filter(e => e.offsetWidth && !['SUB', 'SUP'].includes(e.tagName) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.textContent.slice(0, 30))"), [])

    def test_animations_reduites_montrent_un_etat_utile(self):
        g = self.ouvre(reduced_motion='reduce'); g.wait_for_timeout(300); self.assertEqual(g.evaluate('E.t'), 3); self.assertIn('8,6°', g.inner_text('#eps')); g.click('#e-pi'); g.wait_for_timeout(150); self.assertFalse(g.evaluate('T.marche')); self.assertIn('78,2°', self.mot(g))
        g.click('#o-ligne'); g.click('#l-pd'); g.wait_for_timeout(150); self.assertFalse(g.evaluate('T.marche')); self.assertGreater(g.evaluate('SUIVEUR.F.t'), 1)

    def test_reglages_extremes_et_longue_duree(self):
        """Tous les coins des réglages : aucun nombre perdu, aucune erreur, et la boucle rejoue l'essai."""
        g = self.ouvre()
        faux = g.evaluate("""() => { const F = []; for (const Kp of [10, 80]) for (const Ki of [0, 120]) for (const Kd of [0, 6]) for (const disques of [0, 4]) for (const cas of ['', 'bruit', 'bloque', 'charge']) { const R = simule({ ...DEPART, P: 1, I: 1, D: 1, Kp, Ki, Kd, disques, cas }); if (![...R.th, ...R.u].every(Number.isFinite) || R.pic > 110.001 || Math.min(...R.th) < -1e-9) F.push([Kp, Ki, Kd, disques, cas]); }
            for (const Kp of [0, 20]) for (const Ki of [0, 60]) for (const Kd of [0, 3]) for (const V of [200, 900]) { let s = controleur.toString(); for (const [n, v] of Object.entries({ Kp, Ki, Kd, V })) s = metsGain(s, n, v); const R = SUIVEUR.roule(compile(s), { decale: 15, roue: .6 }); if (![...R.x, ...R.y, ...R.th, R.moyen, R.max].every(Number.isFinite) || !(R.tour || R.perdu || R.coupe || R.T > 39.9)) F.push([Kp, Ki, Kd, V]); }
            for (let i = 0; i < 40000; i++) { pas(.016); SUIVEUR.pas(.016); if (!(E.t >= 0 && E.t <= E.R.T && SUIVEUR.F.t >= 0 && SUIVEUR.F.t <= SUIVEUR.F.R.T)) { F.push('horloge'); break; } } return F; }""")
        self.assertEqual(faux, []); self.assertEqual(g.erreurs, [])

    def test_calcul_assez_rapide(self):
        """Un curseur tenu refait tout l'essai à chaque mouvement : cela doit rester fluide."""
        g = self.ligne(); self.assertLess(g.evaluate("(() => { const t = performance.now(); for (let i = 0; i < 10; i++) SUIVEUR.roule(SUIVEUR.F.prog); return (performance.now() - t) / 10; })()"), 60)
