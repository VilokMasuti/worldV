// The ten and he go away as dust: every grain is a piece of their own pictures. The grains of the ten are drawn into the chakra.
// Later it gives them back, all of them follow the arms of the galaxy, and in the morning each one lands on the branch with the leaves.
import * as THREE from "three";
import { NOISE, V } from "./vendor/arrow-post.js";
import { BRANCH, ORDER, STATUE, SUN } from "./temple";
import { blank } from "./stone";
import { AWAY, DEEP, THIN } from "./ten";
import type { Shared } from "./temple";

const vertex = /* glsl */ `
  precision highp float; precision highp int;
  in vec3 position; in vec4 aFrom; in vec4 aColour; in float aWho; // where on him (xy), where on the branch (zw), and its colour with one chance number. position: how far it stands out, and two more chance numbers
  uniform vec3 uEye; uniform vec2 uTan, uSway; uniform mat4 uPlaces[10]; uniform vec4 uKind[10]; uniform sampler2D uBody; uniform float uShift, uHome, uGone, uDrift, uLand, uDawn, uTime, uSize;
  out vec4 vColour;
  ${NOISE} ${ORDER} ${BRANCH}
  vec2 curl(vec2 p, int seed) { const float E = 0.02; return vec2(gn(p + vec2(0.0, E), 0, seed) - gn(p - vec2(0.0, E), 0, seed), gn(p - vec2(E, 0.0), 0, seed) - gn(p + vec2(E, 0.0), 0, seed)) / (2.0 * E); }
  void main() {
    float aspect = uTan.x / uTan.y, luck = aColour.a, far = uEye.z - ${STATUE.z.toFixed(3)}; vec2 at = aFrom.xy, p = vec2(0.0);
    vec2 heart = vec2(0.0, ((${SUN.y} - uEye.y) / far - uShift) / (2.0 * uTan.y)); bool isTen = aWho > -0.5; float age;
    gl_Position = vec4(9.0, 9.0, 9.0, 1.0); gl_PointSize = 1.0; vColour = vec4(0.0);
    if (isTen && uGone <= 0.0) { // a grain of one of the ten, on its surface as in ten.ts. It returns into the chakra
      int who = int(aWho); vec4 kind = uKind[who]; vec3 s = (uPlaces[who] * vec4((at.x - kind.x) * kind.z * kind.w, at.y - kind.y, position.x, 1.0)).xyz; vec2 q = s.xy / (1.0 - s.z / ${AWAY.toFixed(2)}) - heart;
      age = homeOf(uHome) - orderOfTen(at, floor(aWho * 0.5), kind) - GRAIN * luck; if (age <= 0.0) return;
      // It comes loose, floats a little on its own, and then the wheel draws it in, faster and faster
      float way = min(age / (0.34 + 0.20 * position.z), 1.0), pull = pow(way, 1.25), turn = -1.5 * pull * (0.7 + 0.6 * position.y), chance = 6.2831853 * position.y;
      q += (vec2(cos(chance), sin(chance)) * 0.020 * position.z + curl(q * 1.6 + vec2(0.0, -uTime * 0.03), 81) * 0.026 + vec2(0.0, 0.04)) * way;
      q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q * (1.0 - pull); p = heart + q;
      gl_Position = vec4(p.x * 2.0 / aspect, p.y * 2.0, 0.0, 1.0); gl_PointSize = uSize * mix(0.50, 1.5, pow(position.z, 6.0));
      // It passes behind him, never over him
      vec2 him = vec2(p.x, p.y) * 2.0 * uTan.y * far + vec2(0.0, uShift * far + uEye.y); him = vec2(him.x / ${STATUE.wide.toFixed(4)} + 0.478, him.y / 1.183 + 0.078);
      float free = 1.0 - smoothstep(0.2, 0.6, textureLod(uBody, him, 2.0).a) * step(abs(him.x - 0.5), 0.5) * step(abs(him.y - 0.5), 0.5);
      vec3 own = aColour.rgb * lightOn(at, kind) * 0.95, warm = vec3(1.0, 0.42, 0.11) * (0.08 + 0.45 * pow(luck, 5.0));
      vColour = vec4(mix(own, warm, smoothstep(0.0, 0.7, way)) + vec3(1.0, 0.46, 0.12) * 0.7 * pull * pull, 0.40 * free * smoothstep(0.0, 0.03, age) * smoothstep(0.03, 0.14, length(q)));
      return;
    }
    if (isTen) { // later the chakra gives them all back
      vec3 own = fract(sin(vec3(dot(aFrom, vec4(91.7, 37.3, 11.9, 57.1)), dot(aFrom, vec4(13.1, 73.9, 41.3, 29.7)), dot(aFrom, vec4(61.3, 19.1, 83.7, 7.9)))) * 43758.5453);
      float a = 6.2831853 * own.x; p = heart + vec2(cos(a), sin(a)) * (0.05 + 0.08 * own.y); age = frontOf(uGone) - 0.25 - 0.75 * own.z;
    } else {
      vec2 body = vec2((at.x - 0.478) * ${STATUE.wide.toFixed(4)}, (at.y - 0.078) * 1.183); p = vec2(body.x / far, (body.y - uEye.y) / far - uShift) / (2.0 * uTan.y); age = frontOf(uGone) - orderOf(at);
    }
    if (age <= 0.0) return;
    age += uDrift; float t = age * (0.80 + 0.60 * position.y), flies = t * t / (t + 0.14);
    // Silk first: neighbours move together. Then each one goes its own way
    p += curl(p * 2.6 + vec2(0.0, -uTime * 0.03), 81) * 0.11 * flies + curl(p * 7.0 + flies * 0.6 + uTime * 0.02, 83) * 0.04 * flies + curl(p * 17.0 + flies, 87) * 0.005 * flies;
    vec2 q = p - heart; if (!isTen) q *= 1.0 - 0.62 * smoothstep(0.0, 0.40, t); // first he goes up into his own light
    float r = length(q), turn = -flies * (isTen ? 0.80 + 0.35 * luck : 0.30 + 3.6 * luck) / (0.38 + r), grow_ = 1.0 + flies * (isTen ? 3.5 + 3.0 * luck : 0.75 + 0.9 * luck * luck); // the galaxy takes it along
    q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q * grow_ + vec2(0.0, 0.24) * flies; p = heart + q;
    // The place on the branch, see limb() in temple.ts
    vec2 m = vec2(aFrom.z / 0.75, aFrom.w - 0.5); float a = 0.45 + uSway.x; m = vec2(cos(a) * m.x + sin(a) * m.y, -sin(a) * m.x + cos(a) * m.y) * branchSize(aspect);
    vec2 leaf = branchRoot(aspect) + vec2(-m.x, m.y) - vec2(aspect * 0.5, 0.5);
    float land = clamp(uLand * 1.5 - 0.5 * luck, 0.0, 1.0); land = land * land * (3.0 - 2.0 * land);
    p = mix(p, leaf, land) + curl(p * 3.0 + luck, 85) * 0.05 * land * (1.0 - land);
    gl_Position = vec4(p.x * 2.0 / aspect, p.y * 2.0, 0.0, 1.0);
    gl_PointSize = uSize * mix(0.62, 1.5, pow(luck, 6.0)) * mix(1.0, 1.35, land) * mix(1.0, 1.5, uDawn);
    // It leaves him in his own colour, and few of them glow like gold. In daylight it is a dark grain
    float heat = exp(-age * 7.0); vec3 glow = mix(vec3(1.0, 0.44, 0.12) * (0.05 + 0.8 * pow(luck, 6.0)) + aColour.rgb * vec3(1.3, 1.0, 0.7), aColour.rgb * vec3(1.6, 1.1, 0.7) + vec3(1.0, 0.40, 0.09) * 0.16, heat);
    float thins = isTen ? 1.0 : mix(1.0, step(0.55, position.z), smoothstep(0.03, 0.22, age) * (1.0 - smoothstep(0.0, 0.3, uLand))); // half of him is lost in the air at once, so no figure of sand is left standing
    float there = thins * smoothstep(0.0, 0.015, age) * mix(1.0, 0.0, smoothstep(0.86, 1.0, land) * smoothstep(0.8, 1.0, uLand));
    vColour = vec4(mix(glow, vec3(0.50, 0.24, 0.05), smoothstep(0.15, 0.45, uDawn)), there * mix(0.38, 0.80, uDawn));
  }`;
const fragment = /* glsl */ `
  precision highp float; in vec4 vColour; out vec4 o; uniform float uDawn;
  void main() { float a = vColour.a * (1.0 - smoothstep(0.25, 0.5, length(gl_PointCoord - 0.5))); o = vec4(vColour.rgb * a, a * mix(0.35, 1.0, uDawn)); }`;

// Takes as many random places of a picture as we need, more often where it is dense. It adds up the weight of all points
// once, and then every random number is one place on this long line
type Pixels = Uint8ClampedArray;
const TALLEST = 700; // so many lines of a picture are enough for its grains
function pixelsOf(bitmap: ImageBitmap, high = Math.min(bitmap.height, TALLEST)) {
  const wide = Math.round((bitmap.width * high) / bitmap.height), board = blank(wide, high).getContext("2d", { willReadFrequently: true })!;
  board.drawImage(bitmap, 0, 0, wide, high);
  return { wide, high, seen: board.getImageData(0, 0, wide, high).data };
}
function choose(bitmap: ImageBitmap, many: number, weigh: (seen: Pixels, i: number, x: number, y: number) => number, keep: (n: number, x: number, y: number, seen: Pixels, i: number) => void) {
  const { wide, high, seen } = pixelsOf(bitmap), sums = new Float64Array(wide * high);
  let sum = 0;
  for (let k = 0; k < sums.length; k++) sums[k] = sum += weigh(seen, k * 4, (k % wide) / wide, Math.floor(k / wide) / high);
  for (let n = 0; n < many; n++) {
    const wanted = Math.random() * sum;
    let low = 0, last = sums.length - 1;
    while (low < last) { const middle = (low + last) >> 1; if (sums[middle] > wanted) last = middle; else low = middle + 1; }
    keep(n, ((low % wide) + Math.random()) / wide, (Math.floor(low / wide) + Math.random()) / high, seen, low * 4);
  }
}
const rest = () => new Promise((go) => setTimeout(go)); // lets the page answer between two pictures

type Parts = { body: ImageBitmap; limb: ImageBitmap; ten: ImageBitmap[]; depths: ImageBitmap[]; kinds: THREE.Vector4[]; places: THREE.Matrix4[]; him: THREE.IUniform; shared: Shared; many: number };
export async function createDust({ body, limb, ten, depths, kinds, places, him, shared, many }: Parts) {
  const from = new Float32Array(many * 4), colour = new Float32Array(many * 4);
  // How far a grain of the ten stands out of its picture, and two more chance numbers
  const more = Float32Array.from({ length: many * 3 }, () => Math.random());
  choose(body, many, (seen, i) => (seen[i + 3] > 150 ? 1 : 0), (n, x, y, seen, i) => { from[n * 4] = x; from[n * 4 + 1] = y; for (let k = 0; k < 3; k++) colour[n * 4 + k] = (seen[i + k] / 255) ** 2.2; colour[n * 4 + 3] = Math.random(); });
  await rest();
  // More than half of the grains belong to the ten
  const who = new Float32Array(many).fill(-1), own = Math.floor(many * 0.40), each = Math.floor((many - own) / 10);
  for (const [i, bitmap] of ten.entries()) {
    const deep = pixelsOf(depths[i]);
    choose(bitmap, each, (seen, k) => (seen[k + 3] > 150 ? 0.25 + 0.75 * seen[k] / 255 : 0), (nth, x, y, seen, k) => {
      const n = own + i * each + nth; who[n] = i; from[n * 4] = x; from[n * 4 + 1] = y;
      const tone = (seen[k] / 255) ** 1.6; colour.set([tone, tone * 0.45, tone * 0.1], n * 4);
      const high = deep.seen[(Math.floor(y * deep.high) * deep.wide + Math.floor(x * deep.wide)) * 4] / 255;
      more[n * 3] = Math.max(high - THIN, 0) * DEEP;
    });
    await rest();
  }
  choose(limb, many, (seen, i, x, y) => (seen[i] / 255) ** 2 * Math.min(1, x / 0.3) * Math.min(1, y / 0.1), (n, x, y) => { from[n * 4 + 2] = x; from[n * 4 + 3] = y; });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(more, 3));
  geometry.setAttribute("aFrom", new THREE.BufferAttribute(from, 4));
  geometry.setAttribute("aColour", new THREE.BufferAttribute(colour, 4));
  geometry.setAttribute("aWho", new THREE.BufferAttribute(who, 1));
  const { uEye, uTan, uShift, uTime } = shared;
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uEye, uTan, uShift, uTime, uPlaces: V(places), uKind: V(kinds), uBody: him, uSway: V(new THREE.Vector2()), uHome: V(0), uGone: V(0), uDrift: V(0), uLand: V(0), uDawn: V(0), uSize: V(1.5) },
  });
  const points = new THREE.Points(geometry, material), scene = new THREE.Scene(); points.frustumCulled = false; scene.add(points);
  return { uniforms: material.uniforms, scene };
}
