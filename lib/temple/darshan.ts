// The scene in the dark, where nothing moves but the light and the temple itself. The laptop and the phone share everything here.
//
// The story is one number:
//   -1 to 0   the light goes out and we come near to the wall
//    0 to 10  the temple turns, and each of the ten passes through the light of one lamp: 0.5 is Matsya, 9.5 is Kalki
//   10 to 11  silence. Everything is black, and we step back while nobody can see it
//   11 to 12  fire draws the chakra into the dark, close before us
//   12 to 13  its light finds Krishna, and we step back
//   13 to 14  the chakra leaves its place and circles round him, twice
//   14 to 15  it is home again, and its fire runs along the winding wall, turn after turn, until all ten are gold. Then the wall begins to turn
//
// The scroll says how far the visitor is, and the story follows in its own time. So the silence and the light are seen whole, also after a fling.
import { avatarAt, HIS_DEPTH, onWall, settleTen, SUN, toScreen, WELL, type Look, type Well } from "./niches.ts";

export const TOLD = 15;
const SILENCE = 10, DAWN = 11;
const INERTIA = 0.06; // seconds until the story has a new speed
const STEP = (2 * Math.PI * 2) / WELL.large; // from one of the ten to the next, as an angle. Between them stands a twin of another one
const RING = 9.6, FIRST = 0.93; // how far up the wall the ten stand in the end, and where the first one is, as an angle. So the lamp finds each of them upright

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const smooth = (from: number, to: number, x: number) => { const share = Math.min(1, Math.max(0, (x - from) / (to - from))); return share * share * (3 - 2 * share); };
const bump = (middle: number, wide: number, x: number) => Math.exp(-(((x - middle) / wide) ** 2));

// How many parts of the story may pass in one second
function mostSpeed(value: number, goal: number, isFar: boolean) {
  if (isFar) return 14;
  if (goal < value) return 5;
  if (value < 0) return 1.4;
  if (value >= DAWN + 2) return 0.3;
  if (value >= DAWN) return 0.5;
  if (value >= SILENCE) return 1.1;
  return Math.min(0.8 + 0.95 * Math.max(0, goal - value - 1.5), 5, 0.9 + (SILENCE - value) * 1.2); // each of the ten has his time. Whoever is far behind hurries, but the lamp goes out softly
}

const slotAt = (value: number) => Math.min(9, Math.max(0, Math.floor(value)));
const rushOf = (speed: number) => smooth(2, 4, Math.abs(speed)); // 1 in a fling
// How strong the lamp should burn: it rises and sinks once for each of the ten. In a fling it burns evenly, it must not flicker
function lampFor(value: number, speed: number) {
  if (value <= 0 || value >= SILENCE) return 0;
  const share = value - slotAt(value), breath = smooth(0.06, 0.30, share) * (1 - smooth(0.76, 0.95, share)), even = 0.55 * smooth(0, 1, value) * (1 - smooth(9.6, 9.95, value));
  return mix(breath, even, rushOf(speed));
}

export function createStory() {
  // lamp: how strong it burns now. A real lamp needs a moment to rise and to go out
  // lean: where the hand of the visitor has drawn the lamp, from -1 to 1. rush: 1 in a fling. revolve: how far the golden wall has turned, as an angle.
  // hasJumped: the page opened in the middle, and nothing of this scene was seen before
  const state = { value: -1, speed: 0, lamp: 0, lean: 0, rush: 0, revolve: 0, hasJumped: false };
  return {
    state,
    isTold: () => state.value > TOLD - 0.03,
    isSilent: () => state.value > SILENCE - 0.1 && state.value < DAWN + 0.1,
    // isFar: the visitor is in another scene already. hand: from 0 at the left edge to 1 at the right one, or nothing when it rests
    step(goal: number, seconds: number, isFar: boolean, hand?: number) {
      const most = mostSpeed(state.value, goal, isFar), wanted = Math.min(most, Math.max(-most, (goal - state.value) * 7));
      state.speed += (wanted - state.speed) * (1 - Math.exp(-seconds / INERTIA));
      const next = state.value + state.speed * seconds, isThere = Math.abs(goal - next) < 0.004 || (goal - state.value) * (goal - next) < 0;
      state.value = isThere ? goal : next;
      if (isThere) state.speed = 0;
      state.lamp += (lampFor(state.value, state.speed) - state.lamp) * (1 - Math.exp(-seconds * 8));
      if (state.lamp < 0.002) state.lamp = 0;
      state.rush = rushOf(state.speed);
      state.revolve = state.value < DAWN ? 0 : state.revolve + seconds * 0.15 * smooth(DAWN + 3.2, TOLD, state.value);
      state.lean += ((hand === undefined ? 0 : hand * 2 - 1) - state.lean) * (1 - Math.exp(-seconds * 3));
    },
    // At once at the place that belongs to this scroll: when the page opens in the middle, and for still pictures
    set(goal: number, hasJumped = true) { Object.assign(state, { value: goal, speed: 0, lamp: lampFor(goal, 0), lean: 0, rush: 0, revolve: 0, hasJumped }); },
  };
}
export type Story = ReturnType<typeof createStory>["state"];

// What the light does at this place of the story
export function lightAt({ value, lamp, rush = 0 }: Pick<Story, "value" | "lamp"> & { rush?: number }) {
  const slot = slotAt(value), share = Math.min(1, Math.max(0, value - slot)), middle = share - 0.5, dawn = Math.max(0, value - DAWN), isDawn = value >= DAWN;
  const night = smooth(-1, -0.1, value), burst = bump(3.18, 0.16, dawn), circles = Math.min(1, Math.max(0, dawn - 2)), fire = Math.min(1, Math.max(0, dawn - 3));
  return {
    value, share,
    isDark: value < DAWN && night === 1 && lamp === 0, // nobody can see anything
    isHere: value > DAWN - 0.1, // Krishna and his chakra are not in the temple before the lamp is out
    faint: isDawn ? smooth(0, 1.5, dawn) : mix(0.5, 0.05, night) * (1 - smooth(9.9, 10.5, value)), // the weak light that every stone has
    turn: Math.min(9, slot + 0.22 * middle + 3.12 * middle ** 3), // which of the ten stands in the light. The temple is slow while he is seen, and quick in the dark between two of them
    lamp: value > 0 && !isDawn ? lamp : 0,
    gold: Math.max(smooth(0.16, 0.56, share), rush), // it climbs from his feet to his crown
    arc: value > 0 && value < SILENCE ? Math.sin(2 * Math.PI * middle) : 0, // our way past him, from one side to the other. It turns back in the dark
    near: smooth(-1, 0.1, value) * (1 - smooth(SILENCE + 0.05, DAWN - 0.05, value)), // how close to the wall we are
    run: isDawn ? mix(-0.05, 1.1, smooth(0, 1, dawn)) : -0.1, // how far round the chakra has caught fire
    ring: smooth(0, 0.2, dawn) * (1 + 0.6 * burst), // the light on the chakra itself
    him: smooth(0.9, 2, dawn) * (1 + 0.5 * burst),
    glow: 0.3 * smooth(0, 1, dawn) + 0.3 * smooth(1, 2, dawn) + 0.4 * smooth(3, 3.25, dawn) + 0.6 * burst, // the light of the chakra on everything else
    whirl: smooth(1.4, 2.2, dawn) * (1 - smooth(3.1, 3.9, dawn)), // how fast the chakra turns
    orbit: { angle: 4 * Math.PI * smooth(0, 1, circles), out: smooth(0, 0.22, circles) * (1 - smooth(0.78, 1, circles)) },
    front: 4 + 10.2 * fire ** 1.4, // which turn of the wall the fire has reached. The first ones are too small to be seen
    wave: isDawn && value < TOLD ? 0.85 : 0, // where the fire has not been the wall is nearly black
    blaze: smooth(3, 3.05, dawn),
    settled: smooth(3.3, 4, dawn),
  };
}
export type Light = ReturnType<typeof lightAt>;

// The turn of the wall is chosen while the temple goes dark, so on every visit each of the ten comes to the same place in front of the lamp
// The wall also moves on its own until it stands still. drift and risen: how far it had come in this moment, so what it moves later can be taken back
export function chooseRing(well: Well, spin: number, drift = 0, risen = 0) {
  const all = 9.5 * STEP, ring = settleTen(RING, FIRST, well, spin + all);
  // With every turn of the winding row the pictures move on by three, so `order` moves them back and Matsya is always the first
  return { turns: ring.turns, rises: ring.rises, drift, risen, place: ring.last, order: (((-3 * ring.turn) / WELL.large) % 10 + 10) % 10 };
}
export type Ring = ReturnType<typeof chooseRing>;
export const wheelAt = (settle: number, ring: Ring | undefined, { turn }: Light, drift = 0) => (ring ? settle * (ring.turns + ring.drift - drift) : 0) + (turn + 0.5) * STEP;
export const riseAt = (settle: number, ring: Ring | undefined, risen: number) => (ring ? settle * (ring.rises + risen - ring.risen) : 0);

// The lamp hangs beside the avatar and a little above him, close to the wall, so every carved line throws a long shadow. It wanders to the front while he is seen. Everything is counted in the well, as in the shaders
export function lampAt({ place }: Ring, { arc, lamp }: Light, { lean }: Pick<Story, "lean">, time: number) {
  const { point, size, inward, across, upward } = onWall(place);
  const aside = (1.25 - 0.45 * arc + 0.9 * lean + 0.08 * Math.sin(time * 0.9)) * size, high = (0.95 + 0.06 * Math.sin(time * 1.3)) * size, out = 0.80 * size;
  const at = (axis: "x" | "y" | "z") => point[axis] + inward[axis] * out + across[axis] * aside + upward[axis] * high;
  return { lamp: [at("x"), at("y"), at("z"), lamp] as const, pool: [point.x, point.y, point.z, 1 / (1.7 * size) ** 2] as const };
}

// How large the picture is and where its middle stands, from 0 to 1 on the screen. chakra: how large when only the chakra burns. joins and speaks: how large and how high he stands with all ten, and when he speaks
const CAMERAS = {
  wide: { joins: [0.754, 0.452], speaks: [0.554, 0.592], close: 5.0, high: 0.50, drift: 0.09, chakra: 2.3 },
  tall: { joins: [0.70, 0.492], speaks: [0.70, 0.617], close: 4.5, high: 0.50, drift: 0, chakra: 2.0 },
};
export function cameraAt(aspect: number, view: number, ring: Ring | undefined, { near, turn, arc, value }: Light, look: Look, well: Well) {
  const { joins, speaks, close, high, drift, chakra } = aspect < 0.8 ? CAMERAS.tall : CAMERAS.wide, [wide, stands] = joins.map((value, i) => mix(value, speaks[i], view));
  // From the chakra, large in the dark, back to the whole of him, and slowly on until everything is gold
  const isAfter = value > SILENCE, macro = isAfter ? 1 - smooth(DAWN + 0.7, DAWN + 2, value) : 0, far = wide * (isAfter ? 1 + 0.45 * (1 - smooth(DAWN + 1.5, TOLD, value)) : 1), zoomed = far * (chakra / far) ** macro, sun = toScreen(look, { x: 0, y: SUN.y, z: SUN.z });
  const from = { x: 0.5 - (macro * sun.x * zoomed) / aspect, y: mix(stands, 0.5, macro) - macro * sun.y * zoomed };
  if (!ring || near === 0) return { ...from, zoom: zoomed };
  const { x, y } = toScreen(look, avatarAt(ring.place, well, look.eye)), zoom = zoomed * ((close * (1 + 0.07 * arc)) / zoomed) ** near; // even steps of a zoom look even when each one is a share of the last
  return { x: mix(from.x, 0.5 + drift * Math.cos(Math.PI * turn), near) - (near * x * zoom) / aspect, y: mix(from.y, high, near) - near * y * zoom, zoom };
}
// How far we stand to the side. We really walk past each of the ten, so the carving moves in depth, and later in a wide arc past Krishna
export function asideAt({ arc, turn, value }: Light) {
  if (value <= SILENCE) return (Math.round(turn) % 2 ? 1 : -1) * 0.8 * arc;
  return -0.55 * smooth(10.1, 10.9, value) * (1 - smooth(DAWN + 1, DAWN + 2.3, value)) + 0.4 * Math.sin(Math.PI * Math.min(1, Math.max(0, (value - DAWN - 1.6) / 2.2)));
}
// Where the chakra is: behind his head, or on its way round him. orbitAt() in ORBIT is the same
export function chakraAt({ orbit: { angle, out } }: Light) {
  const front = 0.5 - 0.5 * Math.cos(angle);
  return { sun: [0.46 * out * Math.sin(angle), SUN.y - 0.30 * out * front, SUN.z + 0.52 * out * front] as const, tilt: Math.sin(angle) * out, orbit: [angle, out] as const };
}
export const ORBIT = /* glsl */ `
  uniform vec3 uSun; uniform vec2 uOrbit; uniform float uTilt, uRing, uHere; // where the chakra is, how far it is on its way round him and how wide that way is, how far it is turned to the side, its light, and if he is there
  #define SUN uSun
  vec3 orbitAt(float a) { float front = 0.5 - 0.5 * cos(a); return vec3(0.46 * uOrbit.y * sin(a), ${SUN.y} - 0.30 * uOrbit.y * front, ${SUN.z} + 0.52 * uOrbit.y * front); }
  // The rim of the chakra leaves a ribbon of fire on its way
  vec3 trail(vec3 dir, bool isBefore) {
    vec3 sum = vec3(0.0); if (uOrbit.y <= 0.0) return sum;
    for (int i = 1; i <= 30; i++) {
      float back = float(i) / 30.0; vec3 at = orbitAt(uOrbit.x - back * 1.6); if ((at.z > ${HIS_DEPTH}) != isBefore) continue;
      vec2 off = (uEye + dir * (uEye.z - at.z) - at).xy / ${SUN.radius}; off.x /= max(0.35, cos(sin(uOrbit.x - back * 1.6) * uOrbit.y)); float rim = (length(off) - 1.0) / (0.10 + 0.16 * back);
      sum += mix(vec3(1.0, 0.46, 0.12), vec3(1.0, 0.16, 0.02), back) * exp(-rim * rim) * (1.0 - back) * (1.0 - back);
    }
    return sum * 0.11 * uOrbit.y;
  }`;

// The light of the lamp on the wall, and the gold that climbs up on the avatar who stands in it. It needs lit() from the shader that takes it in
export const LAMP = /* glsl */ `
  uniform vec4 uLamp, uPool; uniform vec2 uMolten; uniform float uFaint; // the lamp and its strength, the middle of its light on the wall and how small that is, which avatar turns to gold and how far, and how much of the weak light that every stone has is left
  float his_ = 0.0; // 1 on the stone of the avatar in the light, 0 on all others
  float moltenAt(vec3 stone, float noise) { return his_ * step(0.001, uLamp.w) * smoothstep(0.0, 0.14, 0.2 + uMolten.y * 1.15 - stone.y - 0.10 - 0.10 * noise) * smoothstep(0.20, 0.24, stone.y); } // the small figures under his feet stay stone
  vec3 lamplight(vec3 n, vec3 v, vec3 q, vec3 colour, vec3 mirror, float rough, float open, float shade, vec3 stone, float gild) {
    vec3 to = uLamp.xyz - q, off = q - uPool.xyz; float far = dot(to, to), pool = max(1.0 - dot(off, off) * uPool.w, 0.0), power = uLamp.w * pool * pool * mix(0.22, 1.0, his_) * mix(1.0 - 0.6 * uMolten.y, 0.62, gild); // while he turns to gold the stone round him steps back
    vec3 light = lit(n, v, to / sqrt(far), colour, mirror, rough) * vec3(1.0, 0.60, 0.29) * 26.0 * power / (far * uPool.w + 0.12) * mix(0.35, 1.0, open) * shade;
    light += lit(n, v, normalize(v + vec3(0.0, 0.35, 0.0)), colour, mirror, rough) * vec3(1.0, 0.70, 0.42) * 2.6 * power * open; // a soft light from us, so his face is never lost in the shadow
    float edge = (0.2 + uMolten.y * 1.15 - stone.y - 0.12) / 0.07; return light + vec3(1.0, 0.36, 0.06) * 1.6 * exp(-edge * edge) * power * gild * open; // the gold glows where it is just arriving
  }`;
