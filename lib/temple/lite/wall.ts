// The temple wall for phones. It is the same well with the same carved stones as in temple.ts, but much cheaper: temple.ts walks up to 150 steps
// along every look until it meets the carving. Here we calculate where the look meets the smooth wall, and move that point a little by the
// height of the carving. That search and the shadows are done once in a small picture (FIND). The sharp picture (PAINT) only corrects what was found, so
// one of its pixels looks at the carving twice and not nine times. The stains of the stone are painted once into a small picture, and not calculated again for every pixel.
import * as THREE from "three";
import { LARGE_ROW, SUN, WELL } from "../niches";
import { STONE } from "../sizes";
import { STEEP } from "../stone";
import { fsMaterial, NOISE, pass, V } from "../vendor/arrow-post.js";

// Red: large stains, green: fine grain, blue: veins of rust, alpha: where water has run down. All four repeat at the edges
const STAINS = /* glsl */ `
  ${NOISE} in vec2 vUv; out vec4 o;
  void main() { o = vec4(fbm(vUv * 8.0, 8, 4, 91), fbm(vUv * 64.0, 64, 2, 93), fbm(vUv * 4.0, 4, 3, 95), fbm(vUv * 8.0, 8, 4, 97)) * 0.5 + 0.5; }`;

export function paintStains(renderer: THREE.WebGLRenderer) {
  const stains = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  const paint = fsMaterial(STAINS);
  pass(renderer, paint, stains);
  paint.dispose();
  return stains.texture;
}

// What both pictures share: the rows of stones, and where our look meets the wall
const COMMON = /* glsl */ `
  in vec2 vUv; out vec4 o;
  uniform highp sampler2DArray uStones, uGolden; uniform sampler2D uStains;
  uniform vec3 uEye, uWell, uPort; uniform vec2 uTan, uTwin, uSwing; uniform vec4 uSpins;
  uniform float uShift, uPixel, uInto, uGrow, uGild, uTime, uDusk, uHush, uFirst, uEmpty[10], uJump, uBlaze; uniform vec4 uTen[10]; // the last ones are for his ten, as in temple.ts
  const float PI = 3.14159265, TOP = ${WELL.top.toFixed(1)};
  const vec3 FIRE = vec3(1.0, 0.50, 0.165), SUN = vec3(0.0, ${SUN.y}, ${SUN.z});

  // The rows of stones. These lines have to stay the same as in temple.ts, or the ten will not stand where niches.ts says
  const float R = ${WELL.radius.toFixed(2)}, SHAPE = ${(STONE.high / STONE.wide).toFixed(4)}, SMALL = ${WELL.small.toFixed(1)}, LARGE = ${WELL.large.toFixed(1)};
  const float LOW = 2.0 * PI * R / SMALL * SHAPE, TALL = 2.0 * PI * R / LARGE * SHAPE, REST = 2.0 * PI * R / LARGE * 0.3125, MOST = 0.14 * 2.0 * PI * R / LARGE;
  const int ORDER[20] = int[20](${LARGE_ROW.join(", ")});
  vec3 toWell(vec3 p) { float c = cos(uWell.x), s = sin(uWell.x); p -= uEye; return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
  float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float part(float y) { return max(1.0 - y / TOP, 0.004); }
  float climb(float y) { return -length(vec2(TOP, R)) * log(part(y)); }
  float tone, empty_; vec3 place_; // how dark this stone is, how far its niche is empty, and where on which stone we are
  const float GROUP = LOW * 2.0 + REST + TALL, LEAN = GROUP / (2.0 * PI * R), CLIMB = sqrt(TOP * TOP + R * R);

  // Where a point is on the wall: the angle round it, how far it has climbed, and how far it stands before the wall, compared with the size of the stones there
  vec3 spotOf(vec3 q) { float size = part(q.y); return vec3(atan(q.x, -q.z), climb(q.y), R - length(q.xz) / size); }
  // The stones as stone.ts has packed them
  vec4 stoneAt(vec3 place, float blur) { vec4 c = textureLod(uStones, place, blur); vec2 slopes = c.gb * 2.0 - 1.0; return vec4(c.r * ${STONE.most.toFixed(2)}, slopes * abs(slopes) * ${STEEP.toFixed(1)}, c.a * 2.0); }
  // Red: how far the carving stands out, green and blue: its slopes, alpha: how open it is. seen: how much of a stone one pixel covers
  vec4 carving(vec2 spot, float seen) {
    float angle = spot.x, height = spot.y, up = height + uWell.z + LEAN * R * angle; empty_ = 0.0;
    float group = floor(up / GROUP), y = up - group * GROUP, kind = 0.0, high = LOW, many = SMALL;
    angle -= LEAN * height / R;
    vec4 cut;
    if (y > LOW && y <= LOW + REST) { // a course of plain blocks
      float wide = 2.0 * PI * R / LARGE; tone = 0.62;
      vec2 at = vec2((angle + uSpins.y) / (2.0 * PI) * LARGE, ((y - LOW) / REST + 2.0) / 5.0);
      place_ = vec3(fract(at.x), at.y, 10.0);
      cut = stoneAt(place_, max(log2(seen * float(textureSize(uStones, 0).x) / wide), 0.0)) * vec4(wide * 0.62, 0.8, 0.8, 1.0);
    } else {
      float spin = uSpins.x;
      if (y > LOW * 2.0 + REST) { y -= LOW * 2.0 + REST; kind = 2.0; high = TALL; many = LARGE; spin = uSpins.w; }
      else if (y > LOW + REST) { y -= LOW + REST; kind = 1.0; spin = uSpins.z; }
      float wide = 2.0 * PI * R / many, along = (angle + spin) / (2.0 * PI) * many + 0.5 * kind + 0.5, place = floor(along), x = along - place, number = place - many * group;
      float layer = many == LARGE ? mod(float(ORDER[int(mod(number, 20.0))]) + 3.0 * floor(number / 20.0), 10.0) : mod(number * (kind < 0.5 ? 3.0 : 7.0) + floor(number / 10.0) * 3.0 + kind * 4.0, 10.0);
      vec2 own = vec2(mod(number, 977.0), kind);
      float turned = many == SMALL && chance(own) < 0.5 ? -1.0 : 1.0;
      tone = mix(1.0, mix(0.62, 1.18, chance(own + vec2(7.0, 5.0))), smoothstep(0.09, 0.16, 0.5 - abs(x - 0.5)));
      place_ = vec3(0.5 + (x - 0.5) * turned, y / high, layer);
      float slot = (number - uFirst) * 0.5;
      if (uHush > 0.0 && many == LARGE && slot > -0.25 && slot < 9.75 && fract(slot + 0.1) < 0.3) empty_ = uEmpty[int(slot + 0.25)] * (1.0 - smoothstep(0.65, 1.0, pow(abs(x - 0.5) / 0.37, 3.0) + pow(abs(y / high - 0.55) / 0.38, 3.0)));
      cut = vec4(1.0, turned, 1.0, 1.0) * stoneAt(place_, max(log2(seen * float(textureSize(uStones, 0).x) / wide), 0.0) + 5.0 * empty_) * (many == LARGE ? vec4(wide * 0.62, 0.72, 0.72, 1.0) : vec4(wide, 1.0, 1.0, 1.0));
    }
    return vec4(cut.x, cut.y + LEAN * cut.z, cut.z - LEAN * cut.y, cut.w);
  }

  vec3 dir, ray, c, beyond, first, last; vec2 slope, hit; float seen, fine;
  // False where no wall is seen. Then beyond is the colour
  bool meetsWall() {
    // Through the pupils of his great eyes we see all of it, small, and the same in both
    vec2 see = (vUv - (abs(vUv.x - uTwin.x) < abs(vUv.x - uPort.x) ? uTwin : uPort.xy)) / uPort.z + 0.5;
    if (uDusk <= 0.0 && (abs(see.x - 0.5) > max(0.8, 0.64 * uTan.y / uTan.x) || abs(see.y - 0.5) > 0.8)) { beyond = vec3(0.0); return false; }
    dir = vec3((see * 2.0 - 1.0) * uTan + vec2(0.0, uShift), -1.0); ray = toWell(uEye + normalize(dir)); c = vec3(uEye.x, 0.0, uWell.y);
    vec2 aside = uEye.xy + dir.xy * (uEye.z - SUN.z) - SUN.xy;
    beyond = FIRE * vec3(1.0, 0.92, 0.80) * uGrow * 0.30 * (exp(-length(aside) * 2.6) + 0.04); // far up everything is only light

    // Where our look meets the cone: first as far as the carving can stand out, then the smooth wall
    float flat_ = dot(ray.xz, ray.xz), b = dot(c.xz, ray.xz), cc = dot(c.xz, c.xz);
    slope = vec2(R - MOST, R) / TOP; vec2 a_ = flat_ - slope * slope * ray.y * ray.y, b_ = b + slope * slope * TOP * ray.y, c_ = cc - slope * slope * TOP * TOP;
    hit = -c_ / (b_ + sqrt(max(b_ * b_ - a_ * c_, 0.0)));
    if (part(ray.y * hit.y) < 0.02) return false;
    seen = uPixel * hit.y / length(dir) / sqrt(clamp(flat_ + slope.y * slope.y, 0.05, 1.0)); // how much of the wall one pixel covers
    first = spotOf(c + ray * hit.x); last = spotOf(c + ray * hit.y); last.x += 2.0 * PI * floor((first.x - last.x) / (2.0 * PI) + 0.5);
    fine = seen / part((c + ray * hit.y).y);
    return true;
  }
  vec3 sunNow() { return toWell(SUN) + c + vec3(uSwing.x, uInto, uSwing.y); }`;

// Red: how far along the short way through the carving our look goes, green: how much light gets there
const FIND = /* glsl */ `
  void main() {
    if (!meetsWall()) { o = vec4(1.0); return; }
    // Even steps from the front to the smooth wall, then the exact place between the last two
    float share = 1.0, before = 1.0;
    for (int i = 1; i <= STEPS_; i++) {
      float to = float(i) / float(STEPS_); vec3 spot = mix(first, last, to); float over = spot.z - carving(spot.xy, fine).r;
      if (over <= 0.0) { share = to - (1.0 / float(STEPS_)) * over / min(over - before, -1e-4); break; }
      before = over;
    }
    share = clamp(share, 0.0, 1.0); vec3 at_ = mix(first, last, share), q = c + ray * mix(hit.x, hit.y, share), round_ = vec3(normalize(q.xz), 0.0).xzy, l = normalize(sunNow() - q); float small = part(q.y);
    // The shadow of the carving: a few looks from here towards the light
    float shade = 1.0; vec3 goes = vec3((l.z * q.x - l.x * q.z) / dot(q.xz, q.xz), CLIMB * l.y / (TOP * small), -(l.y * R / TOP + dot(l.xz, round_.xz)) / small);
    for (int i = 0; i < SHADOWS_; i++) {
      float k = small * 0.05 * exp2(float(i) * 1.8); vec3 spot = at_ + goes * k;
      shade = min(shade, clamp(0.6 + (spot.z - carving(spot.xy, fine).r) / (0.012 + 0.12 * k / small), 0.0, 1.0));
    }
    o = vec4(share, shade, 0.0, 1.0);
  }`;

const PAINT = /* glsl */ `
  uniform sampler2D uFound;
  // Light on a rough surface: the soft part and the shine (GGX), as in temple.ts
  vec3 lit(vec3 n, vec3 v, vec3 l, vec3 colour, vec3 mirror, float rough) {
    vec3 h = normalize(v + l); float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.02), nh = max(dot(n, h), 0.0), a = rough * rough, a2 = a * a;
    float d = nh * nh * (a2 - 1.0) + 1.0, k = a * 0.5;
    float shine = a2 / (PI * d * d) / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
    return (colour / PI + (mirror + (1.0 - mirror) * pow(1.0 - max(dot(v, h), 0.0), 5.0)) * shine) * nl;
  }
  void main() {
    if (!meetsWall()) { o = vec4(beyond, 1.0); return; }
    // What the small picture has found is nearly right. One more look at the carving puts it into its exact place
    vec2 found = texture(uFound, vUv).rg; vec3 near_ = mix(first, last, found.r);
    float share = clamp(found.r + clamp((near_.z - carving(near_.xy, fine).r) / max(first.z - last.z, 1e-4), -0.12, 0.12), 0.0, 1.0), shade = found.g;
    float t = mix(hit.x, hit.y, share); vec3 at_ = mix(first, last, share);
    vec3 q = c + ray * t, round_ = vec3(normalize(q.xz), 0.0).xzy, inward = normalize(-round_ - vec3(0.0, slope.y, 0.0)), upward = normalize(vec3(0.0, 1.0, 0.0) - round_ * slope.y), v = -ray;
    vec4 cut = carving(at_.xy, fine); float age = tone, open = cut.a, small = part(q.y), emptied = empty_; vec3 where_ = place_;
    float gild = textureLod(uGolden, where_, max(log2(fine * 512.0 / (2.0 * PI * R / LARGE)), 0.0)).r;
    vec3 east = cross(vec3(0.0, 1.0, 0.0), -round_), n = normalize(inward - (east * cut.y + upward * cut.z));
    vec3 l = sunNow() - q; float away = length(l); l /= away;

    // The stone: grey with warm veins of rust, stained by water. It runs there and back again, so no seam is left in the wall
    vec2 paint = vec2(abs(mod(atan(q.x, -q.z) + 0.5 * PI, 2.0 * PI) - PI) * R, at_.y + uWell.z) + at_.z * vec2(1.7, 1.3) + 40.0;
    vec4 wide = texture(uStains, paint * 0.0875) * 2.0 - 1.0; float grain = texture(uStains, paint * 0.53).g * 2.0 - 1.0, water = texture(uStains, paint * vec2(0.40, 0.035)).a * 2.0 - 1.0;
    vec3 colour = mix(vec3(0.27, 0.27, 0.26), vec3(0.43, 0.29, 0.20), smoothstep(-0.35, 0.35, wide.b)) * (1.0 + 0.5 * wide.r + 0.14 * grain) * age * mix(1.0, open, 0.6);
    colour *= 1.0 - 0.45 * smoothstep(0.05, 0.55, water);
    float rough = clamp(0.9 - 0.05 * open - 0.08 * wide.r + 0.08 * grain, 0.4, 1.0);
    // Where the light is strong, the avatars are gold
    gild *= 1.0 - smoothstep(0.0, 1.0, (away - uGild) / 5.0 + 0.55 * wide.r + 0.20 * grain); gild *= 1.0 - uDusk;
    // When all ten are joined, golden light jumps from ring to ring towards us
    float caught = 0.0, fire = 0.0;
    if (uBlaze > 0.0) {
      const float RINGS = 11.0; float y = mod(at_.y + uWell.z + LEAN * R * at_.x, GROUP), ring = RINGS - at_.y / GROUP, step_ = uJump * (RINGS + 2.0);
      float front = floor(step_) + smoothstep(0.0, 0.55, fract(step_)) - 0.25 * (0.5 + 0.5 * sin(at_.x * 3.0 + floor(step_) * 2.1));
      caught = smoothstep(0.0, 0.35, front - ring) * uBlaze;
      float seam = min(min(y, GROUP - y), min(abs(y - LOW), min(abs(y - LOW - REST), abs(y - 2.0 * LOW - REST)))), line_ = max(0.030, fine * 0.8);
      float flame = 0.7 + 0.5 * (texture(uStains, vec2(at_.x * 14.0 / 8.0, at_.y * 0.25 - uTime * 0.2)).r * 2.0 - 1.0);
      fire = caught * flame * (exp(-seam * seam / (line_ * line_)) * 2.6 + exp(-seam * 7.0) * 0.32 + 3.0 * exp(-max(front - ring, 0.0) * 5.0) * exp(-seam * 5.0));
      gild = max(gild, 0.92 * caught * textureLod(uGolden, where_, 2.0).r);
    }
    gild *= 1.0 - emptied; // his golden statue stands there now
    colour = mix(colour, vec3(0.52, 0.27, 0.075) * (0.7 + 0.3 * age), gild); rough = mix(rough, 0.46 + 0.10 * wide.r, gild);
    vec3 mirror = mix(vec3(0.030), vec3(1.0, 0.62, 0.24) * mix(0.20, 0.62, open), gild);

    float far2 = away * away;
    vec3 light = 8.0 * lit(n, v, l, colour, mirror, rough) / (far2 * 0.038 + far2 * far2 * 0.0028 + 1.3);
    light *= mix(FIRE * vec3(1.0, 1.12, 1.55), vec3(0.62, 0.55, 0.47), 0.8 * smoothstep(uGild, uGild + 7.0, away)) * 6.6 * uGrow * shade * open * (1.0 - 0.40 * gild) * mix(1.0, 0.17 + 0.17 * (1.0 - smoothstep(0.15, 0.60, small)), uDusk);
    light *= mix(1.0, smoothstep(0.12, 0.72, dot(v, inward)), 0.88); // stones that we see only from their edge stay in the dark
    // What comes back from all the lit stones, and a breath of cold light so that the dark ones are not lost
    light += colour * open * open * (FIRE * vec3(1.0, 0.75, 0.55) * 0.03 / (1.0 + 0.10 * far2) + mix(vec3(0.75, 0.90, 1.0), vec3(1.0, 0.74, 0.48), uDusk) * 0.034 * (1.0 + 2.3 * uDusk) * (0.45 + 0.55 * max(dot(n, normalize(vec3(-0.5, 0.75, 0.6))), 0.0)));
    if (uHush > 0.0) {
      light *= (1.0 - uHush) * (1.0 - 0.88 * emptied); fire *= 1.0 - 0.80 * uHush; caught *= 1.0 - 0.80 * uHush;
      // Where a stream begins the avatar wakes up, and light runs over his carving
      for (int i = 0; i < 10; i++) {
        vec3 to = uTen[i].xyz - q; float near2 = dot(to, to), size = small * small; if (uTen[i].w < 0.01 || near2 > 5.0 * size) continue;
        light += uTen[i].w * exp(-near2 / size * 1.3) * (lit(n, v, normalize(to + inward * 0.9 * small), mix(colour, vec3(0.75, 0.40, 0.12), 0.7), vec3(1.0, 0.62, 0.24) * 0.5, 0.42) * 2.6 * vec3(1.0, 0.80, 0.52) + vec3(1.0, 0.42, 0.10) * 0.05) * mix(0.5, 1.0, open) * (1.0 - 0.80 * emptied);
      }
    }
    light += FIRE * fire * mix(0.45, 1.0, open) * vec3(1.0, 0.80, 0.55) + colour * FIRE * vec3(1.0, 0.70, 0.40) * caught * open * 0.34;
    light = mix(light * exp(-0.004 * t), beyond, 0.7 * (1.0 - smoothstep(0.10, 0.75, small))); // the smallest rings are lost in the light
    o = vec4(min(light, vec3(40.0)), 1.0);
  }`;

const STEPS = 12, SHADOWS = 4; // looks at the carving for one point of the small picture: to find it, and towards the light
export const FOUND_PART = 3; // the small picture has so many times fewer points in a line

export function createWall({ stones, golden, stains }: Record<"stones" | "golden" | "stains", THREE.Texture>) {
  const uniforms = {
    uStones: V(stones), uGolden: V(golden), uStains: V(stains), uEye: V(new THREE.Vector3()), uTan: V(new THREE.Vector2()), uShift: V(0),
    uWell: V(new THREE.Vector3()), uSpins: V(new THREE.Vector4()), uSwing: V(new THREE.Vector2()), uInto: V(9.5), uGild: V(7), uGrow: V(1), uPixel: V(0.001),
    uPort: V(new THREE.Vector3(0.5, 0.5, 1)), uTwin: V(new THREE.Vector2(-9, 0)), uTime: V(0),
    uDusk: V(0), uHush: V(0), uFirst: V(0), uEmpty: V(new Array(10).fill(0)), uTen: V(Array.from({ length: 10 }, () => new THREE.Vector4())), uJump: V(0), uBlaze: V(0),
  };
  const find = fsMaterial((COMMON + FIND).replaceAll("STEPS_", String(STEPS)).replaceAll("SHADOWS_", String(SHADOWS)), uniforms);
  return { uniforms, find, paint: fsMaterial(COMMON + PAINT, { ...uniforms, uFound: V(null) }) };
}
