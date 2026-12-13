// Ember Pact — shared constants: canvas size, palette, layout numbers.
// One job: the numbers every other module agrees on.

export const CFG = {
  W: 1280,
  H: 800,
  // Palette: ember on charcoal.
  bg: '#140d0a',
  bg2: '#1f130d',
  panel: '#241812',
  panelEdge: '#4a2c1c',
  ink: '#f5e6d3',
  dim: '#c9a98c',
  faint: '#8a6a52',
  ember: '#ff7a2f',
  emberHot: '#ffb347',
  gold: '#e8b64c',
  red: '#e5484d',
  green: '#7dc98a',
  blue: '#6fb7e8',
  purple: '#b48ce8',
  cardW: 150,
  cardH: 200,
  handY: 560,
  energyPerTurn: 3,
  drawPerTurn: 5,
  playerMaxHp: 70,
  restHeal: 12,      // HP restored by resting at a rest site
  phoenixHeal: 6,    // HP restored after a battle by the Phoenix Feather
  lanternBlock: 6,   // Block granted at combat start by the Lantern of Dawn
  mapFloors: 8, // floors 0..6 are rooms, floor 7 is the boss
};

// Card art accents per type, used by the renderer.
export const TYPE_STYLE = {
  attack: { edge: '#ff7a2f', glow: '#ff5a1f', label: 'ATTACK' },
  skill: { edge: '#6fb7e8', glow: '#3f8fd2', label: 'SKILL' },
  power: { edge: '#b48ce8', glow: '#8b5cf6', label: 'POWER' },
};
