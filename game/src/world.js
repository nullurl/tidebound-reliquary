// The drowned tower: its creatures, its relics and the branching map of
// rooms a run climbs. The map always ends the run — floor twelve holds the
// Hollow Leviathan, and killing it (or dying trying) finishes the climb.

export const FLOORS = 12;

export const ENEMIES = {
  barnacle_crab: {
    name: 'Barnacle Crab', hp: [24, 30], art: 'crab', hue: '#e07a5f', scale: 1,
    moves: [
      { kind: 'attack', value: 7, label: 'Claw Snap' },
      { kind: 'defend', value: 8, label: 'Shell Up' },
      { kind: 'attack', value: 11, label: 'Crush' },
    ],
  },
  lantern_jelly: {
    name: 'Lantern Jelly', hp: [20, 26], art: 'jelly', hue: '#cdb4db', scale: 1,
    moves: [
      { kind: 'attack', value: 6, hits: 2, label: 'Sting Flurry' },
      { kind: 'buff', value: 2, label: 'Glow Brighter' },
      { kind: 'attack', value: 9, label: 'Pulse' },
    ],
  },
  silt_eel: {
    name: 'Silt Eel', hp: [28, 34], art: 'eel', hue: '#57c7a3', scale: 1,
    moves: [
      { kind: 'attack', value: 8, label: 'Lunge' },
      { kind: 'debuff', value: 1, label: 'Mud Spray' },
      { kind: 'attack', value: 13, label: 'Coil Strike' },
    ],
  },
  drowned_bell: {
    name: 'Drowned Bell', hp: [34, 40], art: 'bell', hue: '#f2c14e', scale: 1.05,
    moves: [
      { kind: 'attack', value: 10, label: 'Toll' },
      { kind: 'defend', value: 12, label: 'Resonate' },
      { kind: 'attack', value: 7, hits: 2, label: 'Double Toll' },
    ],
  },
  reef_wraith: {
    name: 'Reef Wraith', hp: [30, 38], art: 'wraith', hue: '#90e0ef', scale: 1.05,
    moves: [
      { kind: 'attack', value: 12, label: 'Cold Grasp' },
      { kind: 'debuff', value: 1, label: 'Chill' },
      { kind: 'attack', value: 8, hits: 2, label: 'Twin Haunt' },
    ],
  },
  // elites
  gilded_kraken: {
    name: 'Gilded Kraken', hp: [78, 88], art: 'kraken', hue: '#f4a261', scale: 1.35, elite: true,
    moves: [
      { kind: 'attack', value: 12, hits: 2, label: 'Tentacle Lash' },
      { kind: 'defend', value: 16, label: 'Ink Shroud' },
      { kind: 'buff', value: 3, label: 'Frenzy' },
      { kind: 'attack', value: 24, label: 'Hull Breaker' },
    ],
  },
  mirror_siren: {
    name: 'Mirror Siren', hp: [66, 76], art: 'siren', hue: '#ff8fab', scale: 1.3, elite: true,
    moves: [
      { kind: 'attack', value: 15, label: 'Shatter Song' },
      { kind: 'debuff', value: 2, label: 'False Light' },
      { kind: 'attack', value: 9, hits: 3, label: 'Echo Verse' },
      { kind: 'defend', value: 14, label: 'Glass Veil' },
    ],
  },
  // boss
  hollow_leviathan: {
    name: 'The Hollow Leviathan', hp: [168, 168], art: 'leviathan', hue: '#4361ee',
    scale: 1.7, boss: true,
    moves: [
      { kind: 'attack', value: 18, label: 'Abyssal Bite' },
      { kind: 'defend', value: 20, label: 'Tide Armor' },
      { kind: 'attack', value: 11, hits: 3, label: 'Whirlpool' },
      { kind: 'buff', value: 3, label: 'The Deep Stirs' },
      { kind: 'attack', value: 30, label: 'Drown the Light' },
    ],
  },
};

export const RELICS = {
  brass_compass: { name: 'Brass Compass', icon: '◉', text: 'Draw 1 extra card on turn 1.' },
  everfull_flask: { name: 'Everfull Flask', icon: '⚗', text: '+1 Energy on turn 1.' },
  coral_heart: { name: 'Coral Heart', icon: '♥', text: 'Heal 4 HP after each combat.' },
  gull_feather: { name: 'Gull Feather', icon: '🪶', text: 'Start each combat with 6 Block.' },
  iron_anchor: { name: 'Iron Anchor', icon: '⚓', text: 'Gain 1 Strength at combat start.' },
  pearl_purse: { name: 'Pearl Purse', icon: '◎', text: 'Enemies drop 40% more gold.' },
  storm_lens: { name: 'Storm Lens', icon: '✦', text: 'Your first Attack each combat deals +6.' },
  tide_clock: { name: 'Tide Clock', icon: '◐', text: 'Every 3rd turn, gain 1 Energy.' },
};

export const NODE_TYPES = {
  battle: { label: 'Battle', icon: '⚔', color: '#e07a5f' },
  elite: { label: 'Elite', icon: '☠', color: '#ef476f' },
  rest: { label: 'Shrine', icon: '✚', color: '#57c7a3' },
  shop: { label: 'Merchant', icon: '◉', color: '#f2c14e' },
  event: { label: 'Mystery', icon: '?', color: '#cdb4db' },
  boss: { label: 'Leviathan', icon: '♛', color: '#4361ee' },
};

// Build a branching map: FLOORS rows, each row 2-4 rooms, edges from each
// room to 1-2 rooms on the next floor. Floor 1 is always a battle, floor
// FLOORS-1 is always a shrine (a breath before the boss), the top is the boss.
export function generateMap(rng) {
  const rows = [];
  for (let floor = 1; floor <= FLOORS; floor++) {
    let count;
    if (floor === 1) count = 3;
    else if (floor === FLOORS) count = 1;
    else if (floor === FLOORS - 1) count = 2;
    else count = rng.int(2, 4);
    const row = [];
    for (let i = 0; i < count; i++) {
      let type;
      if (floor === FLOORS) type = 'boss';
      else if (floor === 1) type = 'battle';
      else if (floor === FLOORS - 1) type = 'rest';
      else {
        type = rng.weighted([
          { value: 'battle', weight: 46 },
          { value: 'elite', weight: floor >= 4 ? 13 : 0 },
          { value: 'rest', weight: 14 },
          { value: 'shop', weight: 11 },
          { value: 'event', weight: 16 },
        ]);
      }
      row.push({
        id: `f${floor}-${i}`,
        floor,
        index: i,
        type,
        x: count === 1 ? 0.5 : 0.16 + (0.68 * i) / (count - 1),
        next: [],
        visited: false,
      });
    }
    rows.push(row);
  }
  for (let f = 0; f < FLOORS - 1; f++) {
    const here = rows[f];
    const above = rows[f + 1];
    for (const node of here) {
      const targets = new Set();
      const nearest = above
        .map((n, i) => ({ i, d: Math.abs(n.x - node.x) }))
        .sort((a, b) => a.d - b.d);
      targets.add(nearest[0].i);
      if (above.length > 1 && rng.chance(0.55)) targets.add(nearest[1].i);
      node.next = [...targets].sort((a, b) => a - b);
    }
    // guarantee every room above is reachable from somewhere below
    for (let i = 0; i < above.length; i++) {
      if (!here.some((n) => n.next.includes(i))) {
        const from = here
          .map((n, j) => ({ j, d: Math.abs(n.x - above[i].x) }))
          .sort((a, b) => a.d - b.d)[0].j;
        here[from].next.push(i);
        here[from].next.sort((a, b) => a - b);
      }
    }
  }
  return rows;
}

export function encounterFor(rng, floor, type) {
  if (type === 'boss') return ['hollow_leviathan'];
  if (type === 'elite') return [rng.pick(['gilded_kraken', 'mirror_siren'])];
  const early = ['barnacle_crab', 'lantern_jelly', 'silt_eel'];
  const late = ['barnacle_crab', 'lantern_jelly', 'silt_eel', 'drowned_bell', 'reef_wraith'];
  const pool = floor <= 3 ? early : late;
  const count = floor <= 2 ? rng.int(1, 2) : rng.int(2, 3);
  const group = [];
  for (let i = 0; i < count; i++) group.push(rng.pick(pool));
  return group;
}

export const EVENTS = [
  {
    id: 'shrine_of_salt',
    title: 'Shrine of Salt',
    body: 'A salt-crusted shrine hums with old light. An offering bowl waits, ' +
      'and the tide seems to lean closer to listen.',
    choices: [
      { label: 'Offer 30 gold — gain a relic', need: { gold: 30 }, effect: 'relic', cost: 30 },
      { label: 'Pray — heal 14 HP', effect: 'heal', amount: 14 },
      { label: 'Walk away', effect: 'none' },
    ],
  },
  {
    id: 'sunken_library',
    title: 'Sunken Library',
    body: 'Waterlogged shelves rise from the flood. One dry page still glows ' +
      'between two drowned atlases.',
    choices: [
      { label: 'Read the page — upgrade a random card', effect: 'upgrade' },
      { label: 'Take the atlases — gain 45 gold', effect: 'gold', amount: 45 },
      { label: 'Leave it be', effect: 'none' },
    ],
  },
  {
    id: 'wounded_gull',
    title: 'The Wounded Gull',
    body: 'A gull with a splintered wing watches you from a broken beam. ' +
      'It is not afraid. It is waiting.',
    choices: [
      { label: 'Mend it — lose 6 HP, gain a relic', effect: 'relic_hurt', amount: 6 },
      { label: 'Feed it — heal 8 HP', effect: 'heal', amount: 8 },
      { label: 'Walk away', effect: 'none' },
    ],
  },
  {
    id: 'mirror_pool',
    title: 'Mirror Pool',
    body: 'The pool shows your deck reflected — every card you carry, ' +
      'and one you do not remember picking up.',
    choices: [
      { label: 'Reach in — remove a random card', effect: 'remove' },
      { label: 'Stare too long — gain a curse and 60 gold', effect: 'curse_gold', amount: 60 },
      { label: 'Walk away', effect: 'none' },
    ],
  },
];
