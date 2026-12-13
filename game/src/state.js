// Ember Pact — run state and the combat engine.
// One job: everything that happens when you play. The run (HP, deck,
// relics, map position), combat (energy, hand, draw/discard, intents,
// statuses, powers), rooms (reward, rest, treasure, events) and the
// deterministic ?shot= setups all live here. Rendering only reads this.

import { CFG } from './config.js';
import { makeRng, chance, pick, randInt, shuffle } from './random.js';
import {
  CARDS, cardCost, cardDef, cardFx, makeCard, rewardOffer, starterDeck,
} from './cards.js';
import { ENEMIES, enemyDef } from './enemies.js';
import { generateMap, nextRooms } from './map.js';

// ---- Relics: passive run-long effects, earned at treasure rooms. ----
export const RELICS = {
  'ember-core': {
    name: 'Ember Core', glyph: '⬢',
    text: 'Gain +1 Energy on the first turn of each combat.',
  },
  'phoenix-feather': {
    name: 'Phoenix Feather', glyph: '❖',
    text: 'Heal 6 HP after each battle you win.',
  },
  'lantern-of-dawn': {
    name: 'Lantern of Dawn', glyph: '☀',
    text: 'Start each combat with 6 Block.',
  },
  'ashen-coin': {
    name: 'Ashen Coin', glyph: '◉',
    text: 'Draw 1 extra card on the first turn of each combat.',
  },
};

export function hasRelic(state, id) {
  return state.relics.includes(id);
}

function randomRelic(rng, owned) {
  const pool = Object.keys(RELICS).filter((id) => !owned.includes(id));
  if (pool.length === 0) return null;
  return pick(rng, pool);
}

// ---- Events: small two-choice rooms on the map. ----
const EVENTS = [
  {
    id: 'wandering-ember',
    title: 'Wandering Ember',
    text: 'A lone ember drifts up to you, warm as a held hand. It offers a choice.',
    choices: [
      { label: 'Take its warmth', sub: 'Heal 10 HP', apply: (s) => { s.hp = Math.min(s.maxHp, s.hp + 10); } },
      { label: 'Let it join your deck', sub: 'Add a random card', apply: (s) => { s.deck.push(makeCard(pick(s.rng, Object.keys(CARDS)))); } },
    ],
  },
  {
    id: 'ashen-shrine',
    title: 'Ashen Shrine',
    text: 'A shrine of cold ash hums with old pacts. Something here wants a trade.',
    choices: [
      { label: 'Offer blood for a relic', sub: 'Lose 5 HP, gain a relic', apply: (s) => { s.hp = Math.max(1, s.hp - 5); const r = randomRelic(s.rng, s.relics); if (r) s.relics.push(r); } },
      { label: 'Walk on', sub: 'Nothing happens', apply: () => {} },
    ],
  },
  {
    id: 'lost-lantern',
    title: 'Lost Lantern',
    text: 'A lantern hangs where no road should be, its flame still burning.',
    choices: [
      { label: 'Carry it with you', sub: '+6 Max HP, heal 6', apply: (s) => { s.maxHp += 6; s.hp = Math.min(s.maxHp, s.hp + 6); } },
      { label: 'Leave it burning', sub: 'Lose a random card from your deck', apply: (s) => { if (s.deck.length > 4) s.deck.splice(Math.floor(s.rng() * s.deck.length), 1); } },
    ],
  },
];

// ---- Run ----

export function createRun(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    screen: 'map',
    hp: CFG.playerMaxHp,
    maxHp: CFG.playerMaxHp,
    deck: starterDeck(),
    relics: [],
    map: generateMap(rng),
    combat: null,
    reward: null,
    treasureRelic: null,
    event: null,
    fx: [],       // floating damage / status texts {x,y,text,color,born,life}
    cardFly: null, // {name, fromX, fromY, toX, toY, born, life}
    flash: 0,      // screen flash timestamp (turn end)
    showDeck: false,
    message: 'The road begins. Choose a room.',
    stats: { battlesWon: 0, cardsPlayed: 0, roomsCleared: 0 },
    over: null,    // 'victory' | 'defeat' when the run ends
  };
}

export function addFx(state, x, y, text, color) {
  state.fx.push({ x, y, text, color: color || '#f5e6d3', born: Date.now(), life: 1100 });
  if (state.fx.length > 24) state.fx.splice(0, state.fx.length - 24);
}

// ---- Encounters ----

function buildEnemy(id, x, y) {
  const def = enemyDef(id);
  return {
    id, def, hp: def.hp, maxHp: def.hp, block: 0, str: 0,
    weak: 0, vuln: 0, burn: 0, patternIdx: 0, intent: null,
    x, y, shakeBorn: 0, dead: false, enraged: false,
  };
}

function encounterFor(rng, kind, floor) {
  if (kind === 'boss') return [buildEnemy('ashen-sovereign', 640, 260)];
  if (kind === 'elite') {
    return [
      buildEnemy('furnace-golem', 520, 260),
      buildEnemy('cinder-imp', 800, 280),
    ];
  }
  const pool = ['cinder-imp', 'ash-moth', 'coal-hound', 'ember-wisp'];
  const n = floor >= 4 && chance(rng, 0.5) ? 2 : (chance(rng, 0.35) ? 2 : 1);
  const ids = [];
  while (ids.length < n) {
    const id = pick(rng, pool);
    if (!ids.includes(id)) ids.push(id);
  }
  const xs = n === 1 ? [640] : [500, 790];
  return ids.map((id, i) => buildEnemy(id, xs[i], 260 + (i % 2) * 20));
}

function nextIntent(enemy) {
  const def = enemy.def;
  const pattern = enemy.enraged && def.enragedPattern ? def.enragedPattern : def.pattern;
  const intent = { ...pattern[enemy.patternIdx % pattern.length] };
  enemy.patternIdx++;
  enemy.intent = intent;
  return intent;
}

export function startCombat(state, kind) {
  const floor = state.map.floor;
  const enemies = encounterFor(state.rng, kind, floor);
  const combat = {
    kind,
    enemies,
    hand: [],
    drawPile: shuffle(state.rng, state.deck.slice()),
    discardPile: [],
    exhaustPile: [],
    energy: CFG.energyPerTurn,
    maxEnergy: CFG.energyPerTurn,
    turn: 1,
    block: 0,
    str: 0,
    weak: 0,
    vuln: 0,
    powers: {},
    selected: -1,
    phase: 'player',
  };
  state.combat = combat;
  state.screen = 'combat';
  for (const e of enemies) nextIntent(e);
  if (hasRelic(state, 'lantern-of-dawn')) combat.block = CFG.lanternBlock;
  // Ember Core's +1 energy is a first-turn bonus, applied here; later
  // turns refill to maxEnergy only (see endTurn).
  if (hasRelic(state, 'ember-core')) combat.energy += 1;
  const drawN = CFG.drawPerTurn + (hasRelic(state, 'ashen-coin') ? 1 : 0);
  drawCards(state, drawN);
  state.message = kind === 'boss'
    ? 'The Ashen Sovereign rises. End the pact.'
    : kind === 'elite' ? 'An elite bars the road.' : 'Enemies approach.';
}

function drawCards(state, n) {
  const c = state.combat;
  for (let i = 0; i < n; i++) {
    if (c.drawPile.length === 0) {
      if (c.discardPile.length === 0) break;
      c.drawPile = shuffle(state.rng, c.discardPile);
      c.discardPile = [];
    }
    c.hand.push(c.drawPile.pop());
  }
}

// ---- Damage ----

function damageToEnemy(state, enemy, raw, sourceX, sourceY) {
  let dmg = raw;
  if (state.combat.str > 0) dmg += state.combat.str;
  if (state.combat.weak > 0) dmg = Math.max(0, Math.floor(dmg * 0.75));
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let blocked = 0;
  if (enemy.block > 0) {
    blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked;
    dmg -= blocked;
  }
  if (dmg > 0) {
    enemy.hp -= dmg;
    enemy.shakeBorn = Date.now();
    addFx(state, sourceX ?? enemy.x, (sourceY ?? enemy.y) - 70, `-${dmg}`, '#ffb347');
    if (blocked > 0) addFx(state, enemy.x, enemy.y - 100, `blocked ${blocked}`, '#6fb7e8');
  } else if (blocked > 0) {
    addFx(state, enemy.x, enemy.y - 70, 'Blocked', '#6fb7e8');
  }
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.hp = 0;
    enemy.dead = true;
    addFx(state, enemy.x, enemy.y - 40, 'Defeated!', '#e8b64c');
  }
  return dmg;
}

function damageToPlayer(state, raw) {
  const c = state.combat;
  let dmg = raw;
  if (c.vuln > 0) dmg = Math.floor(dmg * 1.5);
  let blocked = 0;
  if (c.block > 0) {
    blocked = Math.min(c.block, dmg);
    c.block -= blocked;
    dmg -= blocked;
  }
  if (dmg > 0) {
    state.hp -= dmg;
    addFx(state, 640, 430, `-${dmg}`, '#e5484d');
    if (blocked > 0) addFx(state, 640, 460, `blocked ${blocked}`, '#6fb7e8');
  } else if (blocked > 0) {
    addFx(state, 640, 430, 'Blocked', '#6fb7e8');
  }
  if (state.hp <= 0) {
    state.hp = 0;
    endRun(state, 'defeat');
  }
}

// ---- Playing cards ----

export function playableTargets(state, card) {
  const fx = cardFx(card);
  const needsTarget = fx.dmg > 0 || fx.weak > 0 || fx.vuln > 0 || fx.burn > 0;
  if (!needsTarget) return 'self';
  return 'enemy';
}

export function playCard(state, handIndex, targetIndex) {
  const c = state.combat;
  if (!c || c.phase !== 'player' || state.screen !== 'combat') return false;
  const card = c.hand[handIndex];
  if (!card) return false;
  const def = cardDef(card);
  if (def.cost > c.energy) {
    state.message = 'Not enough energy.';
    return false;
  }
  const fx = cardFx(card);
  const needsTarget = playableTargets(state, card) === 'enemy';
  const targets = [];
  if (needsTarget) {
    if (fx.all) {
      for (const e of c.enemies) if (!e.dead) targets.push(e);
    } else {
      const t = c.enemies[targetIndex];
      if (!t || t.dead) {
        state.message = 'Pick a living enemy.';
        return false;
      }
      targets.push(t);
    }
  }
  // Pay and play.
  c.energy -= def.cost;
  c.hand.splice(handIndex, 1);
  c.selected = -1;
  state.stats.cardsPlayed++;
  const target = targets[0];
  if (target) {
    state.cardFly = {
      name: def.name, fromX: 640, fromY: 620, toX: target.x, toY: target.y,
      born: Date.now(), life: 240,
    };
  }
  if (fx.loseHp) {
    state.hp = Math.max(0, state.hp - fx.loseHp);
    addFx(state, 640, 430, `-${fx.loseHp} HP`, '#e5484d');
  }
  if (fx.block) {
    c.block += fx.block;
    addFx(state, 640, 400, `+${fx.block} Block`, '#6fb7e8');
  }
  if (fx.str) {
    c.str += fx.str;
    addFx(state, 640, 400, `+${fx.str} Strength`, '#e8b64c');
  }
  if (fx.heal) {
    state.hp = Math.min(state.maxHp, state.hp + fx.heal);
    addFx(state, 640, 400, `+${fx.heal} HP`, '#7dc98a');
  }
  if (fx.energy) c.energy += fx.energy;
  if (fx.draw) drawCards(state, fx.draw);
  if (fx.power) {
    c.powers[fx.power] = (c.powers[fx.power] || 0) + 1;
    c.exhaustPile.push(card);
    state.message = `${def.name} takes hold.`;
  } else {
    c.discardPile.push(card);
  }
  // Damage and debuffs, hit by hit so multi-hit cards feel like hits.
  if (fx.dmg) {
    const hits = fx.hits || 1;
    for (const t of targets) {
      for (let h = 0; h < hits && !t.dead; h++) {
        const dealt = damageToEnemy(state, t, fx.dmg, t.x, t.y);
        if (dealt > 0 && fx.refundOnKill && t.dead) c.energy += fx.refundOnKill;
      }
      if (!t.dead) {
        if (fx.weak) { t.weak += fx.weak; addFx(state, t.x, t.y - 110, `Weak ${fx.weak}`, '#b48ce8'); }
        if (fx.vuln) { t.vuln += fx.vuln; addFx(state, t.x, t.y - 110, `Vulnerable ${fx.vuln}`, '#e5484d'); }
        if (fx.burn) { t.burn += fx.burn; addFx(state, t.x, t.y - 110, `Burn ${fx.burn}`, '#ff7a2f'); }
      }
    }
  } else {
    for (const t of targets) {
      if (fx.weak) { t.weak += fx.weak; addFx(state, t.x, t.y - 110, `Weak ${fx.weak}`, '#b48ce8'); }
      if (fx.vuln) { t.vuln += fx.vuln; addFx(state, t.x, t.y - 110, `Vulnerable ${fx.vuln}`, '#e5484d'); }
      if (fx.burn) { t.burn += fx.burn; addFx(state, t.x, t.y - 110, `Burn ${fx.burn}`, '#ff7a2f'); }
    }
  }
  if (state.hp <= 0) { endRun(state, 'defeat'); return true; }
  if (c.enemies.every((e) => e.dead)) {
    winCombat(state);
    return true;
  }
  state.message = `${def.name} played.`;
  return true;
}

// ---- Turn flow ----

export function endTurn(state) {
  const c = state.combat;
  if (!c || c.phase !== 'player' || state.screen !== 'combat') return;
  c.phase = 'enemy';
  c.selected = -1;
  state.flash = Date.now();
  // Burn ticks, then weak/vulnerable wear off one step.
  for (const e of c.enemies) {
    if (e.dead) continue;
    if (e.burn > 0) {
      e.hp -= e.burn;
      addFx(state, e.x, e.y - 70, `Burn -${e.burn}`, '#ff7a2f');
      e.burn -= 1;
      if (e.hp <= 0) { e.hp = 0; e.dead = true; }
    }
    if (e.weak > 0) e.weak -= 1;
    if (e.vuln > 0) e.vuln -= 1;
  }
  if (c.enemies.every((e) => e.dead)) { winCombat(state); return; }
  // Phoenix Plume heals at the end of the player's turn.
  if (c.powers.phoenixPlume) {
    state.hp = Math.min(state.maxHp, state.hp + 2 * c.powers.phoenixPlume);
  }
  // Enemies act on their shown intent.
  for (const e of c.enemies) {
    if (e.dead || state.over) continue;
    actEnemy(state, e);
    // Boss enrages the moment it drops to half HP.
    if (!e.enraged && e.def.boss && e.hp <= e.maxHp / 2) {
      e.enraged = true;
      e.str += 3;
      e.patternIdx = 0;
      state.message = 'The Ashen Sovereign ENRAGES!';
      addFx(state, e.x, e.y - 120, 'ENRAGED!', '#e5484d');
    }
    nextIntent(e);
  }
  if (state.over) return;
  // New player turn.
  c.phase = 'player';
  c.turn += 1;
  c.block = 0;
  c.energy = c.maxEnergy;
  if (c.powers.emberHeart) c.str += c.powers.emberHeart;
  if (c.powers.ironPact) c.block += 3 * c.powers.ironPact;
  if (c.weak > 0) c.weak -= 1;
  if (c.vuln > 0) c.vuln -= 1;
  // Discard the old hand, draw fresh.
  c.discardPile.push(...c.hand);
  c.hand = [];
  drawCards(state, CFG.drawPerTurn);
  state.message = `Turn ${c.turn}.`;
}

function actEnemy(state, enemy) {
  const intent = enemy.intent;
  if (!intent) return;
  const c = state.combat;
  switch (intent.kind) {
    case 'attack': {
      let dmg = (intent.dmg + enemy.str) * (intent.hits || 1);
      if (c.weak > 0) dmg = Math.max(0, Math.floor(dmg * 0.75));
      damageToPlayer(state, dmg);
      enemy.shakeBorn = Date.now();
      break;
    }
    case 'block':
      enemy.block += intent.value;
      addFx(state, enemy.x, enemy.y - 70, `+${intent.value} Block`, '#6fb7e8');
      break;
    case 'buff':
      enemy.str += intent.str;
      addFx(state, enemy.x, enemy.y - 70, `+${intent.str} STR`, '#e8b64c');
      break;
    case 'debuff':
      if (intent.weak) { c.weak += intent.weak; addFx(state, 640, 460, 'Weakened!', '#b48ce8'); }
      if (intent.vuln) { c.vuln += intent.vuln; addFx(state, 640, 460, 'Vulnerable!', '#e5484d'); }
      break;
    default:
      break;
  }
}

// ---- Winning, losing, rooms ----

function winCombat(state) {
  const c = state.combat;
  state.stats.battlesWon++;
  state.stats.roomsCleared++;
  state.combat = null;
  if (hasRelic(state, 'phoenix-feather')) {
    state.hp = Math.min(state.maxHp, state.hp + CFG.phoenixHeal);
  }
  if (c.kind === 'boss') {
    endRun(state, 'victory');
    return;
  }
  state.reward = { cards: rewardOffer(state.rng), fromElite: c.kind === 'elite' };
  state.screen = 'reward';
  state.message = c.kind === 'elite' ? 'Elite defeated! Choose a card.' : 'Victory! Choose a card.';
}

export function takeReward(state, index) {
  if (!state.reward) return;
  if (index >= 0) state.deck.push(state.reward.cards[index]);
  state.reward = null;
  state.screen = 'map';
  state.message = 'Choose your next room.';
}

function endRun(state, outcome) {
  state.over = outcome;
  state.combat = null;
  state.screen = outcome === 'victory' ? 'victory' : 'defeat';
}

export function enterRoom(state, node) {
  const map = state.map;
  map.visited.push(`${node.floor}:${node.index}`);
  map.floor = node.floor;
  map.nodeIndex = node.index;
  switch (node.type) {
    case 'battle': startCombat(state, 'battle'); break;
    case 'elite': startCombat(state, 'elite'); break;
    case 'boss': startCombat(state, 'boss'); break;
    case 'rest':
      state.screen = 'rest';
      state.message = 'A quiet fire. Rest, or sharpen a card.';
      break;
    case 'treasure': {
      const relic = randomRelic(state.rng, state.relics);
      if (relic) {
        state.relics.push(relic);
        state.treasureRelic = relic;
      }
      state.screen = 'treasure';
      state.message = relic ? 'Treasure!' : 'The chest is empty — you already carry every relic.';
      break;
    }
    case 'event':
      state.event = pick(state.rng, EVENTS);
      state.screen = 'event';
      state.message = state.event.title;
      break;
    default:
      state.screen = 'map';
  }
}

export function restChoice(state, kind) {
  if (kind === 'heal') {
    state.hp = Math.min(state.maxHp, state.hp + CFG.restHeal);
    state.message = `You rest by the fire. +${CFG.restHeal} HP.`;
  } else {
    // Sharpen: upgrade a random non-upgraded card, or the first card.
    const candidates = state.deck.filter((c) => !c.up);
    const target = candidates.length > 0
      ? candidates[Math.floor(state.rng() * candidates.length)]
      : state.deck[0];
    if (target) {
      target.up = true;
      state.message = `${cardDef(target).name} is sharpened.`;
    }
  }
  state.stats.roomsCleared++;
  state.screen = 'map';
}

export function leaveTreasure(state) {
  state.treasureRelic = null;
  state.stats.roomsCleared++;
  state.screen = 'map';
  state.message = 'Choose your next room.';
}

export function eventChoice(state, index) {
  const ev = state.event;
  if (!ev) return;
  ev.choices[index].apply(state);
  state.event = null;
  state.stats.roomsCleared++;
  state.screen = 'map';
  state.message = 'The road goes on.';
}

// ---- Deterministic screenshot setups ----
// ?shot=map|battle|reward|boss&seed=N puts the game in that state, so
// screenshots are reproducible from the seed alone.

export function setupShot(state, shot) {
  if (shot === 'map') {
    // Mid-run map: two floors already walked, the road ahead visible.
    state.map.floor = 2;
    state.map.nodeIndex = 1;
    state.map.visited = ['0:0', '1:1'];
    state.hp = 58;
    state.deck.push(makeCard('immolate'), makeCard('stone-hearth'));
    state.relics.push('ember-core');
    state.screen = 'map';
    state.message = 'The road ahead forks. Choose a room.';
  } else if (shot === 'battle') {
    startCombat(state, 'battle');
  } else if (shot === 'reward') {
    startCombat(state, 'battle');
    winCombat(state);
  } else if (shot === 'boss') {
    // A stocked deck and a mid-fight boss, enraged, for the cover shot.
    state.deck.push(
      makeCard('immolate'), makeCard('wildfire'), makeCard('stone-hearth'),
      makeCard('focus-flame'), makeCard('ember-heart'), makeCard('second-wind'),
    );
    state.hp = 52;
    state.relics.push('ember-core', 'lantern-of-dawn');
    startCombat(state, 'boss');
    const boss = state.combat.enemies[0];
    boss.hp = 52;
    boss.enraged = true;
    boss.str = 3;
    nextIntent(boss);
    state.combat.turn = 3;
    state.message = 'The Ashen Sovereign ENRAGES!';
  }
}
