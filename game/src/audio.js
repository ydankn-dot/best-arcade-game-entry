// NEON REEF — sound, synthesized live with WebAudio.
// One clear job: every bleep, pop and swell the game makes, built from
// oscillators and filtered noise. No audio files, no network, all original.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let padNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  // Called on the first real gesture so the browser allows sound.
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone({ freq = 440, freqEnd = null, type = 'sine', dur = 0.12, vol = 0.25, delay = 0 }) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise({ dur = 0.2, vol = 0.3, freq = 1200, delay = 0 }) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() {
      return muted;
    },
    shoot() {
      tone({ freq: 760, freqEnd: 320, type: 'square', dur: 0.07, vol: 0.08 });
    },
    pop(combo) {
      const base = 520 + Math.min(combo, 8) * 55;
      tone({ freq: base, freqEnd: base * 1.6, type: 'sine', dur: 0.1, vol: 0.22 });
    },
    enemyDown() {
      tone({ freq: 300, freqEnd: 90, type: 'triangle', dur: 0.16, vol: 0.2 });
      noise({ dur: 0.1, vol: 0.12, freq: 2400 });
    },
    hit() {
      noise({ dur: 0.28, vol: 0.35, freq: 700 });
      tone({ freq: 160, freqEnd: 55, type: 'sawtooth', dur: 0.3, vol: 0.25 });
    },
    dash() {
      noise({ dur: 0.16, vol: 0.16, freq: 3200 });
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((freq, i) =>
        tone({ freq, type: 'triangle', dur: 0.16, vol: 0.18, delay: i * 0.07 }),
      );
    },
    gameOver() {
      [392, 330, 262, 196].forEach((freq, i) =>
        tone({ freq, type: 'triangle', dur: 0.3, vol: 0.2, delay: i * 0.16 }),
      );
    },
    startPad() {
      if (!ensure() || muted || padNodes) return;
      try {
        const gain = ctx.createGain();
        gain.gain.value = 0.035;
        gain.connect(master);
        const oscA = ctx.createOscillator();
        oscA.type = 'sine';
        oscA.frequency.value = 110;
        const oscB = ctx.createOscillator();
        oscB.type = 'sine';
        oscB.frequency.value = 164.8;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.08;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 0.015;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);
        oscA.connect(gain);
        oscB.connect(gain);
        oscA.start();
        oscB.start();
        lfo.start();
        padNodes = { oscA, oscB, lfo, gain };
      } catch {
        padNodes = null;
      }
    },
  };
}
