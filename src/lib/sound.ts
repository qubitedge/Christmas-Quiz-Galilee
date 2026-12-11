"use client";
// All sounds are synthesised with the Web Audio API — no audio files to load.
// Jingle Bells melody: James Lord Pierpont, 1857 (public domain).

let ctx: AudioContext | null = null;
let fx: GainNode;
let musicBus: GainNode | null = null;
let loopTimer: ReturnType<typeof setTimeout> | null = null;
let enabled = false;
let ducked = false;
const MUSIC_VOL = 0.22, DUCK_VOL = 0.05, BEAT = 0.3;

function ac() {
  if (!ctx) {
    ctx = new AudioContext();
    fx = ctx.createGain();
    fx.gain.value = 0.6;
    fx.connect(ctx.destination);
  }
  return ctx;
}

/** A bell: a few inharmonic sine partials with a fast attack and long decay. */
function bell(out: AudioNode, freq: number, t: number, dur = 1, vol = 0.2) {
  const c = ac();
  for (const [mult, amp] of [[1, 1], [2, 0.4], [3.01, 0.18], [4.17, 0.1]]) {
    const o = c.createOscillator(), g = c.createGain(), d = dur / Math.sqrt(mult);
    o.frequency.value = freq * mult;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * amp, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + d + 0.05);
  }
}

/** Sleigh bells: a cluster of tiny band-passed noise bursts. */
let noise: AudioBuffer | null = null;
function sleigh(out: AudioNode, t: number, vol = 0.12) {
  const c = ac();
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate * 0.15, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  for (let i = 0; i < 4; i++) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    const st = t + i * 0.02 + Math.random() * 0.012;
    s.buffer = noise;
    f.type = "bandpass";
    f.frequency.value = 5500 + Math.random() * 4000;
    f.Q.value = 6;
    g.gain.setValueAtTime(vol, st);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 0.09);
    s.connect(f).connect(g).connect(out);
    s.start(st);
    s.stop(st + 0.12);
  }
}

const N: Record<string, number> = {
  F4: 349.23, A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98, C7: 2093,
};
const parse = (s: string) => s.trim().split(/\s+/).reduce<[string, number][]>(
  (acc, v, i, a) => (i % 2 ? acc : [...acc, [v, Number(a[i + 1])]]), []);
const LINE = "E5 1 E5 1 E5 2 E5 1 E5 1 E5 2 E5 1 G5 1 C5 1.5 D5 .5 E5 4";
const SONG = parse(`${LINE} F5 1 F5 1 F5 1.5 F5 .5 F5 1 E5 1 E5 1 E5 .5 E5 .5 E5 1 D5 1 D5 1 E5 1 D5 2 G5 2
  ${LINE} F5 1 F5 1 F5 1.5 F5 .5 F5 1 E5 1 E5 1 E5 .5 E5 .5 G5 1 G5 1 F5 1 D5 1 C5 4`);

function playMelody(out: AudioNode, notes: [string, number][], t0: number, beat: number, vol: number) {
  let t = t0;
  for (const [n, b] of notes) {
    bell(out, N[n], t, Math.min(1.6, b * beat * 2.5), vol);
    t += b * beat;
  }
  for (let i = 0; i * beat < t - t0; i++) sleigh(out, t0 + i * beat, i % 2 ? 0.04 : 0.07);
  return t;
}

function scheduleLoop(t0: number) {
  if (!musicBus) return;
  const end = playMelody(musicBus, SONG, t0, BEAT, 0.22);
  loopTimer = setTimeout(() => scheduleLoop(end + BEAT * 2), (end - ac().currentTime) * 1000);
}

function startMusic() {
  if (musicBus) return;
  const c = ac();
  musicBus = c.createGain();
  musicBus.gain.value = ducked ? DUCK_VOL : MUSIC_VOL;
  musicBus.connect(c.destination);
  scheduleLoop(c.currentTime + 0.1);
}

function stopMusic() {
  if (loopTimer) clearTimeout(loopTimer);
  loopTimer = null;
  const bus = musicBus;
  musicBus = null;
  if (!bus || !ctx) return;
  bus.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  setTimeout(() => bus.disconnect(), 600);
}

export function setSoundOn(on: boolean) {
  enabled = on;
  localStorage.setItem("quiz-sound", on ? "on" : "off");
  if (on) { ac().resume(); startMusic(); } else stopMusic();
}

/** Education themes are silent: stop everything without changing the saved Christmas preference. */
export function silence() {
  enabled = false;
  stopMusic();
}

/** Lower the music while a question is open so players can concentrate. */
export function duck(on: boolean) {
  ducked = on;
  if (musicBus && ctx) musicBus.gain.setTargetAtTime(on ? DUCK_VOL : MUSIC_VOL, ctx.currentTime, 0.3);
}

const play = (fn: (t: number) => void) => { if (enabled) fn(ac().currentTime + 0.02); };

export const sfx = {
  /** New question: a shake of sleigh bells and a rising chime. */
  jingle: () => play((t) => {
    for (let i = 0; i < 6; i++) sleigh(fx, t + i * 0.08, 0.14);
    ["G5", "B5", "D6"].forEach((n, i) => bell(fx, N[n], t + 0.1 + i * 0.09, 1.2, 0.18));
  }),
  correct: () => play((t) => {
    ["C6", "E6", "G6", "C7"].forEach((n, i) => bell(fx, N[n], t + i * 0.08, 1.4, 0.2));
    for (let i = 0; i < 4; i++) sleigh(fx, t + i * 0.07, 0.1);
  }),
  wrong: () => play((t) => {
    bell(fx, N.A4, t, 0.9, 0.16);
    bell(fx, N.F4, t + 0.22, 1.2, 0.16);
  }),
  tick: () => play((t) => bell(fx, 1760, t, 0.12, 0.06)),
  join: () => play((t) => bell(fx, N.E6, t, 0.8, 0.12)),
  fanfare: () => play((t) => { playMelody(fx, parse(LINE), t, 0.2, 0.24); }),
};
