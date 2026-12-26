import * as THREE from "three";
import type { State } from "../timeline";
import { breathe } from "../breathe";
import type { Shared } from "./surface";

// The night sky. It is no photo: every star is one point, drawn for the pixels of this screen, so it is as
// sharp on 4K as on a phone.
// There are few bright and very many faint ones, like in the real sky, and most of them lie in the Milky Way.
// The sky has depth and turns very slowly around one point, as it does above the earth.

// Half of the width of the sky, in screen heights. It is larger than the screen, because it turns
const REACH = 1.75;
const TILT = 0.62; // the Milky Way goes up to the right

// Soft noise. It gives the Milky Way its uneven edge and its dark lanes.
const dice = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
function noise(x: number, y: number, layers: number) {
  let sum = 0;
  let part = 0.5;
  for (let i = 0; i < layers; i++) {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const fx = x - cx;
    const fy = y - cy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const low = dice(cx, cy) + (dice(cx + 1, cy) - dice(cx, cy)) * sx;
    const high = dice(cx, cy + 1) + (dice(cx + 1, cy + 1) - dice(cx, cy + 1)) * sx;
    sum += part * (low + (high - low) * sy);
    [x, y] = [(0.8 * x + 0.6 * y) * 2.03 + 17.3, (-0.6 * x + 0.8 * y) * 2.03 + 17.3];
    part *= 0.5;
  }
  return sum;
}
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
// How close together the stars are at this place, from 0 to about 1.
function crowd(x: number, y: number) {
  const c = Math.cos(TILT);
  const s = Math.sin(TILT);
  const along = x * c + y * s;
  const across = -x * s + y * c + 0.1 * (noise(x * 1.9 + 5, y * 1.9 + 5, 4) - 0.47);
  const core = Math.exp(-((along - 0.1) ** 2) / 0.3);
  const wide = 0.1 + 0.085 * core;
  const band = Math.exp(-(Math.abs(across / wide) ** 1.7));
  const fine = noise(x * 7 + 31, y * 7 + 31, 6);
  const dust = smooth(
    0.44,
    0.62,
    0.62 * noise(x * 3.1 + 60, y * 3.1 + 60, 6) + 0.38 * fine + 0.13 * Math.exp(-(across ** 2) / 0.0013),
  );
  return band * (0.22 + 0.78 * core) * (0.35 + 1.25 * fine) * (1 - 0.93 * dust);
}

export async function createSky(shared: Shared, state: State, isSmallDevice: boolean) {
  const count = isSmallDevice ? 60_000 : 360_000;
  const places = new Float32Array(count * 3);
  const looks = new Float32Array(count * 4);
  let tries = 0;
  for (let i = 0; i < count; ) {
    if (++tries % 200 === 0) await breathe();
    const x = (Math.random() * 2 - 1) * REACH;
    const y = (Math.random() * 2 - 1) * REACH;
    const isFree = i < count * 0.11;
    // A denser part of the sky, and never a bright streak
    if (!isFree && Math.random() > 0.3 + 0.7 * crowd(x, y)) continue;
    // Every step fainter there are about three times as many.
    const bright = isFree
      ? Math.min(90, 0.45 * Math.random() ** -0.86)
      : Math.min(9, 0.24 * Math.random() ** -0.62);
    places.set([x, y, Math.random()], i * 3); // the last one is how near it is
    looks.set([bright, Math.random(), Math.random(), isFree ? 1 : 0], i * 4);
    i++;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(places, 3));
  geometry.setAttribute("aLook", new THREE.BufferAttribute(looks, 4));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const uniforms = {
    ...shared,
    uSky: { value: 0 },
    uTurn: { value: 0 },
    uPull: { value: 0 },
    uBlow: { value: 0 },
    uHeart: { value: 0.4 },
  };
  const stars = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: STAR,
      fragmentShader: SHINES,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    }),
  );
  stars.frustumCulled = false;
  stars.renderOrder = 0.5; // in front of the great face, behind everything else

  return {
    things: [stars],
    // `pull` is the weight of the scroll: the near stars answer it more than the far ones.
    update(pull: number) {
      uniforms.uSky.value = state.sky;
      uniforms.uTurn.value = shared.uTime.value * 0.0035 + state.turned * 0.012 + state.away * 0.1;
      uniforms.uPull.value = pull;
      uniforms.uBlow.value = state.blow;
      stars.visible = state.sky > 0;
    },
  };
}

const TURNS = /* glsl */ `
  uniform vec2 uScreen;
  uniform float uSky, uTurn, uPull, uTime, uBlow;
  vec2 around(vec2 at, float angle) {
    float c = cos(angle), s = sin(angle);
    return vec2(at.x * c - at.y * s, at.x * s + at.y * c);
  }`;

const STAR = /* glsl */ `
  ${TURNS} attribute vec4 aLook;
  varying vec3 vLight;
  varying float vSharp;
  uniform float uHeart;
  void main() {
    // When we go back, the near stars come closer together than the far ones. That is what makes the night
    // deep.
    float near = position.z * position.z;
    vec2 at = around(position.xy, uTurn) * mix(1.0 + 0.55 * near, 1.0, uSky)
      + vec2(0.0, uPull * (0.15 + near));
    float tall = uScreen.y / 2160.0, bright = aLook.x * mix(1.0, 0.8 + 0.4 * near, 0.5);
    float twinkle = 1.0 - (0.10 + 0.30 * aLook.w)
      * (0.5 + 0.5 * sin(uTime * mix(0.7, 3.1, aLook.y) + aLook.z * 90.0));
    // They do not come all at once: the bright ones first, like in the evening.
    float comes = smoothstep(0.0, 0.35, uSky * 1.35 - aLook.z * 0.75 - 0.25 / (1.0 + bright));
    float wave = (length(at + vec2(0.0, 0.5 - uHeart)) - uBlow * 1.25) / 0.09, blow = 1.0
      + 2.2 * exp(-wave * wave) * step(0.001, uBlow) * (1.0 - uBlow);
    // A faint star is one sharp pixel. A bright one is larger, never only brighter.
    float size = clamp(1.05 * sqrt(tall) * (1.0 + 0.72 * pow(bright, 0.44)), 1.0, 9.0 * max(tall, 0.5)) + 1.0;
    vec3 colour = aLook.y < 0.62 ? mix(vec3(0.70, 0.82, 1.0), vec3(1.0, 0.97, 0.92), aLook.y / 0.62)
      : mix(vec3(1.0, 0.90, 0.74), vec3(1.0, 0.62, 0.34), (aLook.y - 0.62) / 0.38);
    vLight = colour * min(bright, 14.0) * 0.17 * twinkle * comes * blow;
    // On a screen with fewer pixels every star covers more of the sky
    vLight *= pow(min(tall, 1.0), mix(1.0, 0.35, aLook.w));
    vSharp = size;
    gl_Position = vec4(at.x * 2.0 * uScreen.y / uScreen.x, at.y * 2.0, 0.0, 1.0);
    gl_PointSize = size;
    if (comes <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
  }`;

const SHINES = /* glsl */ `
  varying vec3 vLight;
  varying float vSharp;
  void main() {
    vec2 from = (gl_PointCoord - 0.5) * vSharp;
    gl_FragColor = vec4(vLight * exp(-dot(from, from) * 3.4 / max(1.0, vSharp * 0.42)), 0.0);
  }`;
