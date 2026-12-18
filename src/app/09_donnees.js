// ===== Données binaires : modèles 3D et décor (2026-12-09) =====
// Une seule couche d'accès aux octets, asynchrone, pour les deux livraisons construites depuis src/ par outils/construire.py :
//  - fichier autonome (atelier_autonome.html, s'ouvre en double-clic) : les octets sont embarqués en base64 dans la page
//    (window.DONNEES_B64) et lus par fetch d'une URL data: ; tout est là dès le départ ;
//  - site (dist/index.html, GitHub Pages ou python -m http.server) : fichiers à côté de la page (modeles/…, decor/…), en pleine
//    qualité, lus par fetch et gardés par le cache du navigateur.
// Sommaire window.DONNEES (écrit par construire.py) :
//   { livraison: 'autonome' | 'site',
//     fichiers: { nom: { niveau, genre: 'glb' | 'image' | 'decor', octets, url? (site), b64? (autonome), groupes?: ['modèle/groupe', …] } },
//     decor: { fichier: nom, entete: { … }, base } }        // en-tête du pack DCR1 du décor, lu dès la construction des ateliers
// Niveaux : « atelier » est attendu avant la construction de la scène (robots, et organes visibles du 2R et du Delta) ; « interieur »
// (pièces que seuls l'écorché et l'inspecteur montrent) est lu à la demande, à la première ouverture de l'un ou de l'autre, puis les
// robots qui l'attendaient sont reconstruits (rebuildBody). Le fichier autonome n'a que le niveau « atelier » : rien n'y change.
const DONNEES = window.DONNEES || { livraison: 'autonome', fichiers: {}, decor: null };
const DON = { niv: {}, pret: {}, tampons: [], images: new Map(), recu: {}, suivi: null, att: null };
const donUrl = nom => new URL(DONNEES.fichiers[nom].url, location.href).href;
// Octets d'un fichier du sommaire (ArrayBuffer). Autonome : la chaîne base64 est libérée une fois décodée (elle n'est lue qu'une fois).
function donnee(nom) {
  const f = DONNEES.fichiers[nom];
  if (!f) return Promise.reject(new Error('donnée absente du sommaire : ' + nom));
  const B = window.DONNEES_B64 || {};
  if (f.b64 !== undefined) {
    // Bloc inerte <script type="application/octet-stream" id="don-…"> à la fin de la page (construire.py, directive @octets) : le navigateur ne
    // l'analyse pas, et le script démarre avant qu'il soit lu. On attend donc la fin de la page. Décodage direct (Uint8Array.fromBase64 : quelques
    // millisecondes pour 35 Mo) ou, sur un navigateur plus ancien, par une URL data:. Le bloc est retiré une fois lu.
    const page = document.readyState === 'loading' ? new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true })) : Promise.resolve();
    return page.then(() => {
      const el = document.getElementById('don-' + f.b64), s = el ? el.textContent : B[f.b64];
      if (s === undefined) throw new Error('données embarquées absentes : ' + nom);
      if (el) el.remove(); else delete B[f.b64];
      return typeof Uint8Array.fromBase64 === 'function' ? Uint8Array.fromBase64(s).buffer : fetch('data:application/octet-stream;base64,' + s).then(r => r.arrayBuffer());
    }).then(b => { DON.recu[nom] = b.byteLength; donSuivi(); return b; });
  }
  return donLire(donUrl(nom), n => { DON.recu[nom] = n; donSuivi(); });
}
// fetch avec avancement (octets reçus, après décompression du transport : comparables aux octets du sommaire)
async function donLire(url, prog) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} : HTTP ${r.status}`);
  if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); prog(b.byteLength); return b; }
  const rd = r.body.getReader(), L = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; prog(n); }
  const u8 = new Uint8Array(n); let o = 0; L.forEach(m => { u8.set(m, o); o += m.length; });
  return u8.buffer;
}
const donNoms = niv => Object.keys(DONNEES.fichiers).filter(k => DONNEES.fichiers[k].niveau === niv);
// Tous les fichiers d'un niveau : les GLB attendent dans DON.tampons que glbInit les lise (il faut T.caps, posé par init3D), les
// cartes cuites sont gardées en octets (glbTex les décode quand un matériau les demande). Une seule lecture par niveau.
function donneesNiveau(niv) {
  if (DON.niv[niv]) return DON.niv[niv];
  const noms = donNoms(niv);
  DON.niv[niv] = Promise.all(noms.map(k => donnee(k).then(b => [k, b]))).then(L => {
    L.forEach(([k, b]) => { const f = DONNEES.fichiers[k]; if (f.genre === 'glb') DON.tampons.push({ b, f, nom: k }); else if (f.genre === 'image') DON.images.set(f.url ? donUrl(k) : k, b); });
    DON.pret[niv] = true; DON.att = null;
  });
  return DON.niv[niv];
}
// Un groupe de modèle (« hd/detail ») absent pour l'instant mais promis par un fichier pas encore lu : la pièce sera là après
// donneesInterieur (le robot qui l'a demandé est alors reconstruit)
function donAttendu(cle) {
  if (!DON.att) {
    DON.att = new Set();
    Object.values(DONNEES.fichiers).forEach(f => { if (f.genre === 'glb' && !DON.pret[f.niveau] && f.groupes) f.groupes.forEach(g => DON.att.add(g)); });
  }
  return DON.att.has(cle);
}

// ---------- Avancement : écran de chargement (site), puis pastille discrète pour les lectures à la demande ----------
function donSuivi(force) {
  const s = DON.suivi; if (!s) return;
  const now = performance.now();
  if (!force && now - s.t < 50) return;
  s.t = now;
  const tot = s.tot, n = s.noms.reduce((t, k) => t + (DON.recu[k] || 0), 0);
  const f = tot ? Math.min(1, n / tot) : 0, el = document.getElementById('charge');
  if (!el || el.hidden) return;
  document.getElementById('charge-u').style.width = (100 * f).toFixed(1) + '%';
  document.getElementById('charge-n').textContent = `${(n / 1e6).toFixed(1).replace('.', ',')} / ${(tot / 1e6).toFixed(1).replace('.', ',')} Mo`;
}
function donMontrer(texte, depart, noms) {
  const tot = noms.reduce((t, k) => t + (DONNEES.fichiers[k].octets || 0), 0);
  DON.suivi = { noms, tot, t: -1e9 };
  const el = document.getElementById('charge'); if (!el) return;
  document.getElementById('charge-t').textContent = texte; el.classList.toggle('depart', !!depart); el.hidden = false; donSuivi(true);
}
function donCacher() { DON.suivi = null; const el = document.getElementById('charge'); if (el) el.hidden = true; }

// Démarrage : le niveau « atelier » (et, pour les tests intégrés, tout le reste : ils parcourent l'écorché et l'inspecteur)
function donneesDemarrer() {
  const tests = new URLSearchParams(location.search).has('test'), niv = ['atelier'].concat(tests ? ['interieur'] : []);
  const noms = niv.flatMap(donNoms), site = noms.some(k => DONNEES.fichiers[k].url);
  if (site) donMontrer('Chargement des modèles 3D', true, noms);
  return Promise.all(niv.map(donneesNiveau)).finally(donCacher);
}
// Niveau « interieur », à la demande (écorché, inspecteur) : une fois lu, les robots construits sans lui sont reconstruits.
// fait : rappelé quand tout est prêt (tout de suite si c'est déjà le cas).
function donneesInterieur(fait) {
  if (DON.pret.interieur || !donNoms('interieur').length) { DON.pret.interieur = true; if (fait) fait(); return; }
  const premier = !DON.niv.interieur;
  if (premier) donMontrer('Chargement des organes internes', false, donNoms('interieur'));
  donneesNiveau('interieur').then(() => {
    if (premier) { donCacher(); glbInit(); if (T.ok) ROBOTS.forEach(R => { if (R.incomplet) rebuildBody(R); }); chauffeAtelier(); }      // organes lus : leurs programmes d'ombrage partent en compilation parallèle (09_chauffe.js)
    if (fait) fait();
  }, e => { donCacher(); console.error('Organes internes illisibles', e); });
}
