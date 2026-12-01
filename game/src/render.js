// Emberwild — everything the eye sees: the island, the survivor, the
// wolves, the firelight, and the HUD. All drawing is plain canvas 2D,
// no images, so the game renders the same on any desktop Chrome.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, FIRE_LIGHT_RADIUS } from './config.js';

// ---- helpers -----------------------------------------------------------

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w * Math.max(0, Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}

// Daylight factor 0 (midnight) to 1 (noon) for a clock hour.
export function daylight(hour) {
  const h = ((hour % 24) + 24) % 24;
  // Sunrise 6, sunset 18: a smooth hump between them.
  if (h < 5 || h > 19) return 0;
  if (h < 7) return (h - 5) / 2;
  if (h > 17) return (19 - h) / 2;
  return 1;
}

function clockText(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour % 1) * 60);
  const hh = h % 12 === 0 ? 12 : h % 12;
  const ampm = h < 12 ? 'AM' : 'PM';
  return `${hh}:${String(m).padStart(2, '0')} ${ampm}`;
}

// ---- ground ------------------------------------------------------------

function drawGround(ctx, cam, world, time) {
  // Grass base, greener by day, cold blue by night.
  const day = daylight(time);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, day > 0.5 ? '#79b657' : '#2c4a3f');
  g.addColorStop(1, day > 0.5 ? '#5da244' : '#22382f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Mown patches of lighter grass for texture.
  ctx.fillStyle = day > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)';
  for (let i = 0; i < 40; i++) {
    const px = ((i * 397) % WORLD_W) - cam.x;
    const py = ((i * 271) % WORLD_H) - cam.y;
    ctx.beginPath();
    ctx.ellipse(px, py, 90 + (i % 5) * 22, 55 + (i % 3) * 18, (i % 7) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // The pond, with a bright rim and a shimmer.
  const pond = world.pond;
  const px = pond.x - cam.x;
  const py = pond.y - cam.y;
  ctx.fillStyle = day > 0.5 ? '#4aa8d8' : '#16324a';
  ctx.beginPath();
  ctx.ellipse(px, py, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = day > 0.5 ? '#8fd0ee' : '#2a5a78';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(px - 40, py - 18, 70, 16, -0.25, 0, Math.PI * 2);
  ctx.stroke();

  // World edge: a darker treeline rim so the island reads as bounded.
  ctx.strokeStyle = 'rgba(20,50,25,0.55)';
  ctx.lineWidth = 26;
  ctx.strokeRect(13 - cam.x, 13 - cam.y, WORLD_W - 26, WORLD_H - 26);
}

// ---- nodes and structures ----------------------------------------------

function drawBush(ctx, b, cam) {
  const x = b.x - cam.x;
  const y = b.y - cam.y;
  ctx.fillStyle = '#2f7d33';
  circle(ctx, x - 14, y - 4, 17);
  circle(ctx, x + 14, y - 4, 17);
  circle(ctx, x, y - 12, 20);
  ctx.fillStyle = '#3c9a41';
  circle(ctx, x - 6, y - 16, 12);
  circle(ctx, x + 8, y - 14, 10);
  if (b.berriesLeft > 0) {
    ctx.fillStyle = '#e63946';
    const spots = [
      [-16, -8],
      [4, -20],
      [16, -6],
      [-2, -4],
      [10, -26],
    ];
    for (let i = 0; i < Math.min(b.berriesLeft, spots.length); i++) {
      circle(ctx, x + spots[i][0], y + spots[i][1], 4);
    }
  }
}

function drawTree(ctx, t, cam, now) {
  const sway = Math.sin(now / 900 + t.sway) * 2;
  const x = t.x - cam.x + (t.shake > 0 ? Math.sin(now / 30) * 3 : 0);
  const y = t.y - cam.y;
  if (t.hitsLeft <= 0) {
    // A stump is all that is left of a felled tree.
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath();
    ctx.ellipse(x, y, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.ellipse(x, y - 2, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Trunk.
  ctx.fillStyle = '#6d4c2f';
  ctx.fillRect(x - 5, y - 34 * t.size, 10, 36 * t.size);
  if (t.kind === 'pine') {
    ctx.fillStyle = '#1f6b34';
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * t.size;
      const ty = y - (30 + i * 26) * t.size;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + sway * (i + 1) * 0.3, ty + 22 * t.size);
      ctx.lineTo(x + sway * (i + 1) * 0.3, ty - 14 * t.size);
      ctx.lineTo(x + w / 2 + sway * (i + 1) * 0.3, ty + 22 * t.size);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#2e8b3a';
    circle(ctx, x - 20 * t.size + sway, y - 52 * t.size, 22 * t.size);
    circle(ctx, x + 20 * t.size + sway, y - 52 * t.size, 22 * t.size);
    circle(ctx, x + sway, y - 72 * t.size, 26 * t.size);
    ctx.fillStyle = '#3fae4a';
    circle(ctx, x - 8 * t.size + sway, y - 62 * t.size, 15 * t.size);
    circle(ctx, x + 12 * t.size + sway, y - 58 * t.size, 12 * t.size);
  }
}

function drawRock(ctx, r, cam) {
  const x = r.x - cam.x + (r.shake > 0 ? Math.sin(Date.now() / 30) * 2 : 0);
  const y = r.y - cam.y;
  if (r.hitsLeft <= 0) {
    ctx.fillStyle = '#7d838a';
    ctx.beginPath();
    ctx.ellipse(x, y, 20 * r.size, 9 * r.size, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const tones = ['#9aa0a6', '#8b9096', '#a8adb2'];
  ctx.fillStyle = tones[r.tone];
  ctx.beginPath();
  ctx.moveTo(x - 26 * r.size, y + 6);
  ctx.lineTo(x - 14 * r.size, y - 22 * r.size);
  ctx.lineTo(x + 10 * r.size, y - 26 * r.size);
  ctx.lineTo(x + 26 * r.size, y + 2);
  ctx.lineTo(x + 12 * r.size, y + 10);
  ctx.lineTo(x - 12 * r.size, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(x - 14 * r.size, y - 22 * r.size);
  ctx.lineTo(x + 10 * r.size, y - 26 * r.size);
  ctx.lineTo(x + 2 * r.size, y - 6);
  ctx.closePath();
  ctx.fill();
}

function drawStructure(ctx, s, cam, now) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  if (s.kind === 'fire') {
    // Stone ring.
    ctx.fillStyle = '#8b9096';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      circle(ctx, x + Math.cos(a) * 20, y + Math.sin(a) * 12, 6);
    }
    // Logs and flame.
    ctx.strokeStyle = '#6d4c2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 4);
    ctx.lineTo(x + 12, y - 4);
    ctx.moveTo(x + 12, y + 4);
    ctx.lineTo(x - 12, y - 4);
    ctx.stroke();
    const flick = Math.sin(now / 90) * 3 + Math.sin(now / 47) * 2;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(x - 10, y);
    ctx.quadraticCurveTo(x - 12 + flick, y - 26, x + flick * 0.4, y - 34);
    ctx.quadraticCurveTo(x + 12 + flick, y - 26, x + 10, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.quadraticCurveTo(x - 6, y - 16, x, y - 20);
    ctx.quadraticCurveTo(x + 6, y - 16, x + 5, y);
    ctx.closePath();
    ctx.fill();
  } else if (s.kind === 'shelter') {
    // A lean-to: two posts, a slanted thatch roof, a bedroll.
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(x - 44, y - 34, 7, 52);
    ctx.fillRect(x + 37, y - 34, 7, 52);
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath();
    ctx.moveTo(x - 52, y - 30);
    ctx.lineTo(x + 52, y - 52);
    ctx.lineTo(x + 52, y - 34);
    ctx.lineTo(x - 52, y - 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 44 + i * 22, y - 28 - i * 4);
      ctx.lineTo(x - 44 + i * 22, y - 14 - i * 4);
      ctx.stroke();
    }
    ctx.fillStyle = '#3d6b8e';
    roundRect(ctx, x - 30, y + 4, 56, 12, 5);
    ctx.fill();
  } else if (s.kind === 'spikes') {
    ctx.fillStyle = '#6d4c2f';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const sx = x + Math.cos(a) * 16;
      const sy = y + Math.sin(a) * 10;
      ctx.beginPath();
      ctx.moveTo(sx - 5, sy + 4);
      ctx.lineTo(sx, sy - 16);
      ctx.lineTo(sx + 5, sy + 4);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// ---- creatures -----------------------------------------------------------

function drawWolf(ctx, w, cam, now) {
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  const facing = w.faceX >= 0 ? 1 : -1;
  const bob = w.moving ? Math.sin(now / 110) * 2 : 0;
  ctx.fillStyle = '#5d6470';
  // Tail.
  ctx.beginPath();
  ctx.moveTo(x - facing * 20, y - 6);
  ctx.lineTo(x - facing * 34, y - 14 + bob);
  ctx.lineTo(x - facing * 30, y - 2);
  ctx.closePath();
  ctx.fill();
  // Body and head.
  ctx.beginPath();
  ctx.ellipse(x, y - 8 + bob * 0.4, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, x + facing * 22, y - 16 + bob * 0.4, 12);
  // Ears.
  ctx.beginPath();
  ctx.moveTo(x + facing * 14, y - 24);
  ctx.lineTo(x + facing * 18, y - 34);
  ctx.lineTo(x + facing * 24, y - 24);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + facing * 24, y - 25);
  ctx.lineTo(x + facing * 28, y - 34);
  ctx.lineTo(x + facing * 32, y - 23);
  ctx.closePath();
  ctx.fill();
  // Snout and legs.
  ctx.fillStyle = '#4a505c';
  ctx.beginPath();
  ctx.ellipse(x + facing * 32, y - 12 + bob * 0.4, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 14, y + 2, 6, 12);
  ctx.fillRect(x - 2, y + 2, 6, 12);
  ctx.fillRect(x + 10, y + 2, 6, 12);
  // Eyes: amber by day, glowing red at night — the threat reads in the dark.
  ctx.fillStyle = w.night ? '#ff3b30' : '#ffb703';
  circle(ctx, x + facing * 26, y - 18 + bob * 0.4, 2.6);
  // Health ticks above a hurt wolf.
  if (w.hp < 30) {
    bar(ctx, x - 18, y - 44, 36, 5, w.hp / 30, '#e63946', 'rgba(0,0,0,0.5)');
  }
}

function drawPlayer(ctx, p, cam, now) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const moving = p.moving;
  const bob = moving ? Math.sin(now / 90) * 2.5 : 0;
  const swing = p.swingT > 0 ? 1 - p.swingT / 0.28 : 0;
  const swingAngle = -1.9 + swing * 2.6;

  ctx.save();
  ctx.translate(x, y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.fillStyle = '#3a2e26';
  const step = moving ? Math.sin(now / 90) * 5 : 0;
  ctx.fillRect(-9, 0 + step * 0.4, 7, 12);
  ctx.fillRect(2, 0 - step * 0.4, 7, 12);
  // Cloak body.
  ctx.fillStyle = '#c96f2e';
  ctx.beginPath();
  ctx.moveTo(-12, 10);
  ctx.quadraticCurveTo(-14, -12 + bob, 0, -14 + bob);
  ctx.quadraticCurveTo(14, -12 + bob, 12, 10);
  ctx.closePath();
  ctx.fill();
  // Belt and satchel.
  ctx.fillStyle = '#5b3a1e';
  ctx.fillRect(-12, -2 + bob, 24, 4);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(p.faceX >= 0 ? 6 : -14, -4 + bob, 8, 10);
  // Head and hood.
  ctx.fillStyle = '#e8b98a';
  circle(ctx, 0, -22 + bob, 9);
  ctx.fillStyle = '#c96f2e';
  ctx.beginPath();
  ctx.arc(0, -23 + bob, 11, Math.PI * 0.95, Math.PI * 2.05);
  ctx.lineTo(10, -14 + bob);
  ctx.lineTo(-10, -14 + bob);
  ctx.closePath();
  ctx.fill();
  // The axe: held out, sweeping when swinging.
  ctx.save();
  ctx.translate(p.faceX >= 0 ? 10 : -10, -8 + bob);
  ctx.rotate((p.faceX >= 0 ? 1 : -1) * swingAngle * 0.7 + (p.faceX >= 0 ? 0.5 : -0.5));
  ctx.strokeStyle = '#6d4c2f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -22);
  ctx.stroke();
  ctx.fillStyle = '#b9c0c7';
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(p.faceX >= 0 ? 12 : -12, -18);
  ctx.lineTo(p.faceX >= 0 ? 12 : -12, -10);
  ctx.lineTo(0, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---- night lighting --------------------------------------------------------

function drawLighting(ctx, cam, game, now) {
  const day = daylight(game.time);
  if (day >= 0.98) return;
  const darkness = 1 - day;
  // A dark blue veil over the world.
  ctx.fillStyle = `rgba(8, 16, 44, ${0.62 * darkness})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Then punch warm holes of light back through it.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lights = [];
  lights.push({ x: game.player.x - cam.x, y: game.player.y - cam.y, r: 130, a: 0.16 * darkness });
  for (const s of game.world.structures) {
    if (s.kind === 'fire') {
      const flick = 1 + Math.sin(now / 120) * 0.08;
      lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: FIRE_LIGHT_RADIUS * flick, a: 0.5 * darkness });
    }
  }
  for (const l of lights) {
    const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(255, 176, 66, ${l.a})`);
    g.addColorStop(1, 'rgba(255, 176, 66, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---- HUD -------------------------------------------------------------------

const INV_DEFS = [
  { key: 'wood', label: 'Wood', color: '#8a5a2b', glyph: '🪵' },
  { key: 'stone', label: 'Stone', color: '#8b9096', glyph: '🪨' },
  { key: 'berry', label: 'Berries', color: '#e63946', glyph: '🫐' },
  { key: 'fiber', label: 'Fiber', color: '#c9b458', glyph: '🌾' },
  { key: 'meat', label: 'Meat', color: '#b4552d', glyph: '🍖' },
];

const BUILD_DEFS = [
  { kind: 'fire', key: '1', label: 'Campfire', cost: '5🪵 3🪨', note: 'Wolves keep away' },
  { kind: 'shelter', key: '2', label: 'Shelter', cost: '8🪵 4🌾', note: 'Rest here to heal' },
  { kind: 'spikes', key: '3', label: 'Spike Trap', cost: '4🪵 2🪨', note: 'Wounds wolves' },
];

export function buildButtonRects() {
  return BUILD_DEFS.map((b, i) => ({
    kind: b.kind,
    x: VIEW_W - 248,
    y: VIEW_H - 196 + i * 62,
    w: 224,
    h: 54,
  }));
}

function drawHud(ctx, game) {
  const p = game.player;
  const day = daylight(game.time);
  ctx.save();
  // Top-left panel: day, clock, sun/moon.
  ctx.fillStyle = 'rgba(10, 24, 18, 0.62)';
  roundRect(ctx, 16, 14, 300, 96, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Day ${game.day}`, 32, 48);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(clockText(game.time), 32, 76);
  ctx.fillText(day > 0.5 ? '☀️ Day' : '🌙 Night', 32, 100);
  // Sun/moon arc dial.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(272, 62, 30, Math.PI, 0);
  ctx.stroke();
  const dial = ((game.time - 6 + 24) % 24) / 12;
  const ax = 272 - Math.cos(dial * Math.PI) * 30;
  const ay = 62 - Math.sin(dial * Math.PI) * 30;
  ctx.fillStyle = day > 0.5 ? '#ffd166' : '#e8e8f0';
  circle(ctx, ax, ay, 10);

  // Health and hunger bars under the panel.
  ctx.fillStyle = 'rgba(10, 24, 18, 0.62)';
  roundRect(ctx, 16, 120, 300, 74, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('❤️ Health', 30, 146);
  bar(ctx, 136, 132, 164, 16, p.hp / 100, '#e63946', 'rgba(255,255,255,0.22)');
  ctx.fillText('🍗 Hunger', 30, 176);
  bar(ctx, 136, 162, 164, 16, p.hunger / 100, '#ff9f1c', 'rgba(255,255,255,0.22)');

  // Objective, top centre.
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10, 24, 18, 0.62)';
  const obj = game.state === 'won'
    ? '🏆 You survived Emberwild!'
    : game.state === 'lost'
      ? '💀 The wilds claimed you…'
      : game.day >= 4
        ? 'Survive until dawn!'
        : `Survive ${4 - game.day} more night${4 - game.day === 1 ? '' : 's'} — build a fire before dark`;
  const objW = ctx.measureText(obj).width + 36;
  roundRect(ctx, (VIEW_W - objW) / 2, 14, objW, 36, 18);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(obj, VIEW_W / 2, 39);

  // Wolves counter, top right.
  if (game.wolves.length > 0) {
    ctx.fillStyle = 'rgba(120, 10, 10, 0.7)';
    const warn = `🐺 ${game.wolves.length} ${game.wolves.length === 1 ? 'wolf' : 'wolves'} hunting!`;
    const wW = ctx.measureText(warn).width + 32;
    roundRect(ctx, VIEW_W - wW - 16, 14, wW, 36, 18);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(warn, VIEW_W - wW / 2 - 16, 39);
  }

  // Inventory, bottom centre.
  const slotW = 92;
  const totalW = INV_DEFS.length * slotW + (INV_DEFS.length - 1) * 8;
  let ix = (VIEW_W - totalW) / 2;
  const iy = VIEW_H - 78;
  ctx.textAlign = 'center';
  for (const def of INV_DEFS) {
    const n = game.inv[def.key] || 0;
    ctx.fillStyle = 'rgba(10, 24, 18, 0.66)';
    roundRect(ctx, ix, iy, slotW, 62, 10);
    ctx.fill();
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(def.glyph, ix + slotW / 2, iy + 32);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${n} ${def.label}`, ix + slotW / 2, iy + 54);
    ix += slotW + 8;
  }

  // Build menu, bottom right.
  ctx.textAlign = 'left';
  const rects = buildButtonRects();
  for (let i = 0; i < BUILD_DEFS.length; i++) {
    const b = BUILD_DEFS[i];
    const r = rects[i];
    const afford = game.canAfford(b.kind);
    ctx.fillStyle = afford ? 'rgba(20, 52, 32, 0.78)' : 'rgba(40, 40, 40, 0.6)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = afford ? '#7ed07a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`[${b.key}] ${b.label}`, r.x + 12, r.y + 22);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = afford ? '#c9f2c7' : '#bbbbbb';
    ctx.fillText(`${b.cost} — ${b.note}`, r.x + 12, r.y + 42);
  }

  // Controls hint, bottom left — kept short so it never runs under the inventory.
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Click / Space chop · Q eat · 1 / 2 / 3 build', 16, VIEW_H - 16);

  // Toasts, centre-bottom above the inventory.
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px system-ui, sans-serif';
  game.messages.forEach((m, i) => {
    const alpha = Math.max(0, Math.min(1, m.life / 0.6));
    ctx.fillStyle = `rgba(10, 24, 18, ${0.7 * alpha})`;
    const w = ctx.measureText(m.text).width + 28;
    const y = VIEW_H - 120 - i * 34;
    roundRect(ctx, (VIEW_W - w) / 2, y - 24, w, 30, 15);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fillText(m.text, VIEW_W / 2, y - 3);
  });
  ctx.restore();
}

// ---- overlays --------------------------------------------------------------

function drawOverlay(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 14, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  if (game.state === 'title') {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('🔥 EMBERWILD', VIEW_W / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('Gather by day. Build before dark. Survive the wolves.', VIEW_W / 2, 310);
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillStyle = '#d8f3dc';
    ctx.fillText('Chop trees for wood · mine stone · pick berries · build a campfire', VIEW_W / 2, 360);
    ctx.fillText('Wolves hunt at night — firelight keeps them away. Survive 3 nights to win.', VIEW_W / 2, 392);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Click or press any key to begin', VIEW_W / 2, 470);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('WASD / arrows to move · Click or Space to chop & gather · Q to eat · 1 / 2 / 3 to build', VIEW_W / 2, 520);
  } else if (game.state === 'won') {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('🏆 YOU SURVIVED!', VIEW_W / 2, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(`Dawn of day 4 — ${game.kills} ${game.kills === 1 ? 'wolf' : 'wolves'} driven off, ${game.built} things built.`, VIEW_W / 2, 360);
    ctx.fillText('Press R to play again', VIEW_W / 2, 420);
  } else if (game.state === 'lost') {
    ctx.fillStyle = '#e63946';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('💀 THE WILDS WIN', VIEW_W / 2, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(`You fell on day ${game.day}. The island keeps your campfire burning.`, VIEW_W / 2, 360);
    ctx.fillText('Press R to try again', VIEW_W / 2, 420);
  }
  ctx.restore();
}

// ---- main draw ---------------------------------------------------------------

export function draw(ctx, game, now) {
  const cam = game.camera;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawGround(ctx, cam, game.world, game.time);

  // Flowers and grass tufts, flat on the ground.
  for (const f of game.world.flowers) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    if (x < -20 || x > VIEW_W + 20 || y < -20 || y > VIEW_H + 20) continue;
    ctx.fillStyle = f.color;
    circle(ctx, x, y, 3);
    circle(ctx, x + 4, y + 2, 2.5);
  }
  ctx.strokeStyle = '#4c8a3f';
  ctx.lineWidth = 2;
  for (const g of game.world.tufts) {
    if (g.taken) continue;
    const x = g.x - cam.x;
    const y = g.y - cam.y;
    if (x < -20 || x > VIEW_W + 20 || y < -20 || y > VIEW_H + 20) continue;
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x - 7, y - 12 * g.size);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 14 * g.size);
    ctx.moveTo(x + 5, y);
    ctx.lineTo(x + 7, y - 12 * g.size);
    ctx.stroke();
  }

  // Everything that stands on the ground, drawn back to front.
  const drawables = [];
  for (const t of game.world.trees) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, cam, now) });
  for (const r of game.world.rocks) drawables.push({ y: r.y, fn: () => drawRock(ctx, r, cam) });
  for (const b of game.world.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, cam) });
  for (const s of game.world.structures) drawables.push({ y: s.y, fn: () => drawStructure(ctx, s, cam, now) });
  for (const w of game.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, cam, now) });
  drawables.push({ y: game.player.y, fn: () => drawPlayer(ctx, game.player, cam, now) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // Floating "+1 Wood" texts.
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px system-ui, sans-serif';
  for (const f of game.floaters) {
    const alpha = Math.max(0, f.life / 0.9);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - (1 - f.life / 0.9) * 30);
  }

  drawLighting(ctx, cam, game, now);
  drawHud(ctx, game);
  if (game.state !== 'playing') drawOverlay(ctx, game);
}
