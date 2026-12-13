// Ember Pact — mouse and keyboard input.
// One job: turn pointer and key events into game actions. The renderer
// registers this frame's clickable rects in ui.clickables; a click looks
// up the topmost rect under the pointer and calls its action. Keys do
// the same for the hand (1-5), ending the turn (Space) and the deck (D).

import { CFG } from './config.js';
import {
  createRun, endTurn, enterRoom, eventChoice, leaveTreasure, playCard,
  playableTargets, restChoice, setupShot, takeReward,
} from './state.js';
import { cardCost } from './cards.js';
import { nextRooms } from './map.js';
import { sfx } from './audio.js';

// `getState` is a function returning the current run: starting a new run
// replaces the state object, so input must always ask for the live one.
export function attachInput(canvas, getState, ui, hooks) {
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (CFG.W / rect.width),
      y: (event.clientY - rect.top) * (CFG.H / rect.height),
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    ui.mouse.x = p.x;
    ui.mouse.y = p.y;
  });

  canvas.addEventListener('click', (event) => {
    const p = toLogical(event);
    ui.mouse.x = p.x;
    ui.mouse.y = p.y;
    sfx.click();
    const state = getState();
    // Topmost clickable wins: scan from the end (last drawn on top).
    for (let i = ui.clickables.length - 1; i >= 0; i--) {
      const c = ui.clickables[i];
      if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) {
        handleAction(state, c, hooks);
        return;
      }
    }
    // Clicking empty space deselects a card.
    if (state.combat) state.combat.selected = -1;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const state = getState();
    const key = event.key;
    if (key === 'd' || key === 'D') {
      if (state.screen !== 'title') {
        state.showDeck = !state.showDeck;
        sfx.click();
      }
      return;
    }
    if (state.showDeck) {
      if (key === 'Escape') state.showDeck = false;
      return;
    }
    if (key === 'Enter' && state.screen === 'title') {
      hooks.startRun();
      return;
    }
    if ((key === 'r' || key === 'R') && (state.screen === 'victory' || state.screen === 'defeat')) {
      hooks.restart();
      return;
    }
    if (state.screen !== 'combat' || !state.combat) return;
    if (key === ' ' || key === 'Spacebar') {
      event.preventDefault();
      endTurn(state);
      sfx.turn();
      return;
    }
    const n = Number(key);
    if (n >= 1 && n <= 9) {
      const idx = n - 1;
      const card = state.combat.hand[idx];
      if (!card) return;
      if (cardCost(card) > state.combat.energy) {
        state.message = 'Not enough energy.';
        return;
      }
      if (playableTargets(state, card) === 'enemy') {
        state.combat.selected = idx;
        state.message = 'Now click an enemy.';
      } else {
        playCard(state, idx, -1);
        sfx.play();
      }
    }
  });
}

function handleAction(state, c, hooks) {
  const combat = state.combat;
  switch (c.action) {
    case 'start':
      hooks.startRun();
      break;
    case 'restart':
      hooks.restart();
      break;
    case 'enter-room': {
      const available = nextRooms(state.map);
      if (available.some((n) => n.floor === c.node.floor && n.index === c.node.index)) {
        enterRoom(state, c.node);
        sfx.play();
      }
      break;
    }
    case 'select-card': {
      if (!combat || combat.phase !== 'player') break;
      const card = combat.hand[c.index];
      if (!card) break;
      if (cardCost(card) > combat.energy) {
        state.message = 'Not enough energy.';
        break;
      }
      if (playableTargets(state, card) === 'enemy') {
        combat.selected = combat.selected === c.index ? -1 : c.index;
        state.message = combat.selected === -1 ? '' : 'Now click an enemy.';
      } else {
        playCard(state, c.index, -1);
        sfx.play();
      }
      break;
    }
    case 'target-enemy': {
      if (!combat || combat.selected < 0) break;
      const idx = combat.selected;
      const ok = playCard(state, idx, c.index);
      if (ok) sfx.play();
      break;
    }
    case 'end-turn':
      endTurn(state);
      sfx.turn();
      break;
    case 'take-reward':
      takeReward(state, c.index);
      sfx.play();
      break;
    case 'skip-reward':
      takeReward(state, -1);
      sfx.click();
      break;
    case 'rest-heal':
      restChoice(state, 'heal');
      sfx.play();
      break;
    case 'rest-upgrade':
      restChoice(state, 'upgrade');
      sfx.play();
      break;
    case 'leave-treasure':
      leaveTreasure(state);
      sfx.click();
      break;
    case 'event-choice':
      eventChoice(state, c.index);
      sfx.play();
      break;
    case 'close-deck':
      state.showDeck = false;
      sfx.click();
      break;
    case 'draw-pile':
    case 'discard-pile':
      // Tapping a pile opens the deck viewer, which lists both piles.
      state.showDeck = true;
      sfx.click();
      break;
    default:
      break;
  }
}

// Exposed for the shot setups in main.js.
export { setupShot, createRun };
