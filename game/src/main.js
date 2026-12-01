// Emberwild — the game itself: state, the loop, gathering, building,
// wolves, hunger and the day/night cycle. Rendering lives in render.js;
// this file decides what happens, frame by frame.

import {
  VIEW_W,
  VIEW_H,
  WORLD_W,
  WORLD_H,
  DAY_SECONDS,
  START_HOUR,
  DAWN_HOUR,
  DUSK_HOUR,
  PLAYER_SPEED,
  PLAYER_RADIUS,
  AXE_RANGE,
  AXE_DAMAGE,
  SWING_SECONDS,
  HUNGER_DRAIN_PER_SECOND,
  HUNGER_STARVE_DAMAGE,
  HEALTH_REGEN_PER_SECOND,
  TREE_HITS,
  ROCK_HITS,
  BUSH_BERRIES,
  BERRY_FOOD,
  MEAT_FOOD,
  COSTS,
  FIRE_LIGHT_RADIUS,
  FIRE_WOLF_KEEPOUT,
  WOLF_HP,
  WOLF_SPEED,
  WOLF_BITE_DAMAGE,
  WOLF_BITE_COOLDOWN,
  WOLVES_PER_NIGHT,
  WIN_DAY,
  BUSH_REGROW_SECONDS,
} from './config.js';
import { createWorld, solidAt, nearestNode } from './world.js';
import { Input } from './input.js';
import { sfx, toggleMute } from './audio.js';
import { draw, daylight, buildButtonRects } from './render.js';
import { applyShot } from './shots.js';
import { mulberry32, range } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const SEED = Number(params.get('seed') || 1) || 1;
const SHOT = params.get('shot') || null;

// ---- state -----------------------------------------------------------------

function freshState() {
  return {
    time: START_HOUR,
    day: 1,
    state: SHOT ? 'playing' : 'title',
    player: {
      x: WORLD_W / 2,
      y: WORLD_H / 2,
      hp: 100,
      hunger: 100,
      faceX: 1,
      moving: false,
      swingT: 0,
      hurtT: 0,
    },
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
    wolves: [],
    world: createWorld(SEED),
    messages: [],
    floaters: [],
    camera: { x: 0, y: 0 },
    kills: 0,
    built: 0,
    nightSpawned: false,
    // Hooks the render and shot modules use.
    canAfford(kind) {
      const cost = COSTS[kind];
      return Object.entries(cost).every(([k, v]) => (this.inv[k] || 0) >= v);
    },
    toast(text) {
      this.messages.push({ text, life: 3.2 });
      if (this.messages.length > 3) this.messages.shift();
    },
  };
}

let game = freshState();
const input = new Input(canvas);
// Exposed for headless play-tests: window.__emberwild reads live state.
window.__emberwild = game;

if (SHOT) {
  if (applyShot(game, SHOT)) {
    // The preset already staged the scene; keep the game running.
    game.state = 'playing';
  } else {
    game.state = 'title';
  }
}

// ---- helpers -----------------------------------------------------------------

function inPond(x, y) {
  const pond = game.world.pond;
  const dx = (x - pond.x) / (pond.rx + 10);
  const dy = (y - pond.y) / (pond.ry + 10);
  return dx * dx + dy * dy < 1;
}

function nearestFire(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of game.world.structures) {
    if (s.kind !== 'fire') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best ? { fire: best, dist: bestD } : null;
}

function nearShelter(x, y) {
  return game.world.structures.some(
    (s) => s.kind === 'shelter' && Math.hypot(s.x - x, s.y - y) < 110,
  );
}

function movePlayer(dx, dy) {
  const p = game.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  // Axis-separated so the survivor slides along trunks and boulders.
  if (!solidAt(game.world, nx, p.y) && !inPond(nx, p.y)) p.x = nx;
  if (!solidAt(game.world, p.x, ny) && !inPond(p.x, ny)) p.y = ny;
  p.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_W - PLAYER_RADIUS, p.x));
  p.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_H - PLAYER_RADIUS, p.y));
}

// ---- actions -------------------------------------------------------------------

function swingAxe() {
  const p = game.player;
  if (game.state !== 'playing' || p.swingT > 0) return;
  p.swingT = SWING_SECONDS;
  // A wolf in range is the first thing the axe meets.
  let wolf = null;
  let wolfD = AXE_RANGE + 14;
  for (const w of game.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < wolfD) {
      wolfD = d;
      wolf = w;
    }
  }
  if (wolf) {
    wolf.hp -= AXE_DAMAGE;
    wolf.x += (wolf.x - p.x) / Math.max(1, wolfD) * 26;
    wolf.y += (wolf.y - p.y) / Math.max(1, wolfD) * 26;
    sfx.chop();
    if (wolf.hp <= 0) {
      game.wolves.splice(game.wolves.indexOf(wolf), 1);
      game.kills += 1;
      game.inv.meat += 1;
      game.floaters.push({ x: wolf.x, y: wolf.y - 24, text: '+1 Meat', life: 1 });
      game.toast('Wolf driven off — +1 meat');
      sfx.wolfDie();
    }
    return;
  }
  const hit = nearestNode(game.world, p.x, p.y, AXE_RANGE);
  if (!hit) {
    sfx.chop();
    return;
  }
  const { node, kind } = hit;
  if (kind === 'tree') {
    node.hitsLeft -= 1;
    node.shake = 0.4;
    game.inv.wood += 1;
    game.floaters.push({ x: node.x, y: node.y - 60, text: '+1 Wood', life: 0.9 });
    sfx.chop();
    if (node.hitsLeft <= 0) {
      game.inv.wood += 2;
      game.toast('Tree felled! +2 wood');
    }
  } else if (kind === 'rock') {
    node.hitsLeft -= 1;
    node.shake = 0.4;
    game.inv.stone += 1;
    game.floaters.push({ x: node.x, y: node.y - 40, text: '+1 Stone', life: 0.9 });
    sfx.chop();
    if (node.hitsLeft <= 0) {
      game.inv.stone += 2;
      game.toast('Boulder broken! +2 stone');
    }
  } else if (kind === 'bush') {
    node.berriesLeft -= 1;
    game.inv.berry += 1;
    game.floaters.push({ x: node.x, y: node.y - 30, text: '+1 Berries', life: 0.9 });
    sfx.pickup();
    if (node.berriesLeft <= 0) node.regrowAt = game.time + BUSH_REGROW_SECONDS / (DAY_SECONDS / 24);
  } else if (kind === 'tuft') {
    node.taken = true;
    game.inv.fiber += 1;
    game.floaters.push({ x: node.x, y: node.y - 20, text: '+1 Fiber', life: 0.9 });
    sfx.pickup();
  }
}

function eat() {
  const p = game.player;
  if (game.state !== 'playing') return;
  if (game.inv.berry > 0) {
    game.inv.berry -= 1;
    p.hunger = Math.min(100, p.hunger + BERRY_FOOD);
    game.toast(`Ate berries (+${BERRY_FOOD} hunger)`);
    sfx.eat();
  } else if (game.inv.meat > 0) {
    game.inv.meat -= 1;
    p.hunger = Math.min(100, p.hunger + MEAT_FOOD);
    game.toast(`Ate meat (+${MEAT_FOOD} hunger)`);
    sfx.eat();
  } else {
    game.toast('Nothing to eat — pick berries from a bush');
    sfx.denied();
  }
}

function build(kind) {
  const p = game.player;
  if (game.state !== 'playing') return;
  const cost = COSTS[kind];
  if (!game.canAfford(kind)) {
    const need = Object.entries(cost)
      .map(([k, v]) => `${v} ${k}`)
      .join(' + ');
    game.toast(`Need ${need} to build that`);
    sfx.denied();
    return;
  }
  for (const [k, v] of Object.entries(cost)) game.inv[k] -= v;
  const bx = p.x + p.faceX * 64;
  const by = p.y + 26;
  game.world.structures.push({ kind, x: bx, y: by });
  game.built += 1;
  const names = { fire: 'Campfire', shelter: 'Shelter', spikes: 'Spike Trap' };
  game.toast(`${names[kind]} built!`);
  sfx.craft();
}

// ---- wolves ------------------------------------------------------------------

function spawnNightWolves() {
  const rng = mulberry32(SEED * 1000 + game.day * 77 + 13);
  const count = WOLVES_PER_NIGHT(game.day);
  const p = game.player;
  for (let i = 0; i < count; i++) {
    const angle = range(rng, 0, Math.PI * 2);
    const dist = range(rng, 480, 620);
    const x = Math.max(60, Math.min(WORLD_W - 60, p.x + Math.cos(angle) * dist));
    const y = Math.max(60, Math.min(WORLD_H - 60, p.y + Math.sin(angle) * dist));
    game.wolves.push({
      x,
      y,
      hp: WOLF_HP,
      faceX: x < p.x ? 1 : -1,
      moving: true,
      night: true,
      biteCd: 0,
      spikeCd: 0,
    });
  }
  game.toast(`🌙 Night falls — ${count} ${count === 1 ? 'wolf' : 'wolves'} on the hunt!`);
  sfx.howl();
}

function updateWolves(dt) {
  const p = game.player;
  for (const w of game.wolves) {
    w.biteCd = Math.max(0, w.biteCd - dt);
    w.spikeCd = Math.max(0, w.spikeCd - dt);
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    w.faceX = dx >= 0 ? 1 : -1;
    w.moving = true;
    // Firelight is a wall: circle it at arm's length, never step in.
    const fire = nearestFire(w.x, w.y);
    let mx = dx / dist;
    let my = dy / dist;
    if (fire && fire.dist < FIRE_WOLF_KEEPOUT + 40) {
      const fx = (w.x - fire.fire.x) / Math.max(1, fire.dist);
      const fy = (w.y - fire.fire.y) / Math.max(1, fire.dist);
      // Slide sideways around the fire instead of charging through it.
      mx = -fy * 0.7 + fx * 0.3;
      my = fx * 0.7 + fy * 0.3;
    }
    const step = WOLF_SPEED * dt;
    const nx = w.x + mx * step;
    const ny = w.y + my * step;
    if (!inPond(nx, ny)) {
      w.x = Math.max(30, Math.min(WORLD_W - 30, nx));
      w.y = Math.max(30, Math.min(WORLD_H - 30, ny));
    }
    // Spike traps bite back.
    for (const s of game.world.structures) {
      if (s.kind !== 'spikes') continue;
      if (Math.hypot(w.x - s.x, w.y - s.y) < 46 && w.spikeCd <= 0) {
        w.hp -= 14;
        w.spikeCd = 0.8;
        game.floaters.push({ x: w.x, y: w.y - 30, text: '-14', life: 0.8 });
      }
    }
    if (w.hp <= 0) {
      game.wolves.splice(game.wolves.indexOf(w), 1);
      game.kills += 1;
      game.inv.meat += 1;
      game.toast('A wolf died on the spikes — +1 meat');
      sfx.wolfDie();
      continue;
    }
    // The bite, at close range and only once the cooldown clears.
    if (dist < 36 && w.biteCd <= 0 && game.state === 'playing') {
      p.hp -= WOLF_BITE_DAMAGE;
      p.hurtT = 0.5;
      w.biteCd = WOLF_BITE_COOLDOWN;
      game.toast(`Bitten! -${WOLF_BITE_DAMAGE} health`);
      sfx.hurt();
    }
  }
  // Wolves keep a little personal space from each other.
  for (let i = 0; i < game.wolves.length; i++) {
    for (let j = i + 1; j < game.wolves.length; j++) {
      const a = game.wolves[i];
      const b = game.wolves[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 40) {
        const push = (40 - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }
}

// ---- the day/night cycle -------------------------------------------------------

function updateClock(dt) {
  const prev = game.time;
  game.time += (dt / DAY_SECONDS) * 24;
  if (game.time >= 24) {
    game.time -= 24;
    game.day += 1;
  }
  // Dusk: the night's wolves arrive.
  if (prev < DUSK_HOUR && game.time >= DUSK_HOUR) {
    spawnNightWolves();
    game.nightSpawned = true;
  }
  // Dawn: the wolves melt away, and a new day begins.
  if (prev < DAWN_HOUR && game.time >= DAWN_HOUR && game.day >= 1) {
    if (game.wolves.length > 0) {
      game.wolves = [];
      game.toast('☀️ Dawn breaks — the wolves are gone');
    }
    if (game.day >= WIN_DAY) {
      game.state = 'won';
      sfx.win();
    }
  }
}

// ---- update --------------------------------------------------------------------

function update(dt) {
  const p = game.player;
  if (game.state === 'playing') {
    updateClock(dt);

    // Hunger drains; an empty belly eats health instead.
    p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN_PER_SECOND * dt);
    if (p.hunger <= 0) {
      p.hp -= HUNGER_STARVE_DAMAGE * dt;
    } else if (p.hunger > 50 && p.hp < 100) {
      p.hp = Math.min(100, p.hp + HEALTH_REGEN_PER_SECOND * dt);
    }
    // Resting by a shelter heals faster.
    if (nearShelter(p.x, p.y) && p.hp < 100) {
      p.hp = Math.min(100, p.hp + 3 * dt);
    }
    if (p.hp <= 0) {
      p.hp = 0;
      game.state = 'lost';
      sfx.lose();
    }

    // Movement.
    const mv = input.moveVector();
    p.moving = mv.x !== 0 || mv.y !== 0;
    if (p.moving) {
      if (mv.x !== 0) p.faceX = mv.x > 0 ? 1 : -1;
      movePlayer(mv.x * PLAYER_SPEED * dt, mv.y * PLAYER_SPEED * dt);
    }
    if (input.down(' ')) swingAxe();
    if (p.swingT > 0) p.swingT = Math.max(0, p.swingT - dt);
    if (p.hurtT > 0) p.hurtT = Math.max(0, p.hurtT - dt);

    // Berry bushes grow back.
    for (const b of game.world.bushes) {
      if (b.berriesLeft <= 0 && game.time >= b.regrowAt) {
        b.berriesLeft = BUSH_BERRIES;
      }
    }
    for (const t of game.world.trees) if (t.shake > 0) t.shake = Math.max(0, t.shake - dt);
    for (const r of game.world.rocks) if (r.shake > 0) r.shake = Math.max(0, r.shake - dt);

    updateWolves(dt);
  }

  // Toasts and floaters fade on their own clock.
  for (const m of game.messages) m.life -= dt;
  game.messages = game.messages.filter((m) => m.life > 0);
  for (const f of game.floaters) f.life -= dt;
  game.floaters = game.floaters.filter((f) => f.life > 0);

  // The camera follows the survivor, clamped to the island.
  const cam = game.camera;
  cam.x = Math.max(0, Math.min(WORLD_W - VIEW_W, game.player.x - VIEW_W / 2));
  cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, game.player.y - VIEW_H / 2));
}

// ---- input wiring ------------------------------------------------------------

input.onPress = (key) => {
  if (game.state === 'title') {
    if (key === 'm') toggleMute();
    else game.state = 'playing';
    return;
  }
  if (game.state === 'won' || game.state === 'lost') {
    if (key === 'r') {
      game = freshState();
      window.__emberwild = game;
      if (SHOT) applyShot(game, SHOT);
    }
    return;
  }
  if (key === 'q') eat();
  else if (key === '1') build('fire');
  else if (key === '2') build('shelter');
  else if (key === '3') build('spikes');
  else if (key === ' ') swingAxe();
  else if (key === 'm') toggleMute();
  else if (key === 'e') swingAxe();
};

input.onClick = (x, y) => {
  if (game.state === 'title') {
    game.state = 'playing';
    return;
  }
  if (game.state !== 'playing') return;
  // Build buttons first: they live in screen space, bottom right.
  for (const r of buildButtonRects()) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      build(r.kind);
      return;
    }
  }
  // Anywhere else: swing the axe toward the click.
  const wx = x + game.camera.x;
  const wy = y + game.camera.y;
  game.player.faceX = wx >= game.player.x ? 1 : -1;
  swingAxe();
};

// ---- loop ----------------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(ctx, game, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
