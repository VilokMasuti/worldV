// The film: at which place of the scroll each thing has which value. Between two places it moves softly.
// God opens his eyes, and it is dark in them. We go in through one. There his ten avatars pass through the light of one lamp, carved in the wall,
// and each turns to gold. Then the chakra catches fire, he appears, it circles round him, and its fire runs up the winding wall. We come back out of the same eye. He closes both,
// and while they close it becomes day: a white wall in the sun, two maples that open their leaves, and his sleeping face, white in the white wall, with the gold of his nama.
type Track = [place: number, value: number, ease?: keyof typeof EASES][];
// How a value travels to its next point. What arrives is quick at first and settles ("out"), what leaves hesitates and then goes ("in"), and what moves from
// one place to another does both ("inOut"). All three are cubic. Without a word here it is a soft S, and the names in STEADY keep the even pace of the scroll
const EASES = { in: (t: number) => t ** 3, out: (t: number) => 1 - (1 - t) ** 3, inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) };

// How long the film is, in hundredths of a screen. All places below are counted in them, so a new scene never changes the pace of the others
export const LONG = 1820;
// The song begins in the moment his eyes begin to open, and is over when he has closed them
export const SONG = { from: 11 / LONG, to: 1372 / LONG };
// His words come when all ten are gold, and go before their light does
const VERSE = { from: 964 / LONG, to: 1064 / LONG };
export type Speech = "waits" | "said" | "heard";
export const speechAt = (place: number): Speech => (place < VERSE.from ? "waits" : place < VERSE.to ? "said" : "heard");
// Between the lamp and the great light the song is nearly silent, see darshan.ts
export const isSilentAt = (place: number) => place > 690 / LONG && place < 750 / LONG;
// He only speaks when all ten are gold, however fast the visitor was. Until then the page hears of an earlier place
export const heardAt = (place: number, isTold: boolean) => (isTold || place >= VERSE.to ? place : Math.min(place, VERSE.from - 0.00001));
// From here on the page is white
export const WHITE = 1396 / LONG;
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
  kindle: [[0, 0.95], [15, 1.15], [57, 0.9], [1292, 0.9], [1356, 1.15]], // the tilak lights his sleeping face
  lids: [[11, 0], [41, 1, "inOut"], [1288, 1], [1354, 0, "inOut"]],
  face: [[15, 0], [45, 0.8], [80, 0.85], [110, 0.5], [1169, 0.5], [1260, 0.95]], // the light on his skin that does not come from the tilak
  gaze: [[21, 0], [45, 1], [1288, 1], [1352, 0]],
  dive: [[62, 0], [74, 0.04], [148, 0.96], [160, 1], [1169, 1], [1183, 0.96], [1256, 0.04], [1270, 0]], // he looks at us for a moment first, and after the temple once more
  // The temple inside his eyes
  ember: [[18, 0], [56, 0.3], [95, 0.3], [140, 0]], // a low glow is all that is seen in his eyes. It goes out on the way in, so we come into the dark
  grow: [[18, 0.10], [60, 1], [150, 1], [190, 1.15], [1114, 1.15], [1142, 0.9], [1169, 1.15]],
  wake: [[24, -7], [60, 11], [142, 11], [165, -7], [1126, -7], [1169, 22]], // so far from him the avatars are gold
  into: [[100, 9.5], [170, 6.8]], // how deep in the dome the light stands. It comes towards us
  swing: [[60, 1], [142, 1], [170, 0], [1142, 0], [1169, 0.45]], // how far the light wanders round him, so that the shadows of all the carvings wander too
  flow: [[68, 0], [165, 1.48], [192, 1.64], [1141, 1.65], [1169, 1.88], [1260, 3.26]], // the temple rises into him at the pace of the scroll. While the lamp burns it stands still
  spin: [[76, 0], [168, 0.91], [190, 1], [1126, 1], [1142, 1.08], [1260, 2.24]], // every ring turns at its own pace, until they lock
  dusk: [[160, 0], [176, 1], [1126, 1], [1169, 0]], // the temple holds its breath
  settle: [[150, 0], [185, 1], [1166, 1], [1260, 0]], // in the dark the wall moves a little, so that each of the ten comes to the lamp
  // The rings lock and stand still
  lock: [[165, 0], [190, 1], [1126, 1], [1148, 0]],
  rise: [[150, 0], [192, 1, "inOut"], [1112, 1], [1156, 0, "inOut"]], // the camera of the ten, see CAMERAS in darshan.ts
  view: [[960, 0], [994, 1]], // first we see all ten, then there is room for his words
  ten: [[150, -1], [192, 0], [692, 10], [744, 11], [944, 15]], // the dark, the lamp, the silence, the chakra and the great fire, see darshan.ts. Each of the ten has half a screen
  taken: [[1036, 0], [1162, 1]], // the gold of the wall goes out
  // The end, one thing after the other. His eyes are closed and the day finds him, painted in dark blue on a white wall
  day: [[1318, 0], [1412, 1]],
  // White spreads over him from all sides, as slowly as a tide takes the land, until all of him is white
  water: [[1432, 0], [1532, 1]],
  // Now that everything is white the gold of his nama rises, and when it stands it slowly begins to glow
  gold: [[1534, 0], [1588, 1, "out"]],
  shine: [[1578, 0], [1636, 1, "inOut"]],
  back: [[1602, 0], [1700, 1, "inOut"]], // his face goes to its place between the trees
  trees: [[1614, 0], [1718, 1, "out"]], // the two maples come in from the sides
  bloom: [[1652, 0], [1768, 1]], // and open their leaves
  leaves: [[1730, 0], [1772, 1]],
} satisfies Record<string, Track>;
export const FILM = Object.fromEntries(Object.entries(TRACKS).map(([name, track]) => [name, (track as Track).map(([place, value, ease]) => [place / LONG, value, ease])])) as unknown as Record<keyof typeof TRACKS, Track>;
export type Moment = Record<keyof typeof FILM, number>;

const STEADY = new Set(["dive", "flow", "spin", "ten", "taken", "day", "bloom"]); // these keep an even pace, the scroll itself is soft enough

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
