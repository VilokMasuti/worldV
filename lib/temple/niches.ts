import { STONE } from "./sizes.ts";

// The well: its radius, how many stones stand around it in a row of small and of large ones, and how high its one far point is
export const WELL = { radius: 5.2, small: 40, large: 20, top: 15 };
// The chakra behind his head: where its middle is and how large it is
export const SUN = { y: 0.86, z: 0.56, radius: 0.235 };
export const HIS_DEPTH = 0.75; // Krishna stands here, and every look goes past this point
// The avatars of the large row. Every second stone is one of the ten he is joined with, in the order of NAMES, so they stand round him like the hours of
// a clock. Between them the same ten stand again, each one far from its twin
export const LARGE_ROW = Array.from({ length: WELL.large }, (_, stone) => (stone >> 1) + (stone % 2 ? 5 : 0)).map((avatar) => avatar % 10);
export const TEN = Array.from({ length: 10 }, (_, avatar) => avatar * 2);
const LOW = ((2 * Math.PI * WELL.radius) / WELL.small) * (STONE.high / STONE.wide), TALL = ((2 * Math.PI * WELL.radius) / WELL.large) * (STONE.high / STONE.wide), REST = ((2 * Math.PI * WELL.radius) / WELL.large) * 0.3125;
const GROUP = 2 * LOW + REST + TALL, LEAN = GROUP / (2 * Math.PI * WELL.radius), SLOPE = Math.hypot(WELL.top, WELL.radius);

export type Well = { x: number; y: number; z: number }; // uWell in temple.ts: how far we look up, how far its middle is behind us, how high the rows begin
export type Point = { x: number; y: number; z: number };

// How far up the wall a stone of the large row stands. The row winds up like a conch and has no end, so every stone has one number. The same count as in carvingAt() in temple.ts
export const climbOf = (stone: number, well: Well, spin: number) => (2 * LOW + REST + TALL / 2 - well.z - LEAN * WELL.radius * (((stone - 1) / WELL.large) * 2 * Math.PI - spin)) / (1 + LEAN * LEAN);
// Which turn of the row stands at this height, as the number of its first stone
export const turnAt = (climb: number, well: Well, spin: number) => Math.round((climbOf(WELL.large / 2, well, spin) - climb) / (climbOf(0, well, spin) - climbOf(WELL.large, well, spin))) * WELL.large;
const angleOf = (stone: number, climb: number, spin: number) => ((stone - 1) / WELL.large) * 2 * Math.PI - spin + (LEAN * climb) / WELL.radius;

// How the rows have to turn and to rise so that the ring of the ten stands exactly as planned: its middle at the height `climb`, its first stone at `angle`.
// So on every visit the ten stand in the same places, none is cut, and no stream has to cross another avatar
export function settleTen(climb: number, angle: number, well: Well, spin: number) {
  const first = climb + (LEAN * WELL.radius * Math.PI) / (1 + LEAN * LEAN), way = angleOf(0, first, spin) - angle; // the first stone stands half a turn higher than the middle
  const turns = way - Math.round(way / (2 * Math.PI)) * 2 * Math.PI, turn = turnAt(climb, well, spin + turns);
  const rises = (climbOf(turn + WELL.large / 2, well, spin + turns) - climb) * (1 + LEAN * LEAN), last = turn + TEN[9], lastClimb = climbOf(last, { ...well, z: well.z + rises }, spin + turns);
  return { turn, turns, rises, last: { climb: lastClimb, angle: angleOf(last, lastClimb, spin + turns) } }; // last: where the tenth avatar stands
}

// The stones of the ten on this turn, always in the order of NAMES. With every turn the pictures move on by three, see carvingAt()
export const tenOn = (turn: number) => TEN.map((_, avatar) => TEN[(((avatar - 3 * (turn / WELL.large)) % 10) + 10) % 10] + turn);

// A place on the wall, in the space of the well: where it is, how large the stones are there, and which way is out of the wall, to the right and up
export type Place = { angle: number; climb: number };
export function onWall({ angle, climb }: Place) {
  const size = Math.exp(-climb / SLOPE), out = WELL.radius * size * 0.96, s = Math.sin(angle), c = Math.cos(angle), k = WELL.radius / WELL.top, long = Math.hypot(1, k);
  return {
    size, point: { x: s * out, y: WELL.top * (1 - size), z: -c * out },
    inward: { x: -s / long, y: -k / long, z: c / long }, across: { x: c, y: 0, z: s }, upward: { x: (-s * k) / long, y: 1 / long, z: (c * k) / long },
  };
}
export const placeOf = (stone: number, well: Well, spin: number): Place => { const climb = climbOf(stone, well, spin); return { climb, angle: angleOf(stone, climb, spin) }; };
// The same place in the space of the temple
export function avatarAt(place: Place, well: Well, eye: Point): Point {
  const { point } = onWall(place), across = point.x - eye.x, z = point.z - well.y, c = Math.cos(well.x), s = Math.sin(well.x);
  return { x: across + eye.x, y: point.y * c + z * s + eye.y, z: -point.y * s + z * c + eye.z };
}

// Our look at the temple: the place of our eye, how much it sees, and how far the picture is moved up. Everything on the screen is counted in screen heights from its middle
export type Look = { eye: Point; tan: { x: number; y: number }; shift: number };
export const toScreen = ({ eye, tan, shift }: Look, p: Point) => { const near = 1 / (eye.z - p.z); return { x: ((p.x - eye.x) * near + eye.x / (eye.z - HIS_DEPTH)) / tan.y / 2, y: ((p.y - eye.y) * near - shift) / tan.y / 2, near }; };
