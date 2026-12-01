// COMET HARVEST — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const LIVES = 3;

/** The skiff: a small harvest boat that steers freely in two dimensions. */
export const SKIFF = {
  radius: 22,
  accel: 2600,
  maxSpeed: 520,
  drag: 3.2,
  invulnerable: 1.6,
};

/** A star shard: the gold thing you catch. Worth 10 times the combo. */
export const SHARD = {
  radius: 13,
  speed: 170,
  speedPerWave: 16,
  interval: 0.85,
  intervalJitter: 0.5,
  points: 10,
};

/** A meteor shard: the grey-red rock you dodge. One hit costs a life. */
export const METEOR = {
  radiusMin: 15,
  radiusMax: 30,
  speed: 230,
  speedPerWave: 22,
  speedJitter: 80,
  interval: 0.9,
  intervalScale: 0.86,
  minInterval: 0.22,
};

/** A power-up capsule: shield or slow-mo, drifting down rarely. */
export const POWERUP = {
  radius: 16,
  speed: 150,
  interval: 11,
  intervalJitter: 5,
};

/** Seconds of play per wave; speeds and spawn rates stop growing at the last wave. */
export const WAVE = { seconds: 18, max: 10 };

/** Combo: catches chained inside this window raise the multiplier, up to COMBO_MAX. */
export const COMBO = { window: 2.5, max: 5 };

/** A meteor that misses the skiff by less than this still pays a graze bonus. */
export const GRAZE = { distance: 52, points: 5 };

export const SHIELD_SECONDS = 9;
export const SLOWMO_SECONDS = 6;
export const SLOWMO_FACTOR = 0.5;

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#070a18',
  skyTop: '#0b1030',
  skyBottom: '#1a0f38',
  nebulaA: '#2b1a5e',
  nebulaB: '#0e3a4d',
  star: '#cfe4ff',
  skiffHull: '#ffd166',
  skiffSail: '#f4f1de',
  skiffGlow: '#ffe9a8',
  shard: '#ffd166',
  shardCore: '#fff3c4',
  meteor: '#b08968',
  meteorDark: '#7f4f3a',
  meteorHot: '#ff6b4a',
  shield: '#4fc3f7',
  slowmo: '#c77dff',
  panel: '#141a33',
  panelEdge: '#3d4a7a',
  text: '#f2f5ff',
  muted: '#9aa5c7',
  danger: '#ff5d5d',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'comet-harvest.best';
