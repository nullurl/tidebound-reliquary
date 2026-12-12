// Tidebound Reliquary — a complete roguelike deckbuilder in the browser.
//
// Climb twelve flooded floors of a drowned tower. Each floor is a branching
// map of rooms: battles, elites, shrines, merchants and mysteries, ending
// at the Hollow Leviathan. In combat you spend lamp-oil energy to play
// cards from your hand against enemies whose next move — their intent —
// is always shown. Win fights to draft new cards into your deck, rest to
// heal or upgrade, and build a deck strong enough to relight the tower.
//
// Controls: mouse to click cards, enemies, rooms and buttons; keys 1-7
// select/play a card, ←/→ choose a target, Enter plays, E ends the turn,
// D views your deck, M toggles sound, R starts a new run from the end screen.

import { makeRng, hashSeed } from './random.js';
import { CARDS, STARTER_DECK, REWARD_POOL, cardDef, cardName, makeCard } from './cards.js';
import { ENEMIES, RELICS, FLOORS, generateMap, encounterFor, EVENTS } from './world.js';
import {
  W, H, rr, text, wrapText, drawBackground, drawCard, drawKeeper,
  drawCreature, drawIntent, drawHealthBar, drawMapNode,
} from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

let hitboxes = [];
let mouse = { x: -99, y: -99 };
let floaters = [];
let shake = 0;

const G = {
  screen: 'title',
  seed: 1,
  rng: makeRng(1),
  hp: 72, maxHp: 72, gold: 99,
  deck: [], relics: [],
  map: [], current: null, floor: 1,
  combat: null,
  reward: null, shop: null, event: null, rest: null,
  deckReturn: 'map',
  message: '',
  stats: { kills: 0, cardsPlayed: 0, goldEarned: 0, turns: 0 },
  won: false,
};

function hasRelic(id) { return G.relics.includes(id); }

function newRun(seed) {
  G.seed = seed;
  G.rng = makeRng(seed);
  G.hp = 72; G.maxHp = 72; G.gold = 99;
  G.deck = STARTER_DECK.map((id) => makeCard(id));
  G.relics = [];
  G.map = generateMap(G.rng);
  G.current = null;
  G.floor = 1;
  G.combat = null; G.reward = null; G.shop = null; G.event = null; G.rest = null;
  G.stats = { kills: 0, cardsPlayed: 0, goldEarned: 0, turns: 0 };
  G.won = false;
  G.message = 'Choose a room on floor 1. The water is rising.';
  G.screen = 'map';
}

function availableNodes() {
  if (!G.current) return G.map[0];
  return G.current.next.map((i) => G.map[G.current.floor][i]);
}

function enterNode(node) {
  node.visited = true;
  G.current = node;
  G.floor = node.floor;
  sfx.select();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') startCombat(node);
  else if (node.type === 'rest') { G.rest = { done: false }; G.screen = 'rest'; }
  else if (node.type === 'shop') openShop();
  else if (node.type === 'event') {
    G.event = { def: G.rng.pick(EVENTS), resolved: '' };
    G.screen = 'event';
  }
}

function makeEnemy(id, index) {
  const def = ENEMIES[id];
  const hp = G.rng.int(def.hp[0], def.hp[1]);
  const enemy = {
    id, def, hp, maxHp: hp, block: 0, poison: 0, vulnerable: 0, weak: 0,
    strength: 0, intent: null, moveIndex: G.rng.int(0, def.moves.length - 1),
    phase: index * 1.7,
  };
  rollIntent(enemy);
  return enemy;
}

function rollIntent(enemy) {
  enemy.intent = enemy.def.moves[enemy.moveIndex % enemy.def.moves.length];
  enemy.moveIndex += 1;
}

function startCombat(node) {
  const ids = encounterFor(G.rng, node.floor, node.type);
  G.combat = {
    node,
    enemies: ids.map((id, i) => makeEnemy(id, i)),
    drawPile: G.rng.shuffle(G.deck.slice()),
    hand: [], discard: [], exhausted: [],
    energy: 3, maxEnergy: 3, block: hasRelic('gull_feather') ? 6 : 0,
    strength: hasRelic('iron_anchor') ? 1 : 0,
    turn: 0, selected: -1, target: 0,
    firstAttackUsed: false,
    log: [`${ids.map((id) => ENEMIES[id].name).join(' and ')} block the stair!`],
  };
  G.message = '';
  G.screen = 'combat';
  startPlayerTurn(true);
}

function logLine(line) {
  const c = G.combat;
  if (!c) return;
  c.log.push(line);
  if (c.log.length > 5) c.log.shift();
}

function drawCards(n) {
  const c = G.combat;
  for (let i = 0; i < n; i++) {
    if (c.drawPile.length === 0) {
      if (c.discard.length === 0) return;
      c.drawPile = G.rng.shuffle(c.discard);
      c.discard = [];
      logLine('Discard shuffled back into the deck.');
    }
    if (c.hand.length < 10) c.hand.push(c.drawPile.pop());
    else c.discard.push(c.drawPile.pop());
  }
}

function startPlayerTurn(first = false) {
  const c = G.combat;
  c.turn += 1;
  G.stats.turns += 1;
  if (!first) c.block = 0;
  c.energy = c.maxEnergy;
  if (first && hasRelic('everfull_flask')) c.energy += 1;
  if (hasRelic('tide_clock') && c.turn % 3 === 0) c.energy += 1;
  drawCards(first && hasRelic('brass_compass') ? 6 : 5);
  c.selected = -1;
  logLine(`— Turn ${c.turn}: your move. Energy ${c.energy}.`);
  sfx.turn();
}

function floater(x, y, str, color) {
  floaters.push({ x, y, str, color, born: performance.now() });
}

function enemyPos(index, count) {
  const spread = count === 1 ? [880] : count === 2 ? [760, 1010] : [660, 880, 1100];
  return { x: spread[index], y: 300 };
}

function damageEnemy(enemy, amount, sourceLabel) {
  let dmg = amount;
  if (enemy.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  dmg -= blocked;
  enemy.hp -= dmg;
  const idx = G.combat.enemies.indexOf(enemy);
  const pos = enemyPos(idx, G.combat.enemies.length);
  floater(pos.x, pos.y - 110, blocked && !dmg ? `⛨ ${blocked}` : `-${dmg}`, '#ffd166');
  if (dmg > 0) sfx.hit();
  logLine(`${sourceLabel} hits ${enemy.def.name} for ${dmg}${blocked ? ` (${blocked} blocked)` : ''}.`);
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.dead = true;
    G.stats.kills += 1;
    logLine(`${enemy.def.name} sinks beneath the flood.`);
    floater(pos.x, pos.y - 60, 'SUNK!', '#57c7a3');
  }
}

function damagePlayer(amount, sourceLabel) {
  const c = G.combat;
  const blocked = Math.min(c.block, amount);
  c.block -= blocked;
  const dmg = amount - blocked;
  G.hp -= dmg;
  shake = dmg > 0 ? 10 : 3;
  floater(215, 190, dmg > 0 ? `-${dmg} HP` : `⛨ ${blocked}`, dmg > 0 ? '#ef476f' : '#90e0ef');
  if (dmg > 0) sfx.hurt(); else sfx.block();
  logLine(`${sourceLabel} hits you for ${dmg}${blocked ? ` (${blocked} blocked)` : ''}.`);
}

function livingEnemies() {
  return G.combat.enemies.filter((e) => !e.dead);
}

function playCard(handIndex, targetIndex) {
  const c = G.combat;
  const inst = c.hand[handIndex];
  if (!inst) return;
  const def = cardDef(inst);
  if (def.unplayable) { G.message = 'Waterlogged cannot be played.'; return; }
  if (def.cost > c.energy) { G.message = 'Not enough lamp oil (energy).'; return; }
  const targets = def.all ? livingEnemies()
    : def.target === 'enemy' ? [c.enemies[targetIndex]].filter((e) => e && !e.dead)
    : [];
  if (def.target === 'enemy' && !def.all && targets.length === 0) {
    G.message = 'Choose a living enemy to target.';
    return;
  }
  c.energy -= def.cost;
  c.hand.splice(handIndex, 1);
  c.selected = -1;
  G.stats.cardsPlayed += 1;
  sfx.card();
  logLine(`You play ${cardName(inst)}.`);
  if (def.damage) {
    let bonus = c.strength;
    if (hasRelic('storm_lens') && !c.firstAttackUsed && def.type === 'Attack') bonus += 6;
    if (def.type === 'Attack') c.firstAttackUsed = true;
    const hits = def.hits || 1;
    for (let h = 0; h < hits; h++) {
      for (const enemy of targets) {
        if (!enemy.dead) damageEnemy(enemy, def.damage + bonus, cardName(inst));
      }
    }
  }
  for (const enemy of targets) {
    if (enemy.dead) continue;
    if (def.poison) { enemy.poison += def.poison; logLine(`${enemy.def.name} gains ${def.poison} Poison.`); }
    if (def.vulnerable) enemy.vulnerable += def.vulnerable;
    if (def.weak) enemy.weak += def.weak;
  }
  if (def.block) { c.block += def.block; sfx.block(); logLine(`You gain ${def.block} Block.`); }
  if (def.strength) { c.strength += def.strength; logLine(`Strength rises to ${c.strength}.`); }
  if (def.energy) c.energy += def.energy;
  if (def.heal) {
    const healed = Math.min(G.maxHp - G.hp, def.heal);
    G.hp += healed; sfx.heal();
    floater(215, 160, `+${healed} HP`, '#57c7a3');
  }
  if (def.gold) { G.gold += def.gold; G.stats.goldEarned += def.gold; sfx.coin(); }
  if (def.draw) drawCards(def.draw);
  if (def.exhaust) c.exhausted.push(inst); else c.discard.push(inst);
  checkCombatEnd();
}

function endTurn() {
  const c = G.combat;
  if (!c || G.screen !== 'combat') return;
  c.discard.push(...c.hand);
  c.hand = [];
  c.selected = -1;
  // poison ticks before enemies act
  for (const enemy of livingEnemies()) {
    if (enemy.poison > 0) {
      enemy.hp -= enemy.poison;
      logLine(`Poison deals ${enemy.poison} to ${enemy.def.name}.`);
      const idx = c.enemies.indexOf(enemy);
      const pos = enemyPos(idx, c.enemies.length);
      floater(pos.x, pos.y - 110, `☠ ${enemy.poison}`, '#95d5b2');
      enemy.poison = Math.max(0, enemy.poison - 1);
      if (enemy.hp <= 0 && !enemy.dead) {
        enemy.dead = true;
        G.stats.kills += 1;
        logLine(`${enemy.def.name} succumbs to poison.`);
      }
    }
  }
  if (checkCombatEnd()) return;
  for (const enemy of livingEnemies()) {
    enemy.block = 0;
    const move = enemy.intent;
    if (move.kind === 'attack') {
      const per = Math.max(0, Math.round((move.value + enemy.strength) * (enemy.weak > 0 ? 0.75 : 1)));
      const hits = move.hits || 1;
      for (let h = 0; h < hits; h++) damagePlayer(per, `${enemy.def.name}'s ${move.label}`);
    } else if (move.kind === 'defend') {
      enemy.block += move.value;
      logLine(`${enemy.def.name} gains ${move.value} Block (${move.label}).`);
    } else if (move.kind === 'buff') {
      enemy.strength += move.value;
      logLine(`${enemy.def.name} grows stronger (+${move.value} Strength).`);
    } else if (move.kind === 'debuff') {
      // chill: next turn starts with one less energy, modelled as a curse
      // card shuffled into the discard plus a small energy tax now
      c.discard.push(makeCard('waterlogged'));
      logLine(`${enemy.def.name}'s ${move.label} soaks your deck: Waterlogged added.`);
    }
    if (enemy.vulnerable > 0) enemy.vulnerable -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
    rollIntent(enemy);
    if (G.hp <= 0) { finishRun(false); return; }
  }
  startPlayerTurn();
}

function checkCombatEnd() {
  if (!G.combat || livingEnemies().length > 0) return false;
  const node = G.combat.node;
  if (hasRelic('coral_heart')) G.hp = Math.min(G.maxHp, G.hp + 4);
  if (node.type === 'boss') { finishRun(true); return true; }
  let gold = node.type === 'elite' ? G.rng.int(45, 65) : G.rng.int(16, 30);
  if (hasRelic('pearl_purse')) gold = Math.round(gold * 1.4);
  G.gold += gold;
  G.stats.goldEarned += gold;
  const choices = [];
  const pool = G.rng.shuffle(REWARD_POOL.slice());
  for (const id of pool) {
    if (choices.length >= 3) break;
    const rarity = CARDS[id].rarity;
    const roll = G.rng.next();
    const wanted = node.type === 'elite'
      ? (rarity === 'rare' ? roll < 0.55 : rarity === 'uncommon' ? roll < 0.85 : true)
      : (rarity === 'rare' ? roll < 0.14 : rarity === 'uncommon' ? roll < 0.5 : true);
    if (wanted) choices.push(makeCard(id));
  }
  while (choices.length < 3) choices.push(makeCard(G.rng.pick(REWARD_POOL)));
  let relic = null;
  if (node.type === 'elite') {
    const missing = Object.keys(RELICS).filter((id) => !hasRelic(id));
    if (missing.length) relic = G.rng.pick(missing);
  }
  G.reward = { gold, choices, relic, elite: node.type === 'elite' };
  G.combat = null;
  G.screen = 'reward';
  sfx.coin();
  return true;
}

function finishRun(won) {
  G.won = won;
  G.screen = 'end';
  if (won) sfx.win(); else sfx.lose();
}

function openShop() {
  const ids = G.rng.shuffle(REWARD_POOL.slice()).slice(0, 5);
  G.shop = {
    cards: ids.map((id) => ({
      inst: makeCard(id),
      price: CARDS[id].rarity === 'rare' ? G.rng.int(140, 175)
        : CARDS[id].rarity === 'uncommon' ? G.rng.int(75, 105) : G.rng.int(45, 70),
      sold: false,
    })),
    removalPrice: 75,
    removed: false,
    message: '“Mind the tide, keeper. Everything must go — preferably upward.”',
  };
  G.screen = 'shop';
}

function grantRelic() {
  const missing = Object.keys(RELICS).filter((id) => !hasRelic(id));
  if (!missing.length) { G.gold += 50; return 'No relics remain — 50 gold instead.'; }
  const id = G.rng.pick(missing);
  G.relics.push(id);
  return `Gained relic: ${RELICS[id].name} — ${RELICS[id].text}`;
}

function resolveEvent(choice) {
  const ev = G.event;
  if (ev.resolved) return;
  if (choice.need && choice.need.gold && G.gold < choice.need.gold) {
    ev.resolved = 'You cannot afford that.';
    return;
  }
  if (choice.cost) G.gold -= choice.cost;
  switch (choice.effect) {
    case 'relic': ev.resolved = grantRelic(); break;
    case 'relic_hurt':
      G.hp -= choice.amount;
      ev.resolved = grantRelic();
      if (G.hp <= 0) { finishRun(false); return; }
      break;
    case 'heal': {
      const healed = Math.min(G.maxHp - G.hp, choice.amount);
      G.hp += healed; sfx.heal();
      ev.resolved = `You rest a moment. Healed ${healed} HP.`;
      break;
    }
    case 'gold':
      G.gold += choice.amount; G.stats.goldEarned += choice.amount; sfx.coin();
      ev.resolved = `Gained ${choice.amount} gold.`;
      break;
    case 'upgrade': {
      const candidates = G.deck.filter((c) => !c.upgraded && CARDS[c.id].rarity !== 'curse');
      if (candidates.length) {
        const card = G.rng.pick(candidates);
        card.upgraded = true;
        ev.resolved = `${CARDS[card.id].name} is upgraded to ${cardName(card)}.`;
      } else ev.resolved = 'Every card is already upgraded.';
      break;
    }
    case 'remove': {
      if (G.deck.length > 5) {
        const idx = G.rng.int(0, G.deck.length - 1);
        const [gone] = G.deck.splice(idx, 1);
        ev.resolved = `The pool keeps your ${cardName(gone)}. Deck thinned.`;
      } else ev.resolved = 'Your deck is too thin to thin further.';
      break;
    }
    case 'curse_gold':
      G.deck.push(makeCard('waterlogged'));
      G.gold += choice.amount; G.stats.goldEarned += choice.amount;
      ev.resolved = `Waterlogged joins your deck. Gained ${choice.amount} gold.`;
      break;
    default: ev.resolved = 'You walk on. The tide keeps its secrets.';
  }
}

// ---------------------------------------------------------------------------
// Screens. Every frame rebuilds the hitbox list; clicks resolve against the
// most recently drawn frame, so what you see is exactly what you can click.

function button(x, y, w, h, label, action, data, opts = {}) {
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.fillStyle = opts.disabled ? 'rgba(38,52,60,0.85)'
    : hover ? '#ffd166' : opts.primary ? '#e07a5f' : 'rgba(13,51,73,0.92)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = opts.disabled ? '#43545c' : '#a8dadc';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 19,
    opts.disabled ? '#8aa0ab' : hover ? '#26343c' : '#fdf3d8', 'center', '800');
  if (!opts.disabled) hitboxes.push({ x, y, w, h, action, data });
  return hover;
}

function drawTopBar() {
  ctx.fillStyle = 'rgba(4,18,28,0.82)';
  rr(ctx, 14, 12, W - 28, 52, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,218,220,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, '✦ TIDEBOUND RELIQUARY', 34, 39, 20, '#ffd166', 'left', '800');
  text(ctx, `♥ ${G.hp} / ${G.maxHp}`, 430, 39, 20, '#ff8fab', 'left', '800', 'Arial, sans-serif');
  text(ctx, `◉ ${G.gold} gold`, 580, 39, 20, '#f2c14e', 'left', '800', 'Arial, sans-serif');
  text(ctx, `Floor ${G.floor} / ${FLOORS}`, 740, 39, 19, '#a8dadc', 'left', '700', 'Arial, sans-serif');
  text(ctx, `Seed ${G.seed}`, 862, 39, 15, 'rgba(207,227,236,0.7)', 'left', '600', 'Arial, sans-serif');
  // relic icons along the top bar
  G.relics.slice(0, 4).forEach((id, i) => {
    const x = 992 + i * 32;
    ctx.fillStyle = 'rgba(242,193,78,0.18)';
    ctx.beginPath(); ctx.arc(x, 38, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, RELICS[id].icon, x, 39, 15, '#ffe9a8', 'center', '700');
  });
  button(W - 176, 20, 72, 36, 'Deck (D)', 'deck', null, { size: 15 });
  button(W - 94, 20, 72, 36, isMuted() ? '♪ Off' : '♪ On', 'mute', null, { size: 15 });
}

function drawTitle(time) {
  drawBackground(ctx, time, 1);
  // hero keeper + a fan of cards
  drawKeeper(ctx, 300, 400, time, 0);
  const fan = ['leviathan_call', 'aegis_of_dawn', 'perfect_storm', 'sunken_crown'];
  fan.forEach((id, i) => {
    drawCard(ctx, makeCard(id, i === 1), 760 + i * 118, 300 + Math.abs(i - 1.5) * 22, 150, 212,
      { angle: (i - 1.5) * 0.09 });
  });
  text(ctx, 'TIDEBOUND', 640, 128, 84, '#fdf3d8', 'center', '800');
  text(ctx, 'R E L I Q U A R Y', 640, 196, 44, '#ffd166', 'center', '800');
  wrapText(ctx,
    'A roguelike deckbuilder. Climb twelve flooded floors, draft cards into your deck, ' +
    'read every enemy intent, and relight the tower before the Hollow Leviathan drowns the light.',
    640, 248, 820, 26, 19, '#cfe3ec');
  button(490, 560, 300, 62, '▶  Begin the climb', 'start', null, { primary: true, size: 24 });
  text(ctx, 'Mouse: click cards, enemies & rooms · Keys 1-7 play cards · E end turn · D deck · M sound',
    640, 656, 16, 'rgba(207,227,236,0.85)', 'center', '600', 'Arial, sans-serif');
  text(ctx, 'Every run is seeded — the same seed replays the same tower.',
    640, 682, 15, 'rgba(168,218,220,0.65)', 'center', '500', 'Arial, sans-serif');
}

function mapNodePos(node) {
  const x = 330 + node.x * 620;
  const y = 648 - (node.floor - 1) * 44;
  return { x, y };
}

function drawMap(time) {
  drawBackground(ctx, time, G.floor);
  drawTopBar();
  text(ctx, 'The flooded tower — choose your next room', 640, 92, 26, '#fdf3d8', 'center', '800');
  if (G.message) text(ctx, G.message, 640, 120, 16, '#ffe9a8', 'center', '600', 'Arial, sans-serif');
  const available = availableNodes();
  // edges
  for (const row of G.map) {
    for (const node of row) {
      const a = mapNodePos(node);
      for (const nextIdx of node.next) {
        const b = mapNodePos(G.map[node.floor][nextIdx]);
        const live = G.current === node || (!G.current && node.floor === 0);
        ctx.strokeStyle = live ? 'rgba(255,209,102,0.75)' : 'rgba(168,218,220,0.28)';
        ctx.lineWidth = live ? 3 : 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 8, b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  for (const row of G.map) {
    for (const node of row) {
      const pos = mapNodePos(node);
      const state = node === G.current ? 'current'
        : available.includes(node) ? 'available'
        : node.visited ? 'visited' : 'locked';
      drawMapNode(ctx, node, pos.x, pos.y, state, time);
      if (state === 'available') {
        hitboxes.push({ x: pos.x - 34, y: pos.y - 34, w: 68, h: 68, action: 'node', data: node });
      }
    }
  }
  // deck summary panel
  ctx.fillStyle = 'rgba(4,18,28,0.82)';
  rr(ctx, 18, 470, 250, 150, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(168,218,220,0.35)'; ctx.stroke();
  text(ctx, `Your deck: ${G.deck.length} cards`, 36, 496, 18, '#fdf3d8', 'left', '800');
  const counts = {};
  for (const c of G.deck) counts[CARDS[c.id].type] = (counts[CARDS[c.id].type] || 0) + 1;
  Object.entries(counts).forEach(([type, n], i) => {
    text(ctx, `${type}: ${n}`, 36, 526 + i * 24, 16, '#cfe3ec', 'left', '600', 'Arial, sans-serif');
  });
  text(ctx, 'The run ends at the top:', 36, 526 + Object.keys(counts).length * 24 + 6, 14, '#ffe9a8', 'left', '600', 'Arial, sans-serif');
  text(ctx, 'kill the Leviathan or drown.', 36, 526 + Object.keys(counts).length * 24 + 28, 14, '#ffe9a8', 'left', '600', 'Arial, sans-serif');
  // legend
  ctx.fillStyle = 'rgba(4,18,28,0.82)';
  rr(ctx, 998, 150, 264, 252, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(168,218,220,0.35)'; ctx.stroke();
  text(ctx, 'Rooms', 1018, 178, 19, '#fdf3d8', 'left', '800');
  const legend = [
    ['⚔', 'Battle — draft a card', '#e07a5f'],
    ['☠', 'Elite — relic + gold', '#ef476f'],
    ['✚', 'Shrine — heal / forge', '#57c7a3'],
    ['◉', 'Merchant — buy / thin', '#f2c14e'],
    ['?', 'Mystery — a choice', '#cdb4db'],
    ['♛', 'Leviathan — run ends', '#7aa2ff'],
  ];
  legend.forEach(([icon, label, color], i) => {
    text(ctx, icon, 1032, 214 + i * 32, 19, color, 'center', '800');
    text(ctx, label, 1056, 214 + i * 32, 14.5, '#cfe3ec', 'left', '600', 'Arial, sans-serif');
  });
  if (G.relics.length) {
    text(ctx, 'Relics', 1018, 440, 19, '#fdf3d8', 'left', '800');
    G.relics.forEach((id, i) => {
      text(ctx, `${RELICS[id].icon} ${RELICS[id].name}`, 1018, 470 + i * 26, 15, '#ffe9a8', 'left', '600', 'Arial, sans-serif');
    });
  }
}

function drawCombat(time) {
  const c = G.combat;
  drawBackground(ctx, time, G.floor);
  drawTopBar();
  const nodeLabel = c.node.type === 'boss' ? '♛ THE HOLLOW LEVIATHAN'
    : c.node.type === 'elite' ? '☠ ELITE ENCOUNTER' : `⚔ Floor ${G.floor} battle`;
  text(ctx, nodeLabel, 640, 92, 24, c.node.type === 'boss' ? '#ffd166' : '#fdf3d8', 'center', '800');
  text(ctx, `Turn ${c.turn}`, 640, 118, 15, 'rgba(207,227,236,0.8)', 'center', '700', 'Arial, sans-serif');

  drawKeeper(ctx, 215, 330, time, c.block);
  drawHealthBar(ctx, 215, 448, 190, G.hp, G.maxHp, 0);
  text(ctx, c.strength > 0 ? `The Lampkeeper · ▲ Str ${c.strength}` : 'The Lampkeeper',
    215, 486, 16, '#cfe3ec', 'center', '700');

  // energy orb — the lamp oil counter
  const orbX = 92; const orbY = 560;
  const glow = ctx.createRadialGradient(orbX, orbY, 6, orbX, orbY, 74);
  glow.addColorStop(0, 'rgba(255,133,0,0.6)');
  glow.addColorStop(1, 'rgba(255,133,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(orbX, orbY, 74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8500';
  ctx.beginPath(); ctx.arc(orbX, orbY, 42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fdf3d8'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, `${c.energy}/${c.maxEnergy}`, orbX, orbY - 4, 26, '#fff', 'center', '800', 'Arial, sans-serif');
  text(ctx, 'ENERGY', orbX, orbY + 20, 11, '#ffe9a8', 'center', '800', 'Arial, sans-serif');
  for (let i = 0; i < c.maxEnergy; i++) {
    ctx.fillStyle = i < c.energy ? '#ffd166' : 'rgba(255,209,102,0.25)';
    ctx.beginPath(); ctx.arc(orbX - 22 + i * 22, orbY + 58, 8, 0, Math.PI * 2); ctx.fill();
  }

  // draw / discard piles
  const pile = (x, label, n, color) => {
    ctx.fillStyle = 'rgba(4,18,28,0.85)';
    rr(ctx, x, 500, 92, 64, 10); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, String(n), x + 46, 524, 26, '#fdf3d8', 'center', '800', 'Arial, sans-serif');
    text(ctx, label, x + 46, 550, 12, color, 'center', '800', 'Arial, sans-serif');
  };
  pile(150, 'DRAW PILE', c.drawPile.length, '#57c7a3');
  pile(1090, 'DISCARD', c.discard.length, '#e07a5f');
  if (c.exhausted.length) pile(1090, 'EXHAUST', c.exhausted.length, '#cdb4db');

  // enemies with intents
  c.enemies.forEach((enemy, i) => {
    if (enemy.dead) return;
    const pos = enemyPos(i, c.enemies.length);
    const targeted = c.selected >= 0 && c.target === i;
    if (targeted) {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(pos.x, pos.y, 104, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    drawCreature(ctx, enemy, pos.x, pos.y, time);
    text(ctx, enemy.def.name, pos.x, pos.y + 108, 17, '#fdf3d8', 'center', '800');
    drawHealthBar(ctx, pos.x, pos.y + 122, 190, enemy.hp, enemy.maxHp, enemy.block);
    const statuses = [];
    if (enemy.poison) statuses.push(`☠ Poison ${enemy.poison}`);
    if (enemy.vulnerable) statuses.push(`◎ Vulnerable ${enemy.vulnerable}`);
    if (enemy.weak) statuses.push(`☁ Weak ${enemy.weak}`);
    if (enemy.strength) statuses.push(`▲ Str ${enemy.strength}`);
    if (statuses.length) {
      text(ctx, statuses.join('   '), pos.x, pos.y + 160, 14, '#a8dadc', 'center', '700', 'Arial, sans-serif');
    }
    hitboxes.push({ x: pos.x - 100, y: pos.y - 110, w: 200, h: 240, action: 'enemy', data: i });
  });

  // combat log (drawn after creatures; intent badges go on top of it)
  ctx.fillStyle = 'rgba(4,18,28,0.78)';
  rr(ctx, 348, 126, 584, 88, 12); ctx.fill();
  c.log.slice(-4).forEach((line, i) => {
    text(ctx, line, 364, 145 + i * 20, 14.5, i === c.log.slice(-4).length - 1 ? '#ffe9a8' : 'rgba(207,227,236,0.78)',
      'left', '600', 'Arial, sans-serif');
  });
  c.enemies.forEach((enemy, i) => {
    if (enemy.dead) return;
    const pos = enemyPos(i, c.enemies.length);
    drawIntent(ctx, enemy, pos.x, pos.y - 132);
  });
  if (G.message) text(ctx, G.message, 640, 232, 16, '#ff8fab', 'center', '700', 'Arial, sans-serif');

  // hand of cards, fanned along the bottom
  const hand = c.hand;
  const cardW = hand.length > 6 ? 128 : 148;
  const cardH = cardW * 1.42;
  const totalW = hand.length * (cardW * 0.82);
  const startX = 640 - totalW / 2;
  hand.forEach((inst, i) => {
    const def = cardDef(inst);
    const x = startX + i * cardW * 0.82;
    const hover = mouse.x >= x && mouse.x <= x + cardW && mouse.y >= 720 - cardH - 70;
    const lift = c.selected === i ? 64 : hover ? 40 : 0;
    const y = 720 - cardH + 26 - lift + Math.abs(i - (hand.length - 1) / 2) * 7;
    drawCard(ctx, inst, x, y, cardW, cardH, {
      selected: c.selected === i,
      dim: def.unplayable || def.cost > c.energy,
      hotkey: String(i + 1),
      angle: (i - (hand.length - 1) / 2) * 0.035,
    });
    hitboxes.push({ x, y: y - 10, w: cardW, h: cardH, action: 'card', data: i });
  });
  if (c.selected >= 0) {
    ctx.fillStyle = 'rgba(4,18,28,0.85)';
    rr(ctx, 330, 244, 620, 30, 15); ctx.fill();
    text(ctx, 'Click an enemy to strike — or press ←/→ then Enter. Click the card again to cancel.',
      640, 259, 16, '#ffd166', 'center', '700', 'Arial, sans-serif');
  }
  button(1090, 420, 160, 56, 'End Turn (E)', 'endturn', null, { primary: true, size: 19 });
}

function drawReward(time) {
  drawBackground(ctx, time, G.floor);
  drawTopBar();
  const r = G.reward;
  text(ctx, r.elite ? '☠ Elite slain!' : '⚔ Victory!', 640, 130, 44, '#ffd166', 'center', '800');
  text(ctx, `Spoils: ◉ ${r.gold} gold${r.relic ? ` · Relic: ${RELICS[r.relic].name}` : ''}`,
    640, 176, 21, '#ffe9a8', 'center', '700', 'Arial, sans-serif');
  if (r.relic) text(ctx, RELICS[r.relic].text, 640, 204, 16, '#a8dadc', 'center', '600', 'Arial, sans-serif');
  text(ctx, 'Draft one card into your deck — deckbuilding is the climb:', 640, 244, 19, '#cfe3ec', 'center', '600', 'Arial, sans-serif');
  r.choices.forEach((inst, i) => {
    const x = 300 + i * 250;
    const hover = mouse.x >= x && mouse.x <= x + 200 && mouse.y >= 280 && mouse.y <= 562;
    drawCard(ctx, inst, x, hover ? 264 : 280, 200, 282, { selected: hover, hotkey: String(i + 1) });
    hitboxes.push({ x, y: 264, w: 200, h: 300, action: 'reward', data: i });
  });
  button(520, 604, 240, 52, 'Skip — keep deck lean', 'skipreward', null, { size: 18 });
  text(ctx, `Deck size after drafting: ${G.deck.length + 1} cards`, 640, 682, 15, 'rgba(207,227,236,0.75)', 'center', '600', 'Arial, sans-serif');
}

function drawRest(time) {
  drawBackground(ctx, time, G.floor);
  drawTopBar();
  drawKeeper(ctx, 300, 380, time, 0);
  text(ctx, '✚ Shrine of the Low Tide', 740, 150, 38, '#fdf3d8', 'center', '800');
  wrapText(ctx, 'Still water, a ring of candles, a moment the tower is not trying to kill you. ' +
    'Choose one blessing before you climb on.', 740, 206, 640, 26, 18, '#cfe3ec');
  if (!G.rest.done) {
    button(520, 300, 440, 62, `Rest — heal ${Math.round(G.maxHp * 0.3)} HP (now ${G.hp}/${G.maxHp})`, 'restheal', null, { primary: true, size: 20 });
    button(520, 384, 440, 62, 'Forge — upgrade a random card', 'restupgrade', null, { size: 20 });
    button(520, 468, 440, 62, 'Meditate — gain 40 gold', 'restgold', null, { size: 20 });
  } else {
    text(ctx, G.rest.result || '', 740, 330, 20, '#ffe9a8', 'center', '700', 'Arial, sans-serif');
    button(590, 420, 300, 58, 'Climb on ↑', 'tomap', null, { primary: true, size: 21 });
  }
}

function drawShop(time) {
  drawBackground(ctx, time, G.floor);
  drawTopBar();
  const s = G.shop;
  text(ctx, '◉ The Drowned Merchant', 640, 104, 36, '#ffd166', 'center', '800');
  text(ctx, s.message, 640, 142, 17, '#cfe3ec', 'center', '600', 'Arial, sans-serif');
  s.cards.forEach((offer, i) => {
    const x = 92 + i * 228;
    if (offer.sold) {
      ctx.fillStyle = 'rgba(4,18,28,0.8)';
      rr(ctx, x, 190, 196, 276, 12); ctx.fill();
      text(ctx, 'SOLD', x + 98, 328, 30, '#57c7a3', 'center', '800');
    } else {
      const afford = G.gold >= offer.price;
      drawCard(ctx, offer.inst, x, 190, 196, 276, { dim: !afford, price: offer.price, hotkey: String(i + 1) });
      hitboxes.push({ x, y: 190, w: 196, h: 276, action: 'buy', data: i });
    }
  });
  if (!s.removed) {
    button(340, 520, 600, 54, `Remove a random card from your deck — ◉ ${s.removalPrice} (deck: ${G.deck.length})`,
      'removecard', null, { size: 18, disabled: G.gold < s.removalPrice || G.deck.length <= 6 });
  }
  button(515, 600, 250, 54, 'Leave shop ↑', 'tomap', null, { primary: true, size: 20 });
}

function drawEvent(time) {
  drawBackground(ctx, time, G.floor);
  drawTopBar();
  const ev = G.event;
  ctx.fillStyle = 'rgba(4,18,28,0.88)';
  rr(ctx, 290, 120, 700, 440, 18); ctx.fill();
  ctx.strokeStyle = '#cdb4db'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, '?', 640, 176, 54, '#cdb4db', 'center', '800');
  text(ctx, ev.def.title, 640, 232, 36, '#fdf3d8', 'center', '800');
  wrapText(ctx, ev.def.body, 640, 284, 600, 27, 19, '#cfe3ec');
  if (!ev.resolved) {
    ev.def.choices.forEach((choice, i) => {
      button(390, 372 + i * 62, 500, 50, `${i + 1}. ${choice.label}`, 'eventchoice', i, { size: 17 });
    });
  } else {
    wrapText(ctx, ev.resolved, 640, 400, 600, 27, 20, '#ffe9a8');
    button(515, 478, 250, 54, 'Climb on ↑', 'tomap', null, { primary: true, size: 20 });
  }
}

function drawDeckView(time) {
  drawBackground(ctx, time, G.floor);
  drawTopBar();
  text(ctx, `Your deck — ${G.deck.length} cards`, 640, 96, 32, '#fdf3d8', 'center', '800');
  const sorted = G.deck.slice().sort((a, b) => cardName(a).localeCompare(cardName(b)));
  const perRow = 8;
  sorted.forEach((inst, i) => {
    const x = 64 + (i % perRow) * 148;
    const y = 132 + Math.floor(i / perRow) * 196;
    if (y > 560) return;
    drawCard(ctx, inst, x, y, 132, 186, {});
  });
  if (sorted.length > perRow * 3) {
    text(ctx, `…and ${sorted.length - perRow * 3} more`, 640, 716 - 84, 16, '#ffe9a8', 'center', '700', 'Arial, sans-serif');
  }
  button(515, 640, 250, 52, 'Back (D / Esc)', 'closedeck', null, { primary: true, size: 19 });
}

function drawEnd(time) {
  drawBackground(ctx, time, G.floor);
  drawKeeper(ctx, 300, 380, time, 0);
  if (G.won) {
    text(ctx, '✦ THE TOWER IS LIT ✦', 760, 150, 46, '#ffd166', 'center', '800');
    wrapText(ctx, 'The Hollow Leviathan sinks, and for the first time in a hundred years ' +
      'the lamp at the top of the tower burns steady. Ships will find their way home tonight.',
      760, 226, 620, 28, 19, '#cfe3ec');
  } else {
    text(ctx, 'THE TIDE TAKES YOU', 760, 150, 46, '#ef476f', 'center', '800');
    wrapText(ctx, `Your light goes out on floor ${G.floor}. The tower keeps your deck, ` +
      'your relics, and one more story for the next keeper.',
      760, 226, 620, 28, 19, '#cfe3ec');
  }
  const rows = [
    ['Floors climbed', `${G.floor} / ${FLOORS}`],
    ['Enemies sunk', String(G.stats.kills)],
    ['Cards played', String(G.stats.cardsPlayed)],
    ['Final deck size', String(G.deck.length)],
    ['Relics carried', String(G.relics.length)],
    ['Gold earned', `◉ ${G.stats.goldEarned}`],
    ['Seed', String(G.seed)],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 560, 330 + i * 34, 18, 'rgba(207,227,236,0.85)', 'left', '600', 'Arial, sans-serif');
    text(ctx, value, 960, 330 + i * 34, 18, '#ffe9a8', 'right', '800', 'Arial, sans-serif');
  });
  button(610, 596, 300, 58, '↻ New run (R)', 'start', null, { primary: true, size: 22 });
}

// ---------------------------------------------------------------------------
// Input: mouse clicks resolve against hitboxes; keyboard mirrors every
// important action so the game is fully playable either way.

function handleAction(action, data) {
  G.message = '';
  switch (action) {
    case 'start': newRun(G.screen === 'end' ? G.seed + 1 : defaultSeed()); break;
    case 'mute': setMuted(!isMuted()); break;
    case 'deck':
      if (G.screen !== 'title' && G.screen !== 'deck') {
        G.deckReturn = G.screen;
        G.screen = 'deck';
      }
      break;
    case 'closedeck': G.screen = G.deckReturn; break;
    case 'node': enterNode(data); break;
    case 'tomap':
      G.message = G.floor >= FLOORS ? '' : `Floor ${G.floor} cleared. Choose the next room.`;
      G.screen = 'map';
      break;
    case 'card': {
      const c = G.combat;
      const def = cardDef(c.hand[data]);
      if (c.selected === data) c.selected = -1;
      else if (def.target === 'enemy' && !def.all) {
        c.selected = data;
        const first = c.enemies.findIndex((e) => !e.dead);
        if (c.enemies[c.target]?.dead) c.target = first;
        sfx.select();
      } else playCard(data, c.target);
      break;
    }
    case 'enemy': {
      const c = G.combat;
      c.target = data;
      if (c.selected >= 0) playCard(c.selected, data);
      break;
    }
    case 'endturn': endTurn(); break;
    case 'reward': {
      const inst = G.reward.choices[data];
      G.deck.push(inst);
      if (G.reward.relic) G.relics.push(G.reward.relic);
      G.message = `${cardName(inst)} drafted. Deck: ${G.deck.length} cards. Choose the next room.`;
      G.reward = null;
      G.screen = 'map';
      sfx.card();
      break;
    }
    case 'skipreward':
      if (G.reward.relic) G.relics.push(G.reward.relic);
      G.message = 'You keep the deck lean. Choose the next room.';
      G.reward = null;
      G.screen = 'map';
      break;
    case 'restheal': {
      const healed = Math.min(G.maxHp - G.hp, Math.round(G.maxHp * 0.3));
      G.hp += healed; sfx.heal();
      G.rest = { done: true, result: `You rest by candlelight. Healed ${healed} HP (now ${G.hp}/${G.maxHp}).` };
      break;
    }
    case 'restupgrade': {
      const candidates = G.deck.filter((c) => !c.upgraded && CARDS[c.id].rarity !== 'curse');
      if (candidates.length) {
        const card = G.rng.pick(candidates);
        card.upgraded = true;
        G.rest = { done: true, result: `The forge sings: ${CARDS[card.id].name} → ${cardName(card)}.` };
      } else G.rest = { done: true, result: 'Every card already shines. Nothing to forge.' };
      sfx.coin();
      break;
    }
    case 'restgold':
      G.gold += 40; G.stats.goldEarned += 40; sfx.coin();
      G.rest = { done: true, result: 'Meditation pays: +40 gold.' };
      break;
    case 'buy': {
      const offer = G.shop.cards[data];
      if (!offer.sold && G.gold >= offer.price) {
        G.gold -= offer.price;
        offer.sold = true;
        G.deck.push(offer.inst);
        G.shop.message = `${cardName(offer.inst)} joins your deck (${G.deck.length} cards).`;
        sfx.coin();
      } else G.shop.message = '“Not enough gold, keeper.”';
      break;
    }
    case 'removecard':
      if (G.gold >= G.shop.removalPrice && G.deck.length > 6) {
        G.gold -= G.shop.removalPrice;
        // remove the weakest starter first — the merchant knows the trade
        let idx = G.deck.findIndex((c) => CARDS[c.id].rarity === 'curse');
        if (idx < 0) idx = G.deck.findIndex((c) => CARDS[c.id].rarity === 'starter');
        if (idx < 0) idx = 0;
        const [gone] = G.deck.splice(idx, 1);
        G.shop.removed = true;
        G.shop.message = `${cardName(gone)} is gone. A leaner deck draws its best cards sooner.`;
        sfx.card();
      }
      break;
    case 'eventchoice': resolveEvent(G.event.def.choices[data]); break;
    default: break;
  }
}

function defaultSeed() {
  const fromUrl = params.get('seed');
  if (fromUrl) return hashSeed(fromUrl) % 100000;
  return 20261213;
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

canvas.addEventListener('mousemove', (event) => { mouse = canvasPos(event); });
canvas.addEventListener('click', (event) => {
  const pos = canvasPos(event);
  mouse = pos;
  // later hitboxes are drawn on top, so search in reverse
  for (let i = hitboxes.length - 1; i >= 0; i--) {
    const box = hitboxes[i];
    if (pos.x >= box.x && pos.x <= box.x + box.w && pos.y >= box.y && pos.y <= box.y + box.h) {
      handleAction(box.action, box.data);
      return;
    }
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); return; }
  if (G.screen === 'title' && (key === 'enter' || key === ' ')) { handleAction('start'); return; }
  if (G.screen === 'end' && (key === 'r' || key === 'enter')) { handleAction('start'); return; }
  if (key === 'd' || key === 'escape') {
    if (G.screen === 'deck') handleAction('closedeck');
    else if (key === 'd') handleAction('deck');
    return;
  }
  if (G.screen === 'combat') {
    const c = G.combat;
    if (key === 'e') { endTurn(); return; }
    if (key === 'arrowleft' || key === 'arrowright') {
      const alive = c.enemies.map((e, i) => (e.dead ? -1 : i)).filter((i) => i >= 0);
      const at = alive.indexOf(c.target);
      const step = key === 'arrowright' ? 1 : -1;
      c.target = alive[(at + step + alive.length) % alive.length];
      if (c.selected < 0 && c.hand.length) {
        const idx = c.hand.findIndex((inst) => cardDef(inst).target === 'enemy');
        if (idx >= 0) c.selected = idx;
      }
      return;
    }
    if (key === 'enter' && c.selected >= 0) { playCard(c.selected, c.target); return; }
    const n = parseInt(key, 10);
    if (n >= 1 && n <= c.hand.length) handleAction('card', n - 1);
    return;
  }
  if (G.screen === 'reward') {
    const n = parseInt(key, 10);
    if (n >= 1 && n <= 3) handleAction('reward', n - 1);
    if (key === 's') handleAction('skipreward');
    return;
  }
  if (G.screen === 'map') {
    const n = parseInt(key, 10);
    const nodes = availableNodes();
    if (n >= 1 && n <= nodes.length) enterNode(nodes[n - 1]);
    return;
  }
  if (G.screen === 'event' && !G.event.resolved) {
    const n = parseInt(key, 10);
    if (n >= 1 && n <= G.event.def.choices.length) handleAction('eventchoice', n - 1);
  }
});

// ---------------------------------------------------------------------------
// Screenshot staging (?shot=...): deterministic, fully-formed game states so
// the entry screenshots show real gameplay — deck, hand, energy counter,
// enemies with intents, and the map of rooms that ends the run.

function stageShot(kind) {
  newRun(424242);
  if (kind === 'map') {
    // walk a plausible path to floor 4 so visited/current/available all show
    let node = G.map[0][1];
    for (let f = 0; f < 3; f++) {
      node.visited = true;
      G.current = node;
      node = G.map[node.floor][node.next[0]];
    }
    node.visited = true;
    G.current = node;
    G.floor = node.floor;
    G.hp = 54; G.gold = 137;
    G.deck.push(makeCard('undertow'), makeCard('venom_lamp'), makeCard('harpoon', true));
    G.relics = ['brass_compass', 'coral_heart'];
    G.message = 'Floor 4 cleared. An elite guards the east stair — or take the shrine.';
    G.screen = 'map';
  } else if (kind === 'reward') {
    G.floor = 5; G.hp = 47; G.gold = 164;
    G.deck.push(makeCard('undertow'), makeCard('stoke_flame'));
    G.relics = ['everfull_flask'];
    G.reward = {
      gold: 58, elite: true, relic: 'storm_lens',
      choices: [makeCard('perfect_storm'), makeCard('aegis_of_dawn'), makeCard('venom_lamp', true)],
    };
    G.screen = 'reward';
  } else if (kind === 'boss') {
    G.floor = FLOORS; G.hp = 61; G.gold = 88;
    G.deck.push(
      makeCard('leviathan_call'), makeCard('tidal_wave'), makeCard('sunken_crown'),
      makeCard('anchor_drop', true), makeCard('mirror_tide'), makeCard('deep_breath'),
    );
    G.relics = ['brass_compass', 'everfull_flask', 'iron_anchor', 'storm_lens'];
    const bossNode = G.map[FLOORS - 1][0];
    bossNode.visited = true;
    G.current = bossNode;
    startCombat(bossNode);
    const c = G.combat;
    c.enemies[0].hp = 121;
    c.enemies[0].poison = 6;
    c.enemies[0].vulnerable = 2;
    c.hand = [
      makeCard('leviathan_call'), makeCard('anchor_drop', true), makeCard('mirror_tide'),
      makeCard('flare', true), makeCard('oil_slick'),
    ];
    c.block = 9; c.strength = 2; c.energy = 3; c.turn = 4;
    c.selected = 1; c.target = 0;
    c.log = [
      'The Hollow Leviathan rises through the flooded stair!',
      'Venom Lamp applies 6 Poison.',
      'Mirror Tide: you gain 9 Block, draw 2.',
      '— Turn 4: your move. Energy 3.',
    ];
  } else { // combat (cover shot)
    G.floor = 3; G.hp = 58; G.gold = 121;
    G.deck.push(makeCard('undertow'), makeCard('harpoon'), makeCard('salt_guard'));
    G.relics = ['gull_feather', 'pearl_purse'];
    const node = G.map[2][0];
    node.type = 'battle';
    node.visited = true;
    G.current = node;
    startCombat(node);
    const c = G.combat;
    // a readable two-enemy fight with clear intents
    c.enemies = [makeEnemy('barnacle_crab', 0), makeEnemy('lantern_jelly', 1)];
    c.enemies[0].hp = 19; c.enemies[0].vulnerable = 2;
    c.enemies[1].hp = 24; c.enemies[1].poison = 3;
    c.hand = [
      makeCard('harpoon'), makeCard('undertow'), makeCard('salt_guard'),
      makeCard('flare'), makeCard('chart_course'),
    ];
    c.block = 6; c.energy = 3; c.turn = 2;
    c.selected = 0; c.target = 0;
    c.log = [
      'Barnacle Crab and Lantern Jelly block the stair!',
      'Oil Slick: Barnacle Crab is Vulnerable.',
      'Brine Cut applies 3 Poison to Lantern Jelly.',
      '— Turn 2: your move. Energy 3.',
    ];
  }
  window.__shotReady = true;
}

// ---------------------------------------------------------------------------
function frame(time) {
  hitboxes = [];
  ctx.save();
  if (shake > 0) {
    ctx.translate(Math.sin(time / 31) * shake * 0.5, Math.cos(time / 27) * shake * 0.5);
    shake = Math.max(0, shake - 0.8);
  }
  switch (G.screen) {
    case 'title': drawTitle(time); break;
    case 'map': drawMap(time); break;
    case 'combat': drawCombat(time); break;
    case 'reward': drawReward(time); break;
    case 'rest': drawRest(time); break;
    case 'shop': drawShop(time); break;
    case 'event': drawEvent(time); break;
    case 'deck': drawDeckView(time); break;
    case 'end': drawEnd(time); break;
    default: drawTitle(time);
  }
  ctx.restore();
  // floating combat text
  const now = performance.now();
  floaters = floaters.filter((f) => now - f.born < 1100);
  for (const f of floaters) {
    const age = (now - f.born) / 1100;
    ctx.globalAlpha = 1 - age;
    text(ctx, f.str, f.x, f.y - age * 46, 26, f.color, 'center', '800', 'Arial, sans-serif');
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else {
  G.seed = defaultSeed();
  G.screen = 'title';
}
requestAnimationFrame(frame);
