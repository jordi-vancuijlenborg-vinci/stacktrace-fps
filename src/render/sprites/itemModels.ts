import type { PickupKind } from '../../game/pickups';
import { createPainter, materials, type SpriteFrame } from './painter';
import { createHealthModel } from './pickupModels';

const frameSize = 64;
const spinFrames = 24;
/** Le regard traverse l'objet par petits pas, de l'avant vers l'arrière. */
const rayStep = 0.03;
const rayReach = 1.1;
/** Ces objets sont gris comme les murs : un large halo noir les en détache. */
const haloWidth = 4;

/** Luminosité de chaque symbole. Le point est vide. */
const tones: Readonly<Record<string, number>> = { '#': 1, '+': 0.42, '-': 0.12 };

interface Drawing {
  readonly rows: readonly string[];
  /** Largeur d'un pixel du dessin, dans une image large de 2. */
  readonly pixel: number;
  readonly thickness: number;
}

const doc: Drawing = {
  pixel: 0.1,
  thickness: 0.05,
  rows: [
    '##########...',
    '##########+..',
    '##------##++.',
    '#############',
    '##---------##',
    '#############',
    '##-------####',
    '#############',
    '##---------##',
    '#############',
    '##-----######',
    '#############',
    '##---------##',
    '#############',
    '##----#######',
    '#############',
  ],
};

const key: Drawing = {
  pixel: 0.12,
  thickness: 0.13,
  rows: [
    '.######.',
    '########',
    '###..###',
    '##....##',
    '###..###',
    '########',
    '.######.',
    '...##...',
    '...##...',
    '...##...',
    '...#####',
    '...##.##',
    '...##...',
    '...#####',
    '...##.##',
  ],
};

/** Boîte de blocs try, étiquetée d'une paire d'accolades. */
const ammo: Drawing = {
  pixel: 0.115,
  thickness: 0.42,
  rows: [
    '###############',
    '#-------------#',
    '#---##---##---#',
    '#--##-----##--#',
    '#--##-----##--#',
    '#-##-------##-#',
    '#--##-----##--#',
    '#--##-----##--#',
    '#---##---##---#',
    '#-------------#',
    '###############',
  ],
};

const tryCatch: Drawing = {
  pixel: 0.082,
  thickness: 0.13,
  rows: [
    '#################.......',
    '##################......',
    '-------------------.....',
    '#################+++....',
    '##################+++...',
    '......+++++++..##++++...',
    '......+++++++..#.#++++..',
    '...............##.+++++.',
    '...................+++++',
    '....................++++',
  ],
};

/** Détonateur, avec sa flèche de retour en arrière. */
const gitRevert: Drawing = {
  pixel: 0.105,
  thickness: 0.36,
  rows: [
    '..###########..',
    '..###########..',
    '......+++......',
    '......+++......',
    '......+++......',
    '.#############.',
    '###############',
    '##-----------##',
    '##---#-------##',
    '##--########-##',
    '##---#-----#-##',
    '##---------#-##',
    '##----######-##',
    '##-----------##',
    '###############',
  ],
};

/** Donne de l'épaisseur à un dessin, vu sous un angle donné autour de la verticale. */
function createFrame({ pixel, rows, thickness }: Drawing, angle: number): SpriteFrame {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const width = rows[0]?.length ?? 0;
  const frontLight = 0.75 + 0.25 * Math.abs(cos);
  const sideLight = 0.35 + 0.25 * Math.abs(sin);
  const painter = createPainter(frameSize);
  painter.each((x, y) => {
    const row = rows[Math.floor((1 - y) / pixel + rows.length / 2)];
    if (row === undefined) return null;
    let isInside = false;
    for (let depth = -rayReach; depth <= rayReach; depth += rayStep) {
      const wasInside = isInside;
      isInside = Math.abs(x * sin + depth * cos) <= thickness;
      if (!isInside) continue;
      const tone = tones[row[Math.floor((x * cos - depth * sin) / pixel + width / 2)] ?? '.'];
      if (tone === undefined) continue;
      // Entré par la face avant, le regard voit le dessin. Sinon il voit la tranche.
      return { tone: wasInside ? sideLight : tone * frontLight, material: materials.white };
    }
    return null;
  });
  return painter.finish(haloWidth);
}

function createSpinningModel(drawing: Drawing): readonly SpriteFrame[] {
  return Array.from({ length: spinFrames }, (_, index) => createFrame(drawing, (index / spinFrames) * Math.PI * 2));
}

export interface ItemModel {
  readonly frames: readonly SpriteFrame[];
  /** Portion de tour que couvre la suite d'images. */
  readonly turns: number;
}

/** Les deux documentations sont identiques à l'œil : il faut l'ouvrir pour savoir. */
export function createItemModels(): Readonly<Record<PickupKind, ItemModel>> {
  const docModel = { frames: createSpinningModel(doc), turns: 1 };
  return {
    health: { frames: createHealthModel(), turns: 0.5 },
    outdatedDoc: docModel,
    freshDoc: docModel,
    tryCatch: { frames: createSpinningModel(tryCatch), turns: 1 },
    ammo: { frames: createSpinningModel(ammo), turns: 1 },
    gitRevert: { frames: createSpinningModel(gitRevert), turns: 1 },
    key: { frames: createSpinningModel(key), turns: 1 },
  };
}
