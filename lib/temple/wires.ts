// The ten streams of light between him and his ten avatars, arranged in web.ts. Each one flies out of the back of an avatar, on a spiral, and strikes Krishna, his light swells, and the
// power runs back through it. When and how far, says turns.ts. Then all ten breathe with him, and at the end they let go. A hand can bend them, and when it lets go they come to rest.
import * as THREE from "three";
import { STATUE } from "./temple";
import { HEAD, V } from "./vendor/arrow-post.js";
import type { Look } from "./niches";
import { pull, type Spring } from "./spring";
import { poseOf, smooth, STRIKES, type One } from "./turns";
import { arrangeFibres, breathAt, gripAt, HANDS, hangAt, PLANE, type Rope } from "./web";

const POINTS = 32; // for each stream. Between them the graphics card draws a smooth curve, and it also places the fibres round it
const STEP = 1 / 120; // seconds, at most. The streams are tight, so they need small steps
const TENSION = 2600, BACK = 60, SLOWS = 7, HOLD = 620, REACH = 0.08; // REACH: how near a hand has to be, in screen heights

const SWELLS = { mass: 1, stiffness: 46, damping: 9 }; // his light, when power arrives in it
const RUNS = 0.42; // seconds in which the power runs back through a stream

type Seen = Look & { port: THREE.Vector3 };
export type Hand = { x: number; y: number; isThere: boolean }; // in shares of the screen, from the left and from below

const vert = HEAD + /* glsl */ `
  in vec3 position; in vec4 aFibre; in vec2 aKind; // position: along the fibre 0 to 1, and across it -1 or 1. aFibre: which stream, where round it, its own number, its side. aKind: how thick, and 1 for a core
  uniform highp sampler2D uPoints; uniform vec3 uEye, uPort; uniform vec2 uTan, uLines; uniform float uShift, uPart, uTime;
  out float vAlong, vCross, vPixels, vOwn, vSeen, vTip, vSpark, vFront, vPower, vCore, vRound, vFlow; out vec2 vSide, vSee;
  vec4 texel(int i) { return texelFetch(uPoints, ivec2(clamp(i, 0, ${POINTS - 1}), int(aFibre.x)), 0); }
  vec3 curve(float s) { float at = s * ${(POINTS - 1).toFixed(1)}; int i = int(min(floor(at), ${(POINTS - 2).toFixed(1)})); float t = at - float(i);
    vec3 a = texel(i - 1).xyz, b = texel(i).xyz, c = texel(i + 1).xyz, d = texel(i + 2).xyz; return 0.5 * (2.0 * b + (c - a) * t + (2.0 * a - 5.0 * b + 4.0 * c - d) * t * t + (3.0 * b - a - 3.0 * c + d) * t * t * t); }
  vec2 seen(vec3 p) { vec3 r = p - uEye; return (r.xy / max(-r.z, 0.05) - vec2(0.0, uShift)) / uTan.y * 0.5; } // the same look as lookAt() in temple.ts, in screen heights from the middle
  // Power on its way: a sharp head and a long tail behind it. ahead: how far this place lies behind the head
  float comet(float behind, float tail) { return behind < 0.0 ? exp(behind * 45.0) : exp(-behind * tail); }
  vec2 aside; float last, near, full, wide, front; // aside: across the stream
  // How thick the stream is here: a fine point of light in him, and wide where it leaves the back of the avatar
  float bodyAt(float s) { return wide * mix(0.30, 1.0, smoothstep(0.0, 0.85, s)); }
  vec2 fibreAt(float s) {
    float side = aFibre.w, own = aFibre.z, other = fract(own * 7.3), body = bodyAt(s);
    float angle = aFibre.y + side * s * mix(4.0, 10.0, own) + side * uTime * mix(0.20, 0.50, own);
    float across = body * (mix(0.10, 1.15, other) * cos(angle) + 0.20 * sin(s * 15.0 + own * 30.0 - uTime * 1.1)); front = sin(angle);
    return seen(curve(s)) + aside * across;
  }
  void main() {
    bool isCore = aKind.y > 0.5; if (uPart < 0.5 && !isCore || uPart > 1.5 && isCore) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } // the core alone throws the shadow of the stream
    last = texel(0).w; full = texel(5).w; near = texel(6).w; vSpark = texel(1).w; vCore = aKind.y;
    vec3 end3 = texel(${POINTS - 1}).xyz; vec2 from = seen(texel(0).xyz), to = seen(end3); float size = mix(length(to - from), 0.55, 0.55);
    wide = size * mix(0.011, 0.040, full);
    float s = mix(near, last, 1.0 - pow(1.0 - position.x, 1.4)), surge = texel(2).w, goesIn = texel(3).w, comesOut = texel(4).w;
    aside = normalize(seen(curve(min(s + 0.01, 1.0))) - seen(curve(max(s - 0.01, 0.0))) + 1e-6); aside = vec2(aside.y, -aside.x);
    vec2 at = isCore ? seen(curve(s)) : fibreAt(s); vFront = isCore ? 0.0 : front;
    vec2 way = isCore ? seen(curve(min(s + 0.004, 1.0))) - seen(curve(max(s - 0.004, 0.0))) : fibreAt(min(s + 0.003, 1.0)) - fibreAt(max(s - 0.003, 0.0)); way = normalize(way + vec2(1e-6, 0.0)); vec2 side = vec2(-way.y, way.x);
    vRound = 0.0;
    vPower = (goesIn < 0.0 ? 0.0 : 1.15 * comet(s - goesIn, 5.0) * (1.0 - smoothstep(0.86, 1.0, goesIn)) * smoothstep(0.0, 0.14, goesIn)) + (comesOut < 0.0 ? 0.0 : 1.15 * comet(comesOut - s, 5.0) * (1.0 - smoothstep(0.9, 1.0, comesOut))) + (surge < 0.0 ? 0.0 : 2.2 * comet(s - surge, 7.0));
    // The light also runs in every single fibre, in one half of them to him and in the other half away from him
    float runs = 0.5 + 0.5 * sin(s * mix(16.0, 27.0, aFibre.z) - aFibre.w * uTime * mix(2.4, 3.8, aFibre.z) + aFibre.z * 50.0); vFlow = runs * runs * runs;
    vTip = (1.0 - smoothstep(0.0, 0.22, last - s)) * smoothstep(0.0, 0.05, 1.0 - last) + 1.3 * (1.0 - smoothstep(0.0, 0.25, s - near)) * smoothstep(0.0, 0.05, near); // an end that moves is hot
    float pixel = 1.0 / uLines.y, half_ = isCore ? bodyAt(s) * (uPart < 0.5 ? 1.5 : 2.6) : aKind.x * size * mix(0.55, 1.0, full) * (1.0 + 0.5 * min(vPower, 1.5)); half_ *= uPort.z;
    float thin = max(half_, 0.6 * pixel), strip = isCore ? thin : thin + pixel; if (uPart < 0.5) at.y -= bodyAt(s) * 0.9;
    vec2 screen = at / vec2(uTan.x / uTan.y, 1.0) * uPort.z + uPort.xy + side * position.y * strip / vec2(uTan.x / uTan.y, 1.0);
    vAlong = s; vCross = position.y * strip / thin; vPixels = half_ * uLines.y; vOwn = aFibre.z; vSide = side; vSee = (screen - uPort.xy) / uPort.z + 0.5;
    vSeen = min(1.0, half_ / (0.6 * pixel)) * step(0.004, last - near) * smoothstep(0.0, 0.03, s) * mix(0.36, 1.0, max(full, min(1.0, 0.5 * vPower))); // at home it is calm
    gl_Position = vec4(screen * 2.0 - 1.0, 0.0, 1.0);
  }`;

const frag = HEAD + /* glsl */ `
  in float vAlong, vCross, vPixels, vOwn, vSeen, vTip, vSpark, vFront, vPower, vCore, vRound, vFlow; in vec2 vSide, vSee; out vec4 o;
  uniform sampler2D uBody; uniform vec3 uEye; uniform vec2 uTan; uniform float uShift, uPart, uTime, uHeat; // uPart: 0 the shadows, 1 the cores and the fibres on the far side, 2 the fibres on our side
  // He stands before the streams, and his chakra behind them
  vec3 before() {
    vec2 body = uEye.xy + ((vSee * 2.0 - 1.0) * uTan + vec2(0.0, uShift)) * (uEye.z - ${STATUE.z.toFixed(3)}), at = vec2(body.x / ${STATUE.wide.toFixed(4)} + 0.478, body.y / 1.183 + 0.078);
    float inside = step(0.0, at.x) * step(at.x, 1.0) * step(0.0, at.y) * step(at.y, 1.0); at = clamp(at, 0.0, 1.0);
    float hands = min(distance(body, vec2(${HANDS[0].join(", ")})), distance(body, vec2(${HANDS[1].join(", ")})));
    // he, his soft shadow on what is close behind him, and the deep shadow behind his hands. A stream that the wheel carries past a hand runs on in the dark there, or he would seem to hold it
    return vec3(min(1.0, texture(uBody, at).a * 1.08) * inside, textureLod(uBody, at, 5.5).a * inside, 1.0 - smoothstep(0.05, 0.19, hands));
  }
  void main() {
    vec3 him = before(); float free = (1.0 - him.x) * (1.0 - 0.45 * him.z) * vSeen, c = vCross; if (free < 0.003) discard;
    if (uPart < 0.5) { o = vec4(0.0, 0.0, 0.0, 0.42 * exp(-c * c * 3.0) * (1.0 - smoothstep(0.7, 1.0, abs(c))) * free); return; }
    float shaded = (1.0 - 0.70 * smoothstep(0.05, 0.60, him.y)) * (1.0 - 0.90 * him.z), power = vPower + 0.7 * vSpark + 0.4 * uHeat + 1.8 * vTip * vTip;
    if (vCore > 0.5) { // no thing, only the light that the fibres carry between them
      float soft = exp(-c * c * 5.0) * (1.0 - smoothstep(0.6, 1.0, abs(c)));
      o = vec4(mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.46, 0.13), min(power * 0.5, 1.0)) * soft * (0.40 + 0.12 * sin(vAlong * 21.0 - uTime * 2.1 + vOwn * 40.0) + 0.60 * power) * shaded * free, 0.0); return;
    }
    float isFront = smoothstep(-0.25, 0.25, vFront), part = uPart > 1.5 ? isFront : 1.0 - isFront; if (part < 0.01) discard;
    float edge = 1.0 / max(vPixels, 0.6), cover = 1.0 - smoothstep(1.0 - edge * 0.5, 1.0 + edge * 0.5, abs(c)); c = clamp(c, -0.999, 0.999);
    // Gold drawn out as fine as hair, and lit from within: red gold at its sides, nearly white where the power is
    float round_ = sqrt(1.0 - c * c), key = pow(max(dot(vec3(vSide * c, round_), normalize(vec3(-0.35, 0.75, 0.55))), 0.0), 9.0), energy = 0.42 + 0.95 * vFlow * mix(0.6, 1.0, vOwn) + 1.7 * power; energy *= 1.0 - 0.55 * vRound;
    vec3 light = mix(vec3(0.62, 0.13, 0.010), vec3(1.0, 0.36, 0.055), round_) * (0.22 + 0.55 * key) + mix(vec3(1.0, 0.27, 0.03), vec3(1.0, 0.60, 0.24), min(energy * 0.38, 1.0)) * energy * (0.35 + 0.65 * round_);
    float a = cover * part * free; o = vec4(light * mix(0.42, 1.0, isFront) * shaded * a, a * mix(0.9, 0.55, min(power, 1.0)));
  }`;

export function createWires(body: THREE.Texture, isSmall: boolean) {
  const fibres = arrangeFibres(isSmall), count = 10, values = new Float32Array(count * POINTS * 4), points = new THREE.DataTexture(values, POINTS, count, THREE.RGBAFormat, THREE.FloatType);
  const rest = new Float32Array(count * POINTS * 3), off = new Float32Array(count * POINTS * 3), speed = new Float32Array(count * POINTS * 3);

  const strip = new THREE.InstancedBufferGeometry(), LONG = (POINTS - 1) * 3, corners: number[] = [], index: number[] = [];
  for (let i = 0; i <= LONG; i++) { corners.push(i / LONG, -1, 0, i / LONG, 1, 0); if (i < LONG) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  strip.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3)); strip.setIndex(index); strip.instanceCount = fibres.length;
  strip.setAttribute("aFibre", new THREE.InstancedBufferAttribute(new Float32Array(fibres.flatMap(({ avatar, turn, own, side }) => [avatar, turn, own, side])), 4));
  strip.setAttribute("aKind", new THREE.InstancedBufferAttribute(new Float32Array(fibres.flatMap(({ own, isCore }) => [(0.0014 + 0.0034 * ((own * 3.7) % 1) ** 3) * (isSmall ? 1.3 : 1), Number(isCore)])), 2));
  const shared = { uPoints: V(points), uBody: V(body), uEye: V(new THREE.Vector3()), uPort: V(new THREE.Vector3(0.5, 0.5, 1)), uTan: V(new THREE.Vector2(1, 1)), uLines: V(new THREE.Vector2(1, 1)), uShift: V(0), uTime: V(0), uHeat: V(0) };
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  for (const part of [0, 1, 2]) {
    const mesh = new THREE.Mesh(strip, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag, uniforms: { ...shared, uPart: V(part) }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    mesh.frustumCulled = false; mesh.renderOrder = part; scene.add(mesh);
  }

  // spark: the answer of the avatar's edge, surge: where the power is on its way back to him, or -1
  const answers = Array.from({ length: 10 }, () => ({ spark: 0, surge: -1, was: 0 }));
  const gift: Spring = { value: 0, speed: 0 };
  let now = 0, struck = 0; // the time of the last picture, and the light where a stream has just struck him

  function answer(ten: One[], seconds: number) {
    struck *= Math.exp(-seconds / 0.45);
    answers.forEach((one, avatar) => {
      const { way, isQuiet } = ten[avatar];
      if (one.was < STRIKES && way >= STRIKES && !isQuiet) { one.surge = 0; struck = 1; gift.speed = Math.min(5, gift.speed + 4); }
      if (one.surge >= 0 && (one.surge += seconds / RUNS) > 1.1) { one.surge = -1; one.spark = 1; }
      one.spark *= Math.exp(-seconds / 0.5); one.was = way;
    });
  }

  function swing(seconds: number, look: Seen, hand: Hand, ten: One[]) {
    answer(ten, seconds);
    const { eye, tan, shift, port } = look, handX = ((hand.x - port.x) / port.z) * 2 * tan.x, handY = ((hand.y - port.y) / port.z) * 2 * tan.y + shift, reach = (REACH * 2 * tan.y) / port.z;
    const grip = HOLD * gripAt(eye.x + handX * (eye.z - PLANE), eye.y + handY * (eye.z - PLANE));
    pull(gift, 0, Math.min(seconds, 0.1), SWELLS);
    const time = Math.min(seconds, 0.05), steps = Math.ceil(time / STEP), step = time / steps;
    for (let n = 0; n < steps; n++) for (let i = 0; i < count; i++) {
      for (let j = 1; j < POINTS - 1; j++) {
        const k = (i * POINTS + j) * 3, away = eye.z - rest[k + 2] - off[k + 2];
        let toX = 0, toY = 0, toZ = 0;
        if (hand.isThere) {
          const goesX = eye.x + handX * away - rest[k] - off[k], goesY = eye.y + handY * away - rest[k + 1] - off[k + 1], near = Math.exp(-(goesX * goesX + goesY * goesY) / (reach * away) ** 2);
          if (near > 0.02) { toX = goesX * near * grip; toY = goesY * near * grip; toZ = Math.hypot(off[k], off[k + 1]) * near * grip * 0.25; } // what we pull comes towards us
        }
        for (let c = 0; c < 3; c++) {
          const at = k + c, to = c === 0 ? toX : c === 1 ? toY : toZ, own = off[at];
          speed[at] += (TENSION * (off[at - 3] + off[at + 3] - 2 * own) - BACK * own - SLOWS * speed[at] + to) * step;
        }
      }
      for (let at = (i * POINTS + 1) * 3; at < (i * POINTS + POINTS - 1) * 3; at++) off[at] += speed[at] * step;
    }
  }

  return {
    scene, camera, shared, values, // values: every point as it is drawn, so a check can see where the wires are
    // A touch plucks all of them like the strings of a veena
    pluck() {
      for (let i = 0; i < count; i++) {
        const k = i * POINTS * 3, end = k + (POINTS - 1) * 3, x = rest[end] - rest[k], y = rest[end + 1] - rest[k + 1], long = Math.hypot(x, y) || 1;
        for (let j = 1; j < POINTS - 1; j++) { const hard = 1.1 * Math.sin((Math.PI * j) / (POINTS - 1)); speed[k + j * 3] += (y / long) * hard; speed[k + j * 3 + 1] -= (x / long) * hard; }
      }
    },
    speak() { answers.forEach((one, i) => { one.surge = i * 0.02; }); gift.speed = Math.min(5, gift.speed + 3); }, // when his words light up, all ten answer
    move: swing,
    sparkOf: (avatar: number) => answers[avatar].spark + 0.12 * breathAt(now, avatar).flares,
    struck: () => struck,
    gift: (ten: One[]) => 0.6 * Math.tanh((Math.max(0, gift.value) + 0.028 * ten.reduce((sum, one, avatar) => sum + (one.way > STRIKES && one.gone < 0.5 ? breathAt(now, avatar).swells : 0), 0)) / 0.6), // how much his light swells right now
    draw(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, look: Seen, ropes: Rope[], ten: One[], { time, heat }: { time: number; heat: number }) {
      ropes.forEach((rope, i) => { for (let j = 0; j < POINTS; j++) hangAt(rest, (i * POINTS + j) * 3, j / (POINTS - 1), rope, look); }); // here and not in move(), so the streams end where the avatars are in this picture
      now = time;
      // The first stretch from his back never swings, so no wave and no visitor can bring a stream into his hands
      for (let k = 0; k < count * POINTS; k++) { const swings = smooth(4, 14, k % POINTS) * smooth(POINTS - 1, POINTS - 8, k % POINTS); for (let c = 0; c < 3; c++) values[k * 4 + c] = rest[k * 3 + c] + off[k * 3 + c] * swings; }
      answers.forEach(({ spark, surge }, i) => {
        const { goesIn, comesOut } = breathAt(time, i), { near, far, wakes, comes, swells } = poseOf(ten[i]), full = Math.max(0.4 * wakes, 0.4 * comes, 0.9 * swells); // the points also carry what the whole stream needs to know, one number each
        [far, spark, surge, goesIn, comesOut, full, near].forEach((value, j) => { values[(i * POINTS + j) * 4 + 3] = value; });
      });
      points.needsUpdate = true;
      shared.uEye.value.set(look.eye.x, look.eye.y, look.eye.z); shared.uTan.value.set(look.tan.x, look.tan.y); shared.uPort.value.copy(look.port); shared.uShift.value = look.shift; shared.uLines.value.set(target.width, target.height);
      shared.uTime.value = time; shared.uHeat.value = heat;
      renderer.setRenderTarget(target); renderer.render(scene, camera);
    },
  };
}
