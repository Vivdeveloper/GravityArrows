// Synthesizes the game's sound effects and music loop as small WAV files.
// Run with: node scripts/generate-sounds.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 22050;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const waves = {
  sine: (p) => Math.sin(2 * Math.PI * p),
  triangle: (p) => 1 - 4 * Math.abs(((p + 0.25) % 1) - 0.5),
  square: (p) => (p % 1 < 0.5 ? 0.6 : -0.6),
};

/** A note with a frequency sweep and a soft attack/decay envelope, mixed into `out`. */
function tone(out, { start = 0, dur, from, to = from, wave = 'sine', vol = 0.5, attack = 0.005 }) {
  const n = Math.floor(dur * RATE);
  const offset = Math.floor(start * RATE);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    phase += (from + (to - from) * t) / RATE;
    const env = Math.min(1, i / (attack * RATE)) * Math.pow(1 - t, 1.6);
    out[offset + i] = (out[offset + i] ?? 0) + waves[wave](phase) * vol * env;
  }
}

function noise(out, { start = 0, dur, vol = 0.3, lowpass = 0.2 }) {
  const n = Math.floor(dur * RATE);
  const offset = Math.floor(start * RATE);
  let last = 0;
  let seed = 7;
  for (let i = 0; i < n; i++) {
    seed = (seed * 16807) % 2147483647;
    const white = (seed / 2147483647) * 2 - 1;
    last += lowpass * (white - last);
    const t = i / n;
    out[offset + i] = (out[offset + i] ?? 0) + last * vol * Math.sin(Math.PI * t);
  }
}

function render(seconds, build) {
  const out = new Array(Math.ceil(seconds * RATE)).fill(0);
  build(out);
  return out;
}

const note = (name) => {
  const names = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const octave = Number(name.at(-1));
  return 440 * Math.pow(2, (names[name[0]] + (octave - 4) * 12) / 12);
};

const sounds = {
  tap: render(0.08, (o) => tone(o, { dur: 0.07, from: 900, to: 1200, vol: 0.35 })),
  move: render(0.1, (o) => tone(o, { dur: 0.09, from: 560, to: 420, wave: 'triangle', vol: 0.45 })),
  slide: render(0.3, (o) => {
    noise(o, { dur: 0.28, vol: 0.5, lowpass: 0.08 });
    tone(o, { dur: 0.28, from: 300, to: 700, wave: 'sine', vol: 0.2 });
  }),
  bump: render(0.14, (o) => tone(o, { dur: 0.13, from: 180, to: 110, wave: 'square', vol: 0.3 })),
  push: render(0.16, (o) => {
    noise(o, { dur: 0.15, vol: 0.6, lowpass: 0.05 });
    tone(o, { dur: 0.12, from: 140, to: 90, vol: 0.4 });
  }),
  star: render(0.4, (o) => {
    ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => tone(o, { start: i * 0.06, dur: 0.18, from: note(n), vol: 0.3 }));
  }),
  key: render(0.3, (o) => {
    tone(o, { dur: 0.12, from: note('A5'), vol: 0.35, wave: 'triangle' });
    tone(o, { start: 0.1, dur: 0.18, from: note('E6'), vol: 0.35, wave: 'triangle' });
  }),
  door: render(0.35, (o) => {
    tone(o, { dur: 0.3, from: 240, to: 150, wave: 'square', vol: 0.18 });
    noise(o, { dur: 0.3, vol: 0.25, lowpass: 0.1 });
  }),
  switch: render(0.2, (o) => {
    tone(o, { dur: 0.08, from: 420, wave: 'square', vol: 0.25 });
    tone(o, { start: 0.08, dur: 0.1, from: 640, wave: 'square', vol: 0.25 });
  }),
  teleport: render(0.42, (o) => {
    tone(o, { dur: 0.4, from: 300, to: 1600, vol: 0.3 });
    tone(o, { dur: 0.4, from: 450, to: 2400, wave: 'triangle', vol: 0.15 });
  }),
  win: render(1.1, (o) => {
    ['C5', 'E5', 'G5'].forEach((n, i) => tone(o, { start: i * 0.12, dur: 0.2, from: note(n), wave: 'triangle', vol: 0.4 }));
    ['C6', 'E5', 'G5'].forEach((n) => tone(o, { start: 0.36, dur: 0.7, from: note(n), wave: 'triangle', vol: 0.3 }));
  }),
  crack: render(0.3, (o) => {
    noise(o, { dur: 0.12, vol: 0.7, lowpass: 0.5 });
    noise(o, { start: 0.08, dur: 0.18, vol: 0.4, lowpass: 0.15 });
    tone(o, { dur: 0.2, from: 160, to: 70, wave: 'square', vol: 0.15 });
  }),
  boing: render(0.4, (o) => {
    tone(o, { dur: 0.38, from: 220, to: 880, wave: 'triangle', vol: 0.4 });
    tone(o, { start: 0.05, dur: 0.3, from: 330, to: 660, vol: 0.15 });
  }),
  zip: render(0.22, (o) => {
    tone(o, { dur: 0.2, from: 500, to: 1400, wave: 'square', vol: 0.15 });
    noise(o, { dur: 0.2, vol: 0.2, lowpass: 0.3 });
  }),
  oops: render(0.6, (o) => {
    ['G4', 'E4', 'C4'].forEach((n, i) => tone(o, { start: i * 0.15, dur: 0.22, from: note(n), wave: 'triangle', vol: 0.35 }));
  }),
};

// A cheerful 16-bar loop (C–G–Am–F) at 132 bpm.
const music = (() => {
  const beat = 60 / 132;
  const bars = 16;
  const chords = [
    ['C3', 'E4', 'G4'],
    ['G2', 'D4', 'B4'],
    ['A2', 'C4', 'E4'],
    ['F2', 'A3', 'C4'],
  ];
  const melody = [
    'E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'C5', 'D5',
    'D5', 'G5', 'B5', 'A5', 'G5', 'D5', 'B4', 'D5',
    'C5', 'E5', 'A5', 'G5', 'E5', 'C5', 'A4', 'C5',
    'F5', 'E5', 'D5', 'C5', 'A4', 'C5', 'D5', 'E5',
  ];
  return render(bars * 4 * beat, (o) => {
    for (let bar = 0; bar < bars; bar++) {
      const [bass, ...chord] = chords[bar % 4];
      const t = bar * 4 * beat;
      tone(o, { start: t, dur: beat * 1.8, from: note(bass), wave: 'triangle', vol: 0.22 });
      tone(o, { start: t + 2 * beat, dur: beat * 1.8, from: note(bass), wave: 'triangle', vol: 0.18 });
      for (let b = 0; b < 4; b++) {
        chord.forEach((n) => tone(o, { start: t + b * beat + beat / 2, dur: beat * 0.4, from: note(n), vol: 0.05 }));
      }
      if (bar >= 4) {
        for (let i = 0; i < 8; i++) {
          const n = melody[((bar - 4) % 4) * 8 + i];
          tone(o, { start: t + (i * beat) / 2, dur: beat * 0.45, from: note(n), wave: 'sine', vol: 0.16 });
        }
      }
    }
  });
})();

mkdirSync(OUT, { recursive: true });
// music.wav is compressed afterwards to keep the app small:
//   afconvert -f m4af -d aac -b 48000 assets/sounds/music.wav assets/sounds/music.m4a && rm assets/sounds/music.wav
for (const [name, samples] of Object.entries({ ...sounds, music })) {
  writeFileSync(join(OUT, `${name}.wav`), wav(samples));
  console.log(`wrote assets/sounds/${name}.wav`);
}
