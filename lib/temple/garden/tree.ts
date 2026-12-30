// The maple: its wood, its bark and its leaves. There is one tree in memory, the garden draws it twice.
import * as THREE from "three";
import { TREE } from "./place";
import { createMaterial, type GardenFiles, type Shared } from "./shared";

const LEAF_VERTEX = /* glsl */ `
  attribute vec4 aPlace, aTurn, aFront, aBack; varying vec2 vUv; varying vec3 vColour;
  #ifdef IS_OPENING
  varying float vOpens; // see lite/garden.ts
  #endif
  uniform vec3 uLow, uSize; uniform float uBiggest, uIsLoose, uFill; // uIsLoose: 1 on the tree, 0 on the ground. uFill: which layer deeper inside the crown
  void main() {
    vec3 place = uLow + aPlace.xyz * uSize; float size = aPlace.w * uBiggest;
    if (uFill > 0.0) { // or the white would show between the boughs
      vec3 dice = fract(sin(vec3(dot(place, vec3(12.9, 78.2, 37.7)), dot(place, vec3(39.3, 11.1, 83.1)), dot(place, vec3(73.1, 52.2, 9.1))) + uFill * 1.7) * 43758.5453);
      place = mix(place, vec3(2.3, max(5.2, place.y * 0.72 + 1.6), -46.0), 0.32 + 0.30 * dice.x * dice.y) + (dice.zxy - 0.5) * vec3(1.3, 0.9, 1.3); size *= 1.22;
    }
    float kind = floor(aFront.w * 255.0 + 0.5), half_ = mod(kind, 2.0), side = mod(floor(kind / 2.0), 2.0) > 0.5 ? -1.0 : 1.0, own = fract(place.x * 7.31 + place.y * 3.17 + place.z * 5.71);
    float opens = farAt(place) + own * 0.16 + floor(kind / 4.0) / 63.0 * 0.03 + (0.12 + 0.07 * sin(place.x * 0.9 + place.z * 0.6) + 0.05 * sin(place.x * 2.3 - place.z * 1.7 + 1.3));
    size *= smoothstep(0.0, 0.26, uBloom * 1.70 - opens);
    #ifdef IS_OPENING
    vOpens = opens;
    #endif
    vec3 leaf = vec3((uv.x - 0.5) * side, uv.y, 0.0); leaf.z = -0.35 * (leaf.x * leaf.x + (uv.y - 0.24) * (uv.y - 0.24));
    // A leaf trembles on its stalk, only while a gust passes
    float gust = gustAt(place) * uIsLoose, tremble = sin(uTime * (5.0 + own * 5.0) + own * 40.0) * gust, swing = tremble * 0.38 + gust * 0.15;
    vec3 push = pushAt(place) * uIsLoose; swing += min(length(push) * 0.25, 0.45) * sin(uTime * (11.0 + own * 6.0) + own * 40.0);
    leaf.xy = mat2(cos(swing), sin(swing), -sin(swing), cos(swing)) * leaf.xy; leaf.z += leaf.y * tremble * 0.45;
    vec4 q = normalize(aTurn); vec3 world = place + turn(q, leaf * size) + swayAt(place) * uIsLoose;
    // Under a hand they rustle where they hang. They move less than one leaf's width, and the leaves behind them stay still, so the crown never opens
    push *= 0.12 * (1.0 - step(0.5, uFill)); world += push * 0.12 / (0.12 + length(push));
    vColour = unpackLight(mix(aBack.rgb, aFront.rgb, step(0.0, dot(turn(q, vec3(0.0, 0.0, 1.0)), cameraPosition - place)))) * (1.0 + 0.35 * tremble * aBack.w) * (uFill > 0.0 ? 0.24 : 1.0);
    vUv = vec2((uv.x + half_) * 0.5, 1.0 - uv.y); gl_Position = project(world);
  }`;
const LEAF_FRAGMENT = /* glsl */ `
  uniform sampler2D uMaple; varying vec2 vUv; varying vec3 vColour;
  #ifdef IS_OPENING
  varying float vOpens;
  #endif
  void main() {
    vec4 leaf = texture2D(uMaple, vUv); vec2 pixel = vUv * vec2(textureSize(uMaple, 0));
    float blur = max(0.0, 0.5 * log2(max(dot(dFdx(pixel), dFdx(pixel)), dot(dFdy(pixel), dFdy(pixel))))), alpha = leaf.a * (1.0 + blur * 0.25), edge = clamp((alpha - 0.45) / max(fwidth(alpha), 0.0001) + 0.5, 0.0, 1.0); // small leaves must not get thinner far away
    if (edge < 0.05) discard;
    #ifdef IS_OPENING
    gl_FragColor = vec4(vec3(vOpens * 0.5), 1.0);
    #else
    gl_FragColor = vec4(develop(leaf.rgb * vColour, true, uPink), edge);
    #endif
  }`;

function createLeaves({ info, read, maple }: GardenFiles, shared: Shared, name: "tree" | "fallen", share: number, fill = 0) {
  const place = info(`${name}Place`), card = new THREE.PlaneGeometry(1, 1, 2, 1), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = card.index;
  for (const part of ["position", "uv"]) geometry.setAttribute(part, card.getAttribute(part));
  for (const part of ["Place", "Turn", "Front", "Back"]) geometry.setAttribute(`a${part}`, new THREE.InstancedBufferAttribute(read(name + part), 4, true));
  geometry.instanceCount = Math.floor((place.length / 4) * share); // they are stored in random order, so fewer and larger ones still are the same crown
  const mesh = new THREE.Mesh(geometry, createMaterial(shared, {
    uniforms: { uMaple: { value: maple }, uLow: { value: new THREE.Vector3(...place.lo!) }, uSize: { value: new THREE.Vector3(...place.size!) }, uBiggest: { value: place.big! / Math.sqrt(share) }, uIsLoose: { value: name === "tree" ? 1 : 0 }, uFill: { value: fill } },
    vertex: LEAF_VERTEX, fragment: LEAF_FRAGMENT, alphaToCoverage: true, // soft edges without sorting
  }));
  mesh.frustumCulled = false;
  return mesh;
}

function createWood({ info, read, trunk, twig }: GardenFiles, shared: Shared) {
  const place = info("woodPlace"), geometry = new THREE.BufferGeometry();
  geometry.setIndex(new THREE.BufferAttribute(read("woodIndex"), 1));
  geometry.setAttribute("position", new THREE.BufferAttribute(read("woodPlace"), 4, true));
  geometry.setAttribute("aFront", new THREE.BufferAttribute(read("woodFront"), 4, true));
  geometry.setAttribute("uv", new THREE.BufferAttribute(read("woodUv"), 2, true));
  geometry.boundingSphere = new THREE.Sphere(); // it is always drawn, and measuring every point would stop the film
  const mesh = new THREE.Mesh(geometry, createMaterial(shared, {
    uniforms: { uTrunk: { value: trunk }, uTwig: { value: twig }, uRange: { value: info("woodUv").range }, uLow: { value: new THREE.Vector3(...place.lo!) }, uSize: { value: new THREE.Vector3(...place.size!) } },
    vertex: /* glsl */ `
      attribute vec4 aFront; uniform vec3 uLow, uSize; uniform float uRange; varying vec2 vUv; varying vec3 vColour, vPlace; varying float vIsTwig, vOpen;
      void main() {
        vec3 place = uLow + position * uSize; vPlace = place; vOpen = farAt(place);
        vUv = (uv * 2.0 - 1.0) * uRange; vIsTwig = step(0.001, aFront.w); vColour = unpackLight(aFront.rgb); gl_Position = project(place + swayAt(place));
      }`,
    fragment: /* glsl */ `
      uniform sampler2D uTrunk, uTwig; varying vec2 vUv; varying vec3 vColour, vPlace; varying float vIsTwig, vOpen;
      void main() {
        if (vPlace.y < 3.2 && vPlace.x > 3.8 && vPlace.x < 4.6) discard; // a loose end of a twig, seen while the tree is bare
        // The stored light was measured under a full crown. While it is bare, more sun and sky get in
        vec3 faces = normalize(cross(dFdx(vPlace), dFdy(vPlace))); faces = faceforward(faces, vPlace - cameraPosition, faces);
        vec3 bare = (uOpenSky * (0.6 + 0.4 * faces.y) + uSun * max(dot(faces, uSunDir), 0.0) * 0.5) / PI, light = max(vColour, bare * (1.0 - smoothstep(0.0, 0.35, uBloom * 1.35 - vOpen)));
        gl_FragColor = vec4(develop(mix(texture2D(uTrunk, vUv).rgb, texture2D(uTwig, vUv).rgb, vIsTwig) * light, false, 0.0), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// The scan of the trunk has holes. This is one closed skin over its front, with the scan's own bark, and dark wood behind it
function createBark({ bark, barkDepth }: GardenFiles, shared: Shared) {
  const [left, right, low, high] = [0.4, 4.6, 0.1, 4.7]; // metres, the part of the tree that the two pictures cover
  barkDepth.generateMipmaps = false; barkDepth.minFilter = THREE.LinearFilter;
  const skin = new THREE.Mesh(new THREE.PlaneGeometry(right - left, high - low, 104, 114).translate((left + right) / 2, (low + high) / 2, 0), createMaterial(shared, {
    uniforms: { uBark: { value: bark }, uDepth: { value: barkDepth } },
    vertex: /* glsl */ `
      uniform sampler2D uDepth; varying vec2 vUv;
      void main() { vUv = uv; vec3 place = vec3(position.xy, -47.0 + 3.0 * texture2D(uDepth, uv).r); vec4 seen = project(place), nearer = project(place + vec3(0.0, 0.0, 0.25)); seen.z = nearer.z / nearer.w * seen.w; gl_Position = seen; }`,
    fragment: /* glsl */ `
      uniform sampler2D uBark; varying vec2 vUv;
      void main() {
        vec4 seen = texture2D(uBark, vUv); if (seen.a < 0.01) discard;
        // The pink tree wears the same bark the other way round, so the two trunks are not twins. The light stays where it was
        vec2 other = vec2(2.0 * mix(0.492, 0.457, smoothstep(0.0, 0.25, vUv.y)) - vUv.x, vUv.y); vec4 turned = texture2D(uBark, other); vec3 light = textureLod(uBark, vUv, 6.0).rgb / max(textureLod(uBark, other, 6.0).rgb, 0.004);
        seen.rgb = mix(seen.rgb, turned.rgb * clamp(light, 0.5, 2.0), uPink * turned.a * (1.0 - smoothstep(0.60, 0.76, vUv.y)));
        seen.rgb *= (1.0 - 0.45 * smoothstep(0.50, 0.82, vUv.y) * smoothstep(0.3, 0.8, uBloom)) * mix(vec3(1.0), vec3(0.86, 0.83, 0.98), uPink); // the crown hangs over it
        gl_FragColor = vec4(develop(seen.rgb, false, 0.0), seen.a);
      }`,
    transparent: true,
  }));
  skin.frustumCulled = false;
  const dark = createMaterial(shared, { vertex: `void main() { gl_Position = project(position); }`, fragment: `void main() { gl_FragColor = vec4(develop(vec3(0.035, 0.022, 0.011), false, 0.0), 1.0); }` });
  const inside = [new THREE.CylinderGeometry(0.4, 0.4, 3, 10).scale(1.15, 1, 1).translate(2.12, 1.4, -46.15), new THREE.SphereGeometry(1, 20, 12).scale(1.15, 0.75, 0.5).translate(2.45, 4.75, -46.9)];
  skin.add(...inside.map((shape) => new THREE.Mesh(shape, dark)));
  return skin;
}

export function createTree(files: GardenFiles, shared: Shared, isSmall: boolean) {
  const share = isSmall ? 0.35 : 0.8, layers = isSmall ? 1 : 2, wood = createWood(files, shared), crown = createLeaves(files, shared, "tree", share);
  const group = new THREE.Group().add(wood, createBark(files, shared), crown, createLeaves(files, shared, "fallen", share));
  for (let fill = 1; fill <= layers; fill++) group.add(createLeaves(files, shared, "tree", share, fill));
  return { group, casters: [wood, crown], middle: TREE };
}
