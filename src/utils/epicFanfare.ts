/*
 * A ~3.5 s "epic entrance" for the professor's page, synthesised with the Web
 * Audio API (no audio file): a timpani roll, a brass chord swelling up, then a
 * final hit with a cymbal crash. Browsers only allow sound after a user
 * gesture, so arriving by clicking a link plays it; a cold page load stays
 * silent. The visitor can mute it; the choice is remembered.
 */

const STORAGE_KEY = "rvl-epic-sound";
let lastPlayed = 0;

export function isFanfareMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "off";
  } catch {
    return false;
  }
}

export function setFanfareMuted(muted: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, muted ? "off" : "on");
  } catch {
    // Storage unavailable (private mode): the choice lasts this visit only.
  }
}

type Ctx = AudioContext;

function timpani(
  ctx: Ctx,
  out: AudioNode,
  at: number,
  strength: number,
  pitch = 62,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(pitch * 1.6, at);
  osc.frequency.exponentialRampToValueAtTime(pitch, at + 0.12);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(strength, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + 1.2);
}

function noise(ctx: Ctx, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(
    1,
    Math.floor(ctx.sampleRate * seconds),
    ctx.sampleRate,
  );
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function cymbal(ctx: Ctx, out: AudioNode, at: number): void {
  const source = ctx.createBufferSource();
  source.buffer = noise(ctx, 2.6);
  const filter = ctx.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 5000;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.35, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 2.5);
  source.connect(filter).connect(gain).connect(out);
  source.start(at);
}

/* A brassy chord: detuned saw waves through a filter that opens as it swells. */
function brass(
  ctx: Ctx,
  out: AudioNode,
  notes: number[],
  from: number,
  until: number,
  peak: number,
): void {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 2;
  filter.frequency.setValueAtTime(400, from);
  filter.frequency.exponentialRampToValueAtTime(3200, until - 0.3);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, from);
  gain.gain.exponentialRampToValueAtTime(peak, until - 0.4);
  gain.gain.setValueAtTime(peak, until - 0.4);
  gain.gain.exponentialRampToValueAtTime(0.0001, until);
  filter.connect(gain).connect(out);
  for (const frequency of notes) {
    for (const detune of [-8, 0, 8]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = frequency;
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start(from);
      osc.stop(until + 0.05);
    }
  }
}

export function playEpicFanfare(): void {
  if (isFanfareMuted()) return;
  // StrictMode mounts effects twice in development; don't play over itself.
  if (Date.now() - lastPlayed < 1500) return;
  const AudioContextClass =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextClass) return;
  lastPlayed = Date.now();

  const ctx = new AudioContextClass();
  void ctx.resume().catch(() => undefined);
  // Without a user gesture the browser keeps the context suspended: stay silent.
  const activation = (navigator as { userActivation?: { hasBeenActive: boolean } })
    .userActivation;
  if (ctx.state === "suspended" && activation && !activation.hasBeenActive) {
    void ctx.close();
    return;
  }

  const master = ctx.createGain();
  master.gain.value = 0.32;
  const compressor = ctx.createDynamicsCompressor();
  master.connect(compressor).connect(ctx.destination);

  const t0 = ctx.currentTime + 0.05;
  // Timpani roll, getting louder…
  for (let i = 0; i < 14; i += 1) timpani(ctx, master, t0 + i * 0.075, 0.15 + i * 0.03);
  // …the brass rises (C minor → C major)…
  brass(ctx, master, [65.41, 130.81, 155.56, 196.0], t0, t0 + 1.25, 0.12);
  brass(
    ctx,
    master,
    [65.41, 130.81, 196.0, 261.63, 329.63, 392.0],
    t0 + 1.2,
    t0 + 3.4,
    0.16,
  );
  // …and lands on a big hit with a crash.
  timpani(ctx, master, t0 + 1.2, 1.0, 55);
  timpani(ctx, master, t0 + 1.21, 0.8, 82);
  cymbal(ctx, master, t0 + 1.2);

  window.setTimeout(() => void ctx.close(), 4200);
}
