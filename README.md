# STACKTRACE

Un FPS absurde, rendu entièrement en caractères ASCII, dans le navigateur.

Tu es le stagiaire. On t'a confié le ticket n° 4217 : « un petit bug ». Priorité basse, échéance hier. Le bug se trouve au fond d'un monolithe legacy, et il n'est pas seul.

![Un StackOverflowError rouge et une croix de soin verte face au joueur, armé de console.log](docs/screenshot.png)

## Jouer

```sh
npm install
npm run dev
```

Puis ouvre <http://localhost:5173>.

| Action | Commande |
|---|---|
| Se déplacer | ZQSD, WASD ou flèches haut et bas |
| Regarder | souris ou flèches gauche et droite |
| Tirer | clic ou Espace |
| Courir | Maj |
| Pause | Échap |
| Précision de l'image | P |
| Couper ou remettre le son | M, ou le haut-parleur des menus |
| Volume, de 0 à 100 % | curseur des menus |
| Recommencer | R |

## Les bugs

- **NullPointerException** : presque invisible de loin, fonce dès qu'elle te voit.
- **StackOverflowError** : se divise en deux quand on la touche.
- **MemoryLeak** : lente, mais grossit tant que personne ne la corrige.
- **ConcurrentModificationException** : existe à deux endroits et saute de l'un à l'autre.

Pour tenir le coup, ramasse les croix vertes : c'est du café. Quelques-unes sont posées dans le niveau, d'autres tombent des bugs corrigés.

Ton arme : `console.log`. Dégâts faibles, munitions infinies, hélas.

## État du projet

La version 0.1.0 contient une première version du niveau 1, les quatre bugs et le pistolet. Suivront le fusil `try/catch`, les objets, les portes à clé SSH, les deux autres niveaux et le boss final, un fichier Excel utilisé en production.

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
