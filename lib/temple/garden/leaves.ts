// The leaves that let go of the two trees, as they are drawn. How they fall is in fall.ts
import * as THREE from "three";
import { toFace, GROUND, type GardenPlace } from "./place";
import { createFall, LIES, type Tree } from "./fall";
import { createMaterial, type GardenFiles, type Shared } from "./shared";

export function createLeaves({ maple }: GardenFiles, shared: Shared, count: number, his: number) {
  const fall = createFall(count, his), card = new THREE.PlaneGeometry(1, 1, 4, 2), geometry = new THREE.InstancedBufferGeometry(), uShown = { value: 0 };
  geometry.index = card.index;
  const lands = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage); geometry.setAttribute("aLands", lands);
  for (const part of ["position", "uv"]) geometry.setAttribute(part, card.getAttribute(part));
  const [at, pose] = [0, 1].map(() => new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("aAt", at); geometry.setAttribute("aPose", pose); geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, createMaterial(shared, {
    uniforms: { uMaple: { value: maple }, uShown },
    vertex: /* glsl */ `
      attribute vec4 aAt, aPose; attribute float aLands; varying vec2 vUv; varying vec3 vColour; varying float vPink, vThin; // place and size, then tilt, facing, own number, and 1 for pink (+2 when it lies on the ground)
      void main() {
        float own = aPose.z, lies = step(1.5, aPose.w); vPink = aPose.w - 2.0 * lies;
        vec2 on = vec2(uv.x - 0.5, uv.y - 0.4); float curl = -1.1 * on.x * on.x - 0.5 * on.y * on.y; // a dry leaf is never flat
        on = mat2(cos(aPose.y), sin(aPose.y), -sin(aPose.y), cos(aPose.y)) * on;
        // A plate: one side along its glide, the other towards the visitor, leaning a little so its face can be seen
        vec3 along = vec3(cos(aPose.x), sin(aPose.x), 0.0), across = normalize(vec3(0.0, mix(0.35 + own * 0.6, 0.0, lies), -1.0)), up; // on his face it lies flat, a little lifted towards us, and turns like the hand of a clock
        vec3 rises = normalize(vec3(0.0, 1.0, -0.20 - 0.35 * own)); along = normalize(mix(along, cos(aPose.x) * vec3(1.0, 0.0, 0.0) + sin(aPose.x) * rises, aLands)); across = normalize(mix(across, cos(aPose.x) * rises - sin(aPose.x) * vec3(1.0, 0.0, 0.0), aLands)); up = cross(across, along);
        vec3 place = vec3(aAt.x, ${GROUND} + aAt.y, aAt.z);
        vThin = smoothstep(0.02, 0.14, abs(dot(up, normalize(cameraPosition - place)))); // seen from its edge it would only be a dark line
        vColour = mix(vec3(0.60, 0.25, 0.02), vec3(0.47, 0.10, 0.012), own) / PI * (uOpenSky + uSun * (0.30 + 0.75 * max(0.0, dot(mix(up, -up, aLands), normalize(vec3(0.5, 0.75, 0.45))))));
        vColour *= (1.25 + 0.9 * pow(max(0.0, dot(up, normalize(vec3(0.5, 0.6, 0.62)))), 6.0)) * (1.0 + (uv.x - 0.5) * 0.7); // it flashes when it turns through the sun, and one half catches more light
        vColour *= 1.0 - 0.30 * aLands; // he lies in softer light than the open air
        vUv = vec2(uv.x * 0.5 + step(0.5, own) * 0.5, 1.0 - uv.y); gl_Position = project(place + (along * on.x + across * on.y + up * curl) * aAt.w);
      }`,
    fragment: /* glsl */ `
      uniform sampler2D uMaple; uniform float uShown; varying vec2 vUv; varying vec3 vColour; varying float vPink, vThin;
      void main() { vec4 leaf = texture2D(uMaple, vUv); if (leaf.a < 0.02) discard; gl_FragColor = vec4(develop(leaf.rgb * vColour, true, vPink), leaf.a * vThin * uShown); }`,
    transparent: true, depthWrite: false,
  }));
  mesh.frustumCulled = false;
  // The shadows of his own leaves on his face, in shares of its picture: where, how large, and 1 when the leaf lies on him
  const drops = Array.from({ length: his }, () => new THREE.Vector4(0, 0, 0, -1)); let place: GardenPlace;
  return {
    mesh, uShown, drops,
    plant(trees: Tree[], next: GardenPlace) { place = next; fall.plant(trees, next); },
    move(seconds: number, time: number) {
      fall.move(seconds, time);
      fall.leaves.forEach((leaf, i) => {
        const size = leaf.waits > 0 ? Math.max(0, 1 - leaf.waits / 2) : Math.min(1, (LIES - leaf.lies) / 3); // a new leaf grows in the tree, an old one gets smaller on the ground
        at.setXYZW(i, leaf.x, leaf.y, leaf.z, leaf.size * size); pose.setXYZW(i, leaf.tilt, leaf.facing, leaf.own, Number(leaf.isPink) + (leaf.lies > 0 ? 2 : 0)); lands.setX(i, leaf.lands);
      });
      drops.forEach((drop, i) => {
        const leaf = fall.leaves[i], { u, v } = toFace(place, leaf.x, leaf.y, -leaf.z), isSeen = leaf.waits <= 0 && leaf.lies === 0;
        drop.set(u, v, toFace(place, leaf.x + leaf.size, leaf.y, -leaf.z).u - u, isSeen ? leaf.lands : -1);
      });
      at.needsUpdate = pose.needsUpdate = lands.needsUpdate = true;
    },
  };
}
