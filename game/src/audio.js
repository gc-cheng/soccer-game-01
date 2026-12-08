// Small WebAudio sounds, all synthesized: a kick thump, a referee's
// whistle, and a crowd cheer that swells on a goal. Silent until the
// player first touches the game, and mutable with M.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    kick() {
      tone(140, 0.12, 'sine', 0.5);
      noise(0.08, 0.25, 900);
    },
    shot() {
      tone(220, 0.1, 'triangle', 0.4);
      noise(0.1, 0.3, 1400);
    },
    save() {
      tone(180, 0.15, 'square', 0.2);
    },
    goal() {
      noise(1.4, 0.5, 800);
      tone(523, 0.18, 'triangle', 0.35, 0);
      tone(659, 0.18, 'triangle', 0.35, 0.12);
      tone(784, 0.4, 'triangle', 0.4, 0.24);
    },
    whistle(long = false) {
      tone(2350, long ? 0.5 : 0.18, 'square', 0.16);
      tone(2350, long ? 0.5 : 0.18, 'square', 0.16, long ? 0.6 : 0.22);
      if (long) tone(2350, 0.5, 'square', 0.16, 1.2);
    },
  };
}
