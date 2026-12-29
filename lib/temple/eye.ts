// His great face. It sleeps, the eyes open, and the temple with him in it is the iris of both. We go in through the middle of one, and come back out of
// it in the same way. Then he closes them, and the day comes over him.
import * as THREE from "three";
import { BROW, FACE, heightOf, LID_CLOSED, LID_OPEN, LOWER_LID } from "./faceLines";
import { fsMaterial, NOISE, V } from "./vendor/arrow-post.js";

// The golden lines of the tilak, from the top to the bottom. They light his skin
const TILAK = [[0.478, 1.0, 0.478, 0.63], [0.563, 1.0, 0.566, 0.63], [0.48, 0.6, 0.518, 0.505], [0.56, 0.6, 0.518, 0.505], [0.517, 0.98, 0.52, 0.56], [0.52, 0.455, 0.52, 0.395]].map((line) => new THREE.Vector4(...line));

// Which light gives this colour on the screen, after the film look of the last pass
const ON_SCREEN = /* glsl */ `vec3 onScreen(vec3 c) { vec3 y = pow((c + 0.055) / 1.055, vec3(2.2)), a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y; return (sqrt(b * b + 0.56 * a * y) - b) / (2.2 * a); }`;

function drawLines() {
  const numbers = new Float32Array(256 * 4);
  for (let i = 0; i < 256; i++) [LID_OPEN, LID_CLOSED, LOWER_LID, BROW].forEach((line, k) => { numbers[i * 4 + k] = heightOf(line, (i + 0.5) / 256); });
  const texture = new THREE.DataTexture(Uint16Array.from(numbers, (n) => THREE.DataUtils.toHalfFloat(n)), 256, 1, THREE.RGBAFormat, THREE.HalfFloatType);
  return Object.assign(texture, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
}

const frag = /* glsl */ `
  ${NOISE} in vec2 vUv; out vec4 o;
  uniform sampler2D uOpen, uClosed, uRelief, uLines, uPage; uniform vec4 uPlace, uGold[6]; uniform vec2 uSize; // uPlace: the middle of the iris on the screen, its radius, and how wide the face is. uPage: the white page that comes
  uniform float uSoft, uKindle, uTilak, uFace, uLids, uGaze, uDive, uTime, uDay, uFocus; // uFocus: how far he is out of focus, in steps of the picture
  const float SHAPE = ${FACE.shape.toFixed(4)}; const vec2 SQUARE = vec2(SHAPE, 1.0), PUPIL = vec2(${FACE.pupilX}, ${FACE.pupilY}), OTHER = vec2(${FACE.otherX.toFixed(4)}, ${FACE.pupilY});
  float bright(vec3 c) { return dot(c, vec3(0.3, 0.5, 0.2)); }
  float sq(float x) { return x * x; } // pow() of a number below zero is not defined on every graphics card
  // How much light a glowing line from a to b gives to a surface at 0
  float glowOf(vec3 a, vec3 b, vec3 n) {
    float size = length(b - a); if (size < 0.001) return 0.0;
    vec3 along = (b - a) / size; float middle = dot(a, along), near = dot(a, a), off = max(near - middle * middle, 1e-5), first = length(a), last = length(b), end = size + middle;
    float turned = dot(n, a) * (end / last - middle / first) - dot(n, along) * ((middle * size + near) / last - near / first);
    return max(0.78 * turned / off + 0.22 * (atan(end, sqrt(off)) - atan(middle, sqrt(off))) / sqrt(off), 0.0);
  }
  ${ON_SCREEN}
  // It is alive: two soft beats, then a rest, like a heart
  float beat() { float t = fract(uTime / 3.4) * 3.4; return exp(-sq((t - 0.55) * 3.6)) + 0.7 * exp(-sq((t - 1.15) * 3.0)); }
  void main() {
    vec2 p = vec2((vUv.x - 0.5) * uSize.x, vUv.y), at = PUPIL + (p - uPlace.xy) / uPlace.w * vec2(1.0, SHAPE);
    // Everything in his eyes is counted from the middle of the nearer one, so both hold the same
    vec2 aside = (OTHER - PUPIL) * uPlace.w / vec2(1.0, SHAPE), from = p - uPlace.xy - (at.x < 0.517 ? aside : vec2(0.0)); float r = length(from) / uPlace.z, blur = max(0.0, log2(3840.0 / uSize.y / uPlace.w) - 1.2 * smoothstep(0.8, 1.0, uDay)) + uFocus; // when the nama is small, a soft picture would mix its gold with the dark skin
    vec3 light = vec3(0.0); float inside = step(0.0, at.x) * step(at.x, 1.0) * step(0.0, at.y) * step(at.y, 1.0), isOpen = 0.0, lidShade = 1.0, nama = 0.0; vec3 seen = vec3(0.0), paint = vec3(0.0);
    if (inside > 0.0) {
      #define OPEN(v) textureLod(uOpen, vec2(at.x, v), blur).rgb
      #define CLOSED(v) textureLod(uClosed, vec2(at.x, v), blur).rgb
      vec4 line = texture(uLines, vec2(at.x, 0.5)); float edge = mix(line.y, line.x, uLids), brow = line.w;
      if (at.y >= brow) seen = mix(CLOSED(at.y), OPEN(at.y), smoothstep(0.0, 1.0, uLids));
      else {
        // The edge of the lid really travels, pulls the skin along, carries its lashes and uncovers the eye
        float up = max(0.0, at.y - edge) / (brow - edge), under = edge - at.y, moving = smoothstep(0.0, 0.10, uLids) * (1.0 - smoothstep(0.62, 0.97, uLids));
        vec3 lid = mix(CLOSED(mix(line.y, brow, up)), OPEN(mix(line.x, brow, up)), smoothstep(0.30, 0.95, uLids)), below = mix(CLOSED(at.y), OPEN(at.y), smoothstep(0.0, 0.28, uLids));
        below *= 1.0 - smoothstep(-0.002, 0.004, at.y - line.z) * (1.0 - smoothstep(0.0, 0.060, under)) * 0.75 * (1.0 - smoothstep(0.55, 1.0, uLids));
        float root = line.y - max(under, 0.0) / mix(1.0, 0.45, uLids), skin = bright(textureLod(uClosed, vec2(at.x, line.y - 0.10), 6.0).rgb);
        float lash = (1.0 - smoothstep(0.10, 0.75, bright(CLOSED(root)) / max(skin, 0.02))) * (1.0 - smoothstep(0.07, 0.12, line.y - root));
        below *= 1.0 - lash * moving * step(0.004, line.x - line.y); seen = mix(lid, below, smoothstep(-0.0015, 0.0015, under));
        lidShade = 0.25 + 0.75 * smoothstep(0.0, 0.035, under); isOpen = smoothstep(-0.001, 0.003, under) * smoothstep(-0.002, 0.002, at.y - line.z);
      }
      // The red of the veins and of the edges of the lids goes back. Gold is not touched: its green is far above its blue
      float red = smoothstep(0.02, 0.16, (seen.r - seen.g) - max(seen.g - seen.b, 0.0)); seen = mix(seen, vec3(dot(seen, vec3(0.35, 0.45, 0.20))) * vec3(1.04, 1.0, 0.97), 0.8 * red);
      // From near, the white of the eye is calm and in shadow, without its veins
      float whites = isOpen * (1.0 - smoothstep(0.02, 0.10, seen.r - seen.b)) * smoothstep(1.0, 1.13, r) * smoothstep(0.02, 0.22, uDive); seen = mix(seen, textureLod(uOpen, at, 6.0).rgb * vec3(0.62, 0.58, 0.54), 0.85 * whites);
      paint = pow(seen, vec3(2.2)); float gold = smoothstep(0.10, 0.45, seen.r - seen.b), tilak = gold * (1.0 - smoothstep(0.075, 0.095, abs(at.x - 0.517)));
      nama = gold * (1.0 - step(0.085, abs(at.x - 0.517))) * step(0.34, at.y) * (1.0 - smoothstep(0.90, 1.0, at.y));
      // The gold burns up to this line. Above it, it is cold metal, and the line itself is hot
      float burns = mix(0.34, 1.08, uTilak), hot = exp(-sq((at.y - burns) * 26.0)) * (1.0 - smoothstep(0.9, 1.0, uTilak)) * smoothstep(0.40, 0.75, seen.r - seen.b);
      float cold = mix(1.0, 0.07, smoothstep(burns - 0.03, burns + 0.03, at.y));
      vec3 n = normalize(vec3(texture(uRelief, at, uFocus).xy * 2.0 - 1.0, 0.55)); float falls = 0.0;
      for (int i = 0; i < 6; i++) {
        vec2 foot = uGold[i].zw, top = mix(foot, uGold[i].xy, clamp((burns - foot.y) / (uGold[i].y - foot.y), 0.0, 1.0));
        falls += glowOf(vec3((top - at) * SQUARE, 0.17), vec3((foot - at) * SQUARE, 0.17), n);
      }
      falls /= 1.0 + 0.10 * falls;
      light = paint * (1.0 - tilak) * vec3(1.0, 0.55, 0.27) * falls * 0.50 * uKindle + (paint * cold * 1.7 + vec3(1.0, 0.42, 0.09) * hot * 0.8) * tilak * vec3(1.0, 0.80, 0.70) * uKindle + paint * (1.0 - 0.55 * gold) * 1.25 * uFace;
      // His own eyes light his lids and his cheeks
      vec2 l = (at - PUPIL) * SQUARE, k = (at - OTHER) * SQUARE; light += paint * vec3(1.0, 0.60, 0.28) * uGaze * 1.6 * (exp(-dot(l, l) * 55.0) + exp(-dot(k, k) * 55.0));
      float curved = (at.x - 0.517) * (at.x - 0.517); vec2 away = (at - vec2(0.517, 0.47)) / vec2(0.515, 0.57); if (uSoft > 0.5) light *= (1.0 - smoothstep(0.30, 1.0, length((at - vec2(0.517, 0.48)) / vec2(0.62, 0.55)))) * smoothstep(0.0, 0.24, at.y - curved) * smoothstep(0.0, 0.24, 1.0 - at.y - curved) * 1.35 * mix(smoothstep(0.0, 0.13, 0.5 - abs(vUv.x - 0.5)), 1.0, smoothstep(0.0, 0.08, uDive)); // it has soft sides too, until we go in
      else light *= (1.0 - smoothstep(0.45, 1.02, length(away))) * smoothstep(0.0, 0.16, at.y) * smoothstep(0.0, 0.08, 1.0 - at.y);
      light *= 1.0 - 0.9 * smoothstep(0.50, 0.78, uDive); // so near, the skin has no more detail
    }
    // The temple is the iris, under his lids: dark at its rim, in the shadow of the lid, and with the wet light of the real eye on it
    float far = 1.0 - smoothstep(0.55, 1.0, uDive), hole = (1.0 - smoothstep(0.82, 1.0, r)) * isOpen, clear = mix(1.0, (1.0 - 0.88 * smoothstep(0.45, 1.0, r)) * lidShade, far);
    light = mix(light, paint * vec3(1.0, 0.62, 0.32) * mix(14.0, 2.5, smoothstep(0.02, 0.30, uDive)) * uGaze, isOpen * (1.0 - smoothstep(0.97, 1.07, r)));
    light = light * (1.0 - hole) + vec3(1.0, 0.9, 0.75) * max(bright(paint) - 0.30, 0.0) * smoothstep(0.0, 2.1, from.y / uPlace.z * 3.0) * hole * far * 0.6;
    light += (paint * 2.2 + 0.006) * vec3(1.0, 0.52, 0.16) * exp(-max(r - 0.9, 0.0) * 3.2) * (1.0 - hole) * far * uGaze; // its gold falls on the lids
    if (uDay > 0.0) {
      // His eyes are closed, and the light of the day finds him. It comes from one side and touches first what stands out: his brow, the ridge of his nose,
      // his lids. In its light he is a painting on a white wall, see garden/wall.ts
      vec4 wall = texture(uPage, vUv);
      vec2 from_ = normalize(vec2(-0.80, 0.60)), q = (vUv - 0.5) * vec2(uSize.x, 1.0); float reach_ = dot(abs(vec2(uSize.x, 1.0) * 0.5), abs(from_)), way = 0.5 - 0.5 * dot(q, from_) / reach_; // 0 where the sun comes in, 1 in the corner across
      vec3 form = normalize(vec3(textureLod(uRelief, at, 1.0).xy * 2.0 - 1.0, 0.45)); float stands = fbm(q * 5.0, 0, 3, 31) * 0.05 + dot(form.xy, from_) * 0.30 * inside * smoothstep(0.0, 0.22, 0.5 - abs(at.x - 0.5)) * smoothstep(0.0, 0.26, 0.5 - abs(at.y - 0.5));
      float front = mix(-0.40, 1.75, uDay) - way + stands * (1.0 - smoothstep(0.75, 0.95, uDay)), high = smoothstep(0.05, 0.75, uDay);
      float day = max(smoothstep(-0.16, 0.60, front) * smoothstep(0.0, 0.10, uDay), smoothstep(0.84, 0.98, uDay)), soft_ = smoothstep(0.30, 0.85, uDay); // soft_: how much light the shadow itself gets from the bright wall
      vec3 seenNow = onScreen(wall.rgb) * mix(vec3(1.0, 0.76, 0.50), vec3(1.0), high) * mix(0.42, 1.0, high);
      light = mix(mix(light, seenNow * vec3(0.52, 0.49, 0.50), soft_), seenNow, day) + vec3(1.0, 0.34, 0.08) * 0.25 * day * (1.0 - day) * smoothstep(0.0, 0.2, uDay) * (1.0 - high); // the rim of a spot of sun is warm
      hole *= 1.0 - smoothstep(0.05, 0.6, day);
    }
    o = vec4(light, 1.0 - hole * clear);
  }`;

export function createEye({ open, closed, relief }: Record<"open" | "closed" | "relief", THREE.Texture>) {
  return fsMaterial(frag, {
    uOpen: V(open), uClosed: V(closed), uRelief: V(relief), uPage: V(null), uDay: V(0), uLines: V(drawLines()), uGold: V(TILAK),
    uPlace: V(new THREE.Vector4()), uSize: V(new THREE.Vector2()), uKindle: V(0), uTilak: V(1), uFace: V(0), uLids: V(0), uGaze: V(0), uDive: V(0), uSoft: V(0), uTime: V(0), uFocus: V(0),
  }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
}
