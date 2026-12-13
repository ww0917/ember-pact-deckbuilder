// Ember Pact — canvas rendering.
// One job: draw every screen from state, and register what can be
// clicked this frame into ui.clickables. No game logic lives here;
// input.js turns a click on a registered rect into an action.

import { CFG, TYPE_STYLE } from './config.js';
import { cardCost, cardDef, cardName, cardText } from './cards.js';
import { RELICS } from './state.js';
import { intentLabel } from './enemies.js';
import { NODE_TYPES, currentNode, nextRooms } from './map.js';

const T = (ctx, text, x, y, font, color, align = 'center') => {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
};

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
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

function button(ui, ctx, x, y, w, h, label, sub, enabled = true) {
  const hover = ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
  ctx.fillStyle = enabled ? (hover ? '#3a2417' : '#2a1a12') : '#1a120d';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = enabled ? (hover ? CFG.emberHot : CFG.panelEdge) : '#33241a';
  ctx.lineWidth = 2;
  ctx.stroke();
  T(ctx, label, x + w / 2, y + h / 2 - (sub ? 10 : 0), 'bold 20px Georgia, serif', enabled ? CFG.ink : CFG.faint);
  if (sub) T(ctx, sub, x + w / 2, y + h / 2 + 16, '14px system-ui, sans-serif', CFG.dim);
  return { x, y, w, h, hover, enabled };
}

function drawCardFace(ctx, x, y, w, h, card, opts = {}) {
  const def = cardDef(card);
  const style = TYPE_STYLE[def.type];
  const hover = opts.hover || false;
  const selected = opts.selected || false;
  const dimmed = opts.dimmed || false;
  const scale = hover ? 1.06 : 1;
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);
  ctx.fillStyle = '#241812';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = selected ? CFG.emberHot : style.edge;
  ctx.lineWidth = selected ? 4 : 2;
  ctx.stroke();
  if (dimmed) {
    ctx.fillStyle = 'rgba(10,6,4,0.55)';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
  }
  // Cost orb.
  ctx.fillStyle = '#2f6db3';
  ctx.beginPath();
  ctx.arc(x + 24, y + 24, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9ecdf5';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  T(ctx, String(def.cost), x + 24, y + 25, 'bold 20px Georgia, serif', '#ffffff');
  // Type ribbon.
  T(ctx, style.label, x + w / 2, y + 22, 'bold 11px system-ui, sans-serif', style.edge);
  // Name.
  ctx.font = 'bold 17px Georgia, serif';
  const nameLines = wrapText(ctx, cardName(card), w - 16);
  nameLines.forEach((line, i) => T(ctx, line, x + w / 2, y + 52 + i * 19, 'bold 17px Georgia, serif', CFG.ink));
  // Art band: a glowing ember sigil, drawn, never an image.
  const ay = y + 78;
  ctx.fillStyle = '#170f0b';
  roundRect(ctx, x + 12, ay, w - 24, 52, 6);
  ctx.fill();
  ctx.strokeStyle = style.glow;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const glyph = def.type === 'attack' ? '⚔' : def.type === 'skill' ? '🛡' : '✦';
  T(ctx, glyph, x + w / 2, ay + 27, '28px Georgia, serif', style.glow);
  // Rules text.
  ctx.font = '14px system-ui, sans-serif';
  const lines = wrapText(ctx, cardText(card), w - 20);
  lines.forEach((line, i) => T(ctx, line, x + w / 2, ay + 66 + i * 17, '14px system-ui, sans-serif', CFG.dim));
  ctx.restore();
  return { x, y, w, h };
}

// ---- Screens ----

function drawTitle(ctx, ui, state) {
  T(ctx, 'EMBER PACT', 640, 220, 'bold 84px Georgia, serif', CFG.ember);
  T(ctx, 'a roguelike deckbuilder', 640, 280, 'italic 26px Georgia, serif', CFG.gold);
  T(ctx, 'Fight through the map. Build your deck. Break the Ashen Sovereign.', 640, 340, '18px system-ui, sans-serif', CFG.dim);
  const b = button(ui, ctx, 490, 420, 300, 64, 'Begin the Run', 'or press Enter');
  ui.clickables.push({ ...b, action: 'start' });
  T(ctx, 'Click a card, then an enemy — or press 1-5. Space ends your turn. D views your deck.', 640, 530, '15px system-ui, sans-serif', CFG.faint);
  T(ctx, `Seed ${state.seed} — the same seed always draws the same road.`, 640, 560, '14px system-ui, sans-serif', CFG.faint);
}

function drawMap(ctx, ui, state) {
  const map = state.map;
  T(ctx, 'THE ROAD', 640, 56, 'bold 34px Georgia, serif', CFG.ember);
  T(ctx, state.message, 640, 92, '16px system-ui, sans-serif', CFG.dim);
  // HP + deck + relics strip.
  drawStatusStrip(ctx, ui, state);
  // Edges between floors.
  ctx.strokeStyle = '#3a2417';
  ctx.lineWidth = 2;
  for (let f = 0; f < map.floors.length - 1; f++) {
    for (const a of map.floors[f]) {
      for (const b of map.floors[f + 1]) {
        if (Math.abs(a.y - b.y) > 260) continue;
        const walked = map.visited.includes(`${a.floor}:${a.index}`) && map.visited.includes(`${b.floor}:${b.index}`);
        ctx.strokeStyle = walked ? CFG.gold : '#3a2417';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }
  const available = map.floor + 1 < map.floors.length ? nextRooms(map) : [];
  const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 300);
  for (const floor of map.floors) {
    for (const node of floor) {
      const type = NODE_TYPES[node.type];
      const isCurrent = node.floor === map.floor && node.index === map.nodeIndex;
      const isVisited = map.visited.includes(`${node.floor}:${node.index}`);
      const isNext = available.some((n) => n.floor === node.floor && n.index === node.index);
      const r = node.type === 'boss' ? 34 : 26;
      ctx.fillStyle = isCurrent ? '#3a2417' : '#241812';
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isNext ? CFG.emberHot : type.color;
      ctx.lineWidth = isNext ? 3 + pulse * 2 : 2;
      ctx.stroke();
      if (isVisited) {
        ctx.fillStyle = CFG.gold;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      T(ctx, type.glyph, node.x, node.y - 2, `${node.type === 'boss' ? 30 : 24}px Georgia, serif`, type.color);
      T(ctx, type.label, node.x, node.y + r + 16, '13px system-ui, sans-serif', isNext ? CFG.ink : CFG.dim);
      if (isNext) {
        ui.clickables.push({ x: node.x - r, y: node.y - r, w: r * 2, h: r * 2, action: 'enter-room', node });
      }
    }
  }
  const cur = currentNode(map);
  T(ctx, `You are here: ${NODE_TYPES[cur.type].label} — floor ${map.floor + 1} of ${map.floors.length}`, 640, 740, '15px system-ui, sans-serif', CFG.dim);
}

function drawStatusStrip(ctx, ui, state) {
  ctx.fillStyle = CFG.panel;
  roundRect(ctx, 24, 116, 1232, 44, 8);
  ctx.fill();
  ctx.strokeStyle = CFG.panelEdge;
  ctx.stroke();
  T(ctx, `❤ ${state.hp} / ${state.maxHp}`, 90, 139, 'bold 18px Georgia, serif', CFG.red, 'left');
  T(ctx, `Deck: ${state.deck.length} cards`, 240, 139, '16px system-ui, sans-serif', CFG.ink, 'left');
  const relicText = state.relics.length
    ? `Relics: ${state.relics.map((id) => RELICS[id].name).join(' · ')}`
    : 'Relics: none yet';
  T(ctx, relicText, 430, 139, '16px system-ui, sans-serif', CFG.gold, 'left');
  T(ctx, `Battles won: ${state.stats.battlesWon}`, 1120, 139, '16px system-ui, sans-serif', CFG.dim, 'left');
}

function drawEnemy(ctx, ui, state, enemy, index) {
  const now = Date.now();
  const shakeAge = now - enemy.shakeBorn;
  const shake = shakeAge < 200 ? Math.sin(shakeAge / 25) * 6 * (1 - shakeAge / 200) : 0;
  const x = enemy.x + shake;
  const y = enemy.y;
  const r = enemy.def.boss ? 62 : enemy.def.elite ? 52 : 42;
  // Intent bubble above the enemy.
  if (enemy.intent) {
    const label = intentLabel(enemy.intent);
    ctx.font = 'bold 16px system-ui, sans-serif';
    const bw = ctx.measureText(label).width + 34;
    ctx.fillStyle = '#241812';
    roundRect(ctx, x - bw / 2, y - r - 78, bw, 30, 8);
    ctx.fill();
    ctx.strokeStyle = enemy.intent.kind === 'attack' ? CFG.red : CFG.blue;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    T(ctx, label, x, y - r - 62, 'bold 16px system-ui, sans-serif', enemy.intent.kind === 'attack' ? '#ff9a8a' : CFG.ink);
  }
  // Body: a drawn ember creature — circle, horns, glowing core.
  ctx.fillStyle = enemy.def.color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  T(ctx, enemy.def.glyph, x, y + 4, `bold ${r}px Georgia, serif`, '#140d0a');
  // HP bar.
  const bw = 110;
  const bx = x - bw / 2;
  const by = y + r + 12;
  ctx.fillStyle = '#1a120d';
  ctx.fillRect(bx, by, bw, 12);
  ctx.fillStyle = CFG.red;
  ctx.fillRect(bx, by, bw * Math.max(0, enemy.hp / enemy.maxHp), 12);
  ctx.strokeStyle = '#000';
  ctx.strokeRect(bx, by, bw, 12);
  T(ctx, `${enemy.hp} / ${enemy.maxHp}`, x, by + 26, 'bold 14px system-ui, sans-serif', CFG.ink);
  T(ctx, enemy.def.name + (enemy.enraged ? ' — ENRAGED' : ''), x, by + 46, '15px Georgia, serif', enemy.enraged ? CFG.red : CFG.dim);
  // Statuses.
  const statuses = [];
  if (enemy.block > 0) statuses.push(`🛡${enemy.block}`);
  if (enemy.str > 0) statuses.push(`▲${enemy.str}`);
  if (enemy.weak > 0) statuses.push(`Weak ${enemy.weak}`);
  if (enemy.vuln > 0) statuses.push(`Vuln ${enemy.vuln}`);
  if (enemy.burn > 0) statuses.push(`Burn ${enemy.burn}`);
  if (statuses.length) T(ctx, statuses.join('  '), x, by + 66, '13px system-ui, sans-serif', CFG.gold);
  // Clickable body (only when a card is selected or always, for targeting).
  ui.clickables.push({ x: x - r, y: y - r, w: r * 2, h: r * 2, action: 'target-enemy', index });
}

function drawCombat(ctx, ui, state) {
  const c = state.combat;
  if (!c) return;
  // Header: floor, turn, message.
  T(ctx, c.kind === 'boss' ? '⚔ THE ASHEN SOVEREIGN ⚔' : c.kind === 'elite' ? 'ELITE BATTLE' : 'BATTLE', 640, 40, 'bold 26px Georgia, serif', CFG.ember);
  T(ctx, `Turn ${c.turn}  ·  ${state.message}`, 640, 70, '15px system-ui, sans-serif', CFG.dim);
  // Enemies.
  for (let i = 0; i < c.enemies.length; i++) {
    const e = c.enemies[i];
    if (!e.dead) drawEnemy(ctx, ui, state, e, i);
  }
  // Player: a hooded ember-keeper, drawn in code.
  const px = 200;
  const py = 430;
  ctx.fillStyle = '#2c4a6b';
  ctx.beginPath();
  ctx.moveTo(px - 34, py + 46);
  ctx.lineTo(px, py - 44);
  ctx.lineTo(px + 34, py + 46);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath();
  ctx.arc(px, py - 44, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#140d0a';
  ctx.beginPath();
  ctx.arc(px - 7, py - 48, 3, 0, Math.PI * 2);
  ctx.arc(px + 7, py - 48, 3, 0, Math.PI * 2);
  ctx.fill();
  T(ctx, 'You', px, py + 66, '15px Georgia, serif', CFG.dim);
  // Player HP / block / statuses.
  const bw = 180;
  ctx.fillStyle = '#1a120d';
  ctx.fillRect(px - bw / 2, py + 82, bw, 14);
  ctx.fillStyle = CFG.red;
  ctx.fillRect(px - bw / 2, py + 82, bw * Math.max(0, state.hp / state.maxHp), 14);
  ctx.strokeStyle = '#000';
  ctx.strokeRect(px - bw / 2, py + 82, bw, 14);
  T(ctx, `❤ ${state.hp} / ${state.maxHp}`, px, py + 108, 'bold 16px Georgia, serif', CFG.ink);
  const pStats = [];
  if (c.block > 0) pStats.push(`🛡 ${c.block}`);
  if (c.str > 0) pStats.push(`▲ STR ${c.str}`);
  if (c.weak > 0) pStats.push(`Weak ${c.weak}`);
  if (c.vuln > 0) pStats.push(`Vuln ${c.vuln}`);
  if (Object.keys(c.powers).length) pStats.push(`Powers: ${Object.keys(c.powers).join(', ')}`);
  if (pStats.length) T(ctx, pStats.join('   '), px, py + 130, '14px system-ui, sans-serif', CFG.gold);
  // Energy orb.
  ctx.fillStyle = '#2f6db3';
  ctx.beginPath();
  ctx.arc(90, 640, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9ecdf5';
  ctx.lineWidth = 2;
  ctx.stroke();
  T(ctx, `${c.energy}`, 90, 642, 'bold 30px Georgia, serif', '#ffffff');
  T(ctx, 'ENERGY', 90, 688, '11px system-ui, sans-serif', CFG.dim);
  // Piles.
  drawPile(ctx, ui, 1120, 640, 'Draw', c.drawPile.length, 'draw-pile');
  drawPile(ctx, ui, 1210, 640, 'Discard', c.discardPile.length, 'discard-pile');
  // End Turn button.
  const eb = button(ui, ctx, 1090, 520, 150, 48, 'End Turn', 'Space');
  ui.clickables.push({ ...eb, action: 'end-turn' });
  // Hand.
  const hand = c.hand;
  const totalW = hand.length * (CFG.cardW + 10) - 10;
  let hx = 640 - totalW / 2;
  if (hx < 170) hx = 170;
  hand.forEach((card, i) => {
    const hover = ui.mouse.x >= hx && ui.mouse.x <= hx + CFG.cardW && ui.mouse.y >= CFG.handY && ui.mouse.y <= CFG.handY + CFG.cardH;
    const dimmed = cardCost(card) > c.energy;
    drawCardFace(ctx, hx, CFG.handY, CFG.cardW, CFG.cardH, card, {
      hover, selected: c.selected === i, dimmed,
    });
    ui.clickables.push({ x: hx, y: CFG.handY, w: CFG.cardW, h: CFG.cardH, action: 'select-card', index: i });
    hx += CFG.cardW + 10;
  });
  T(ctx, 'Click a card, then an enemy — or press 1-5. D: deck  ·  Space: end turn', 640, 786, '13px system-ui, sans-serif', CFG.faint);
}

function drawPile(ctx, ui, x, y, label, count, action) {
  ctx.fillStyle = '#241812';
  roundRect(ctx, x - 28, y - 34, 56, 68, 8);
  ctx.fill();
  ctx.strokeStyle = CFG.panelEdge;
  ctx.stroke();
  T(ctx, String(count), x, y, 'bold 22px Georgia, serif', CFG.ink);
  T(ctx, label, x, y + 48, '12px system-ui, sans-serif', CFG.dim);
  ui.clickables.push({ x: x - 28, y: y - 34, w: 56, h: 68, action });
}

function drawReward(ctx, ui, state) {
  T(ctx, 'CHOOSE A CARD', 640, 110, 'bold 40px Georgia, serif', CFG.ember);
  T(ctx, state.message, 640, 150, '17px system-ui, sans-serif', CFG.dim);
  const cards = state.reward.cards;
  const totalW = cards.length * (CFG.cardW + 24) - 24;
  let x = 640 - totalW / 2;
  cards.forEach((card, i) => {
    const hover = ui.mouse.x >= x && ui.mouse.x <= x + CFG.cardW && ui.mouse.y >= 220 && ui.mouse.y <= 220 + CFG.cardH;
    drawCardFace(ctx, x, 220, CFG.cardW, CFG.cardH, card, { hover });
    ui.clickables.push({ x, y: 220, w: CFG.cardW, h: CFG.cardH, action: 'take-reward', index: i });
    x += CFG.cardW + 24;
  });
  const sb = button(ui, ctx, 565, 480, 150, 48, 'Skip', 'keep your deck');
  ui.clickables.push({ ...sb, action: 'skip-reward' });
  T(ctx, `Your deck: ${state.deck.length} cards`, 640, 570, '15px system-ui, sans-serif', CFG.dim);
}

function drawRest(ctx, ui, state) {
  T(ctx, 'REST SITE', 640, 130, 'bold 40px Georgia, serif', CFG.green);
  T(ctx, 'A quiet fire burns behind a fallen lintel. You have time for one thing.', 640, 175, '17px system-ui, sans-serif', CFG.dim);
  const b1 = button(ui, ctx, 330, 260, 260, 90, 'Rest by the Fire', `Heal ${CFG.restHeal} HP`);
  ui.clickables.push({ ...b1, action: 'rest-heal' });
  const b2 = button(ui, ctx, 690, 260, 260, 90, 'Sharpen a Card', 'Upgrade a random card');
  ui.clickables.push({ ...b2, action: 'rest-upgrade' });
  T(ctx, `HP ${state.hp} / ${state.maxHp}   ·   Deck ${state.deck.length} cards`, 640, 420, '16px system-ui, sans-serif', CFG.ink);
}

function drawTreasure(ctx, ui, state) {
  T(ctx, 'TREASURE', 640, 130, 'bold 40px Georgia, serif', CFG.gold);
  if (state.treasureRelic) {
    const relic = RELICS[state.treasureRelic];
    T(ctx, `${relic.glyph}  ${relic.name}`, 640, 220, 'bold 32px Georgia, serif', CFG.gold);
    T(ctx, relic.text, 640, 265, '18px system-ui, sans-serif', CFG.ink);
    T(ctx, 'A relic joins your run. It works for the rest of the journey.', 640, 300, '15px system-ui, sans-serif', CFG.dim);
  } else {
    T(ctx, state.message, 640, 220, '18px system-ui, sans-serif', CFG.ink);
  }
  const b = button(ui, ctx, 565, 360, 150, 52, 'Continue', 'back to the map');
  ui.clickables.push({ ...b, action: 'leave-treasure' });
}

function drawEvent(ctx, ui, state) {
  const ev = state.event;
  T(ctx, ev.title.toUpperCase(), 640, 130, 'bold 40px Georgia, serif', CFG.purple);
  ctx.font = '18px system-ui, sans-serif';
  const lines = wrapText(ctx, ev.text, 700);
  lines.forEach((line, i) => T(ctx, line, 640, 200 + i * 26, '18px system-ui, sans-serif', CFG.ink));
  ev.choices.forEach((choice, i) => {
    const b = button(ui, ctx, 390, 280 + i * 100, 500, 72, choice.label, choice.sub);
    ui.clickables.push({ ...b, action: 'event-choice', index: i });
  });
}

function drawEnd(ctx, ui, state, won) {
  T(ctx, won ? 'VICTORY' : 'DEFEAT', 640, 220, 'bold 80px Georgia, serif', won ? CFG.gold : CFG.red);
  T(
    ctx,
    won ? 'The Ashen Sovereign falls. The pact is broken, and the ember road is yours.'
        : 'Your ember goes out on the road. The pact waits for another try.',
    640, 300, '20px Georgia, serif', CFG.ink,
  );
  T(ctx, `Battles won: ${state.stats.battlesWon}   ·   Cards played: ${state.stats.cardsPlayed}   ·   Rooms cleared: ${state.stats.roomsCleared}`, 640, 360, '17px system-ui, sans-serif', CFG.dim);
  T(ctx, `Deck: ${state.deck.length} cards   ·   Relics: ${state.relics.map((id) => RELICS[id].name).join(', ') || 'none'}`, 640, 395, '16px system-ui, sans-serif', CFG.dim);
  const b = button(ui, ctx, 490, 460, 300, 64, 'Play Again', 'press R');
  ui.clickables.push({ ...b, action: 'restart' });
}

function drawDeckViewer(ctx, ui, state) {
  ctx.fillStyle = 'rgba(10,6,4,0.88)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  T(ctx, 'YOUR DECK', 640, 60, 'bold 34px Georgia, serif', CFG.ember);
  // Group identical cards.
  const groups = new Map();
  for (const card of state.deck) {
    const key = `${card.id}:${card.up}`;
    if (!groups.has(key)) groups.set(key, { card, count: 0 });
    groups.get(key).count++;
  }
  const list = [...groups.values()];
  const cols = 5;
  const cw = 150;
  const ch = 200;
  const gap = 16;
  const totalW = cols * (cw + gap) - gap;
  let x0 = 640 - totalW / 2;
  let y0 = 100;
  list.forEach((g, i) => {
    const x = x0 + (i % cols) * (cw + gap);
    const y = y0 + Math.floor(i / cols) * (ch + 34);
    drawCardFace(ctx, x, y, cw, ch, g.card, {});
    if (g.count > 1) {
      ctx.fillStyle = CFG.ember;
      ctx.beginPath();
      ctx.arc(x + cw - 12, y + 12, 16, 0, Math.PI * 2);
      ctx.fill();
      T(ctx, `×${g.count}`, x + cw - 12, y + 13, 'bold 15px system-ui, sans-serif', '#140d0a');
    }
  });
  if (state.combat) {
    T(ctx, `Draw pile: ${state.combat.drawPile.length}   ·   Discard: ${state.combat.discardPile.length}   ·   Exhausted: ${state.combat.exhaustPile.length}`, 640, 700, '16px system-ui, sans-serif', CFG.dim);
  }
  const b = button(ui, ctx, 565, 730, 150, 48, 'Close', 'press D');
  ui.clickables.push({ ...b, action: 'close-deck' });
}

// Floating damage numbers and the card-fly animation.
function drawFx(ctx, state) {
  const now = Date.now();
  for (const f of state.fx) {
    const age = now - f.born;
    if (age > f.life) continue;
    const p = age / f.life;
    ctx.globalAlpha = 1 - p;
    T(ctx, f.text, f.x, f.y - p * 46, 'bold 22px Georgia, serif', f.color);
    ctx.globalAlpha = 1;
  }
  if (state.cardFly) {
    const cf = state.cardFly;
    const age = now - cf.born;
    if (age < cf.life) {
      const p = age / cf.life;
      const x = cf.fromX + (cf.toX - cf.fromX) * p;
      const y = cf.fromY + (cf.toY - cf.fromY) * p;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#ff7a2f';
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      T(ctx, '✦', x, y + 1, '16px Georgia, serif', '#ffffff');
      ctx.restore();
    }
  }
  if (state.flash && now - state.flash < 160) {
    ctx.fillStyle = `rgba(255, 180, 90, ${0.14 * (1 - (now - state.flash) / 160)})`;
    ctx.fillRect(0, 0, CFG.W, CFG.H);
  }
}

// ---- Entry point ----

export function render(ctx, state, ui) {
  ui.clickables.length = 0;
  ctx.fillStyle = CFG.bg;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  // Ember glow at the bottom of every screen.
  const grad = ctx.createRadialGradient(640, 820, 60, 640, 820, 700);
  grad.addColorStop(0, 'rgba(255,122,47,0.16)');
  grad.addColorStop(1, 'rgba(255,122,47,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  switch (state.screen) {
    case 'title': drawTitle(ctx, ui, state); break;
    case 'map': drawMap(ctx, ui, state); break;
    case 'combat': drawCombat(ctx, ui, state); break;
    case 'reward': drawReward(ctx, ui, state); break;
    case 'rest': drawRest(ctx, ui, state); break;
    case 'treasure': drawTreasure(ctx, ui, state); break;
    case 'event': drawEvent(ctx, ui, state); break;
    case 'victory': drawEnd(ctx, ui, state, true); break;
    case 'defeat': drawEnd(ctx, ui, state, false); break;
    default: drawTitle(ctx, ui, state);
  }
  if (state.showDeck && state.screen !== 'title') drawDeckViewer(ctx, ui, state);
  drawFx(ctx, state);
}
