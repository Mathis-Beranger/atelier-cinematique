# Ateliers industriels : construction des postes, sources et parts déduites

Code : `src/postes/` (`stations.js` : les postes des 15 ateliers ; `cellule.js` : cellule, convoyeurs, tables, armoire, cartons, palettes ;
`postes.js` : outils et pièces). Les cotes de travail des postes (`WORKS`, `src/app/05_programme.js`) commandent la forme : hauteurs de prise,
emprises, dessus des palettes. Tout le reste est du dessin, construit autour d'elles.

## Éléments communs

| Élément | Fonction | Construction | Source |
|---|---|---|---|
| Profilé d'aluminium | `pxSection`, `pxProfil` | section 30 × 30 à quatre rainures de 8, extrudée ; mise à l'échelle pour 14, 22, 24 et 40 | Bosch Rexroth, profilé 30 × 30, rainure 8 (3842990724) pour le côté et l'ouverture ; lèvre, chambre, fond et alésage DÉDUITS |
| Équerre, platine de pied | `pxEquerre`, `pxPlatine` | équerre de fonderie à deux voiles et deux vis ; platine à quatre goujons, rondelles et écrous | DÉDUIT |
| Grillage du 6 axes | `pxGrillage`, `pxFils` | fils soudés verticaux φ 3 tous les 30 mm, horizontaux φ 2,5 tous les 50 mm, cadre de tube 30 × 20 noir ; fils en volume sur une machine forte, image transparente ailleurs | Axelent, X-Guard, panneau « Contour » (fils, maille, cadre, RAL 9011) ; poteaux de 50, platines et pattes DÉDUITS |
| Écrans de polycarbonate | `pxGarde`, `pxCellule` | profilés de 30, joint noir autour de chaque vitre | DÉDUIT |
| Convoyeur à bande | `pxConvoyeur`, `pxBande` | bande sans fin de 2,4 mm sur deux tambours φ 32, sole de glissement, longerons, paliers à tendeur, guides réglables, cellule photoélectrique et réflecteur | DÉDUIT |
| Convoyeur à rouleaux | `pxConvoyeur(…, rouleaux)` | rouleaux φ 28 au pas de 34, dessus à la cote du poste, longerons en tôle pliée | DÉDUIT |
| Motoréducteur | `pxMotoreducteur` | réducteur, moteur à ailettes, capot de ventilateur, boîte à bornes, presse-étoupe, câble jusqu'au sol | DÉDUIT |
| Carton | `pxCarton` | caisse américaine : refente des rabats, ruban, pictogrammes « haut » et « fragile », étiquette | ISO 780 pour les pictogrammes (redessinés, pas tracés d'après la norme) ; le reste DÉDUIT |
| Circuit imprimé | `pxCarteMat` | vernis, plan de masse, pistes à 45°, trous métallisés, sérigraphie, mires ; dessin déterministe | DÉDUIT |

## Postes

- **Colle** : coque en ABS en relief bas (1,4 mm : la buse passe à z = 3), posage à trois pions fixes et deux poussoirs (principe isostatique 3-2-1). DÉDUIT.
- **Presse** : les deux flexibles du vérin arrivent sur un bloc foré vissé à la table ; barrière immatérielle à connecteurs M12. DÉDUIT.
- **Soudure** : le faisceau de la torche suit le robot (`pxFaisceau`, appelé par `wkAnim`) : courbe d'Hermite de longueur constante (1 150 mm), de la torche à
  la prise du dévidoir ; elle ne connaît pas les obstacles. Câble de masse et pince, tuyau de gaz jusqu'au flanc du dévidoir, chaîne d'arrimage de la bouteille. DÉDUIT.
- **Palettisation** : le programme impose un dessus à 140 mm pour une palette de 180 × 180 : deux palettes de 70 empilées, plus proches des proportions réelles.
- **Tour** : socle ventilé et trappe, interrupteur général, pupitre sur charnières avec son câble. DÉDUIT.
- **Vissage** : distributeur à trémie vitrée, vis en vrac, vis rangées sur le rail à la cote de prise. DÉDUIT.

## Règles

- Aucun câble ni tuyau ne s'arrête dans le vide : il finit sur un raccord, un presse-étoupe ou un passe-câble (`pxPasse`).
- Les matières viennent de `pxm` : elles reçoivent les surfaces photo sur une machine forte, et deux pièces de même matière partagent un appel de dessin.
- Au plus 300 appels de dessin par atelier au palier « haute ».

## Machines modestes

Hors machine forte (`machineForte()`), le poste est le même mais se dessine à moindre coût : grillage en texture découpée au lieu des fils, matières
presque pareilles confondues (`PX_SOBRE`, `src/postes/postes.js`), petits arrondis en un seul pas (`pxRound`, `rboxGeo`). Les étiquettes et le ruban des
cartons ne portent pas d'ombre, sur aucune machine. Règle : une matière nouvelle dans un poste est un appel de dessin de plus ; la confondre avec une
matière déjà présente, ou l'ajouter à `PX_SOBRE`.
