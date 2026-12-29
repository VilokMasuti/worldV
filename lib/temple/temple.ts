// What we see: black Krishna floats in a round stone well without an end, as in the great stepwells of India. We look up, and
// row after row of his ten avatars rises past him until the dark swallows it. The chakra behind him is the only light.
// Everything is measured in heights of the statue. He and the chakra always look at us, the well leans back around them.
import * as THREE from "three";
import { fsMaterial, NOISE, V } from "./vendor/arrow-post.js";
import { STONE } from "./stone";

export const STATUE = { z: 0.75, wide: 0.6548, deep: 0.079 }; // his picture is 1.183 times as high as he is
// The ring stands between him and the wall. Its middle is behind his face
export const SUN = { y: 0.86, z: 0.56, radius: 0.235 };
// The well: its radius, how many stones stand around it in a row of small and of large ones, and which row is behind him
const WELL = { radius: 5.2, small: 40, large: 20 };

// When which part of him goes: all of him together, grain by grain and in soft clouds, so no part of him is ever left alone. The temple uses it too
export const ORDER = /* glsl */ `
  float grainAt(vec2 cell) { return fract(sin(dot(floor(cell), vec2(12.9898, 78.233))) * 43758.5453); }
  float orderOf(vec2 at) { return 0.22 + 0.10 * at.y + 0.22 * gn(at * vec2(4.0, 7.0), 0, 71) + 0.46 * grainAt(at * vec2(420.0, 760.0)); }
  // The ten return into him as sand: all of them together, and each one from its far side towards him, in clouds. at: a place in its picture.
  // One grain can be this much later than its neighbour
  const float GRAIN = 0.42;
  float orderOfTen(vec2 at, float pair, vec4 kind) { return 0.03 * (4.0 - pair) + 0.34 * at.x + 0.24 * gn(at * vec2(4.0, 7.0) + pair * 7.0, 0, 71) + 0.12; }
  float homeOf(float home) { return mix(-0.20, 1.52, home); }
  // Only the face, the chest and the raised arm have light, like in an old painting. The rest belongs to the one dark body behind him
  float lightOn(vec2 at, vec4 kind) {
    vec2 d = vec2((at.x - kind.x) * kind.z, at.y - kind.y + 0.055); d /= vec2(0.24, d.y > 0.0 ? 0.36 : 0.23);
    return mix(0.13, 1.30, exp(-dot(d, d)));
  }
  float frontOf(float gone) { return mix(-0.25, 1.35, gone); }`;
// The branch with the leaves on the screen, for the light on the wall and for the grains that become its leaves
export const BRANCH = /* glsl */ `
  float branchSize(float aspect) { return clamp(aspect * 0.98, 1.25, 1.75); }
  vec2 branchRoot(float aspect) { return vec2(aspect + 0.06, 0.98); }`;

const LIGHT = /* glsl */ `
  ${NOISE}
  uniform sampler2D uBody;
  uniform vec3 uEye, uDoor; uniform float uPower, uTurn; // the light of the door: its place and its strength
  uniform vec2 uTan; uniform float uShift, uFrame, uTime, uRun, uGrow; // how far the ring is lit, and how strong it burns
  const float Z = ${STATUE.z.toFixed(3)};
  const vec3 FIRE = vec3(1.0, 0.50, 0.165); const float PI = 3.14159265;

  float dither(float n) { return fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * mod(uFrame + n, 64.0), vec2(0.06711056, 0.00583715)))); }
  vec3 lookAt(vec2 at) { return vec3((at * 2.0 - 1.0) * uTan + vec2(-uEye.x / (uEye.z - Z), uShift), -1.0); } // wherever our eye goes, he stays in the middle
  vec2 onBody(vec2 p) { return vec2(p.x / ${STATUE.wide.toFixed(4)} + 0.478, p.y / 1.183 + 0.078); }
  const vec3 SUN = vec3(0.0, ${SUN.y}, ${SUN.z});
  // The ring as a few lights. Each one starts when the fire has come past it
  vec3 ringAt(float way) { float a = -2.4504 - way * 6.2831853 + uTurn; return SUN + vec3(cos(a), sin(a), 0.0) * ${(SUN.radius * 1.08).toFixed(4)} ; }
  float ringOn(float way) { return smoothstep(-0.03, 0.05, uRun - way) * (0.22 + 0.78 * uGrow); }
  float bodyAt(vec2 at, float blur) {
    vec2 out_ = max(abs(at - 0.5) - 0.5, 0.0);
    return textureLod(uBody, clamp(at, 0.0, 1.0), blur).a * (1.0 - smoothstep(0.0, 0.012 * exp2(max(blur - 3.0, 0.0)), out_.x + out_.y));
  }
`;

// The air: thin smoke in which his shadow stands as well, not only on the wall. Red is in front of him, green behind him
const airFrag = /* glsl */ `
  ${LIGHT} in vec2 vUv; out vec4 o;
  void main() {
    vec3 dir = lookAt(vUv), from = uDoor; float start = dither(0.0); vec2 sum = vec2(0.0);
    const int STEPS = 18;
    for (int i = 0; i < STEPS; i++) {
      float z = 2.5 * (1.0 - (float(i) + start) / float(STEPS));
      vec3 p = uEye + dir * (uEye.z - z), to = from - p;
      float away = dot(to, to), lit = 1.0;
      if (z < Z) { float t = (Z - z) / (from.z - z); lit = 1.0 - bodyAt(onBody(p.xy + to.xy * t), 3.5); }
      float smoke = 0.55 + 0.9 * gn(p.xy * 2.2 + vec2(uTime * 0.03, -uTime * 0.07), 0, 81) + 0.45 * gn(p.xy * 5.0 + vec2(z * 3.0, -uTime * 0.12), 0, 83);
      float light = uPower * lit * max(smoke, 0.08) / (away + 0.10);
      // The ring is behind him, so his shadow falls through the smoke towards us
      for (int k = 0; k < 2; k++) {
        float way = (float(k) + start) * 0.5; vec3 at = ringAt(way), d = at - p; float shown = 1.0;
        if (z > Z) shown = 1.0 - bodyAt(onBody(mix(p.xy, at.xy, (z - Z) / (z - at.z))), 3.0);
        light += 1.5 * ringOn(way) * shown * max(smoke, 0.08) / (dot(d, d) * 1.6 + 0.10);
      }
      if (z > Z) sum.x += light; else sum.y += light;
    }
    o = vec4(sum * 2.5 / float(STEPS), 0.0, 1.0);
  }`;
const softFrag = /* glsl */ `
  in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uStep;
  void main() { vec4 s = vec4(0.0); float w = 0.0; for (int i = -5; i <= 5; i++) { float k = exp(-float(i * i) / 11.0); s += texture(uT, vUv + uStep * float(i)) * k; w += k; } o = s / w; }`;

// The rows of stones, for the wall and for the dust that leaves it
const ROWS = /* glsl */ `
  uniform highp sampler2DArray uStones, uGolden; uniform vec3 uWell; uniform float uInto, uTop, uSpin, uPixel; // uPixel is how large one pixel is at the distance 1
  const float R = ${WELL.radius.toFixed(2)}, SHAPE = ${(STONE.high / STONE.wide).toFixed(4)}, SMALL = ${WELL.small.toFixed(1)}, LARGE = ${WELL.large.toFixed(1)};
  const float LOW = 6.2831853 * R / SMALL * SHAPE, TALL = 6.2831853 * R / LARGE * SHAPE, REST = 6.2831853 * R / LARGE * 0.3125, MOST = 0.14 * 6.2831853 * R / LARGE; // MOST is how far the carving can stand out
  // uWell: how far we look up (an angle), how far its middle is behind us, and how high the rows begin
  vec3 toWell(vec3 p) { float c = cos(uWell.x), s = sin(uWell.x); p -= uEye; return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); } // y goes up along the well
  vec3 fromWell(vec3 d) { float c = cos(uWell.x), s = sin(uWell.x); return vec3(d.x, d.y * c + d.z * s, -d.y * s + d.z * c); }

  float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // The large ones stand in a planned order, counted from the front to both sides: no two that face each other are the same,
  // and at the sides, where they lie, are the ones with the clearest outline
  const int ORDER[20] = int[20](9, 3, 2, 0, 6, 4, 5, 7, 9, 8, 1, 4, 2, 6, 0, 9, 5, 3, 8, 1);
  float who; // a number for every single avatar
  float spin(float kind) { return uSpin * (0.35 + 0.65 * chance(vec2(kind, 21.0))); }
  float tone; vec3 place_; // every niche has its own age, some are darker. And where on which stone we are, for the gold

  // The well narrows like the carved dome of a temple, up to one point behind the chakra. Everything is a smaller copy of what
  // came before it, so there is no last stone. "part" is how large the copy is at this height, "climb" how far up the wall that is
  float part(float y) { return max(1.0 - y / uTop, 0.004); }
  float climb(float y) { return -length(vec2(uTop, R)) * log(part(y)); }

  // How far the carving stands out here, its slopes, and how clean and open it is. "seen" is how much of the wall one pixel covers
  vec4 carvingAt(vec3 q, float seen) {
    // A row of small stones, a course of plain blocks, small ones again, then a row of large ones. After one turn round the wall
    // this group meets the next one, so the whole temple is a single row that winds up for ever, like a conch or a galaxy
    const float GROUP = LOW * 2.0 + REST + TALL, LEAN = GROUP / (6.2831853 * R);
    float angle = atan(q.x, -q.z), height = climb(q.y), up = height + uWell.z + LEAN * R * angle, group = floor(up / GROUP), y = up - group * GROUP, kind = 0.0, high = LOW, many = SMALL;
    angle -= LEAN * height / R; // the stones stand straight on the winding row
    if (y > LOW * 2.0 + REST) { y -= LOW * 2.0 + REST; kind = 2.0; high = TALL; many = LARGE; } else if (y > LOW + REST) { y -= LOW + REST; kind = 1.0; }
    else if (y > LOW) {
      float w = 6.2831853 * R / LARGE; tone = 0.62; who = 0.0; vec2 at = vec2((angle + spin(0.5)) / 6.2831853 * LARGE, ((y - LOW) / REST + 2.0) / 5.0); // the picture holds five courses
      place_ = vec3(at, 10.0); vec4 cut = textureGrad(uStones, vec3(fract(at.x), at.y, 10.0), vec2(seen / w, 0.0), vec2(0.0, seen / w / SHAPE)) * vec4(w * 0.62, 0.8, 0.8, 1.0);
      return vec4(cut.x, cut.y + LEAN * cut.z, cut.z - LEAN * cut.y, cut.w);
    }
    // Every stone has one number along the whole winding row, so nothing breaks where the turn begins again
    float along = (angle + spin(kind)) / 6.2831853 * many + 0.5 * kind + 0.5, place = floor(along), wide = 6.2831853 * R / many, x = along - place, number = place - many * group;
    // Steps of 3 or 7 meet all ten, and some look the other way
    float layer = mod(number * (kind < 0.5 ? 3.0 : 7.0) + floor(number / 10.0) * 3.0 + kind * 4.0, 10.0);
    if (many == LARGE) layer = mod(float(ORDER[int(mod(number, 20.0))]) + 3.0 * floor(number / 20.0), 10.0);
    vec2 own = vec2(mod(number, 977.0), kind);
    float turned = chance(own) < 0.5 ? -1.0 : 1.0;
    who = chance(own + vec2(3.0, 1.0));
    tone = mix(1.0, mix(0.62, 1.18, chance(own + vec2(7.0, 5.0))), smoothstep(0.09, 0.16, 0.5 - abs(x - 0.5)));
    place_ = vec3(0.5 + (x - 0.5) * turned, y / high, layer);
    vec4 cut = vec4(1.0, turned, 1.0, 1.0) * textureLod(uStones, place_, max(log2(seen * float(textureSize(uStones, 0).x) / wide), 0.0)) * (many == LARGE ? vec4(wide * 0.62, 0.72, 0.72, 1.0) : vec4(wide, 1.0, 1.0, 1.0));
    return vec4(cut.x, cut.y + LEAN * cut.z, cut.z - LEAN * cut.y, cut.w);
  }
  vec4 carving(vec3 q, float seen) { float s = part(q.y); return carvingAt(q, seen / s) * vec4(s, 1.0, 1.0, 1.0); }
`;

const sceneFrag = /* glsl */ `
  ${LIGHT}
  in vec2 vUv; out vec4 o;
  uniform sampler2D uShape, uDeep, uAir, uChakra; uniform float uGlow, uFog, uSmoke, uFall, uLight, uSpread, uFill, uLow, uRound, uHot;
  uniform vec3 uPort; uniform vec2 uBack; uniform float uWheel, uHeaven, uBlessed, uFloor, uGone, uHush, uAim, uEdge, uMatte, uDry, uFeather, uGild, uBeyond, uVeil, uSleep, uNight, uDawn, uPlain, uLeaf, uGust; uniform vec2 uSway; uniform vec3 uPage; uniform sampler2D uLimbNear, uLimbFar, uTenth, uGod, uCosmos; uniform vec2 uStands; // how wide the great face is and where its tilak ends, in screen heights from the middle

  // Light on a rough surface: the soft part and the shine (GGX)
  vec3 lit(vec3 n, vec3 v, vec3 l, vec3 colour, vec3 mirror, float rough) {
    vec3 h = normalize(v + l); float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.02), nh = max(dot(n, h), 0.0), a = rough * rough, a2 = a * a;
    float d = nh * nh * (a2 - 1.0) + 1.0, k = a * 0.5;
    float shine = a2 / (PI * d * d) / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
    return (colour / PI + (mirror + (1.0 - mirror) * pow(1.0 - max(dot(v, h), 0.0), 5.0)) * shine) * nl;
  }

  ${ORDER} ${BRANCH}
  const int RAYS = RAYS_;
  ${ROWS}
  // The air itself is lit by the chakra: the sum of its light along our look, exactly for a point of light in thin haze
  vec3 haze(vec3 ray, vec3 to, float far) {
    float along = dot(to, ray), aside = sqrt(max(dot(to, to) - along * along, 0.0) + 0.05);
    return FIRE * uGlow * uGrow * (atan((far - along) / aside) + atan(along / aside)) / aside;
  }

  // The shadow of a real tree on the wall: clear leaves in front, softer ones behind, each in its own wind.
  // Adapted from Daylight-shader (amalrahman9633) and komorebi-light (sandypjoshi), both MIT, see vendor/LICENSES.txt
  float leafMask(sampler2D mask, vec2 at, float radius) {
    float blur = log2(max(radius * 768.0 * 0.36, 1.0)), start = dither(3.0) * 6.283, sum = 0.0;
    for (int i = 0; i < 20; i++) {
      float a = float(i) * 2.39996 + start; vec2 spot = at + radius * sqrt((float(i) + 0.5) / 20.0) * vec2(cos(a) * 0.75, sin(a));
      vec2 inside = smoothstep(vec2(0.0), vec2(0.30, 0.10), spot) * smoothstep(vec2(0.0), vec2(0.04), 1.0 - spot);
      sum += textureLod(mask, spot, blur).r * inside.x * inside.y;
    }
    return sum / 20.0;
  }
  float limb(sampler2D mask, vec2 at, vec2 pivot, float size, float swing, float softness) {
    vec2 from = vec2(pivot.x - at.x, at.y - pivot.y) / size; from = mat2(cos(swing), sin(swing), -sin(swing), cos(swing)) * from;
    float reach = length(from); // the tips tremble, the thick wood stays calm
    from += vec2(gn(from * 14.0 + vec2(uTime * 1.3, 0.0), 0, 31), gn(from * 14.0 + vec2(13.1, uTime * 1.1), 0, 33)) * 0.018 * (0.3 + uGust) * reach;
    return leafMask(mask, vec2(from.x * 0.75, from.y + 0.5), softness * (0.15 + reach)) * mix(1.5, 0.75, smoothstep(0.15, 1.0, reach));
  }
  // How much daylight the leaves let through here
  vec3 leaves(vec2 bend) {
    if (uLeaf <= 0.0) return vec3(1.0);
    float aspect = uTan.x / uTan.y, size = branchSize(aspect); vec2 at = vec2(vUv.x * aspect, vUv.y) + bend, root = branchRoot(aspect);
    float open_ = (1.0 - 0.78 * limb(uLimbNear, at, root, size, 0.45 + uSway.x, 0.0042)) * (1.0 - 0.42 * limb(uLimbFar, at, root + vec2(0.1, 0.02) * size, size * 1.3, 0.59 + uSway.y, 0.0130));
    return mix(vec3(1.0), vec3(0.13, 0.105, 0.07), clamp(1.0 - open_, 0.0, 0.85) * uLeaf * smoothstep(0.0, 0.20, vUv.y));
  }

  // White stone with this much light on it. The film look bends bright colours, so full light is mixed towards the exact white of the page
  vec3 white(vec3 light) { float s = dot(light, vec3(0.3, 0.59, 0.11)); return light * mix(uPage.g * vec3(1.0, 0.93, 0.82), uPage, s * s * s); }

  // The same stone in daylight is white, and a tree stands somewhere outside. The far end is only light
  vec3 morning(vec3 n, float open, float age, float small) {
    n = fromWell(n); float sky = 0.42 + 0.58 * clamp(dot(n, normalize(vec3(0.55, 0.65, 0.55))), 0.0, 1.0), far = (1.0 - smoothstep(0.12, 0.55, small));
    vec3 stone = mix(sky * open * mix(0.85, 1.0, age) * mix(vec3(1.0, 0.97, 0.93), vec3(1.0), open), vec3(1.0), max(uPlain, far)) * mix(vec3(1.0, 0.76, 0.46), vec3(1.0), smoothstep(0.30, 0.95, uDawn)); // the first light is still his gold
    return white(leaves(n.xy * 0.015 * (1.0 - uPlain) * (1.0 - far)) * stone);
  }

  vec3 wall(vec3 dir, vec3 from, float power) {
    vec3 ray = toWell(uEye + normalize(dir)), c = vec3(0.0, 0.0, uWell.y); float flat_ = dot(ray.xz, ray.xz), b = dot(c.xz, ray.xz), cc = dot(c.xz, c.xz);
    // Far up everything is only his light
    vec2 aside_ = uEye.xy + dir.xy * (uEye.z - SUN.z) - SUN.xy; vec3 beyond = FIRE * vec3(1.0, 0.92, 0.80) * uGrow * uBeyond * (exp(-length(aside_) * 2.6) + 0.04) * (1.0 - uNight);
    if (uPlain >= 1.0) return white(leaves(vec2(0.0))); // the wall is smooth and white, nothing is left to look for
    // Where our look meets the cone: first as far as the carving stands out, then the wall itself
    vec2 slope = vec2(R - MOST, R) / uTop, a_ = flat_ - slope * slope * ray.y * ray.y, b_ = b + slope * slope * uTop * ray.y, c_ = cc - slope * slope * uTop * uTop;
    vec2 hit = -c_ / (b_ + sqrt(max(b_ * b_ - a_ * c_, 0.0))); float near_ = hit.x, far_ = hit.y, k_ = slope.y;
    if (part(ray.y * far_) < 0.02) return uDawn > 0.0 ? mix(beyond, white(leaves(vec2(0.0))), smoothstep(0.0, 1.0, uDawn * 2.2)) : beyond;
    // Up there we see the stones from their edge, so one pixel covers more of them
    float seen = uPixel * far_ / length(dir) / sqrt(clamp(flat_ + k_ * k_, 0.05, 1.0));
    // Where we really hit the carving: first in steps, then exactly
    float t = near_, before = near_, shell = far_ - near_;
    for (int i = 0; i < STEPS_; i++) {
      vec3 q = c + ray * t; float s = part(q.y), above = R * s - length(q.xz) - carving(q, seen).r;
      if (above <= 0.0 || t >= far_) break;
      before = t; t += clamp(above * 0.35 / max(sqrt(flat_), 0.25), 0.0025 * s, shell / 16.0);
    }
    for (int i = 0; i < 7; i++) {
      float m = 0.5 * (before + t); vec3 q = c + ray * m;
      if (carving(q, seen).r >= R * part(q.y) - length(q.xz)) t = m; else before = m;
    }
    vec3 q = c + ray * t, round_ = vec3(normalize(q.xz), 0.0).xzy, inward = normalize(-round_ - vec3(0.0, k_, 0.0)), upward = normalize(vec3(0.0, 1.0, 0.0) - round_ * k_), p = fromWell(q - c) + uEye, v = -ray; vec4 cut_ = carving(q, seen); float gild = 0.0;
    // From here on everything is counted in the well, also the light
    vec3 east = cross(vec3(0.0, 1.0, 0.0), -round_), n = normalize(inward - (east * cut_.y + upward * cut_.z) * (1.0 - uPlain)), into = vec3(0.0, uInto, 0.0), sun = toWell(SUN) + c + into; // the light goes into the well behind him, so the rings round him are the brightest
    float open = cut_.a, age = tone;
    gild = textureLod(uGolden, place_, max(log2(seen * 512.0 / (6.2831853 * R / LARGE)), 0.0)).r;

    float small = part(q.y), star_ = who; gild *= 1.0 - uNight * step(place_.y, 0.234); // in the universe the tiny figures below each avatar would be a chain of dots
    gild *= mix(1.0, smoothstep(0.024, 0.056, 6.2831853 * R / SMALL * small / (t * min(uTan.y, uTan.x) * 2.0)), uNight); // and what is too small to be read as an avatar sinks into the dark
    if (uDawn >= 1.0) return morning(n, open, age, small);
    // The chakra is a ring, not a point, so we look from here at several places of it and the edges become soft
    float away = length(sun - q), long_ = min(1.8, away * 0.8), shade = 0.0, first = dither(7.0);
    // These rays are the dearest part of the picture, so none is sent where the light cannot arrive or cannot be seen
    int rays = dot(n, normalize(sun - q)) < -0.12 || uNight * (1.0 - gild) > 0.97 ? 0 : RAYS;
    for (int ray_ = 0; ray_ < rays; ray_++) {
      if (ray_ == 2 && (shade < 0.001 || shade > 1.999)) { shade *= float(RAYS) * 0.5; break; } // two that agree are enough
      vec3 to = normalize(toWell(mix(SUN, ringAt((float(ray_) + first) / float(RAYS)), 0.8)) + c + into - q); float k = 0.004 * small, clear = 1.0;
      for (int i = 0; i < 40; i++) {
        vec3 s = q + to * k; float size = part(s.y), stands = R * size - length(s.xz);
        if (stands > MOST * size || k > long_) break;
        float over = stands - carving(s, seen).r;
        clear = min(clear, clamp(0.5 + 0.5 * (over + 0.002 * size) / (0.003 * size + 0.02 * k), 0.0, 1.0));
        if (clear <= 0.0) break;
        k += clamp(over * 0.7, 0.0035 * size + 0.03 * k, 0.09);
      }
      shade += clear;
    }
    shade /= float(RAYS);
    // It runs there and back again, so its two ends meet and no seam is left in the wall
    vec2 paint = vec2(abs(mod(atan(q.x, -q.z) + 0.5 * PI, 2.0 * PI) - PI) * R, climb(q.y) + uWell.z) + (R - length(q.xz) / small) * vec2(1.7, 1.3) + 40.0; // with the depth, so the grain does not smear on the sides
    float patch_ = fbm(paint * 0.7, 0, 4, 91), grain = fbm(paint * 34.0, 0, 2, 93);
    vec3 colour = mix(vec3(0.27, 0.27, 0.26), vec3(0.43, 0.29, 0.20), smoothstep(-0.35, 0.35, fbm(paint * 0.33, 0, 3, 95))) * (1.0 + 0.5 * patch_ + 0.14 * grain) * age * mix(1.0, open, 0.6); // grey stone with warm veins of rust
    // Water has run down the wall for a thousand years
    colour *= 1.0 - 0.45 * smoothstep(0.05, 0.55, fbm(paint * vec2(3.2, 0.28), 0, 4, 97)) + 0.12 * fbm(paint * 90.0, 0, 2, 99);
    // Oil and hands have made the high places smooth
    float rough = clamp(uMatte - 0.05 * open - 0.08 * patch_ + 0.08 * grain, 0.4, 1.0);
    // Where his light is strong, the avatars are gold. Its border is not a clean line, it creeps over the stone
    gild *= (1.0 - smoothstep(0.0, 1.0, (away - uGild) / 5.0 + 0.55 * fbm(paint * 1.1, 0, 4, 47) + 0.25 * fbm(paint * 7.0, 0, 3, 49)));
    colour *= 1.0 - 0.985 * uNight * (1.0 - gild);
    colour = mix(colour, vec3(0.52, 0.27, 0.075) * (0.7 + 0.3 * age), gild); rough = mix(rough, 0.46 + 0.10 * patch_, gild); vec3 mirror = mix(vec3(0.030), vec3(1.0, 0.62, 0.24) * mix(0.20, 0.62, open), gild);
    vec3 light = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      vec3 at_ = ringAt((float(i) + 0.5) / 8.0), l = toWell(at_) + c + into - q; float d2 = dot(l, l);
      light += lit(n, v, l / sqrt(d2), colour, mirror, rough) / (d2 * uSpread + d2 * d2 * uFall + 1.3);
    }
    // A wheel shines to where it looks, not to its sides, and he stands before it. So the wall behind him is lit and what is near us stays dark
    float behind = dot(normalize(p - SUN), normalize(vec3(0.0, uAim, -1.0)));
    light *= mix(FIRE * vec3(1.0, 1.12, 1.55), vec3(0.62, 0.55, 0.47), uSleep * smoothstep(uGild, uGild + 7.0, away)) * uLight * uGrow * shade * open * mix(uLow, 1.0, smoothstep(uBack.x, uBack.y, behind));
    light *= 1.0 - 0.40 * gild; // the avatars in the wall are carved gold, they must not burn like flames
    // Stones that we see only from their edge are not readable, so they stay in the dark
    light *= mix(1.0, smoothstep(0.12, 0.72, dot(v, inward)), uEdge);
    // The universe: only the avatars shine, thicker along the arms of a spiral, and each one in its own rhythm
    if (uNight > 0.0) {
      light *= (1.0 - 0.97 * uNight * (1.0 - gild)); // the stone itself is gone
      float arm = 0.5 + 0.5 * cos(2.0 * atan(q.x, -q.z) + uSpin * 1.3 + 0.62 * climb(q.y)), beat = 0.75 + 0.25 * sin(uTime * (0.5 + star_ * 1.4) + star_ * 40.0);
      vec3 star = mix(vec3(1.0, 0.47, 0.13), vec3(1.0, 0.64, 0.29), smoothstep(0.6, 1.0, star_));
      light = light * mix(1.0, 0.12 + 1.1 * arm, uNight) + star * gild * open * uNight * beat * (0.03 + 1.7 * arm * arm * arm) * (0.3 + 0.7 * star_ * star_) * (0.04 + 1.1 * pow(max(dot(n, normalize(v + 1.3 * upward)), 0.0), 2.5));
    }
    // What comes back from all the lit stones, and a breath of cold light so that the dark ones are not lost
    float reach = 1.0 / (1.0 + 0.10 * away * away);
    light += colour * open * open * (FIRE * vec3(1.0, 0.75, 0.55) * 0.03 * reach + vec3(0.75, 0.90, 1.0) * uFill * (0.45 + 0.55 * max(dot(n, normalize(vec3(-0.5, 0.75, 0.6))), 0.0)));
    // Few of them are bright, most are far and faint, as with real stars. And all of it steps back before the ten
    light *= mix(1.0, uHush * (0.05 + 0.95 * star_ * star_ * star_), uNight);
    // The air of the well lies between us and what is far away
    light *= exp(-uFog * t);
    light = mix(light + haze(ray, sun - c - into, t) * (1.0 - uNight), beyond, uVeil * (1.0 - smoothstep(0.10, 0.75, small))); // the smallest rings are lost in his light
    if (uDawn > 0.0) light = mix(light, morning(n, open, age, small), smoothstep(0.0, 1.0, uDawn * 2.2 - min(small, 1.2))); // the morning pours in from the far end, down to us
    return light;
  }

  // He is polished black stone. His robe and what he wears are gold
  vec4 him(vec2 at, vec3 p, vec3 v, vec3 from, float power, float blur) {
    vec4 seen = textureLod(uBody, at, blur); float there = bodyAt(at, blur); if (there < 0.004) return vec4(0.0);
    vec2 px = exp2(blur) / vec2(textureSize(uBody, 0));
    const vec3 GREY = vec3(0.3, 0.59, 0.11);
    #define CUT(d) (dot(textureLod(uBody, at + d, blur).rgb, GREY) / max(textureLod(uBody, at + d, blur).a, 0.05))
    vec3 paint = seen.rgb / max(seen.a, 0.05); float cut = dot(paint, GREY); there = min(there * 1.08, 1.0);
    vec4 wide = textureLod(uBody, at, blur + 2.5); float inner = smoothstep(0.75, 1.0, textureLod(uBody, at, blur + 2.0).a);
    float robe = smoothstep(0.35, 0.60, (wide.r - wide.b) / (wide.r + 0.03)) * (1.0 - smoothstep(0.605, 0.625, at.y)), feather = smoothstep(0.885, 0.90, at.y) * smoothstep(0.51, 0.53, at.x);
    // Between the folds the picture is black. There it is still cloth, only dark
    vec4 around = textureLod(uBody, at, blur + 5.0); robe = max(robe, smoothstep(0.20, 0.40, (around.r - around.b) / (around.r + 0.03)) * (1.0 - smoothstep(0.585, 0.605, at.y)) * smoothstep(0.20, 0.23, at.y));
    float metal = max(robe, smoothstep(0.38, 0.62, cut) * inner * step(at.y, 0.835) * (1.0 - robe));
    vec2 fine = vec2(CUT(vec2(-px.x, 0.0)) - CUT(vec2(px.x, 0.0)), CUT(vec2(0.0, -px.y)) - CUT(vec2(0.0, px.y))) * 0.7 * smoothstep(0.5, 1.0, seen.a) / exp2(blur * 0.6);
    float soft = max(0.0, blur + log2(float(textureSize(uShape, 0).y) / float(textureSize(uBody, 0).y)));
    vec3 n = textureLod(uShape, at, soft).rgb * 2.0 - 1.0; n = normalize(vec3(n.xy + fine, max(n.z, 0.06)));
    float high = texture(uDeep, at).r * ${STATUE.deep.toFixed(2)};
    p.z += high; vec3 to = from - p; float away = dot(to, to); vec3 l = to / sqrt(away);
    // His arm throws a shadow on his chest, and his brow on his eyes
    float shade = 1.0, start = dither(11.0);
    for (int i = 0; i < 16; i++) {
      float k = (float(i) + 0.3 + start) / 16.0; k *= k; vec3 q = p + l * k * 0.42; vec2 a = onBody(q.xy); if (q.z > Z + 0.09) break;
      float over = Z + textureLod(uDeep, a, 0.0).r * ${STATUE.deep.toFixed(2)} * step(0.5, textureLod(uBody, a, 1.0).a) - q.z - 0.004;
      shade = min(shade, 1.0 - clamp(over / (0.006 + 0.09 * k), 0.0, 1.0));
    }
    float old = mix(1.0, pow(clamp(cut * 3.0, 0.0, 1.0), 0.8), robe); // in the deep lines the gold is dark
    vec3 gold = mix(vec3(0.50, 0.20, 0.045), vec3(1.0, 0.70, 0.30), old);
    vec3 skin = vec3(0.010, 0.010, 0.012), own = mix(skin, gold * 0.16, metal), mirror = mix(vec3(0.075), gold, metal) * mix(1.0, 0.55, uDry);
    float rough = min(mix(0.34, mix(0.62, 0.30, old), metal) + 0.16 * uDry + 0.10 * fbm(at * vec2(150.0, 270.0), 0, 3, 41), 0.95), fall = power * 0.90 / (away + 0.44);
    vec3 light = (lit(n, v, l, own, mirror, rough) + 0.45 * lit(n, v, l, vec3(0.0), mirror, min(rough * 1.9, 0.95))) * shade * fall * FIRE;
    // Metal shows what is around it: the lit floor below, the wall beside him, the dark temple in front
    vec3 r = reflect(-v, n); float down = (1.0 - smoothstep(-0.75, 0.15, r.y)), wall_ = (1.0 - smoothstep(-0.6, 0.25, r.z)), over_ = smoothstep(-0.2, 1.0, dot(normalize(r.xy + 0.001), normalize(from.xy - p.xy)));
    light += mirror * FIRE * vec3(1.0, 0.8, 0.6) * (power + 1.5 * uGrow) * (0.022 * down + 0.020 * wall_ * over_ + 0.004) * (0.35 + 0.65 * old);
    // The lit wall stands all round him, also in front, and polished stone shows it as wide soft light
    vec3 round_ = lit(n, v, normalize(vec3(-0.75, 0.10, 0.65)), skin, mirror, 0.42) + 0.45 * lit(n, v, normalize(vec3(0.80, -0.15, 0.55)), skin, mirror, 0.50) + 0.35 * lit(n, v, normalize(vec3(0.0, -0.8, 0.6)), skin, mirror, 0.55);
    light += round_ * FIRE * vec3(1.0, 1.05, 1.25) * uRound * uGrow * (1.0 - 0.8 * robe) * (1.0 - feather) * (1.0 - 0.9 * (1.0 - smoothstep(0.58, 0.62, at.y)) * smoothstep(0.19, 0.23, at.y)); // between the folds of the robe it is dark
    light += (lit(n, v, normalize(vec3(0.0, 1.0, 0.30)), own, mirror, rough) * 1.6 + mirror * 0.05 * smoothstep(0.2, 1.0, n.y)) * vec3(1.0, 0.66, 0.36) * uHeaven * (1.0 - 0.72 * robe); // the light from above
    // His face is the one of the picture, calm and dark, with the tilak it has. The light from above lets it be seen
    float face = 1.0 - smoothstep(0.5, 2.3, length((at - vec2(0.4725, 0.826)) / vec2(0.054, 0.032)));
    light = mix(light, pow(cut, 1.55) * vec3(1.0, 0.74, 0.50) * (0.30 * uGrow + 1.5 * uBlessed + 0.5 * uHeaven), face); // its light only, the dark of the picture has a green tint
    light += pow(paint, vec3(2.2)) * feather * inner * (0.5 * fall + 0.35 * uGrow) * uFeather;
    // The ring is behind him. His outline burns, most where it looks at the ring, and nothing of it comes to his front
    vec2 out_ = p.xy - SUN.xy; float away2 = max(length(out_) - ${(SUN.radius * 0.9).toFixed(3)}, 0.0), way = fract((-2.4504 - atan(out_.y, out_.x) + uTurn) / 6.2831853);
    float edge = 1.0 - smoothstep(0.50, 0.985, textureLod(uBody, at, blur + 1.6).a), faces = clamp(dot(n.xy, normalize(-out_ + 0.0001)) * 0.9 + 0.32, 0.0, 1.2);
    float burns = mix(ringOn(way), 0.22 + 0.78 * uGrow, smoothstep(0.5, 1.0, uRun)) * smoothstep(0.0, 0.1, uRun) / (1.0 + 2.5 * away2 * away2);
    light += FIRE * burns * (vec3(1.0, 0.72, 0.5) * 0.7 * pow(edge, 2.2) * faces + mirror * 0.9 * faces * pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0) + vec3(1.0, 0.5, 0.2) * robe * 0.45 * cut * smoothstep(0.05, 0.28, abs(at.x - 0.47)));
    light += vec3(0.22, 0.52, 1.0) * uHeaven * pow(edge, 1.6) * (0.10 + 0.9 * max(n.y, 0.0)) * 0.55 * (1.0 - robe); // the blue night behind him lies on his outline
    // His feet with their anklets are the ones of the picture too, and the robe is yellow silk
    float feet = 1.0 - smoothstep(0.185, 0.215, at.y); light = mix(light, (pow(paint, vec3(2.2)) * vec3(3.3, 1.55, 0.58) * (1.0 - 0.75 * edge) + vec3(0.012, 0.008, 0.005) + round_ * FIRE * 0.9) * uGrow, feet);
    light *= mix(vec3(1.0), vec3(1.75, 1.88, 1.15), robe * (1.0 - feet));
    float left = orderOf(at) - frontOf(uGone);
    light = mix(light, FIRE * vec3(1.0, 0.62, 0.34) * (0.05 + 0.8 * cut) * uGrow, 0.42 * (1.0 - smoothstep(0.0, 0.10, left)) * step(0.001, uGone)); // every part keeps its own colour until the light reaches it
    light += vec3(1.0, 0.40, 0.09) * 0.8 * exp(-max(left, 0.0) * 30.0) * step(0.001, uGone); there *= smoothstep(0.0, 0.012, left);
    return vec4(light * there, there);
  }

  // The chakra stands behind him like the halo of a temple statue, and its rim burns
  vec4 halo(vec3 dir, vec3 from, float power, vec3 v) {
    vec3 q = uEye + dir * (uEye.z - SUN.z); vec2 p = (q.xy - SUN.xy) / ${SUN.radius}; float r = length(p), px = fwidth(r), inside = 1.0 - smoothstep(1.16, 1.16 + px, r); vec2 dx = dFdx(p) * 0.435, dy = dFdy(p) * 0.435; vec4 seen = vec4(0.0);
    if (r < 1.18) {
      float c = cos(uTurn), s = sin(uTurn); vec2 at = mat2(c, -s, s, c) * p * 0.435 + 0.5; vec4 cut = textureGrad(uChakra, at, dx, dy);
      float carved = dot(cut.rgb, vec3(0.3, 0.6, 0.1)); vec3 gold = vec3(1.0, 0.56, 0.18) * carved * carved, to = from - q; float away = dot(to, to);
      vec3 light = gold * FIRE * power * 0.55 / (away + 0.44);
      float way = fract((-2.4504 - atan(p.y, p.x) + uTurn) / 6.2831853); light += gold * FIRE * (3.0 * ringOn(way) * exp(-abs(1.0 - r) * 5.0) + 0.7 * uGrow * smoothstep(-0.03, 0.05, uRun - way));
      float hot = 0.65 + 0.6 * gn(p * 3.0 + vec2(uTime * 0.12, -uTime * 0.2), 0, 23);
      light += (vec3(1.0, 0.20, 0.018) * 0.9 * smoothstep(0.1, 0.6, carved) + vec3(1.0, 0.46, 0.10) * uHot * carved * carved * carved) * uGrow * hot * smoothstep(-0.05, 0.08, uRun - way) * (0.22 + 1.15 * smoothstep(0.35, 1.0, r));
      seen = vec4(light, cut.a) * inside;
    }
    return seen;
  }

  // Light that falls from above through the air. Whoever stands in its way throws a long shadow into it, so the beams come from the ten themselves
  float himAt(vec2 at) { return bodyAt(onBody((uEye + lookAt(at) * (uEye.z - Z)).xy), 3.0); }
  vec3 heaven() {
    float aspect = uTan.x / uTan.y; vec2 lamp = vec2(0.5, 1.20), way = lamp - vUv, off = way * vec2(aspect, 1.0); float far = length(off), open_ = 0.0, first = dither(17.0);
    for (int i = 0; i < 24; i++) { float k = (float(i) + first) / 24.0; vec2 at = vUv + way * k * 0.85; open_ += at.y > 1.0 ? 1.0 : (1.0 - 0.92 * textureLod(uTenth, at, 0.0).a) * (1.0 - 0.92 * himAt(at)); }
    open_ /= 24.0; float lean = atan(off.x, off.y);
    float beams = 1.0 + 0.55 * gn(vec2(lean * 7.0 + 30.0, uTime * 0.05), 0, 61) + 0.35 * gn(vec2(lean * 19.0 + 30.0, uTime * 0.08), 0, 63), smoke = 1.0 + 0.5 * gn(off * 2.2 + vec2(uTime * 0.03, uTime * 0.05), 0, 65) + 0.3 * gn(off * 5.5 + vec2(-uTime * 0.04, uTime * 0.07), 0, 69);
    float cone = exp(-lean * lean * 2.2) * (0.9 * exp(-far * 3.0) + 0.16 * exp(-far * 0.9)) * smoothstep(1.55, 0.25, far / max(uHeaven * 1.6, 0.01)); // it reaches down slowly
    return mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.66, 0.34), exp(-far * 1.6)) * uHeaven * cone * max(beams, 0.1) * max(smoke, 0.2) * (0.05 + 0.95 * open_ * open_ * open_) * mix(1.75, 2.6, smoothstep(0.5, 1.2, aspect)); // a phone shows only the bright middle of it
  }

  // Behind them all, as large as the sky, sleeps the one they belong to: a dark body full of stars, with the fire of a nebula behind his
  // crowns. His face is the face of the opening. The pictures come from archive/film-tools/cosmos.
  // uGod has four grey tiles: painted light, outline, the edges that catch the fire, tilak. uCosmos has three rows: fire, threads, gas
  float godTile(vec2 at, vec2 tile) { vec2 edge = 4.0 / vec2(textureSize(uGod, 0)); return texture(uGod, (clamp(at, edge, 1.0 - edge) + tile) * 0.5).r; }
  float cosmosRow(vec2 q, float row, float blur) { vec2 at = q / vec2(4.0, 2.375) + 0.5; at = 1.0 - abs(1.0 - mod(at, 2.0)); float edge = 0.004 * exp2(blur); float c = textureLod(uCosmos, vec2(at.x, (clamp(at.y, edge, 1.0 - edge) + row) / 3.0), blur).r; return c * c * 2.0; }
  // The clouds move for ever: two copies flow the same way, and while one starts again only the other one is seen
  float flowing(vec2 q, vec2 way, float row, float speed) { float a = fract(uTime * speed), b = fract(a + 0.5); return mix(cosmosRow(q - way * (a - 0.5), row, 0.0), cosmosRow(q - way * (b - 0.5), row, 0.0), abs(a * 2.0 - 1.0)); }
  vec3 stars(vec2 p, float many) {
    vec2 g = p * many, cell = floor(g); vec4 luck = fract(sin(vec4(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)), dot(cell, vec2(97.3, 157.1)))) * 43758.5453);
    float wide = max(fwidth(p.y) * 0.75, 0.0008) * many * (0.8 + 0.9 * pow(luck.z, 12.0)); vec2 d = g - cell - 0.2 - 0.6 * luck.xy;
    return mix(vec3(1.0, 0.70, 0.42), vec3(0.62, 0.80, 1.0), luck.w) * exp(-dot(d, d) / (wide * wide)) * (0.015 + 6.0 * pow(luck.z, 22.0)) * (0.8 + 0.2 * sin(uTime * (0.6 + 2.0 * luck.w) + luck.x * 40.0));
  }
  // Where fire and blue meet the sum would be violet. There the weaker colour gives way
  vec3 noViolet(vec3 c) { float more = max(min(c.r, c.b) - c.g, 0.0), isBlue = smoothstep(0.30, 0.70, c.b / (c.r + c.b + 1e-5)); return c - more * vec3(min(2.0 * isBlue, 1.0), 0.0, min(2.0 - 2.0 * isBlue, 1.0)); }
  vec3 cosmos(vec3 light) {
    vec2 s = (vUv - 0.5) * vec2(uTan.x / uTan.y, 1.0), q = (s - vec2(0.0, uStands.y)) / uStands.x * (1.0 - 0.004 * sin(uTime * 0.6)), away = q - vec2(0.0, 0.30); float far = length(away);
    float opens = smoothstep(0.0, 0.45, uHeaven), burns = smoothstep(0.0, 0.7, smoothstep(0.20, 0.72, uHeaven) * 2.8 - far * 0.8); // first the stars, then the fire breaks out behind his heads
    float fire = flowing(q, away * 0.16 + vec2(0.03, 0.05), 0.0, 0.022), wisp = flowing(q * 1.25 + 0.4, away * 0.22, 1.0, 0.018); fire *= 0.55 + 1.5 * wisp; fire += 0.30 * wisp * exp(-far * 1.1); fire *= smoothstep(1.7, 0.5, -away.y); // below him the night is blue
    vec3 blaze = mix(vec3(0.62, 0.13, 0.016), vec3(1.0, 0.47, 0.13), smoothstep(0.02, 0.45, fire)) * fire + vec3(0.9, 0.62, 0.30) * fire * fire * 0.16;
    vec3 blue = vec3(0.016, 0.150, 0.43); float threads = flowing(q * 0.95 + vec2(0.7, 0.2), vec2(0.10, 0.04), 1.0, 0.015), gas = cosmosRow(q * 0.7 + vec2(uTime * 0.0015, 0.3), 2.0, 0.0);
    vec3 sky = light + blaze * burns * 0.85 + (blue * (threads * 0.34 + gas * 0.035) + stars(s + uTime * 0.0004, 26.0) + stars(s + 9.0 + uTime * 0.0002, 70.0) * 0.5) * opens * (1.0 - 0.7 * smoothstep(0.0, 0.5, fire * burns));
    vec2 at = (q - vec2(-1.6, -0.85)) / vec2(3.2, 1.9); if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) return sky;
    float there = godTile(at, vec2(1.0, 0.0)) * opens, cut = godTile(at, vec2(0.0)), edge = godTile(at, vec2(0.0, 1.0)), mark = godTile(at, vec2(1.0)); cut *= cut; edge = pow(edge, 3.0);
    // His body is a window into deeper space: other threads and other stars, and they move slower than the sky around him
    float veins = flowing(q * 1.5 + vec2(3.1, 1.2), vec2(-0.05, 0.07), 1.0, 0.012), low = smoothstep(0.25, -0.45, q.y);
    vec3 body = (blue * veins * (0.16 + 0.75 * low) + stars(s + 4.0, 48.0) * 0.6 + stars(s + 17.0, 100.0) * 0.4) * (1.0 - smoothstep(0.02, 0.22, cut));
    body += cut * (vec3(0.007, 0.018, 0.045) + vec3(1.0, 0.45, 0.13) * 0.045 * burns * smoothstep(-0.1, 0.65, q.y)); // just enough light to know his faces
    float glow = cosmosRow(q + normalize(away + 1e-4) * 0.10, 0.0, 5.0); body += vec3(1.0, 0.50, 0.16) * edge * (0.45 + 5.5 * glow) * burns;
    // The tilak burns, and its light lies on his brow and his closed eyes
    vec2 near_ = q - vec2(0.0, 0.03); body += cut * vec3(1.0, 0.38, 0.09) * uBlessed * 0.95 * exp(-dot(near_, near_) * 20.0);
    body += vec3(1.0, 0.40, 0.085) * mark * uBlessed * mix(6.0, 1.2, smoothstep(0.0, 0.14, q.y)) + vec3(1.0, 0.5, 0.2) * mark * 0.05 * opens;
    vec3 flare = vec3(1.0, 0.42, 0.13) * uBlessed * (0.30 * exp(-length(near_) * 11.0) + 0.22 * exp(-abs(near_.y) * 85.0) * exp(-abs(near_.x) * 2.6));
    return noViolet(mix(sky, body + light * 0.08, there)) + flare;
  }

  void main() {
    vec2 see = (vUv - uPort.xy) / uPort.z + 0.5; // through the pupil of his great eye we see all of it, small
    vec3 dir = lookAt(see), from = uDoor, v = normalize(-dir), p; float power = uPower;
    vec3 light;
    light = uNight >= 1.0 && uHush <= 0.0 ? vec3(0.0) : wall(dir, from, power); // in the dark no stone is searched, that is the dearest part
    vec2 air = texture(uAir, see).rg * uSmoke * (1.0 - 0.85 * uNight);
    light += air.y * FIRE * (1.0 - uDawn);
    if (uHeaven > 0.0) {
      light = cosmos(light + heaven() * 0.30);
      // The floor is polished: he and the ten stand in it upside down
      float below = uFloor - vUv.y;
      if (below > 0.0) {
        vec2 other = vec2(vUv.x + 0.0012 * gn(vec2(vUv.x * 60.0, below * 260.0), 0, 67), uFloor + below); float fades = 0.42 * uHeaven * exp(-below * 9.0);
        vec4 tenth = texture(uTenth, other); vec3 look = lookAt(other), at_ = uEye + look * (uEye.z - Z);
        vec4 self = him(onBody(at_.xy), vec3(at_.xy, Z), normalize(-look), from, power, 2.5);
        light = light * (1.0 - fades * tenth.a) + tenth.rgb * fades; light = light * (1.0 - fades * self.a) + self.rgb * fades;
      }
    }
    vec4 ten = texture(uTenth, vUv); light = light * (1.0 - ten.a) + ten.rgb; // the ten stand between the wall and his chakra
    vec4 ring = halo(dir, from, power, v); ring *= uWheel * (1.0 - smoothstep(0.0, 0.28, uDawn)); light = light * (1.0 - ring.a) + ring.rgb;
    vec3 q = uEye + dir * (uEye.z - Z); vec2 at = onBody(q.xy);
    // We walk a little from side to side, and what stands out moves more
    at -= vec2(dir.x / ${STATUE.wide.toFixed(4)}, dir.y - uShift) * (texture(uDeep, at).r - 0.4) * ${STATUE.deep.toFixed(2)} * 0.6;
    float hang = (1.0 - smoothstep(0.25, 0.60, at.y)) * smoothstep(0.10, 0.2, at.y), side = abs(at.x - 0.47);
    at.x += hang * (0.006 + 0.10 * side) * (0.6 * sin(uTime * 0.9 + at.y * 11.0) + 0.4 * sin(uTime * 1.7 + at.y * 23.0 + at.x * 9.0)) * 0.42;
    at.y += hang * side * 0.045 * sin(uTime * 1.1 + at.x * 17.0);
    at = mix(at, vec2(0.47, 0.70), 0.0045 * sin(uTime * 1.05) * (1.0 - smoothstep(0.10, 0.30, length((at - vec2(0.47, 0.70)) * vec2(0.8, 1.6))))); // his chest
    float blur = max(0.0, log2(uPixel * (uEye.z - Z) / 1.183 * float(textureSize(uBody, 0).y)));
    vec4 gold = him(at, vec3(q.xy, Z), v, from, power, blur);
    gold.rgb = mix(gold.rgb, vec3(dot(gold.rgb, vec3(0.3, 0.59, 0.11))) * vec3(1.25, 1.0, 0.8), 0.6 * uDawn); // in daylight the robe is cloth, not fire
    light = light * (1.0 - gold.a) + gold.rgb + air.x * FIRE * (1.0 - uDawn);
    o = vec4(min(light, vec3(40.0)), 1.0);
  }`;

type Parts = Record<"body" | "shape" | "deep" | "stones" | "golden" | "chakra" | "god" | "cosmos", THREE.Texture> & { limbs: THREE.Texture[]; isSmall: boolean };
export type Shared = ReturnType<typeof createTemple>["shared"];

export function createTemple({ body, shape, deep, stones, golden, chakra, god, cosmos, limbs, isSmall }: Parts) {
  const shared = {
    uBody: V(body), uEye: V(new THREE.Vector3(0, 0.35, 5.15)), uDoor: V(new THREE.Vector3(-1.5, 1.7, 2.9)), uPower: V(0), uTurn: V(0),
    uTan: V(new THREE.Vector2(0.44, 0.247)), uShift: V(0.068), uFrame: V(0), uTime: V(0), uRun: V(0), uGrow: V(0),
  };
  const scene = fsMaterial(sceneFrag.replace("RAYS_", isSmall ? "1" : "3").replace("STEPS_", isSmall ? "150" : "260"), { // the shadows on the wall are the dearest part, a phone gets fewer rays and steps
    ...shared,
    uShape: V(shape), uDeep: V(deep), uStones: V(stones), uWell: V(new THREE.Vector3(0.92, 2.8, 0.7)), uLow: V(1.0), uAim: V(0.15),
    uInto: V(11.0), uMatte: V(0.9), uDry: V(0.75), uFeather: V(7), uTop: V(15), uGild: V(7), uSleep: V(0.8), uBeyond: V(0.30),
    uVeil: V(0.7), uSpin: V(0), uNight: V(0), uDawn: V(0), uPlain: V(0), uTenth: V(null), uGod: V(god), uCosmos: V(cosmos), uHush: V(1), uWheel: V(1), uHeaven: V(0), uBlessed: V(0), uStands: V(new THREE.Vector2(0.44, 0.22)), uFloor: V(0.15),
    uGone: V(0), uPort: V(new THREE.Vector3(0.5, 0.5, 1)), uLeaf: V(0), uGust: V(0), uSway: V(new THREE.Vector2()),
    uPage: V(new THREE.Vector3(2.4, 2.2, 1.7)), uLimbNear: V(limbs[0]), uLimbFar: V(limbs[1]), uGolden: V(golden), uEdge: V(0.88),
    uBack: V(new THREE.Vector2(0.55, 1.0)), uRound: V(3.6), uHot: V(3.8), uGlow: V(0.0016),
    uFog: V(0.004), uAir: V(null), uSmoke: V(0.0050), uFall: V(0.0028), uLight: V(6.6), uSpread: V(0.038), uFill: V(0.034),
    uChakra: V(chakra), uPixel: V(0.0005),
  });
  return {
    shared,
    air: fsMaterial(airFrag, shared),
    soft: fsMaterial(softFrag, { uT: V(null), uStep: V(new THREE.Vector2()) }),
    scene,
  };
}
