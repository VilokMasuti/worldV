// The only sound of the page is the song. It begins when Krishna comes, opens completely with his eyes, and
// plays once in every round of the film.
import type { State } from "./timeline";

// Seconds in the song. After the high words people clap, and before that it has slowly gone
const SONG = { fades: 14, silent: 17.5 };

export type Sound = ReturnType<typeof createSound>;

// Whether the song begins now. Scrolling back and forth over the same place never starts it a second time:
// it has to be a new round, from his great eyes on.
export function createCue() {
  let hasPlayed = false;
  return ({ turn, krishna, colour }: State, direction: number, isReady: boolean) => {
    if (krishna === 0 && turn === 0) hasPlayed = false;
    // On his way home he has all his colours, so then it is too late to begin
    const isComing = krishna > 0 && colour < 1 && direction > 0;
    if (hasPlayed || !isComing || !isReady) return false;
    hasPlayed = true;
    return true;
  };
}

export function createSound() {
  const isCue = createCue();
  let context: AudioContext | undefined;
  let all: GainNode;
  let song: BiquadFilterNode;
  let loudness: GainNode;
  let melody: AudioBuffer | undefined;
  let playing: AudioBufferSourceNode | undefined;
  let isMuted = false;

  function prepare() {
    const made = (context = new AudioContext());
    all = new GainNode(made, { gain: isMuted ? 0 : 1 });
    song = new BiquadFilterNode(made, { type: "lowpass", frequency: 1600 });
    loudness = new GainNode(made, { gain: 0 });
    song.connect(loudness).connect(all).connect(made.destination);
  }

  function startSong(made: AudioContext, buffer: AudioBuffer) {
    playing?.stop(); // never two at once
    const source = (playing = new AudioBufferSourceNode(made, { buffer }));
    const fade = new GainNode(made, { gain: 0 });
    fade.gain.setTargetAtTime(1, made.currentTime, 0.12);
    fade.gain.setTargetAtTime(0, made.currentTime + SONG.fades, 0.9);
    source.connect(fade).connect(song);
    source.start();
    source.stop(made.currentTime + SONG.silent);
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
    // Called for every picture.
    follow(state: State, direction: number) {
      const isReady = context?.state === "running" && melody !== undefined;
      if (isCue(state, direction, isReady)) startSong(context!, melody!);
      if (!isReady) return;
      const { krishna, eyes } = state;
      const now = context!.currentTime;
      loudness.gain.setTargetAtTime(Math.min(1, krishna * 4) * (0.5 + 0.5 * eyes), now, 0.2);
      song.frequency.setTargetAtTime(1600 * 11 ** eyes, now, 0.2);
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
