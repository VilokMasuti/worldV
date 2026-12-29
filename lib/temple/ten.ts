// The ten at the peak: the Vishwarupa. Ten solid sculptures with real depth, cut from the same relief as the temple wall. Two and
// two they strike out of him, black as stone, and stand behind his shoulders in a V, with him in front at its point. There the gold runs over them.
// They return into him as sand.
import * as THREE from "three";
import { NOISE, V } from "./vendor/arrow-post.js";
import { ORDER } from "./temple";
import { toTexture } from "./pictures";
import { blank } from "./stone";

// Where the face is in each picture, from the left and from below, and how large the figure is compared with the others
export const TEN = [
  { name: "matsya", face: [0.55, 0.77], size: 1.0 }, { name: "kurma", face: [0.55, 0.72], size: 0.84 }, { name: "varaha", face: [0.62, 0.77], size: 0.98 },
  { name: "narasimha", face: [0.54, 0.85], size: 0.90 }, { name: "vamana", face: [0.41, 0.78], size: 1.0, upright: true }, { name: "parashurama", face: [0.62, 0.67], size: 1.04 },
  { name: "rama", face: [0.50, 0.72], size: 1.0 }, { name: "balarama", face: [0.62, 0.665], size: 1.04 }, { name: "krishna-avatar", face: [0.60, 0.69], size: 1.02 }, { name: "kalki", face: [0.47, 0.635], size: 1.06 },
];
// Where the faces of the five pairs are: how far along its arm of the V each one stands, how high its face is, how deep behind
// him, how far it leans out, how much light it has and how tall it is (heights in screen heights). The first pair is next to him
const ARM = {
  wide: [[0, 0.040, -0.14, 0.05, 0.85, 0.465], [0.26, 0.145, -0.30, 0.09, 0.90, 0.405], [0.50, 0.228, -0.46, 0.12, 0.92, 0.355], [0.74, 0.298, -0.62, 0.13, 0.95, 0.320], [1, 0.350, -0.78, 0.14, 1.00, 0.300]],
  // A phone has no room for wings, so there they stand all round him: from below his feet up to his shoulders
  phone: [[0.42, -0.325, -0.14, 0.04, 1.00, 0.190], [0.95, -0.215, -0.24, 0.06, 0.95, 0.200], [1, -0.065, -0.34, 0.06, 0.88, 0.195], [1, 0.085, -0.44, 0.08, 0.80, 0.190], [0.90, 0.220, -0.54, 0.09, 0.74, 0.185]],
};
// The V grows with the screen, so nothing shrinks on a large one: where its two ends stand, from the middle
const isRound = (aspect: number) => aspect < 1.1; // no room for wings
export function armOf(aspect: number) {
  if (isRound(aspect)) return { from: 0, to: aspect / 2 - 0.066 * Math.min(1.25, aspect / 0.462), size: Math.min(1.25, aspect / 0.462) };
  return { from: 0.175 * Math.min(1, aspect / 1.6), to: Math.min(aspect * 0.42, aspect / 2 - 0.13), size: Math.min(1.12, 0.62 + 0.38 * (aspect / 1.78)) };
}
export const DEEP = 0.17, // how thick a sculpture is, for every unit of its height
  THIN = 0.10; // what is thinner than this in the picture of its depth is flat
const MIDDLE_TONE = 0.42, CONTRAST = 0.17; // of every figure, whatever its picture was like
export const AWAY = 2.6; // how far our eye is from him, in screen heights
const FROM = new THREE.Vector3(0.0, 1.00, 0.75).normalize(); // the light in front of them, it throws their shadows on each other

const BODY = /* glsl */ `
  precision highp float; precision highp int; precision highp sampler2D;
  uniform mat4 uTurn; uniform vec4 uKind; uniform sampler2D uDepth;
  in vec3 position; // where in the picture, and which side: 1 is his front, -1 his back
  vec3 solid() { float z = textureLod(uDepth, position.xy, 0.0).r; return (uTurn * vec4((position.x - uKind.x) * uKind.z * uKind.w, position.y - uKind.y, position.z * (max(z - ${THIN.toFixed(2)}, 0.0) * ${DEEP.toFixed(2)} + 0.004), 1.0)).xyz; }`;
const vertex = /* glsl */ `${BODY}
  uniform float uAspect; out vec2 vAt; out vec3 vP; flat out float vSide;
  void main() { vAt = position.xy; vSide = position.z; vP = solid(); float w = 1.0 - vP.z / ${AWAY.toFixed(2)}; gl_Position = vec4(vP.x * 2.0 / uAspect, vP.y * 2.0, -vP.z * 0.2 * w, w); }`;
const shadowVertex = /* glsl */ `${BODY} uniform mat4 uLight; out vec2 vAt; void main() { vAt = position.xy; gl_Position = uLight * vec4(solid(), 1.0); }`;
const shadowFragment = /* glsl */ `precision highp float; in vec2 vAt; uniform sampler2D uCarved; out vec4 o; void main() { if (textureLod(uCarved, vAt, 1.0).a < 0.5) discard; o = vec4(1.0); }`;
const fragment = /* glsl */ `
  precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; in vec2 vAt; in vec3 vP; flat in float vSide; out vec4 o;
  uniform mat4 uTurn, uLight; uniform vec4 uKind; uniform sampler2D uCarved, uShape; uniform sampler2DShadow uShadow; uniform vec3 uSun; uniform float uArrived, uGrow, uHome, uPair, uTier, uThere, uHeaven; uniform vec2 uTone;
  const float PI = 3.14159265;
  ${NOISE} ${ORDER}
  vec3 shine(vec3 n, vec3 v, vec3 l, vec3 mirror, float rough) { // GGX, the same metal as in the temple
    vec3 h = normalize(v + l); float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.03), nh = max(dot(n, h), 0.0), a = rough * rough, a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0, k = a * 0.5;
    return (mirror + (1.0 - mirror) * pow(1.0 - max(dot(v, h), 0.0), 5.0)) * nl * a2 / (PI * d * d) / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  }
  void main() {
    vec2 size = vec2(textureSize(uCarved, 0)); float blur = max(0.0, log2(max(length(dFdx(vAt) * size), length(dFdy(vAt) * size)))), one = exp2(blur);
    vec4 seen = textureLod(uCarved, vAt, blur); if (seen.a < 0.5) discard; float tone = clamp(${MIDDLE_TONE.toFixed(2)} + (seen.r / seen.a - uTone.x) * uTone.y, 0.0, 1.0);
    #define TONE(d) (textureLod(uCarved, vAt + d, blur).r / max(textureLod(uCarved, vAt + d, blur).a, 0.05))
    vec2 px = one / size; vec2 fine = vec2(TONE(vec2(-px.x, 0.0)) - TONE(vec2(px.x, 0.0)), TONE(vec2(0.0, -px.y)) - TONE(vec2(0.0, px.y))) * 1.1 * uTone.y / one;
    vec3 n = textureLod(uShape, vAt, max(0.0, blur + log2(float(textureSize(uShape, 0).y) / size.y))).rgb * 2.0 - 1.0; n = normalize(vec3(n.xy + fine, max(n.z, 0.08)));
    n = normalize(mat3(uTurn) * vec3(n.x * uKind.w, n.y, n.z * vSide));
    vec3 v = normalize(vec3(0.0, 0.0, ${AWAY.toFixed(2)}) - vP);
    // The soot of the temple is still in the deep lines, only the high places are polished gold
    float oil = smoothstep(0.02, 0.62, tone), patch_ = fbm(vAt * vec2(9.0, 16.0), 0, 3, 91); vec3 gold = mix(vec3(0.30, 0.10, 0.018), vec3(1.0, 0.56, 0.20), oil); float rough = clamp(0.50 - 0.20 * oil + 0.12 * patch_, 0.22, 0.8), open_ = mix(0.10, 1.0, oil);
    // Real shadows: the one in front darkens the one behind
    vec4 at = uLight * vec4(vP + n * 0.006, 1.0); at.xyz = at.xyz * 0.5 + 0.5; float lit = 0.0;
    for (int i = 0; i < 8; i++) { float a = float(i) * 2.39996 + gn(gl_FragCoord.xy * 0.71, 0, 5) * 3.0; lit += textureLod(uShadow, vec3(at.xy + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 8.0) * 0.0045, at.z - 0.0016), 0.0) / 8.0; }
    vec3 to = uSun - vP; float away = dot(to, to); vec3 l = to / sqrt(away), key = vec3(${FROM.x.toFixed(4)}, ${FROM.y.toFixed(4)}, ${FROM.z.toFixed(4)});
    vec3 light = shine(n, v, l, gold, rough) * vec3(1.0, 0.62, 0.30) * uGrow * 0.85 / (away + 0.09) + shine(n, v, l, gold, 0.7) * vec3(1.0, 0.5, 0.2) * uGrow * 0.35 / (away + 0.09);
    light += (shine(n, v, key, gold, rough) * 0.48 + gold * max(dot(n, key), 0.0) * 0.13) * vec3(1.0, 0.60, 0.26) * lit * uArrived * (1.0 + 1.3 * uHeaven);
    // What polished gold sees around it: the dark, one warm band at the height of the chakra, a little light from above
    vec3 r = reflect(-v, n); light += gold * (0.10 * (1.0 - smoothstep(0.0, 0.35, abs(r.y - 0.12))) + 0.10 * smoothstep(0.3, 1.0, r.y)) * mix(0.35, 1.0, lit) * uArrived;
    // The light of the wheel lies on the whole side that looks at it
    vec2 inward = normalize(uSun.xy - vP.xy); float turned = dot(n.xy, inward);
    light += gold * vec3(1.0, 0.66, 0.34) * smoothstep(-0.10, 0.95, turned) * uGrow * min(uArrived, 1.0) * 0.55 / (0.55 + 1.6 * away);
    light *= open_;
    light *= lightOn(vAt, uKind) * uTier * mix(0.10, 1.0, smoothstep(0.12, 0.58, vAt.y)) * mix(0.12, 1.40, smoothstep(-0.65, 0.60, turned)); // the side that looks away from him is darker
    // The chakra lights every edge that looks at it. On his way he has only this line of light
    float edge = pow(1.0 - max(dot(n, v), 0.0), 2.5); light += vec3(1.0, 0.45, 0.13) * edge * mix(0.35, 1.0, open_) * uGrow * mix(1.5, 1.25, min(uArrived, 1.0)) * (0.10 + 1.6 * max(dot(n, l), 0.0)) / (away + 0.35) * mix(0.6, 1.0, smoothstep(0.0, 0.44, vAt.y));
    // The wheel stands behind them, so every edge that turns to it catches its light: that makes one group of ten
    float rim = pow(1.0 - max(dot(n, v), 0.0), 1.7) * smoothstep(0.05, 0.75, turned);
    light += vec3(1.0, 0.56, 0.19) * rim * mix(0.5, 1.0, oil) * uGrow * min(uArrived, 1.0) * 6.0 / (1.0 + 2.0 * away);
    // A soft light of his own on every face, so each one can be known by it
    vec2 near_ = vec2((vAt.x - uKind.x) * uKind.z, vAt.y - uKind.y - 0.005) / vec2(0.050, 0.055); light += gold * vec3(1.0, 0.70, 0.40) * (0.10 + 1.5 * tone * tone) * (0.4 + 0.6 * max(n.z, 0.0)) * 0.55 * exp(-dot(near_, near_)) * min(uArrived, 1.0);
    light *= vec3(1.0, 0.86, 0.60); // old temple gold, never pale
    light /= 1.0 + 0.16 * max(light.r, max(light.g, light.b));
    // Grain after grain he becomes sand
    vec2 cell = floor(vAt * size * 0.55); float luck = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453), left = orderOfTen(vAt, uPair, uKind) + GRAIN * luck - homeOf(uHome); if (left < 0.0) discard;
    // He arrives as black stone. Then the gold runs over him, from the side that is next to Krishna to the far one, and its edge is still liquid
    float burnt = uThere * 1.75 - (1.0 - vAt.x) - 0.45 * (0.5 + fbm(vAt * vec2(5.0, 8.0) + uPair * 3.0, 0, 4, 53)), is_ = smoothstep(0.0, 0.10, burnt);
    vec3 stone = vec3(0.45, 0.40, 0.36) * dot(light, vec3(0.3, 0.6, 0.1)) * 0.20 + vec3(1.0, 0.50, 0.17) * rim * uGrow * 2.2;
    light = mix(stone, light, is_) + vec3(1.0, 0.33, 0.055) * (0.25 + tone) * (2.0 * exp(-burnt * burnt * 900.0) + 0.45 * exp(-max(burnt, 0.0) * 7.0) * is_) * step(uThere, 0.9999);
    float glows = (1.0 - smoothstep(0.02, 0.40, left)) * step(0.001, uHome); light = light * (1.0 + 0.15 * glows) + vec3(1.0, 0.36, 0.06) * 0.22 * tone * tone * glows; // first the whole figure turns into light
    // Solid from the first grain, never like glass
    o = vec4(max(light, 0.0), 1.0);
  }`;

// A net over his outline only, front and back. Empty places of the picture get no points at all
function toBody(bitmap: ImageBitmap, across: number) {
  const { width, height } = bitmap, down = Math.round((across * height) / width), board = blank(across, down).getContext("2d", { willReadFrequently: true })!;
  board.drawImage(bitmap, 0, 0, across, down); const seen = board.getImageData(0, 0, across, down).data, isHim = (x: number, y: number) => x >= 0 && y >= 0 && x < across && y < down && seen[(y * across + x) * 4 + 3] > 20;
  const places: number[] = [], net: number[] = [];
  for (const side of [1, -1]) {
    const numbers = new Map<number, number>(), number = (x: number, y: number) => { const k = y * (across + 1) + x; if (!numbers.has(k)) { numbers.set(k, places.length / 3); places.push(x / across, y / down, side); } return numbers.get(k)!; };
    for (let y = 0; y < down; y++) for (let x = 0; x < across; x++) if (isHim(x, y)) { const a = number(x, y), b = number(x + 1, y), c = number(x, y + 1), d = number(x + 1, y + 1); net.push(a, b, c, b, d, c); }
  }
  const body = new THREE.BufferGeometry(); body.setAttribute("position", new THREE.BufferAttribute(new Float32Array(places), 3)); body.setIndex(new THREE.BufferAttribute(new Uint32Array(net), 1));
  // Some pictures are pale, some are dark, some are blotched. With their average and their contrast they all become the same metal
  let sum = 0, squares = 0, many = 0;
  for (let k = 0; k < seen.length; k += 4) if (seen[k + 3] > 200) { const tone = seen[k] / 255; sum += tone; squares += tone * tone; many++; }
  const middle = sum / many, contrast = Math.sqrt(squares / many - middle * middle);
  return { body, tone: new THREE.Vector2(middle, CONTRAST / contrast) };
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const LONG = 0.42; // so much of the whole way one pair needs. The next one is already coming behind it

type Parts = { carved: ImageBitmap[]; shapes: THREE.Texture[]; depths: THREE.Texture[]; isSmall: boolean };
type Now = { comes: number; aspect: number; low: number; sun: number[]; grow: number; home: number; heaven: number; time: number };
export function createTen({ carved, shapes, depths, isSmall }: Parts) {
  const scene = new THREE.Scene(), dark = new THREE.Scene(), turns = TEN.map(() => new THREE.Matrix4());
  const uSun = V(new THREE.Vector3()), uAspect = V(1), uGrow = V(0), uHome = V(0), uHeaven = V(0), uLight = V(new THREE.Matrix4()), side_ = isSmall ? 1024 : 2048;
  const shadow = new THREE.WebGLRenderTarget(side_, side_, { depthTexture: Object.assign(new THREE.DepthTexture(side_, side_, THREE.UnsignedIntType), { compareFunction: THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }) });
  const kinds = TEN.map(({ face }, i) => new THREE.Vector4(face[0], face[1], carved[i].width / carved[i].height, i % 2 ? -1 : 1));
  const bodies = TEN.map((_, i) => {
    const own = { uCarved: V(toTexture(carved[i])), uShape: V(shapes[i]), uDepth: V(depths[i]), uTurn: V(turns[i]), uKind: V(kinds[i]), uArrived: V(0), uTier: V(1), uPair: V(i >> 1), uThere: V(0), uTone: V(new THREE.Vector2(0, 1)) };
    const common = { glslVersion: THREE.GLSL3, side: THREE.DoubleSide } as const, { body: form, tone } = toBody(carved[i], isSmall ? 130 : 230); own.uTone.value.copy(tone);
    const mesh = new THREE.Mesh(form, new THREE.RawShaderMaterial({ ...common, vertexShader: vertex, fragmentShader: fragment, uniforms: { ...own, uSun, uAspect, uGrow, uHome, uHeaven, uLight, uShadow: V(shadow.depthTexture) } }));
    const cast = new THREE.Mesh(form, new THREE.RawShaderMaterial({ ...common, vertexShader: shadowVertex, fragmentShader: shadowFragment, uniforms: { ...own, uLight } }));
    for (const one of [mesh, cast]) one.frustumCulled = false;
    scene.add(mesh); dark.add(cast);
    return { mesh, cast, own };
  });
  const lamp = new THREE.OrthographicCamera(-1.05, 1.05, 0.95, -0.95, 0.1, 5); lamp.position.copy(FROM).multiplyScalar(2.4); lamp.lookAt(0, 0, 0); lamp.updateMatrixWorld();
  uLight.value.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse);
  const spot = new THREE.Vector3(), turn = new THREE.Quaternion(), angles = new THREE.Euler(0, 0, 0, "ZYX"), large = new THREE.Vector3(), none = new THREE.Camera();

  // `comes` is how far the ten are on their way, 0 to 1. `low` is how far they sink on the screen when we look up. `sun` is the place of the light behind him on the screen.
  // Two and two they strike out from behind him along the arms of the V: most of the way at once, and the rest very slowly
  function update({ comes, aspect, low, sun, grow, home, heaven, time }: Now) {
    const { from, to, size } = armOf(aspect), arm = isRound(aspect) ? ARM.phone : ARM.wide, sinks = isRound(aspect) ? 0 : low; // the circle already fills the height
    TEN.forEach((one, i) => {
      const { mesh, cast, own } = bodies[i], side = i % 2 ? 1 : -1, pair = i >> 1, t = clamp01((comes - pair * (1 - LONG) / 4) / LONG), go = 1 - (1 - t) ** 3.5;
      const [along, y, z, lean, light, tall] = arm[pair], x = from + (to - from) * along, breath = Math.sin(time * 1.05 - pair * 0.4) * 0.0045 * t;
      const deep = z - 0.25 * (1 - go), far = 1 - deep / AWAY; // what is further away has to stand further out
      spot.set(side * x * go * far, (0.10 + (y - 0.10) * go + breath - sinks) * far, deep);
      angles.set(0, side * -1.1 * (1 - go), -side * (one.upright ? 0.02 : lean) * go); // Vamana looks up already, leaning back would hide his face
      turns[i].compose(spot, turn.setFromEuler(angles), large.setScalar(tall * one.size * size * far * (0.30 + 0.70 * go)));
      // The gold catches him on his way and is done when he stands
      own.uThere.value = clamp01((t - 0.10) / 0.90);
      own.uArrived.value = 1 + 0.5 * Math.sin(Math.PI * clamp01((t - 0.55) / 0.45)) ** 2;
      own.uTier.value = light;
      mesh.visible = cast.visible = t > 0 && home < 1;
    });
    uSun.value.set(sun[0], sun[1], 0.02); uAspect.value = aspect; uGrow.value = grow; uHome.value = home; uHeaven.value = heaven;
  }
  const isAny = () => bodies.some(({ mesh }) => mesh.visible);
  function drawShadow(renderer: THREE.WebGLRenderer) { renderer.setRenderTarget(shadow); renderer.clear(); renderer.render(dark, lamp); }
  function draw(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget) { renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, none); }
  return { scene, dark, shadow, update, isAny, drawShadow, draw, turns, kinds };
}
