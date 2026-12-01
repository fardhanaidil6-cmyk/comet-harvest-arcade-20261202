// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by an
// autopilot that sails the skiff (chase the nearest shard, keep clear of
// meteors), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/**
 * Steer the skiff for one step: toward the nearest falling shard, pushed away
 * from any meteor inside the danger radius. `skill` 1.0 is a careful pilot
 * (the play scene keeps all its lives); 0.35 is a hurried one that drifts
 * into trouble once the meteors speed up (the end scene).
 */
function autopilot(state, skill, random) {
  const player = state.player;
  let shard = null;
  for (const item of state.items) {
    if (!item.active || item.kind !== 0) continue;
    if (shard === null || item.y > shard.y) shard = item;
  }
  let steerX = 0;
  let steerY = 0;
  if (shard !== null) {
    steerX += Math.max(-1, Math.min(1, (shard.x - player.x) / 120));
    steerY += Math.max(-1, Math.min(1, (shard.y - player.y) / 120)) * 0.6;
  } else {
    steerX += (FIELD.width / 2 - player.x) / 400;
  }
  const danger = 150 * skill + 60;
  for (const item of state.items) {
    if (!item.active || item.kind !== 1) continue;
    const dx = player.x - item.x;
    const dy = player.y - item.y;
    const dist = Math.hypot(dx, dy);
    if (dist < danger && dist > 0.01) {
      const push = (1 - dist / danger) * 1.6;
      steerX += (dx / dist) * push;
      steerY += (dy / dist) * push;
    }
  }
  const length = Math.hypot(steerX, steerY);
  if (length > 1) {
    steerX /= length;
    steerY /= length;
  }
  // The hurried pilot sometimes sails the wrong way on purpose.
  if (skill < 1 && random() < 0.02) steerX = -steerX;
  return { x: steerX, y: steerY };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show. `random`
 * is the seeded source, so the same seed always stages the same frame.
 */
export function stageShot(name, world, random) {
  const roll = random || Math.random;
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: 0, y: 0 }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const skill = name === 'end' ? 0.35 : 1;
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, skill, roll), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
