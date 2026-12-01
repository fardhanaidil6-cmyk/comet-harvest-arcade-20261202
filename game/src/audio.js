// Synthesized sound only: short WebAudio bleeps, no audio files, no network.
// The context is created on the first user gesture (browsers block sound
// before one), and every effect is a few oscillators shaped by gain envelopes.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  /** Call from any user gesture so the browser lets sound play. */
  function unlock() {
    const audio = ensure();
    if (audio !== null && audio.state === 'suspended') audio.resume().catch(() => {});
  }

  function tone(frequency, duration, type, volume, when, slideTo) {
    const audio = ensure();
    if (audio === null || muted) return;
    const start = audio.currentTime + (when || 0);
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function thud() {
    const audio = ensure();
    if (audio === null || muted) return;
    const start = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(140, start);
    oscillator.frequency.exponentialRampToValueAtTime(38, start + 0.28);
    gain.gain.setValueAtTime(0.5, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.35);
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** A catch blip that climbs in pitch with the combo. */
    catch(combo) {
      const base = 520 + Math.min(combo, 5) * 90;
      tone(base, 0.12, 'sine', 0.22, 0, base * 1.5);
    },
    /** A soft tick for skimming a meteor. */
    graze() {
      tone(1900, 0.05, 'triangle', 0.12, 0, 2400);
    },
    /** A low thud for taking a hit. */
    hit() {
      thud();
      tone(220, 0.2, 'sawtooth', 0.14, 0, 70);
    },
    /** A bright arpeggio for a power-up. */
    power() {
      tone(660, 0.1, 'triangle', 0.2, 0);
      tone(880, 0.1, 'triangle', 0.2, 0.08);
      tone(1320, 0.16, 'triangle', 0.2, 0.16);
    },
    /** A chime when a new wave starts. */
    wave() {
      tone(784, 0.14, 'sine', 0.18, 0);
      tone(1046, 0.2, 'sine', 0.18, 0.1);
    },
    /** A descending line for game over. */
    gameOver() {
      tone(392, 0.22, 'triangle', 0.2, 0, 370);
      tone(311, 0.22, 'triangle', 0.2, 0.2, 294);
      tone(233, 0.4, 'triangle', 0.2, 0.4, 175);
    },
    /** A small rising blip when a shield blocks a meteor. */
    shieldBlock() {
      tone(1200, 0.1, 'square', 0.1, 0, 1800);
    },
  };
}
