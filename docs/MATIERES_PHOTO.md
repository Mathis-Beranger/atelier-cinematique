# Matières photo

Comment les surfaces des robots, de leurs organes et des outils prennent l'aspect de vrais objets vus de près, sur une machine forte.
Code : `src/app/09_matieres_photo.js` (nuanceur, fiches, repères). Cartes : `outils/modeles/matieres_photo.py`. Banc et captures :
`outils/captures/banc_matieres.py`, `outils/captures/capmatieres.py`. Tests : `outils/modeles/test_matieres_photo.py`.

## 1. Quand, et à quel prix

| Machine, qualité | Ce qui se passe |
|---|---|
| Auto sur machine « forte », ou qualité « ultra » | après la première image, au calme : les cartes utiles sont lues (site : 28,3 Mo en 17 fichiers, à la demande), les programmes compilés en tâche de fond sur des doubles, huit matières à la fois, puis échangés ; ce qu'on voit du robot affiché passe d'abord (équipé 3,4 s après le départ au calme sur une RTX 4080 SUPER), les autres robots suivent en 10 s environ ; aucune image de plus de 25 ms pendant ce travail au calme, jusqu'à 0,2 s sur une machine chargée |
| toute autre machine ou qualité | rien n'est lu, calculé ni compilé ; le rendu de référence ne change pas |
| « ultra » puis « haute » | un uniforme (`phK`) rend le rendu de référence, sans recompiler |
| `?matieres=0` | jamais de matières photo (pour comparer avant et après) |

Les cartes ne sont **pas versionnées** (binaires calculés). Sans elles, `construire.py` construit un atelier sans matières photo.

```
outils/.venv/Scripts/python.exe outils/modeles/matieres_photo.py            # toutes les cartes (quelques minutes, numpy et Pillow)
outils/.venv/Scripts/python.exe outils/modeles/matieres_photo.py --seules tour,fil --planche captures/…
py -3.12 outils/construire.py --site ; py -3.12 outils/construire.py
```

Fichier autonome : les cartes réduites (512 px, 2,2 Mo) n'y entrent que s'il reste sous 50 Mo ; sinon `construire.py` le dit et les laisse dehors.

## 2. Principe

1. **Des pentes, pas des images.** Une carte est un carré raccordable qui couvre une surface réelle connue (en mm). Ses canaux R et G sont la
   pente de la surface, calculée d'après les paramètres du procédé (avance, rayon de bec, taille de grain). B porte une hauteur ou un masque, A un écart de rugosité.
2. **Ce que l'œil ne sépare plus devient de la rugosité.** Une carte réduite perd de la variance de pente ; chaque carte porte cette perte, niveau par niveau, et le
   nuanceur la rend à la rugosité **avec son sens** (Olano et Baker, *LEAN Mapping*, I3D 2010). De loin, un arbre tourné garde donc son reflet étiré en travers des stries.
3. **Un reflet qui a un sens.** Lampes : GGX anisotrope (Burley 2012 ; Heitz, JCGT 2014). Reflets du studio : onze lectures réparties le long de la direction étirée,
   aux quantiles de la loi des pentes. Courbure plus petite que le pixel : Tokuyoshi et Kaplanyan 2019.
4. **L'axe de chaque pièce est retrouvé sur sa forme** (`phmAxes`, dans un fil à part) : l'axe d'une surface de révolution est la droite que coupent toutes ses normales
   (complexe linéaire : Pottmann et Randrup, *Computing* 1998). Les stries d'une vis tournent autour de cette vis, même au milieu d'une bride.
   Une surface n'est « tournée » que si ses flancs font au moins 200° de tour à un même rayon ; au-delà de ce rayon (plaque percée, bride carrée), la pièce est fraisée. Une face n'a donc qu'une matière.
5. **Des défauts discrets** : micro-rayures à deux échelles, traces de doigts, poussière dans les creux, film d'huile près des joints, arêtes usées ou éclaircies.
6. **Une fiche est une ligne de table** : une seule famille de programmes pour toutes les matières. `PHM_GLSL` (`phSurface`) ne dépend pas de three.js : le moteur
   de lumière photo lit les mêmes cartes et les mêmes fiches.
7. **L'occlusion par sommet est corrigée** : un long triangle étalait sur toute sa longueur l'ombre d'un seul sommet (rais sombres autour des trous des carters).
   La carte de normales cuite, agrandie, passe par un filtre B-spline : un chanfrein de deux texels montrait l'escalier de ses pixels.

## 3. Cartes

| Carte | Tuile (mm) | Ce qu'elle représente | D'où viennent les cotes |
|---|---|---|---|
| tour | 8 × 48 | tournage de finition : avance 0,125 mm, bec r 0,8 mm, crête f² / 8 r = 2,4 µm, usure du bec, arrachements | géométrie de coupe [1] ; usure et arrachements DÉDUIT |
| rectif | 5 × 40 | traits d'abrasif parallèles | DÉDUIT (Ra visé 0,2 à 0,4 µm) |
| fraise | 32 × 32 | surfaçage de finition : une crête par dent, espacée de l'avance par dent [9] ; fraise de Ø 50, 0,16 mm par dent, retour de fraise croisé, raccord entre deux passes ; Ra calculé sur la carte 0,5 µm (tournage : 0,85) | cotes DÉDUIT ; ordre de grandeur courant : fraisage 0,8 à 6,3 µm, tournage 0,2 à 6,3 µm [10], donc une passe fine |
| bille | 8 | microbillage, empreintes de 50 à 150 µm | DÉDUIT |
| fonderie | 48 | peau de fonderie : grain de 0,2 à 0,5 mm, piqûres rares | DÉDUIT |
| orange | 64 | peau d'orange : ondes courtes 0,3 à 1,2 mm, longues 1,2 à 12 mm | bandes de mesure wave-scan [2] ; amplitudes DÉDUIT ; 9 grains de poussière par tuile (70 se répétaient à l'œil), force 1,35 (2,4 : martelé ; 1,0 : presque du plastique) |
| poudre | 16 | peinture texturée des carters de moteur | DÉDUIT |
| plastique | 12 | moule étincelé, VDI 3400 réf. 27, Ra 2,24 µm | [3] |
| elastomere | 24 | élastomère moulé, voile clair | DÉDUIT |
| conversion | 10 | oxydation noire, phosphatation : tapis de cristaux | cristaux de 2 à 10 µm mesurés, jusqu'à 25 µm [4] ; la carte montre des amas de 10 à 40 µm, DÉDUIT |
| fil | 7,2 × 28,8 | 16 spires de fil émaillé de 0,45 mm, vernis d'imprégnation | fil : fiche du servomoteur ; vernis DÉDUIT |
| toles | 11,2 × 44,8 | tôles de 0,35 mm vues par la tranche : bord roulé, bande cisaillée, bande arrachée, joint de vernis | épaisseur 0,35 mm, revêtement C-5 de 1 à 3 µm par face [5] ; profil de découpe DÉDUIT |
| pcb | 48 | pistes, plan de masse, vias, plages étamées, sérigraphie (tracé par un routeur à grille) | dessin DÉDUIT, ne copie aucun circuit |
| friction | 16 | fibres coupées dans une résine chargée | DÉDUIT |
| rayures | 32 | micro-rayures de manutention | DÉDUIT |
| depots | 128 | doigts, poussières, huile ; crêtes de 0,45 mm | espacement moyen des crêtes 0,41 à 0,46 mm [6] |
| carbone | 16 | sergé 2 × 2, mèches de 2 mm sous résine | DÉDUIT |

Le tableau exact (tuile, pentes, pertes) est dans `glb_site/matieres/cartes.json`.

## 4. Matières

Réflectance d'un métal à incidence normale : (n − 1)² + k² sur (n + 1)² + k², moyennée sur trois bandes (610, 550 et 465 nm environ), indices de
refractiveindex.info [7]. Isolants : 0,04 à 0,05 (indice 1,5 à 1,57), DÉDUIT de la famille du polymère. Rugosités alpha : DÉDUIT, réglées au banc.

| Fiche | Emploi dans l'atelier | Réalité, procédé | Réflectance R / V / B |
|---|---|---|---|
| acier, cage_tole, ressort | arbres, brides, cages, ressorts | acier au carbone tourné, embouti, étiré | fer 0,527 / 0,513 / 0,498 (Johnson et Christy 1974) |
| acier_rectifie, bille_acier | portées, bagues, vis à billes, galets | acier au chrome rectifié ou rodé | entre fer et chrome 0,553 / 0,555 / 0,556 |
| acier_sombre, acier_brunit, vis_acier | culasses, visserie | oxydation noire : magnétite sur acier | magnétite 0,165 / 0,163 / 0,167 (Querry 1985), assombrie par l'huile |
| acier_phosphate | vis du SCARA | phosphatation au manganèse : cristaux mats | isolant 0,05, gris foncé DÉDUIT |
| alu, alu_brut, fonte_brute | brides, poulies, carters | aluminium tourné, fraisé, moulé | aluminium 0,908 / 0,916 / 0,921 (Rakić 1995), réduit par l'oxyde et la rugosité (DÉDUIT) |
| alu_usine, alu_usine_noir | plats, flasques, moyeux et plaques du 2R, pièces taillées du Delta | aluminium taillé dans la masse, anodisé mince : stries de fraise sur les plats et les chants, tournage dans les alésages et sur les moyeux ; rugosité alpha 0,145 DÉDUIT | teintes de l'atelier |
| alu_noir, anodise, noir_moteur | moteurs, profilés d'outils | alumine poreuse teintée sur aluminium billé | isolant 0,05 à 0,067 ; teintes de l'atelier |
| laiton, bronze, cuivre | connecteurs, bagues | tournage | laiton 70/30 0,872 / 0,767 / 0,483 (Querry 1985) ; cuivre 0,883 / 0,628 / 0,545 (Johnson et Christy 1972) |
| zingue, etain, codeur_piste | visserie des bâtis, bornes, piste du codeur | zingage, étamage, chrome ou nickel sur verre | zinc 0,75 / 0,77 / 0,77 (Querry 1985) ; nickel 0,687 / 0,639 / 0,578 (Johnson et Christy 1974) |
| fonte, gris_fonte, peinture_fonte | corps moulés bruts ou peints | sable ou coquille, grenaillé | DÉDUIT |
| jaune_fanuc, peinture, peinture_blanche, noir_marquage, peinture_noire | carters peints, marquages | peinture liquide ou poudre, peau d'orange | isolant 0,042 ; teintes de l'atelier, blanc de réflectance 0,54 DÉDUIT ; film brillant (rugosité alpha 0,045 à 0,06) dont la peau d'orange ondule le reflet sans le flouter, DÉDUIT |
| cuivre_emaille | bobinages | fil émaillé verni, imprégné | cuivre vu à travers un vernis ambré, DÉDUIT |
| toles | stators, rotors | tôles magnétiques découpées, empilées | fer, DÉDUIT |
| pcb, puce, puce_circuit | cartes, composants | verre-époxy, vernis épargne, boîtiers moulés | isolant 0,042 à 0,047 ; verts DÉDUIT |
| plastique, plastique_c, polyamide, noir_mat, resine_brute | connecteurs, capots, cages | injection, moule étincelé | isolant 0,045 ; noir_mat (couvercles d'axe) : rugosité alpha 0,42, DÉDUIT, un couvercle mat reste noir sous une boîte à lumière |
| caoutchouc, courroie, silicone, gaine_pvc, tuyau_pu | joints, courroies, câbles, tuyaux | élastomère moulé, gaine extrudée | isolant 0,035 à 0,045 |
| friction, graisse, aimant_n / s | freins, dentures, aimants | garniture, graisse, ferrite ou NdFeB peint (code couleur N / S pédagogique) | DÉDUIT |
| carbone_tissu, carbone_tige | bras et biellettes du Delta | sergé sous résine ; tube tiré | isolant 0,05 |
| verre_poli, del | disque du codeur, voyants | verre, résine claire | 0,043 (indice 1,52) |
| imprime, plaque_alu | étiquettes, plaques signalétiques | film imprimé ; aluminium anodisé imprimé | isolant 0,045 à 0,05 |

Le nom de matière (GLB, `T.M`, `PXM`, inspecteur) mène à la fiche par `PHM_NOMS` ; une pièce peut avoir la sienne (`PHM_PIECES` : piste du codeur, billes, cages, puces).
**Noirs** (DÉDUIT, réglés à l'œil pour se départager dans l'écorché ; réflectance diffuse, rugosité alpha) : moteur 1,1 % légèrement bleuté et satiné (0,12) ; aluminium anodisé 1,9 % à
reflet plus fort (0,11) ; plastique moulé 2,2 % mat (0,42) ; courroie 2,3 % mate (0,34) ; caoutchouc 2,7 % légèrement chaud (0,30).
**Matières arrivées avec la réunion des chantiers** : gaine rouge → `gaine_pvc` ; étiquettes et encre des moteurs → `imprime` ; graisse SK-2 → `graisse` ; aluminium usiné du SCARA → `anodise`, son pied → `peinture_fonte`.
**Traces d'usage** : poussière (surtout dans les creux), doigts sur les métaux polis et les anodisations, film d'huile, rayures (`po`, `do`, `hu`, `ra`), arêtes (`ar`) : éclaircies sur une peinture, usées
sur une couche d'oxyde, polies par le contact sur l'acier, l'aluminium et la fonte nus (rugosité alpha 0,03 à 0,13). Doses DÉDUIT, à peine visibles à la distance normale.
**Ajouter une matière** : une ligne dans `PHM_FICHES`, son nom dans `PHM_NOMS` s'il diffère, puis le banc.

## 5. Banc d'essai

`py -3.12 outils/captures/banc_matieres.py captures/<date>_<sujet>` donne :
- `banc_toutes.png` : toutes les fiches sur une bille, un moyeu tourné et un bloc, dans la page ;
- `banc_page.png` et `banc_cycles.png` : douze matières sans défauts, dans la page et dans Cycles (512 rayons par pixel, chaque strie suivie), même
  éclairage, même courbe de tons, pièces qui ne se voient pas entre elles ; `ecarts.json` compare couleur moyenne et contraste ;
- `banc_cycles_complet.png` : la même scène avec ombres et reflets mutuels. La différence avec la page est la part du moteur de lumière photo.

Résultats du 2026-12-22 (moyenne en sRGB 8 bits, plus grand écart des trois canaux) :

| Matière | Moyeu tourné, page / Cycles | Écart | Bloc fraisé, page / Cycles | Écart |
|---|---|---|---|---|
| acier | 157 156 154 / 155 154 153 | 2 | 182 181 180 / 182 182 182 | 2 |
| acier_rectifie | 152 152 151 / 148 147 147 | 5 | 184 184 183 / 182 182 182 | 2 |
| acier_brunit | 55 55 57 / 54 54 56 | 1 | 68 68 71 / 68 68 72 | 1 |
| inox | 158 157 155 / 156 155 154 | 2 | 189 188 187 / 184 184 183 | 5 |
| alu | 187 187 188 / 182 182 183 | 5 | 209 210 211 / 208 209 210 | 1 |
| laiton | 189 183 157 / 183 178 154 | 6 | 212 207 185 / 210 206 185 | 2 |
| alu_brut | 169 170 171 / 168 168 169 | 2 | 198 199 201 / 198 199 201 | 0 |
| anodise | 104 108 115 / 105 110 116 | 2 | 131 137 145 / 132 138 146 | 1 |
| jaune_fanuc | 239 214 107 / 240 214 107 | 1 | 247 228 133 / 246 226 131 | 2 |
| noir_moteur | 60 61 62 / 62 62 63 | 2 | 72 73 75 / 74 74 77 | 2 |
| plastique | 231 230 228 / 231 230 227 | 1 | 239 238 237 / 238 237 236 | 1 |
| caoutchouc | 52 52 52 / 55 55 54 | 3 | 64 64 65 / 68 68 68 | 4 |

Écart de couleur : 0 à 6 / 255. Le contraste du grain sur les faces est un peu plus faible dans la page (0,2 à 3,7 contre 0,5 à 4,8 en écart type) : le reflet
y est la moyenne des stries sous le pixel, là où Cycles garde un léger scintillement.

## 6. Limites connues

- Pas de reflet d'une pièce dans l'autre ni d'ombre de contact en temps réel : seul le moteur de lumière photo les calcule (`?photo=1`).
- Les aimants restent rouges et bleus (choix pédagogique) ; un vrai aimant est nickelé ou recouvert d'époxy grise.
- Une pièce que la pelure ou l'écorché rend translucide (opacité sous 60 %) garde le rendu simple.

## Sources

1. Hauteur théorique de crête en tournage Rt = f² / (8 r) : UTEC, *Surface Finish, Function, and Cost* (resources.utec.co) ; géométrie de l'arc de bec.
2. BYK-Gardner, *wave-scan 3*, manuel d'utilisation, et *Orange Peel* (byk-instruments.com) : SW 0,3 à 1,2 mm, LW 1,2 à 12 mm.
3. VDI 3400, réf. 27 = Ra 2,24 µm : tables HLH Rapid et vdi3400.com.
4. *Modified Manganese Phosphate Conversion Coating on Low-Carbon Steel* (2020, cristaux de 1 à 5 µm) ; *Manganese Phosphatizing Coatings: The Effects of
   Preparation Conditions on Surface Properties* (2 à 10 µm) ; brevet US 7 666 266 (jusqu'à 25 µm).
5. thyssenkrupp, *powercore*, gamme non orientée (M250-35A : 0,35 mm ; C-5 : 1 à 3 µm par face) ; Cogent, *Non-Oriented Fully Processed*, 2003.
6. *Analysis of Ridge-To-Ridge Distance on Fingerprints*, résumé NCJRS (0,46 mm, hommes ; 0,41 mm, femmes).
7. refractiveindex.info : P. B. Johnson et R. W. Christy, *Phys. Rev. B* 6 (1972) et 9 (1974) ; A. D. Rakić, *Appl. Opt.* 34 (1995) ; M. R. Querry, *Optical constants* (1985).
8. M. Olano et D. Baker, *LEAN Mapping*, I3D 2010 ; B. Burley, *Physically Based Shading at Disney*, 2012 ; E. Heitz, *JCGT* 3 (2014) ; Y. Tokuyoshi et
   A. S. Kaplanyan, *Improved Geometric Specular Antialiasing*, I3D 2019 ; H. Pottmann et T. Randrup, *Rotational and helical surface approximation*, *Computing* 60 (1998).
9. Sandvik Coromant, *Milling surface generation* (sandvik.coromant.com, consulté le 2026-12-23) : chaque dent laisse une crête, large de l'avance par dent ; sa profondeur dépend du diamètre et de l'avance.
10. Plastiform, *Surface Finish Chart* (plastiform.info, consulté le 2026-12-23) : tournage, Ra de 0,2 à 6,3 µm environ. Fraisage, 0,8 à 6,3 µm : tableaux secondaires concordants, norme ASME B46.1 non consultée.
