import * as THREE from "three";
import { lifeOf, type State } from "../timeline";
import { ALONE, AVATAR_SHAPE, FACES, isMirrored, type Layout } from "../layout";
import { breathe } from "../breathe";
import type { Shared } from "./surface";

// The light while it is on its way: thrown off by the turning wheel to the ten, and later from the ten into
// his heart. Before that they weave the one who stands alone in the wheel.
// Every spark has one place in the body of one of the ten. Where it is just now follows from the film and the
// time alone, so it can also run backwards.

const SIZE = { width: 2000, height: 1280 }; // of the small sheet with the outlines of the ten

export async function createSparks(shared: Shared, state: State, isSmallDevice: boolean) {
  const each = isSmallDevice ? 13_000 : 62_000;
  const homes = await findHomes(each);
  const geometry = new THREE.BufferGeometry();
  const count = each * 10;
  // Where it lives in the body of its avatar, and which of the ten that is
  geometry.setAttribute("position", new THREE.BufferAttribute(homes, 3));
  const luck = new Float32Array(count * 4);
  for (let i = 0; i < luck.length; i++) {
    if (i % 20_000 === 0) await breathe();
    luck[i] = Math.random();
  }
  geometry.setAttribute("aLuck", new THREE.BufferAttribute(luck, 4));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const uniforms = {
    ...shared,
    uPlaces: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) },
    uLeans: { value: Array<number>(10).fill(0) },
    uWheel: { value: new THREE.Vector2() },
    uAlone: { value: new THREE.Vector4() },
    uFace: { value: new THREE.Vector2() },
    uOut: { value: 0 },
    uWay: { value: 1 },
    uHeart: { value: 0 },
    uUnit: { value: 1 },
    uEach: { value: each },
    uIsTall: { value: 0 },
    uThrown: { value: 0 },
    uFeed: { value: 0 },
    uLoose: { value: 0 },
    uDrained: { value: 0 },
    uBlow: { value: 0 },
    uRush: { value: 0 },
  };
  const points = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: FLIES,
      fragmentShader: GLOWS,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 13.5; // in front of the wheel and the ten, behind Krishna

  return {
    points,
    // `rush` is the speed of the scroll: the streams run faster while the visitor pulls. It is a sum, so
    // nothing jumps when he stops.
    update(layout: Layout, bodies: THREE.Vector4[], aspect: number, rush: number) {
      bodies.forEach((body, i) =>
        uniforms.uPlaces.value[i].set(body.x, body.y, body.z * (isMirrored(i) ? -1 : 1), body.w),
      );
      uniforms.uLeans.value = layout.ten.map(({ lean }) => lean);
      uniforms.uWheel.value.set(layout.wheel.y, layout.wheel.radius);
      uniforms.uHeart.value = layout.heart;
      uniforms.uUnit.value = layout.unit;
      uniforms.uIsTall.value = aspect < 1.2 ? 1 : 0;
      uniforms.uThrown.value = state.thrown;
      uniforms.uFeed.value = state.feed;
      uniforms.uLoose.value = state.loose;
      uniforms.uDrained.value = state.drained;
      uniforms.uBlow.value = state.blow;
      uniforms.uRush.value = rush;
      const life = lifeOf(state.turn);
      const isAlone = life.out > 0;
      const size = isAlone ? layout.alone * ALONE[life.avatar] * life.near : 0;
      uniforms.uAlone.value.set(0, layout.wheel.y, size * AVATAR_SHAPE, size);
      uniforms.uFace.value.set(FACES[life.avatar][0], FACES[life.avatar][1]);
      uniforms.uOut.value = life.out;
      uniforms.uWay.value = life.isLeaving ? -1 : 1; // they go on in the direction in which the wheel turns
      geometry.setDrawRange(isAlone ? life.avatar * each : 0, isAlone ? each : count);
      points.visible =
        isAlone || (state.thrown > 0 && state.thrown < 1) || (state.loose > 0 && state.drained < 1);
    },
  };
}

// Places inside of the ten bodies, found by chance.
async function findHomes(each: number) {
  const answer = await fetch("/krishna/avatars-small.webp");
  if (!answer.ok) throw new Error(`avatars-small.webp: ${answer.status}`);
  const picture = await createImageBitmap(await answer.blob());
  const sheet = new OffscreenCanvas(SIZE.width, SIZE.height);
  const pen = sheet.getContext("2d", { willReadFrequently: true })!;
  pen.drawImage(picture, 0, 0, SIZE.width, SIZE.height);
  picture.close();
  const { data } = pen.getImageData(0, 0, SIZE.width, SIZE.height);
  const homes = new Float32Array(each * 10 * 3);
  const wide = SIZE.width / 5;
  const high = SIZE.height / 2;
  for (let avatar = 0; avatar < 10; avatar++) {
    const left = (avatar % 5) * wide;
    const top = avatar < 5 ? 0 : high;
    let tries = 0;
    for (let i = 0; i < each;) {
      if (++tries % 5000 === 0) await breathe();
      const x = Math.random();
      const y = Math.random();
      if (data[(Math.floor(top + y * high) * SIZE.width + Math.floor(left + x * wide)) * 4] < 140) continue;
      homes.set([x, 1 - y, avatar], (avatar * each + i++) * 3);
    }
  }
  return homes;
}

const FLIES = /* glsl */ `
  uniform vec4 uPlaces[10];
  uniform float uLeans[10];
  uniform vec4 uAlone;
  uniform vec2 uScreen, uWheel, uFace;
  uniform float uOut, uWay;
  uniform float uTime, uHeart, uUnit, uEach, uIsTall, uThrown, uFeed, uLoose, uDrained, uBlow, uRush;
  attribute vec4 aLuck;
  varying vec3 vLight;
  float dice(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
  void nowhere() {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    vLight = vec3(0.0);
  }
  void main() {
    int who = int(position.z + 0.5);
    bool isAlone = uAlone.w > 0.0;
    vec4 place = isAlone ? uAlone : uPlaces[who];
    vec2 inBody = (position.xy - 0.5) * place.zw;
    float leans = isAlone ? 0.0 : uLeans[who], c = cos(leans), s = sin(leans);
    vec2 heart = vec2(0.0, uHeart), home = place.xy + vec2(inBody.x * c - inBody.y * s, inBody.x * s + inBody.y * c), at;
    // Most sparks are quiet and a few are bright. That is what sparkles.
    float sparkle = 0.30 + aLuck.w * aLuck.w
      + (aLuck.w > 0.985 ? 6.0 * (0.55 + 0.45 * sin(uTime * mix(1.5, 4.0, aLuck.z) + aLuck.x * 40.0)) : 0.0);
    float shines = 1.0, size = 1.0;
    vec3 colour;

    if (isAlone) {
      // The wheel gives him its grains. Each one is heavy: it runs along with the wheel, goes a little over its
      // place in his body and swings back into it.
      float share = clamp((uOut - aLuck.x * 0.45) / 0.55, 0.0, 1.0);
      if (share <= 0.0) { nowhere(); return; }
      // The same swing as springEase(0.3), and it ends exactly in its place
      float lands = (1.0 - exp(-7.0 * share) * (cos(7.14 * share) + 0.98 * sin(7.14 * share))) / 0.99873;
      vec2 middle = vec2(0.0, uWheel.x), to = home - middle;
      float along = atan(to.x, to.y) - (1.0 - lands) * uWay * mix(0.7, 1.7, aLuck.z);
      at = middle + vec2(sin(along), cos(along)) * mix(uWheel.y * mix(0.45, 0.98, aLuck.y), length(to), lands);
      at += 0.0016 * place.w * vec2(sin(uTime * 0.9 + aLuck.x * 60.0), cos(uTime * 0.8 + aLuck.y * 60.0));
      float isHome = smoothstep(0.75, 1.0, share);
      vec2 toFace = (position.xy - uFace) * vec2(0.625, 1.0);
      // No grain stays lying on his face
      shines = smoothstep(0.0, 0.12, share) * (1.0 - isHome * exp(-dot(toFace, toFace) / 0.008));
      colour = mix(vec3(0.80, 0.88, 1.0), vec3(1.0, 0.62, 0.22), smoothstep(0.1, 0.7, share)) * 0.9;
      float burns = 0.5 + 0.5 * sin(uTime * mix(1.2, 3.4, aLuck.z) + aLuck.x * 90.0);
      sparkle = mix(aLuck.w > 0.80 ? 2.4 : 0.16, aLuck.w > 0.97 ? 2.2 * burns * burns : 0.0, isHome);
      size = mix(1.0, 1.35, aLuck.y);
    } else if (uLoose <= 0.0) {
      // Thrown: the blades let go of their gold first. It leaves the wheel in the direction in which the
      // wheel turns, and swings out to one of the ten.
      float when = aLuck.x * 0.50 + aLuck.z * 0.06, share = clamp((uThrown - when) / 0.44, 0.0, 1.0);
      if (share <= 0.0 || share >= 1.0) { nowhere(); return; }
      // On the way the sparks of one body run close together in a few threads. Only at the end each one finds
      // its own place.
      float thread = floor(aLuck.y * 34.0) + float(who) * 53.0;
      vec2 lane = place.xy + (vec2(dice(thread), dice(thread + 300.0)) - 0.5) * 0.55 * abs(place.zw);
      vec2 middle = vec2(0.0, uWheel.x), to = mix(lane, home, smoothstep(0.62, 0.96, share)) - middle;
      float radius = uWheel.y * mix(1.0, 0.30, aLuck.x), far = length(to), goal = atan(to.x, to.y);
      float slows = 1.0 - pow(1.0 - share, 2.4), behind = (1.0 - slows) * mix(1.7, 2.3, dice(thread + 500.0));
      float along = goal - behind, out_ = mix(radius, far, share * share * (3.0 - 2.0 * share));
      at = middle + vec2(sin(along), cos(along)) * out_;
      shines = smoothstep(0.0, 0.10, share) * (1.0 - smoothstep(0.88, 1.0, share));
      colour = mix(vec3(1.0, 0.70, 0.32), vec3(1.0, 0.50, 0.15), smoothstep(0.0, 0.6, share)) * 0.80;
      // Few and bright, or it would look like smoke
      sparkle = aLuck.w > 0.82 ? 5.0 * (0.6 + 0.4 * sin(uTime * 5.0 + aLuck.z * 40.0)) : 0.09;
      size = mix(0.9, 1.25, aLuck.y);
    } else {
      // Home: what has come loose runs in threads into his heart, again and again. The nearer it is, the
      // faster it is drawn in, like something that falls.
      float line = mix(-0.30, 1.10, uLoose),
        loose = 1.0 - smoothstep(line - 0.20, line + 0.16, position.y + (aLuck.z - 0.5) * 0.18);
      if (loose <= 0.0) { nowhere(); return; }
      float thread = floor(aLuck.x * 190.0) + float(who) * 197.0, a = dice(thread), b = dice(thread + 200.0);
      float cycle = fract(aLuck.y + (uTime + uRush) * mix(0.070, 0.115, aLuck.z)),
        way = clamp(loose * pow(cycle, 1.45) * 1.04, 0.0, 1.0);
      vec2 start = place.xy + vec2((dice(thread + 600.0) - 0.5) * 0.50 * place.z,
        -mix(0.02, 0.26, dice(thread + 800.0)) * place.w);
      vec2 body = mix(home, start, smoothstep(0.02, 0.24, way)), from = place.xy - heart;
      // Each stream first falls a little and then is drawn in. On a phone the lowest two swing out to the
      // sides, or they would look like legs.
      bool isLowest = who == 0 || who == 9;
      vec2 bend = heart + (isLowest && uIsTall > 0.5 ? vec2(from.x * 1.75, from.y * 0.42)
        : vec2(from.x * 0.58, min(from.y, 0.15 * uUnit) - 0.15 * uUnit));
      vec2 own = sqrt(-2.0 * log(max(a, 0.02))) * vec2(cos(b * 6.283), sin(b * 6.283)) * 0.0165 * uUnit;
      float wave = sin(way * 7.0 - uTime * 0.6 + dice(thread + 400.0) * 6.283) * 0.0050 * uUnit;
      at = body * (1.0 - way) * (1.0 - way) + 2.0 * bend * way * (1.0 - way) + heart * way * way
        + (own + wave) * sin(3.1416 * way) + (aLuck.zw - 0.5) * 0.0018;
      shines = smoothstep(0.0, 0.05, cycle) * (1.0 - smoothstep(0.93, 1.0, cycle));
      shines *= smoothstep(-0.05, 0.03, uFeed * 1.08 - way); // the first light has a front, and it arrives
      bool isLow = who < 2 || who > 7;
      // And the last light has an end, and it is drawn in. On a phone the low ones go first
      shines *= smoothstep(-0.10, 0.02, way - uDrained * (isLow && uIsTall > 0.5 ? 3.2 : 1.10));
      colour = mix(vec3(1.0, 0.58, 0.20), vec3(1.0, 0.47, 0.13), smoothstep(0.0, 0.55, way))
        * mix(0.40, 0.62, way) * mix(1.0, 0.62, smoothstep(0.5, 1.0, uLoose));
      float reach = (length(at - heart) - uBlow * 1.25) / 0.10;
      shines *= 1.0 + 3.0 * exp(-reach * reach) * step(0.001, uBlow) * (1.0 - uBlow);
    }
    if (shines < 0.002) { nowhere(); return; }
    size *= max(1.8, uScreen.y * 0.00105);
    gl_Position = vec4(at.x * 2.0 * uScreen.y / uScreen.x, at.y * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = size;
    float spread = uScreen.y / 2160.0 * place.w / 0.215;
    vLight = colour * sparkle * shines * spread * spread * (62000.0 / uEach) * 0.42 / (0.1745 * size * size);
  }`;

const GLOWS = /* glsl */ `
  varying vec3 vLight;
  void main() {
    vec2 from = gl_PointCoord - 0.5;
    gl_FragColor = vec4(vLight * exp(-dot(from, from) * 18.0), 0.0);
  }`;
