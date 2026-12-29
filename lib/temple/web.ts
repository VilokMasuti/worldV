// He and his ten. Between the light behind him and each avatar in the wall of the temple runs one stream of golden light, wherever that avatar is.
// Every stream is made in the same way: many fine fibres of light rise out of the back of the avatar, gather, weave through each other and pour into
// him. Power runs through them into him and out of him again, like a breath.
import { SUN, toScreen, toTemple, type Look, type Point } from "./niches.ts";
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

// Where the streams meet him, in his picture from the left and from the top: behind his hair, his neck and his shoulders. Never under his arms, his robe or his feet
const HAIR_L = [0.43, 0.185], CROWN = [0.475, 0.165], NECK_L = [0.42, 0.235], NECK_R = [0.54, 0.235], ARM_L = [0.36, 0.275], ARM_R = [0.60, 0.275];
// For each of the ten stones, from the first one on: where its stream meets him, and in which direction it leaves him and arrives, in degrees: 0 right, 90 down
const HOMES: [number[], number, number][] = [[NECK_R, -8, 40], [NECK_R, -42, -5], [CROWN, -84, -45], [HAIR_L, 236, 272], [NECK_L, 196, 232], [ARM_L, 172, 186], [ARM_L, 172, 128], [ARM_L, 170, 88], [ARM_R, 8, 120], [ARM_R, 2, 75]];
const onHim = ([u, v]: number[]): Point => ({ x: (u - 0.478) * 0.6548, y: (1 - v - 0.078) * 1.183, z: HUB.z });
type Flat = { x: number; y: number };
export type Rope = { points: [Flat, Flat, Flat, Flat]; from: number; to: number }; // four points of a curve on the screen, and how near its two ends are

// The stream of one avatar, from Krishna to the back of the statue. large: 1 while he stands beside Krishna, on the right (side 1) or on the left (-1)
export function ropeOf(look: Look, slot: number, large: number, side: number, isPhone: boolean, back: Flat, near: number): Rope {
  const curve = (at: number[], leaves: number, arrives: number) => {
    const from = toScreen(look, onHim(at)), long = Math.hypot(back.x - from.x, back.y - from.y) * 0.38, way = (turn: number) => ({ x: Math.cos((turn * Math.PI) / 180) * long, y: -Math.sin((turn * Math.PI) / 180) * long }), out = way(leaves), into = way(arrives);
    return [from, { x: from.x + out.x, y: from.y + out.y }, { x: back.x - into.x, y: back.y - into.y }, back];
  };
  const [at, leaves, arrives] = isPhone ? [side > 0 ? ARM_R : ARM_L, 12, 75] : [side > 0 ? NECK_R : NECK_L, -38, 26], turned = (turn: number) => (side > 0 ? turn : 180 - turn);
  const home = curve(...HOMES[slot]), beside = curve(at, turned(leaves), turned(arrives));
  return { points: home.map(({ x, y }, i) => ({ x: x + (beside[i].x - x) * large, y: y + (beside[i].y - y) * large })) as Rope["points"], from: toScreen(look, { x: 0, y: 0, z: HUB.z }).near, to: near };
}
// One point of a stream, written into `out` from `k` on. along: 0 in him, 1 at the back of the avatar
export function hangAt(out: Float32Array, k: number, along: number, { points: [a, b, c, d], from, to }: Rope, look: Look) {
  const u = 1 - along, mix = (what: "x" | "y") => a[what] * u ** 3 + 3 * b[what] * u * u * along + 3 * c[what] * u * along * along + d[what] * along ** 3;
  const { x, y, z } = toTemple(look, { x: mix("x"), y: mix("y"), near: from + (to - from) * along }); out[k] = x; out[k + 1] = y; out[k + 2] = z;
}

// The breath of the streams. goesIn and comesOut: where the wave is on its way, or -1. swells: his light when it arrives in him. flares: the light of this avatar when it is back.
// Matsya is a little ahead of Kalki, so the waves arrive like a turning wheel
export function breathAt(time: number, avatar: number) {
  const share = (time / BREATH - avatar * 0.012 + 1) % 1, part = (from: number) => (share - from) / 0.40, soft = (t: number) => t * t * (3 - 2 * t);
  const bump = (at: number, wide: number) => { const away = Math.abs(share - at), near = Math.min(away, 1 - away) / wide; return Math.exp(-near * near); };
  const goes = part(0), comes = part(0.50);
  return { goesIn: goes < 1 ? 1 - soft(goes) : -1, comesOut: comes >= 0 && comes < 1 ? soft(comes) : -1, swells: bump(0.43, 0.09), flares: bump(0.90, 0.08) };
}
