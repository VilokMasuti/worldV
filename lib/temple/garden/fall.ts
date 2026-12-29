// The way of a leaf from the tree to the ground, or to his face, calculated with forces and not with a ready-made path. Lengths in metres, time in seconds.
// A leaf is a thin plate with a weight. Air pushes hard against its flat side and hardly at all against its edge, so it glides along its edge,
// tips over, stops, and glides the other way. No hand ever touches them: a leaf that flees from the mouse looks like a butterfly.
import { BROW, heightOf, LID_CLOSED } from "../faceLines.ts";
import { toFace, toWorld, TREE, type GardenPlace } from "./place.ts";

const GRAVITY = 4.2; // less than on earth, because these trees are giants and everything near them seems slower
const FLAT_DRAG = 7.6, EDGE_DRAG = 1.5; // for one metre a second, on a leaf with a mass of 1
const TIPPING = 12, TURN_DRAG = 2.0; // the push of the air meets the front of a gliding leaf, which turns it over
const STEP = 1 / 120, FAR = 34; // metres to the side. Nobody can see a leaf there, so it hangs in a tree again
const EARLY = 8; // seconds. So long the leaves have already been falling when the visitor sees the first one
export const LIES = 14; // seconds on the ground before it is gone and another one hangs in the tree

// Where a leaf can stay on his face: on his brows and on his closed lashes. `holds` is the chance that a leaf which touches this line stays there.
// Nothing lies on his nama
const LEDGES = [
  { line: BROW, from: 0.17, to: 0.36, below: 0.030, holds: 0.55 }, { line: BROW, from: 0.67, to: 0.86, below: 0.030, holds: 0.55 },
  { line: LID_CLOSED, from: 0.20, to: 0.38, below: 0.022, holds: 0.90 }, { line: LID_CLOSED, from: 0.65, to: 0.82, below: 0.022, holds: 0.90 },
];
const ledgeAt = (ledge: number, u: number) => heightOf(LEDGES[ledge].line, u) - LEDGES[ledge].below;
const APART = 0.060, MOST = 7; // between two leaves on the same line, in widths of the face, and how many he carries at once
const GIVES = 240, SETTLES = 15, TURNS = 46, CALMS = 6.5; // the springs of a landing: how it sinks into the soft paint, and how it swings until it lies

export type Tree = { x: number; z: number; isPink: boolean };
type Rest = { ledge: number; u: number; slides: number; since: number; stays: number; sinks: number; sinking: number; leans: number };
export type Leaf = {
  x: number; y: number; z: number; vx: number; vy: number;
  tilt: number; spin: number; facing: number; turning: number; // the angle in its fall and how fast it changes, then the same around the upright axis
  mass: number; size: number; own: number; isPink: boolean; waits: number; lies: number; // waits: seconds until it lets go, lies: seconds on the ground
  isHis: boolean; above: number[]; rest?: Rest; lands: number; free: number; // free: seconds in which it cannot land again, after a gust has lifted it off
  // isHis: it falls close to his face and can stay there. lands: 0 in the air, 1 when it lies on him
};

export function createFall(count: number, his: number) {
  let last = 11, trees: Tree[] = [], place: GardenPlace | undefined, time = 0, left = 0;
  const random = () => (last = (last * 16807) % 2147483647) / 2147483647;

  function hang(leaf: Leaf, waits: number) {
    const tree = trees[Math.floor(random() * trees.length)], angle = random() * Math.PI, isTop = random() < 0.35;
    // From the skin of a crown, on the visitor's side: a third from its top, where the wind is strong, the others from its rim
    const reach = isTop ? random() * 6 : 6 + random() * 3, height = isTop ? 9.6 - reach * 0.35 : 4.2 + random() * 3;
    Object.assign(leaf, {
      x: tree.x + Math.cos(angle) * reach, y: height, z: tree.z + Math.sin(angle) * reach * 0.7 + (isTop ? 3 : 5), vx: 0, vy: 0,
      tilt: (random() - 0.5) * 1.6, spin: 0, facing: random() * 6.283, turning: (random() - 0.5) * 0.9, mass: 0.75 + random() * 0.7, size: 0.42 + random() * 0.22, own: random(), isPink: tree.isPink, waits, lies: 0,
      above: [], rest: undefined, lands: 0, free: 0,
    });
    if (!leaf.isHis) return;
    // His own leaves come from boughs above the screen, nearer to us. The wind blows to the right, so more of them begin on the left
    const away = place!.distance * (0.50 + random() * 0.12), over = toWorld(place!, -0.45 + random() * 0.95, 0, away), top = toWorld(place!, 0, 1.35 + random() * 0.35, away);
    Object.assign(leaf, { x: over.x, y: top.y, z: -away, size: leaf.size * 1.7 });
  }
  const leaves = Array.from({ length: count }, (_, i) => ({ isHis: i < his }) as Leaf);

  // The same gust that moves the boughs, gustAt() in shared.ts, so a leaf is carried off by the wind one can see in its tree. The left tree is a mirror
  // picture, and so is its wind. In front a gust lifts, behind it lets go
  function windAt(x: number, y: number) {
    const travel = (Math.abs(x) - place!.apart + TREE.x) * 0.22 + TREE.z * 0.07 - time * 0.85, front = 0.5 + 0.3 * Math.sin(travel) + 0.2 * Math.sin(travel * 2.3 + y * 0.3 + 1.7);
    const share = Math.min(1, Math.max(0, (front - 0.42) / 0.53)), gust = share * share * (3 - 2 * share), high = Math.min(1.3, y / 3.6); // close to the ground the air is slow
    return { x: (0.45 + gust * 1.7) * high, y: gust * Math.cos(time * 0.9 - x * 0.16) * 1.7 * high, gust };
  }

  // Has it just come down on a line of his face, and is there room for it?
  function touches(leaf: Leaf) {
    const { u, v } = toFace(place!, leaf.x, leaf.y, -leaf.z);
    for (const [ledge, { from, to, holds }] of LEDGES.entries()) {
      const above = v - ledgeAt(ledge, u), before = leaf.above[ledge]; leaf.above[ledge] = above;
      if (!(before > 0) || above > 0 || u < from || u > to || random() > holds) continue;
      const others = leaves.filter(({ rest }) => rest);
      if (others.length >= MOST || others.some(({ rest }) => rest!.ledge === ledge && Math.abs(rest!.u - u) < APART)) continue;
      // It keeps the speed it came with: the paint gives way a little, and the leaf slides on and swings until it lies
      leaf.rest = { ledge, u, slides: leaf.vx, since: 0, stays: 14 + random() * 16, sinks: 0, sinking: leaf.vy, leans: (random() - 0.5) * 1.5 };
      return true;
    }
    return false;
  }
  function stay(leaf: Leaf, rest: Rest, gust: number) {
    const { from, to } = LEDGES[rest.ledge], metres = toWorld(place!, 1, 0, -leaf.z).x - toWorld(place!, 0, 0, -leaf.z).x, u = rest.u;
    rest.since += STEP;
    rest.slides *= 1 - 5 * STEP; rest.u = Math.min(to, Math.max(from, u + (rest.slides / metres) * STEP));
    rest.sinking += (-GIVES * rest.sinks - SETTLES * rest.sinking) * STEP; rest.sinks += rest.sinking * STEP;
    const slope = Math.atan2(ledgeAt(rest.ledge, rest.u + 0.01) - ledgeAt(rest.ledge, rest.u - 0.01), 0.02 * 1.778), trembles = gust * 0.16 * Math.sin(time * (7 + leaf.own * 4) + leaf.own * 40);
    const goal = slope + rest.leans + trembles, turn = Math.atan2(Math.sin(goal - leaf.tilt), Math.cos(goal - leaf.tilt)); // the shorter way round
    leaf.spin += (turn * TURNS - leaf.spin * CALMS) * STEP; leaf.tilt += leaf.spin * STEP;
    leaf.lands += (1 - leaf.lands) * (1 - Math.exp(-STEP * 9));
    const at = toWorld(place!, rest.u, ledgeAt(rest.ledge, rest.u), -leaf.z); leaf.x = at.x; leaf.y = at.y + rest.sinks;
    if (rest.since > rest.stays && gust > 0.45) Object.assign(leaf, { rest: undefined, vx: 0, vy: 0, above: [], free: 1.5 }); // a gust lifts it off again, and it falls on
  }

  function move(leaf: Leaf) {
    const air = windAt(leaf.x, leaf.y);
    if (leaf.waits > 0) { leaf.waits -= STEP * (0.35 + air.gust * 2); return; } // a gust pulls it off earlier
    if (leaf.rest) return stay(leaf, leaf.rest, air.gust);
    leaf.lands *= Math.exp(-STEP * 6); leaf.free -= STEP;
    if (leaf.lies > 0) { // it slides a little and stays
      leaf.lies += STEP; leaf.vx *= 1 - 4 * STEP; leaf.x += leaf.vx * STEP;
      leaf.tilt += (Math.round(leaf.tilt / Math.PI) * Math.PI - leaf.tilt) * 5 * STEP;
      if (leaf.lies > LIES) hang(leaf, 1 + random() * 9);
      return;
    }
    const vx = leaf.vx - air.x, vy = leaf.vy - air.y, speed = Math.hypot(vx, vy), cos = Math.cos(leaf.tilt), sin = Math.sin(leaf.tilt);
    const along = vx * cos + vy * sin, against = -vx * sin + vy * cos; // the moving air, seen from the leaf
    const edge = (-EDGE_DRAG * speed * along) / leaf.mass, flat = (-FLAT_DRAG * speed * against) / leaf.mass;
    leaf.vx += (edge * cos - flat * sin) * STEP; leaf.vy += (edge * sin + flat * cos - GRAVITY) * STEP;
    leaf.spin += ((-TIPPING * along * against) / leaf.mass - TURN_DRAG * leaf.spin) * STEP;
    leaf.tilt += leaf.spin * STEP; leaf.facing += leaf.turning * STEP; leaf.x += leaf.vx * STEP; leaf.y += leaf.vy * STEP;
    if (leaf.isHis && leaf.free <= 0 && touches(leaf)) return;
    if (Math.abs(leaf.x) > FAR) hang(leaf, 1 + random() * 6);
    else if (leaf.y <= 0.04) Object.assign(leaf, { y: 0.04, vy: 0, spin: 0, lies: STEP * 4 });
  }

  // now: the time of the film, which also moves the boughs
  function run(seconds: number, now: number) {
    for (left += seconds; left >= STEP; left -= STEP) { time = now - left; leaves.forEach(move); }
  }

  return {
    leaves,
    plant(next: Tree[], where: GardenPlace) { trees = next; place = where; leaves.forEach((leaf, i) => hang(leaf, leaf.isHis ? 0.3 + i * 0.9 : random() * 16)); run(EARLY, 0); },
    move: run,
  };
}
