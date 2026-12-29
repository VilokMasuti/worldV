// He and his ten. Between the light behind him and each avatar in the wall of the temple runs one stream of golden light, wherever that avatar is.
// Every stream is made in the same way: many fine fibres of light rise out of the back of the avatar, gather, weave through each other and pour into
// him. Power runs through them into him and out of him again, like a breath.
import { SUN, toScreen, toTemple, type Look } from "./niches.ts";
import { smooth } from "./turns.ts";
export const PLANE = 0.75; // how deep he stands in the temple, the same as STATUE.z
export const HUB = { x: 0, y: SUN.y - 0.04, z: 0.62 }; // the heart of his chakra, a little in front of it
export const HANDS = [[-0.19, 0.535], [0.20, 0.54]]; // measured in his picture
export const BREATH = 5.2; // seconds: the power of the ten goes into him, his light swells, and it comes out again to all of them

// How much of its strength a visitor's hand has at this place of his plane. On his own hands it has none, or he would seem to hold the rope
export const gripAt = (x: number, y: number) => Math.min(...HANDS.map(([handX, handY]) => smooth(0.12, 0.30, Math.hypot(x - handX, y - handY))));

// One fibre of light. avatar: 0 for Matsya to 9 for Kalki. turn: where round the stream it runs, an angle. own: a number between 0 and 1 that makes it different
// from the others. side: which way it winds, and which way its light runs. The core is the soft light inside a stream
export type Fibre = { avatar: number; turn: number; own: number; side: 1 | -1; isCore: boolean };

// The cores come first, because the fibres are drawn over them
export function arrangeFibres(isSmall: boolean) {
  const around = isSmall ? 12 : 24, ten = Array.from({ length: 10 }, (_, avatar) => avatar);
  const cores = ten.map((avatar): Fibre => ({ avatar, turn: 0, own: (avatar * 0.37) % 1, side: 1, isCore: true }));
  return [...cores, ...ten.flatMap((avatar) => Array.from({ length: around }, (_, i): Fibre => ({ avatar, turn: i * 2.4 + avatar, own: (i * 0.618 + avatar * 0.37) % 1, side: i % 2 ? 1 : -1, isCore: false })))];
}

// Every stream is the same spiral, like an arm of a galaxy. Its middle is the heart of his chakra, behind his neck, and on the way in it always meets its radius under the
// same angle. So it has its shape wherever the avatar stands, and all ten together are one wheel
const SWEEP = -2.3, INNER = 0.03; // how far a stream goes round him, an angle (this way round the long ones from below meet nobody), and how near to the middle it ends, in screen heights
type Flat = { x: number; y: number };
export type Rope = { middle: Flat; angle: number; far: number; from: number; to: number }; // where the avatar is, seen from the middle, and how near the two ends are

// The stream of one avatar, from Krishna to the back of the statue
export function ropeOf(look: Look, back: Flat, near: number): Rope {
  const middle = toScreen(look, HUB);
  return { middle, angle: Math.atan2(back.y - middle.y, back.x - middle.x), far: Math.hypot(back.x - middle.x, back.y - middle.y), from: middle.near, to: near };
}
// One point of a stream, written into `out` from `k` on. along: 0 in him, 1 at the back of the avatar
export function hangAt(out: Float32Array, k: number, along: number, { middle, angle, far, from, to }: Rope, look: Look) {
  const radius = INNER * (far / INNER) ** along, turn = angle + SWEEP * (1 - along);
  const { x, y, z } = toTemple(look, { x: middle.x + Math.cos(turn) * radius, y: middle.y + Math.sin(turn) * radius, near: from + (to - from) * along }); out[k] = x; out[k + 1] = y; out[k + 2] = z;
}

// The breath of the streams. goesIn and comesOut: where the wave is on its way, or -1. swells: his light when it arrives in him. flares: the light of this avatar when it is back.
// Matsya is a little ahead of Kalki, so the waves arrive like a turning wheel
export function breathAt(time: number, avatar: number) {
  const share = (time / BREATH - avatar * 0.012 + 1) % 1, part = (from: number) => (share - from) / 0.40, soft = (t: number) => t * t * (3 - 2 * t);
  const bump = (at: number, wide: number) => { const away = Math.abs(share - at), near = Math.min(away, 1 - away) / wide; return Math.exp(-near * near); };
  const goes = part(0), comes = part(0.50);
  return { goesIn: goes < 1 ? 1 - soft(goes) : -1, comesOut: comes >= 0 && comes < 1 ? soft(comes) : -1, swells: bump(0.43, 0.09), flares: bump(0.90, 0.08) };
}
