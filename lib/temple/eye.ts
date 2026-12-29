// His great face. It sleeps, the eyes open, and we go in through one pupil. Inside the pupil nothing is drawn, so the temple
// behind this picture is seen through it. In the gold of the iris the ten avatars already turn: the galaxy we meet later.
import * as THREE from "three";
import { fsMaterial, V } from "./vendor/arrow-post.js";
import { STONE } from "./stone";

// Measured in the picture of the face, in shares of it from the left and from below
export const FACE = { shape: 16 / 9, x: 0.517, y: 0.405, pupilX: 0.7435, pupilY: 0.428, pupil: 0.0156 };
const LID_OPEN = [[0.10, 0.440], [0.189, 0.423], [0.227, 0.458], [0.265, 0.468], [0.303, 0.454], [0.341, 0.423], [0.379, 0.385], [0.407, 0.347], [0.45, 0.345], [0.58, 0.345], [0.617, 0.346], [0.642, 0.385], [0.674, 0.418], [0.706, 0.447], [0.737, 0.464], [0.775, 0.466], [0.813, 0.449], [0.848, 0.416], [0.905, 0.437], [0.95, 0.440]];
const LID_CLOSED = [[0.10, 0.440], [0.138, 0.428], [0.163, 0.390], [0.195, 0.354], [0.227, 0.336], [0.271, 0.330], [0.309, 0.338], [0.353, 0.355], [0.379, 0.359], [0.407, 0.346], [0.45, 0.345], [0.58, 0.345], [0.617, 0.351], [0.661, 0.359], [0.699, 0.342], [0.737, 0.330], [0.782, 0.330], [0.820, 0.347], [0.851, 0.375], [0.883, 0.409], [0.905, 0.437], [0.95, 0.440]];
const LOWER_LID = [[0.10, 0.442], [0.189, 0.424], [0.208, 0.385], [0.239, 0.356], [0.277, 0.347], [0.315, 0.356], [0.347, 0.370], [0.379, 0.369], [0.407, 0.348], [0.45, 0.347], [0.58, 0.347], [0.617, 0.347], [0.661, 0.369], [0.699, 0.359], [0.737, 0.347], [0.775, 0.349], [0.813, 0.366], [0.839, 0.394], [0.850, 0.417], [0.905, 0.439], [0.95, 0.442]];
const BROW = [[0.10, 0.590], [0.265, 0.575], [0.320, 0.523], [0.372, 0.485], [0.404, 0.456], [0.45, 0.440], [0.56, 0.440], [0.600, 0.470], [0.623, 0.504], [0.687, 0.542], [0.750, 0.575], [0.95, 0.590]];
// The golden lines of the tilak, from the top to the bottom. They light his skin
const TILAK = [[0.478, 1.0, 0.478, 0.63], [0.563, 1.0, 0.566, 0.63], [0.48, 0.6, 0.518, 0.505], [0.56, 0.6, 0.518, 0.505], [0.517, 0.98, 0.52, 0.56], [0.52, 0.455, 0.52, 0.395]].map((line) => new THREE.Vector4(...line));

type Line = number[][];
function heightOf(line: Line, u: number) { // a smooth curve through the points
  const last = line.length - 1;
  if (u <= line[0][0]) return line[0][1];
  if (u >= line[last][0]) return line[last][1];
  const i = line.findIndex(([x]) => x > u) - 1;
  const slope = (k: number) => { const a = line[Math.max(0, k - 1)], b = line[Math.min(last, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [x0, y0] = line[i], [x1, y1] = line[i + 1], w = x1 - x0, t = (u - x0) / w;
  return y0 * (1 + 2 * t) * (1 - t) ** 2 + slope(i) * w * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) + slope(i + 1) * w * t * t * (t - 1);
}
function drawLines() {
  const numbers = new Float32Array(256 * 4);
  for (let i = 0; i < 256; i++) [LID_OPEN, LID_CLOSED, LOWER_LID, BROW].forEach((line, k) => { numbers[i * 4 + k] = heightOf(line, (i + 0.5) / 256); });
  const texture = new THREE.DataTexture(Uint16Array.from(numbers, (n) => THREE.DataUtils.toHalfFloat(n)), 256, 1, THREE.RGBAFormat, THREE.HalfFloatType);
  return Object.assign(texture, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
}

const frag = /* glsl */ `
  precision highp sampler2DArray;
  in vec2 vUv; out vec4 o;
  uniform sampler2D uOpen, uClosed, uRelief, uLines, uIris; uniform sampler2DArray uStones, uGolden;
  uniform vec4 uPlace, uGold[6]; uniform vec2 uSize; uniform float uSoft, uKindle, uTilak, uFace, uLids, uGaze, uDive, uTime; // uPlace: the pupil on the screen, its radius, and how wide the face is
  const float SHAPE = ${FACE.shape.toFixed(4)}, PI = 3.14159265; const vec2 SQUARE = vec2(SHAPE, 1.0), PUPIL = vec2(${FACE.pupilX}, ${FACE.pupilY}), OTHER = vec2(0.2800, 0.428);
  float bright(vec3 c) { return dot(c, vec3(0.3, 0.5, 0.2)); }
  float chance(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  // How much light a glowing line from a to b gives to a surface at 0
  float glowOf(vec3 a, vec3 b, vec3 n) {
    float size = length(b - a); if (size < 0.001) return 0.0;
    vec3 along = (b - a) / size; float middle = dot(a, along), near = dot(a, a), off = max(near - middle * middle, 1e-5), first = length(a), last = length(b), end = size + middle;
    float turned = dot(n, a) * (end / last - middle / first) - dot(n, along) * ((middle * size + near) / last - near / first);
    return max(0.78 * turned / off + 0.22 * (atan(end, sqrt(off)) - atan(middle, sqrt(off))) / sqrt(off), 0.0);
  }
  // The iris: golden threads, and between them the ten avatars on one winding row. r is counted in pupils
  vec3 iris(vec2 from, float r, float pixel) {
    float a = atan(from.x, from.y), out_ = log(max(r, 1.0)) / log(3.1);
    vec3 thread = pow(textureLod(uIris, 0.5 + from / max(length(from), 1e-5) * mix(0.080, 0.36, out_), max(0.0, log2(pixel * float(textureSize(uIris, 0).x) * 0.1))).rgb, vec3(2.0));
    const float MANY = 24.0; float high = 6.2831853 / MANY * ${(STONE.high / STONE.wide).toFixed(4)}, up = log(max(r, 1.0)) - 0.06 - uTime * 0.012 + high * a / 6.2831853, row = floor(up / high);
    float along = (a - high / 6.2831853 * log(max(r, 1.0)) + uTime * 0.05) / 6.2831853 * MANY, place = floor(along), number = place - MANY * row; vec2 cell = vec2(along - place, up / high - row);
    float seen = pixel / r * MANY / 6.2831853, layer = mod(number * 3.0 + floor(number / 10.0) * 3.0, 10.0); vec3 where = vec3(cell, layer);
    float gold = textureLod(uGolden, where, max(0.0, log2(seen * 512.0))).r * step(0.234, cell.y); vec4 cut = textureLod(uStones, where, max(0.0, log2(seen * float(textureSize(uStones, 0).x))));
    float lit = 0.25 + 1.1 * max(dot(normalize(vec3(-cut.y, -cut.z, 1.0)), normalize(vec3(0.35, -0.75, 0.6))), 0.0);
    float shown = gold * (1.0 - smoothstep(0.04, 0.16, seen)) * (1.0 - smoothstep(0.80, 1.02, out_)) * smoothstep(0.0, 0.10, out_) * mix(1.0, 0.40, out_); // they sink into the depth of the iris
    vec3 light = thread * vec3(2.6, 1.6, 0.9) * (1.0 - 0.75 * shown) * mix(1.0, 0.45, (1.0 - smoothstep(0.04, 0.16, seen)));
    light += vec3(1.0, 0.43, 0.11) * lit * cut.a * shown * (0.5 + 0.9 * chance(number)) * 1.5;
    light += vec3(1.0, 0.44, 0.12) * exp(-(r - 1.0) * 9.0) * 1.7; // the light behind the pupil comes round its edge
    return light * (1.0 - smoothstep(0.86, 1.06, out_));
  }
  void main() {
    vec2 p = vec2((vUv.x - 0.5) * uSize.x, vUv.y), at = PUPIL + (p - uPlace.xy) / uPlace.w * vec2(1.0, SHAPE);
    vec2 from = p - uPlace.xy; float r = length(from) / uPlace.z, pixel = 1.0 / (uSize.y * uPlace.z), blur = max(0.0, log2(3840.0 / uSize.y / uPlace.w));
    if (r < 0.98 - pixel && uLids > 0.99) { o = vec4(0.0); return; }
    vec3 light = vec3(0.0); float inside = step(0.0, at.x) * step(at.x, 1.0) * step(0.0, at.y) * step(at.y, 1.0), isOpen = 0.0; vec3 seen = vec3(0.0);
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
        isOpen = smoothstep(-0.001, 0.003, under) * smoothstep(-0.002, 0.002, at.y - line.z);
      }
      // The red of the veins and of the edges of the lids goes back. Gold is not touched: its green is far above its blue
      float red = smoothstep(0.02, 0.16, (seen.r - seen.g) - max(seen.g - seen.b, 0.0)); seen = mix(seen, vec3(dot(seen, vec3(0.35, 0.45, 0.20))) * vec3(1.04, 1.0, 0.97), 0.8 * red);
      // From near, the white of the eye is calm and in shadow, without its veins
      float whites = isOpen * (1.0 - smoothstep(0.02, 0.10, seen.r - seen.b)) * smoothstep(3.0, 3.4, r) * smoothstep(0.02, 0.22, uDive); seen = mix(seen, textureLod(uOpen, at, 6.0).rgb * vec3(0.62, 0.58, 0.54), 0.85 * whites);
      vec3 paint = pow(seen, vec3(2.2)); float gold = smoothstep(0.10, 0.45, seen.r - seen.b), tilak = gold * (1.0 - smoothstep(0.075, 0.095, abs(at.x - 0.517)));
      // The gold burns up to this line. Above it, it is cold metal, and the line itself is hot
      float burns = mix(0.34, 1.08, uTilak), hot = exp(-pow((at.y - burns) * 26.0, 2.0)) * (1.0 - smoothstep(0.9, 1.0, uTilak)) * smoothstep(0.40, 0.75, seen.r - seen.b);
      float cold = mix(1.0, 0.07, smoothstep(burns - 0.03, burns + 0.03, at.y));
      vec3 n = normalize(vec3(texture(uRelief, at).xy * 2.0 - 1.0, 0.55)); float falls = 0.0;
      for (int i = 0; i < 6; i++) {
        vec2 foot = uGold[i].zw, top = mix(foot, uGold[i].xy, clamp((burns - foot.y) / (uGold[i].y - foot.y), 0.0, 1.0));
        falls += glowOf(vec3((top - at) * SQUARE, 0.17), vec3((foot - at) * SQUARE, 0.17), n);
      }
      falls /= 1.0 + 0.10 * falls;
      light = paint * (1.0 - tilak) * vec3(1.0, 0.55, 0.27) * falls * 0.50 * uKindle + (paint * cold * 1.7 + vec3(1.0, 0.42, 0.09) * hot * 0.8) * tilak * vec3(1.0, 0.80, 0.70) * uKindle + paint * (1.0 - 0.55 * gold) * 1.25 * uFace;
      // His own eyes light his lids and his cheeks
      vec2 l = (at - PUPIL) * SQUARE, k = (at - OTHER) * SQUARE; light += paint * vec3(1.0, 0.60, 0.28) * uGaze * 1.6 * (exp(-dot(l, l) * 55.0) + exp(-dot(k, k) * 55.0));
      float other = isOpen * (1.0 - smoothstep(0.0052, 0.0082, dot(k, k))); light += paint * vec3(1.0, 0.62, 0.32) * other * uGaze * 9.0;
      light *= 1.0 - 0.94 * isOpen * uGaze * (1.0 - smoothstep(0.00060, 0.00100, dot(k, k))); // his other pupil, as dark and as large as the one we go through
      float curved = (at.x - 0.517) * (at.x - 0.517); vec2 away = (at - vec2(0.517, 0.47)) / vec2(0.515, 0.57); if (uSoft > 0.5) light *= (1.0 - smoothstep(0.30, 1.0, length((at - vec2(0.517, 0.48)) / vec2(0.62, 0.55)))) * smoothstep(0.0, 0.24, at.y - curved) * smoothstep(0.0, 0.24, 1.0 - at.y - curved) * 1.35 * mix(smoothstep(0.0, 0.13, 0.5 - abs(vUv.x - 0.5)), 1.0, smoothstep(0.0, 0.08, uDive)); // it has soft sides too, until we go in
      else light *= (1.0 - smoothstep(0.45, 1.02, length(away))) * smoothstep(0.0, 0.16, at.y) * smoothstep(0.0, 0.08, 1.0 - at.y);
      light *= 1.0 - 0.9 * smoothstep(0.50, 0.78, uDive); // so near, the skin has no more detail
    }
    // From near, the iris of the picture becomes the living one
    float zone = isOpen * (1.0 - smoothstep(2.9, 3.2, r)), alive = smoothstep(0.02, 0.30, uDive);
    vec3 own = pow(seen, vec3(2.2)) * vec3(1.0, 0.62, 0.32) * 14.0 * uGaze;
    light = mix(light, mix(own, iris(from, r, pixel) * (0.7 + 0.5 * uGaze), alive), zone);
    float hole = (1.0 - smoothstep(1.0 - 1.5 * pixel, 1.0 + 1.5 * pixel, r)) * isOpen * smoothstep(0.6, 1.0, uLids);
    o = vec4(light * (1.0 - hole), 1.0 - hole);
  }`;

export function createEye({ open, closed, relief, iris, stones, golden }: Record<"open" | "closed" | "relief" | "iris" | "stones" | "golden", THREE.Texture>) {
  return fsMaterial(frag, {
    uOpen: V(open), uClosed: V(closed), uRelief: V(relief), uIris: V(iris), uLines: V(drawLines()), uStones: V(stones), uGolden: V(golden), uGold: V(TILAK),
    uPlace: V(new THREE.Vector4()), uSize: V(new THREE.Vector2()), uKindle: V(0), uTilak: V(1), uFace: V(0), uLids: V(0), uGaze: V(0), uDive: V(0), uSoft: V(0), uTime: V(0),
  }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
}
