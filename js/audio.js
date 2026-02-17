/* ================================================================
   BACCARAT SURVIVAL — Audio Engine (Web Audio API synthesis)
   ================================================================ */

let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playSound(type) {
  if (!G || G.muted) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    switch (type) {
      case 'cardFlip': synthNoise(ctx, 0.04, 2500, 0.25); break;
      case 'chipClick': synthTone(ctx, 1200, 0.03, 'sine', 0.2); break;
      case 'win':       synthWin(ctx); break;
      case 'lose':      synthTone(ctx, 200, 0.3, 'sine', 0.15); break;
      case 'shuffle':   synthShuffle(ctx); break;
      case 'cashout':   synthCashout(ctx); break;
      case 'bust':      synthBust(ctx); break;
    }
  } catch (e) { /* ignore audio errors */ }
}

function synthNoise(ctx, dur, freq, vol) {
  const sz = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, sz, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < sz; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / sz);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'highpass';
  filt.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filt);
  filt.connect(gain);
  gain.connect(ctx.destination);
  src.start();
}

function synthTone(ctx, freq, dur, type, vol) {
  const osc = ctx.createOscillator();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

function synthWin(ctx) {
  synthTone(ctx, 523, 0.15, 'sine', 0.15);
  setTimeout(() => synthTone(ctx, 659, 0.15, 'sine', 0.15), 100);
  setTimeout(() => synthTone(ctx, 784, 0.25, 'sine', 0.18), 200);
}

function synthShuffle(ctx) {
  for (let i = 0; i < 6; i++) {
    setTimeout(() => synthNoise(ctx, 0.06, 1500, 0.12), i * 70);
  }
}

function synthCashout(ctx) {
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => synthTone(ctx, f, 0.12, 'sine', 0.15), i * 80);
  });
}

function synthBust(ctx) {
  synthTone(ctx, 150, 0.6, 'sawtooth', 0.15);
  setTimeout(() => synthTone(ctx, 100, 0.8, 'sine', 0.12), 200);
}
