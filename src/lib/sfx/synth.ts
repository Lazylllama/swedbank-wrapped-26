"use client";

/**
 * Tiny Web Audio synth: every sound is generated, no assets. The context is
 * created lazily on the first user gesture (browsers block audio before).
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let prefLoaded = false;
let noiseBuffer: AudioBuffer | null = null;

const listeners = new Set<(on: boolean) => void>();

export function isSoundOn() {
  if (!prefLoaded && typeof window !== "undefined") loadSoundPref();
  return enabled;
}

export function setSoundOn(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem("w26-sound", on ? "1" : "0");
  } catch {}
  if (master && ctx) master.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.02);
  listeners.forEach((l) => l(on));
}

export function onSoundChange(fn: (on: boolean) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function loadSoundPref() {
  prefLoaded = true;
  try {
    const v = localStorage.getItem("w26-sound");
    if (v !== null) enabled = v === "1";
  } catch {}
  return enabled;
}

/** Call from a user gesture handler. */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.55 : 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function ready() {
  return enabled && ctx && master && ctx.state === "running";
}

/** Filtered noise sweep for slide changes. */
export function whoosh(dir: 1 | -1 = 1) {
  if (!ready()) return;
  const c = ctx!;
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.4;
  f.frequency.setValueAtTime(dir > 0 ? 300 : 3200, t);
  f.frequency.exponentialRampToValueAtTime(dir > 0 ? 3600 : 260, t + 0.32);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
  src.connect(f).connect(g).connect(master!);
  src.start(t);
  src.stop(t + 0.4);
}

/** Punchy kick for word slams. */
export function hit(intensity = 1) {
  if (!ready()) return;
  const c = ctx!;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(150 + 40 * intensity, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
  const g = c.createGain();
  g.gain.setValueAtTime(0.9 * intensity, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.25);
  // click transient
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 2500;
  const g2 = c.createGain();
  g2.gain.setValueAtTime(0.25 * intensity, t);
  g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  src.connect(hp).connect(g2).connect(master!);
  src.start(t);
  src.stop(t + 0.04);
}

let lastTick = 0;
/** Short blip for counters, rate limited. */
export function tick(pitch = 1) {
  if (!ready()) return;
  const now = performance.now();
  if (now - lastTick < 45) return;
  lastTick = now;
  const c = ctx!;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "square";
  o.frequency.value = 1100 * pitch;
  const g = c.createGain();
  g.gain.setValueAtTime(0.06, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.035);
}

/** Pop for stickers and cards. */
export function pop() {
  if (!ready()) return;
  const c = ctx!;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "triangle";
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(980, t + 0.07);
  const g = c.createGain();
  g.gain.setValueAtTime(0.35, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.13);
}

/** Major-chord shimmer for the persona reveal. */
export function shimmer() {
  if (!ready()) return;
  const c = ctx!;
  const t = c.currentTime;
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const g = c.createGain();
    const s = t + i * 0.07;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.18, s + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 1.4);
    o.connect(g).connect(master!);
    o.start(s);
    o.stop(s + 1.5);
  });
}

/** Low drone riser for build-ups. */
export function riser(duration = 2) {
  if (!ready()) return;
  const c = ctx!;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(80, t);
  o.frequency.exponentialRampToValueAtTime(640, t + duration);
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(300, t);
  f.frequency.exponentialRampToValueAtTime(4000, t + duration);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + duration * 0.9);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(f).connect(g).connect(master!);
  o.start(t);
  o.stop(t + duration + 0.05);
}

export function haptic(pattern: number | number[] = 12) {
  if (!enabled) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}
