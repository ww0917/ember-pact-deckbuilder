// Ember Pact — the branching run map.
// One job: build the road. A run is 8 floors of nodes; floor 0 is the
// first battle and floor 7 is the boss. Each middle floor holds 2-3 rooms
// (battle, elite, rest site, treasure, event). The player walks one floor
// at a time and picks any room on the next floor. The map is seeded, so
// the same seed draws the same road every time.

import { pickWeighted, randInt } from './random.js';

export const NODE_TYPES = {
  battle: { label: 'Battle', glyph: '⚔', color: '#ff7a2f' },
  elite: { label: 'Elite', glyph: '💀', color: '#e5484d' },
  rest: { label: 'Rest Site', glyph: '▲', color: '#7dc98a' },
  treasure: { label: 'Treasure', glyph: '◆', color: '#e8b64c' },
  event: { label: 'Event', glyph: '?', color: '#b48ce8' },
  boss: { label: 'Boss', glyph: '♛', color: '#e5484d' },
};

function roomTypeFor(rng, floor) {
  // Later floors lean harder: more elites, fewer safe rooms. The first
  // two floors never hold an elite, so a fresh deck can find its feet.
  const eliteW = floor <= 2 ? 0 : floor >= 5 ? 16 : 10;
  const restW = floor >= 5 ? 18 : 14;
  return pickWeighted(rng, [
    ['battle', 52],
    ['elite', eliteW],
    ['rest', restW],
    ['treasure', 12],
    ['event', 12],
  ]);
}

export function generateMap(rng) {
  const floors = [];
  const W = 1280;
  const xFor = (floor) => 130 + floor * 155;
  // Floor 0: a single opening battle.
  floors.push([{ floor: 0, index: 0, type: 'battle', x: xFor(0), y: 400 }]);
  for (let floor = 1; floor <= 6; floor++) {
    const count = floor === 6 ? 2 : randInt(rng, 2, 3);
    const nodes = [];
    for (let i = 0; i < count; i++) {
      const y = count === 2 ? 300 + i * 200 : 240 + i * 160;
      nodes.push({
        floor, index: i, type: roomTypeFor(rng, floor), x: xFor(floor), y,
      });
    }
    // Never strand the player: floor 6 always holds a rest site.
    if (floor === 6 && !nodes.some((n) => n.type === 'rest')) {
      nodes[nodes.length - 1].type = 'rest';
    }
    floors.push(nodes);
  }
  // Floor 7: the boss, alone at the end of the road.
  floors.push([{ floor: 7, index: 0, type: 'boss', x: xFor(7), y: 400 }]);
  return { floors, floor: 0, nodeIndex: 0, visited: [] };
}

export function currentNode(map) {
  return map.floors[map.floor][map.nodeIndex];
}

// Rooms the player may enter next: every room on the next floor.
export function nextRooms(map) {
  if (map.floor + 1 >= map.floors.length) return [];
  return map.floors[map.floor + 1];
}

export function nodeLabel(node) {
  return NODE_TYPES[node.type].label;
}
