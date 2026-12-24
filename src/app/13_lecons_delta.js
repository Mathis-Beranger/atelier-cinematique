// =====================================================================
// 6 quinquies d. Parcours du Delta : contrôles (?test)
// =====================================================================
// Les leçons sont dans 07_lecons.js (MISSIONS.delta). Ici, on les joue par les boutons et les curseurs de l'écran, comme un élève, et on refait leurs calculs autrement :
// par les longueurs du bras et de l'avant-bras, pas par les formules du MGI de l'atelier.
TESTS_ECRAN.push(add => {
  const R = DELTA, L = MISSIONS.delta, remettre = selfTestEtat(), S = { e: UI.ecran, plie: LC.plie, agi: LC.agi, carte: UI.carte, ec: ecorche, sk: schema, prof: profile, ms: ROBOTS.map(o => ({ ...MS[o.id] })), fait: ROBOTS.map(o => new Set(MSF[o.id])), poses: R.poses, traces: R.traces,
    cle: ['atelier2-ms', 'atelier2-ms-fait', 'atelier2-ms-ordre'].map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } }) };
  const clic = s => { const b = document.querySelector(s); if (b) b.click(); return !!b; };
  const regle = (pan, i, v) => { const c = qsa(pan + ' .regle2')[i]; c.value = v; ['input', 'change'].forEach(t => c.dispatchEvent(new Event(t, { bubbles: true }))); };
  const ouvre = id => { msGoto(R, L.findIndex(m => m.id === id)); refresh(); return MS.delta; };
  const essai = m => { if (m.ask) { clic(`#lc-fiche .lc-opt[data-opt="${m.ask.ok}"]`); clic('#lc-essai'); } };
  const joue = () => { let c = playing ? playing.t0 : 0, k = 0; while (playing && k++ < 20000) { c += 20; stepPlay(c); } playing = null; refresh(); };
  const q = (...v) => v.forEach((x, i) => regle('#bc-q', i, x)), x = (i, v) => regle('#bc-x', i, v);
  // Coude (rayon depuis l'axe central, hauteur) d'un bras à l'angle t, et longueur de l'avant-bras jusqu'à l'attache (50, z)
  const coude = t => [200 + 300 * Math.cos(t * DEG), -300 * Math.sin(t * DEG)], barre = (t, z) => { const [r, h] = coude(t); return Math.hypot(r - 50, h - z); };
  const GESTES = {
    plateforme: () => q(50, 10, 45), cycle: () => ['trap', 'tri'].forEach(p => { clic(`#panel [data-prof="${p}"]`); clic('#trCy'); joue(); }), masse: () => { clic('#ecbtn'); q(50, 10, 45); clic('#rbbtn'); },
    mgi: () => { x(1, 200); x(1, -200); }, 'mgi-bras': st => { const f = $('lc-num'), b = dlBras(st.tir.z); [b.D, b.dehors, b.dedans].forEach((v, i) => { f.elements['f' + i].value = fr(v, 1); }); f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); },
    mgd: () => regle('#bc-q', 0, 90), volume: () => { clic('#wsbtn'); x(2, -950); x(2, -400); x(0, -500); }, 'bras-tendu': () => { clic('#ellbtn'); x(2, -932); }, 'avant-bras': () => q(90, 90, 90),
  };
  try {
    selectRobot('delta'); if (R.wk) wkClose(R); ecranSet('lecons'); MSF.delta.clear();
    // 1. Tout le parcours, dans l'ordre, par les boutons
    { const ko = [], longs = L.filter(m => m.t.length > 26).map(m => m.t); msGoto(R, 0); refresh();
      L.forEach((m, k) => {
        const st = MS.delta; if (st.i !== k) { ko.push(m.id + ' : pas ouverte'); return; }
        essai(m); const tot = st.done; GESTES[m.id](st); refresh();
        const t = $('lc-fiche').textContent; if (tot || !st.done || !MSF.delta.has(k) || /undefined|NaN|null/.test(t)) ko.push(m.id + (tot ? ' : validée sans geste' : ' : pas validée'));
        if (!clic('#lc-suiv')) clic('#lc-passer');
      });
      add('Delta : parcours complet, chaque leçon validée par son geste', !ko.length && !longs.length && L[0].id === 'plateforme' && L[1].id === 'cycle' && /Parcours terminé/.test($('lc-fiche').textContent), ko.concat(longs).join(' ; ') || L.length + ' leçons'); }
    // 2. Calcul à la main : les 21 hauteurs que la leçon peut tirer. Les deux coudes ferment le bras, le robot prend le coude dehors, l'autre est au-delà de la butée et de l'axe central
    { const m = L.find(o => o.id === 'mgi-bras'), Z = new Set(), ko = []; let e = 0;
      for (let k = 0; k < 400; k++) Z.add(m.tire().z);
      [...Z].forEach(z => {
        const st = ouvre('mgi-bras'); essai(m); st.tir = { z }; const b = dlBras(z), a = v => Math.round(v * 10) / 10; e = Math.max(e, Math.abs(barre(b.dehors, z) - 650), Math.abs(barre(b.dedans, z) - 650));
        // l'élève arrondit chaque étape à 0,1
        const D = a(Math.hypot(150, z)), phi = a(180 - Math.atan(-z / 150) / DEG), be = a(Math.acos((90000 + D * D - 422500) / (600 * D)) / DEG);
        msCalcul(R, [D, phi - be, phi + be].map(v => fr(v, 1))); refresh();
        if (!st.done || R.err || R.q.some(v => Math.abs(v - b.dehors) > 1e-6) || !(b.dedans > R.joints[0].max && b.dedans < 180 && coude(b.dedans)[0] < 0)) ko.push(z);
      });
      add('Delta : un bras à la main, chaque tirage est juste et atteint', Z.size === 21 && Math.min(...Z) === -850 && Math.max(...Z) === -650 && e < 1e-9 && !ko.length, ko.length ? 'faux pour Z = ' + ko.join(', ') : `${Z.size} hauteurs, écart ${e.toExponential(1)} mm`); }
    // 3. Nombres écrits dans les leçons : angles en Y = ± 200, degrés par mm au départ et à Z = −932, pente des avant-bras, refus de l'indice, 6° et 120°
    { const lit = (id, geste) => { const st = ouvre(id); essai(L.find(o => o.id === id)); geste(); refresh(); return st; }, d = (a, b, t) => Math.abs(a - b) < t, ko = [], dit = (id, ...v) => { const t = L.find(o => o.id === id).learn; v.forEach(x => { if (!t.includes(x)) ko.push(`${id} : ${x} absent du texte`); }); };
      const s = lit('mgi', () => { x(1, 200); x(1, -200); }).seen; if (!s[0] || !s[1] || ![36.1, 13.7, 55].every((v, i) => d(s[0].q[i], v, 0.06)) || !d(s[0].q[0], s[1].q[0], 1e-9) || !d(s[0].q[1], s[1].q[2], 1e-9)) ko.push('Y = ± 200'); else dit('mgi', ...s[0].q.map(v => fr(v, 1) + '°'));
      const dz = t => { const h = 1e-4, zt = u => -300 * Math.sin(u * DEG) - Math.sqrt(650 ** 2 - (coude(u)[0] - 50) ** 2); return -2 * h / (zt(t + h) - zt(t - h)); }, pente = t => Math.asin((coude(t)[0] - 50) / 650) / DEG;      // sans jacobienne : hauteur de la plateforme quand les trois bras tournent ensemble
      [[30, 0.15, 39], [dlBras(-932).dehors, 0.77, 13.5], [90, 0.805, 13]].forEach(([t, n, p]) => { poserQ(R, [t, t, t]); if (!d(dz(t), n, 0.006) || !d(dlTour(R), dz(t), 1e-5) || !d(pente(t), p, 0.5) || dlPentes(R).some(v => !d(v, pente(t), 1e-6))) ko.push(`trois bras à ${fr(t, 1)}°`); if (t < 90) dit('bras-tendu', fr(dz(t), 2) + '°'); });
      dit('bras-tendu', R.joints[0].max + '°', '6° de l’alignement'); dit('avant-bras', R.joints[0].max + '°', '120°');
      const cx = coude(95); if (!d(Math.atan2(R.fk([95, 95, 95]).op[2] - cx[1], 50 - cx[0]) / DEG + 180, 180 - 101, 0.1)) ko.push('6° de l’alignement'); if (!d(coude(120)[0], 50, 1e-9)) ko.push('120°');
      const vu = [[[2, -950]], [[2, -400], [0, 200]], [[2, -400], [0, -500]]].map(g => { ouvre('volume'); essai(L.find(o => o.id === 'volume')); clic('#wsbtn'); g.forEach(([i, v]) => x(i, v)); refresh(); return MS.delta.seen.findIndex(Boolean); }); if (vu.join() !== '1,0,2') ko.push('refus : ' + vu.join());
      add('Delta : les nombres écrits dans les leçons sont ceux du robot', !ko.length, ko.join(' ; ') || 'Y = ± 200, 0,15 et 0,77° par mm, 6°, 120°, trois refus'); }
    // 4. Cotes changées au pupitre : la leçon rend au robot celles qu'elle cite
    { applyParams(R, { ...R.origin, Lb: 600 }); PD.frame = 'outil'; const av = R.Lb; ouvre('mgi'); add('Delta : une leçon qui cite les cotes les remet, et X Y Z dans la base', av === 600 && repNom(R) === 'base' && R.sameParams(R.getParams(), R.origin) && R.q.every((v, i) => v === R.q0[i]) && R.poses.length === 2, `Lb = ${av}, puis ${R.Lb}`); }
  } finally {
    playing = null; showWS = false; ellSet(false); profile = S.prof; ecorche = S.ec; schema = S.sk; aspectSync(); R.poses = S.poses; R.traces = S.traces; R.msg = null; LC.plie = S.plie; LC.agi = S.agi; UI.carte = S.carte;
    ROBOTS.forEach((o, i) => { Object.assign(MS[o.id], { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }, S.ms[i]); MSF[o.id] = S.fait[i]; });
    ['atelier2-ms', 'atelier2-ms-fait', 'atelier2-ms-ordre'].forEach((k, i) => { try { if (S.cle[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, S.cle[i]); } catch (e) {} });
    remettre(); ecranSet(S.e); refresh();
  }
});
