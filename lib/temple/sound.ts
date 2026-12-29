// The only sound of the page is the song. It begins when the ten come to him, and plays once on every way down.

// Seconds in the song. After the high words people clap, and before that it has slowly gone
const SONG = { fades: 14, silent: 17.5 };
const BEGINS = 0.44, IS_OVER = 0.71, IS_NEW = 0.1; // places of the scroll

export type Sound = ReturnType<typeof createSound>;

// Whether the song begins now. Scrolling back and forth over the same place never starts it a second time:
// the visitor has to go back up to his great eyes first.
export function createCue() {
  let hasPlayed = false;
  let before = 0;
  return (place: number, isReady: boolean) => {
    const isGoingDown = place > before;
    before = place;
    if (place < IS_NEW) hasPlayed = false;
    if (hasPlayed || !isReady || !isGoingDown || place < BEGINS || place > IS_OVER) return false;
    hasPlayed = true;
    return true;
  };
}

export function createSound() {
  const isCue = createCue();
  let context: AudioContext | undefined;
  let all: GainNode;
  let loudness: GainNode;
  let melody: AudioBuffer | undefined;
  let playing: AudioBufferSourceNode | undefined;
  let isMuted = false;
  let isGone = false;

  function prepare() {
    const made = (context = new AudioContext());
    all = new GainNode(made, { gain: isMuted ? 0 : 1 });
    loudness = new GainNode(made, { gain: 0 });
    loudness.connect(all).connect(made.destination);
  }

  function startSong(made: AudioContext, buffer: AudioBuffer) {
    playing?.stop(); // never two at once
    const source = (playing = new AudioBufferSourceNode(made, { buffer }));
    const fade = new GainNode(made, { gain: 0 });
    fade.gain.setTargetAtTime(1, made.currentTime, 0.12);
    fade.gain.setTargetAtTime(0, made.currentTime + SONG.fades, 0.9);
    source.connect(fade).connect(loudness);
    source.start();
    source.stop(made.currentTime + SONG.silent);
  }

  async function load(made: AudioContext) {
    const answer = await fetch("/krishna/brahma.mp3");
    if (!answer.ok) throw new Error(`brahma.mp3: ${answer.status}`);
    melody = await made.decodeAudioData(await answer.arrayBuffer());
  }

  return {
    // Browsers only allow sound after a click, a touch or a key. Returns false when it is still not allowed.
    async allow() {
      if (!context) {
        prepare();
        load(context!).catch((error) => isGone || console.warn("The song could not be loaded.", error)); // nobody pays for a song that may not play
      }
      await context!.resume();
      return context!.state === "running";
    },
    setMuted(value: boolean) {
      isMuted = value;
      if (context) all.gain.setTargetAtTime(value ? 0 : 1, context.currentTime, 0.12);
    },
    // Called for every picture. In the white of the morning it is silent
    follow(place: number) {
      const isReady = context?.state === "running" && melody !== undefined;
      if (isCue(place, isReady)) startSong(context!, melody!);
      if (!isReady) return;
      const here = Math.min(1, Math.max(0, (place - 0.40) * 12)) * Math.min(1, Math.max(0, (0.95 - place) * 12));
      loudness.gain.setTargetAtTime(here, context!.currentTime, 0.2);
    },
    // The picture stands still in a hidden tab, so the sound has to wait too.
    setHidden(isHidden: boolean) {
      if (isHidden) context?.suspend().catch(() => {}); // the next touch allows it again, and the button says so
    },
    dispose() {
      isGone = true;
      context?.close();
    },
  };
}
