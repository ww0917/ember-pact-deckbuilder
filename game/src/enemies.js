// Ember Pact — enemies and their intents.
// One job: what lives in the dark, how hard it hits, and what it plans
// to do next. An intent is shown to the player before the enemy acts:
//   { kind: 'attack', dmg, hits }  — hits the player
//   { kind: 'block', value }       — gains block
//   { kind: 'buff', str }          — gains strength
//   { kind: 'debuff', weak, vuln } — weakens / exposes the player
//   { kind: 'idle' }               — does nothing this turn
// Each enemy cycles its own pattern, so its next move is readable and
// plannable. All names and creatures are original.

export const ENEMIES = {
  'cinder-imp': {
    name: 'Cinder Imp', hp: 26, color: '#ff8a4d', glyph: 'I',
    pattern: [
      { kind: 'attack', dmg: 6, hits: 1 },
      { kind: 'attack', dmg: 4, hits: 2 },
      { kind: 'block', value: 6 },
    ],
    blurb: 'A small ember with a grudge.',
  },
  'ash-moth': {
    name: 'Ash Moth', hp: 22, color: '#c9a0e8', glyph: 'M',
    pattern: [
      { kind: 'attack', dmg: 4, hits: 1, weak: 1 },
      { kind: 'buff', str: 2 },
      { kind: 'attack', dmg: 7, hits: 1 },
    ],
    blurb: 'Its wings shed dust that dulls your blows.',
  },
  'coal-hound': {
    name: 'Coal Hound', hp: 34, color: '#e8b64c', glyph: 'H',
    pattern: [
      { kind: 'attack', dmg: 9, hits: 1 },
      { kind: 'attack', dmg: 5, hits: 2 },
      { kind: 'attack', dmg: 6, hits: 1, vuln: 1 },
    ],
    blurb: 'It hunts by the smell of smoke.',
  },
  'ember-wisp': {
    name: 'Ember Wisp', hp: 18, color: '#6fb7e8', glyph: 'W',
    pattern: [
      { kind: 'attack', dmg: 4, hits: 1 },
      { kind: 'debuff', vuln: 1 },
      { kind: 'block', value: 8 },
    ],
    blurb: 'A cold flame that never quite goes out.',
  },
  'furnace-golem': {
    name: 'Furnace Golem', hp: 58, color: '#d97b4f', glyph: 'G', elite: true,
    pattern: [
      { kind: 'attack', dmg: 12, hits: 1 },
      { kind: 'block', value: 12 },
      { kind: 'attack', dmg: 7, hits: 2 },
      { kind: 'buff', str: 2 },
    ],
    blurb: 'An elite: a walking furnace, slow and certain.',
  },
  'ashen-sovereign': {
    name: 'Ashen Sovereign', hp: 95, color: '#e5484d', glyph: 'S', boss: true,
    // Phase one: measured, royal. Below half HP it enrages (see state.js)
    // and its pattern turns brutal.
    pattern: [
      { kind: 'attack', dmg: 10, hits: 1 },
      { kind: 'attack', dmg: 6, hits: 2 },
      { kind: 'block', value: 10 },
      { kind: 'buff', str: 2 },
    ],
    enragedPattern: [
      { kind: 'attack', dmg: 14, hits: 1 },
      { kind: 'attack', dmg: 8, hits: 2 },
      { kind: 'attack', dmg: 9, hits: 1, vuln: 1 },
      { kind: 'block', value: 12 },
    ],
    blurb: 'The boss: the last ember of a fallen crown.',
  },
};

export function enemyDef(id) {
  return ENEMIES[id];
}

// Intent label the player reads above an enemy: icon + number.
export function intentLabel(intent) {
  if (!intent) return '';
  switch (intent.kind) {
    case 'attack': {
      const total = intent.dmg * (intent.hits || 1);
      return intent.hits > 1 ? `⚔ ${intent.dmg}×${intent.hits}` : `⚔ ${total}`;
    }
    case 'block': return `🛡 ${intent.value}`;
    case 'buff': return `▲ +${intent.str} STR`;
    case 'debuff': return intent.weak ? '▼ WEAK' : '▼ VULN';
    default: return '…';
  }
}
