// What we see: black Krishna floats in a round stone well without an end, as in the great stepwells of India. We look up, and
// row after row of his ten avatars rises past him until the dark swallows it. The chakra behind him is the only light.
// Everything is measured in heights of the statue. He and the chakra always look at us, the well leans back around them.
import * as THREE from "three";
import { fsMaterial, NOISE, V } from "./vendor/arrow-post.js";
import { LARGE_ROW, SUN, WELL } from "./niches";
import { STONE } from "./sizes";

export const STATUE = { z: 0.75, wide: 0.6548, deep: 0.079 }; // his picture is 1.183 times as high as he is

const LIGHT = /* glsl */ `
  ${NOISE}
  uniform sampler2D uBody;
  uniform vec3 uEye, uDoor; uniform float uPower, uTurn; // the light of the door: its place and its strength
  uniform vec2 uTan; uniform float uShift, uFrame, uTime, uRun, uGrow; // how far the ring is lit, and how strong it burns
  const float Z = ${STATUE.z.toFixed(3)};
  const vec3 FIRE = vec3(1.0, 0.50, 0.165); const float PI = 3.14159265;

  #define ASPECT (uTan.x / uTan.y)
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
  float falls(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }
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

// The rows of stones, for the wall
const ROWS = /* glsl */ `
  uniform highp sampler2DArray uStones, uGolden; uniform float uHush; uniform vec3 uWell; uniform float uFirst, uSoft, uEmpty[10]; // uFirst: the first stone of the ten, uEmpty: which of them have left their niche, uSoft: how far the wall is out of focus
  uniform vec4 uSpins; uniform float uInto, uTop, uPixel; // uPixel is how large one pixel is at the distance 1
  const float R = ${WELL.radius.toFixed(2)}, SHAPE = ${(STONE.high / STONE.wide).toFixed(4)}, SMALL = ${WELL.small.toFixed(1)}, LARGE = ${WELL.large.toFixed(1)};
  const float LOW = 6.2831853 * R / SMALL * SHAPE, TALL = 6.2831853 * R / LARGE * SHAPE, REST = 6.2831853 * R / LARGE * 0.3125, MOST = 0.14 * 6.2831853 * R / LARGE; // MOST is how far the carving can stand out
  // uWell: how far we look up (an angle), how far its middle is behind us, and how high the rows begin
  vec3 toWell(vec3 p) { float c = cos(uWell.x), s = sin(uWell.x); p -= uEye; return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); } // y goes up along the well
  vec3 fromWell(vec3 d) { float c = cos(uWell.x), s = sin(uWell.x); return vec3(d.x, d.y * c + d.z * s, -d.y * s + d.z * c); }

  float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // The large ones stand in a planned order, counted from the front to both sides: no two that face each other are the same,
  // and at the sides, where they lie, are the ones with the clearest outline
  const int ORDER[20] = int[20](${LARGE_ROW.join(", ")});
  float spin(float kind) { return kind < 0.25 ? uSpins.x : kind < 0.75 ? uSpins.y : kind < 1.5 ? uSpins.z : uSpins.w; } // every kind of row turns at its own pace
  float tone, empty_; vec3 place_; // every niche has its own age, some are darker. And where on which stone we are, for the gold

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
      float w = 6.2831853 * R / LARGE; tone = 0.62; vec2 at = vec2((angle + spin(0.5)) / 6.2831853 * LARGE, ((y - LOW) / REST + 2.0) / 5.0); // the picture holds five courses
      place_ = vec3(at, 10.0); vec4 cut = textureGrad(uStones, vec3(fract(at.x), at.y, 10.0), vec2(seen / w, 0.0), vec2(0.0, seen / w / SHAPE)) * vec4(w * 0.62, 0.8, 0.8, 1.0);
      return vec4(cut.x, cut.y + LEAN * cut.z, cut.z - LEAN * cut.y, cut.w);
    }
    // Every stone has one number along the whole winding row, so nothing breaks where the turn begins again
    float along = (angle + spin(kind)) / 6.2831853 * many + 0.5 * kind + 0.5, place = floor(along), wide = 6.2831853 * R / many, x = along - place, number = place - many * group;
    // Steps of 3 or 7 meet all ten, and some look the other way
    float layer = mod(number * (kind < 0.5 ? 3.0 : 7.0) + floor(number / 10.0) * 3.0 + kind * 4.0, 10.0);
    if (many == LARGE) { layer = mod(float(ORDER[int(mod(number, 20.0))]) + 3.0 * floor(number / 20.0), 10.0); }
    vec2 own = vec2(mod(number, 977.0), kind);
    float turned = many == SMALL && chance(own) < 0.5 ? -1.0 : 1.0; // the large ones are never mirrored, their hands have a meaning
    tone = mix(1.0, mix(0.62, 1.18, chance(own + vec2(7.0, 5.0))), smoothstep(0.09, 0.16, 0.5 - abs(x - 0.5)));
    place_ = vec3(0.5 + (x - 0.5) * turned, y / high, layer);
    empty_ = 0.0; float slot = (number - uFirst) * 0.5;
    if (uHush > 0.0 && many == LARGE && slot > -0.25 && slot < 9.75 && fract(slot + 0.1) < 0.3) empty_ = uEmpty[int(slot + 0.25)] * (1.0 - smoothstep(0.65, 1.0, pow(abs(x - 0.5) / 0.37, 3.0) + pow(abs(y / high - 0.55) / 0.38, 3.0))); // the hollow inside its frame
    vec4 cut = vec4(1.0, turned, 1.0, 1.0) * textureLod(uStones, place_, max(log2(seen * float(textureSize(uStones, 0).x) / wide), 0.0) + 5.0 * empty_) * (many == LARGE ? vec4(wide * 0.62, 0.72, 0.72, 1.0) : vec4(wide, 1.0, 1.0, 1.0));
    return vec4(cut.x, cut.y + LEAN * cut.z, cut.z - LEAN * cut.y, cut.w);
  }
  vec4 carving(vec3 q, float seen) { float s = part(q.y); return carvingAt(q, seen / s) * vec4(s, 1.0, 1.0, 1.0); }
`;

const sceneFrag = /* glsl */ `
  ${LIGHT}
  in vec2 vUv; out vec4 o;
  uniform sampler2D uShape, uDeep, uAir, uChakra; uniform float uGlow, uFog, uSmoke, uFall, uLight, uSpread, uFill, uLow, uRound, uHot;
  uniform vec3 uPort; uniform vec2 uBack; uniform float uAim, uEdge, uMatte, uDry, uFeather, uGild, uBeyond, uVeil, uSleep, uDusk, uJump, uBlaze, uWheel, uStill; uniform vec4 uTen[10]; uniform vec3 uStruck; uniform vec2 uTwin, uSwing; // uTen: where the ten stand that he is joined with, and how far each one is awake. uHush: how quiet the rest of the temple is then
  // uTwin: the middle of his other eye, uSwing: where the light wanders

  // Light on a rough surface: the soft part and the shine (GGX)
  vec3 lit(vec3 n, vec3 v, vec3 l, vec3 colour, vec3 mirror, float rough) {
    vec3 h = normalize(v + l); float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.02), nh = max(dot(n, h), 0.0), a = rough * rough, a2 = a * a;
    float d = nh * nh * (a2 - 1.0) + 1.0, k = a * 0.5;
    float shine = a2 / (PI * d * d) / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
    return (colour / PI + (mirror + (1.0 - mirror) * pow(1.0 - max(dot(v, h), 0.0), 5.0)) * shine) * nl;
  }

  const int RAYS = RAYS_;
  ${ROWS}
  // The air itself is lit by the chakra: the sum of its light along our look, exactly for a point of light in thin haze
  vec3 haze(vec3 ray, vec3 to, float far) {
    float along = dot(to, ray), aside = sqrt(max(dot(to, to) - along * along, 0.0) + 0.05);
    return FIRE * uGlow * uGrow * (atan((far - along) / aside) + atan(along / aside)) / aside;
  }

  vec3 wall(vec3 dir, vec3 from, float power) {
    vec3 ray = toWell(uEye + normalize(dir)), c = vec3(uEye.x, 0.0, uWell.y); float flat_ = dot(ray.xz, ray.xz), b = dot(c.xz, ray.xz), cc = dot(c.xz, c.xz);
    // Far up everything is only his light
    vec2 aside_ = uEye.xy + dir.xy * (uEye.z - SUN.z) - SUN.xy; vec3 beyond = FIRE * vec3(1.0, 0.92, 0.80) * uGrow * uBeyond * (exp(-length(aside_) * 2.6) + 0.04) * (1.0 - 0.80 * uDusk);
    // Where our look meets the cone: first as far as the carving stands out, then the wall itself
    vec2 slope = vec2(R - MOST, R) / uTop, a_ = flat_ - slope * slope * ray.y * ray.y, b_ = b + slope * slope * uTop * ray.y, c_ = cc - slope * slope * uTop * uTop;
    vec2 hit = -c_ / (b_ + sqrt(max(b_ * b_ - a_ * c_, 0.0))); float near_ = hit.x, far_ = hit.y, k_ = slope.y;
    if (part(ray.y * far_) < 0.02) return beyond;
    // Up there we see the stones from their edge, so one pixel covers more of them
    float seen = exp2(uSoft) * uPixel * far_ / length(dir) / sqrt(clamp(flat_ + k_ * k_, 0.05, 1.0));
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
    vec3 east = cross(vec3(0.0, 1.0, 0.0), -round_), n = normalize(inward - (east * cut_.y + upward * cut_.z)), into = vec3(uSwing.x, uInto, uSwing.y), sun = toWell(SUN) + c + into; // the light goes into the well behind him, so the rings round him are the brightest
    float open = cut_.a, age = tone, emptied = empty_;
    gild = textureLod(uGolden, place_, max(log2(seen * 512.0 / (6.2831853 * R / LARGE)), 0.0)).r;

    float small = part(q.y); gild *= 1.0 - uDusk;
    // The fire of the chakra jumps from ring to ring towards us. Where it has been, the seams burn and the avatars are molten gold
    float caught = 0.0, fire = 0.0;
    if (uBlaze > 0.0) {
      const float GROUP = LOW * 2.0 + REST + TALL, RINGS = 11.0;
      float round_a = atan(q.x, -q.z), up = climb(q.y) + uWell.z + GROUP * round_a / (2.0 * PI), y = mod(up, GROUP), ring = RINGS - climb(q.y) / GROUP, step_ = uJump * (RINGS + 2.0);
      float front = floor(step_) + smoothstep(0.0, 0.55, fract(step_)) - 0.25 * (0.5 + 0.5 * sin(round_a * 3.0 + floor(step_) * 2.1));
      caught = smoothstep(0.0, 0.35, front - ring) * uBlaze;
      float seam = min(min(y, GROUP - y), min(abs(y - LOW), min(abs(y - LOW - REST), abs(y - 2.0 * LOW - REST)))), line_ = max(0.030, seen / small * 0.8);
      float flame = 0.7 + 0.5 * gn(vec2(round_a * 14.0, climb(q.y) * 2.0 - uTime * 1.6), 0, 61);
      fire = caught * flame * (exp(-seam * seam / (line_ * line_)) * 2.6 + exp(-seam * 7.0) * 0.32 + 3.0 * exp(-max(front - ring, 0.0) * 5.0) * exp(-seam * 5.0));
    }
    // The chakra is a ring, not a point, so we look from here at several places of it and the edges become soft
    float away = length(sun - q), long_ = min(1.8, away * 0.8), shade = 0.0, first = dither(7.0);
    // These rays are the dearest part of the picture, so none is sent where the light cannot arrive or cannot be seen
    int rays = dot(n, normalize(sun - q)) < -0.12 ? 0 : RAYS;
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
    gild = max(gild, 0.92 * caught * textureLod(uGolden, place_, 2.0).r); colour = mix(colour, vec3(0.52, 0.27, 0.075) * (0.7 + 0.3 * age), gild); rough = mix(rough, 0.46 + 0.10 * patch_, gild); vec3 mirror = mix(vec3(0.030), vec3(1.0, 0.62, 0.24) * mix(0.20, 0.62, open), gild);
    vec3 light = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      vec3 at_ = ringAt((float(i) + 0.5) / 8.0), l = toWell(at_) + c + into - q; float d2 = dot(l, l);
      light += lit(n, v, l / sqrt(d2), colour, mirror, rough) / (d2 * uSpread + d2 * d2 * uFall + 1.3);
    }
    // A wheel shines to where it looks, not to its sides, and he stands before it. So the wall behind him is lit and what is near us stays dark
    float behind = dot(normalize(p - SUN), normalize(vec3(0.0, uAim, -1.0)));
    light *= mix(FIRE * vec3(1.0, 1.12, 1.55), vec3(0.62, 0.55, 0.47), uSleep * smoothstep(uGild, uGild + 7.0, away)) * uLight * uGrow * shade * open * mix(uLow, 1.0, smoothstep(uBack.x, uBack.y, behind));
    light *= (1.0 - 0.40 * gild) * mix(1.0, 0.17 + 0.17 * falls(0.15, 0.60, small), uDusk); // the avatars in the wall are carved gold, they must not burn like flames
    // Stones that we see only from their edge are not readable, so they stay in the dark
    light *= mix(1.0, smoothstep(0.12, 0.72, dot(v, inward)), uEdge);
    // What comes back from all the lit stones, and a breath of cold light so that the dark ones are not lost
    float reach = 1.0 / (1.0 + 0.10 * away * away);
    light += colour * open * open * (FIRE * vec3(1.0, 0.75, 0.55) * 0.03 * reach + mix(vec3(0.75, 0.90, 1.0), vec3(1.0, 0.74, 0.48), uDusk) * uFill * (1.0 + 2.3 * uDusk) * (0.45 + 0.55 * max(dot(n, normalize(vec3(-0.5, 0.75, 0.6))), 0.0)));
    light *= (1.0 - uHush) * (1.0 - 0.88 * emptied); fire *= 1.0 - 0.80 * uHush; caught *= 1.0 - 0.80 * uHush;
    light += FIRE * fire * mix(0.45, 1.0, open) * vec3(1.0, 0.80, 0.55) + colour * FIRE * vec3(1.0, 0.70, 0.40) * caught * open * 0.34;
    // Where a thread arrives the avatar wakes up: the light comes out of his heart and runs over the carving
    if (uHush > 0.0) for (int i = 0; i < 10; i++) {
      vec3 to = uTen[i].xyz - p; float d2 = dot(to, to), size = small * small; if (uTen[i].w < 0.01 || d2 > 5.0 * size) continue;
      vec3 l = normalize(toWell(uTen[i].xyz + normalize(uEye - uTen[i].xyz) * 0.9 * small) + c - q);
      light += uTen[i].w * exp(-d2 / size * 1.3) * (lit(n, v, l, mix(colour, vec3(0.75, 0.40, 0.12), 0.7), vec3(1.0, 0.62, 0.24) * 0.5, 0.42) * 2.6 * vec3(1.0, 0.80, 0.52) + vec3(1.0, 0.42, 0.10) * 0.05) * mix(0.5, 1.0, open) * (1.0 - 0.80 * emptied);
    }
    // The air of the well lies between us and what is far away
    light *= exp(-uFog * t);
    light = mix(light + haze(ray, sun - c - vec3(0.0, uInto, 0.0), t) * (1.0 - 0.6 * uDusk), beyond, uVeil * (1.0 - smoothstep(0.10, 0.75, small))); // the smallest rings are lost in his light
    return light;
  }

  // What stands out of him throws its shadow on the rest: his arm on his chest, his brow on his eyes
  float bodyShade(vec3 p, vec3 l, float start) {
    float shade = 1.0;
    for (int i = 0; i < 16; i++) {
      float k = (float(i) + 0.3 + start) / 16.0; k *= k; vec3 q = p + l * k * 0.42; vec2 a = onBody(q.xy); if (q.z > Z + 0.09) break;
      float over = Z + textureLod(uDeep, a, 0.0).r * ${STATUE.deep.toFixed(2)} * step(0.5, textureLod(uBody, a, 1.0).a) - q.z - 0.004;
      shade = min(shade, 1.0 - clamp(over / (0.006 + 0.09 * k), 0.0, 1.0));
    }
    return shade;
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
    float start = dither(11.0), shade = bodyShade(p, l, start);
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
    // His face is the one of the picture, calm and dark, with the tilak it has
    float face = 1.0 - smoothstep(0.5, 2.3, length((at - vec2(0.4725, 0.826)) / vec2(0.054, 0.032)));
    light = mix(light, pow(cut, 1.55) * vec3(1.0, 0.74, 0.50) * (1.25 * uGrow + 0.90 * uDusk), face); // its light only, the dark of the picture has a green tint
    // The same light as on the rest of the statue gives his face its form
    light = mix(light, light * (0.45 + 1.25 * max(dot(n, normalize(vec3(-0.45, 0.45, 0.77))), 0.0)) + round_ * FIRE * uRound * uGrow * 0.42, face);
    // The picture knows every finger, every muscle and every vein. Its own light is laid over the stone, most on his hands, which are too fine for the stone alone
    vec2 hand_ = (vec2(abs(at.x - 0.478), at.y) - vec2(0.292, 0.535)) / vec2(0.080, 0.050); float hand = 1.0 - smoothstep(0.75, 1.35, length(hand_)), stone_ = (1.0 - robe) * (1.0 - feather) * smoothstep(0.215, 0.235, at.y) * (1.0 - face);
    float drawn = pow(clamp(cut * 1.30, 0.0, 1.0), mix(1.75, 1.20, hand)); light = mix(light, light * 0.35, hand * stone_) + vec3(1.0, 0.66, 0.36) * drawn * mix(2.30, 2.10, hand) * stone_ * (0.35 + 0.65 * uGrow);
    // His tilak burns as it does on his great face, and its light falls on his brow
    vec2 mark = (vec2(at.x * 996.0, (1.0 - at.y) * 1800.0) - vec2(469.0, 262.0)) / vec2(13.0, 17.0);
    light += (vec3(1.0, 0.44, 0.07) * smoothstep(0.40, 0.75, cut) * falls(0.8, 1.1, length(mark)) * 9.0 + vec3(1.0, 0.42, 0.10) * (0.030 + 0.9 * cut) * exp(-dot(mark, mark) * 0.09) * face + vec3(1.0, 0.62, 0.34) * 1.70 * cut * face);
    light *= mix(vec3(1.0), vec3(0.55, 0.49, 0.43), uStill * (1.0 - robe) * (1.0 - feather) * (1.0 - smoothstep(0.755, 0.79, at.y))); // beside the gold of his ten his body stays black, and his face stays readable
    // His eyes are open and look at us, the same gold as the eyes we came in through
    vec2 near_eye = vec2(abs(at.x - 0.4720) - 0.0262, at.y - 0.8330) / vec2(0.0135, 0.0085); float look = smoothstep(0.35, 0.80, cut) * falls(0.9, 1.3, length(near_eye));
    light = mix(light, vec3(1.0, 0.58, 0.20) * (1.5 + 0.9 * uGrow + 2.5 * uStill), look) + vec3(1.0, 0.46, 0.13) * 0.10 * (0.4 + uGrow) * exp(-dot(near_eye, near_eye) * 0.35) * face * (1.0 - look);
    light += pow(paint, vec3(2.2)) * feather * inner * (0.5 * fall + 0.35 * uGrow) * uFeather;
    // The ring is behind him. His outline burns, most where it looks at the ring, and nothing of it comes to his front
    vec2 out_ = p.xy - SUN.xy; float away2 = max(length(out_) - ${(SUN.radius * 0.9).toFixed(3)}, 0.0), way = fract((-2.4504 - atan(out_.y, out_.x) + uTurn) / 6.2831853);
    float edge = 1.0 - smoothstep(0.50, 0.985, textureLod(uBody, at, blur + 1.6).a), faces = clamp(dot(n.xy, normalize(-out_ + 0.0001)) * 0.9 + 0.32, 0.0, 1.2);
    float burns = mix(ringOn(way), 0.22 + 0.78 * uGrow, smoothstep(0.5, 1.0, uRun)) * smoothstep(0.0, 0.1, uRun) / (1.0 + 2.5 * away2 * away2) * mix(1.0, 0.10 + 0.85 * smoothstep(0.60, 0.77, at.y), uStill); // with his ten only his hair, neck and shoulders burn
    light += uStruck.z * vec3(1.0, 0.46, 0.12) * (3.0 * edge + 1.2 * cut * (1.0 - smoothstep(0.55, 1.0, textureLod(uBody, at, blur + 4.0).a))) * exp(-dot(p.xy - uStruck.xy, p.xy - uStruck.xy) * 45.0);
    light += FIRE * burns * (vec3(1.0, 0.72, 0.5) * 0.7 * pow(edge, 2.2) * faces + vec3(1.0, 0.56, 0.28) * 5.4 * pow(edge, 2.2) * (1.0 - 0.7 * robe) + mirror * 0.9 * faces * pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0) + vec3(1.0, 0.5, 0.2) * robe * 0.45 * cut * smoothstep(0.05, 0.28, abs(at.x - 0.47)));
    // His feet with their anklets are the ones of the picture too, and the robe is yellow silk
    float feet = 1.0 - smoothstep(0.185, 0.215, at.y); light = mix(light, (pow(paint, vec3(2.2)) * vec3(3.3, 1.55, 0.58) * (1.0 - 0.75 * edge) + vec3(0.012, 0.008, 0.005) + round_ * FIRE * 0.9) * uGrow, feet);
    light *= mix(vec3(1.0), vec3(1.75, 1.88, 1.15), robe * (1.0 - feet));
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

  void main() {
    // Through the pupils of his great eyes we see all of it, small, and the same in both
    vec2 see = (vUv - (abs(vUv.x - uTwin.x) < abs(vUv.x - uPort.x) ? uTwin : uPort.xy)) / uPort.z + 0.5;
    if (uStill <= 0.0 && (abs(see.x - 0.5) > max(0.8, 0.64 * uTan.y / uTan.x) || abs(see.y - 0.5) > 0.8)) { o = vec4(0.0, 0.0, 0.0, 1.0); return; } // nobody sees it behind his face. On a tall screen his iris is wider than the picture
    vec3 dir = lookAt(see), from = uDoor, v = normalize(-dir), p; float power = uPower;
    vec3 light = wall(dir, from, power);
    vec3 q = uEye + dir * (uEye.z - Z);
    vec2 air = texture(uAir, see).rg * uSmoke * (1.0 - 0.55 * uDusk);
    light += air.y * FIRE;
    vec4 ring = halo(dir, from, power, v); light = light * (1.0 - ring.a) + ring.rgb;
    light += uStruck.z * vec3(1.0, 0.55, 0.20) * 1.6 / pow(1.0 + dot(q.xy - uStruck.xy, q.xy - uStruck.xy) * 420.0, 1.8); // where the stream has struck him
    vec2 at = onBody(q.xy);
    // Only the cloth moves in the wind. His hands, his legs and his feet are stone and never bend
    vec4 cloth = textureLod(uBody, clamp(at, 0.0, 1.0), 4.5); float hang = (1.0 - smoothstep(0.25, 0.60, at.y)) * smoothstep(0.20, 0.30, at.y) * smoothstep(0.10, 0.30, (cloth.r - cloth.b) / (cloth.r + 0.03)) * smoothstep(0.02, 0.12, abs(at.x - 0.47)) * (1.0 - uStill), side = abs(at.x - 0.47);
    at.x += hang * (0.006 + 0.10 * side) * (0.6 * sin(uTime * 0.9 + at.y * 11.0) + 0.4 * sin(uTime * 1.7 + at.y * 23.0 + at.x * 9.0)) * 0.42;
    at.y += hang * side * 0.045 * sin(uTime * 1.1 + at.x * 17.0);
    at = mix(at, vec2(0.47, 0.70), 0.0045 * (1.0 - uStill) * sin(uTime * 1.05) * (1.0 - smoothstep(0.10, 0.30, length((at - vec2(0.47, 0.70)) * vec2(0.8, 1.6))))); // his chest
    float blur = max(0.0, log2(uPixel * (uEye.z - Z) / 1.183 * float(textureSize(uBody, 0).y)));
    vec4 gold = him(at, vec3(q.xy, Z), v, from, power, blur);
    light = light * (1.0 - gold.a) + gold.rgb + air.x * FIRE;
    o = vec4(min(light, vec3(40.0)), 1.0);
  }`;

type Parts = Record<"body" | "shape" | "deep" | "stones" | "golden" | "chakra", THREE.Texture> & { isSmall: boolean };
export type Shared = ReturnType<typeof createTemple>["shared"];

export function createTemple({ body, shape, deep, stones, golden, chakra, isSmall }: Parts) {
  const shared = {
    uBody: V(body), uEye: V(new THREE.Vector3(0, 0.35, 5.15)), uDoor: V(new THREE.Vector3(-1.5, 1.7, 2.9)), uPower: V(0), uTurn: V(0),
    uTan: V(new THREE.Vector2(0.44, 0.247)), uShift: V(0.068), uFrame: V(0), uTime: V(0), uRun: V(0), uGrow: V(0),
  };
  const scene = fsMaterial(sceneFrag.replace("RAYS_", isSmall ? "1" : "3").replace("STEPS_", isSmall ? "150" : "260"), { // the shadows on the wall are the dearest part, a phone gets fewer rays and steps
    ...shared,
    uShape: V(shape), uDeep: V(deep), uStones: V(stones), uWell: V(new THREE.Vector3(0.92, 2.8, 0.7)), uLow: V(1.0), uAim: V(0.15),
    uTen: V(Array.from({ length: 10 }, () => new THREE.Vector4())), uHush: V(0), uFirst: V(0), uSoft: V(0), uEmpty: V(new Array(10).fill(0)), uStruck: V(new THREE.Vector3()), uInto: V(11.0), uMatte: V(0.9), uDry: V(0.75), uFeather: V(7), uTop: V(WELL.top), uGild: V(7), uSleep: V(0.8), uBeyond: V(0.30),
    uVeil: V(0.7), uSpins: V(new THREE.Vector4()), uDusk: V(0), uJump: V(0), uBlaze: V(0), uWheel: V(0), uStill: V(0), uTwin: V(new THREE.Vector2(-9, 0)), uSwing: V(new THREE.Vector2()),
    uPort: V(new THREE.Vector3(0.5, 0.5, 1)),
    uGolden: V(golden), uEdge: V(0.88),
    uBack: V(new THREE.Vector2(0.55, 1.0)), uRound: V(3.9), uHot: V(3.8), uGlow: V(0.0016),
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
