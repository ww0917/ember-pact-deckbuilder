// Ember Pact — the card library.
// One job: every card in the game, as data. An effect is a plain object so
// the combat engine in state.js can apply it without per-card code:
//   dmg / hits / all — damage to a target (or every enemy)
//   block — block for the player
//   draw / energy — card draw and energy gain
//   str — strength for the player (lasting +damage)
//   weak / vuln / burn — debuffs on the target (burn ticks at turn end)
//   heal — HP restored to the player
//   loseHp — HP the player pays to play the card
//   power — a lasting combat power, named in `power`
// `up` is the upgraded version of the same fields. Cards never reference
// any other game; all names, art and text here are original.

import { shuffle } from './random.js';

// Power ids (see state.js): emberHeart, phoenixPlume, ironPact.
export const CARDS = {
  'cinder-slash': {
    name: 'Cinder Slash', cost: 1, type: 'attack',
    text: 'Deal 6 damage.',
    fx: { dmg: 6 }, up: { dmg: 9 }, upText: 'Deal 9 damage.',
  },
  'ember-flick': {
    name: 'Ember Flick', cost: 0, type: 'attack',
    text: 'Deal 3 damage. Draw 1 card.',
    fx: { dmg: 3, draw: 1 }, up: { dmg: 4, draw: 1 }, upText: 'Deal 4 damage. Draw 1 card.',
  },
  'twin-sparks': {
    name: 'Twin Sparks', cost: 1, type: 'attack',
    text: 'Deal 3 damage twice.',
    fx: { dmg: 3, hits: 2 }, up: { dmg: 4, hits: 2 }, upText: 'Deal 4 damage twice.',
  },
  'spark-fan': {
    name: 'Spark Fan', cost: 1, type: 'attack',
    text: 'Deal 2 damage three times.',
    fx: { dmg: 2, hits: 3 }, up: { dmg: 3, hits: 3 }, upText: 'Deal 3 damage three times.',
  },
  'ash-blade': {
    name: 'Ash Blade', cost: 1, type: 'attack',
    text: 'Deal 5 damage. Gain 2 Block.',
    fx: { dmg: 5, block: 2 }, up: { dmg: 7, block: 2 }, upText: 'Deal 7 damage. Gain 2 Block.',
  },
  'immolate': {
    name: 'Immolate', cost: 2, type: 'attack',
    text: 'Deal 11 damage. Apply 3 Burn.',
    fx: { dmg: 11, burn: 3 }, up: { dmg: 14, burn: 3 }, upText: 'Deal 14 damage. Apply 3 Burn.',
  },
  'wildfire': {
    name: 'Wildfire', cost: 2, type: 'attack',
    text: 'Deal 5 damage to ALL enemies.',
    fx: { dmg: 5, all: true }, up: { dmg: 7, all: true }, upText: 'Deal 7 damage to ALL enemies.',
  },
  'flare-burst': {
    name: 'Flare Burst', cost: 1, type: 'attack',
    text: 'Deal 4 damage. If it defeats the enemy, gain 1 Energy.',
    fx: { dmg: 4, refundOnKill: 1 }, up: { dmg: 6, refundOnKill: 1 }, upText: 'Deal 6 damage. If it defeats the enemy, gain 1 Energy.',
  },
  'cinder-lance': {
    name: 'Cinder Lance', cost: 2, type: 'attack',
    text: 'Deal 10 damage. Apply 1 Vulnerable.',
    fx: { dmg: 10, vuln: 1 }, up: { dmg: 13, vuln: 1 }, upText: 'Deal 13 damage. Apply 1 Vulnerable.',
  },
  'meteor-call': {
    name: 'Meteor Call', cost: 3, type: 'attack',
    text: 'Deal 18 damage.',
    fx: { dmg: 18 }, up: { dmg: 22 }, upText: 'Deal 22 damage.',
  },
  'lantern-ward': {
    name: 'Lantern Ward', cost: 1, type: 'skill',
    text: 'Gain 5 Block.',
    fx: { block: 5 }, up: { block: 8 }, upText: 'Gain 8 Block.',
  },
  'stone-hearth': {
    name: 'Stone Hearth', cost: 1, type: 'skill',
    text: 'Gain 8 Block.',
    fx: { block: 8 }, up: { block: 11 }, upText: 'Gain 11 Block.',
  },
  'ember-shield': {
    name: 'Ember Shield', cost: 2, type: 'skill',
    text: 'Gain 12 Block.',
    fx: { block: 12 }, up: { block: 16 }, upText: 'Gain 16 Block.',
  },
  'soot-step': {
    name: 'Soot Step', cost: 0, type: 'skill',
    text: 'Draw 1 card. Gain 2 Block.',
    fx: { draw: 1, block: 2 }, up: { draw: 2, block: 2 }, upText: 'Draw 2 cards. Gain 2 Block.',
  },
  'banked-ember': {
    name: 'Banked Ember', cost: 1, type: 'skill',
    text: 'Gain 4 Block. Draw 1 card.',
    fx: { block: 4, draw: 1 }, up: { block: 6, draw: 1 }, upText: 'Gain 6 Block. Draw 1 card.',
  },
  'ashen-bargain': {
    name: 'Ashen Bargain', cost: 0, type: 'skill',
    text: 'Draw 2 cards. Lose 3 HP.',
    fx: { draw: 2, loseHp: 3 }, up: { draw: 3, loseHp: 3 }, upText: 'Draw 3 cards. Lose 3 HP.',
  },
  'kindling': {
    name: 'Kindling', cost: 0, type: 'skill',
    text: 'Gain 1 Energy. Draw 1 card.',
    fx: { energy: 1, draw: 1 }, up: { energy: 1, draw: 2 }, upText: 'Gain 1 Energy. Draw 2 cards.',
  },
  'focus-flame': {
    name: 'Focus Flame', cost: 1, type: 'skill',
    text: 'Gain 2 Strength.',
    fx: { str: 2 }, up: { str: 3 }, upText: 'Gain 3 Strength.',
  },
  'smoke-veil': {
    name: 'Smoke Veil', cost: 1, type: 'skill',
    text: 'Gain 3 Block. Apply 1 Weak to an enemy.',
    fx: { block: 3, weak: 1 }, up: { block: 5, weak: 1 }, upText: 'Gain 5 Block. Apply 1 Weak to an enemy.',
  },
  'second-wind': {
    name: 'Second Wind', cost: 1, type: 'skill',
    text: 'Heal 5 HP. Draw 1 card.',
    fx: { heal: 5, draw: 1 }, up: { heal: 8, draw: 1 }, upText: 'Heal 8 HP. Draw 1 card.',
  },
  'ember-heart': {
    name: 'Ember Heart', cost: 2, type: 'power',
    text: 'Gain 1 Strength at the start of each turn.',
    fx: { power: 'emberHeart' }, up: { power: 'emberHeart' }, upText: 'Gain 1 Strength at the start of each turn.',
  },
  'phoenix-plume': {
    name: 'Phoenix Plume', cost: 2, type: 'power',
    text: 'Heal 2 HP at the end of each turn.',
    fx: { power: 'phoenixPlume' }, up: { power: 'phoenixPlume' }, upText: 'Heal 2 HP at the end of each turn.',
  },
  'iron-pact': {
    name: 'Iron Pact', cost: 1, type: 'power',
    text: 'Gain 3 Block at the start of each turn.',
    fx: { power: 'ironPact' }, up: { power: 'ironPact' }, upText: 'Gain 3 Block at the start of each turn.',
  },
};

export const CARD_IDS = Object.keys(CARDS);

// A card in a deck: { id, up }.
export function makeCard(id, up = false) {
  return { id, up };
}

export function cardDef(inst) {
  return CARDS[inst.id];
}

export function cardName(inst) {
  const def = CARDS[inst.id];
  return inst.up ? `${def.name}+` : def.name;
}

export function cardText(inst) {
  const def = CARDS[inst.id];
  return inst.up ? def.upText : def.text;
}

export function cardFx(inst) {
  const def = CARDS[inst.id];
  return inst.up ? def.up : def.fx;
}

export function cardCost(inst) {
  return CARDS[inst.id].cost;
}

// The starting deck: a lean ember kit.
export function starterDeck() {
  const ids = [
    'cinder-slash', 'cinder-slash', 'cinder-slash', 'cinder-slash',
    'lantern-ward', 'lantern-ward', 'lantern-ward',
    'ember-flick', 'ember-flick', 'twin-sparks',
  ];
  return ids.map((id) => makeCard(id));
}

// Three distinct reward cards, never the same id twice in one offer.
export function rewardOffer(rng) {
  const pool = shuffle(rng, CARD_IDS);
  return pool.slice(0, 3).map((id) => makeCard(id));
}
