// COMET HARVEST — the game's rules and state, with no drawing and no browser
// in it: the skiff, the pool of falling star shards, meteors and power-ups,
// spawning, collisions, combo, graze bonus, lives and waves. step() advances
// one fixed step and returns what happened as bit flags, so the caller can
// react without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns.

import {
  COMBO, FIELD, GRAZE, LIVES, METEOR, POOL_SIZE, POWERUP, SHARD,
  SHIELD_SECONDS, SKIFF, SLOWMO_FACTOR, SLOWMO_SECONDS, WAVE,
} from './config.js';

export const KIND_SHARD = 0;
export const KIND_METEOR = 1;
export const KIND_SHIELD = 2;
export const KIND_SLOWMO = 3;

export const EVENT_CATCH = 1;
export const EVENT_HIT = 2;
export const EVENT_GRAZE = 4;
export const EVENT_OVER = 8;
export const EVENT_POWER = 16;
export const EVENT_WAVE = 32;
export const EVENT_SHIELD_BLOCK = 64;

function circleHit(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const reach = ar + br;
  return dx * dx + dy * dy < reach * reach;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height - 110,
    vx: 0, vy: 0, radius: SKIFF.radius,
    invulnerable: 0, shield: 0, slowmo: 0,
  };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({
      active: false, kind: KIND_SHARD, x: 0, y: 0, vx: 0, vy: 0,
      radius: 0, grazed: false, spin: 0, spinSpeed: 0, wobble: 0,
    });
  }
  const state = {
    player, items,
    score: 0, lives: LIVES, wave: 1, elapsed: 0,
    combo: 1, comboTimer: 0, shake: 0,
    shardTimer: 0, meteorTimer: 0, powerTimer: 0,
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height - 110;
    player.vx = 0;
    player.vy = 0;
    player.invulnerable = 0;
    player.shield = 0;
    player.slowmo = 0;
    for (const item of items) item.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.elapsed = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.shake = 0;
    state.shardTimer = SHARD.interval;
    state.meteorTimer = METEOR.interval;
    state.powerTimer = POWERUP.interval;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) {
      if (!items[index].active) return items[index];
    }
    return null;
  }

  function spawnShard() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_SHARD;
    item.radius = SHARD.radius;
    item.x = SHARD.radius + random() * (FIELD.width - 2 * SHARD.radius);
    item.y = -item.radius * 2;
    item.vx = (random() - 0.5) * 40;
    item.vy = SHARD.speed + SHARD.speedPerWave * (state.wave - 1);
    item.grazed = false;
    item.spin = random() * Math.PI * 2;
    item.spinSpeed = (random() - 0.5) * 3;
    item.wobble = random() * Math.PI * 2;
  }

  function spawnMeteor() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_METEOR;
    item.radius = METEOR.radiusMin + random() * (METEOR.radiusMax - METEOR.radiusMin);
    item.x = item.radius + random() * (FIELD.width - 2 * item.radius);
    item.y = -item.radius * 2;
    item.vx = (random() - 0.5) * 60;
    item.vy = METEOR.speed + METEOR.speedPerWave * (state.wave - 1) + random() * METEOR.speedJitter;
    item.grazed = false;
    item.spin = random() * Math.PI * 2;
    item.spinSpeed = (random() - 0.5) * 2.4;
    item.wobble = random() * Math.PI * 2;
  }

  function spawnPowerup() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = random() < 0.5 ? KIND_SHIELD : KIND_SLOWMO;
    item.radius = POWERUP.radius;
    item.x = POWERUP.radius + random() * (FIELD.width - 2 * POWERUP.radius);
    item.y = -item.radius * 2;
    item.vx = 0;
    item.vy = POWERUP.speed;
    item.grazed = false;
    item.spin = 0;
    item.spinSpeed = 1.2;
    item.wobble = random() * Math.PI * 2;
  }

  function meteorInterval() {
    return Math.max(METEOR.minInterval, METEOR.interval * METEOR.intervalScale ** (state.wave - 1));
  }

  /**
   * One fixed step. `steer` is {x, y} in -1..1 (keys, or toward the mouse).
   * With `harmless` set (the title screen's backdrop) things fall but nothing
   * touches the skiff and nothing scores.
   */
  function step(dt, steer, harmless) {
    let events = 0;
    state.elapsed += dt;
    const wave = Math.min(WAVE.max, 1 + Math.floor(state.elapsed / WAVE.seconds));
    if (wave !== state.wave) {
      state.wave = wave;
      events |= EVENT_WAVE;
    }

    // Steering: accelerate toward the input, drag bleeds speed, clamp to the field.
    player.vx += steer.x * SKIFF.accel * dt;
    player.vy += steer.y * SKIFF.accel * dt;
    const drag = Math.max(0, 1 - SKIFF.drag * dt);
    player.vx *= drag;
    player.vy *= drag;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > SKIFF.maxSpeed) {
      player.vx = (player.vx / speed) * SKIFF.maxSpeed;
      player.vy = (player.vy / speed) * SKIFF.maxSpeed;
    }
    player.x = Math.min(FIELD.width - player.radius, Math.max(player.radius, player.x + player.vx * dt));
    player.y = Math.min(FIELD.height - player.radius, Math.max(72 + player.radius, player.y + player.vy * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.shield > 0) player.shield = Math.max(0, player.shield - dt);
    if (player.slowmo > 0) player.slowmo = Math.max(0, player.slowmo - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    const fall = player.slowmo > 0 ? SLOWMO_FACTOR : 1;
    state.shardTimer -= dt;
    if (state.shardTimer <= 0) {
      spawnShard();
      state.shardTimer += SHARD.interval + random() * SHARD.intervalJitter;
    }
    state.meteorTimer -= dt;
    if (state.meteorTimer <= 0) {
      spawnMeteor();
      state.meteorTimer += meteorInterval();
    }
    state.powerTimer -= dt;
    if (state.powerTimer <= 0) {
      spawnPowerup();
      state.powerTimer += POWERUP.interval + random() * POWERUP.intervalJitter;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.y += item.vy * fall * dt;
      item.x += item.vx * dt + Math.sin(state.elapsed * 2 + item.wobble) * 12 * dt;
      item.spin += item.spinSpeed * dt;
      if (item.y - item.radius > FIELD.height) {
        item.active = false;
        continue;
      }
      if (harmless) continue;
      const dx = item.x - player.x;
      const dy = item.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (item.kind === KIND_SHARD) {
        if (!circleHit(item.x, item.y, item.radius, player.x, player.y, player.radius)) continue;
        item.active = false;
        state.combo = state.comboTimer > 0 ? Math.min(COMBO.max, state.combo + 1) : 1;
        state.comboTimer = COMBO.window;
        state.score += SHARD.points * state.combo;
        events |= EVENT_CATCH;
      } else if (item.kind === KIND_METEOR) {
        if (circleHit(item.x, item.y, item.radius, player.x, player.y, player.radius)) {
          if (player.invulnerable > 0) continue;
          item.active = false;
          if (player.shield > 0) {
            player.shield = 0;
            events |= EVENT_SHIELD_BLOCK;
          } else {
            state.lives -= 1;
            state.combo = 1;
            state.comboTimer = 0;
            player.invulnerable = SKIFF.invulnerable;
            state.shake = 0.3;
            events |= EVENT_HIT;
            if (state.lives === 0) {
              events |= EVENT_OVER;
              break;
            }
          }
        } else if (!item.grazed && dist < GRAZE.distance + item.radius) {
          // Close enough to feel the heat, far enough to live: pays for risk.
          item.grazed = true;
          state.score += GRAZE.points;
          events |= EVENT_GRAZE;
        }
      } else {
        if (!circleHit(item.x, item.y, item.radius, player.x, player.y, player.radius)) continue;
        item.active = false;
        if (item.kind === KIND_SHIELD) player.shield = SHIELD_SECONDS;
        else player.slowmo = SLOWMO_SECONDS;
        events |= EVENT_POWER;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
