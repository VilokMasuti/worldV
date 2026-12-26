// The sound of the page: a low tone that grows with the light, and the voice with its music.
// The tone is made here, so there is nothing to download for it.

const VOICE = { from: 12, to: 61.4 }; // seconds in the file: from the first word to the end of the last hit
// Hertz. Two of them are nearly the same, so the tone slowly swells by itself
const HUM = [55, 55.4, 82.5, 110.3];

export type Sound = ReturnType<typeof createSound>;

export function createSound() {
  const voice = new Audio("/krishna/voice.mp3");
  voice.preload = "none"; // the pictures come first
  let context: AudioContext | undefined;
  let all: GainNode;
  let hum: GainNode;
  let isMuted = false;
  let isSpeaking = false;
  let hasSpoken = false;
  let wasHeard = false;

  const isLoud = () => context?.state === "running" && !isMuted;
  const stop = () => {
    isSpeaking = false;
    voice.pause();
  };
  voice.ontimeupdate = () => {
    if (isSpeaking && voice.currentTime > VOICE.to) stop();
  };

  function prepare() {
    context = new AudioContext();
    all = context.createGain();
    hum = context.createGain();
    hum.gain.value = 0;
    const soft = context.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 260;
    for (const hertz of HUM) {
      const tone = context.createOscillator();
      tone.type = "triangle";
      tone.frequency.value = hertz;
      tone.connect(soft);
      tone.start();
    }
    soft.connect(hum).connect(all).connect(context.createDynamicsCompressor()).connect(context.destination);
    // An iPhone only lets a sound play later when it has played once inside of a touch. So it plays without a
    // sound for a moment.
    voice.muted = true;
    voice
      .play()
      .catch(() => {})
      .finally(() => {
        if (!isSpeaking) voice.pause();
        voice.muted = isMuted;
      });
  }

  return {
    load() {
      voice.preload = "auto";
    },
    // Browsers only allow sound after a click, a touch or a key. Returns false when it is still not allowed.
    async allow() {
      if (!context) prepare();
      await context!.resume();
      return context!.state === "running";
    },
    setMuted(value: boolean) {
      isMuted = voice.muted = value;
      if (context) all.gain.setTargetAtTime(value ? 0 : 1, context.currentTime, 0.12);
    },
    setHum(loudness: number) {
      if (context) hum.gain.setTargetAtTime(loudness * 0.07, context.currentTime, 0.15);
    },
    // It speaks once on every way around the circle.
    speak() {
      if (hasSpoken || !isLoud()) return;
      isSpeaking = hasSpoken = true;
      voice.muted = isMuted;
      voice.currentTime = VOICE.from;
      voice.play().catch((error: Error) => {
        if (error.name !== "AbortError") console.warn("The voice could not play.", error);
      });
    },
    hush() {
      hasSpoken = false;
      if (isSpeaking) stop();
    },
    // The picture stands still in a hidden tab, so the sound has to wait too.
    setHidden(isHidden: boolean) {
      if (isHidden) {
        wasHeard = isSpeaking;
        voice.pause();
        context?.suspend();
      } else {
        context?.resume();
        if (wasHeard && isSpeaking) voice.play().catch(stop);
      }
    },
    dispose() {
      stop();
      voice.removeAttribute("src");
      voice.load(); // stops the download
      context?.close();
    },
  };
}
