import buzzerUrl from "../assets/sounds/Buzzer.wav";
// Last stretch of "CasinoWheel 6010_70_1.wav", fitted to the 5s wheel spin so its
// clicks slow down with the wheel and the last one lands as it stops.
import wheelUrl from "../assets/sounds/wheel-spin.m4a";

/**
 * Recorded sound effects (buzzer press, wheel spin).
 *
 * Uses Web Audio with preloaded buffers so sounds start without a delay. Browsers
 * keep audio locked until the user interacts with the page once.
 */
const SOUND_URLS = { buzzer: buzzerUrl, wheel: wheelUrl } as const;
export type SoundName = keyof typeof SOUND_URLS;

const FADE_OUT_SECONDS = 0.04; // avoids an audible pop when a sound is cut off

let context: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
const buffers = new Map<SoundName, Promise<AudioBuffer>>();

const getContext = (): AudioContext | null => {
  if (context) return context;
  try {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(context.destination);
  } catch (error) {
    console.warn("Sound effects unavailable:", error);
    context = null;
  }
  return context;
};

const loadBuffer = (ctx: AudioContext, name: SoundName): Promise<AudioBuffer> => {
  const existing = buffers.get(name);
  if (existing) return existing;
  const loading = fetch(SOUND_URLS[name])
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data));
  buffers.set(name, loading);
  // Allow a retry next time if the download failed.
  loading.catch(() => buffers.delete(name));
  return loading;
};

// Any tap/key unlocks audio, and wakes it up again if the phone suspended it.
const unlock = () => {
  const ctx = getContext();
  if (ctx && ctx.state !== "running") ctx.resume().catch(() => undefined);
};
["click", "touchend", "keydown"].forEach((event) =>
  document.addEventListener(event, unlock, { capture: true, passive: true }),
);

/** Download a sound ahead of time so it plays instantly. */
export const preloadSound = (name: SoundName) => {
  const ctx = getContext();
  if (ctx) loadBuffer(ctx, name).catch(() => undefined);
};

/**
 * Play a sound from the start. Returns a function that stops it (safe to call at any
 * time). If audio only becomes available later, it joins in at the right position
 * so it stays in step with what is on screen.
 */
export const playSound = (name: SoundName): (() => void) => {
  const ctx = getContext();
  if (!ctx || !master) return () => undefined;

  const output = master;
  const requestedAt = performance.now();
  let stopped = false;
  let source: AudioBufferSourceNode | null = null;
  let gain: GainNode | null = null;

  const ready = ctx.state === "running" ? Promise.resolve() : ctx.resume();
  Promise.all([loadBuffer(ctx, name), ready])
    .then(([buffer]) => {
      if (stopped) return;
      const late = (performance.now() - requestedAt) / 1000;
      const offset = late > 0.1 ? late : 0;
      if (offset >= buffer.duration) return;
      source = ctx.createBufferSource();
      gain = ctx.createGain();
      source.buffer = buffer;
      source.connect(gain).connect(output);
      source.start(0, offset);
    })
    .catch((error) => console.warn(`Couldn't play "${name}" sound:`, error));

  return () => {
    if (stopped) return;
    stopped = true;
    if (!source || !gain) return;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(1, now);
    gain.gain.linearRampToValueAtTime(0, now + FADE_OUT_SECONDS);
    source.stop(now + FADE_OUT_SECONDS);
  };
};

/** Mute/unmute all sound effects, including one that is already playing. */
export const setSoundEffectsMuted = (value: boolean) => {
  muted = value;
  if (master) master.gain.value = value ? 0 : 1;
};
