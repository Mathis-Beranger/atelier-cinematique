// ---------- Image photographique, 2 / 5 : programmes de la carte graphique (GLSL ES 3.00) ----------
// Lancer de rayons par passes (« wavefront » : S. Laine, T. Karras, T. Aila, « Megakernels considered harmful », High Performance Graphics, 2013). Une tuile de l'image
// avance d'un rebond à la fois : GEN (rayon de l'objectif), puis TRACE (première surface), MATIERE (réflexion, éclairage direct, rayon suivant), OMBRE (la source
// est-elle visible ?), et ainsi de suite. Chaque passe est un dessin court : la page garde la main entre deux, et chaque programme reste assez petit pour compiler vite.
// Chaque programme n'écrit que dans une seule texture : sous Windows, un navigateur compile à l'avance, en tâche de fond, la version à une cible ; un programme à plusieurs cibles
// est recompilé au premier dessin, et fige la page (mesuré : 3,8 s pour MATIERE à huit cibles). MATIERE est donc un même texte en quatre programmes : ECLAT, SUITE, POIDS, SOURCE.
// État d'un chemin, dans deux textures d'entiers de la taille d'une tuile. uP = origine (x, y, z) et direction (octaèdre, 1re coordonnée) ; uQ = direction (2de coordonnée),
// débit (trois demi-flottants), largeur du cône, rugosité du chemin, racine de la densité de probabilité, normale de départ, bit 28 : chemin vivant.
// Unités : millimètres, radiances relatives (l'exposition est posée au développement, passe VUE).
const PH_COMMUN = String.raw`#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D; precision highp sampler2DArray;
#define PI 3.14159265359
#define LARG 4096
#define SOL 0xFFFFFu
ivec2 lig(int i) { return ivec2(i & (LARG - 1), i >> 12); }
uint pcg(uint v) { uint s = v * 747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float u01(uint h) { return float(h >> 8u) * 5.9604644775390625e-8; }
// Suite de Sobol en deux dimensions, brouillée à la façon d'Owen par hachage (B. Burley, « Practical hash-based Owen scrambling », JCGT 9(4), 2020)
uint renv(uint x) { x = (x << 16u) | (x >> 16u); x = ((x & 0x00FF00FFu) << 8u) | ((x & 0xFF00FF00u) >> 8u); x = ((x & 0x0F0F0F0Fu) << 4u) | ((x & 0xF0F0F0F0u) >> 4u);
  x = ((x & 0x33333333u) << 2u) | ((x & 0xCCCCCCCCu) >> 2u); return ((x & 0x55555555u) << 1u) | ((x & 0xAAAAAAAAu) >> 1u); }
uint owen(uint x, uint g) { x = renv(x); x ^= x * 0x3d20adeau; x += g; x *= (g >> 16u) | 1u; x ^= x * 0x05526c56u; x ^= x * 0x53a22864u; return renv(x); }
vec2 sobol(uint i, uint g) {
  i = owen(i, g); uint y = 0u, v = 1u << 31u;
  for (int k = 0; k < 12; k++) { if (((i >> uint(k)) & 1u) != 0u) y ^= v; v ^= v >> 1u; }
  return vec2(u01(owen(renv(i), pcg(g ^ 0xA511E9B3u))), u01(owen(y, pcg(g ^ 0x63D83595u))));
}
vec3 ortho(vec3 n) { return normalize(abs(n.z) < 0.9 ? cross(vec3(0, 0, 1), n) : cross(vec3(1, 0, 0), n)); }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// Direction sur un octaèdre déplié (Z. Cigolle et al., « A survey of efficient representations for independent unit vectors », JCGT 3(2), 2014)
vec2 octe(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); return n.z < 0.0 ? (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0) : n.xy; }
vec3 deocte(vec2 e) { vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); return normalize(n); }
#define VIVANT (1u << 28)
// Première paroi transparente (VERRE) : son reflet ne fait que 4 % de la lumière, mais celui d'une boîte à lumière y est cent fois plus clair que le reste. Il est tiré quatre fois plus souvent, et pesé quatre
// fois moins (tirage préférentiel) : le même résultat, sans grain. La part t de la paroi voyage dans les cinq derniers bits de y et de z de l'origine (quelques microns)
float tirage(float t) { return max(t, min(4.0 * t, 0.25)); }
uvec4 suite(vec3 o, vec3 d) { return uvec4(floatBitsToUint(o), floatBitsToUint(octe(d).x)); }
uvec4 poids(vec3 d, vec3 W, float cone, float am, float p, int cn) {      // cône : treize pas par octave ; densité : sa racine, en demi-flottant
  return uvec4(floatBitsToUint(octe(d).y), packHalf2x16(W.rg), packHalf2x16(vec2(W.b, 0.0)) | uint(clamp(13.0 * log2(1.0 + 64.0 * cone) + 0.5, 0.0, 255.0)) << 16 | uint(am * 255.0 + 0.5) << 24, packHalf2x16(vec2(min(sqrt(p), 6e4), 0.0)) | uint(cn) << 16 | VIVANT); }
`;
const PH_SOMMET = '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0), 0.0, 1.0); }';

// ----- GEN : un rayon par pixel, à travers une lentille mince (profondeur de champ), filtre gaussien d'un demi-pixel -----
const PH_GEN = sortie => PH_COMMUN + '#define SORTIE ' + sortie + String.raw`
uniform mat4 uInvP, uCam; uniform vec2 uTaille; uniform ivec2 uDec; uniform int uEch; uniform vec2 uLent; uniform float uCone;      // uLent : rayon de la pupille, distance de mise au point (mm)
layout(location = 0) out uvec4 oX;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy) + uDec; uint g = pcg(uint(px.x) + pcg(uint(px.y)));
  vec2 j = sobol(uint(uEch), g), l = sobol(uint(uEch), pcg(g + 1u));
  float r = 0.38 * sqrt(-2.0 * log(1.0 - 0.985 * j.x));
  vec2 p = (vec2(px) + 0.5 + r * vec2(cos(6.2831853 * j.y), sin(6.2831853 * j.y))) / uTaille * 2.0 - 1.0;
  vec4 v = uInvP * vec4(p, 0.0, 1.0); vec3 d = v.xyz / v.w; d /= -d.z;
  float a = sqrt(l.x) * uLent.x, t = 6.2831853 * l.y; vec3 o = vec3(a * cos(t), a * sin(t), 0.0); d = normalize(d * uLent.y - o);
  d = normalize(mat3(uCam) * d);
  #if SORTIE == 1
  oX = suite((uCam * vec4(o, 1.0)).xyz, d);
  #else
  oX = poids(d, vec3(1.0), uCone, 0.0, 0.0, 0);
  #endif
}`;

// Paroi transparente, vue sous l'angle c (cosinus) : x = part du rayon arrêtée, y = part de reflet dans cette part ; v → 1 : la pièce redevient opaque. Une paroi a deux faces : celle où le rayon entre
// le réfléchit (plastique d'indice 1,5 : 4 % de face, plus en rasant), celle où il sort (dos) l'absorbe selon la longueur du trajet dans la matière : presque rien de face, forte sur la tranche,
// comme sur un carter usiné dans du PMMA. Un reflet sur chaque face les superposait par quatre ou huit, et brouillait ce qu'on voit à travers
const PH_VOILE = 'vec2 voileVu(float v, float c, bool dos) { float m = 1.0 - c, F = dos ? 0.0 : 0.04 + 0.96 * m * m * m * m * m, v2 = v * v, a = 1.0 - exp(-((dos ? 0.045 : 0.002) + 0.2 * v2 / (1.0 - v2 * v2 * v2 * v2 + 1e-4)) * (1.0 / max(c, 0.09) - 0.55)), t = F + (1.0 - F) * a; return vec2(t, F / t); }\n';

// ----- Le plateau, calculé et non maillé : une plaque de granit aux arêtes chanfreinées, devant un fond de papier d'un seul tenant (sol, congé, mur). uRep : du monde au plateau (la
// plaque peut être posée contre un autre côté de l'objet, voir photoPlateau) ; uSol : hauteur du sol, 1 : plateau présent (0 : rien), rayon du congé, distance du mur ; uSolR : centre du
// sujet, direction du fond (cosinus, sinus) ; uDalle : centre et demi-côtés ; uDalleZ : dessus, épaisseur, chanfrein, casse des angles verticaux (mm) -----
const PH_PLATEAU = String.raw`
uniform mat3 uRep; uniform vec4 uSol, uSolR, uDalle, uDalleZ;
// Région convexe : le rayon en sort une seule fois
float cyclo(vec3 o, vec3 d) {
  float z = o.z - uSol.x, s = dot(o.xy - uSolR.xy, uSolR.zw), ds = dot(d.xy, uSolR.zw); if (z <= 0.0 || s >= uSol.w) return 1e30;
  float t = min(d.z < 0.0 ? -z / d.z : 1e30, ds > 0.0 ? (uSol.w - s) / ds : 1e30); if (t > 1e29) return t; float r = uSol.z, S = uSol.w - r; vec2 q = vec2(s + ds * t - S, z + d.z * t - r);
  if (q.x > 0.0 && q.y < 0.0) { vec2 a = vec2(s - S, z - r), b = vec2(ds, d.z); float A = dot(b, b), B = dot(a, b), D = B * B - A * (dot(a, a) - r * r); if (D >= 0.0) t = (-B + sqrt(D)) / A; }
  return t;
}
// Plaque : trois paires de faces et six paires de chanfreins ; entrée du rayon, ou 1e30
void paire(vec3 n, float k, vec3 o, vec3 d, inout vec2 t) { float s = dot(n, d), q = dot(n, o), i = 1.0 / (abs(s) < 1e-12 ? 1e-12 : s); vec2 u = vec2(-k - q, k - q) * i; t = vec2(max(t.x, min(u.x, u.y)), min(t.y, max(u.x, u.y))); }
float dalle(vec3 o, vec3 d) {
  vec3 h = vec3(uDalle.zw, 0.5 * uDalleZ.y); o -= vec3(uDalle.xy, uDalleZ.x - h.z); vec2 t = vec2(-1e30, 1e30);
  paire(vec3(1, 0, 0), h.x, o, d, t); paire(vec3(0, 1, 0), h.y, o, d, t); paire(vec3(0, 0, 1), h.z, o, d, t); if (t.x > t.y) return 1e30;
  float c = h.x + h.z - uDalleZ.z, e = h.y + h.z - uDalleZ.z, a = h.x + h.y - uDalleZ.w; paire(vec3(1, 0, 1), c, o, d, t); paire(vec3(-1, 0, 1), c, o, d, t); paire(vec3(0, 1, 1), e, o, d, t); paire(vec3(0, -1, 1), e, o, d, t); paire(vec3(1, 1, 0), a, o, d, t); paire(vec3(1, -1, 0), a, o, d, t);
  return t.x > 0.0 && t.x < t.y ? t.x : 1e30;
}
// Normale de la plaque au point p ; w : distance signée à sa surface
vec4 dalleN(vec3 p) {
  vec3 h = vec3(uDalle.zw, 0.5 * uDalleZ.y); p -= vec3(uDalle.xy, uDalleZ.x - h.z); vec3 s = vec3(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0, p.z < 0.0 ? -1.0 : 1.0), a = abs(p), f = a - h; const float q = 0.70710678;
  vec4 r = f.x > f.y && f.x > f.z ? vec4(s.x, 0, 0, f.x) : f.y > f.z ? vec4(0, s.y, 0, f.y) : vec4(0, 0, s.z, f.z);
  float x = (f.x + f.z + uDalleZ.z) * q, y = (f.y + f.z + uDalleZ.z) * q, z = (f.x + f.y + uDalleZ.w) * q; if (x > r.w) r = vec4(s.x * q, 0, s.z * q, x); if (y > r.w) r = vec4(0, s.y * q, s.z * q, y); if (z > r.w) r = vec4(s.x * q, s.y * q, 0, z); return r;
}`;

// ----- Parcours des arbres à deux étages. PH_OMBRE : une source est-elle cachée ? (tout obstacle suffit) ; sinon, la première surface -----
const PH_PARCOURS = PH_VOILE + String.raw`
uniform usampler2D uNoeuds, uAttrs; uniform sampler2D uTris, uInst, uMats; uniform sampler2DArray uTeintes, uTeintesG; uniform vec4 uPlans[10]; uniform int uGraine, uEch;
// Paroi translucide ou décalque vus de l'objectif : arrête-t-on ce rayon ? Tirage étagé d'un échantillon à l'autre (rangs mélangés et brouillés par paroi et par pixel) : dix fois moins de grain qu'au hasard pur
float etage(uint s) { return u01(owen(renv(owen(uint(uEch), s)), pcg(s ^ 0x9E3779B9u))); }
// Décalque, grille, tache : part de matière au point touché, lue dans la transparence de l'image
float ajour(int inst, int tri, vec2 w) {
  vec4 b = texelFetch(uInst, lig(inst * 8 + 3), 0), u = texelFetch(uInst, lig(inst * 8 + 4), 0); int m = 32 + int(b.z); vec4 M3 = texelFetch(uMats, ivec2(3, m), 0), M4 = texelFetch(uMats, ivec2(4, m), 0); uvec4 a = texelFetch(uAttrs, lig(tri * 2 + 1), 0);
  vec2 uv = u.xy + (unpackUnorm2x16(a.x) * (1.0 - w.x - w.y) + unpackUnorm2x16(a.y) * w.x + unpackUnorm2x16(a.z) * w.y) * u.zw; uv *= abs(M4.zw); if (M4.z < 0.0) uv = clamp(uv, 0.002, 0.998); float g = fract(M3.z) * 64.0, x = g > 0.5 ? textureLod(uTeintesG, vec3(uv, g - 1.0), 0.0).a : textureLod(uTeintes, vec3(uv, M3.z), 0.0).a; return M3.w > 0.0 ? step(M3.w, x) : x;
}
#define VIDE 0x7FFFFFFF
bool pDur = false;      // vrai : une paroi transparente arrête le rayon à coup sûr
#ifdef PH_OMBRE
bool parcours(vec3 O, vec3 D, float best, uint g, bool oeil) {
#else
uint pTri, pInst; vec2 pUV; bool pDos; float pTa; float pCreux; vec4 pPlan;
float parcours(vec3 O, vec3 D, float best, uint g, bool oeil) {
  pInst = SOL; pTri = 0u; pUV = vec2(0.0); pDos = false; pTa = 0.0; pCreux = 0.0; pPlan = vec4(0.0);
#endif
  int pile[44]; float pileT[44]; int sp = 0, sp0 = -1, cur = 0, nb = 0, tb = 0, inst = 0, fl = 0; vec3 o = O, d = D, inv = 1.0 / mix(d, vec3(1e-20), lessThan(abs(d), vec3(1e-20)));
  float ta = 0.0, tz = 1e30, biais = 0.0, voile = 1.0, creux = 0.0; vec4 plan = vec4(0.0);
  for (int it = 0; it < 900; it++) {
    if (cur == VIDE) {                                                     // rien de plus ici : on dépile
      if (sp == sp0) { sp0 = -1; nb = tb = 0; o = O; d = D; inv = 1.0 / mix(d, vec3(1e-20), lessThan(abs(d), vec3(1e-20))); ta = 0.0; tz = 1e30; }      // fin d'une pièce : retour à l'étage des pièces
      if (sp == 0) break;
      sp--; if (pileT[sp] <= best) cur = pile[sp];
      continue;
    }
    if (cur >= 0) {                                                        // nœud : quatre boîtes d'un coup
      int k = cur * 3; uvec4 a = texelFetch(uNoeuds, lig(k), 0), b = texelFetch(uNoeuds, lig(k + 1), 0), c = texelFetch(uNoeuds, lig(k + 2), 0);
      const uvec4 dec = uvec4(0u, 8u, 16u, 24u); uint e = a.w;
      vec3 s = uintBitsToFloat((uvec3(e, e >> 6u, e >> 12u) & 63u) + 95u << 23u) * inv, q0 = uintBitsToFloat(a.xyz), p = (q0 - o) * inv, er = (abs(q0) + abs(o)) * 2.4e-7 * abs(inv) + abs(s) * 1e-4;      // er : arrondi du calcul en simple précision (face plane parallèle à un axe : boîte sans épaisseur)
      vec4 x0 = vec4((uvec4(b.x) >> dec) & 255u) * s.x + p.x, y0 = vec4((uvec4(b.y) >> dec) & 255u) * s.y + p.y, z0 = vec4((uvec4(b.z) >> dec) & 255u) * s.z + p.z;
      vec4 x1 = vec4((uvec4(b.w) >> dec) & 255u) * s.x + p.x, y1 = vec4((uvec4(c.x) >> dec) & 255u) * s.y + p.y, z1 = vec4((uvec4(c.y) >> dec) & 255u) * s.z + p.z;
      vec4 t0 = max(max(min(x0, x1) - er.x, min(y0, y1) - er.y), max(min(z0, z1) - er.z, ta)), t1 = min(min(max(x0, x1) + er.x, max(y0, y1) + er.y), min(max(z0, z1) + er.z, min(best, tz)));
      uvec4 m = (uvec4(e) >> uvec4(18u, 21u, 24u, 27u)) & 7u, n = uvec4(equal(m, uvec4(1u))), q = uvec4(greaterThan(m, uvec4(1u))) * (m - 1u);
      ivec4 pn = ivec4(0u, n.x, n.x + n.y, n.x + n.y + n.z) + int(c.z) + nb, pf = ivec4(0u, q.x, q.x + q.y, q.x + q.y + q.z) + int(c.w) + tb;
      bvec4 vu = lessThanEqual(t0, t1);
      vec4 T = vec4(m.x != 0u && vu.x ? t0.x : 1e30, m.y != 0u && vu.y ? t0.y : 1e30, m.z != 0u && vu.z ? t0.z : 1e30, m.w != 0u && vu.w ? t0.w : 1e30);
      ivec4 C = ivec4(m.x == 1u ? pn.x : ~((pf.x << 3) | int(q.x)), m.y == 1u ? pn.y : ~((pf.y << 3) | int(q.y)), m.z == 1u ? pn.z : ~((pf.z << 3) | int(q.z)), m.w == 1u ? pn.w : ~((pf.w << 3) | int(q.w)));
      if (T.x > T.y) { T.xy = T.yx; C.xy = C.yx; } if (T.z > T.w) { T.zw = T.wz; C.zw = C.wz; } if (T.x > T.z) { T.xz = T.zx; C.xz = C.zx; } if (T.y > T.w) { T.yw = T.wy; C.yw = C.wy; } if (T.y > T.z) { T.yz = T.zy; C.yz = C.zy; }
      if (sp < 41) { if (T.w < 1e29) { pile[sp] = C.w; pileT[sp++] = T.w; } if (T.z < 1e29) { pile[sp] = C.z; pileT[sp++] = T.z; } if (T.y < 1e29) { pile[sp] = C.y; pileT[sp++] = T.y; } }
      cur = T.x < 1e29 ? C.x : VIDE;
      continue;
    }
    int f = ~cur, n = f & 7, i = f >> 3; cur = VIDE;
    if (sp0 < 0) {                                                         // feuille de l'étage des pièces : on entre dans une pièce, dans son repère
      if (n > 1) { pile[sp] = ~(((i + 1) << 3) | (n - 1)); pileT[sp++] = 0.0; }
      int k = i * 8; vec4 m0 = texelFetch(uInst, lig(k), 0), m1 = texelFetch(uInst, lig(k + 1), 0), m2 = texelFetch(uInst, lig(k + 2), 0), b = texelFetch(uInst, lig(k + 3), 0), v = texelFetch(uInst, lig(k + 5), 0);
      fl = int(b.w);
      #ifdef PH_OMBRE
      if ((fl & 32) != 0) continue;                                        // pièce qui ne porte pas d'ombre
      #endif
      ta = 0.0; tz = 1e30; int pl = int(v.y);
      if (pl >= 0) {                                                       // pièce coupée : le rayon n'y vit que du côté gardé du plan
        plan = uPlans[pl]; float s0 = dot(plan.xyz, O) + plan.w, sd = dot(plan.xyz, D);
        if (s0 < 0.0) { if (sd <= 1e-9) continue; ta = -s0 / sd; } else if (sd < -1e-9) tz = -s0 / sd;
        if (ta > best) continue;
      }
      inst = i; voile = v.x; biais = v.z; creux = v.w; nb = int(b.x); tb = int(b.y); sp0 = sp;
      o = vec3(dot(m0, vec4(O, 1.0)), dot(m1, vec4(O, 1.0)), dot(m2, vec4(O, 1.0))); d = vec3(dot(m0.xyz, D), dot(m1.xyz, D), dot(m2.xyz, D));
      inv = 1.0 / mix(d, vec3(1e-20), lessThan(abs(d), vec3(1e-20))); cur = nb;
      continue;
    }
    for (int j = i; j < i + n; j++) {                                      // triangles (T. Möller, B. Trumbore, Journal of Graphics Tools 2(1), 1997)
      vec4 v = texelFetch(uTris, lig(j * 3), 0); vec3 e1 = texelFetch(uTris, lig(j * 3 + 1), 0).xyz, e2 = texelFetch(uTris, lig(j * 3 + 2), 0).xyz;
      vec3 p = cross(d, e2); float det = dot(e1, p); if (det == 0.0) continue; float id = 1.0 / det;
      vec3 s = o - v.xyz, q = cross(s, e1); float u = dot(s, p) * id, w = dot(d, q) * id, t = dot(e2, q) * id;
      if (u < 0.0 || w < 0.0 || u + w > 1.0 || t < ta || t > tz || t - biais >= best || t <= 0.0) continue;
      if ((fl & 64) != 0) { if ((oeil ? etage(pcg(uint(inst) * 9781u + g)) : u01(pcg(uint(j) * 73u + uint(inst) * 9781u + g))) >= ajour(inst, j, vec2(u, w)) * voile) continue; }
      else if (voile < 0.999 && !pDur) {                                   // carter voilé : une coque de plastique transparent. Vu de l'objectif, il renvoie un reflet et sa tranche se teinte ; il laisse passer la lumière qui éclaire le mécanisme
        vec3 ng = cross(e1, e2); float al = voileVu(voile, abs(dot(ng, d)) / (length(ng) * length(d)), (det < 0.0) != ((fl & 1) != 0)).x;      // la même loi pour la lumière : l'ombre d'un plexiglas est claire, avec un bord plus sombre
        if ((oeil ? etage(pcg(uint(j) * 73u + uint(inst) * 9781u + g)) : u01(pcg(uint(j) * 73u + uint(inst) * 9781u + g))) > al) continue;
      }
      #ifdef PH_OMBRE
      return true;
      #else
      best = max(t - biais, 0.0); pTri = uint(j); pInst = uint(inst); pUV = vec2(u, w); pDos = (det < 0.0) != ((fl & 1) != 0); pTa = ta; pCreux = creux; pPlan = plan;
      #endif
    }
  }
  #ifdef PH_OMBRE
  return false;
  #else
  return best;
  #endif
}`;

// ----- TRACE : première surface le long du rayon ; H = [distance (bits), barycentriques, triangle, pièce et drapeaux : 1 << 20 vue de dos, 1 << 21 section de coupe] -----
const PH_TRACE = PH_COMMUN + PH_PARCOURS + PH_PLATEAU + String.raw`
uniform usampler2D uP, uQ; uniform int uRebond; layout(location = 0) out uvec4 oH;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); uvec4 q = texelFetch(uQ, px, 0); if ((q.w & VIVANT) == 0u) { oH = uvec4(0u); return; }
  uvec4 q0 = texelFetch(uP, px, 0); vec3 a = uintBitsToFloat(q0.xyz), d = deocte(uintBitsToFloat(uvec2(q0.w, q.x))), a2 = uRep * a, d2 = uRep * d; float t0 = uSol.y > 0.0 ? min(cyclo(a2, d2), dalle(a2, d2)) : 1e30;
  bool oeil = uRebond == 0; pDur = oeil && (q0.x & 1u) == 1u; float t = parcours(a, d, t0, pcg(uint(px.x) + pcg(uint(px.y) + pcg(oeil ? 5u : uint(uGraine)))), oeil);      // premier rebond : VERRE a pu décider que la paroi arrête ce rayon
  uint f = pInst; if (pDos) f |= 1u << 20u;
  if (pInst != SOL && pDos && pTa > 0.0) {                                 // le rayon a traversé le plan de coupe à l'intérieur d'un solide : c'est la section qu'on voit
    float s = dot(pPlan.xyz, a + d * t) + pPlan.w; if (pCreux == 0.0 || s < pCreux) { t = pTa; f |= 1u << 21u; } }
  oH = uvec4(floatBitsToUint(t), packUnorm2x16(pUV), pTri, f);
}`;

// ----- VERRE : la première paroi transparente devant l'objectif a une épaisseur. Le rayon s'y réfléchit (bit de poids faible de l'origine : TRACE s'arrête sur elle), ou la traverse : réfracté en
// entrant et en sortant, il ressort parallèle à lui-même, décalé de e · sin θ · (1 − cos θ / √(n² − sin² θ)) vers l'intérieur (lame à faces parallèles : M. Born, E. Wolf, « Principles of Optics »).
// Les pièces vues à travers un bord s'y brisent, comme derrière une vraie paroi ; les parois suivantes ne dévient plus le rayon. Passe jouée seulement s'il y a des parois transparentes -----
const PH_VERRE = PH_COMMUN + PH_PARCOURS + String.raw`
uniform usampler2D uP, uQ; uniform float uParoi; layout(location = 0) out uvec4 oX;      // uParoi : épaisseur (mm)
uvec4 avec(uvec4 x, uint q) { return uvec4(x.x, x.y & ~31u | q & 31u, x.z & ~31u | q >> 5u, x.w); }
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); oX = avec(texelFetch(uP, px, 0), 0u); oX.x &= ~1u; uvec4 q = texelFetch(uQ, px, 0); if ((q.w & VIVANT) == 0u) return;
  vec3 o = uintBitsToFloat(oX.xyz), d = deocte(uintBitsToFloat(uvec2(oX.w, q.x))); uint g = pcg(uint(px.x) + pcg(uint(px.y) + pcg(5u))); pDur = true; float t = parcours(o, d, 1e30, g, true); if (pInst == SOL) return;
  int k = int(pInst) * 8; vec4 b = texelFetch(uInst, lig(k + 3), 0), v = texelFetch(uInst, lig(k + 5), 0); if (v.x >= 0.999 || (int(b.w) & 64) != 0 || pDos && pTa > 0.0) return;
  uvec4 a = texelFetch(uAttrs, lig(int(pTri) * 2), 0); vec3 n = (deocte(unpackSnorm2x16(a.x)) * (1.0 - pUV.x - pUV.y) + deocte(unpackSnorm2x16(a.y)) * pUV.x + deocte(unpackSnorm2x16(a.z)) * pUV.y);
  n = normalize(texelFetch(uInst, lig(k), 0).xyz * n.x + texelFetch(uInst, lig(k + 1), 0).xyz * n.y + texelFetch(uInst, lig(k + 2), 0).xyz * n.z); float c = dot(n, d); if (c > 0.0) n = -n; c = clamp(abs(c), 0.02, 1.0);
  float tv = voileVu(v.x, c, pDos).x; uint qv = uint(sqrt(clamp(tv, 0.0, 1.0)) * 1023.0 + 0.5); tv = float(qv) / 1023.0; tv *= tv;
  if (etage(pcg(pInst * 9781u + g)) <= tirage(tv)) { oX.x |= 1u; oX = avec(oX, qv); return; }
  float s2 = 1.0 - c * c; vec3 w = -n - d * c; float l = length(w); o += d * (t + 0.01); if (l > 1e-4) o += w * (uParoi * sqrt(s2) * (1.0 - c / sqrt(2.25 - s2)) / l); oX = avec(uvec4(floatBitsToUint(o), oX.w), qv); oX.x &= ~1u;
}`;

// ----- OMBRE : visibilité de la source visée par MATIERE ; ajoute aussi la lumière reçue directement (E) -----
const PH_OMBRE = PH_COMMUN + '#define PH_OMBRE\n' + PH_PARCOURS + PH_PLATEAU + String.raw`
uniform usampler2D uP, uS, uE; layout(location = 0) out vec4 oL;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); uvec4 s = texelFetch(uS, px, 0), e = texelFetch(uE, px, 0); vec3 L = vec3(unpackHalf2x16(e.x), unpackHalf2x16(e.y).x);
  vec3 o = uintBitsToFloat(texelFetch(uP, px, 0).xyz), d = deocte(unpackSnorm2x16(s.x)); float l = uintBitsToFloat(s.y);
  if (s.w != 0u && !(uSol.y > 0.0 && dalle(uRep * o, uRep * d) < l) && !parcours(o, d, l, pcg(uint(px.x) + pcg(uint(px.y) + pcg(uint(uGraine) + 77u))), false)) L += vec3(unpackHalf2x16(s.z), unpackHalf2x16(s.w).x);
  oL = vec4(L, 0.0);
}`;

// ----- MATIERE : que renvoie la surface touchée ? Quatre programmes : 0 ECLAT (lumière reçue de l'œil du chemin, normale et profondeur), 1 SUITE (rayon suivant),
// 2 POIDS (son débit), 3 SOURCE (source visée par OMBRE : direction, distance, apport), et 4 GUIDE (premier rebond : part de lumière que la surface renvoie, rugosité ; le lissage
// s'en sert pour garder le grain). Mêmes tirages dans tous : chacun ne garde que ce qui sert à sa sortie -----
// Réflexion : microfacettes GGX anisotropes, masquage de Smith corrélé (E. Heitz, « Understanding the masking-shadowing function », JCGT 3(2), 2014), directions tirées parmi les
// facettes visibles (J. Dupuy, A. Benyoub, « Sampling visible GGX normals with spherical caps », HPG, 2023), énergie des réflexions multiples rendue par mise à l'échelle
// (E. Turquin, « Practical multiple scattering compensation for microfacet models », 2019), Fresnel de Schlick à teinte rasante (C. Kutz et al., « Novel aspects of the Adobe
// Standard Material », 2021). Couches : vernis, puis métal ou plastique, chacune prend sa part de l'énergie (albédo directionnel) et laisse le reste à la suivante.
// Éclairage direct : une source tirée au sort par rebond, combinée au tirage de la matière par l'heuristique de puissance (E. Veach, L. Guibas, SIGGRAPH, 1995).
const PH_MATIERE = (sortie, phm) => PH_COMMUN + '#define SORTIE ' + sortie + '\n' + PH_VOILE + PH_PLATEAU + String.raw`
uniform sampler2D uTris, uInst, uMats, uCiel; uniform usampler2D uP, uQ, uH, uAttrs; uniform sampler2DArray uCartes, uTeintes, uTeintesG;      // uTeintesG : les mêmes images en 2048 points quand elles portent du texte fin
uniform vec4 uPlans[10]; uniform vec4 uSolC, uMurC; uniform vec3 uFond, uOeil;      // uSolC : granit (couleur moyenne, rugosité) ; uMurC : papier du fond ; uOeil : place de l'objectif
uniform int uEch, uRebond, uRebonds, uNbL; uniform ivec2 uDec; uniform vec2 uCielT; uniform float uCielP, uDetail, uRegul, uFondMode, uFin;      // uFin : part du pixel que lit un rayon dans les cartes (les rayons d'un pixel s'y répartissent : le filtre est leur moyenne)
uniform vec4 uLc[8]; uniform vec3 uLu[8], uLv[8], uLe[8]; uniform float uPix, uCartesT, uTeintesT;
uniform vec4 uDome; uniform sampler2D uPhoto; uniform vec4 uPhotoK; uniform float uPlafI, uVerre; uniform vec3 uSolE;      // uPlafI : plafond d'un apport indirect ; uSolE : lumière du ciel que renverrait un sol blanc (atelier)
layout(location = 0) out uvec4 oX;
` + (phm || '') + String.raw`
struct Surf { vec3 N, Nv, T; vec3 diff, F0, F82; float ax, ay, vernis, av; vec3 emis; };
vec4 mat(int m, int k) { return texelFetch(uMats, ivec2(k, 32 + m), 0); }
vec4 carteLisse(vec3 q, float l) {      // carte cuite agrandie : filtre B-spline (quatre lectures, un niveau plus haut)
vec4 brut = textureLod(uCartes, q, max(l, 0.0)); float k = 1.0 - smoothstep(-0.74, 0.38, l); if (k < 0.01) return brut;
vec2 n = vec2(textureSize(uCartes, 1).xy), x = q.xy * n - 0.5, f = fract(x), g = 1.0 - f; x -= f;
vec2 w0 = g * g * g / 6.0, w1 = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f), w2 = 2.0 / 3.0 - 0.5 * g * g * (2.0 - g), a = w0 + w1, b = 1.0 - a, u = (x - 0.5 + w1 / a) / n, v = (x + 1.5 + (b - w2) / b) / n;
return mix(brut, a.y * (a.x * textureLod(uCartes, vec3(u.x, u.y, q.z), 1.0) + b.x * textureLod(uCartes, vec3(v.x, u.y, q.z), 1.0)) + b.y * (a.x * textureLod(uCartes, vec3(u.x, v.y, q.z), 1.0) + b.x * textureLod(uCartes, vec3(v.x, v.y, q.z), 1.0)), k); }
vec3 oct(uint u) { vec2 e = unpackSnorm2x16(u); vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); return normalize(n); }
// Albédo directionnel de GGX : E = F0 · A + B (table 32 × 32 en cosinus et rugosité, calculée au démarrage)
vec2 dfg(float c, float r) { vec2 p = clamp(vec2(c, r) * 32.0 - 0.5, 0.0, 31.0); ivec2 i = ivec2(min(p, 30.0)); vec2 f = p - vec2(i);
  return mix(mix(texelFetch(uMats, i, 0).xy, texelFetch(uMats, i + ivec2(1, 0), 0).xy, f.x), mix(texelFetch(uMats, i + ivec2(0, 1), 0).xy, texelFetch(uMats, i + ivec2(1, 1), 0).xy, f.x), f.y); }
// ----- Grain de la matière : celui de l'atelier (09_scene.js : GRAIN), évalué au point touché ; ce qui est plus fin que le pixel devient de la rugosité -----
float grH(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float grN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(grH(i), grH(i + vec3(1, 0, 0)), f.x), mix(grH(i + vec3(0, 1, 0)), grH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(grH(i + vec3(0, 0, 1)), grH(i + vec3(1, 0, 1)), f.x), mix(grH(i + vec3(0, 1, 1)), grH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// Mosaïque de cristaux (cellules de Voronoï) : ton propre au cristal où tombe le point, de 0 à 1
float grC(vec2 q) { vec2 i = floor(q), f = q - i; float a = 9.0, t = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float h = grH(vec3(i + g, 1.5)); vec2 o = g + vec2(h, fract(h * 91.7)) - f; float d = dot(o, o); if (d < a) { a = d; t = fract(h * 517.3); } } return t; }
void grain(vec4 g, vec4 e, vec3 p, vec3 n, float px, inout vec3 c, inout float r, inout vec3 N, inout vec3 T, inout float ax, inout float ay) {
  if (e.w == 2.0) {                                                        // pièce tournée ou rectifiée autour de l'axe z : anneaux, sillons de l'avance
    float R = max(length(p.xy), 1e-3); vec2 er = p.xy / R, m = normalize(vec2(dot(n.xy, er), n.z) + 1e-6); float u = R * m.y - p.z * m.x;
    float rev = 1.0 - smoothstep(0.2, 0.45, abs(n.y * p.x - n.x * p.y) / R);
    float lent = rev * ((grN(vec3(u / e.x, 0.5, 0.5)) - 0.5) * 0.6 * (1.0 - smoothstep(0.2, 0.6, px / e.x)) + (grN(vec3(u / e.y, 7.5, 1.5)) - 0.5) * 0.4 * (1.0 - smoothstep(0.2, 0.6, px / e.y)));
    c *= 1.0 + g.x * lent; r = clamp(r + g.y * lent, 0.04, 1.0);
    vec3 prof = vec3(er * m.y, -m.x); T = rev > 0.01 ? normalize(prof - n * dot(prof, n)) : T;      // le long du profil : en travers des sillons
    if (g.z > 0.0) {
      float net = 1.0 - smoothstep(0.15, 0.45, px / g.w), F = fract(u / g.w) * 2.0 - 1.0, pente = 4.0 * g.z / g.w * rev;
      N = normalize(N - T * (pente * net * F));                            // sillon parabolique du bec d'outil
      ax = sqrt(r * r * r * r + 0.667 * pente * pente * (1.0 - net)); ay = r * r * mix(1.0, 0.7, rev);
    } else { ax = r * r * mix(1.0, 1.35, rev); ay = r * r * mix(1.0, 0.55, rev); }      // rectification : rayures très fines, toutes dans le même sens
  } else if (e.w == 3.0) {                                                 // couches empilées : tôles, spires
    float u = mix(p.z, length(p.xy), e.x) / g.w, net = 1.0 - smoothstep(0.08, 0.3, px / g.w), lent = net * (grN(vec3(floor(u) * 7.31, 3.5, 0.5)) - 0.5);
    c *= 1.0 + g.x * lent; r = clamp(r + g.y * (lent + 0.5 * (1.0 - net)), 0.04, 1.0);
    float F = fract(u) * 2.0 - 1.0; vec3 D = e.x > 0.5 ? vec3(p.xy / max(length(p.xy), 1e-3), 0.0) : vec3(0, 0, 1); D -= n * dot(D, n);
    float pente = -g.z * net * e.y * pow(abs(F), e.y - 1.0) * sign(F) * 2.0 / g.w; N = normalize(N - D * clamp(pente, -1.2, 1.2)); ax = ay = r * r;
  } else {                                                                 // relief sans direction : peinture, fonte, plastique moulé, brossage le long de x
    vec3 q = p * e.xyz; float lent = grN(q / 47.0) * 0.65 + grN(q / 13.0 + 7.3) * 0.35 - 0.5, net = 1.0 - smoothstep(0.25, 0.8, px / g.w), b = net * (grN(q / 1.3) - 0.5);
    c *= 1.0 + g.x * lent; r = clamp(r + g.y * (lent + b), 0.04, 1.0);
    if (g.z > 0.0) {
      const vec2 k = vec2(1, -1); float h = 0.12 * g.w; vec3 s = q / g.w;
      vec3 G = k.xyy * grN(s + k.xyy * 0.12) + k.yyx * grN(s + k.yyx * 0.12) + k.yxy * grN(s + k.yxy * 0.12) + k.xxx * grN(s + k.xxx * 0.12);
      G = G * e.xyz * (g.z * net / (4.0 * h)); N = normalize(N - (G - n * dot(G, n)));
    }
    ax = ay = r * r; if (e.x < 0.5) { T = normalize(abs(n.x) < 0.9 ? cross(n, vec3(1, 0, 0)) : vec3(0, 1, 0)); ax = min(1.0, ax * 1.5); ay *= 0.6; }
  }
}
vec3 fresnel(vec3 f0, vec3 f82, float c) { float m = clamp(1.0 - c, 0.0, 1.0), m2 = m * m, m5 = m2 * m2 * m; const float k = 1.0 / 7.0; vec3 b = (f0 + (1.0 - f0) * 0.46266) * (1.0 - f82) / (k * 0.39657); return clamp(f0 + (1.0 - f0) * m5 - b * c * m5 * m, 0.0, 1.0); }
// Isolant (plastique, peinture, vernis, granit) : formule exacte de Fresnel pour l'indice qui donne f0 de face. L'approximation de Schlick en rend jusqu'à un cinquième de moins entre 50 et 70°, l'angle
// sous lequel on voit une table : c'est l'écart mesuré avec Cycles
float isolant(float f0, float c) { float s = sqrt(clamp(f0, 0.0, 0.9)), n = (1.0 + s) / (1.0 - s), g = sqrt(max(n * n - 1.0 + c * c, 0.0)), a = (g - c) / (g + c + 1e-6), b = (c * (g + c) - 1.0) / (c * (g - c) + 1.0); return 0.5 * a * a * (1.0 + b * b); }
vec3 reflet(vec3 f0, vec3 f82, float c) { float l = max(f0.r, max(f0.g, f0.b)), k = smoothstep(0.18, 0.26, l); c = clamp(c, 0.0, 1.0); return k >= 1.0 ? fresnel(f0, f82, c) : mix(f0 / max(l, 1e-4) * isolant(l, c), fresnel(f0, f82, c), k); }
float gD(vec3 h, float ax, float ay) { vec3 k = vec3(h.x / ax, h.y / ay, h.z); float s = dot(k, k); return 1.0 / (PI * ax * ay * s * s); }
float gL(vec3 w, float ax, float ay) { return 0.5 * (sqrt(1.0 + (ax * ax * w.x * w.x + ay * ay * w.y * w.y) / max(w.z * w.z, 1e-9)) - 1.0); }
vec3 gVis(vec3 v, float ax, float ay, vec2 u) { vec3 w = normalize(vec3(v.xy * vec2(ax, ay), v.z)); float f = 6.2831853 * u.x, z = (1.0 - u.y) * (1.0 + w.z) - w.z, s = sqrt(clamp(1.0 - z * z, 0.0, 1.0)); vec3 h = vec3(s * cos(f), s * sin(f), z) + w; return normalize(vec3(h.xy * vec2(ax, ay), max(h.z, 1e-6))); }
struct Lobes { vec3 Eb; float Ed, Ev, pv, ps; vec3 comp; float compV; };
Lobes lobes(Surf S, float cv, float cb) {
  Lobes L; vec2 e = dfg(cb, sqrt(sqrt(S.ax * S.ay))); L.comp = 1.0 + S.F0 * (1.0 / max(e.x + e.y, 0.05) - 1.0); L.Eb = min((S.F0 * e.x + e.y) * L.comp, 1.0); L.Ed = min(max(S.F0.r, max(S.F0.g, S.F0.b)), 0.05) * e.x + e.y;      // Ed : ce que la part non métallique de la matière renvoie en surface, seule retirée à sa couleur (une anodisation, une fonte métallisée sont des mélanges)
  vec2 v = dfg(cv, sqrt(S.av)); L.compV = 1.0 + 0.04 * (1.0 / max(v.x + v.y, 0.05) - 1.0); L.Ev = S.vernis * min((0.04 * v.x + v.y) * L.compV, 1.0);
  float a = lum(L.Eb) * (1.0 - L.Ev), b = lum(S.diff) * (1.0 - L.Ed) * (1.0 - L.Ev), s = L.Ev + a + b + 1e-6; L.pv = L.Ev > 0.0 ? max(L.Ev / s, 0.1) : 0.0; L.ps = (1.0 - L.pv) * (b > 0.0 ? clamp(a / (a + b), 0.1, 0.9) : 1.0); return L;
}
// Réflectance × cosinus, et densité de probabilité du tirage, pour une direction w donnée ; v, w : repère de la base ; vv, wv : repère du vernis
vec3 bsdf(Surf S, Lobes L, vec3 v, vec3 w, vec3 vv, vec3 wv, out float pdf) {
  pdf = 0.0; vec3 f = vec3(0.0); if (w.z <= 0.0 || v.z <= 0.0) { if (S.vernis <= 0.0) return f; } else {
    vec3 h = normalize(v + w); float D = gD(h, S.ax, S.ay), lv = gL(v, S.ax, S.ay), ll = gL(w, S.ax, S.ay);
    f = (1.0 - L.Ev) * (reflet(S.F0, S.F82, dot(v, h)) * L.comp * D / ((1.0 + lv + ll) * 4.0 * v.z) + S.diff * (1.0 - L.Ed) * w.z / PI);
    pdf = L.ps * D / ((1.0 + lv) * 4.0 * v.z) + (1.0 - L.pv - L.ps) * w.z / PI; }
  if (S.vernis > 0.0 && wv.z > 0.0 && vv.z > 0.0) { vec3 h = normalize(vv + wv); float D = gD(h, S.av, S.av), lv = gL(vv, S.av, S.av), ll = gL(wv, S.av, S.av);
    f += S.vernis * isolant(0.04, max(dot(vv, h), 0.0)) * L.compV * D / ((1.0 + lv + ll) * 4.0 * vv.z); pdf += L.pv * D / ((1.0 + lv) * 4.0 * vv.z); }
  return f;
}
// ----- Environnement : carte équirectangulaire (z vers le haut), densité de tirage dans la composante a ; ses dernières lignes tiennent la liste des texels tirés -----
vec4 cielT(ivec2 i) { return texelFetch(uCiel, ivec2((i.x + int(uCielT.x)) % int(uCielT.x), clamp(i.y, 0, int(uCielT.y) - 1)), 0); }
vec2 cielUV(vec3 d) { return vec2(atan(d.y, d.x) / (2.0 * PI) + 0.5, acos(clamp(d.z, -1.0, 1.0)) / PI); }
vec3 ciel(vec3 d) { vec2 p = cielUV(uRep * d) * uCielT - 0.5; ivec2 i = ivec2(floor(p)); vec2 f = p - vec2(i); return mix(mix(cielT(i).rgb, cielT(i + ivec2(1, 0)).rgb, f.x), mix(cielT(i + ivec2(0, 1)).rgb, cielT(i + ivec2(1, 1)).rgb, f.x), f.y); }
float cielPdf(vec3 d) { d = uRep * d; return cielT(ivec2(cielUV(d) * uCielT)).a * uCielT.x * uCielT.y / (2.0 * PI * PI * max(sqrt(1.0 - d.z * d.z), 1e-4)); }
// Fond de l'atelier : la photo de l'entrepôt, projetée sur un dôme à sol plat (src/decor/decor.js) ; uPhotoK : lacet, échelle
// (image déjà développée : on lui applique la courbe de réponse à l'envers, pour la retrouver telle quelle au développement)
vec3 photo(vec3 w) {
  vec3 d = normalize(w - uDome.xyz), y = textureLod(uPhoto, vec2(fract(0.5 - (atan(d.y, d.x) + uPhotoK.x) * 0.15915494), 0.5 + asin(clamp(d.z, -1.0, 1.0)) * 0.31830989), 0.0).rgb * uPhotoK.y;
  y = min(mix(y / 12.92, pow((y + 0.055) / 1.055, vec3(2.4)), step(0.04045, y)), 0.97); vec3 a = 1.20 - 1.13 * y, b = 0.020 - 0.50 * y; return (sqrt(b * b + 0.30 * a * y) - b) / (2.0 * a) / uPhotoK.z;
}
vec3 dome(vec3 o, vec3 d) { vec3 c = o - uDome.xyz; float b = dot(c, d), t = -b + sqrt(max(b * b - dot(c, c) + uDome.w * uDome.w, 0.0)); float s = d.z < 0.0 ? (uSol.x - o.z) / d.z : 1e30; return photo(o + d * min(t, s > 0.0 ? s : t)); }
// Grille en nid d'abeille d'une source (uLc.w : cosinus sous lequel elle éclaire en plein ; 0 : sans grille) : au-delà, elle s'éteint. La table loin du sujet et le fond ne la reçoivent pas, ni ne la reflètent
// Sa toile est plus claire au centre qu'aux bords (un diaphragme et demi, DÉDUIT ; moyenne inchangée) : le reflet se dégrade au lieu de se découper. u : place sur la source, de -1 à 1
vec3 emise(int k, float c, vec2 u) { float g = uLc[k].w; return g > 0.0 ? uLe[k] * smoothstep(2.2 * g - 1.2, g, c) * (1.3 - 0.45 * dot(u, u)) : uLe[k]; }
// Chance de viser chaque source depuis O, de normale N : puissance reçue, à peu près (la même formule sert au tirage et à la rencontre : MIS exact)
int normaleCode(vec3 n) { ivec2 q = ivec2(round(octe(n) * 31.0)) + 31; return q.x | q.y << 6; }
vec3 normaleLue(int c) { return deocte(vec2(c & 63, c >> 6 & 63) / 31.0 - 1.0); }
void chances(vec3 O, vec3 N, out float c[8]) {
  float s = 1e-9; for (int k = 0; k < 8; k++) c[k] = 0.0;
  for (int k = 0; k < uNbL; k++) { vec3 n = cross(uLu[k], uLv[k]), q = uLc[k].xyz - O; float d2 = dot(q, q), l = sqrt(d2); c[k] = lum(uLe[k]) * max(-dot(n, q) / l, 0.02 * length(n)) / (d2 + length(n)) * clamp(dot(N, q) / l + 0.45, 0.03, 1.0); s += c[k]; }
  for (int k = 0; k < uNbL; k++) c[k] *= (1.0 - uCielP) / s;
}
vec3 plafonne(vec3 q) { float m = max(q.r, max(q.g, q.b)); return m > uPlafI ? q * (uPlafI / m) : q; }      // un point aberrant ne vient que d'un trajet à plusieurs rebonds : la lumière directe et son reflet, eux, gardent toute leur force
float mis(float a, float b) { a *= a; b *= b; return a / (a + b + 1e-20); }
vec3 rE, rN; float rT; vec4 rA = vec4(0.0);      // ECLAT : radiance, normale vue, inverse de la distance (0 : rien) ; GUIDE : réflectance, rugosité
void matiere() {
  ivec2 px = ivec2(gl_FragCoord.xy); uvec4 A1 = texelFetch(uQ, px, 0); oX = uvec4(0u); rE = rN = vec3(0.0); rT = 0.0; if ((A1.w & VIVANT) == 0u) return;
  uvec4 A0 = texelFetch(uP, px, 0), H = texelFetch(uH, px, 0); vec3 O = uintBitsToFloat(A0.xyz), D = deocte(uintBitsToFloat(uvec2(A0.w, A1.x))), W = vec3(unpackHalf2x16(A1.y), unpackHalf2x16(A1.z).x), E = vec3(0.0);
  float t = uintBitsToFloat(H.x), pb = unpackHalf2x16(A1.w).x, coneO = (exp2(float(A1.z >> 16 & 255u) / 13.0) - 1.0) / 64.0, amO = float(A1.z >> 24) / 255.0; pb *= pb; int cnO = int(A1.w >> 16 & 4095u);
  bool camera = uRebond == 0; if (camera && uVerre > 0.5) { float q = float(A0.y & 31u | (A0.z & 31u) << 5u) / 1023.0; q *= q; float k = tirage(q); if (q > 0.0) W *= (A0.x & 1u) == 1u ? q / k : (1.0 - q) / max(1.0 - k, 1e-3); }      // poids de la première paroi
  uint graine = pcg(uint(px.x + uDec.x) + pcg(uint(px.y + uDec.y))) + uint(uRebond) * 0x9E3779B9u;
  // sources rencontrées par le rayon (invisibles de l'objectif : hors cadre, comme sur un plateau)
  float ch[8]; if (!camera) chances(O, normaleLue(cnO), ch);
  if (!camera) for (int k = 0; k < uNbL; k++) { vec3 n = cross(uLu[k], uLv[k]); float s = dot(n, D); if (s >= 0.0) continue; float tl = dot(n, uLc[k].xyz - O) / s; if (tl <= 0.0 || tl > t) continue;
    vec3 q = O + D * tl - uLc[k].xyz; if (abs(dot(q, uLu[k])) > dot(uLu[k], uLu[k]) || abs(dot(q, uLv[k])) > dot(uLv[k], uLv[k])) continue;
    float A = length(n), pl = ch[k] * tl * tl / (4.0 * A * (-s / A)); E += W * emise(k, -s / A, vec2(dot(q, uLu[k]) / dot(uLu[k], uLu[k]), dot(q, uLv[k]) / dot(uLv[k], uLv[k]))) * mis(pb, pl); }
  uint inst = H.w & 0xFFFFFu; bool sol = inst == SOL && t < 1e29;
  if (inst == SOL && !sol) {                                               // rien : le ciel du studio ou de l'entrepôt
    if (camera) E += W * (uFondMode > 0.5 ? dome(O, D) : uFond); else E += W * ciel(D) * mis(pb, uCielP * cielPdf(D));
    rE = E; return;
  }
  vec3 P = O + D * t, V = -D, Ng, dec = vec3(0.0); if (camera) t = length(P - uOeil); Surf S; S.emis = vec3(0.0); S.F82 = vec3(1.0); float cone = coneO + t * (camera ? uPix : 0.02), portee = 1.0; bool mince = false;
  if (sol) {
    vec3 p = uRep * P; vec4 g = dalleN(p); S.vernis = 0.0; S.av = 0.01;
    if (g.w < 0.02 + 2e-6 * uDalle.z) {                                    // ----- plan de travail : granit de marbre de contrôle, dressé et rodé (satiné), arêtes et chants compris -----
      // Roche noire à grain fin (gabbro, diabase) : cristaux de 0,15 à 0,5 mm, pyroxène noir, plagioclase gris, rares éclats clairs. Rien n'est filtré ici : les rayons d'un pixel tombent sur plusieurs
      // cristaux, et leur moyenne est celle que ferait un capteur ; au-delà de quelques cristaux par pixel, la teinte moyenne suffit
      Ng = g.xyz * uRep; p -= vec3(uDalle.xy, uDalleZ.x); float dessus = step(0.9, g.z), net = step(1e-3, uDetail) * (1.0 - smoothstep(0.5, 1.6, cone)); vec2 q = dessus > 0.5 || abs(g.z) > 0.5 ? p.xy : abs(g.x) > 0.5 ? p.yz : p.xz;
      float n3 = uDetail > 0.0 ? grN(vec3(q / 61.0, 2.3)) - 0.5 : 0.0, r = uSolC.w * (dessus > 0.5 ? 1.0 : 1.25) + 0.03 * n3; S.diff = uSolC.rgb * (1.0 + 0.05 * n3); S.N = Ng;
      if (net > 0.0) { float a = grC(q / 0.38), b = grC(q / 0.17 + 31.0), k = 0.55 * a + 0.45 * b, e = smoothstep(0.95, 1.0, a) * (0.3 + 0.7 * b); S.diff *= 1.0 + net * (0.55 * (k - 0.5) + 0.5 * e - 0.01); r *= 1.0 + net * (0.22 * (b - 0.5) - 0.3 * e); S.N = normalize(Ng + (S.T = ortho(Ng)) * ((a - 0.5) * 0.02 * net)); }
      r = clamp(r, 0.08, 1.0); S.F0 = vec3(0.046); S.ax = S.ay = r * r;
    } else {                                                               // fond de papier : mat, uni
      float s = dot(p.xy - uSolR.xy, uSolR.zw) - uSol.w + uSol.z, z = p.z - uSol.x - uSol.z; vec2 nn = s > 0.0 ? (z < 0.0 ? -normalize(vec2(s, z)) : vec2(-1, 0)) : vec2(0, 1);
      Ng = vec3(uSolR.zw * nn.x, nn.y) * uRep; S.N = Ng; S.diff = uMurC.rgb; S.F0 = vec3(0.03); S.ax = S.ay = uMurC.a * uMurC.a;
    }
    S.Nv = Ng; S.T = ortho(Ng);
  } else {
    int k = int(inst) * 8; vec4 m0 = texelFetch(uInst, lig(k), 0), m1 = texelFetch(uInst, lig(k + 1), 0), m2 = texelFetch(uInst, lig(k + 2), 0), ib = texelFetch(uInst, lig(k + 3), 0), iu = texelFetch(uInst, lig(k + 4), 0), iv = texelFetch(uInst, lig(k + 5), 0);
    int mi = int(ib.z), tri = int(H.z); vec4 M0 = mat(mi, 0), M1 = mat(mi, 1), M2 = mat(mi, 2), M3 = mat(mi, 3), M4 = mat(mi, 4), M9 = mat(mi, 9), MB = mat(mi, 11); bool coupe = (H.w & (1u << 21u)) != 0u, dos = (H.w & (1u << 20u)) != 0u;
    vec3 p = vec3(dot(m0, vec4(P, 1.0)), dot(m1, vec4(P, 1.0)), dot(m2, vec4(P, 1.0))), n, no, T, base = M0.rgb, teinte = base; float s2 = 1.0 / dot(m0.xyz, m0.xyz), r = M1.x, me = M1.y, creuxM = 0.0, areteM = 0.0, sgn = 1.0;
    #define VERS_MONDE(Q) normalize(m0.xyz * (Q).x + m1.xyz * (Q).y + m2.xyz * (Q).z)
    S.vernis = M1.z; S.av = max(M1.w * M1.w, 1e-3); S.F82 = M2.rgb;
    if (coupe) {                                                           // section fraîchement sciée ou fraisée : la matière à cœur, sans peinture ni vernis
      vec4 M10 = mat(mi, 10); Ng = -uPlans[int(iv.y)].xyz; n = normalize(vec3(dot(m0.xyz, Ng), dot(m1.xyz, Ng), dot(m2.xyz, Ng))); no = n; base = M10.rgb; me = step(0.5, M10.w); r = me > 0.5 ? 0.54 : 0.6; if (me > 0.5) base = min(base * 1.15, 0.95); S.vernis = 0.0; S.F82 = vec3(1.0);
      // trace d'une fraise à surfacer : arcs de rayon 32 mm au pas de 0,45 mm, passes de 24 mm en aller et retour ; plus fins que le pixel, ils étirent le reflet en travers
      vec3 e = ortho(Ng), f = cross(Ng, e); float y = dot(P, f) / 24.0, ps = floor(y), yy = (y - ps - 0.5) * 24.0, sx = sqrt(1024.0 - yy * yy), se = mod(ps, 2.0) < 1.0 ? 1.0 : -1.0, u = (dot(P, e) + se * sx + ps * 7.3) / 0.45, net = 1.0 - smoothstep(0.2, 0.6, cone / 0.45);
      float q = grN(vec3(floor(u) * 1.37, ps, 1.5)) - 0.5, q2 = grN(vec3(u / 9.0, ps + 0.5, 0.5)) - 0.5, pente = (0.10 + 0.08 * q) * (fract(u) * 2.0 - 1.0); vec3 g = normalize(e - f * (se * yy / sx));
      base *= 1.0 + 0.10 * q * net + 0.06 * q2; r = clamp(r + 0.10 * q2, 0.05, 1.0); S.N = normalize(Ng + g * (pente * net)); S.Nv = Ng; S.T = g; S.ax = min(sqrt(r * r * r * r + 0.007 * (1.0 - net)) * 1.25, 1.0); S.ay = r * r * 0.7;
    } else {
      vec4 v0 = texelFetch(uTris, lig(tri * 3), 0); vec3 e1 = texelFetch(uTris, lig(tri * 3 + 1), 0).xyz, e2 = texelFetch(uTris, lig(tri * 3 + 2), 0).xyz; uvec4 a0 = texelFetch(uAttrs, lig(tri * 2), 0), a1 = texelFetch(uAttrs, lig(tri * 2 + 1), 0);
      vec2 w = unpackUnorm2x16(H.y); vec3 bc = vec3(1.0 - w.x - w.y, w), n0 = oct(a0.x), n1 = oct(a0.y), n2 = oct(a0.z), g = normalize(cross(e1, e2)); sgn = dos ? -1.0 : 1.0; if ((int(ib.w) & 1) != 0) sgn = -sgn;
      // bord de l'ombre propre d'une surface courbe à facettes (J. Hanika, « Hacking the shadow terminator », Ray Tracing Gems II, 2021) : l'origine des rayons suivants remonte sur la surface lisse
      { vec3 q = e1 * w.x + e2 * w.y; float d0 = min(0.0, sgn * dot(q, n0)), d1 = min(0.0, sgn * dot(q - e1, n1)), d2 = min(0.0, sgn * dot(q - e2, n2)); vec3 x = -sgn * (bc.x * d0 * n0 + bc.y * d1 * n1 + bc.z * d2 * n2); dec = (m0.xyz * x.x + m1.xyz * x.y + m2.xyz * x.z) * s2; }
      no = normalize(n0 * bc.x + n1 * bc.y + n2 * bc.z); n = no; T = ortho(n); Ng = VERS_MONDE(g) * sgn;
      vec2 u0 = unpackUnorm2x16(a1.x), u1 = unpackUnorm2x16(a1.y), u2 = unpackUnorm2x16(a1.z), d1 = (u1 - u0) * iu.zw, d2 = (u2 - u0) * iu.zw, uv = iu.xy + (u0 * bc.x + u1 * bc.y + u2 * bc.z) * iu.zw;
      float du = abs(d1.x * d2.y - d1.y * d2.x), da = length(cross(e1, e2)), ech = du > 0.0 && da > 0.0 ? sqrt(du / da) : 0.0, cosv = max(abs(dot(Ng, V)), 0.15), empr = cone * uFin * ech / sqrt(cosv);      // empreinte du rayon dans la carte
      float ao = dot(vec3(a0.w & 255u, (a0.w >> 8u) & 255u, (a0.w >> 16u) & 255u), bc) / 255.0;
      vec2 uvc = uv * abs(M4.zw); if (M4.z < 0.0) uvc = clamp(uvc, 0.002, 0.998);      // image à bord franc (décalque) ou répétée
      if (M3.z >= 0.0) { float g = fract(M3.z) * 64.0; vec4 x = g > 0.5 ? textureLod(uTeintesG, vec3(uvc, g - 1.0), max(0.0, log2(empr * 2048.0) - 1.5)) : textureLod(uTeintes, vec3(uvc, M3.z), max(0.0, log2(empr * uTeintesT) - 1.5)); base *= x.rgb; } teinte = base;
      if (M3.x >= 0.0) {
        vec4 x = (M3.y == 1.0 ? carteLisse(vec3(uvc, M3.x), log2(empr * uCartesT)) : textureLod(uCartes, vec3(uvc, M3.x), max(0.0, log2(empr * uCartesT)))); vec2 q = (x.xy * 2.0 - 1.0) * M4.xy; 
        float k2 = sign(d1.x * d2.y - d1.y * d2.x), pente = length(x.xy * 2.0 - 1.0);
        if (k2 != 0.0 && uDetail > 0.0) { vec3 Tu = normalize((e1 * d2.y - e2 * d1.y) * k2), Tv = normalize((e2 * d1.x - e1 * d2.x) * k2); n = normalize(Tu * q.x + Tv * q.y + n * sqrt(max(1.0 - dot(q, q), 0.05))); }
        if (M3.y == 1.0) { creuxM = smoothstep(0.92, 0.45, x.z); areteM = smoothstep(0.1, 0.55, pente) * smoothstep(0.82, 0.97, x.z); }      // carte cuite d'un modèle : creux et arêtes (usure)
        else { r = clamp(r * x.z, 0.04, 1.0); me *= M3.y == 3.0 ? x.w : 1.0; }                                                          // matière photo : rugosité, métal
      }
      if (MB.z > 0.0) base *= mix(1.0, ao, MB.z);
      if (uDetail > 0.0 && (creuxM > 0.0 || areteM > 0.0)) { vec4 ua = mat(mi, 5), ub = mat(mi, 6); base = mix(base, vec3(dot(base, vec3(0.3, 0.59, 0.11))) * 1.25 + 0.05, clamp(ua.x * areteM, 0.0, 1.0)); base = mix(base, ub.rgb, clamp(ua.z * creuxM, 0.0, 1.0)); r = clamp(r + ua.y * areteM + ua.w * creuxM, 0.04, 1.0); }
      S.ax = S.ay = r * r; vec3 Nl = n; vec4 ge = mat(mi, 8); if (ge.w > 0.0 && uDetail > 0.0) grain(mat(mi, 7), ge, p, no, cone / sqrt(cosv), base, r, Nl, T, S.ax, S.ay);
      S.Nv = VERS_MONDE(n) * sgn; S.N = VERS_MONDE(Nl) * sgn; S.T = VERS_MONDE(T); Ng = dot(Ng, V) < 0.0 ? -Ng : Ng;
      S.emis = M9.rgb;
      if (dos && iv.w > 0.0) { vec4 M10 = mat(mi, 10); base = M10.rgb * 0.85; me = step(0.5, M10.w); r = 0.62; S.ax = S.ay = 0.38; S.vernis = 0.0; }      // dedans d'un carter coupé : fonderie brute, sans peinture
    }
    S.F0 = mix(vec3(M2.w), base, me); S.F82 = mix(vec3(1.0), S.F82, me); S.diff = base * (1.0 - me);
    ` + (phm ? String.raw`if (MB.x > 0.0 && !coupe && uDetail > 0.0 && !(dos && iv.w > 0.0)) {      // état de surface calculé (09_matieres_photo.js) : fiche, repère de la pièce, empreinte du cône de rayon sur la surface
      float sc = sqrt(s2), kv = cone / max(abs(dot(Ng, V)), 0.12); vec3 vo = vec3(dot(m0.xyz, V), dot(m1.xyz, V), dot(m2.xyz, V)) * sc, e = vo - no * dot(vo, no); e = dot(e, e) > 1e-6 ? normalize(e) : T; int f = int(MB.x), i = int(texelFetch(uAttrs, lig(int(H.z) * 2 + 1), 0).w);
      vec4 C = vec4(0.0), Q = vec4(0.0, 0.0, 0.0, 1.0), X = vec4(1.0, 1.0, 1.0, 7.0); if (i > 0) { C = PH_R(i, 0); C.xyz *= sc; Q = PH_R(i, 1); X = PH_R(i, 2); X.xyz *= sc; int k3 = int(PH_R(i, 3).x + 0.5); if (k3 > 0) f = k3; } X.w += float(int(inst) % 97);
      vec3 nl = vec3(dot(m0.xyz, S.Nv), dot(m1.xyz, S.Nv), dot(m2.xyz, S.Nv)) * sc * sgn; PhSurf F = phSurface(f, p * sc, no, e * (kv * uFin), cross(no, e) * (cone * uFin), C, Q, X, creuxM, areteM, teinte);
      vec3 Nf = normalize(nl + F.N / max(dot(F.N, no), 0.2) - no), Nc = normalize(nl + F.Nv / max(dot(F.Nv, no), 0.2) - no); S.N = VERS_MONDE(Nf) * sgn; S.Nv = VERS_MONDE(Nc) * sgn; S.T = VERS_MONDE(F.T); S.diff = F.diffus; S.F0 = F.F0; S.F82 = vec3(1.0); S.ax = F.ax; S.ay = F.ay; S.vernis = F.vernis; S.av = F.vernisA;
    }` : '') + String.raw`
    if (iv.x < 0.9 && !coupe && (int(ib.w) & 64) == 0) { vec2 q = voileVu(iv.x, abs(dot(Ng, V)), dos); S.F0 = S.F82 = vec3(q.y); S.diff = mix(vec3(0.15, 0.175, 0.18), mix(base, vec3(0.34, 0.38, 0.40), 0.65), smoothstep(0.25, 0.75, iv.x)) * (1.0 - q.y); S.vernis = 0.0; S.ax = S.ay = 0.008; S.N = S.Nv = VERS_MONDE(no) * sgn; }      // plexiglas : reflet net sur la forme lisse, sans le grain ni les cartes de la peinture ; la tranche est grise
    if (MB.w > 0.0 && uDetail > 0.0) {      // sol de béton lissé de l'atelier (MB.w = 1) et dalle de la cellule (0,5) : sable et pores que la photo du sol ne montre pas (grain de 1,5 à 30 mm, DÉDUIT)
      vec3 q = vec3(P.xy, 0.5); vec3 n = 1.0 - smoothstep(vec3(0.3), vec3(1.6), vec3(cone) / vec3(1.6, 6.0, 28.0)); float a = grN(q / 1.6) - 0.5, b = grN(q / 6.0 + 3.1) - 0.5, d = grN(q / 28.0 + 9.7) - 0.5, po = smoothstep(0.84, 0.94, grN(q / 2.6 + 17.0)) * n.x;
      S.diff *= (1.0 + 0.20 * n.x * a + 0.13 * n.y * b + 0.05 * n.z * d) * (1.0 - 0.18 * po); S.ax = S.ay = clamp(S.ax * (1.0 + 0.5 * n.y * b + 0.4 * n.z * d + 0.5 * po), 0.02, 1.0); }
    if (MB.w > 0.75) { float f = smoothstep(uSolR.z, uSolR.w, length(P.xy - uSolR.xy)); if (f > 0.0) {      // sol de l'atelier : se fond dans celui de la photo. La photo n'y est pas une lumière mais une couleur, ramenée à la lumière qu'un sol dégagé reçoit ici : les ombres des objets s'y posent
      vec3 y = photo(P), l = uLc[0].xyz - P, n = cross(uLu[0], uLv[0]); float d2 = dot(l, l), d = sqrt(d2); vec3 e = uSolE + uLe[0] * (4.0 * max(-dot(n, l) / d, 0.0) * max(l.z / d, 0.0) / (d2 * PI)), c = min(y / max(e, vec3(1e-3)), vec3(0.85));
      E += W * f * max(y - c * e, 0.0); S.diff = mix(S.diff, c, f); S.F0 *= 1.0 - f; S.ax = S.ay = mix(S.ax, 0.6, f); S.vernis *= 1.0 - f; } }
    if (M9.a > 1.5) { E += W * base * M9.rgb; rE = E; rN = S.N; rT = 1.0 / max(t, 1e-3); return; }      // écran, voyant : source pure
    E += W * S.emis;
  }
  // normales : du côté de l'œil
  if (dot(S.N, V) < 0.02) S.N = normalize(S.N + V * (0.02 - dot(S.N, V))); if (dot(S.Nv, V) < 0.02) S.Nv = normalize(S.Nv + V * (0.02 - dot(S.Nv, V)));
  // au-delà du premier rebond flou, les reflets trop fins ne font que des points brillants : rugosité au moins celle du chemin (A. Kaplanyan, C. Dachsbacher, « Path space regularization », Eurographics, 2013)
  float am = amO * uRegul; S.ax = max(S.ax, max(am, 1.2e-3)); S.ay = max(S.ay, max(am, 1.2e-3)); S.av = max(S.av, max(am, 1.2e-3));
  rE = E; rN = S.N; rT = 1.0 / max(t, 1e-3);
  #if SORTIE > 0
  vec3 T = normalize(S.T - S.N * dot(S.T, S.N)), B = cross(S.N, T), Tv = ortho(S.Nv), Bv = cross(S.Nv, Tv), v = vec3(dot(V, T), dot(V, B), dot(V, S.N)), vv = vec3(dot(V, Tv), dot(V, Bv), dot(V, S.Nv)); Lobes L = lobes(S, clamp(vv.z, 0.0, 1.0), clamp(v.z, 0.0, 1.0));
  #if SORTIE == 4
  rA = vec4((S.diff * (1.0 - L.Ed) + L.Eb) * (1.0 - L.Ev) + L.Ev, sqrt(sqrt(S.ax * S.ay)));
  #else
  vec3 P0 = P + dec + Ng * (1.5e-3 + 1.2e-6 * (abs(P.x) + abs(P.y) + abs(P.z)));
  int cn = normaleCode(Ng);
    #if SORTIE == 3
    chances(P0, normaleLue(cn), ch);
    // ----- éclairage direct : une source au hasard -----
    vec2 x1 = sobol(uint(uEch), pcg(graine + 1u)), x2 = sobol(uint(uEch), pcg(graine + 2u)); vec3 w = vec3(0.0), Le = vec3(0.0); float pl = 0.0, tl = 1e30, x = x1.x;
    if (x < uCielP) { ivec2 n = textureSize(uCiel, 0); int i = min(int(x / uCielP * 65536.0), 65535), W0 = int(uCielT.x); vec4 q = texelFetch(uCiel, ivec2(i % W0, int(uCielT.y) + i / W0), 0);
      vec2 u = (q.xy + x2) / uCielT; float th = u.y * PI, ph = (u.x - 0.5) * 2.0 * PI, st = sin(th); w = vec3(st * cos(ph), st * sin(ph), cos(th)) * uRep; Le = ciel(w); pl = uCielP * cielPdf(w); }
    else { float s = uCielP; for (int k = 0; k < uNbL; k++) { s += ch[k]; if (x < s || k == uNbL - 1) { vec3 q = uLc[k].xyz + uLu[k] * (2.0 * x2.x - 1.0) + uLv[k] * (2.0 * x2.y - 1.0) - P0, n = cross(uLu[k], uLv[k]); float d2 = dot(q, q), A = length(n); tl = sqrt(d2); w = q / tl; float cl = -dot(n, w) / A; if (cl > 1e-4) { Le = emise(k, cl, 2.0 * x2 - 1.0); pl = ch[k] * d2 / (4.0 * A * cl); } tl *= 0.9999; break; } } }
    if (pl > 0.0 && dot(w, Ng) > 0.0) { float p; vec3 f = bsdf(S, L, v, vec3(dot(w, T), dot(w, B), dot(w, S.N)), vv, vec3(dot(w, Tv), dot(w, Bv), dot(w, S.Nv)), p); vec3 q = W * f * Le * (mis(pl, p) / pl); q = min(q, 6e4); if (!camera) q = plafonne(q); if (max(q.r, max(q.g, q.b)) > 1e-6) oX = uvec4(packSnorm2x16(octe(w)), floatBitsToUint(tl), packHalf2x16(q.rg), packHalf2x16(vec2(q.b, 1.0))); }
    #else
    // ----- direction suivante : tirée selon la matière -----
    vec2 y1 = sobol(uint(uEch), pcg(graine + 3u)), y2 = sobol(uint(uEch), pcg(graine + 4u)); vec3 wi; float am2;
    if (y2.x < L.pv) { vec3 h = gVis(vv, S.av, S.av, y1), l = reflect(-vv, h); wi = Tv * l.x + Bv * l.y + S.Nv * l.z; am2 = S.av; }
    else if (y2.x < L.pv + L.ps) { vec3 h = gVis(v, S.ax, S.ay, y1), l = reflect(-v, h); wi = T * l.x + B * l.y + S.N * l.z; am2 = max(S.ax, S.ay); }
    else { float ph = 6.2831853 * y1.x, s = sqrt(y1.y); wi = T * (s * cos(ph)) + B * (s * sin(ph)) + S.N * sqrt(1.0 - y1.y); am2 = 1.0; }
    #if SORTIE == 1
    oX = suite(P0, wi);
    #else
    float p = 0.0; vec3 f = dot(wi, Ng) > 0.0 ? bsdf(S, L, v, vec3(dot(wi, T), dot(wi, B), dot(wi, S.N)), vv, vec3(dot(wi, Tv), dot(wi, Bv), dot(wi, S.Nv)), p) : vec3(0.0);
    if (p > 1e-7) { W *= f / p; float q = uRebond >= 2 ? clamp(max(W.r, max(W.g, W.b)) * 1.1, 0.05, 1.0) : 1.0;
      if (y2.y < q && max(W.r, max(W.g, W.b)) > 1e-4) oX = poids(wi, W / q, cone + t * am2 * 0.05, max(amO, min(am2, 1.0)), p, cn); }
    #endif
    #endif
  #endif
  #endif
}
void main() {
  matiere();
  #if SORTIE == 0
  if (uRebond > 1) rE = plafonne(rE); rE = min(rE, 6e4); oX = uvec4(packHalf2x16(rE.rg), packHalf2x16(vec2(rE.b, 0.0)), packSnorm2x16(octe(rT > 0.0 ? rN : vec3(0, 0, 1))), floatBitsToUint(rT));
  #elif SORTIE == 4
  rA.rgb = min(rA.rgb + rE, 1e3); oX = uvec4(packHalf2x16(rA.rg), packHalf2x16(rA.ba), 0u, 0u);
  #endif
}`;

// ----- CUMUL : la tuile finie s'ajoute à l'image ; un point aberrant est plafonné (le plafond se relâche quand les échantillons s'accumulent) -----
const PH_CUMUL = PH_COMMUN + String.raw`
uniform sampler2D uL; uniform usampler2D uG, uA; uniform ivec2 uDec; uniform float uPlafond, uGuide; layout(location = 0) out vec4 oS; layout(location = 1) out vec4 oGm; layout(location = 2) out vec4 oAm;
void main() { ivec2 p = ivec2(gl_FragCoord.xy) - uDec; vec3 c = texelFetch(uL, p, 0).rgb; if (!(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0) || isinf(c.r + c.g + c.b)) c = vec3(0.0);
  float m = max(c.r, max(c.g, c.b)); if (m > uPlafond) c *= uPlafond / m; oS = vec4(c, 1.0); uvec4 g = texelFetch(uG, p, 0); float w = uintBitsToFloat(g.w); oGm = w > 0.0 ? vec4(deocte(unpackSnorm2x16(g.z)), w) : vec4(0.0);
  uvec4 a = texelFetch(uA, p, 0); oAm = vec4(unpackHalf2x16(a.x), unpackHalf2x16(a.y)) * uGuide; }`;      // uGuide : un échantillon sur trois suffit à la matière

// ----- MOYENNE : image courante et variance de la moyenne, tirée de l'écart entre la moitié des échantillons et le tout -----
const PH_MOYENNE = PH_COMMUN + String.raw`
uniform sampler2D uS, uSb, uGm, uAm; layout(location = 0) out vec4 oM; layout(location = 1) out vec4 oN; layout(location = 2) out vec4 oA;
void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 s = texelFetch(uS, p, 0), b = texelFetch(uSb, p, 0); float n = max(s.a, 1.0); vec3 m = s.rgb / n; float v = 1.0;
  if (b.a > 0.0 && s.a > b.a) { vec3 A = b.rgb / b.a, B = (s.rgb - b.rgb) / (s.a - b.a); v = lum((A - B) * (A - B)) * 0.25; }
  oM = vec4(m, v); oN = texelFetch(uGm, p, 0) / n; oA = texelFetch(uAm, p, 0) / floor((n + 2.0) / 3.0); }`;

// ----- LISSAGE : il ne lisse que la lumière. Autour de chaque point, l'image est ajustée par moindres carrés sur ce que l'on sait sans bruit de la matière : sa normale (relief
// du grain compris), sa réflectance, sa rugosité, et la place dans l'image ; la valeur gardée est celle de cet ajustement au point même. Ce que le relief et la teinte
// expliquent reste donc au pixel près ; le hasard du calcul, qu'ils n'expliquent pas, disparaît (P. Bauszat et al., « Guided image filtering for interactive high-quality global
// illumination », Computer Graphics Forum 30(4), 2011 ; B. Bitterli et al., « Nonlinearly weighted first-order regression for denoising Monte Carlo renderings », Computer
// Graphics Forum 35(4), 2016). Trois passes de plus en plus espacées (H. Dammertz et al., « Edge-avoiding à-trous wavelet transform », HPG, 2010), pondérées par l'écart de
// lumière rapporté au bruit restant (C. Schied et al., « Spatiotemporal variance-guided filtering », HPG, 2017) : là où l'image est déjà nette, elles ne touchent à rien. -----
const PH_LISSAGE = PH_COMMUN + String.raw`
uniform sampler2D uM, uN, uA; uniform int uPas, uRayon; uniform float uForce, uFlou; layout(location = 0) out vec4 oM;      // uFlou : bruit admis sur les guides (décroît avec le nombre d'échantillons)
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), T = textureSize(uM, 0) - 1; vec4 c = texelFetch(uM, p, 0), g = texelFetch(uN, p, 0), a = texelFetch(uA, p, 0); if (g.w <= 0.0) { oM = c; return; }
  float v = 0.0, lc = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 q = texelFetch(uM, clamp(p + ivec2(x, y), ivec2(0), T), 0); float w = (x == 0 ? 0.5 : 0.25) * (y == 0 ? 0.5 : 0.25); v += w * q.a; lc += w * lum(q.rgb); }
  if (uPas > 1) lc = lum(c.rgb); float ec = 1.0 / (uForce * uForce * max(v, 0.0) + 1e-9 + 4e-6 * lc * lc), al = lum(a.rgb), ka = 5.0 / (al + 0.02), kA = 1.5 / (0.02 + 0.5 * dot(a.rgb, a.rgb)), r = float(uRayon), ks = 1.6 / (r * r);
  vec3 n0 = normalize(g.xyz + vec3(0, 0, 1e-9)), t = ortho(n0), b = cross(n0, t);
  float s = 0.0, vs = 0.0; vec3 C = vec3(0.0), C2 = vec3(0.0), Um = vec3(0.0), Vm = vec3(0.0); mat3 A = mat3(0.0), B = mat3(0.0), D = mat3(0.0), P = mat3(0.0), Q = mat3(0.0);
  for (int y = -uRayon; y <= uRayon; y++) for (int x = -uRayon; x <= uRayon; x++) {
    ivec2 q = p + ivec2(x, y) * uPas; if (any(lessThan(q, ivec2(0))) || any(greaterThan(q, T))) continue; vec4 h = texelFetch(uN, q, 0); float dz = max(0.0, abs(h.w - g.w) / g.w - uFlou) * 50.0; if (dz > 8.0) continue;
    vec4 m = texelFetch(uM, q, 0), e = texelFetch(uA, q, 0); vec3 dn = h.xyz - g.xyz, da = e.rgb - a.rgb; float dl = lum(m.rgb) - lc;
    float w = exp(-dz - max(0.0, dot(dn, dn) - uFlou) * 6.0 - dot(da, da) * kA - float(x * x + y * y) * ks) / (1.0 + dl * dl * ec);
    vec3 U = vec3(float(x) / r, float(y) / r, lum(da) * ka), V = vec3(dot(dn, t) * 10.0, dot(dn, b) * 10.0, (e.a - a.a) * 8.0), wU = w * U, wV = w * V;
    s += w; vs += w * w * m.a; C += w * m.rgb; C2 += w * m.rgb * m.rgb; Um += wU; Vm += wV; A += outerProduct(wU, U); B += outerProduct(wU, V); D += outerProduct(wV, V); P += outerProduct(wU, m.rgb); Q += outerProduct(wV, m.rgb);
  }
  float i = 1.0 / s; C *= i; Um *= i; Vm *= i; A = A * i - outerProduct(Um, Um); B = B * i - outerProduct(Um, Vm); D = D * i - outerProduct(Vm, Vm); P = P * i - outerProduct(Um, C); Q = Q * i - outerProduct(Vm, C);
  A[0][0] += 2e-3; A[1][1] += 2e-3; A[2][2] += 3e-4; D[0][0] += 3e-4; D[1][1] += 3e-4; D[2][2] += 5e-4;      // une grandeur qui ne varie pas ici n'explique rien
  mat3 Ai = inverse(A), Bt = transpose(B) * Ai, Si = inverse(D - Bt * B), bv = Si * (Q - Bt * P), bu = Ai * (P - B * bv); vec3 xv = Si * (Vm - Bt * Um), xu = Ai * (Um - B * xv);
  vec3 et = 2.5 * sqrt(max(C2 * i - C * C, 0.0)), o = clamp(C - Um * bu - Vm * bv, C - et, C + et);
  oM = vec4(max(o, 0.0), vs * i * i * (1.0 + clamp(dot(Um, xu) + dot(Vm, xv), 0.0, 20.0)));
}`;

// ----- BILAN : erreur restante par pavé (écart type de la moyenne, ramené à l'écran), quatre pavés sur quatre par tuile ; une tuile nette n'est plus calculée -----
const PH_BILAN = PH_COMMUN + String.raw`
uniform sampler2D uM; uniform vec2 uTuile; uniform float uExpo; layout(location = 0) out vec4 o;
void main() { vec2 a = floor(gl_FragCoord.xy) * uTuile * 0.25, d = uTuile * 0.25 / 20.0; ivec2 T = textureSize(uM, 0); float s = 0.0, n = 0.0;
  for (int y = 0; y < 20; y++) for (int x = 0; x < 20; x++) { ivec2 p = ivec2(a + (vec2(x, y) + 0.5) * d); if (p.x >= T.x || p.y >= T.y) continue; vec4 m = texelFetch(uM, p, 0); s += min(sqrt(max(m.a, 0.0)) * uExpo / (lum(m.rgb) * uExpo + 0.15), 1.0); n += 1.0; }
  o = vec4(n > 0.0 ? s / n : 0.0, 0.0, 0.0, 1.0); }`;

// ----- VUE : développement (exposition, courbe de réponse, léger vignettage) et fondu avec l'image d'avant -----
const PH_VUE = PH_COMMUN + String.raw`
uniform sampler2D uM, uAv; uniform vec2 uTaille; uniform float uExpo, uFondu, uVign; uniform sampler2D uN; uniform mat4 uInvP, uProj; layout(location = 0) out vec4 o;
// Courbe filmique douce : pied léger, milieu fidèle, épaule longue. Appliquée surtout à la luminance (les couleurs gardent leur teinte), un peu par composante (les hautes lumières blanchissent).
vec3 courbe1(vec3 x) { return (x * (1.20 * x + 0.020)) / (x * (1.13 * x + 0.50) + 0.075); }
float courbe1(float x) { return courbe1(vec3(x)).x; }
vec3 developper(vec3 c) { float l = lum(c); vec3 a = courbe1(c), b = c * (courbe1(l) / max(l, 1e-6)); float m = max(b.r, max(b.g, b.b)); if (m > 1.0) b = mix(b, vec3(1.0), clamp((m - 1.0) / m, 0.0, 1.0)); return clamp(mix(b, a, 0.45), 0.0, 1.0); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 m = texelFetch(uM, p, 0); vec2 q = (vec2(p) + 0.5) / uTaille - 0.5; q.x *= uTaille.x / uTaille.y; float k = 1.0 + dot(q, q) * 0.6; 
  vec3 c = developper(m.rgb * uExpo * mix(1.0, 1.0 / (k * k), uVign)); c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  { uint h = pcg(uint(p.x) + pcg(uint(p.y))); c += (u01(h) + u01(pcg(h)) - 1.0) * (2.0 / 255.0); }      // grain du capteur : écart-type de 0,8 niveau, régulier ; il évite aussi les paliers dans les dégradés
  o = mix(texelFetch(uAv, p, 0), vec4(c, 1.0), uFondu);
  // profondeur de la surface vue : les repères de l'atelier, redessinés par three.js, passent devant ou derrière elle
  float w = texelFetch(uN, p, 0).w; if (w <= 0.0) gl_FragDepth = 1.0; else { vec4 v = uInvP * vec4((vec2(p) + 0.5) / uTaille * 2.0 - 1.0, 0.0, 1.0); vec3 d = normalize(v.xyz / v.w) * (1.0012 / w); vec4 h = uProj * vec4(d, 1.0); gl_FragDepth = clamp(h.z / h.w * 0.5 + 0.5, 0.0, 1.0); }
}`;
const PH_COPIE = PH_COMMUN + 'uniform sampler2D uT, uT2; uniform vec4 uK; layout(location = 0) out vec4 o; void main() { vec2 q = gl_FragCoord.xy * uK.xy; vec4 a = uK.w > 0.0 ? texture(uT, q) : textureLod(uT, q, 0.0); if (uK.w > 0.0) a.rgb = mix(a.rgb / 12.92, pow((a.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, a.rgb)); if (uK.z == 1.0) { o = vec4(a.xy, textureLod(uT2, q, 0.0).r, 1.0); } else if (uK.z == 2.0) { vec4 b = textureLod(uT2, q, 0.0); o = vec4(a.xy, b.g, b.b); } else o = a; }';
