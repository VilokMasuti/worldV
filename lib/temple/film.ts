// The film: at which place of the scroll (0 to 1) each thing has which value. Between two places it moves softly.
// God opens his eyes, the temple stands in his eye, its avatars become the universe, the ten come out of him and stand
// behind him, light falls on them from above, and at last his face is seen. They return into him, and then dust, leaves and the white of the next page.
type Track = [place: number, value: number][];

// This part plays by itself, the scroll only starts it (see scroll.ts)
export const PEAK = { from: 0.40, strikes: 0.44, stand: 0.60, light: 0.65, to: 0.70 };
// The peak begins when somebody comes from above and stops inside of it. Whoever jumps past it, or comes back from below, scrolls as usual
export const entersPeak = (before: number, now: number) => before < PEAK.from && now >= PEAK.from && now < PEAK.to;

// Before the film there is the name, only once. The first scroll sets it free, and then it goes by itself: its O lands between
// his brows, his tilak lights up from there, and he opens his eyes. Everything but `awake` is in seconds.
export const OPENING = { lands: 2.9, gone: 4.3, lit: 5, open: 8.4, awake: 0.07 };

// His great face before we go into his eye: how wide it is and how high it stands, in screen heights
export const FACE_HIGH = 0.46;
export const faceWideAt = (aspect: number) => (aspect < 0.8 ? aspect * 1.32 : Math.min(Math.max(1.25, aspect * 0.81), 1.47));

export const FILM = {
  // God: his eyes
  kindle: [[0, 0.95], [0.022, 1.15], [0.081, 0.9]], // the tilak lights his sleeping face
  lids: [[0.016, 0], [0.059, 1]],
  face: [[0.022, 0], [0.065, 0.8], [0.114, 0.85], [0.157, 0.5]],
  gaze: [[0.03, 0], [0.065, 1]],
  dive: [[0.11, 0], [0.203, 1]], // he looks at us for a moment first
  // The temple inside his eye
  run: [[0.13, 0.1], [0.198, 1.1]], // how far round the chakra has caught fire
  grow: [[0.108, 0.10], [0.211, 1], [0.293, 1], [0.368, 1.15], [0.42, 0.30], [0.595, 0.55], [0.665, 1.15], [0.73, 1.15], [0.816, 1.9], [0.897, 1.4]],
  wake: [[0.184, -7], [0.275, 6], [0.345, 22]], // so far from him the avatars are gold
  into: [[0.205, 9.5], [0.368, 6.8], [0.476, 8]], // how deep in the dome the light stands. It comes towards us
  flow: [[0.097, 0], [0.378, 2.6], [0.892, 9]], // the temple rises into him, in groups of rows
  wheel: [[0.345, 1], [0.395, 0], [0.79, 0], [0.85, 1]], // his chakra belongs to the temple. Behind the ten there is none
  // The universe
  night: [[0.315, 0], [0.41, 1], [0.768, 1], [0.86, 0]],
  spin: [[0.108, 0], [0.368, 1.8], [0.672, 9], [0.892, 12]],
  hush: [[0.337, 1], [0.396, 0], [0.825, 0], [0.875, 0.55]], // the galaxy steps back before the ten. Later the stone comes back first, and then its light
  // The Vishwarupa: the ten strike out of him in the dark, light falls from above, and at last it reaches his face
  comes: [[0.44, 0], [0.60, 1]],
  heaven: [[0.585, 0], [0.65, 1], [0.69, 0.72], [0.728, 0.72], [0.785, 0]], // the light from above. It steps back a little for his face
  looksUp: [[0.585, 0], [0.655, 1], [0.724, 1], [0.784, 0]], // we lift our eyes to the one behind them
  blessed: [[0.652, 0], [0.685, 1], [0.724, 1], [0.76, 0]], // the light on his face
  home: [[0.724, 0], [0.784, 1]], // the ten return into him
  // Dust, then warm white that grows out of the middle, and the leaves on it
  gone: [[0.773, 0], [0.784, 0.16], [0.865, 1]],
  drift: [[0.832, 0], [0.955, 0.9]],
  land: [[0.868, 0], [0.955, 1]], // the grains find their leaves
  dawn: [[0.835, 0], [0.88, 0.40], [0.918, 1]],
  leaf: [[0.895, 0], [0.95, 1]],
  plain: [[0.838, 0], [0.888, 1]],
} satisfies Record<string, Track>;
export type Moment = Record<keyof typeof FILM, number>;

const STEADY = new Set(["comes", "home", "gone", "dive", "dawn"]); // these keep an even pace, the scroll itself is soft enough

function valueAt(track: Track, place: number, isEven: boolean) {
  const next = track.findIndex(([from]) => place < from);
  if (next === 0) return track[0][1];
  if (next < 0) return track[track.length - 1][1];
  const [from, before] = track[next - 1];
  const [to, after] = track[next];
  const share = (place - from) / (to - from);
  return before + (after - before) * (isEven ? share : share * share * (3 - 2 * share));
}

export function momentAt(place: number) {
  return Object.fromEntries(
    Object.entries(FILM).map(([name, track]) => [name, valueAt(track as Track, place, STEADY.has(name))]),
  ) as Moment;
}
