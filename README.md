# Damned Bastard Chess (Kingout)

Jeu d'échecs augmenté en fantasy, inspiré du manga *Damned Bastard*. Les pièces ont des classes, des compétences et un mana partagé, sur des plateaux 8 x 8 en vue isométrique.

## Principes du jeu

- Jeu d'échecs : les déplacements sont ceux des échecs (pas de statistique de vitesse).
- **Mana commun** à l'équipe : +1 point par tour, à investir dans la compétence d'une pièce (coût 1 à 4 points, avec temps de recharge).
- **Armes** : seule modification possible d'une pièce. L'équipement (armure, tenue) est un **skin** visuel.
- Chaque pièce peut attaquer 2 fois par tour au maximum.
- **Obstacles** sur le plateau : ils s'écroulent dès qu'ils sont touchés (voir `docs/DECORS_ET_OBSTACLES.md`).

## Contenu du dépôt

```
README.md
docs/
  CLASSES.md                  13 classes et sous-classes
  STATS_DE_BASE.md            6 statistiques de base
  DECORS_ET_OBSTACLES.md      plateaux, règle des obstacles, prompt ChatGPT
  STATUT_GDD.md               ce qui est défini et ce qui reste à décider
prototype/
  index.html                  prototype jouable (ouvrir dans un navigateur)
  board.jpg, forest.jpg       images de fond utilisées par la page
prototype-3d/
  index.html                  version 3D low poly (Three.js) avec accueil, campagne, boutique, boosters, quêtes
assets/
  plateaux/                   plateau_<theme>_iso.png (9 fichiers)
  obstacles/
    foret/                    foret_<objet>_<etat>.png (27 fichiers, sans socle)
    foret_avec_socle/         foret_socle_<objet>_<etat>.png (18 fichiers)
```

## Prototype jouable

`prototype/index.html` : plateau d'échecs fantasy jouable (contre l'IA ou à deux), avec PV, ATK, mana, niveaux, orientation des pièces (+50 % de dégâts dans le dos) et une compétence par type de pièce. Ouvrir le fichier dans un navigateur, en gardant `board.jpg` et `forest.jpg` dans le même dossier.

Pas encore dedans : classes, races, équipements, cartes, arbre complet des compétences.

## Version 3D low poly

`prototype-3d/index.html` : même base de règles, avec un plateau vu du dessus et des jetons, six types de pièces, des obstacles destructibles et les décors Forêt, Volcan et Neige. La caméra isométrique reste accessible depuis le plateau.

Autour du combat : écran d'accueil, profil (niveau, XP, or, cristaux), campagne de 8 missions notées sur 3 étoiles, boutique, boosters (raretés N / R / P / U / S), 3 objets de combat et 10 quêtes. La progression est enregistrée dans le navigateur (localStorage). Les prix, récompenses et niveaux des missions sont des valeurs de départ à équilibrer.

Le premier modèle procédural de Slenth, son générateur et leur workflow sont conservés comme références techniques. Les prototypes chargent les nouveaux sprites décrits ci-dessous.

## Où ranger les images

| Nom du fichier | Dossier |
|---|---|
| `plateau_*.png` | `assets/plateaux/` |
| `foret_socle_*.png` | `assets/obstacles/foret_avec_socle/` |
| `foret_*.png` (sans `socle`) | `assets/obstacles/foret/` |

## Thèmes de plateau

Mer, forêt, volcan, montagne, neige, désert, ruines, marais, ciel.

## Les six héros sur le plateau

Servir la racine du dépôt, par exemple avec `python -m http.server 8000`, puis ouvrir `/prototype-3d/`. Les six héros commencent comme pions : Jokash en b2, Shalan en c2, Piz en d2, Slenth en e2, Léonen en f2 et Ritchard en g2. L’écran **Personnages** permet de comparer leurs médaillons et leurs tenues en pied aux niveaux 1, 2 et 3. Le portrait du jeton suit le niveau réel du héros en partie. La fiche ouverte depuis le plateau montre la même tenue. Les autres pièces affichent un symbole d’échecs et les bordures portent la couleur du camp. Le prototype `/prototype/` monte le même registre de héros.

Le décor et les pièces génériques gardent leur rendu 3D. La vue **Figurines** sur `/prototype-3d/?pieces=figures` permet de comparer les jetons aux sprites transparents de Slenth et Piz sur le même jeu. La scène anime les positions, l'attaque, la réaction aux dégâts et la chute. Piz glisse au-dessus de sa case, avec une ombre ancrée au plateau. L'identité, les visuels et le niveau suivent la pièce lors de la promotion en Dame. Les autres branches de promotion restent à définir.

Si WebGL est indisponible, le jeu ouvre un plateau 2D dans la même partie, avec les mêmes règles et la même sauvegarde. Three.js r128 est fourni dans le dépôt sous licence MIT.

### Progression et animations

En partie, une élimination créditée donne 1 XP à un héros jusqu’au niveau 3. Les bonus déjà gagnés suivent Slenth et Piz quand ils sont promus en Dame. L’expérience des héros repart de zéro à chaque partie et l’expérience du profil conserve sa progression distincte.

Les deux moteurs utilisent le registre et les règles de `prototype/heroes.js`. Slenth et Piz disposent chacun de huit sprites WebP en 448 × 448 dans `prototype/assets/heroes/` avec la convention `<heroId>-<idle|move|attack|hit|death|skill|promotion|victory>.webp`. Le menu **Personnages** permet de regarder les poses. En jeu, elles sont déclenchées par les actions correspondantes. Les compétences de classe existantes restent la source des effets tactiques.

Vérifier le registre, les bonus, la promotion et la présence des assets avec `node --test tests/heroes.test.cjs`.

### Décors en volume et médaillons

La vue à jetons dispose de trois décors en volume. La Forêt est bordée de lanternes et de futaies, le Volcan de roches et d’un chenal incandescent, et la Neige de pins givrés et de cristaux. Le même quadrillage de 64 cases demeure jouable dans les trois thèmes.

L’onglet **Équipement**, disponible sur les fiches et en partie, permet de combiner neuf accessoires cosmétiques sur la tenue de départ de chaque héros. Les pièces visibles dans le cadrage du portrait apparaissent aussi sur le jeton. Les choix sont enregistrés dans le navigateur. **Tenue du niveau** rétablit l’illustration correspondant au niveau actuel.

### Essai de Slenth en 3D articulée

Dans `/prototype-3d/?pieces=figures`, Slenth charge un modèle GLB de 159 Kio depuis le dépôt. Pendant une partie, **Inspecter Slenth** rapproche la caméra. Faites glisser le plateau pour tourner autour de lui et utilisez **Échiquier** pour reprendre les commandes normales. L’inspection masque temporairement les figurines voisines qui pourraient obstruer le personnage.

Le modèle est un essai visuel avec un squelette de 20 articulations et huit animations. Le moteur monte le sprite existant si le GLB ne se charge pas. L’URL `/prototype-3d/?pieces=figures&slenth=sprite` affiche les figurines avec le sprite de Slenth.

Reconstruction avec Blender 4.3 et gltfpack 1.3 depuis la racine du dépôt.

```sh
blender -b --python tools/model_slenth_trial.py
mv prototype-3d/assets/slenth-trial.glb /tmp/slenth-uncompressed.glb
npm exec --yes --package gltfpack@1.3.0 -- gltfpack -i /tmp/slenth-uncompressed.glb -o prototype-3d/assets/slenth-trial.glb -si 0.24 -cc
node --test tests/*.test.cjs
```
