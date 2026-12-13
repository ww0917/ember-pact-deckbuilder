// Ember Pact — entry point and game loop.
// One job: wire the modules together. It owns the canvas, the frame
// loop, the URL params (?seed=N, ?shot=map|battle|reward|boss) and the
// test hook window.__ember that a scripted playtest drives.

import { CFG } from './config.js';
import { hashSeed } from './random.js';
import { CARDS } from './cards.js';
import { createRun, setupShot, endTurn, playCard } from './state.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const shot = params.get('shot');

function seedFromParam() {
  if (seedParam !== null) {
    const n = Number(seedParam);
    return Number.isFinite(n) ? n >>> 0 : hashSeed(seedParam);
  }
  return (Date.now() % 2147483647) >>> 0;
}

let seed = seedFromParam();
let state = createRun(seed);
state.screen = 'title';

const ui = { clickables: [], mouse: { x: -1, y: -1 } };

function startRun() {
  seed = seedFromParam();
  // A fresh run each time the player begins; a fixed ?seed= still
  // reproduces the same road, so screenshots stay deterministic.
  state = createRun(seed);
  state.screen = 'map';
  state.message = 'The road begins. Choose a room.';
  sfx.play();
}

function restart() {
  startRun();
}

attachInput(canvas, () => state, ui, { startRun, restart });

// Deterministic screenshot states: ?shot=map|battle|reward|boss&seed=N
// jumps straight into that screen with the seeded run behind it.
if (shot) {
  state = createRun(seed);
  setupShot(state, shot);
  state.screen = state.screen === 'title' ? 'map' : state.screen;
}

function resize() {
  // Fixed logical resolution; CSS stretches the canvas to the window.
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CFG.W * dpr;
  canvas.height = CFG.H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let lastStatus = '';
function loop() {
  render(ctx, state, ui);
  // Keep the screen-reader status line in step with the game.
  const text = `${state.screen}: ${state.message}`;
  if (text !== lastStatus) {
    lastStatus = text;
    if (statusEl) statusEl.textContent = text;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Test hook: scripted playtests drive the game through this, and read
// state back. It is part of the shipped game, harmless in normal play.
window.__ember = {
  get state() { return state; },
  get seed() { return seed; },
  cards: CARDS,
  createRun,
  setupShot,
  playCard: (handIndex, targetIndex) => playCard(state, handIndex, targetIndex),
  endTurn: () => endTurn(state),
  startRun,
  restart,
};
