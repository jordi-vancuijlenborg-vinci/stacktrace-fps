# STACKTRACE

Un FPS absurde, rendu entièrement en caractères ASCII, dans le navigateur.

Tu es le stagiaire. On t'a confié le ticket n° 4217 : « un petit bug ». Priorité basse, échéance hier. Le bug se trouve au fond d'un monolithe legacy, et il n'est pas seul.

![Un StackOverflowError rouge et une croix de soin verte face au joueur, armé de console.log](docs/screenshot.png)

## Jouer

```sh
npm install
npm run dev
```

Puis ouvre <http://localhost:5173>. Il faut un clavier et une souris : sur un téléphone, le jeu le dit et ne démarre pas.

| Action | Commande |
|---|---|
| Se déplacer | ZQSD, WASD ou flèches haut et bas |
| Regarder | souris ou flèches gauche et droite |
| Tirer | clic ou Espace |
| Changer d'arme | 1, 2, 3 ou molette |
| Courir | Maj |
| Pause | Échap |
| Précision de l'image | P |
| Couper ou remettre le son | M, ou le haut-parleur des menus |
| Volume, de 0 à 100 % | curseur des menus |
| Recommencer | R, puis R pour confirmer |

## Les bugs

- **NullPointerException** : presque invisible de loin, fonce dès qu'elle te voit.
- **StackOverflowError** : se divise en deux quand on la touche.
- **MemoryLeak** : lente, mais grossit tant que personne ne la corrige.
- **ConcurrentModificationException** : existe à deux endroits et saute de l'un à l'autre.
- **`budget_FINAL_v7(2).xlsx`** : le boss. Il lance des `#REF!`, s'enregistre sous un nouveau nom dès qu'il va mal, et personne ne sort tant qu'il est ouvert.

## Le matériel

- **`console.log`** : dégâts faibles, munitions infinies, hélas.
- **`try/catch`** : un fusil. Dévastateur de près, décoratif de loin.
- **`git revert`** : annule tous les bugs de la pièce. Très rare, et il ne sert qu'une fois. Le boss, lui, n'y perd que des plumes.
- **Étoile dorée** : quelqu'un a mis une étoile à ton dépôt. Pendant 20 secondes, ton ego te rend invincible, et ton arme tire toute seule.
- **Croix vertes** : du café, qui rend de la vie. Quelques-unes sont posées dans le niveau, d'autres tombent des bugs corrigés.
- **Documentation** : une armure, presque toujours périmée. On ne le sait qu'après l'avoir ouverte.
- **Clés SSH** : une par porte. Sans elle : `Permission denied (publickey)`.
- **Murs `// ne pas toucher`** : ne pas toucher.

## État du projet

Le jeu se joue du début à la fin, en trois niveaux. L'équipement passe de l'un à l'autre :

1. Les microservices dont personne n'avait besoin
2. Le monolithe Java 8
3. La cave de 1998, où attend un fichier Excel utilisé en production

Un niveau débloqué le reste : le navigateur retient la progression et l'équipement, et l'écran d'accueil propose de reprendre.

Le stage se termine par une évaluation, calculée sur l'ensemble des niveaux. Les redémarrages comptent.

Pendant le développement, `http://localhost:5173/?niveau=3` commence directement au niveau 3, et `http://localhost:5173/?boss` devant la porte du boss.

## Technique

TypeScript strict et Vite, sans moteur de jeu ni dépendance à l'exécution.

- Raycasting DDA sur une grille, sprites masqués par un z-buffer par colonne.
- Affichage sur un canvas 2D, à partir d'un atlas de glyphes calculé au démarrage.
- Simulation à pas fixe, séparée du rendu : elle émet des événements que l'affichage et le son consomment.
- Sprites et sons générés par le code, sans fichier image ni audio.
- Valeurs d'équilibrage regroupées dans `src/config/balance.ts`.

```sh
npm test          # tests unitaires
npm run test:e2e  # tests dans Chromium (une fois : npx playwright install chromium)
npm run build     # build statique dans dist/
```

## Auteur

Jordi van Cuijlenborg

Police des textes : [Monocraft](https://github.com/IdreesInc/Monocraft) d'Idrees Hassan, réduite aux caractères utilisés, sous [licence OFL 1.1](public/fonts/Monocraft-LICENSE.txt).
