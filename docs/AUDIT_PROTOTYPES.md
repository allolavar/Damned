# Audit de la reprise de Damned Bastard Chess

Point de départ sur GitHub, branche `main` au commit `2a1c6f7`.

| Partie du dépôt | État constaté |
| --- | --- |
| `prototype/` | Premier moteur jouable contre l’IA ou à deux. Le plateau est en HTML/SVG et la couche Slenth produisait des images fixes via un contexte WebGL séparé. |
| `prototype-3d/` | Deuxième moteur avec scène Three.js partagée, obstacles, trois environnements, caméra libre et isométrique. La version ajoutait campagne, boutique, boosters, quêtes, profil et sauvegarde locale. Le modèle procédural de Slenth était incorporé à la page en base64. |
| `tools/build_slenth.py` et `.github/workflows/build-slenth.yml` | [L’exécution 44904544255](https://github.com/allolavar/Damned/actions/runs/44904544255) a généré le GLB, puis a échoué à l’étape qui devait le commiter et le pousser. Le GLB a ensuite été ajouté au dépôt par le commit `2a1c6f7`. |
| `assets/` | Neuf plateaux exportés et deux séries de sprites d’obstacles forestiers. Le prototype WebGL dessine ses équivalents en code. Le nouveau plateau de secours réutilise les sprites d’obstacles. |
| `docs/` | Les classes RPG, statistiques, équipements et compétences restent partiellement définis. Le jeu emploie les règles tactiques implémentées dans les prototypes. |

Le navigateur de test reproduisait un blocage au démarrage de la version 3D quand le CDN de Three.js ne répondait pas. Le nouveau prototype charge Three.js depuis le dépôt. Une seule scène WebGL affiche la partie et calcule les vignettes des pièces génériques. Le plateau de secours joue la même partie lorsque WebGL est indisponible.

## Héros et visuels

| Héros | Références | Case de départ |
| --- | --- | --- |
| Slenth | `Slenth.png`, `Slenth et Piz.jpg` | e2 |
| Piz | `piz.jpg`, `Slenth et Piz.jpg` | d2 |

Les deux personnages utilisent le même registre de démarrage en pion. Les quatre poses par héros sont des WebP transparents de 448 × 448 pixels, à placer dans `prototype/assets/heroes/`. La convention de fichier est `<heroId>-<idle|move|attack|hit>.webp`. La chute réutilise la pose d’impact. Les cheveux et le tissu de Piz changent de position entre les poses, avec une oscillation du sprite complet au repos. Chaque personnage a sa propre fiche et conserve son identifiant lors du changement de rôle.

Les références visuelles du projet de Shalan, Léonen, Jokash et Ritchard ont été examinées. Les fiches DOCX couvrent principalement Estria et la bible situe Slenth sur la branche Terre. Les images de Slenth et Piz servent de références d’apparence pour ce lot. Des modèles GLB réellement skinnés, des animations secondaires articulées, des compétences propres aux héros et des évolutions vers d’autres classes restent à produire ou à définir. La promotion existante en Dame demeure la seule évolution de rôle en jeu.
