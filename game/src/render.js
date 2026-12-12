// Canvas rendering for Tidebound Reliquary. Everything is drawn with
// paths and gradients — the game ships no image files at all, so it plays
// offline from its own static files with zero network requests.

import { CARDS, RARITY_COLORS, cardDef, cardName } from './cards.js';
import { NODE_TYPES } from './world.js';

export const W = 1280;
export const H = 720;

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function text(ctx, str, x, y, size, color, align = 'left', weight = '600', font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, color, align = 'center') {
  ctx.font = `500 ${size}px Georgia, serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineHeight, size, color, align, '500'));
  return lines.length;
}

// The flooded tower interior: arched windows, rising water, drifting motes.
export function drawBackground(ctx, time, floor = 1) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#071c2c');
  grad.addColorStop(0.55, '#0a2e42');
  grad.addColorStop(1, '#04121c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // moonlit arched windows
  for (let i = 0; i < 5; i++) {
    const x = 90 + i * 270;
    const y = 60;
    const wg = ctx.createLinearGradient(0, y, 0, y + 300);
    wg.addColorStop(0, 'rgba(144,224,239,0.20)');
    wg.addColorStop(1, 'rgba(17,138,178,0.04)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(x, y + 300);
    ctx.lineTo(x, y + 80);
    ctx.quadraticCurveTo(x + 55, y - 30, x + 110, y + 80);
    ctx.lineTo(x + 110, y + 300);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(168,218,220,0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 55, y + 18);
    ctx.lineTo(x + 55, y + 300);
    ctx.stroke();
  }
  // moon
  ctx.fillStyle = 'rgba(241,250,238,0.9)';
  ctx.beginPath();
  ctx.arc(1130, 96, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(7,28,44,0.85)';
  ctx.beginPath();
  ctx.arc(1112, 84, 30, 0, Math.PI * 2);
  ctx.fill();

  // stone pillars
  ctx.fillStyle = 'rgba(4,18,28,0.55)';
  for (let i = 0; i < 6; i++) ctx.fillRect(i * 256 - 24, 0, 48, H);

  // flood water with animated wave crests
  const waterY = 600 + Math.sin(time / 1400) * 4;
  const water = ctx.createLinearGradient(0, waterY, 0, H);
  water.addColorStop(0, 'rgba(17,138,178,0.55)');
  water.addColorStop(1, 'rgba(3,40,60,0.95)');
  ctx.fillStyle = water;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 32) {
    ctx.lineTo(x, waterY + Math.sin(x / 90 + time / 700) * 5);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(144,224,239,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 32) {
    const y = waterY + Math.sin(x / 90 + time / 700) * 5;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // drifting plankton motes (deterministic positions, time only bobs them)
  ctx.fillStyle = 'rgba(255,209,102,0.5)';
  for (let i = 0; i < 46; i++) {
    const x = (i * 173) % W;
    const y = 80 + ((i * 97) % 480) + Math.sin(time / 900 + i) * 8;
    ctx.beginPath();
    ctx.arc(x, y, i % 5 === 0 ? 2.4 : 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // floor marker carved into the wall
  text(ctx, `FLOOR ${floor} / 12`, W - 24, H - 22, 15, 'rgba(168,218,220,0.55)', 'right', '700');
}

const ART_GLYPHS = {
  flare: '✺', shield: '⛨', harpoon: '➶', lantern: '✦', wave: '≋', fog: '☁',
  drop: '💧', map: '✧', gull: '⌒', anchor: '⚓', heart: '♥', bell: '♩',
  coin: '◉', crown: '♛',
};

export function drawCard(ctx, inst, x, y, w, h, opts = {}) {
  const def = cardDef(inst);
  const base = CARDS[inst.id];
  const rarity = RARITY_COLORS[base.rarity];
  ctx.save();
  if (opts.angle) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(opts.angle);
    ctx.translate(-w / 2, -h / 2);
    x = 0; y = 0;
  }
  // shadow + body
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, x + 4, y + 6, w, h, 12);
  ctx.fill();
  const body = ctx.createLinearGradient(0, y, 0, y + h);
  body.addColorStop(0, opts.dim ? '#5a6b73' : '#fdf3d8');
  body.addColorStop(1, opts.dim ? '#43545c' : '#ecd9a8');
  ctx.fillStyle = body;
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = opts.selected ? '#ffd166' : rarity;
  ctx.lineWidth = opts.selected ? 5 : 3;
  ctx.stroke();
  // art window
  const artH = h * 0.36;
  const art = ctx.createLinearGradient(0, y + 26, 0, y + 26 + artH);
  art.addColorStop(0, '#0a2e42');
  art.addColorStop(1, def.hue || '#118ab2');
  ctx.fillStyle = art;
  rr(ctx, x + 8, y + 28, w - 16, artH, 8);
  ctx.fill();
  text(ctx, ART_GLYPHS[def.art] || '✦', x + w / 2, y + 28 + artH / 2 + 2, h * 0.2, '#fff8e1', 'center', '400');
  // name banner
  ctx.fillStyle = 'rgba(7,28,44,0.92)';
  rr(ctx, x + 6, y + 5, w - 12, 24, 7);
  ctx.fill();
  const nameSize = cardName(inst).length > 15 ? 12 : w < 130 ? 12.5 : 14.5;
  text(ctx, cardName(inst), x + w / 2 + 11, y + 17, nameSize, inst.upgraded ? '#ffd166' : '#fdf3d8', 'center', '700');
  // cost orb (lamp oil)
  ctx.fillStyle = def.unplayable ? '#6d6875' : '#ff8500';
  ctx.beginPath();
  ctx.arc(x + 17, y + 17, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fdf3d8';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, def.unplayable ? '—' : String(def.cost), x + 17, y + 18, 17, '#fff', 'center', '800', 'Arial, sans-serif');
  // type + rarity ribbon
  text(ctx, `${def.type} · ${base.rarity}`, x + w / 2, y + 36 + artH, 11.5, '#5a4a2a', 'center', '700', 'Arial, sans-serif');
  // rules text
  wrapText(ctx, def.text, x + w / 2, y + 56 + artH, w - 18, 16, w < 130 ? 12.5 : 13.5, '#26343c');
  // faint watermark glyph fills the lower card
  ctx.globalAlpha = 0.13;
  text(ctx, ART_GLYPHS[def.art] || '✦', x + w / 2, y + h - h * 0.17, h * 0.22, def.hue || '#118ab2', 'center', '400');
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(90,74,42,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + h - 34);
  ctx.lineTo(x + w - 14, y + h - 34);
  ctx.stroke();
  if (opts.hotkey) {
    ctx.fillStyle = 'rgba(7,28,44,0.85)';
    rr(ctx, x + w / 2 - 13, y + h - 24, 26, 19, 5);
    ctx.fill();
    text(ctx, opts.hotkey, x + w / 2, y + h - 14, 12, '#ffd166', 'center', '800', 'Arial, sans-serif');
  }
  if (opts.price !== undefined) {
    ctx.fillStyle = '#7a5a12';
    rr(ctx, x + w / 2 - 42, y + h - 30, 84, 24, 8);
    ctx.fill();
    text(ctx, `◉ ${opts.price} gold`, x + w / 2, y + h - 18, 14, '#ffe9a8', 'center', '800', 'Arial, sans-serif');
  }
  ctx.restore();
}

// The lampkeeper: hooded figure with a glowing lantern.
export function drawKeeper(ctx, x, y, time, block) {
  const bob = Math.sin(time / 600) * 4;
  ctx.save();
  ctx.translate(x, y + bob);
  // lantern glow
  const glow = ctx.createRadialGradient(52, -34, 4, 52, -34, 120);
  glow.addColorStop(0, 'rgba(255,209,102,0.55)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(52, -34, 120, 0, Math.PI * 2);
  ctx.fill();
  // cloak
  ctx.fillStyle = '#14425e';
  ctx.beginPath();
  ctx.moveTo(-46, 78);
  ctx.quadraticCurveTo(-52, -30, -18, -78);
  ctx.quadraticCurveTo(0, -96, 20, -78);
  ctx.quadraticCurveTo(50, -28, 44, 78);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#57a7c7';
  ctx.lineWidth = 3;
  ctx.stroke();
  // hood + face shadow
  ctx.fillStyle = '#0a2e42';
  ctx.beginPath();
  ctx.arc(1, -64, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(1, -60, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26343c';
  ctx.beginPath();
  ctx.arc(-6, -62, 2.6, 0, Math.PI * 2);
  ctx.arc(8, -62, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // scarf
  ctx.fillStyle = '#e07a5f';
  rr(ctx, -24, -44, 50, 13, 6);
  ctx.fill();
  // arm + lantern
  ctx.strokeStyle = '#14425e';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(26, -18);
  ctx.lineTo(50, -40);
  ctx.stroke();
  ctx.fillStyle = '#26343c';
  rr(ctx, 38, -58, 28, 38, 5);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  rr(ctx, 43, -52, 18, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(52, -39, 6, 0, Math.PI * 2);
  ctx.fill();
  // deck satchel
  ctx.fillStyle = '#7a5a12';
  rr(ctx, -58, 18, 34, 42, 6);
  ctx.fill();
  text(ctx, '▦', -41, 40, 20, '#ffe9a8', 'center', '400');
  ctx.restore();
  if (block > 0) {
    ctx.fillStyle = 'rgba(87,167,199,0.92)';
    rr(ctx, x - 44, y + 92, 88, 26, 13);
    ctx.fill();
    text(ctx, `⛨ ${block} Block`, x, y + 105, 15, '#eaf6fb', 'center', '800', 'Arial, sans-serif');
  }
}

// Stylised sea creatures, one silhouette per art kind.
export function drawCreature(ctx, enemy, x, y, time) {
  const s = enemy.def.scale || 1;
  const bob = Math.sin(time / 700 + enemy.phase) * 6;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  const hue = enemy.def.hue;
  ctx.fillStyle = hue;
  ctx.strokeStyle = 'rgba(4,18,28,0.65)';
  ctx.lineWidth = 3;
  const art = enemy.def.art;
  if (art === 'crab') {
    ctx.beginPath(); ctx.ellipse(0, 8, 58, 36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.arc(dir * 72, -22, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0a2e42';
      ctx.beginPath(); ctx.moveTo(dir * 72, -22); ctx.lineTo(dir * 96, -44); ctx.lineTo(dir * 88, -12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = hue;
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = hue; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(dir * 44, 30 + i * 4); ctx.lineTo(dir * (78 + i * 8), 58); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(4,18,28,0.65)'; ctx.lineWidth = 3;
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-16, -30, 9, 0, Math.PI * 2); ctx.arc(16, -30, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0a2e42';
    ctx.beginPath(); ctx.arc(-16, -30, 4, 0, Math.PI * 2); ctx.arc(16, -30, 4, 0, Math.PI * 2); ctx.fill();
  } else if (art === 'jelly' || art === 'siren') {
    ctx.beginPath();
    ctx.arc(0, -6, 52, Math.PI, 0);
    ctx.quadraticCurveTo(52, 26, 26, 20);
    ctx.quadraticCurveTo(0, 34, -26, 20);
    ctx.quadraticCurveTo(-52, 26, -52, -6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = hue; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 14, 24);
      ctx.quadraticCurveTo(i * 14 + Math.sin(time / 300 + i) * 10, 58, i * 12, 88);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,248,225,0.95)';
    ctx.beginPath(); ctx.arc(0, -18, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0a2e42';
    ctx.beginPath(); ctx.arc(-5, -20, 3, 0, Math.PI * 2); ctx.arc(6, -20, 3, 0, Math.PI * 2); ctx.fill();
  } else if (art === 'eel' || art === 'leviathan') {
    ctx.beginPath();
    ctx.moveTo(-88, 42);
    ctx.quadraticCurveTo(-40, -52, 30, -34);
    ctx.quadraticCurveTo(92, -20, 84, 30);
    ctx.quadraticCurveTo(60, 66, 6, 58);
    ctx.quadraticCurveTo(-60, 76, -88, 42);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.ellipse(-8, 34, 62, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(52, -14, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0a2e42';
    ctx.beginPath(); ctx.arc(55, -14, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fdf3d8';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(36 + i * 10, 24);
      ctx.lineTo(40 + i * 10, 36);
      ctx.lineTo(44 + i * 10, 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(4,18,28,0.5)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(30, 24); ctx.quadraticCurveTo(58, 34, 82, 22); ctx.stroke();
    ctx.strokeStyle = hue; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-80, 36); ctx.quadraticCurveTo(-118, 10, -104, -34); ctx.stroke();
  } else if (art === 'bell') {
    ctx.beginPath();
    ctx.moveTo(-48, 52);
    ctx.quadraticCurveTo(-44, -44, 0, -58);
    ctx.quadraticCurveTo(44, -44, 48, 52);
    ctx.lineTo(58, 66); ctx.lineTo(-58, 66);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a5a12';
    ctx.beginPath(); ctx.arc(0, 82, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0a2e42';
    ctx.beginPath(); ctx.arc(-15, -6, 5, 0, Math.PI * 2); ctx.arc(15, -6, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0a2e42'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 16, 16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else if (art === 'kraken') {
    ctx.beginPath(); ctx.ellipse(0, -26, 54, 62, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = hue; ctx.lineWidth = 13; ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 15, 28);
      ctx.quadraticCurveTo(i * 26 + Math.sin(time / 350 + i * 2) * 12, 72, i * 30, 96);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-18, -36, 12, 0, Math.PI * 2); ctx.arc(18, -36, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0a2e42';
    ctx.beginPath(); ctx.arc(-18, -36, 5.5, 0, Math.PI * 2); ctx.arc(18, -36, 5.5, 0, Math.PI * 2); ctx.fill();
  } else { // wraith and anything else: a hooded spectre
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(-46, 84);
    ctx.quadraticCurveTo(-56, -40, 0, -74);
    ctx.quadraticCurveTo(56, -40, 46, 84);
    ctx.quadraticCurveTo(28, 62, 14, 84);
    ctx.quadraticCurveTo(0, 62, -14, 84);
    ctx.quadraticCurveTo(-28, 62, -46, 84);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#04121c';
    ctx.beginPath(); ctx.ellipse(0, -34, 24, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a8dadc';
    ctx.beginPath(); ctx.arc(-9, -38, 4.5, 0, Math.PI * 2); ctx.arc(9, -38, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Intent badge above an enemy: what it will do on its turn.
export function drawIntent(ctx, enemy, x, y) {
  const move = enemy.intent;
  if (!move) return;
  let label;
  let color;
  if (move.kind === 'attack') {
    const per = Math.max(0, Math.round((move.value + enemy.strength) * (enemy.weak > 0 ? 0.75 : 1)));
    label = `⚔ ${per}${move.hits > 1 ? '×' + move.hits : ''}`;
    color = '#ef476f';
  } else if (move.kind === 'defend') { label = `⛨ ${move.value}`; color = '#57a7c7'; }
  else if (move.kind === 'buff') { label = `▲ +${move.value} Str`; color = '#f2c14e'; }
  else { label = '☁ Debuff'; color = '#cdb4db'; }
  ctx.fillStyle = 'rgba(4,18,28,0.88)';
  rr(ctx, x - 62, y - 18, 124, 36, 18);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, label, x, y - 5, 17, color, 'center', '800', 'Arial, sans-serif');
  text(ctx, move.label, x, y + 11, 11.5, '#cfe3ec', 'center', '600', 'Arial, sans-serif');
}

export function drawHealthBar(ctx, x, y, w, hp, maxHp, block) {
  ctx.fillStyle = 'rgba(4,18,28,0.85)';
  rr(ctx, x - w / 2, y, w, 22, 11);
  ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  ctx.fillStyle = frac > 0.35 ? '#c9184a' : '#ff8500';
  if (frac > 0) {
    rr(ctx, x - w / 2 + 2, y + 2, (w - 4) * frac, 18, 9);
    ctx.fill();
  }
  text(ctx, `${hp} / ${maxHp}`, x, y + 11, 14, '#fff', 'center', '800', 'Arial, sans-serif');
  if (block > 0) {
    ctx.fillStyle = '#57a7c7';
    ctx.beginPath();
    ctx.arc(x - w / 2 - 4, y + 11, 15, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(block), x - w / 2 - 4, y + 11, 14, '#fff', 'center', '800', 'Arial, sans-serif');
  }
}

export function drawMapNode(ctx, node, x, y, state, time) {
  const info = NODE_TYPES[node.type];
  const r = node.type === 'boss' ? 27 : 18;
  if (state === 'available') {
    const pulse = 1 + Math.sin(time / 280) * 0.12;
    ctx.strokeStyle = 'rgba(255,209,102,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r * pulse + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = state === 'visited' ? '#274b5e' : state === 'current' ? '#ffd166' : '#0d3349';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = info.color;
  ctx.lineWidth = state === 'available' ? 4 : 2.5;
  ctx.stroke();
  text(ctx, node.visited && state !== 'current' ? '✓' : info.icon, x, y + 1, r * 0.95, state === 'current' ? '#26343c' : info.color, 'center', '700');
  if (state === 'available' || state === 'current' || node.type === 'boss' || node.type === 'elite') {
    ctx.fillStyle = 'rgba(4,18,28,0.85)';
    rr(ctx, x - 38, y + r + 3, 76, 18, 9);
    ctx.fill();
    text(ctx, state === 'current' ? 'You are here' : info.label, x, y + r + 12, 11.5,
      state === 'available' ? '#ffe9a8' : 'rgba(207,227,236,0.9)', 'center', '700', 'Arial, sans-serif');
  }
}
