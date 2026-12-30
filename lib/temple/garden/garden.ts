// The end of the film, a picture of its own: the white wall in the sun, two living maples before it, and the leaves they let go.
// It is drawn into `page`, and eye.ts lets that page come up out of his closing eyes.
import * as THREE from "three";
import type { Moment } from "../film";
import { pass } from "../vendor/arrow-post.js";
import { createLeaves } from "./leaves";
import { GROUND, placeGarden, TREE } from "./place";
import { createShared, createMaterial, type GardenFiles } from "./shared";
import { createTree } from "./tree";
import { createWall } from "./wall";

const SLIDE = new THREE.Vector2(0.95, 0.55); // metres that a shadow moves on the ground for every metre of height
const SHEET = { x: TREE.x - 6, z: TREE.z - 5, wide: 22, deep: 19 }; // the part of the ground that the shadow can reach
const TURN = 0.5; // radians. The pink tree is a mirror picture and turned, so the two are not twins
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);
const SMOOTH = 4; // points that are drawn for one pixel, so the edges of the leaves are soft
const STIFF = 40, SLOWS = 6; // the leaves below a hand: a spring that swings back once or twice

// The shadow of a crown on the ground, drawn from the same moving leaves: low parts in red, the middle in green, the top in blue
function createSheet(casters: THREE.Mesh[], isSmall: boolean) {
  const target = new THREE.WebGLRenderTarget(isSmall ? 768 : 1280, isSmall ? 663 : 1105, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }), scene = new THREE.Scene();
  for (const { geometry, material } of casters) {
    const seen = material as THREE.ShaderMaterial, isLeaf = Boolean(seen.uniforms.uMaple);
    let shape = geometry;
    if (geometry instanceof THREE.InstancedBufferGeometry) { // sun falls between the leaves of a real crown. With every leaf the shadow would be one flat patch
      const fewer = new THREE.InstancedBufferGeometry(); fewer.index = geometry.index; fewer.attributes = geometry.attributes; fewer.instanceCount = Math.round(geometry.instanceCount * 0.35); shape = fewer;
    }
    const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      uniforms: { ...seen.uniforms, uSlide: { value: SLIDE }, uSheet: { value: new THREE.Vector4(SHEET.x, SHEET.z, SHEET.wide, SHEET.deep) } }, defines: { IS_SHADOW: "" }, vertexShader: seen.vertexShader,
      fragmentShader: `varying float vHeight; ${isLeaf ? "uniform sampler2D uMaple; varying vec2 vUv;" : ""}
        void main() { if (vHeight < ${GROUND}) discard; ${isLeaf ? "if (texture2D(uMaple, vUv).a < 0.45) discard;" : ""} gl_FragColor = vec4(step(vHeight, 3.5), step(3.5, vHeight) * step(vHeight, 8.0), step(8.0, vHeight), 1.0); }`,
      side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    }));
    mesh.frustumCulled = false; scene.add(mesh);
  }
  return { target, scene };
}

// That shadow, laid over the ground like a dark glass. The higher a leaf hangs, the softer its shadow
function createShade(shadow: THREE.Texture, shown: THREE.IUniform<number>) {
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(SHEET.wide * 2, SHEET.deep * 2).rotateX(-Math.PI / 2).translate(SHEET.x, GROUND + 0.01, SHEET.z), new THREE.ShaderMaterial({
    uniforms: { uShadow: { value: shadow }, uShown: shown },
    vertexShader: `varying vec3 vPlace; void main() { vPlace = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vPlace; uniform sampler2D uShadow; uniform float uShown; const vec2 SIZE = vec2(${(SHEET.wide * 2).toFixed(1)}, ${(SHEET.deep * 2).toFixed(1)}), TRUNK = vec2(${TREE.x.toFixed(1)}, ${TREE.z.toFixed(1)});
      float speck(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main() {
        vec2 at = (vPlace.xz - vec2(${SHEET.x.toFixed(1)}, ${SHEET.z.toFixed(1)})) / SIZE + 0.5; float start = speck(gl_FragCoord.xy) * 6.283, sun = 0.0;
        for (int i = 0; i < 16; i++) {
          float a = float(i) * 2.39996 + start; vec2 spot = vec2(sin(a), cos(a) * 2.4) * sqrt((float(i) + 0.5) / 16.0) / SIZE;
          sun += (1.0 - textureLod(uShadow, at + spot * 0.035, 0.5).r) * (1.0 - textureLod(uShadow, at + spot * 0.15, 1.8).g) * (1.0 - textureLod(uShadow, at + spot * 0.30, 2.6).b);
        }
        // Less of the sky reaches the ground under the crown, and almost none right at the roots
        float away = distance(vPlace.xz, TRUNK + vec2(-0.2, 0.6)), sky = 1.0 - 0.16 * exp(-away * away / 60.0) - 0.42 * exp(-pow(away / 2.0, 4.0)) - 0.34 * exp(-pow(away / 1.55, 8.0));
        sun = mix(sun / 16.0, 1.0, max(smoothstep(5.0, 19.0, TRUNK.y - vPlace.z), smoothstep(8.0, 18.0, away))); // it runs out softly
        vec3 light = mix(mix(vec3(0.60, 0.565, 0.525), vec3(0.60, 0.625, 0.63), smoothstep(2.0, 24.0, away)), vec3(1.0), sun) * sky;
        vec2 edge = smoothstep(vec2(0.0), vec2(0.06), at) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - at); gl_FragColor = vec4(mix(vec3(1.0), light, uShown * edge.x * edge.y), 1.0);
      }`,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
  }));
  shade.frustumCulled = false;
  return shade;
}

// face: where his face is on the screen, the same uniform as in eye.ts
export function createGarden(files: GardenFiles, isSmall: boolean, face: THREE.IUniform<THREE.Vector4>) {
  const page = new THREE.WebGLRenderTarget(2, 2, { samples: SMOOTH, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const shared = createShared(files), tree = createTree(files, shared, isSmall), leaves = createLeaves(files, shared, isSmall ? 46 : 100, isSmall ? 9 : 14), wall = createWall(files, face, leaves.drops);
  const sheet = createSheet(tree.casters, isSmall), shown = { value: 0 };
  const treeScene = new THREE.Scene().add(tree.group), shadeScene = new THREE.Scene().add(createShade(sheet.target.texture, shown)), leafScene = new THREE.Scene().add(leaves.mesh);
  // The ground is not seen, it only hides the lowest roots
  const groundScene = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2).translate(0, GROUND, 0), createMaterial(shared, { vertex: `void main() { gl_Position = project(position); }`, fragment: `void main() { gl_FragColor = vec4(1.0); }`, colorWrite: false })));
  // One triangle over the whole screen. Its shader finds the corners on its own
  const paper = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3)), wall); paper.frustumCulled = false;
  const wallScene = new THREE.Scene().add(paper);
  const camera = new THREE.PerspectiveCamera(26, 1, 5, 400), treeCamera = camera.clone(), stand = new THREE.Matrix4(), step = new THREE.Matrix4();
  treeCamera.matrixAutoUpdate = treeCamera.matrixWorldAutoUpdate = false;
  const hand = { x: 0, y: 0, goesX: 0, goesY: 0 }, bend = { x: 0, y: 0, goesX: 0, goesY: 0 };
  let place = placeGarden(1.78), aspect = 0;

  // The tree stays where it was scanned. The camera moves instead, which looks the same
  function drawAt(renderer: THREE.WebGLRenderer, what: THREE.Scene, x: number, distance: number, turn: number, isMirrored: boolean) {
    stand.makeTranslation(x, 0, -distance).multiply(step.makeRotationY(turn)).multiply(step.makeTranslation(-TREE.x, 0, -TREE.z));
    treeCamera.projectionMatrix.copy(camera.projectionMatrix); if (isMirrored) treeCamera.projectionMatrix.multiply(MIRROR);
    treeCamera.projectionMatrixInverse.copy(treeCamera.projectionMatrix).invert();
    treeCamera.matrixWorld.copy(stand).invert().multiply(camera.matrixWorld); treeCamera.matrixWorldInverse.copy(treeCamera.matrixWorld).invert();
    renderer.render(what, treeCamera);
  }

  return {
    page, leaves,
    scenes: [[treeScene, camera], [shadeScene, camera], [leafScene, camera], [groundScene, camera], [sheet.scene, camera]] as const, material: wall,
    resize(nextAspect: number, wide: number, high: number) {
      page.setSize(wide, high);
      if (nextAspect === aspect) return; // only the sharpness has changed, and the leaves stay where they are
      aspect = nextAspect; place = placeGarden(aspect); shared.uAspect.value = aspect;
      leaves.plant([{ x: -place.apart, z: -place.distance, isPink: true }, { x: place.apart, z: -place.distance, isPink: false }], place);
      Object.assign(camera, { aspect, fov: place.angle }); camera.position.set(0, place.eye, 0); camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[9] = place.horizon; // slides the picture down instead of tilting it, so the trunks stay straight
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
      wall.uniforms.uAspect.value = aspect;
    },
    // A hand that passes is felt by the leaves on the trees, and only by them. x and y in shares of the screen, the speeds in screen heights for a second
    blow(x: number, y: number, goesX: number, goesY: number) { Object.assign(hand, { x: x * 2 - 1, y: y * 2 - 1, goesX, goesY }); },
    move(seconds: number, falling: number, time: number) {
      const slows = Math.exp(-seconds * 8);
      for (const [at, goes] of [["x", "goesX"], ["y", "goesY"]] as const) {
        hand[goes] *= slows;
        bend[goes] += (Math.max(-3, Math.min(3, hand[goes])) * 14 - bend[at] * STIFF - bend[goes] * SLOWS) * seconds;
        bend[at] += bend[goes] * seconds;
      }
      if (falling > 0) leaves.move(seconds, time);
    },
    draw(renderer: THREE.WebGLRenderer, now: Moment, time: number) {
      const u = wall.uniforms;
      u.uTime.value = time; u.uWater.value = now.water; u.uGold.value = now.gold; u.uShine.value = now.shine; u.uFalling.value = now.leaves;
      if (now.trees <= 0) return pass(renderer, wall, page);
      const isMergedOnce = isSmall; // three.js merges the soft edges after every step, and a phone would copy the whole picture seven times. Here only the last step does it
      shared.uTime.value = time; shared.uBloom.value = now.bloom; shared.uHand.value.set(hand.x, hand.y); shown.value = now.trees; leaves.uShown.value = now.leaves;
      renderer.setClearAlpha(0); renderer.setRenderTarget(sheet.target); renderer.clear(); renderer.render(sheet.scene, camera); renderer.setClearAlpha(1);
      renderer.setRenderTarget(page); if (isMergedOnce) page.samples = 0;
      renderer.render(wallScene, camera); renderer.clearDepth(); renderer.render(groundScene, camera);
      // They come in from the sides while we step back. Each one turns towards the visitor, because its light was measured from the front
      const apart = place.apart + (1 - now.trees) * 11, distance = place.distance * (0.70 + 0.30 * now.trees), turned = Math.atan2(place.apart, place.distance);
      const both = [{ turn: TURN - turned, isPink: true }, { turn: -turned, isPink: false }];
      for (const one of both) drawAt(renderer, shadeScene, apart, distance, one.turn, one.isPink);
      for (const one of both) { shared.uPink.value = Number(one.isPink); shared.uPush.value.set(one.isPink ? -bend.x : bend.x, bend.y); drawAt(renderer, treeScene, apart, distance, one.turn, one.isPink); } // in the mirror a push to the right goes left
      page.samples = SMOOTH;
      renderer.render(leafScene, camera);
    },
  };
}
export type Garden = ReturnType<typeof createGarden>;
