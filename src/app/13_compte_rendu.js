// =====================================================================
// 13 sexies. Compte rendu de l'élève, postes réussis avec l'exemple, « Nouvel élève »
// =====================================================================
// Trace des calculs à la main (MSN, 07_lecons.js) : ce que le compte rendu montre
TESTS_ECRAN.push(add => {
  const rendre = memPhoto(), R = byId.r2, k = MISSIONS.r2.findIndex(m => m.id === 'mgd'), S = { MS: { ...MS.r2 }, F: new Set(MSF.r2), REP: { ...MSR.r2 }, N: memCopie(MSN.r2), mode: R.mode, q: R.q.slice(), qv: R.qv }, vu = [];
  try {
    MSN.r2 = {}; msGoto(R, k); const v = memCopie(MS.r2.tir), juste = R2.fk([v.a, v.b]).op.slice(0, 2).map(x => fr(x, 1)), lit = () => JSON.stringify(MSN.r2.mgd);
    msCalcul(R, ['12', '']); vu.push(lit() === undefined); msCalcul(R, ['1', '2']); vu.push(MSN.r2.mgd.n === 2 && !MSN.r2.mgd.ok && MSN.r2.mgd.r.join() === '1,2');
    MS.r2.help = true; msCalcul(R, juste); const bon = lit(); vu.push(MSN.r2.mgd.ok && MSN.r2.mgd.a === 2 && MSN.r2.mgd.n === 3 && JSON.stringify(MSN.r2.mgd.v) === JSON.stringify(v) && MSN.r2.mgd.r.join() === juste.join());
    msGoto(R, k); msCalcul(R, ['1', '2']); vu.push(lit() === bon);
    vu.push(JSON.stringify(MEM_CALCULS.net({ r2: { mgd: { v: {}, r: ['1'], n: 1 }, cible: 5, limite: { r: 'x', n: 1 } }, r3: 'x' })) === '{"r2":{"mgd":{"v":{},"r":["1"],"n":1}}}');
  } finally { MSF.r2 = S.F; MSR.r2 = S.REP; MSN.r2 = S.N; Object.assign(MS.r2, { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }, S.MS); R.mode = S.mode; R.q = S.q; R.qv = S.qv; rendre(); buildPanel(cur); refresh(); }
  add('Leçons : chaque calcul garde ses valeurs, les réponses, les essais et l’aide ; un calcul juste n’est pas remplacé par un faux', vu.length === 5 && vu.every(Boolean), vu.map(b => b ? '✓' : '✗').join(' '));
});
