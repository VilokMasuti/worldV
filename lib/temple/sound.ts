// The only sound of the page is one song. It begins when the visitor comes into that part of the film, plays at its own pace,
// and fades when they leave it.
export type Sound = ReturnType<typeof createSound>;

export function createSound() {
  let context: AudioContext | undefined;
  let all: GainNode;
  let melody: AudioBuffer | undefined;
  let playing: { source: AudioBufferSourceNode; fade: GainNode } | undefined;
  let isMuted = false;
  let isGone = false;
  let wasInside = false;
  let wasSilent = false;

  function open() {
    const made = (context = new AudioContext());
    all = new GainNode(made, { gain: isMuted ? 0 : 1 });
    all.connect(made.destination);
  }

  function stopSong(made: AudioContext) {
    playing?.fade.gain.setTargetAtTime(0, made.currentTime, 0.5);
    playing?.source.stop(made.currentTime + 3);
    playing = undefined;
  }
  const QUIET = 0.05; // how loud the song still is while the temple is black
  function startSong(made: AudioContext, buffer: AudioBuffer) {
    const source = new AudioBufferSourceNode(made, { buffer }), fade = new GainNode(made, { gain: 0 });
    fade.gain.setTargetAtTime(wasSilent ? QUIET : 1, made.currentTime, 0.35); // it swells while his eyes open
    source.connect(fade).connect(all);
    source.start();
    playing = { source, fade };
  }

  let file: Promise<ArrayBuffer> | undefined;
  async function fetchSong() {
    const answer = await fetch("/krishna/vishwarupa.m4a");
    if (!answer.ok) throw new Error(`vishwarupa.m4a: ${answer.status}`);
    return answer.arrayBuffer();
  }
  async function load(made: AudioContext) {
    const early = await file?.catch(() => undefined); // the early try may have failed, then this is the second one
    melody = await made.decodeAudioData(early ?? (await fetchSong()));
  }

  return {
    // Loads the song before it may play, so it is there at the first touch
    prepare() { file ??= fetchSong(); file.catch(() => {}); },
    // Browsers only allow sound after a click, a touch or a key. Returns false when it is still not allowed.
    async allow() {
      if (!context) {
        open();
        load(context!).catch((error) => isGone || console.warn("The song could not be loaded.", error));
      }
      await context!.resume();
      return context!.state === "running";
    },
    setMuted(value: boolean) {
      isMuted = value;
      if (context) all.gain.setTargetAtTime(value ? 0 : 1, context.currentTime, 0.12);
    },
    // Called for every picture. isInside: the visitor is in the part of the film that has the song. isSilent: the temple is black and holds its breath
    follow(isInside: boolean, isSilent: boolean) {
      if (isSilent !== wasSilent) {
        wasSilent = isSilent;
        if (context) playing?.fade.gain.setTargetAtTime(isSilent ? QUIET : 1, context.currentTime, isSilent ? 0.45 : 0.10); // it sinks, and it comes back with the light at once
      }
      if (isInside === wasInside || context?.state !== "running" || !melody) return;
      wasInside = isInside;
      if (isInside) startSong(context, melody); else stopSong(context);
    },
    // The song waits in a hidden tab. The next touch lets it go on, and the button says so
    setHidden(isHidden: boolean) {
      if (isHidden) context?.suspend().catch(() => {});
    },
    dispose() {
      isGone = true;
      context?.close();
    },
  };
}
