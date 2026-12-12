// The card pool of Tidebound Reliquary.
//
// You are the last lampkeeper of a drowned tower. Your deck is the set of
// relics, signals and sea-craft you carry up twelve flooded floors; your
// energy is lamp oil, spent each turn to play cards from your hand.
//
// Card fields (all optional except id/name/cost/type/rarity/text):
//   damage, hits, block, draw, energy, heal, gold
//   poison (damage at the start of the enemy turn, then decays by 1)
//   vulnerable (enemy takes +50% attack damage), weak (enemy deals -25%)
//   strength (your attacks deal +N for the rest of the combat)
//   all: true  -> the effect hits every enemy
//   exhaust: true -> the card leaves the combat after one play
//   target: 'enemy' | 'none'
// Upgrading a card (at a rest shrine) applies its `up` overrides.

export const RARITY_COLORS = {
  starter: '#9db8c4',
  common: '#d8e6ec',
  uncommon: '#57c7a3',
  rare: '#f2c14e',
  curse: '#b06ab3',
};

export const CARDS = {
  // ---- starter deck -------------------------------------------------------
  flare: {
    name: 'Flare Signal', cost: 1, type: 'Attack', rarity: 'starter', target: 'enemy',
    damage: 6, text: 'Deal 6 damage.', up: { damage: 9, text: 'Deal 9 damage.' },
    art: 'flare', hue: '#ffb347',
  },
  bulwark: {
    name: 'Tide Bulwark', cost: 1, type: 'Skill', rarity: 'starter', target: 'none',
    block: 5, text: 'Gain 5 Block.', up: { block: 8, text: 'Gain 8 Block.' },
    art: 'shield', hue: '#57a7c7',
  },
  // ---- commons ------------------------------------------------------------
  harpoon: {
    name: 'Harpoon Throw', cost: 1, type: 'Attack', rarity: 'common', target: 'enemy',
    damage: 8, text: 'Deal 8 damage.', up: { damage: 11, text: 'Deal 11 damage.' },
    art: 'harpoon', hue: '#e07a5f',
  },
  double_lamp: {
    name: 'Twin Lanterns', cost: 1, type: 'Attack', rarity: 'common', target: 'enemy',
    damage: 4, hits: 2, text: 'Deal 4 damage twice.',
    up: { damage: 6, text: 'Deal 6 damage twice.' }, art: 'lantern', hue: '#ffd166',
  },
  salt_guard: {
    name: 'Salt Guard', cost: 1, type: 'Skill', rarity: 'common', target: 'none',
    block: 7, draw: 1, text: 'Gain 7 Block. Draw 1 card.',
    up: { block: 10, text: 'Gain 10 Block. Draw 1 card.' }, art: 'shield', hue: '#a8dadc',
  },
  brine_cut: {
    name: 'Brine Cut', cost: 1, type: 'Attack', rarity: 'common', target: 'enemy',
    damage: 5, poison: 3, text: 'Deal 5 damage. Apply 3 Poison.',
    up: { damage: 7, poison: 5, text: 'Deal 7 damage. Apply 5 Poison.' },
    art: 'wave', hue: '#6abe30',
  },
  fog_veil: {
    name: 'Fog Veil', cost: 1, type: 'Skill', rarity: 'common', target: 'enemy',
    weak: 2, block: 4, text: 'Apply 2 Weak. Gain 4 Block.',
    up: { weak: 3, block: 6, text: 'Apply 3 Weak. Gain 6 Block.' },
    art: 'fog', hue: '#b8c6db',
  },
  oil_slick: {
    name: 'Oil Slick', cost: 0, type: 'Skill', rarity: 'common', target: 'enemy',
    vulnerable: 2, text: 'Apply 2 Vulnerable.',
    up: { vulnerable: 3, text: 'Apply 3 Vulnerable.' }, art: 'drop', hue: '#f4a261',
  },
  chart_course: {
    name: 'Chart the Course', cost: 1, type: 'Skill', rarity: 'common', target: 'none',
    draw: 2, text: 'Draw 2 cards.', up: { draw: 3, text: 'Draw 3 cards.' },
    art: 'map', hue: '#e9c46a',
  },
  keeper_strike: {
    name: "Keeper's Strike", cost: 2, type: 'Attack', rarity: 'common', target: 'enemy',
    damage: 14, text: 'Deal 14 damage.', up: { damage: 19, text: 'Deal 19 damage.' },
    art: 'flare', hue: '#ef476f',
  },
  rope_wall: {
    name: 'Rope Wall', cost: 2, type: 'Skill', rarity: 'common', target: 'none',
    block: 12, text: 'Gain 12 Block.', up: { block: 16, text: 'Gain 16 Block.' },
    art: 'shield', hue: '#8ecae6',
  },
  gull_dive: {
    name: 'Gull Dive', cost: 0, type: 'Attack', rarity: 'common', target: 'enemy',
    damage: 4, text: 'Deal 4 damage.', up: { damage: 7, text: 'Deal 7 damage.' },
    art: 'gull', hue: '#f1fa8c',
  },
  // ---- uncommons ----------------------------------------------------------
  undertow: {
    name: 'Undertow', cost: 1, type: 'Attack', rarity: 'uncommon', target: 'none',
    damage: 5, all: true, text: 'Deal 5 damage to ALL enemies.',
    up: { damage: 8, text: 'Deal 8 damage to ALL enemies.' }, art: 'wave', hue: '#118ab2',
  },
  venom_lamp: {
    name: 'Venom Lamp', cost: 1, type: 'Skill', rarity: 'uncommon', target: 'enemy',
    poison: 6, text: 'Apply 6 Poison.', up: { poison: 9, text: 'Apply 9 Poison.' },
    art: 'lantern', hue: '#95d5b2',
  },
  stoke_flame: {
    name: 'Stoke the Flame', cost: 1, type: 'Power', rarity: 'uncommon', target: 'none',
    strength: 2, exhaust: true, text: 'Gain 2 Strength. Exhaust.',
    up: { strength: 3, text: 'Gain 3 Strength. Exhaust.' }, art: 'flare', hue: '#ff8500',
  },
  deep_breath: {
    name: 'Deep Breath', cost: 1, type: 'Skill', rarity: 'uncommon', target: 'none',
    energy: 2, draw: 1, exhaust: true, text: 'Gain 2 Energy. Draw 1. Exhaust.',
    up: { cost: 0, text: 'Gain 2 Energy. Draw 1. Exhaust.' }, art: 'drop', hue: '#90e0ef',
  },
  mirror_tide: {
    name: 'Mirror Tide', cost: 2, type: 'Skill', rarity: 'uncommon', target: 'none',
    block: 9, draw: 2, text: 'Gain 9 Block. Draw 2 cards.',
    up: { block: 13, text: 'Gain 13 Block. Draw 2 cards.' }, art: 'wave', hue: '#caf0f8',
  },
  anchor_drop: {
    name: 'Anchor Drop', cost: 2, type: 'Attack', rarity: 'uncommon', target: 'enemy',
    damage: 12, weak: 1, vulnerable: 1,
    text: 'Deal 12 damage. Apply 1 Weak and 1 Vulnerable.',
    up: { damage: 16, weak: 2, vulnerable: 2, text: 'Deal 16 damage. Apply 2 Weak and 2 Vulnerable.' },
    art: 'anchor', hue: '#adb5bd',
  },
  second_wind: {
    name: 'Second Wind', cost: 1, type: 'Skill', rarity: 'uncommon', target: 'none',
    heal: 6, exhaust: true, text: 'Heal 6 HP. Exhaust.',
    up: { heal: 10, text: 'Heal 10 HP. Exhaust.' }, art: 'heart', hue: '#ff8fab',
  },
  glass_dagger: {
    name: 'Glass Dagger', cost: 1, type: 'Attack', rarity: 'uncommon', target: 'enemy',
    damage: 10, draw: 1, text: 'Deal 10 damage. Draw 1 card.',
    up: { damage: 14, text: 'Deal 14 damage. Draw 1 card.' }, art: 'harpoon', hue: '#cdb4db',
  },
  storm_bell: {
    name: 'Storm Bell', cost: 2, type: 'Attack', rarity: 'uncommon', target: 'none',
    damage: 8, all: true, weak: 1, text: 'Deal 8 damage to ALL enemies. Apply 1 Weak to all.',
    up: { damage: 11, text: 'Deal 11 damage to ALL enemies. Apply 1 Weak to all.' },
    art: 'bell', hue: '#ffd60a',
  },
  salvage: {
    name: 'Salvage Rights', cost: 1, type: 'Skill', rarity: 'uncommon', target: 'none',
    gold: 18, draw: 1, exhaust: true, text: 'Gain 18 gold. Draw 1. Exhaust.',
    up: { gold: 28, text: 'Gain 28 gold. Draw 1. Exhaust.' }, art: 'coin', hue: '#f2c14e',
  },
  // ---- rares --------------------------------------------------------------
  leviathan_call: {
    name: 'Call the Leviathan', cost: 3, type: 'Attack', rarity: 'rare', target: 'enemy',
    damage: 26, text: 'Deal 26 damage.', up: { damage: 34, text: 'Deal 34 damage.' },
    art: 'wave', hue: '#4361ee',
  },
  sunken_crown: {
    name: 'Sunken Crown', cost: 2, type: 'Power', rarity: 'rare', target: 'none',
    strength: 3, block: 8, exhaust: true, text: 'Gain 3 Strength and 8 Block. Exhaust.',
    up: { strength: 4, block: 12, text: 'Gain 4 Strength and 12 Block. Exhaust.' },
    art: 'crown', hue: '#f2c14e',
  },
  tidal_wave: {
    name: 'Tidal Wave', cost: 3, type: 'Attack', rarity: 'rare', target: 'none',
    damage: 16, all: true, text: 'Deal 16 damage to ALL enemies.',
    up: { damage: 22, text: 'Deal 22 damage to ALL enemies.' }, art: 'wave', hue: '#0077b6',
  },
  phoenix_oil: {
    name: 'Phoenix Oil', cost: 1, type: 'Skill', rarity: 'rare', target: 'none',
    heal: 12, energy: 1, exhaust: true, text: 'Heal 12 HP. Gain 1 Energy. Exhaust.',
    up: { heal: 18, text: 'Heal 18 HP. Gain 1 Energy. Exhaust.' }, art: 'drop', hue: '#ff6d00',
  },
  perfect_storm: {
    name: 'Perfect Storm', cost: 2, type: 'Attack', rarity: 'rare', target: 'enemy',
    damage: 5, hits: 4, text: 'Deal 5 damage 4 times.',
    up: { damage: 7, text: 'Deal 7 damage 4 times.' }, art: 'bell', hue: '#7209b7',
  },
  aegis_of_dawn: {
    name: 'Aegis of Dawn', cost: 2, type: 'Skill', rarity: 'rare', target: 'none',
    block: 18, draw: 1, text: 'Gain 18 Block. Draw 1 card.',
    up: { block: 24, text: 'Gain 24 Block. Draw 1 card.' }, art: 'shield', hue: '#ffe5b4',
  },
  // ---- curse --------------------------------------------------------------
  waterlogged: {
    name: 'Waterlogged', cost: 99, type: 'Curse', rarity: 'curse', target: 'none',
    unplayable: true, text: 'Unplayable. It only weighs the hand down.',
    up: {}, art: 'drop', hue: '#6d6875',
  },
};

export const STARTER_DECK = [
  'flare', 'flare', 'flare', 'flare',
  'bulwark', 'bulwark', 'bulwark', 'bulwark',
  'chart_course', 'oil_slick',
];

export const REWARD_POOL = Object.keys(CARDS).filter(
  (id) => CARDS[id].rarity !== 'starter' && CARDS[id].rarity !== 'curse',
);

export function cardDef(instance) {
  const base = CARDS[instance.id];
  if (!instance.upgraded) return base;
  return Object.assign({}, base, base.up || {});
}

export function cardName(instance) {
  return CARDS[instance.id].name + (instance.upgraded ? '+' : '');
}

let uidCounter = 1;
export function makeCard(id, upgraded = false) {
  return { uid: uidCounter++, id, upgraded };
}
