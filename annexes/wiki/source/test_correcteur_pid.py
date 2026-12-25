import math, random, re, unittest
from pilote import PageDuGlossaire

# Horloge à la main : le temps de la page avance de 1/ips par image, aussi vite que la machine le peut, et s'arrête à l'instant demandé. Rien ne dépend de la vitesse du poste.
HORLOGE = """(() => { let t = 5000, file = [], id = 0; const C = new MessageChannel(); window.horloge = { fin: 5000, pas: 1000 / %d, t: () => t }; performance.now = () => t;
  window.requestAnimationFrame = f => { file.push([++id, f]); return id; }; window.cancelAnimationFrame = i => { file = file.filter(q => q[0] !== i); };
  C.port1.onmessage = () => { if (t < horloge.fin - 1e-6) t = Math.min(horloge.fin, t + horloge.pas); const q = file; file = []; for (const [, f] of q) f(t); setTimeout(() => C.port2.postMessage(0), t < horloge.fin - 1e-6 ? 0 : 4); }; C.port2.postMessage(0); })();"""
# Les textes écrits dans une toile, à la dernière image : le schéma bloc y porte ses valeurs
TOILE = """(() => { const f = CanvasRenderingContext2D.prototype.fillText, v = CanvasRenderingContext2D.prototype.clearRect; CanvasRenderingContext2D.prototype.clearRect = function (...a) { this.mots = []; return v.apply(this, a); };
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y, ...a) { (this.mots ||= []).push([s, x, y]); return f.call(this, s, x, y, ...a); }; })();"""
# Le programme du robot tel que la page le compile avec new Function : son texte, et chacun de ses appels
PROGRAMMES = """(() => { const F = window.Function; window.progs = []; window.Function = new Proxy(F, { construct(T, a) { const f = new T(...a); if (!String(a[a.length - 1]).startsWith("'use strict'; return function controleur")) return f;
  return (...o) => { const p = f(...o), q = { texte: String(a[a.length - 1]), appels: [] }; window.progs.push(q); return (c, m) => { const e = c.slice(), r = p(c, m); q.appels.push({ capteurs: e, ...r }); return r; }; }; } }); })();"""
nb = lambda s: float(re.sub(r'[^\d,.\-]', '', s.replace('−', '-')).replace(',', '.'))


# ---------- Solutions indépendantes, écrites à part ----------
def axe(S, T, te=1e-3):
    """L'axe : solution exacte de J·w' = u − b·w − C sur chaque milliseconde (la page intègre par quarts de milliseconde)."""
    R = math.pi / 180; Kp, Ki, Kd = S['P'] * S['Kp'], S['I'] * S['Ki'], S['D'] * S['Kd']; tf = .01 if S['filtre'] else 0; th = w = I = D = 0; av = None; out = []
    for k in range(round(T / te) + 1):
        t = k * te; e = S['consigne'] * R - th; D = 0 if av is None else (tf * D - Kd * (th - av)) / (tf + te); av = th; v = Kp * e + I + D; u = min(S['umax'], max(-S['umax'], v)); out.append((th / R, u, Kp * e, I, D, v)); I += Ki * te * e + (20 * te * (u - v) if S['limite'] and Ki else 0)
        if S['cas'] == 'bloque' and t < 1.5: continue
        m = 2.3 * (S['disques'] + (2 if S['cas'] == 'charge' and t >= 2 else 0)); J, C = .204 + m * .01, m * .981; a = S['b'] / J; f = math.exp(-a * te); wf = (u - C) / S['b']
        th += wf * te + (w - wf) * (1 - f) / a; w = wf + (w - wf) * f
        if th < 0: th, w = 0, max(0, w)
        if th > 110 * R: th, w = 110 * R, min(0, w)
    return out


class Circuit:
    """Une piste faite de segments et d'arcs exacts (la page, elle, suit des points tous les 2 mm) : distance signée et abscisse."""
    def __init__(s, coins):
        s.P, n, T, a0 = [], len(coins), [], 0
        for i, (x, y, R) in enumerate(coins):
            p, q = coins[i - 1], coins[(i + 1) % n]; a, b = math.atan2(y - p[1], x - p[0]), math.atan2(q[1] - y, q[0] - x); f = (b - a + math.pi) % (2 * math.pi) - math.pi; t = R * math.tan(abs(f) / 2); g = 1 if f > 0 else -1
            T.append((x - t * math.cos(a), y - t * math.sin(a), x + t * math.cos(b), y + t * math.sin(b), a, f, R, g))
        for i, (ex, ey, _, _, a, f, R, g) in enumerate(T):
            x, y = T[i - 1][2:4]; L = math.hypot(ex - x, ey - y); s.P.append((0, x, y, math.cos(a), math.sin(a), L, a0)); a0 += L; s.P.append((g, ex - g * R * math.sin(a), ey + g * R * math.cos(a), R, a - g * math.pi / 2, abs(f), a0)); a0 += R * abs(f)
        s.long = a0

    def ecart(s, x, y, ou=None):
        m = (1e9, 0)
        for g, a, b, c, d, L, o in s.P:
            if g:
                h = (g * (math.atan2(y - b, x - a) - d) + math.pi) % (2 * math.pi) - math.pi
                if 0 <= h <= L: r = math.hypot(x - a, y - b); m = min(m, (abs(r - c), g * (r - c), o + c * h))
            else:
                u = min(L, max(0, (x - a) * c + (y - b) * d)); v = (y - b) * c - (x - a) * d; m = min(m, (math.hypot(x - a - u * c, y - b - u * d), -v, o + u))
        return m      # distance, écart signé (+ : la ligne est à gauche du robot), abscisse


VIRAGES = [(0, 0, 200), (1880, 0, 330), (1880, 660, 330), (1080, 660, 200), (850, 300, 200), (490, 300, 200), (260, 660, 200), (0, 660, 140)]
CELLULES = [42, 30, 18, 6, -6, -18, -30, -42]


def tour(P, Kp, Ki=0, Kd=0, V=400, mu=.6, roue=1, h=5e-4, fin=30):
    """Un tour du suiveur de ligne, capteur sans bruit : roues du premier ordre, retard, pneus limités par l'adhérence. Rend l'écart moyen, le plus grand et la durée du tour."""
    L, d, k2, f, lim = 130, 70, 3000, 1 - math.exp(-h / .1), mu * 9810 * h / 2; x, y, th = 420 - d, -15, 0; u = v = w = vg = vd = som = pos = vu = fait = 0; av = ou = None; file, but, E, k, n = [], (0, 0), [], 0, round(.01 / h)
    while k * h < fin:
        c, s = math.cos(th), math.sin(th)
        if k % n == 0:
            cel = [round(min(1000, max(0, 62.5 * (17.5 - P.ecart(x + d * c - q * s, y + d * s + q * c)[0]))) * 1.023) / 1.023 for q in CELLULES]; _, e, o = P.ecart(x + d * c, y + d * s); E.append(abs(e))
            if max(cel) > 200: pos = sum(a * q for a, q in zip(cel, CELLULES) if a > 50) / sum(a for a in cel if a > 50); vu = k
            else: pos = -42 if pos < 0 else 42
            som = min(20, max(-20, som + pos * .01)); av = pos if av is None else av; com = Kp * pos + Ki * som + Kd * (pos - av) / .01; av = pos; file.append((k + round(.03 / h), min(1000, max(0, V - com)), min(1000, max(0, V + com))))
            if ou is not None: q = (o - ou + P.long / 2) % P.long - P.long / 2; fait += q if abs(q) < 100 else 0
            ou = o
            if fait >= P.long or (k - vu) * h > 1: break
        while file and file[0][0] <= k: but = file.pop(0)[1:]
        g, r = roue * but[0], but[1]; vg += ((g if g >= 100 else 0) - vg) * f; vd += ((r if r >= 100 else 0) - vd) * f; X, Y = u * c - v * s, u * s + v * c; x += X * h; y += Y * h; th += w * h; c, s = math.cos(th), math.sin(th); u, v = X * c + Y * s, Y * c - X * s
        a, z = ((vg + vd) / 2 - u) / 2, ((vd - vg) / L - w) * k2 / L; F = [[a - z, -v / 2], [a + z, -v / 2]]
        for q in F:
            m = math.hypot(*q)
            if m > lim: q[0] *= lim / m; q[1] *= lim / m
        u += F[0][0] + F[1][0]; v += F[0][1] + F[1][1]; w += (F[1][0] - F[0][0]) * L / 2 / k2; k += 1
    return sum(E) / len(E), max(E[100:] or E), k * h if fait >= P.long else None


def hasard(s):
    """Le même tirage que la page, pour rejouer le même bruit."""
    s, M = [s], 0xFFFFFFFF
    def f(): s[0] = (s[0] + 0x6D2B79F5) & M; x = s[0]; t = ((x ^ x >> 15) * (1 | x)) & M; t = (t + ((t ^ t >> 7) * (61 | t) & M) & M) ^ t; return ((t ^ t >> 14) & M) / 4294967296
    return f


def debout(S, T, angle, petit=False, pousse=None, n=10):
    """Le robot équilibriste : équations de Lagrange du corps sur ses roues, Runge-Kutta d'ordre 4. petit : sans zone morte ni limite, pour juger la stabilité. Rend (angle, position) toutes les 5 ms."""
    D = 180 / math.pi; m = S['poids'] / 1000; M = 1 + m; X, Y = m * .045 / M, (.1 + m * .19) / M; l, d, J = math.hypot(X, Y), math.atan2(X, Y), 4.3e-3 + .01 + m * (.045 ** 2 + .19 ** 2); a, g, p, r = .15 + M, 9.81, S['pente'] / D, .034; h = .005 / n; al = hasard(11)
    if petit: d = p = 0
    def acc(th, w, v, tau, F):
        b = M * l * math.cos(th + d + p); q = tau / r - .25 * v + M * l * math.sin(th + d + p) * w * w - (.1 + M) * g * math.sin(p) + F * math.cos(p); s = -tau + M * g * l * math.sin(th + d) + F * .15 * math.cos(th); k = a * J - b * b; return (a * s - b * q) / k, (J * q - b * s) / k
    P, I, K = S['P'] * D / 1000, S['I'] * 100 / D, S['D'] * D / 1000; th, w, x, v, tau, ip, dd, av, file, R = angle / D, 0, 0, 0, 0, 0, 0, None, [], []
    for k in range(round(T / .005)):
        R.append((th * D, x)); b = 0 if petit or not S['bruit'] else S['bruit'] / D * math.sqrt(-2 * math.log(1 - al())) * math.cos(2 * math.pi * al()); y = th + b; ip += I * v * .005; brut = -(.16 * v + ip); c = min(30 / D, max(-30 / D, brut)); ip -= I * v * .005 if c != brut else 0
        dd = 0 if av is None else (.005 * dd + K * (y - av)) / .01; av = y; file.append(P * (y - c) + dd); q = round(S['retard'] / 5); file = file[-q - 1:]; u0 = file[0] if len(file) > q else 0; u0 = 0 if abs(u0) < .012 and not petit else u0
        for i in range(n):
            wr = v / r - w; u = u0 if petit else max(-.5 * min(1, 1 + wr / 32), min(.5 * min(1, 1 - wr / 32), u0)); F = 5 if pousse is not None and 0 <= k * .005 + i * h - pousse < .08 - 1e-9 else 0; t = lambda s: u + (tau - u) * math.exp(-s / .006); z = (th, w, x, v)
            def der(z, tq): e, f = acc(z[0], z[1], z[3], tq, F); return z[1], e, z[3], f
            k1 = der(z, tau); k2 = der([a + h / 2 * b for a, b in zip(z, k1)], t(h / 2)); k3 = der([a + h / 2 * b for a, b in zip(z, k2)], t(h / 2)); k4 = der([a + h * b for a, b in zip(z, k3)], t(h)); th, w, x, v = (q + h / 6 * (a + 2 * b + 2 * c + d) for q, a, b, c, d in zip(z, k1, k2, k3, k4)); tau = t(h)
        if abs(th * D) > (1 if petit else 45): break
    return R


# ---------- Phrases : chaque affirmation reconnue est confrontée aux faits, recalculés ici ----------
PHRASES_AXE = r'''([M, n]) => {
  const { simule, phrase, bref, morceaux, hasard } = M, al = hasard(11), un = L => L[Math.floor(al() * L.length)], F = [], vus = {}, nb = s => Number(s.replace('−', '-').replace(',', '.')), pres = (s, x, t) => Math.abs(nb(s) - x) <= t + 1e-9;
  for (let i = 0; i < n; i++) {
    const S = { P: al() < .85 ? 1 : 0, I: al() < .6 ? 1 : 0, D: al() < .5 ? 1 : 0, Kp: un([10, 15, 20, 30, 45, 60, 80]), Ki: un([5, 20, 40, 60, 90, 120]), Kd: un([.3, 1, 2.5, 4, 6]), disques: un([0, 1, 2, 2, 3, 4]), cas: un(['', '', 'bruit', 'bloque', 'charge']), filtre: al() < .5 ? 1 : 0, limite: al() < .5 ? 1 : 0, consigne: 60, umax: un([40, 40, 40, 10]), b: un([1.9, 1.9, .4]), bruit: 0 };
    if (S.cas === 'charge') S.disques = 2; if (S.cas === 'bruit') { S.bruit = .1; S.umax = 40; } const R = simule(S), geste = !S.cas && al() < .35 ? un(['kp', 'ki', 'kd']) : '', G = { kp: 'Kp', ki: 'Ki', kd: 'Kd' }[geste]; let A = null; if (G) { const B = { ...S, [G]: un({ Kp: [10, 30, 80], Ki: [5, 40, 120], Kd: [.3, 2.5, 6] }[G]) }; if (B[G] !== S[G]) A = simule(B); }
    const B = bref(R), c = (s => s.replace(/\u00a0/g, ' '))(morceaux(phrase(R, A, geste)).map(m => m.t + (m.k ? 'K' + m.k : '')).join('')), I = S.I, D = S.D, C = S.disques * 2.3 * .981, J = .204 + .023 * (S.disques + (S.cas === 'charge' ? 2 : 0)), lim = (S.b + (D ? S.Kd : 0)) * (S.P ? S.Kp : 0) / J, sans = o => simule({ ...S, ...o }, R.T), k2 = 2000;
    const fin = R.th.slice(-301), moy = fin.reduce((a, b) => a + b) / 301, Q = R.th.slice(-601), amp = (Math.max(...Q) - Math.min(...Q)) / 2, pic = Math.max(...R.th), calme = amp < 1.6 && Math.abs(moy - 60) < 1.1;
    const V = [[/^Pile à/, () => calme], [/^Il manque ([\d,]+)/, m => pres(m[1], 60 - moy, .05) && amp < 1.6 || pres(m[1], 60 - moy, .05) && !calme], [/^Trop haut de ([\d,]+)/, m => pres(m[1], moy - 60, .05)], [/^Oscille de ± ([\d,]+)/, m => pres(m[1], amp, .05) && amp > 1], [/^Ça tremble/, () => D && !S.filtre && R.tremble > .5], [/^Part trop loin jusqu’à ([\d,]+)/, m => I && pres(m[1], pic, .05) && pic > 68],
      [/reste en bas|reste sur s(on|a) (butée|consigne)/, () => pic < 1], [/baisse I/, () => I], [/monte D/, () => amp > 1 || pic > 65], [/ajoute I pour l’effacer/, () => !I && S.disques > 0 && moy < 59.5], [/I tient la charge/, () => I && S.disques > 0 && Math.abs(moy - 60) < 1.6], [/puis I le ramène/, () => I && calme], [/n’a pas fini (de le ramener|son travail)/, () => I && (!calme || Math.abs(moy - 60) > .9)], [/plus assez fort/, () => S.umax < C + 4.5], [/P suffit pour arriver/, () => !S.disques && calme],
      [/^Aucune action/, () => !S.P && !I && !D && pic < .01], [/l’axe ne part pas/, () => !S.P && !I && pic < 1], [/^Sans P, I corrige|sans P, l’axe ne peut pas/, () => !S.P && I], [/oscille sans se calmer/, () => I && S.Ki >= lim], [/la limite est Ki = ([\d,]+)/, m => pres(m[1], lim, .5) && S.Ki >= lim], [/ne tremble plus que de ± ([\d,]+) N·m, contre ± ([\d,]+)/, m => D && S.filtre && pres(m[1], R.tremble, .05) && pres(m[2], sans({ filtre: 0 }).tremble, .05)], [/la commande tremble de ± ([\d,]+)/, m => D && !S.filtre && pres(m[1], R.tremble, .5)],
      [/jusqu’à sa butée, 110°/, () => pic > 109.9], [/comme sans la cale/, () => !I && Math.abs(pic - simule({ ...S, cas: '' }, 4).pic) < .05], [/au lieu de ([\d,]+)° sans la cale/, m => pres(m[1], simule({ ...S, cas: '' }, 5.5).pic, .05)], [/le remède n’a pas à agir/, () => Math.max(...R.v.slice(0, 1500)) < S.umax], [/I grimpe jusqu’à ([\d,]+) N·m/, m => pres(m[1], Math.max(...R.I), .5)],
      [/descend à ([\d,]+)°/, m => pres(m[1], Math.min(...R.th.slice(k2)), .05)], [/I passe de ([−\d,]+) à ([−\d,]+) N·m/, m => pres(m[1], R.I[k2], .05) && pres(m[2], R.I[R.n], .05)], [/([−\d,]+)° avant, ([−\d,]+)° après/, m => !I && pres(m[1], 60 - R.th[k2], .05) && pres(m[2], 60 - moy, .06)], [/il manque encore ([\d,]+)° à la fin/, m => pres(m[1], 60 - moy, .06)], [/tenir la charge à la place de P/, () => I && S.disques > 0 && Math.abs(R.I[R.n] - C) < .35 * C],
      [/L’axe s’arrête à ([\d,]+)°/, m => pres(m[1], moy, .06) && !I && Math.abs((60 - moy) * Math.PI / 180 * S.Kp - C) < .05 * C], [/L’axe n’est pas encore arrêté/, () => Math.abs((60 - moy) * Math.PI / 180 * S.Kp - C) > .02 * C], [/monte d’abord à ([\d,]+)°/, m => pres(m[1], pic, .05) && pic > 61], [/ne dépasse presque pas/, () => pic <= 61.1], [/dépasse de ([\d,]+)° au lieu de ([\d,]+)° sans D/, m => D && pres(m[1], pic - 60, .05) && pres(m[2], sans({ D: 0 }).pic - 60, .05) && nb(m[1]) < nb(m[2])], [/D ne réduit pas le dépassement/, () => D && pic > sans({ D: 0 }).pic - .35],
      [/dépasse (plus|moins) \(([\d,]+)° → ([\d,]+)°\)/, m => pres(m[2], Math.max(0, A.pic - 60), .05) && pres(m[3], Math.max(0, pic - 60), .05) && (m[1] === 'plus') === (pic > A.pic)], [/écart final en (hausse|baisse) \(([\d,]+)° → ([\d,]+)°\)/, m => pres(m[3], Math.abs(60 - moy), .06) && (m[1] === 'hausse') === (nb(m[3]) > nb(m[2]))], [/plus rapide/, () => R.montee < A.montee], [/presque rien ne change/, () => Math.abs(Math.max(60, pic) - Math.max(60, A.pic)) <= .61]];
    for (const [t, ou] of [[B.v + ' ' + B.s + ' | ' + B.p, 'panneau'], [c, 'détail']]) { let dits = 0; for (const [re, f] of V) { const m = t.match(re); if (m) { dits++; vus[re.source] = 1; if (!f(m)) F.push([ou, JSON.stringify(S), geste, t, re.source.slice(0, 40), moy.toFixed(1), amp.toFixed(1), pic.toFixed(1)]); } } if (/undefined|\bnull\b|NaN|Infinity/.test(t) || ou === 'panneau' && !dits) F.push([ou, JSON.stringify(S), t, 'rien de vérifiable']); }
  }
  return { faux: F.slice(0, 8), nombre: F.length, vus: Object.keys(vus).length };
}'''
VERDICTS_LIGNE = r'''([M, piste]) => { const { SUIVEUR: Q, nuance, VERDICTS } = M, F = [], vus = {};
  for (const bruit of [2, 0]) for (const Kp of [0, .5, 2, 4, 6, 8, 12, 17, 25, 30]) for (const Ki of [0, 20, 100]) for (const Kd of [0, .6, 1.2, 3, 5]) { if (!bruit && Kd < 3) continue;
    const g = { ...Q.BASE, Kp, Ki, Kd, bruit, piste }, R = Q.juge(g), c = R.cas, p = nuance(R) || VERDICTS[c][2], suit = R.perdu === null, e = o => Q.essai({ ...g, ...o }), dit = (re, ok) => { if (re.test(p) || re.test(VERDICTS[c][0])) { vus[re.source] = 1; if (!ok()) F.push([re.source, Kp, Ki, Kd, bruit, c, R.moyen.toFixed(1), R.perdu, R.zig, R.tremble.toFixed(0), R.sature.toFixed(0), R.hors.toFixed(1)]); } };
    dit(/même dans les virages/, () => suit && R.hors < .5 && Q.rayon(g) < 1 && R.max < 57); dit(/perd la ligne un instant/, () => suit && R.hors >= .5); dit(/zigzague/, () => R.zig >= 12 || !suit); dit(/Trop de P/, () => Kp >= 4 && Q.rayon({ ...g, Kp: Kp / 2 }) < Q.rayon(g) + .03);
    dit(/colle à la ligne/, () => !suit || R.moyen < 7 && R.hors < .5); dit(/limite à l’autre/, () => R.sature >= 20); dit(/bruit du capteur/, () => bruit > 0); dit(/Trop de D/, () => (R.tremble > 90 || Q.sante(g) < .25) && Kd > 0 && (suit || Kp >= 4)); dit(/Trop mou/, () => suit ? R.moyen > 7 : e({ Kp: 8, Kd: 1.2, Ki: 0 }).perdu === null); dit(/Aucun gain/, () => !Kp && !Ki && !Kd); dit(/Il manque P/, () => !Kp && !Ki && Kd > 0);
    dit(/Trop de I/, () => Ki > 0 && Q.rayon({ ...g, Ki: 0 }) < Q.rayon(g)); dit(/le fait balancer plusieurs fois/, () => suit && R.hors < .5 && Q.marges(g).phase < 25); }
  return { faux: F.slice(0, 8), nombre: F.length, vus: Object.keys(vus) }; }'''
PHRASES_DEBOUT = r'''([M, L]) => L.map(([r, T, pousse]) => { const R = M.Equilibre.cree(() => {}, () => {}); Object.assign(R.r, r); R.graine = 11; R.essai = ''; R.pose(); R.maj(); const E = R.E; let fini = 0;
  for (let i = 1; i <= T * 60; i++) { if (pousse && i === pousse * 60) R.pousse(); R.pas(1 / 60); } R.maj(); const t = E.tombe ? E.tChute : E.t, Q = R.H.filter(q => q.t > t - 2 && q.t <= t); return { ...R.V, cause: R.cause(), pourquoi: E.cause, tombe: E.tombe, x: E.x, v: Q.reduce((a, q) => a + q.v, 0) / Q.length, moy: Q.reduce((a, q) => a + q.th, 0) / Q.length, max: Math.max(...Q.map(q => Math.abs(q.th))) }; })'''


class CorrecteurPid(PageDuGlossaire, unittest.TestCase):
    PAGE, ETAPES = 'correcteur-pid', ['axe', 'boucle', 'ligne', 'debout']

    # ---------- Outils ----------
    def horloge(self, etape=None, ips=60, avant='', **o):
        return self.ouvre(etape=etape, avant=HORLOGE % ips + avant, **o)

    def passe(self, g, s):
        """Laisse passer s secondes de la page."""
        g.evaluate('d => { horloge.fin = horloge.t() + 1000 * d; }', s); g.wait_for_function('horloge.t() >= horloge.fin - 1e-6', timeout=30000); self.image(g)

    def droite(self, g):
        if g.evaluate('!!window.horloge'): self.passe(g, .15)      # les valeurs se relisent neuf fois par seconde
        return self.lu(g, '.cote.d')

    def tape(self, g, nom, v):
        c = g.locator(f'input[aria-label="{nom}"]'); c.fill(v); c.press('Enter'); self.image(g); return c.input_value()

    # ---------- Toutes les commandes ----------
    def test_actionne_axe(self): self.actionne(self.ouvre(), 0)
    def test_actionne_boucle(self): self.actionne(self.ouvre(), 1)
    def test_actionne_ligne(self): self.actionne(self.ouvre(), 2)
    def test_actionne_debout(self): self.actionne(self.ouvre(), 3)

    # ---------- Étape 1 : l'axe ----------
    def test_axe_exemples_de_l_article(self):
        """Ce que dit l'article, tel qu'affiché : P seul s'arrête à 51,4°, P et I montent à 78,2°, D freine ; puis les incidents."""
        g = self.horloge(); self.assertIn('Il manque 8,6°', self.droite(g)); self.clique(g, 'Aller plus loin', '.cote.d')
        for essai, mots in (('P + I', ['Pile à 60°', 'monte d’abord à 78,2°', 'Dépassement 18,2°']), ('P + I + D', ['Pile à 60°', 'Dépassement 4,2°', 'au lieu de 18,2° sans D']), ('P', ['Il manque 8,6°', 'L’axe s’arrête à 51,4°', '0,15 rad × Kp (30) = 4,5 N·m', 'jamais'])):
            self.clique(g, essai, '.tuiles'); self.passe(g, 6.5); t = self.droite(g)
            for m in mots: self.assertIn(m, t, essai)
        self.assertRegex(t, r'Qui pousse à 3,0 s \? P 30 × 0,15 rad 4,5 I coupé 0 D coupé 0 u 4,5 N·m charge 4,5')
        self.clique(g, 'P + I + D', '.tuiles'); self.clique(g, 'Aller plus loin', '.cote.g')
        for cas, mots in (('Capteur bruité', ['Ça tremble', 'tremble de ± 21 N·m']), ('Axe bloqué', ['Part trop loin', 'I grimpe jusqu’à 67 N·m (windup)', 'au lieu de 64,2° sans la cale']), ('Charge en plus', ['Pile à 60°', 'I passe de 4,6 à 9,0 N·m'])):
            self.clique(g, cas); t = self.droite(g)
            for m in mots: self.assertIn(m, t, cas)
        self.clique(g, 'Axe bloqué'); self.clique(g, 'Retenir I'); self.assertIn('le remède empêche I de grimper', self.droite(g)); self.assertNotIn('Part trop loin', self.droite(g)); self.assertEqual(g.erreurs, [])

    def test_axe_calcul_independant(self):
        """La position, la commande et chaque part de P, I et D, comparées à la solution exacte de l'équation du mouvement."""
        g = self.ouvre(); M = self.calcul(g, 'simule', 'DEPART', 'ESSAIS'); D, E = g.evaluate('M => [M.DEPART, M.ESSAIS]', M); al = random.Random(8); L = [{**D, **e, 'bruit': 0} for e in E.values()]
        L += [{**D, 'I': al.choice([0, 1]), 'D': 1, 'Kp': al.choice([15, 30, 60]), 'Ki': al.choice([20, 60]), 'Kd': al.choice([1, 2.5, 6]), 'disques': al.choice([0, 1, 4]), 'filtre': al.choice([0, 1]), 'limite': al.choice([0, 1]), 'umax': al.choice([20, 40]), 'consigne': al.choice([20, 60, 90]), 'cas': al.choice(['', 'charge', 'bloque'])} for _ in range(8)]
        for S in L:
            r = g.evaluate('([M, S]) => { const R = M.simule(S); return { T: R.T, x: [...R.th].map((_, k) => k % 20 ? 0 : [R.th[k], R.u[k], R.P[k], R.I[k], R.D[k]]).filter(Boolean) }; }', [M, S]); a = axe(S, r['T'])[::20]
            for k, (p, q) in enumerate(zip(r['x'], a)): self.assertLess(abs(p[0] - q[0]), .25, (S, k)); self.assertLess(max(abs(u - v) for u, v in zip(p[1:4], q[1:4])), .6 if S['cas'] != 'bloque' else 3, (S, k))
        self.assertAlmostEqual(axe(L[0], 3)[-1][0], 60 - math.degrees(4.6 * .981 / 30), delta=.05)      # l'écart qui reste : charge / Kp

    def test_axe_limite_de_stabilite(self):
        """Critère de Routh : Ki < (b + Kd)·Kp / J. Juste en dessous l'oscillation s'éteint, juste au-dessus elle grandit."""
        g = self.ouvre(); M = self.calcul(g, 'kiLimite', 'DEPART'); D = g.evaluate('M => M.DEPART', M)
        for Kp, Kd, on in ((10, 0, 0), (20, 0, 0), (10, .5, 1)):
            S = {**D, 'I': 1, 'D': on, 'Kp': Kp, 'Kd': Kd or 2.5, 'disques': 0, 'umax': 1e9, 'consigne': 1}; lim = g.evaluate('([M, S]) => M.kiLimite(S)', [M, S]); self.assertAlmostEqual(lim, (1.9 + Kd) * Kp / .204, places=6); a = []
            for k in (.93, 1.07):
                J, th, w, I, h, X = .204, .01, 0., 0., 5e-4, []      # autour de la consigne, sans butée ni limite
                for i in range(24000): e = -th; I += k * lim * e * h; w += (Kp * e + I - (1.9 + Kd) * w) / J * h; th += w * h; X.append(abs(th))
                a.append(max(X[-4000:]) / max(X[8000:12000]))
            self.assertLess(a[0], 1); self.assertGreater(a[1], 1)

    def test_axe_phrases_vraies(self):
        g = self.ouvre(); M = self.calcul(g, 'simule', 'phrase', 'bref', 'morceaux', 'hasard'); r = g.evaluate(PHRASES_AXE, [M, 420]); self.assertEqual(r['nombre'], 0, r['faux']); self.assertGreater(r['vus'], 34)

    def test_axe_gain_a_la_main(self):
        """Une valeur tapée est prise, comparée à l'essai d'avant ; une valeur absurde est refusée et l'ancienne remise."""
        g = self.horloge(); self.clique(g, 'Aller plus loin', '.cote.d'); self.assertEqual(self.tape(g, 'Gain Kp, valeur à taper', '60'), '60'); t = self.droite(g)
        for m in ('Il manque 4,3°', 'plus rapide', '7,6° → 18,5°', '8,6° → 4,3°', 'mais il en reste'): self.assertIn(m, t)
        for v in ('', '-5', 'abc', '1e9', '401', '1.2.3', '<b>'): self.assertEqual(self.tape(g, 'Gain Kp, valeur à taper', v), '60', v); self.assertIn('Il faut un nombre entre 0 et 400', self.lu(g, '.cote.g'), v)
        self.assertEqual(self.tape(g, 'Gain Kd, valeur à taper', '2,25'), '2,25'); self.assertNotIn('Il faut', self.lu(g, '.cote.g')); g.locator('.onglets [role=tab]').nth(1).click(); self.clique(g, 'Bloc D : la pente'); self.assertIn('Gain 2,25 N·m·s/rad', self.droite(g))
        g.focus('input[aria-label="Gain Ki"]'); g.keyboard.press('ArrowRight'); self.image(g); self.assertEqual(g.input_value('input[aria-label="Gain Ki, valeur à taper"]'), '5')

    # ---------- Étape 2 : la boucle ----------
    def test_boucle_valeurs_du_schema(self):
        """Chaque valeur écrite le long des fils, à plusieurs instants, est celle de la solution exacte : écart, P, I, D, somme, u, position."""
        g = self.horloge('boucle', avant=TOILE); M = self.calcul(g, 'DEPART'); D = g.evaluate('M => M.DEPART', M); self.clique(g, 'P + I + D', '.tuiles'); S = {**D, 'I': 1, 'D': 1}
        for reglage, T in (({}, 3), ({'Kp': 80, 'Ki': 120}, 3)):
            for n, v in reglage.items(): self.regle(g, 'Gain ' + n, v)
            S.update(reglage); R = axe(S, T)
            for t in (.05, .3, 1.2, 3):
                self.regle(g, 'Instant regardé', t); self.passe(g, .2); W = [w[0] for w in g.evaluate("[...document.querySelectorAll('.scene canvas')][0].getContext('2d').mots")]; th, u, P, I, d, v = R[round(t * 1000)]
                val = lambda nom, k=1: nb(W[W.index(nom) + k]); j = W.index('ε') + 2; lus = [nb(W[j + i]) for i in range(3)]
                for lu, vrai in ((val('ε'), 60 - th), (lus[0], P), (lus[1], I), (lus[2], d), (val('somme'), v), (val('u'), u), (val('position'), th), (val('mesure'), th), (val('charge'), 4.5)): self.assertLess(abs(lu - vrai), .56 if abs(vrai) > 9.9 else .16, (reglage, t, W))
        self.assertEqual(g.erreurs, [])

    def test_boucle_blocs(self):
        """Les huit blocs dans l'ordre du signal, leur formule et leurs chiffres ; couper une action l'enlève du calcul."""
        g = self.horloge('boucle'); self.passe(g, 6.5); self.clique(g, 'Aller plus loin', '.cote.d'); vus = []
        for mots in ('ε = consigne − mesure Il retire', 'P pousse 4,5 N·m', 'I pousse coupé', 'D pousse coupé', 'La charge demande 4,5 N·m', '−40 ≤ u ≤ 40 N·m', 'Inertie J 0,25 kg·m²', 'Vraie position 51,4° Mesure 51,4° Bruit aucun'): self.clique(g, 'Bloc suivant'); t = self.droite(g); vus.append(t.split(' ', 3)[:3]); self.assertIn(mots, t)
        self.assertEqual(len({' '.join(v) for v in vus}), 8); self.clique(g, 'Remettre I'); self.clique(g, 'Bloc I :'); self.passe(g, 6.5); self.assertRegex(self.droite(g), r'I pousse 4,[3-6] N·m'); self.clique(g, 'Couper P'); g.locator('.onglets [role=tab]').first.click(); self.assertIn('Remets P', self.droite(g))

    # ---------- Étape 3 : le suiveur de ligne ----------
    def programme(self, g):
        """Le texte affiché, cases comprises, comme on le recopierait."""
        return g.evaluate("[...document.querySelectorAll('.code .lc')].map(l => [...l.children].map(e => e.tagName === 'INPUT' ? e.value : e.tagName === 'CODE' ? e.textContent : '').join('')).join('\\n')")

    def test_ligne_le_code_affiche_pilote_le_robot(self):
        """Le texte affiché est celui que la page compile, et c'est cette fonction-là qui est appelée toutes les 10 ms ; taper un gain change le texte, le programme et la conduite."""
        g = self.horloge('ligne', avant=PROGRAMMES); self.clique(g, 'Bien réglé'); self.clique(g, 'Aller plus loin', '.cote.d'); self.clique(g, 'Programme'); propre = lambda s: re.sub(r'\s+', ' ', s).strip()
        def dernier(): return g.evaluate('(p => ({ texte: p.texte, n: p.appels.length, a: p.appels.slice(-1)[0], fin: p.appels.slice(-3) }))(progs[progs.length - 1])')
        self.passe(g, 2); d = dernier(); self.assertIn(propre(self.programme(g)), propre(d['texte'])); self.assertEqual(propre(d['texte']), "'use strict'; return " + propre(self.programme(g))); self.assertAlmostEqual(d['n'], 200, delta=3)
        a = d['a']; W = lambda n: nb(g.locator('.lc.' + n + ' output').inner_text()); self.assertAlmostEqual(a['P'], 12 * a['ecart'], places=9); self.assertAlmostEqual(a['commande'], a['P'] + a['I'] + a['D'], places=9); self.assertAlmostEqual(a['gauche'], 400 - a['commande'], places=9); self.clique(g, 'Pause'); self.passe(g, .3)
        self.assertTrue(any(all(abs(W(n) - a[n]) < .51 for n in ('P', 'I', 'D', 'commande', 'gauche', 'droite')) for a in dernier()['fin']), 'les valeurs à côté du code')
        c = 'Gain Kp, à taper dans le programme'; self.assertEqual(self.tape(g, c, '0,5'), '0.5'); self.assertIn('const Kp = 0.5;', self.programme(g)); self.assertEqual(g.input_value('input[aria-label="Gain Kp, valeur à taper"]'), '0,5'); self.clique(g, 'Lecture'); self.tape(g, 'Gain Ki, à taper dans le programme', '0'); self.tape(g, 'Gain Kd, à taper dans le programme', '0')
        self.passe(g, 1); d = dernier(); self.assertIn('const Kp = 0.5;', d['texte']); self.assertAlmostEqual(d['a']['commande'], .5 * d['a']['ecart'], places=9); self.passe(g, 5); self.assertIn('Perdu', self.droite(g)); self.assertIn('P trop faible', self.droite(g))
        n = dernier()['n']; self.tape(g, 'Temps Te, à taper dans le programme', '0.05'); self.passe(g, 1); self.assertAlmostEqual(dernier()['n'], 20, delta=2); self.assertGreater(n, 500); self.assertEqual(g.erreurs, [])

    def test_ligne_saisie_absurde_refusee(self):
        g = self.horloge('ligne'); self.clique(g, 'Aller plus loin', '.cote.d'); self.clique(g, 'Programme'); avant = self.programme(g)
        for v in ('', 'abc', '-3', '1e9', '99999', '6; alert(1)', '<b>', '1.2.3', '.', ','):
            self.assertEqual(self.tape(g, 'Gain Kp, à taper dans le programme', v), '14', v); self.assertIn('est refusé. Il faut un nombre entre 0 et 150', self.droite(g), v); self.assertEqual(self.programme(g), avant)
            self.assertEqual(self.tape(g, 'Gain Kp, valeur à taper', v), '14', v); self.assertIn('Il faut un nombre entre 0 et 150', self.lu(g, '.cote.g'), v)
        self.tape(g, 'Temps Te, à taper dans le programme', '0'); self.assertIn('entre 0,002 et 0,05', self.droite(g)); self.tape(g, 'Gain Kp, à taper dans le programme', '7,25'); self.assertNotIn('refusé', self.droite(g)); self.assertIn('const Kp = 7.25;', self.programme(g)); self.assertEqual(g.erreurs, [])

    def test_ligne_correcteur_des_essais(self):
        """Les essais calculés d'avance utilisent un correcteur écrit en dur : au bit près celui du programme affiché, et celui du cours réécrit ici."""
        g = self.ouvre(); M = self.calcul(g, 'SUIVEUR', 'compile', 'metsGain', 'PROGRAMME', 'hasard'); G = {'Kp': 7.5, 'Ki': 33, 'Kd': .8, 'V': 450, 'Te': .02, 'Imax': 3}
        r = g.evaluate("""([M, G]) => { let t = M.PROGRAMME; for (const n in G) t = M.metsGain(t, n, G[n]); const p = M.compile(t), q = M.SUIVEUR.pid(G), al = M.hasard(5), m = () => ({ somme: 0, avant: null, position: 0, perdue: 0, Te: G.Te }), A = m(), B = m(), R = [];
          for (let k = 0; k < 300; k++) { const c = Array.from({ length: 8 }, (_, i) => k % 50 > 40 ? 0 : 1000 * Math.max(0, 1 - Math.abs(i - 3.5 - 3 * Math.sin(k / 9)) / 1.4) + 60 * al()), a = p(c, A), b = q(c, B); if (JSON.stringify(a) !== JSON.stringify(b)) return 'différent à ' + k; R.push([c, a]); } return R; }""", [M, G]); self.assertIsInstance(r, list, r); som = pos = 0; av = None
        for c, a in r:
            q = [(x, p) for x, p in zip(c, CELLULES) if x > 50]; pos = sum(x * p for x, p in q) / sum(x for x, _ in q) if max(c) > 200 else -42 if pos < 0 else 42; som = min(3, max(-3, som + pos * .02)); av = pos if av is None else av; u = 7.5 * pos + 33 * som + .8 * (pos - av) / .02; av = pos
            self.assertAlmostEqual(a['commande'], u, places=8); self.assertAlmostEqual(a['droite'], min(1000, max(0, 450 + u)), places=8)

    def test_ligne_physique_independante(self):
        """Un tour complet, comparé à une simulation écrite à part : piste exacte, pas deux fois plus fin."""
        g = self.ouvre(); M = self.calcul(g, 'SUIVEUR'); P = Circuit(VIRAGES)
        for o in ({'Kp': 5}, {'Kp': 12, 'Ki': 20, 'Kd': 1.2}, {'Kp': 12, 'Kd': 4.5, 'Ki': 20}, {'Kp': 12, 'Ki': 20, 'Kd': 1.2, 'roue': .6}):
            r = g.evaluate('([M, o]) => { const R = M.SUIVEUR.essai({ ...M.SUIVEUR.BASE, bruit: 0, ...o }); return [R.moyen, R.max, R.tour]; }', [M, o]); a = tour(P, **o); self.assertAlmostEqual(r[2], a[2], delta=.05, msg=o); self.assertAlmostEqual(r[0], a[0], delta=.45, msg=o); self.assertAlmostEqual(r[1], a[1], delta=2.5, msg=o)

    def test_ligne_ecart_en_virage_et_limite(self):
        """Sans I dans un virage : écart V·L / (2·R·Kp). Limite de P : 7,5 seul, 25 avec Kd = 0,6 ; juste en dessous un écart s'éteint, juste au-dessus il grandit."""
        g = self.ouvre(); M = self.calcul(g, 'SUIVEUR')
        for Kp in (4, 8, 12): e = g.evaluate('([M, Kp]) => { const S = M.SUIVEUR, E = S.nouveau({ ...S.BASE, bruit: 0, piste: "ovale", Kp, Kd: 1.2 }), L = []; while (!E.c) S.pas(E); while (E.c) { S.pas(E); L.push(E.ecart); } return L.slice(-600).reduce((a, b) => a + b) / 600; }', [M, Kp]); self.assertAlmostEqual(e, 400 * 130 / (2 * 330 * Kp), delta=.06 * 400 * 130 / (2 * 330 * Kp), msg=Kp)
        for Kd, vu in ((0, 7.5), (.6, 25)):
            lim = g.evaluate('([M, Kd]) => M.SUIVEUR.kpLimite({ ...M.SUIVEUR.BASE, Kd })', [M, Kd]); self.assertAlmostEqual(lim, vu, delta=.1); a = []
            for k in (.95, 1.05):
                y, psi, w, file, u, av, X, f = 1., 0., 0., [0] * 30, 0, None, [], math.exp(-.01)
                for i in range(9000):
                    if i % 10 == 0: e = -(y + 70 * psi); av = e if av is None else av; u = k * lim * e + Kd * (e - av) / .01; av = e
                    file.append(u); c = 2 * file.pop(0) / 130; y += .4 * psi; psi += c * .001 + (w - c) * .1 * (1 - f); w = c + (w - c) * f; X.append(abs(y))
                a.append(max(X[-1500:]) / max(X[3000:4500]))
            self.assertLess(a[0], .95); self.assertGreater(a[1], 1.05)
        self.assertIn('elle est à Kp = 7,5. Avec Kd = 0,6 elle passe à 25', (self.clique(g2 := self.ouvre(etape='ligne'), 'Sources et simplifications'), self.lu(g2, '.tiroir'))[1])

    def test_ligne_verdicts_vrais(self):
        """Le mot et la phrase du panneau, sur une grille de gains et les quatre circuits, face à ce que donne le tour."""
        g = self.ouvre(); M = self.calcul(g, 'SUIVEUR', 'nuance', 'VERDICTS'); vus = set()
        for p in ('virages', 'ovale', 'epingles', 'angles'): r = g.evaluate(VERDICTS_LIGNE, [M, p]); self.assertEqual(r['nombre'], 0, (p, r['faux'])); vus |= set(r['vus'])
        self.assertGreaterEqual(len(vus), 13, vus)

    def test_ligne_essais_et_methode(self):
        """Les six essais en un clic montrent leur défaut ; la méthode en quatre étapes mène à un bon réglage."""
        g = self.horloge('ligne')
        for b, mot, s, perdu in (('P trop faible', 'Trop mou', 5, 'P trop faible : il n’a pas assez tourné'), ('Trop de P', 'Trop de P', 4, ''), ('Trop de I', 'Trop de I', 4.5, 'I trop fort'), ('Trop de D', 'Trop de D', 4, ''), ('Tout trop fort', 'Trop rigide', 4, ''), ('Bien réglé', 'Bien réglé', 13, '')):
            self.clique(g, b, '.tuiles'); self.assertIn(mot, self.droite(g), b); self.assertEqual(g.locator('.tuile[aria-pressed=true]').count(), 1); self.passe(g, s); (self.assertIn(perdu, self.droite(g), b), self.assertIn('Remettre sur la ligne', self.droite(g))) if perdu else self.assertNotIn('Perdu', self.droite(g), b)
        self.clique(g, 'Règle-le toi-même'); E = lambda: self.lu(g, '.etape'); self.assertIn('Étape 1 sur 4', E())
        for n, v, mot in (('Gain Kp', 7.5, 'la limite de P, vers 7,5'), ('Gain Kp', 4.5, 'Le zigzag s’éteint'), ('Gain Kd', 1.2, ''), ('Gain Kp', 12, 'P peut remonter'), ('Gain Ki', 20, 'Réussi : 4,1 mm')):
            self.regle(g, n, v); self.assertIn(mot, E()); self.clique(g, 'Étape suivante' if v != 20 else 'Terminer') if mot else None
        self.clique(g, 'Pousse-le'); self.passe(g, 2.5); self.assertIn('Bien réglé', self.droite(g)); self.clique(g, 'Aller plus loin', '.cote.g'); self.clique(g, 'Aller plus loin', '.cote.d'); self.clique(g, 'Angles droits'); t = self.droite(g)
        self.assertIn('Il perd la ligne un instant dans les virages les plus serrés', t); self.assertIn('Sans voir la ligne 8 %', t); self.assertEqual(g.erreurs, [])

    # ---------- Étape 4 : tenir debout ----------
    def test_debout_equations(self):
        """Angle et position, bruit compris, comparés aux équations de Lagrange résolues à part ; et les chiffres publiés du robot R1 de l'université de Washington."""
        g = self.ouvre(); M = self.calcul(g, 'Equilibre'); B, q = g.evaluate('M => [M.Equilibre.BASE, M.Equilibre.eqLineaire(M.Equilibre.versModele(M.Equilibre.BASE))]', M); self.assertAlmostEqual(math.sqrt(q['p2']), 13.2, delta=.05); self.assertAlmostEqual(q['b0'] / 631, 1, delta=.01); self.assertAlmostEqual(q['kmin'], 13.2 ** 2 / 631, delta=.002)
        for o, T, a, p in (({}, 3, 1, None), ({}, 2, 1, 1), ({'D': 0}, 1.1, 1, None), ({'poids': 150}, 3, 1, None), ({'poids': 150, 'I': .5}, 5, 1, None), ({'pente': 4, 'I': .5, 'retard': 10}, 3, -5, None), ({'P': 70}, 1.5, 1, None)):
            S = {**B, **o}; r = g.evaluate("""([M, S, T, a, p]) => { const { eqEtat, eqPas, versModele } = M.Equilibre, E = eqEtat(versModele(S), 11), R = []; E.th = a * Math.PI / 180; for (let k = 0; k < Math.round(T * 200); k++) { R.push([E.th * 180 / Math.PI, E.x]); if (p && k === p * 200) { E.F = 5; E.tF = .08; E.hF = .15; } eqPas(E); } return R; }""", [M, S, T, a, p]); b = debout(S, T, a, pousse=p); self.assertGreaterEqual(len(b), .95 * len(r))
            for k, (u, v) in enumerate(zip(r, b)): self.assertLess(abs(u[0] - v[0]), .35, (o, k)); self.assertLess(abs(u[1] - v[1]), .004, (o, k))

    def test_debout_carte_verte(self):
        """Le vert de la carte, contrôlé par une simulation à part : dedans un petit écart s'éteint, dehors il grandit. Et le vrai robot y tient, ou non."""
        g = self.ouvre(); M = self.calcul(g, 'Equilibre'); B = g.evaluate('M => M.Equilibre.BASE', M); al = random.Random(3); n = [0, 0]
        for _ in range(30):
            S = {**B, 'P': al.uniform(4, 34), 'D': al.uniform(.3, 3.2), 'I': al.choice([0, 0, .5]), 'retard': al.choice([0, 5, 10]), 'poids': al.choice([0, 150])}; r = g.evaluate('([M, S]) => M.Equilibre.rayon(S)', [M, S])
            if abs(r - 1) < .003: continue
            X = [abs(a) for a, _ in debout(S, 7, 1e-4, petit=True, n=4)]; croit = len(X) < 1400 or max(X[-300:]) > max(X[500:800]); self.assertEqual(croit, r > 1, (S, r)); n[croit] += 1
        self.assertGreater(min(n), 6, n)
        for o, tient in (({}, 1), ({'P': 12, 'D': 2}, 1), ({'D': 0}, 0), ({'P': 3}, 0), ({'P': 70}, 0)): X = [abs(a) for a, _ in debout({**B, **o}, 5, 1)]; self.assertEqual(len(X) == 1000 and max(X[-400:]) < 1.5, bool(tient), o)

    def test_debout_essais(self):
        """Chaque essai en un clic : tient, tombe, roule, et I l'arrête ; la poussée ; le relever."""
        g = self.horloge('debout'); self.passe(g, 3.3); self.assertIn('Debout depuis 3 s Il reste à moins de 0,5° de la verticale', self.droite(g)); self.clique(g, 'Pousse-le'); self.passe(g, .2); self.assertIn('Les roues foncent du même côté', self.droite(g)); self.passe(g, 1.4); self.assertRegex(self.droite(g), r'Il a penché de \d,\d°. Il s’est redressé en \d,\d s')
        self.clique(g, 'P sans D'); self.passe(g, 2.5); self.assertIn('Tombé après 1,3 s Il manque D', self.droite(g)); self.clique(g, 'Le relever'); self.assertIn('Debout', self.droite(g))
        self.clique(g, 'Un poids sur le côté'); self.passe(g, 3.5); self.assertRegex(self.droite(g), r'Il roule à 3\d cm/s Le poids l’entraîne'); self.regle(g, 'I, en degrés', .5); self.passe(g, 7); self.assertIn('Le poids le tire à droite. I le penche de 3,', self.droite(g)); self.assertIn('à gauche et il reste sur place', self.droite(g)); self.clique(g, 'Aller plus loin')
        for b, mots in (('Trop de P', ['Il oscille', 'Trop de P', 'fois par seconde']), ('Trop de D', ['Trop de D', 'changent de sens']), ('Trop de I', ['Trop de I', 'ça grandit']), ('P trop faible', ['P est trop faible', '3 mN·m', '4,8'])):
            self.clique(g, b); self.passe(g, 3); t = self.droite(g)
            for m in mots: self.assertIn(m, t, b)
        self.clique(g, 'P et D'); self.regle(g, 'Pente du sol', 6); self.passe(g, 3); self.assertIn('Debout', self.droite(g)); self.assertEqual(g.erreurs, [])

    def test_debout_phrases_vraies(self):
        """Le mot, la phrase et le conseil, sur des réglages tirés au hasard : le gain accusé est bien celui qu'il faut changer."""
        g = self.ouvre(); M = self.calcul(g, 'Equilibre'); B = g.evaluate('M => M.Equilibre.BASE', M); al = random.Random(5); rho = lambda S: g.evaluate('([M, S]) => M.Equilibre.rayon(S)', [M, S]); vus = set(); L = []
        for _ in range(150): L.append([{**B, 'P': al.choice([0, 3, 6, 10, 15, 20, 20, 30, 50, 80]), 'D': al.choice([0, .3, .6, 1, 1.4, 1.4, 2, 3, 5]), 'I': al.choice([0, 0, .3, .5, 1, 3]), 'poids': al.choice([0, 0, 25, 100, 200]), 'pente': al.choice([0, 0, 0, -6, 2, 6]), 'retard': al.choice([5, 5, 0, 10, 20])}, al.choice([4, 8]), 0])
        for (S, T, _), v in zip(L, g.evaluate(PHRASES_DEBOUT, [M, L])):
            d, c = v['d'], v['cause']; ou = (S, v); vus.add(re.sub(r'[\d,]+', '#', d)); self.assertNotRegex(d + v['s'], r'NaN|undefined|null'); self.assertEqual(c == '', rho(S) < 1.0002, ou)
            if m := re.search(r'moins de ([\d,]+)° de la verticale', d): self.assertLess(v['max'], nb(m[1]) + .1, ou)
            if m := re.search(r'I le penche de ([\d,]+)° à (gauche|droite)', d): self.assertEqual(m[2] == 'droite', v['moy'] > 0, ou); self.assertAlmostEqual(nb(m[1]), abs(v['moy']), delta=.3, msg=ou)
            if 'Le poids l’entraîne' in d or 'Le poids l’a fait' in d: self.assertGreater(v['x'], 0, ou); self.assertEqual(S['pente'], 0, ou)
            if 'ms de retard' in d: self.assertGreater(S['retard'], 0, ou); self.assertLess(rho({**S, 'retard': 0}), 1.0002, ou)
            if v['g'] == 'Debout': self.assertFalse(v['tombe'], ou)
            if c in ('P+', 'P-', 'D+', 'D-', 'I+', 'I-'): n = c[0]; pas, fin = {'P': (1, 80), 'D': (.1, 5), 'I': (.1, 3)}[n]; s = pas if c[1] == '-' else -pas; self.assertTrue(any(rho({**S, n: round(S[n] + s * k, 2)}) < 1.0002 for k in range(1, 81) if -1e-9 <= S[n] + s * k <= fin + 1e-9), ou)
        self.assertGreater(len(vus), 14, vus)

    # ---------- La courbe du PID, la pause, les images par seconde, le doigt ----------
    def test_courbe_du_pid_lue_a_part(self):
        """« arrive en », « dépasse de », « perd la ligne », « et il tombe » : relus sur les points de la courbe."""
        g = self.ouvre(); M = self.calcul(g, 'SUIVEUR', 'Equilibre'); L = [(p, i, d) for p in (.5, 5, 8, 14, 25) for i in (0, 20, 100) for d in (0, 1.2, 4)]; etats = set()
        R = [(30, 1.5, 2, r) for r in g.evaluate('([M, L]) => L.map(([Kp, Ki, Kd]) => M.SUIVEUR.reponse({ g: { ...M.SUIVEUR.BASE, Kp, Ki, Kd } }))', [M, L])] + [(0, 1, 1.2, r) for r in g.evaluate('([M, L]) => { const R = M.Equilibre.cree(() => {}, () => {}); return L.map(([P, I, D]) => R.reponse({ ...M.Equilibre.BASE, P: 3 * P, I: I / 50, D })); }', [M, L])]
        for but, tol, T, r in R:
            P = r['P']; k = len(P)
            while k and abs(P[k - 1][1] - but) <= tol: k -= 1
            a = P[k][0] if k < len(P) - 0 and P[k][0] < .88 * T and not r['chute'] else None; etats.add(r['etat']); self.assertEqual(r['arrive'], a); self.assertAlmostEqual(r['depasse'], max(0, max(v for _, v in P) - but)); fin = [v for t, v in P if t > .85 * T]
            if r['etat'] == 'calme': self.assertLessEqual(max(abs(v - but) for v in fin), tol)
            if r['etat'] == 'reste': self.assertGreater(abs(sum(fin) / len(fin) - but), tol)
            if r['etat'] == 'oscille': self.assertGreater(max(v for t, v in P if t > .6 * T) - min(v for t, v in P if t > .6 * T), tol)
        self.assertEqual(etats, {'calme', 'chute', 'oscille', 'reste', 'trop lent'})

    def test_pause_et_instant_regarde(self):
        """En pause plus rien n'avance ; la courbe se parcourt au clavier ; Revoir et Lecture relancent."""
        for e in ('axe', 'ligne', 'debout'):
            g = self.horloge(e); self.passe(g, 1.5); self.clique(g, 'Pause'); self.passe(g, .3); mots = lambda: g.evaluate("[...document.querySelectorAll('canvas')].map(c => c.toDataURL()).join()") + self.lu(g); a = mots(); self.passe(g, 2); self.assertTrue(a == mots(), e); self.clique(g, 'Lecture'); self.passe(g, 1); self.assertFalse(a == mots(), e)
            if e == 'axe':
                i = g.locator('input[aria-label="Instant regardé"]'); i.focus(); g.keyboard.press('Home'); self.passe(g, .2); self.assertEqual(i.get_attribute('aria-valuetext'), '0,00 s, axe à 0,0°'); g.keyboard.press('ArrowRight'); self.passe(g, .2); self.assertIn('0,05 s', i.get_attribute('aria-valuetext')); g.keyboard.press('End'); self.passe(g, .2); self.assertEqual(i.get_attribute('aria-valuetext'), '3,00 s, axe à 51,4°'); self.assertTrue(g.locator("button:has-text('Lecture')").count()); self.clique(g, 'Revoir'); self.passe(g, 1); self.assertRegex(i.get_attribute('aria-valuetext'), r'^0,[45]')
            g.context.close()

    def test_meme_resultat_a_30_et_144_images(self):
        """Le robot fait exactement le même chemin quel que soit l'écran : mêmes lectures du capteur, même angle."""
        L = []
        for ips in (30, 144):
            g = self.horloge('ligne', ips, PROGRAMMES); self.passe(g, 3); L.append(g.evaluate('progs[progs.length - 1].appels.map(a => a.ecart)')); g.context.close()
        n = min(map(len, L)); self.assertGreater(n, 290); self.assertEqual(L[0][:n], L[1][:n])
        g = self.ouvre(); M = self.calcul(g, 'Equilibre'); a, b = g.evaluate('M => [30, 144].map(f => { const R = M.Equilibre.cree(() => {}, () => {}); R.lance(M.Equilibre.ESSAIS[2]); for (let i = 0; i < 3 * f; i++) R.pas(1 / f); return R.H.filter(q => q.t < 2.95).map(q => q.th); })', M); self.assertEqual(a, b); self.assertGreater(len(a), 280)

    def test_telephone_regler_et_defiler_au_doigt(self):
        """Un doigt qui glisse de côté sur une barre règle le gain sans bouger la page ; un doigt qui monte fait défiler la page."""
        for e in self.ETAPES:
            g = self.ouvre('tel', e); s = g.locator('.gain input[type=range]').first; doigt = g.context.new_cdp_session(g)
            def glisse(dx, dy):
                s.evaluate("e => e.scrollIntoView({ block: 'center' })"); g.wait_for_timeout(80); b = s.bounding_box(); x, y = b['x'] + .3 * b['width'], b['y'] + b['height'] / 2; a = g.evaluate('scrollY'); doigt.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
                for i in range(1, 9): doigt.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + dx * i / 8, 'y': y + dy * i / 8}]}); self.image(g)
                doigt.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait_for_timeout(120); return g.evaluate('scrollY') - a
            self.assertLess(abs(glisse(130, 4)), 2, e); self.assertGreater(float(s.input_value()) / float(s.get_attribute('max')), .5, e); self.assertGreater(abs(glisse(3, 160)), 60, e); self.assertEqual(g.erreurs, []); g.context.close()


if __name__ == '__main__':
    unittest.main()
