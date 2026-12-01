// Emberwild — deterministic screenshot presets.
// `?shot=day|gather|build|night&seed=1` stages one exact scene so the
// screenshots are reproducible: same seed, same island, same moment.
// The game keeps running after the preset, so a live player can pick
// up exactly where the screenshot left off.

import { WORLD_W, WORLD_H } from './config.js';

function nearestTree(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const t of world.trees) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

function nearestBush(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.bushes) {
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

// Stage the game for a named shot. Returns true when the name is known.
export function applyShot(game, name) {
  const w = game.world;
  const p = game.player;
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;

  if (name === 'day') {
    // Mid-morning: the survivor mid-swing at a pine, axe raised.
    game.time = 10.2;
    game.day = 1;
    const tree = nearestTree(w, cx, cy);
    p.x = tree.x - 52;
    p.y = tree.y + 30;
    p.faceX = 1;
    p.swingT = 0.16;
    tree.shake = 0.4;
    game.inv = { wood: 3, stone: 1, berry: 2, fiber: 2, meat: 0 };
    game.toast('Chop the pines for wood — 3 hits fells a tree');
    return true;
  }

  if (name === 'gather') {
    // Afternoon: pockets filling up at a berry bush.
    game.time = 15.5;
    game.day = 1;
    const bush = nearestBush(w, cx, cy);
    p.x = bush.x - 48;
    p.y = bush.y + 26;
    p.faceX = 1;
    p.swingT = 0.12;
    game.inv = { wood: 6, stone: 4, berry: 5, fiber: 3, meat: 0 };
    game.floaters.push({ x: bush.x, y: bush.y - 20, text: '+1 Berries', life: 3.0 });
    game.toast('Berries picked — press Q to eat when hungry');
    return true;
  }

  if (name === 'build') {
    // Dusk: a camp is up — fire lit, shelter raised, spikes set.
    game.time = 17.2;
    game.day = 1;
    p.x = cx;
    p.y = cy + 90;
    p.faceX = 1;
    w.structures = [
      { kind: 'fire', x: cx - 90, y: cy + 40 },
      { kind: 'shelter', x: cx + 110, y: cy + 10 },
      { kind: 'spikes', x: cx + 10, y: cy - 60 },
      { kind: 'spikes', x: cx - 170, y: cy - 40 },
    ];
    game.built = 4;
    game.inv = { wood: 2, stone: 1, berry: 4, fiber: 1, meat: 0 };
    game.toast('Camp built — the fire keeps the wolves at bay');
    return true;
  }

  if (name === 'night') {
    // Deep night: three wolves close in on a lit camp.
    game.time = 22.0;
    game.day = 1;
    p.x = cx;
    p.y = cy + 60;
    p.hp = 78;
    p.hunger = 55;
    p.faceX = -1;
    w.structures = [
      { kind: 'fire', x: cx - 40, y: cy + 10 },
      { kind: 'shelter', x: cx + 150, y: cy - 20 },
    ];
    game.built = 2;
    game.inv = { wood: 4, stone: 2, berry: 3, fiber: 2, meat: 1 };
    game.wolves = [
      { x: cx - 260, y: cy - 30, hp: 30, faceX: 1, moving: true, night: true, biteCd: 0, stalkT: 0 },
      { x: cx + 240, y: cy + 110, hp: 30, faceX: -1, moving: true, night: true, biteCd: 0, stalkT: 0 },
      { x: cx - 180, y: cy + 190, hp: 22, faceX: 1, moving: true, night: true, biteCd: 0, stalkT: 0 },
    ];
    game.toast('🐺 Wolves! Stay near the fire — or fight!');
    return true;
  }

  return false;
}
