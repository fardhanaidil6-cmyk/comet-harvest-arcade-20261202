// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Canvas-drawn sprites (no image files),
// a starfield sky, and a HUD that reads at a glance when shrunk: SCORE big
// at the top centre, WAVE at the top left, LIVES counted at the top right,
// and a game-over panel that shows the final score and the best.
import { BEST_KEY, COMBO, FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_METEOR, KIND_SHARD, KIND_SHIELD, KIND_SLOWMO } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 900, top: 150, line: 36, bottom: 76 };
const STAR_COUNT = 130;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const reachedLabel = cachedLabel('WAVE REACHED ');

  // The starfield is fixed for the life of the page: same stars every frame.
  const starRandom = createRandom(20261202);
  const stars = [];
  for (let index = 0; index < STAR_COUNT; index += 1) {
    stars.push({
      x: starRandom() * FIELD.width,
      y: starRandom() * FIELD.height,
      size: 1 + starRandom() * 2.2,
      phase: starRandom() * Math.PI * 2,
      speed: 0.6 + starRandom() * 1.8,
    });
  }
  const nebulas = [
    { x: 240, y: 170, r: 260, color: PALETTE.nebulaA },
    { x: 1050, y: 480, r: 300, color: PALETTE.nebulaB },
    { x: 980, y: 120, r: 180, color: PALETTE.nebulaA },
  ];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of nebulas) {
      const glow = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      glow.addColorStop(0, nebula.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = glow;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of stars) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(state.elapsed * star.speed + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = PALETTE.star;
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawShard(item, elapsed) {
    const pulse = 1 + 0.14 * Math.sin(elapsed * 5 + item.wobble);
    const r = item.radius * pulse;
    const glow = context.createRadialGradient(item.x, item.y, 0, item.x, item.y, r * 2.2);
    glow.addColorStop(0, 'rgba(255,209,102,0.55)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    context.fillStyle = glow;
    context.fillRect(item.x - r * 2.2, item.y - r * 2.2, r * 4.4, r * 4.4);
    // Four-point star: long spikes up/down/left/right, short spikes diagonal.
    context.save();
    context.translate(item.x, item.y);
    context.rotate(item.spin * 0.4);
    context.fillStyle = PALETTE.shard;
    context.beginPath();
    context.moveTo(0, -r * 1.5);
    context.quadraticCurveTo(r * 0.28, -r * 0.28, r * 1.5, 0);
    context.quadraticCurveTo(r * 0.28, r * 0.28, 0, r * 1.5);
    context.quadraticCurveTo(-r * 0.28, r * 0.28, -r * 1.5, 0);
    context.quadraticCurveTo(-r * 0.28, -r * 0.28, 0, -r * 1.5);
    context.fill();
    context.fillStyle = PALETTE.shardCore;
    context.beginPath();
    context.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawMeteor(item) {
    // A jagged rock: eight vertices whose radii wobble with the item's own phase.
    context.save();
    context.translate(item.x, item.y);
    context.rotate(item.spin);
    const glow = context.createRadialGradient(0, 0, 0, 0, 0, item.radius * 1.8);
    glow.addColorStop(0, 'rgba(255,107,74,0.35)');
    glow.addColorStop(1, 'rgba(255,107,74,0)');
    context.fillStyle = glow;
    context.fillRect(-item.radius * 1.8, -item.radius * 1.8, item.radius * 3.6, item.radius * 3.6);
    context.fillStyle = PALETTE.meteor;
    context.beginPath();
    for (let vertex = 0; vertex < 8; vertex += 1) {
      const angle = (vertex / 8) * Math.PI * 2;
      const wobble = 0.78 + 0.22 * Math.sin(item.wobble * 3 + vertex * 2.1);
      const px = Math.cos(angle) * item.radius * wobble;
      const py = Math.sin(angle) * item.radius * wobble;
      if (vertex === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.meteorDark;
    context.beginPath();
    context.arc(-item.radius * 0.3, -item.radius * 0.2, item.radius * 0.26, 0, Math.PI * 2);
    context.arc(item.radius * 0.35, item.radius * 0.3, item.radius * 0.18, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.meteorHot;
    context.beginPath();
    context.arc(item.radius * 0.1, -item.radius * 0.45, item.radius * 0.14, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawPowerup(item) {
    const r = item.radius;
    context.save();
    context.translate(item.x, item.y);
    const color = item.kind === KIND_SHIELD ? PALETTE.shield : PALETTE.slowmo;
    const glow = context.createRadialGradient(0, 0, 0, 0, 0, r * 2);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.globalAlpha = 0.4;
    context.fillStyle = glow;
    context.fillRect(-r * 2, -r * 2, r * 4, r * 4);
    context.globalAlpha = 1;
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, r, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = color;
    if (item.kind === KIND_SHIELD) {
      // A little shield: a rounded crest.
      context.beginPath();
      context.moveTo(0, -r * 0.55);
      context.quadraticCurveTo(r * 0.6, -r * 0.4, r * 0.5, r * 0.1);
      context.quadraticCurveTo(r * 0.3, r * 0.6, 0, r * 0.7);
      context.quadraticCurveTo(-r * 0.3, r * 0.6, -r * 0.5, r * 0.1);
      context.quadraticCurveTo(-r * 0.6, -r * 0.4, 0, -r * 0.55);
      context.fill();
    } else {
      // A clock face for slow-mo: rim, hands, tick.
      context.beginPath();
      context.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.backdrop;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -r * 0.35);
      context.moveTo(0, 0);
      context.lineTo(r * 0.28, 0);
      context.stroke();
    }
    context.restore();
  }

  function drawSkiff(player, elapsed) {
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
    const tilt = Math.max(-0.35, Math.min(0.35, player.vx * 0.0006));
    context.save();
    context.translate(player.x, player.y);
    context.rotate(tilt);
    const glow = context.createRadialGradient(0, 0, 0, 0, 0, 64);
    glow.addColorStop(0, 'rgba(255,233,168,0.5)');
    glow.addColorStop(1, 'rgba(255,233,168,0)');
    context.fillStyle = glow;
    context.fillRect(-64, -64, 128, 128);
    // Engine trail: a flickering comet tail below the hull.
    const flicker = 0.6 + 0.4 * Math.sin(elapsed * 22);
    context.fillStyle = `rgba(255,209,102,${0.55 * flicker})`;
    context.beginPath();
    context.moveTo(-7, 18);
    context.lineTo(0, 18 + 26 * flicker);
    context.lineTo(7, 18);
    context.closePath();
    context.fill();
    // Hull: a sleek harvest boat, bow up.
    context.fillStyle = PALETTE.skiffHull;
    context.beginPath();
    context.moveTo(0, -24);
    context.quadraticCurveTo(16, -6, 18, 10);
    context.quadraticCurveTo(12, 20, 0, 20);
    context.quadraticCurveTo(-12, 20, -18, 10);
    context.quadraticCurveTo(-16, -6, 0, -24);
    context.fill();
    // Sail: a pale triangle catching the starlight.
    context.fillStyle = PALETTE.skiffSail;
    context.beginPath();
    context.moveTo(0, -22);
    context.lineTo(11, 4);
    context.lineTo(-11, 4);
    context.closePath();
    context.fill();
    // Mast light.
    context.fillStyle = PALETTE.shardCore;
    context.beginPath();
    context.arc(0, -24, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Shield ring, drawn unrotated around the skiff.
    if (player.shield > 0) {
      context.save();
      context.translate(player.x, player.y);
      context.strokeStyle = PALETTE.shield;
      context.globalAlpha = 0.65 + 0.35 * Math.sin(elapsed * 6);
      context.lineWidth = 3;
      context.beginPath();
      context.arc(0, 0, 38, 0, Math.PI * 2);
      context.stroke();
      context.restore();
      context.globalAlpha = 1;
    }
  }

  function drawItems(state) {
    for (const item of state.items) {
      if (!item.active) continue;
      if (item.kind === KIND_SHARD) drawShard(item, state.elapsed);
      else if (item.kind === KIND_METEOR) drawMeteor(item);
      else drawPowerup(item);
    }
    drawSkiff(state.player, state.elapsed);
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // SCORE big at the top centre; WAVE at the top left; LIVES at the top right.
    text(waveLabel(state.wave), 24, 18, 26, PALETTE.text, 'left', true);
    text(scoreLabel(state.score), FIELD.width / 2, 12, 36, PALETTE.text, 'center', true);
    const livesText = 'LIVES ';
    context.font = `700 26px ${FONT}`;
    const livesWidth = context.measureText(livesText).width;
    const iconSize = 20;
    const iconGap = 8;
    const blockWidth = livesWidth + LIVES * (iconSize + iconGap) - iconGap;
    const startX = FIELD.width - 24 - blockWidth;
    text(livesText, startX, 18, 26, PALETTE.text, 'left', true);
    for (let life = 0; life < LIVES; life += 1) {
      const x = startX + livesWidth + life * (iconSize + iconGap);
      const y = 22;
      context.fillStyle = life < state.lives ? PALETTE.skiffHull : 'rgba(154,165,199,0.35)';
      context.beginPath();
      context.moveTo(x + iconSize / 2, y);
      context.lineTo(x + iconSize, y + iconSize);
      context.lineTo(x, y + iconSize);
      context.closePath();
      context.fill();
    }
    // Combo meter under the score: the risk-reward heart of the game.
    if (state.combo > 1) {
      const barWidth = 120;
      const barX = FIELD.width / 2 - barWidth / 2;
      const barY = 56;
      text(`COMBO x${state.combo}`, FIELD.width / 2, barY, 20, PALETTE.gold, 'center', true);
      context.fillStyle = 'rgba(154,165,199,0.35)';
      context.fillRect(barX, barY + 24, barWidth, 6);
      context.fillStyle = PALETTE.gold;
      context.fillRect(barX, barY + 24, barWidth * Math.max(0, state.comboTimer / COMBO.window), 6);
    }
    // Active power-up timers under the wave readout.
    let timerY = 52;
    if (state.player.shield > 0) {
      text(`SHIELD ${Math.ceil(state.player.shield)}s`, 24, timerY, 20, PALETTE.shield, 'left', true);
      timerY += 26;
    }
    if (state.player.slowmo > 0) {
      text(`SLOW-MO ${Math.ceil(state.player.slowmo)}s`, 24, timerY, 20, PALETTE.slowmo, 'left', true);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.gold, 'center', true);
  }

  const TITLE_LINES = [
    'Catch the gold star shards. Dodge the red-hot meteors.',
    'Chain catches to raise your COMBO — up to x5. Skim a meteor for a GRAZE bonus.',
    'Shield blocks one hit. The clock slows the sky. Three lives, no mercy.',
    'Steer with arrows / WASD or the mouse. P pauses. R restarts instantly.',
    '',
  ];
  const PAUSED_LINES = ['The meteors will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the sky, the things in it, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake on a hit: a small random offset while the shake timer runs.
    const shake = state.shake > 0 ? 6 * (state.shake / 0.3) : 0;
    const shakeX = shake === 0 ? 0 : (Math.random() - 0.5) * shake * 2;
    const shakeY = shake === 0 ? 0 : (Math.random() - 0.5) * shake * 2;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawBackground(state);
    drawItems(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('COMET HARVEST', TITLE_LINES, 'Press Space or click to launch');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('PAUSED', PAUSED_LINES, 'Press P to keep sailing');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = reachedLabel(state.wave);
      drawPanel('GAME OVER', OVER_LINES, 'Press R or click to harvest again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

// Re-exported so a test can find where the best score lives.
export { BEST_KEY };
