// Emberwild — the island: where trees, rocks, berry bushes, grass and
// the pond sit, and the structures the player builds on it.
// Everything is placed once from the seed, then only changes when the
// player gathers a node or builds something.

import { WORLD_W, WORLD_H, TREE_HITS, ROCK_HITS, BUSH_BERRIES } from './config.js';
import { mulberry32, range, int } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    // A still pond in the north-west, for looks and for orientation.
    pond: { x: 430, y: 330, rx: 210, ry: 130 },
    trees: [],
    rocks: [],
    bushes: [],
    tufts: [],
    flowers: [],
    // Structures the player builds: { kind: 'fire' | 'shelter' | 'spikes', x, y, ... }
    structures: [],
  };

  const clearOfPond = (x, y, pad) => {
    const dx = (x - world.pond.x) / (world.pond.rx + pad);
    const dy = (y - world.pond.y) / (world.pond.ry + pad);
    return dx * dx + dy * dy > 1;
  };
  const farFromSpawn = (x, y) => {
    const dx = x - WORLD_W / 2;
    const dy = y - WORLD_H / 2;
    return dx * dx + dy * dy > 220 * 220;
  };
  const spot = (pad) => {
    for (let tries = 0; tries < 40; tries++) {
      const x = range(rng, 90, WORLD_W - 90);
      const y = range(rng, 90, WORLD_H - 90);
      if (clearOfPond(x, y, pad) && farFromSpawn(x, y)) return { x, y };
    }
    return { x: range(rng, 200, WORLD_W - 200), y: range(rng, 200, WORLD_H - 200) };
  };

  // Pine and oak trees, scattered in loose copses.
  for (let i = 0; i < 46; i++) {
    const p = spot(70);
    world.trees.push({
      x: p.x,
      y: p.y,
      kind: rng() < 0.55 ? 'pine' : 'oak',
      size: range(rng, 0.85, 1.25),
      hitsLeft: TREE_HITS,
      shake: 0,
      sway: rng() * Math.PI * 2,
    });
  }
  // Grey boulders, mostly along the south and east edges.
  for (let i = 0; i < 20; i++) {
    const p = spot(50);
    world.rocks.push({
      x: p.x,
      y: p.y,
      size: range(rng, 0.8, 1.35),
      hitsLeft: ROCK_HITS,
      shake: 0,
      tone: int(rng, 0, 2),
    });
  }
  // Berry bushes, the first food a survivor finds.
  for (let i = 0; i < 16; i++) {
    const p = spot(50);
    world.bushes.push({
      x: p.x,
      y: p.y,
      size: range(rng, 0.9, 1.2),
      berriesLeft: BUSH_BERRIES,
      regrowAt: 0,
    });
  }
  // Tufts of tough grass: pull them for fiber.
  for (let i = 0; i < 60; i++) {
    const p = spot(30);
    world.tufts.push({ x: p.x, y: p.y, size: range(rng, 0.8, 1.3), taken: false });
  }
  // Wildflowers, just for colour.
  for (let i = 0; i < 90; i++) {
    const p = spot(20);
    world.flowers.push({
      x: p.x,
      y: p.y,
      color: ['#ff7a9e', '#ffd166', '#c084fc', '#ffffff'][int(rng, 0, 3)],
    });
  }
  return world;
}

// Is this point blocked by a solid node (tree trunk, boulder)?
export function solidAt(world, x, y) {
  for (const t of world.trees) {
    if (t.hitsLeft <= 0) continue;
    const dx = x - t.x;
    const dy = y - t.y;
    if (dx * dx + dy * dy < 20 * 20) return true;
  }
  for (const r of world.rocks) {
    if (r.hitsLeft <= 0) continue;
    const dx = x - r.x;
    const dy = y - r.y;
    if (dx * dx + dy * dy < (24 * r.size) ** 2) return true;
  }
  for (const s of world.structures) {
    if (s.kind === 'shelter') {
      if (Math.abs(x - s.x) < 52 && Math.abs(y - s.y) < 38) return true;
    }
    if (s.kind === 'fire') {
      const dx = x - s.x;
      const dy = y - s.y;
      if (dx * dx + dy * dy < 22 * 22) return true;
    }
  }
  return false;
}

// The nearest gatherable node of any kind within reach of a point.
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestD = reach;
  const consider = (node, kind) => {
    const dx = node.x - x;
    const dy = node.y - y;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = { node, kind, dist: d };
    }
  };
  for (const t of world.trees) if (t.hitsLeft > 0) consider(t, 'tree');
  for (const r of world.rocks) if (r.hitsLeft > 0) consider(r, 'rock');
  for (const b of world.bushes) if (b.berriesLeft > 0) consider(b, 'bush');
  for (const g of world.tufts) if (!g.taken) consider(g, 'tuft');
  return best;
}
