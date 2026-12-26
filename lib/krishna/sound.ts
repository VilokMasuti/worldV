// The sound of the page. The song is a file. Everything else is made here, so there is nothing to download
// for it: a low tone, the air around the turning wheel, a bell for each of the ten, and one deep gong.
import type { State } from "./timeline";

// Hertz. Two of them are nearly the same, so the tone slowly swells by itself
const HUM = [55, 55.4, 82.5, 110.3];
const SA = 220; // Hertz. The first note, and all bells are tuned to it
// The parts of the tone of a temple bell, each with its loudness
const BELL = [
  [1, 1],
  [2.01, 0.55],
  [2.76, 0.32],
  [5.4, 0.12],
];
const GONG = [
  [1, 1],
  [1.48, 0.6],
  [2.09, 0.45],
  [3.4, 0.2],
];
// Two octaves of five notes, up from Matsya to Kalki. `air` is what moves with him, in Hertz: deep for the
// tortoise and the boar, sharp for the axe and the sword. `lasts` is in seconds.
const TEN = [
  { note: 1, air: 420, lasts: 3.6 }, // Matsya
  { note: 9 / 8, air: 140, lasts: 4.4 }, // Kurma
  { note: 5 / 4, air: 190, lasts: 4.0 }, // Varaha
  { note: 3 / 2, air: 310, lasts: 4.4 }, // Narasimha
  { note: 5 / 3, air: 900, lasts: 2.8 }, // Vamana
  { note: 2, air: 3200, lasts: 3.2 }, // Parashurama
  { note: 9 / 4, air: 2200, lasts: 3.6 }, // Rama
  { note: 5 / 2, air: 520, lasts: 3.6 }, // Balarama
  { note: 3, air: 1300, lasts: 4.4 }, // Krishna
  { note: 10 / 3, air: 4200, lasts: 5.0 }, // Kalki
];
const COMES_OUT = 0.1; // the part of a turn after which he can be seen, and his bell rings
// When his eyes open later than this into the song, it begins again, so it never ends too early. In seconds
const TOO_LATE = 8;

export const bellAt = (turn: number) => (turn < 10 ? Math.max(-1, Math.floor(turn - COMES_OUT)) : -1);

export type Sound = ReturnType<typeof createSound>;

export function createSound() {
  let context: AudioContext | undefined;
  let all: GainNode;
  let hum: GainNode;
  let air: GainNode;
  let airTone: BiquadFilterNode;
  let temple: ConvolverNode;
  let song: BiquadFilterNode;
  let songLoudness: GainNode;
  let noise: AudioBuffer;
  let melody: AudioBuffer | undefined;
  let playing: { source: AudioBufferSourceNode; gain: GainNode; began: number } | undefined;
  let hasPlayed = false;
  let hasRisen = false;
  let isMuted = false;
  let lastBell = -1;
  let lastBlow = 0;
  let lastTurned = 0;

  function prepare() {
    const made = (context = new AudioContext());
    const createGain = (value: number) => new GainNode(made, { gain: value });
    all = createGain(isMuted ? 0 : 1);
    all.connect(made.createDynamicsCompressor()).connect(made.destination);

    noise = made.createBuffer(2, made.sampleRate * 3, made.sampleRate);
    const echo = made.createBuffer(2, noise.length, made.sampleRate);
    for (let side = 0; side < 2; side++) {
      const hiss = noise.getChannelData(side);
      const fading = echo.getChannelData(side);
      for (let i = 0; i < hiss.length; i++) {
        hiss[i] = Math.random() * 2 - 1;
        fading[i] = hiss[i] * (1 - i / hiss.length) ** 3;
      }
    }
    temple = new ConvolverNode(made, { buffer: echo }); // the room in which the bells hang
    temple.connect(createGain(0.5)).connect(all);

    hum = createGain(0);
    const soft = new BiquadFilterNode(made, { type: "lowpass", frequency: 260 });
    for (const hertz of HUM) {
      const tone = new OscillatorNode(made, { type: "triangle", frequency: hertz });
      tone.connect(soft);
      tone.start();
    }
    soft.connect(hum).connect(all);

    air = createGain(0);
    airTone = new BiquadFilterNode(made, { type: "bandpass", frequency: 300, Q: 2.5 });
    const wind = new AudioBufferSourceNode(made, { buffer: noise, loop: true });
    wind.connect(airTone).connect(air).connect(all);
    wind.start();

    song = new BiquadFilterNode(made, { type: "lowpass", frequency: 900 });
    songLoudness = createGain(0);
    song.connect(songLoudness).connect(all);
  }

  // Metal that is struck once.
  function strike(made: AudioContext, hertz: number, parts: number[][], lasts: number, loudness: number) {
    const now = made.currentTime;
    for (const [times, share] of parts) {
      const tone = new OscillatorNode(made, { frequency: hertz * times });
      const gain = new GainNode(made, { gain: 0 });
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(loudness * share, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + lasts / Math.sqrt(times));
      tone.connect(gain);
      gain.connect(all);
      gain.connect(temple);
      tone.start(now);
      tone.stop(now + lasts);
    }
  }

  // Air that something large moves: it swells and goes.
  function rush(made: AudioContext, hertz: number, lasts: number) {
    const now = made.currentTime;
    const source = new AudioBufferSourceNode(made, { buffer: noise });
    const tone = new BiquadFilterNode(made, { type: "bandpass", frequency: hertz * 0.6, Q: 1.4 });
    const gain = new GainNode(made, { gain: 0 });
    tone.frequency.linearRampToValueAtTime(hertz * 1.3, now + lasts);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.09, now + lasts * 0.35);
    gain.gain.linearRampToValueAtTime(0, now + lasts);
    source.connect(tone).connect(gain).connect(temple);
    gain.connect(all);
    source.start(now, Math.random());
    source.stop(now + lasts);
  }

  function stopSong(made: AudioContext) {
    if (!playing) return;
    playing.gain.gain.setTargetAtTime(0, made.currentTime, 0.25);
    playing.source.stop(made.currentTime + 1.5);
    playing = undefined;
  }

  function startSong(made: AudioContext, buffer: AudioBuffer) {
    stopSong(made);
    // It goes around until his eyes open, however long the visitor waits there
    const source = new AudioBufferSourceNode(made, { buffer, loop: true });
    const gain = new GainNode(made, { gain: 0 });
    gain.gain.setTargetAtTime(1, made.currentTime, 0.3);
    source.connect(gain).connect(song);
    source.start();
    playing = { source, gain, began: made.currentTime };
  }

  // The song begins quietly and from far away when Krishna comes, and rises when he opens his eyes.
  function sing(made: AudioContext, { krishna, eyes }: State, direction: number) {
    if (krishna === 0) {
      stopSong(made);
      hasPlayed = hasRisen = false;
      return;
    }
    if (!hasPlayed && melody && direction > 0) {
      hasPlayed = true;
      startSong(made, melody);
    }
    if (playing && melody && !hasRisen && eyes > 0.05 && direction > 0) {
      hasRisen = true;
      if (made.currentTime - playing.began > TOO_LATE) startSong(made, melody);
      playing.source.loop = false;
    }
    songLoudness.gain.setTargetAtTime(krishna * (0.3 + 0.7 * eyes), made.currentTime, 0.2);
    song.frequency.setTargetAtTime(900 * 20 ** eyes, made.currentTime, 0.2);
  }

  return {
    async load() {
      const answer = await fetch("/krishna/brahma.mp3");
      if (!answer.ok) throw new Error(`brahma.mp3: ${answer.status}`);
      // This one can read a file before the visitor has allowed any sound
      melody = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await answer.arrayBuffer());
    },
    // Browsers only allow sound after a click, a touch or a key. Returns false when it is still not allowed.
    async allow() {
      if (!context) prepare();
      await context!.resume();
      return context!.state === "running";
    },
    setMuted(value: boolean) {
      isMuted = value;
      if (context) all.gain.setTargetAtTime(value ? 0 : 1, context.currentTime, 0.12);
    },
    // Called for every picture. `seconds` is the time since the last one.
    follow(state: State, direction: number, seconds: number) {
      const bell = bellAt(state.turn);
      const hasNewBell = bell !== lastBell && bell >= 0;
      const isStruck = lastBlow === 0 && state.blow > 0 && direction > 0;
      const speed = seconds > 0 ? Math.abs(state.turned - lastTurned) / seconds : 0;
      lastBell = bell;
      lastBlow = state.blow;
      lastTurned = state.turned;
      if (context?.state !== "running") return;

      const now = context.currentTime;
      const fast = Math.min(1, speed / 4);
      // Every spoke that comes by moves the air once
      const spokes = 0.75 + 0.25 * Math.sin(state.turned * 16);
      hum.gain.setTargetAtTime(state.hum * 0.07, now, 0.15);
      air.gain.setTargetAtTime(state.wheel * (0.02 * state.spin + 0.2 * fast * spokes), now, 0.08);
      airTone.frequency.setTargetAtTime(260 + 900 * fast, now, 0.12);
      if (hasNewBell) {
        const { note, air: hertz, lasts } = TEN[bell];
        strike(context, SA * note, BELL, lasts, 0.13);
        rush(context, hertz, lasts * 0.5);
      }
      if (isStruck) {
        strike(context, SA / 4, GONG, 7, 0.4);
        rush(context, 160, 3);
      }
      sing(context, state, direction);
    },
    // The picture stands still in a hidden tab, so the sound has to wait too.
    setHidden(isHidden: boolean) {
      if (isHidden) context?.suspend();
      else context?.resume();
    },
    dispose() {
      context?.close();
    },
  };
}
