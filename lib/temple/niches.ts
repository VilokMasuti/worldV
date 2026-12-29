import { STONE } from "./sizes.ts";

// The well: its radius, how many stones stand around it in a row of small and of large ones, and how high its one far point is
export const WELL = { radius: 5.2, small: 40, large: 20, top: 15 };
// The chakra behind his head: where its middle is and how large it is
export const SUN = { y: 0.86, z: 0.56, radius: 0.235 };
// The avatars of the large row. Every second stone is one of the ten he is joined with, in the order of NAMES, so they stand round him like the hours of
// a clock. Between them the same ten stand again, each one far from its twin
export const LARGE_ROW = Array.from({ length: WELL.large }, (_, stone) => (stone >> 1) + (stone % 2 ? 5 : 0)).map((avatar) => avatar % 10);
export const TEN = Array.from({ length: 10 }, (_, avatar) => avatar * 2);
const LOW = ((2 * Math.PI * WELL.radius) / WELL.small) * (STONE.high / STONE.wide), TALL = ((2 * Math.PI * WELL.radius) / WELL.large) * (STONE.high / STONE.wide), REST = ((2 * Math.PI * WELL.radius) / WELL.large) * 0.3125;
const GROUP = 2 * LOW + REST + TALL, LEAN = GROUP / (2 * Math.PI * WELL.radius), SLOPE = Math.hypot(WELL.top, WELL.radius);

type Well = { x: number; y: number; z: number }; // uWell in temple.ts: how far we look up, how far its middle is behind us, how high the rows begin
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
  return { turn, turns, rises: (climbOf(turn + WELL.large / 2, well, spin + turns) - climb) * (1 + LEAN * LEAN) };
}

// The stones of the ten on this turn, always in the order of NAMES. With every turn the pictures move on by three, see carvingAt()
export const tenOn = (turn: number) => TEN.map((_, avatar) => TEN[(((avatar - 3 * (turn / WELL.large)) % 10) + 10) % 10] + turn);

// A place on a stone of the large row, in the space of the temple. x and y are shares of the stone, from its left and from its foot. Without them it is the heart of the avatar
export function avatarAt(stone: number, well: Well, spin: number, eye: Point, x = 0.5, y = 0.5): Point {
  const climb = climbOf(stone, well, spin) + (y - 0.5) * TALL, angle = angleOf(stone + x - 0.5, climb, spin);
  const part = Math.exp(-climb / SLOPE), out = WELL.radius * part * 0.96, up = WELL.top * (1 - part);
  const across = Math.sin(angle) * out - eye.x, z = -Math.cos(angle) * out - well.y, c = Math.cos(well.x), s = Math.sin(well.x);
  return { x: across + eye.x, y: up * c + z * s + eye.y, z: -up * s + z * c + eye.z };
}

// Our look at the temple: the place of our eye, how much it sees, and how far the picture is moved up. Everything on the screen is counted in screen heights from its middle
export type Look = { eye: Point; tan: { x: number; y: number }; shift: number };
export const toScreen = ({ eye, tan, shift }: Look, p: Point) => { const near = 1 / (eye.z - p.z); return { x: ((p.x - eye.x) * near) / tan.y / 2, y: ((p.y - eye.y) * near - shift) / tan.y / 2, near }; };
export const toTemple = ({ eye, tan, shift }: Look, { x, y, near }: { x: number; y: number; near: number }): Point => ({ x: eye.x + (x * 2 * tan.y) / near, y: eye.y + (y * 2 * tan.y + shift) / near, z: eye.z - 1 / near });

// The pictures of the ten in the order of NAMES. shape: width by height, back: the place between the shoulder blades, from the left and from the top, both measured in the picture.
// grey: all ten come from one workshop, so this makes their dark and bright parts the same
export const FIGURES = [
  { shape: 0.580, back: [0.535, 0.285], grey: [0.86, 1.14] }, { shape: 0.690, back: [0.535, 0.335], grey: [0.94, 0.84] }, { shape: 0.591, back: [0.545, 0.345], grey: [1.02, 1.00] },
  { shape: 0.589, back: [0.420, 0.270], grey: [0.88, 0.72] }, { shape: 0.501, back: [0.490, 0.325], grey: [1.24, 1.28] }, { shape: 0.534, back: [0.610, 0.390], grey: [0.98, 0.94] },
  { shape: 0.521, back: [0.480, 0.385], grey: [1.10, 1.20] }, { shape: 0.518, back: [0.600, 0.385], grey: [1.18, 1.32] }, { shape: 0.542, back: [0.590, 0.375], grey: [0.86, 0.56] },
  { shape: 0.616, back: [0.450, 0.415], grey: [1.14, 1.26] },
];

// How one of them stands on the screen: his middle, his height, how far he leans, and how near he is (1 by his distance)
export type Stand = { x: number; y: number; high: number; lean: number; near: number };
const ROOM = { left: 0.06, right: 0.94, low: 0.17, high: 0.97 }; // the hollow of a stone, inside its frame

// In his stone. The stones at the top of the round wall stand on their heads, and nobody would know who is in them. So the gold one stands upright and leans only a little
// with his stone, as large as its frame allows
export function standsHome(stone: number, shape: number, well: Well, spin: number, look: Look): Stand {
  const at = (x: number, y: number) => toScreen(look, avatarAt(stone, well, spin, look.eye, x, y)), middleY = (ROOM.low + ROOM.high) / 2;
  const middle = at(0.5, middleY), foot = at(0.5, ROOM.low), head = at(0.5, ROOM.high), left = at(ROOM.left, middleY), right = at(ROOM.right, middleY);
  const tilt = Math.atan2(foot.x - head.x, head.y - foot.y), lean = 0.26 * Math.sin(2 * tilt), wide = Math.hypot(right.x - left.x, right.y - left.y), tall = Math.hypot(head.x - foot.x, head.y - foot.y);
  const c = Math.abs(Math.cos(tilt - lean)), s = Math.abs(Math.sin(tilt - lean));
  return { ...middle, high: Math.min(wide / (shape * c + s), tall / (shape * s + c)), lean };
}
// Out of his stone, round Krishna. All ten are equally large and equally far from each other, on an oval that leaves him free. Everything is counted in heights of Krishna,
// so on every screen they stay far away from us and close to him
export function standsRound(slot: number, look: Look): Stand {
  const feet = toScreen(look, { x: 0, y: 0, z: 0.75 }), head = toScreen(look, { x: 0, y: 1, z: 0.75 }), tall = head.y - feet.y, angle = ((slot * 36 - 18) * Math.PI) / 180;
  return { x: Math.cos(angle) * 0.45 * tall, y: (feet.y + head.y) / 2 + (0.045 + Math.sin(angle) * 0.69) * tall, high: 0.235 * tall, lean: 0, near: feet.near };
}
export function standsBetween(home: Stand, round: Stand, share: number): Stand {
  const mix = (what: keyof Stand) => home[what] + (round[what] - home[what]) * share;
  return { x: mix("x"), y: mix("y"), high: mix("high"), lean: mix("lean"), near: mix("near") };
}
export function backOf({ x, y, high, lean }: Stand, avatar: number) {
  const { shape, back } = FIGURES[avatar], toX = (back[0] - 0.5) * shape * high, toY = (0.5 - back[1]) * high, c = Math.cos(lean), s = Math.sin(lean);
  return { x: x + toX * c - toY * s, y: y + toX * s + toY * c };
}
