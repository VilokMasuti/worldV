// The film: at which place of the scroll each thing has which value. Between two places it moves softly.
// God opens his eyes, and the temple with him in it stands in both of them. We go in through one. There his ten avatars
// turn to gold in the wall and join him with their light, and nobody leaves his stone. Then the whole wall is golden. We come back out of the same eye. He closes both,
// and while they close it becomes day: a white wall in the sun, two maples that open their leaves, and his sleeping face, white in the white wall, with the gold of his nama.
type Track = [place: number, value: number, ease?: keyof typeof EASES][];
// How a value travels to its next point. What arrives is quick at first and settles ("out"), what leaves hesitates and then goes ("in"), and what moves from
// one place to another does both ("inOut"). All three are cubic. Without a word here it is a soft S, and the names in STEADY keep the even pace of the scroll
const EASES = { in: (t: number) => t ** 3, out: (t: number) => 1 - (1 - t) ** 3, inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) };

// How long the film is, in hundredths of a screen. All places below are counted in them, so a new scene never changes the pace of the others
export const LONG = 1700;
// The song begins in the moment his eyes begin to open, and is over when he has closed them
export const SONG = { from: 11 / LONG, to: 1252 / LONG };
// His words come when all ten are joined with him, and go before the last ropes do
const VERSE = { from: 844 / LONG, to: 944 / LONG };
export type Speech = "waits" | "said" | "heard";
export const speechAt = (place: number): Speech => (place < VERSE.from ? "waits" : place < VERSE.to ? "said" : "heard");
// He only speaks when all ten are joined with him, however fast the visitor was. Until then the page hears of an earlier place
export const heardAt = (place: number, isJoined: boolean) => (isJoined || place >= VERSE.to ? place : Math.min(place, VERSE.from - 0.00001));
// From here on the page is white
export const WHITE = 1276 / LONG;
// Which screen we are in, for everything that stands over the picture
export type Part = "name" | "opening" | "film" | "white";
export function partAt(position: number): Part {
  if (position < 0.01) return position < -0.01 ? "name" : "opening";
  return position < WHITE ? "film" : "white";
}
// The scroll is a tight wire with something heavy in water at its end: it answers the hand at once, a fast pull meets more resistance, and it glides
// on for a moment. It never swings over its goal, or the film would run backwards
export const WEIGHT = { mass: 1, stiffness: 170, damping: 34, water: 40 };

// Before the film there is the name, and the scroll moves it too, forwards and backwards: we go through its O, his tilak lights up behind it, and then
// the film begins. `lands` (the tilak begins to light up), `gone` (we are through) and `lit` are steps of this movement. `long` is how much way it needs, compared with the film
// (100 screen hundredths, see TempleFilm.module.css), and at `waits` the O stands large before us until the film is loaded.
const OPENING_LONG = 100 / LONG;
export const OPENING = { lands: 1.9, gone: 4.4, lit: 5, long: OPENING_LONG, waits: OPENING_LONG * (1.3 / 5 - 1) };
export function openingAt(position: number) {
  const left = OPENING.lit * Math.min(1, Math.max(0, position / OPENING.long + 1)), share = Math.max(0, (left - OPENING.lands) / (OPENING.lit - OPENING.lands));
  return { left, lit: share * share * (3 - 2 * share) }; // lit: his tilak
}

// His great face before we go into his eye: how wide it is and how high it stands, in screen heights
// x: which part of his picture is in the middle of the screen. On a phone both of his eyes are seen too, as large as the screen allows
export const faceAt = (aspect: number) => (aspect < 0.8 ? { wide: aspect * 1.32, x: 0.517, high: 0.46 } : { wide: Math.min(Math.max(1.25, aspect * 0.81), 1.47), x: 0.517, high: 0.46 });

const TRACKS = {
  // God: his eyes
  kindle: [[0, 0.95], [15, 1.15], [57, 0.9], [1172, 0.9], [1236, 1.15]], // the tilak lights his sleeping face
  lids: [[11, 0], [41, 1, "inOut"], [1168, 1], [1234, 0, "inOut"]],
  face: [[15, 0], [45, 0.8], [80, 0.85], [110, 0.5], [1049, 0.5], [1140, 0.95]], // the light on his skin that does not come from the tilak
  gaze: [[21, 0], [45, 1], [1168, 1], [1232, 0]],
  dive: [[62, 0], [74, 0.04], [148, 0.96], [160, 1], [1049, 1], [1063, 0.96], [1136, 0.04], [1150, 0]], // he looks at us for a moment first, and after the temple once more
  // The temple inside his eyes
  run: [[18, 0.1], [56, 1.1]], // how far round the chakra has caught fire: it lights up while his eyes open
  grow: [[18, 0.10], [60, 1], [110, 1], [150, 1.4], [191, 1.4], [227, 1.3], [256, 0.5], [268, 0.5], [346, 1.15], [994, 1.15], [1022, 0.9], [1049, 1.15]],
  wake: [[24, -7], [60, 11], [142, 11], [215, 22], [225, 22], [256, -7], [1006, -7], [1049, 22]], // so far from him the avatars are gold
  into: [[143, 9.5], [227, 6.8]], // how deep in the dome the light stands. It comes towards us
  swing: [[60, 1], [142, 1], [227, 0.45], [256, 0], [1022, 0], [1049, 0.45]], // how far the light wanders round him, so that the shadows of all the carvings wander too
  flow: [[68, 0], [248, 2.74], [280, 3.06], [1021, 3.07], [1049, 3.30], [1140, 4.68]], // the temple rises into him at the pace of the scroll. While he is joined with his ten it stands still
  spin: [[76, 0], [263, 1.84], [282, 1.94], [1006, 1.94], [1022, 2.02], [1140, 3.18]], // every ring turns at its own pace, until they lock
  dusk: [[225, 0], [256, 1], [824, 1], [848, 0.62], [1006, 0.62], [1049, 0]], // the temple holds its breath
  settle: [[225, 0], [263, 1], [1046, 1], [1140, 0]], // in the dark the wall moves a little, so that his ten are all round him when he reaches for them
  // The rings lock and stand still
  lock: [[256, 0], [276, 1], [1006, 1], [1028, 0]],
  rise: [[263, 0], [302, 1, "inOut"], [992, 1], [1036, 0, "inOut"]], // the camera of the ten, see CAMERAS in createFilm.ts
  view: [[840, 0], [874, 1]], // first we see all ten, then there is room for his words
  wires: [[266, 0], [830, 1]], // the ten join him and the wall turns golden, see turns.ts
  taken: [[916, 0], [1042, 1]], // their light goes home into him, pair after pair, as slowly as they came
  // The end, one thing after the other. His eyes are closed and the day finds him, painted in dark blue on a white wall
  day: [[1198, 0], [1292, 1]],
  // White spreads over him from all sides, as slowly as a tide takes the land, until all of him is white
  water: [[1312, 0], [1412, 1]],
  // Now that everything is white the gold of his nama rises, and when it stands it slowly begins to glow
  gold: [[1414, 0], [1468, 1, "out"]],
  shine: [[1458, 0], [1516, 1, "inOut"]],
  back: [[1482, 0], [1580, 1, "inOut"]], // his face goes to its place between the trees
  trees: [[1494, 0], [1598, 1, "out"]], // the two maples come in from the sides
  bloom: [[1532, 0], [1648, 1]], // and open their leaves
  leaves: [[1610, 0], [1652, 1]],
} satisfies Record<string, Track>;
export const FILM = Object.fromEntries(Object.entries(TRACKS).map(([name, track]) => [name, (track as Track).map(([place, value, ease]) => [place / LONG, value, ease])])) as unknown as Record<keyof typeof TRACKS, Track>;
export type Moment = Record<keyof typeof FILM, number>;

const STEADY = new Set(["dive", "flow", "spin", "wires", "taken", "day", "bloom"]); // these keep an even pace, the scroll itself is soft enough

function valueAt(track: Track, place: number, isEven: boolean) {
  const next = track.findIndex(([from]) => place < from);
  if (next === 0) return track[0][1];
  if (next < 0) return track[track.length - 1][1];
  const [from, before] = track[next - 1];
  const [to, after, ease] = track[next];
  const share = (place - from) / (to - from);
  return before + (after - before) * (ease ? EASES[ease](share) : isEven ? share : share * share * (3 - 2 * share));
}

export function momentAt(place: number) {
  return Object.fromEntries(
    Object.entries(FILM).map(([name, track]) => [name, valueAt(track as Track, place, STEADY.has(name))]),
  ) as Moment;
}
