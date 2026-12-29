// The film: at which place of the scroll each thing has which value. Between two places it moves softly.
// God opens his eyes, and the temple with him in it stands in both of them. We go in through one. There his ten avatars
// come out of the wall in gold, one after the other, join him with their light and go home. We come back out of the same eye. He closes both,
// and while they close it becomes day: a white wall in the sun, two maples that open their leaves, and his sleeping face in the light on it, with the gold of his nama.
type Track = [place: number, value: number, ease?: keyof typeof EASES][];
// How a value travels to its next point. What arrives is quick at first and settles ("out"), what leaves hesitates and then goes ("in"), and what moves from
// one place to another does both ("inOut"). All three are cubic. Without a word here it is a soft S, and the names in STEADY keep the even pace of the scroll
const EASES = { in: (t: number) => t ** 3, out: (t: number) => 1 - (1 - t) ** 3, inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) };

// How long the film is, in hundredths of a screen. All places below are counted in them, so a new scene never changes the pace of the others
export const LONG = 1596;
// The song begins in the moment his eyes begin to open, and is over when he has closed them
export const SONG = { from: 11 / LONG, to: 1068 / LONG };
// His words come when all ten are joined with him, and go before the last ropes do
const VERSE = { from: 660 / LONG, to: 770 / LONG };
export type Speech = "waits" | "said" | "heard";
export const speechAt = (place: number): Speech => (place < VERSE.from ? "waits" : place < VERSE.to ? "said" : "heard");
// He only speaks when the last of the ten is at home, however fast the visitor was. Until then the page hears of an earlier place
export const heardAt = (place: number, isHome: boolean) => (isHome || place >= VERSE.to ? place : Math.min(place, VERSE.from - 0.00001));
// From here on the page is white
export const WHITE = 1092 / LONG;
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
export const FACE_HIGH = 0.46;
export const faceWideAt = (aspect: number) => (aspect < 0.8 ? aspect * 1.32 : Math.min(Math.max(1.25, aspect * 0.81), 1.47));

const TRACKS = {
  // God: his eyes
  kindle: [[0, 0.95], [15, 1.15], [57, 0.9], [988, 0.9], [1052, 1.15]], // the tilak lights his sleeping face
  lids: [[11, 0], [41, 1, "inOut"], [984, 1], [1050, 0, "inOut"]],
  face: [[15, 0], [45, 0.8], [80, 0.85], [110, 0.5], [865, 0.5], [956, 0.95]], // the light on his skin that does not come from the tilak
  gaze: [[21, 0], [45, 1], [984, 1], [1048, 0]],
  dive: [[62, 0], [74, 0.04], [148, 0.96], [160, 1], [865, 1], [879, 0.96], [952, 0.04], [966, 0]], // he looks at us for a moment first, and after the temple once more
  // The temple inside his eyes
  run: [[18, 0.1], [56, 1.1]], // how far round the chakra has caught fire: it lights up while his eyes open
  grow: [[18, 0.10], [60, 1], [110, 1], [150, 1.4], [205, 1.4], [258, 1.3], [301, 0.5], [318, 0.5], [396, 1.15], [810, 1.15], [838, 0.9], [865, 1.15]],
  wake: [[24, -7], [60, 11], [142, 11], [241, 22], [256, 22], [301, -7], [822, -7], [865, 22]], // so far from him the avatars are gold
  into: [[143, 9.5], [258, 6.8]], // how deep in the dome the light stands. It comes towards us
  swing: [[60, 1], [142, 1], [258, 0.45], [301, 0], [838, 0], [865, 0.45]], // how far the light wanders round him, so that the shadows of all the carvings wander too
  flow: [[68, 0], [290, 3.38], [330, 3.70], [837, 3.71], [865, 3.94], [956, 5.32]], // the temple rises into him at the pace of the scroll. While he is joined with his ten it stands still
  spin: [[76, 0], [312, 2.32], [332, 2.42], [822, 2.42], [838, 2.50], [956, 3.66]], // every ring turns at its own pace, until they lock
  dusk: [[256, 0], [301, 1], [640, 1], [664, 0.62], [822, 0.62], [865, 0]], // the temple holds its breath
  settle: [[256, 0], [312, 1], [862, 1], [956, 0]], // in the dark the wall moves a little, so that his ten stand all round him when he reaches for them
  // The rings lock and stand still
  lock: [[301, 0], [326, 1], [822, 1], [844, 0]],
  rise: [[312, 0], [352, 1, "inOut"], [808, 1], [852, 0, "inOut"]], // the camera of the ten, see CAMERAS in createFilm.ts
  view: [[640, 0], [652, 1], [676, 2]], // first there is room for the large ones, then we see all ten, then there is room for his words
  wires: [[316, 0], [646, 1]], // the ten come out of the wall one after the other, see turns.ts
  taken: [[732, 0], [858, 1]], // their light goes home into him, pair after pair, as slowly as they came
  // The end, one thing after the other. His eyes are closed and the day finds him, painted in dark blue on a white wall
  day: [[1014, 0], [1108, 1]],
  // White spreads over him from all sides, as slowly as a tide takes the land, and it comes to rest on the ridge of his nose
  water: [[1128, 0], [1308, 1]],
  // Now that everything is white the gold of his nama rises, and when it stands it slowly begins to glow
  gold: [[1310, 0], [1364, 1, "out"]],
  shine: [[1354, 0], [1412, 1, "inOut"]],
  back: [[1378, 0], [1476, 1, "inOut"]], // his face goes to its place between the trees
  trees: [[1390, 0], [1494, 1, "out"]], // the two maples come in from the sides
  bloom: [[1428, 0], [1544, 1]], // and open their leaves
  leaves: [[1506, 0], [1548, 1]],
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
