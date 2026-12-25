import { describe, expect, it } from 'vitest';
import { balance } from '../src/config/balance';
import { damagePlayer } from '../src/game/damage';
import type { Killer } from '../src/game/events';
import { summarizeRun, type RunSummary } from '../src/game/report';
import { createGame, stepGame, takeEvents, type GameState } from '../src/game/simulation';
import { text } from '../src/text/fr';
import { advanceGame, createTestLevel, idle, stepSeconds } from './helpers';

const { consoleLog, tryCatch } = balance.weapons;
const { docs } = balance.pickups;

function armed(...rows: string[]): GameState {
  const state = createGame(createTestLevel(...rows));
  state.weapons.push('tryCatch');
  state.weapon = 'tryCatch';
  state.ammo = 5;
  return state;
}

/** Vie perdue par le premier ennemi après un seul tir. */
function shootOnce(state: GameState): number {
  const [enemy] = state.enemies;
  if (enemy === undefined) throw new Error('aucun ennemi');
  const before = enemy.health;
  stepGame(state, { ...idle, fire: true }, stepSeconds);
  return before - enemy.health;
}

describe('try/catch', () => {
  it('se ramasse avec ses munitions et passe en main', () => {
    const state = createGame(createTestLevel('######', '#>w*.#', '######'));
    advanceGame(state, { forward: 1 }, 1);
    expect(state.weapon).toBe('tryCatch');
    expect(state.weapons).toEqual(['consoleLog', 'tryCatch']);
    expect(state.ammo).toBe(tryCatch.startAmmo + tryCatch.ammoPerBox);
  });

  it('fait très mal de près, presque rien de loin', () => {
    const near = shootOnce(armed('############', '#>.m.......#', '############'));
    const far = shootOnce(armed('############', '#>......m..#', '############'));
    expect(near).toBeGreaterThan(consoleLog.damage * 4);
    expect(far).toBeLessThan(near / 3);
  });

  it('ne divise qu’une fois une StackOverflowError, malgré ses nombreux projectiles', () => {
    const state = armed('#########', '#>...s..#', '#########');
    const [enemy] = state.enemies;
    if (enemy !== undefined) enemy.health = 500;
    shootOnce(state);
    expect(state.enemies).toHaveLength(2);
    expect(state.stats).toMatchObject({ shots: 1, hits: 1, tryCatches: 1 });
  });

  it('rend la main au console.log une fois vide', () => {
    const state = armed('####', '#>.#', '####');
    state.ammo = 1;
    advanceGame(state, { fire: true }, tryCatch.interval + 0.5);
    expect(state.ammo).toBe(0);
    expect(state.weapon).toBe('consoleLog');
    expect(takeEvents(state).filter((event) => event.type === 'ammoEmpty')).toHaveLength(1);
  });

  it('se choisit au clavier ou à la molette, seulement si on le possède', () => {
    const state = createGame(createTestLevel('####', '#>.#', '####'));
    stepGame(state, { ...idle, weaponSlot: 1 }, stepSeconds);
    stepGame(state, { ...idle, weaponStep: 1 }, stepSeconds);
    expect(state.weapon).toBe('consoleLog');
    state.weapons.push('tryCatch');
    stepGame(state, { ...idle, weaponSlot: 1 }, stepSeconds);
    expect(state.weapon).toBe('tryCatch');
    stepGame(state, { ...idle, weaponStep: 1 }, stepSeconds);
    expect(state.weapon).toBe('consoleLog');
    stepGame(state, { ...idle, weaponStep: -1 }, stepSeconds);
    expect(state.weapon).toBe('tryCatch');
  });
});

describe('documentation', () => {
  it('donne peu d’armure quand elle est périmée, beaucoup quand elle est à jour', () => {
    const state = createGame(createTestLevel('######', '#>p..#', '######'));
    advanceGame(state, { forward: 1 }, 0.5);
    expect(state.player.armor).toBe(docs.outdatedDoc);
    expect(state.stats).toMatchObject({ docs: 1, outdatedDocs: 1 });

    const lucky = createGame(createTestLevel('######', '#>j..#', '######'));
    advanceGame(lucky, { forward: 1 }, 0.5);
    expect(lucky.player.armor).toBe(docs.freshDoc);
    expect(lucky.stats.outdatedDocs).toBe(0);
  });

  it('absorbe une part des dégâts jusqu’à épuisement', () => {
    const state = createGame(createTestLevel('###', '#>#', '###'));
    const source = { kind: 'memoryLeak', position: { x: 1, y: 1 } } as const;
    state.player.armor = 15;
    damagePlayer(state, 20, source);
    expect(state.player).toMatchObject({ armor: 5, health: 90 });
    damagePlayer(state, 20, source);
    expect(state.player).toMatchObject({ armor: 0, health: 75 });
    expect(state.stats.damageTaken).toBe(25);
  });
});

describe('bilan de la partie', () => {
  const summary: RunSummary = {
    killer: 'nullPointer',
    seconds: 5999,
    kills: 888,
    openBugs: 888,
    consoleLogs: 8888,
    tryCatches: 888,
    accuracy: 100,
    docs: 88,
    outdatedDocs: 88,
    trapsTouched: 88,
    reverts: 1,
    reverted: 88,
  };

  it('résume les statistiques de la partie', () => {
    const state = createGame(createTestLevel('######', '#>..m#', '######'));
    Object.assign(state.stats, { shots: 10, tryCatches: 4, hits: 5, kills: 3 });
    expect(summarizeRun(state)).toMatchObject({ consoleLogs: 6, tryCatches: 4, accuracy: 50, kills: 3, openBugs: 1 });
  });

  it('raconte seulement ce qui s’est passé', () => {
    const quiet = { ...summary, consoleLogs: 0, tryCatches: 0, trapsTouched: 0, docs: 0, outdatedDocs: 0 };
    const trace = text.death.trace(quiet, text.enemies.nullPointer).join('\n');
    expect(trace).toContain('NullPointerException');
    expect(trace).not.toMatch(/ConsoleLog|TryCatch|MurNePasToucher/);
    expect(text.death.trace(summary, text.trapError).join('\n')).toMatch(/ConsoleLog[^]*TryCatch[^]*MurNePasToucher/);
  });

  it('tient dans les cadres, même avec des nombres énormes', () => {
    const killers: Killer[] = ['nullPointer', 'stackOverflow', 'memoryLeak', 'concurrentModification', 'trap'];
    for (const killer of killers) {
      const name = killer === 'trap' ? text.trapError : text.enemies[killer];
      for (const line of text.death.trace(summary, name)) expect(line.length).toBeLessThanOrEqual(86);
    }
    for (const line of text.finish.report(summary)) expect(line.length).toBeLessThanOrEqual(76);
  });
});
