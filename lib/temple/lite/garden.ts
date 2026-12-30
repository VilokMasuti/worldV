// The end of the film for phones: the white wall and the two maples. The laptop draws every leaf again for every picture (garden/garden.ts), more than a
// million triangles, and a phone cannot do that. Here each tree is drawn only once, by the phone itself and as sharp as its screen: bare, with all its
// leaves, and a map that says when each leaf opens. After that one cheap pass opens the leaves and moves them in the wind.
import * as THREE from "three";
import type { Moment } from "../film";
import { createShade, createSheet, MIRROR, TURN } from "../garden/garden";
import { createLeaves } from "../garden/leaves";
import { GROUND, placeGarden, TREE } from "../garden/place";
import { createMaterial, createShared, type GardenFiles } from "../garden/shared";
import { createTree } from "../garden/tree";
import { createWall } from "../garden/wall";
import { fsMaterial, pass, V } from "../vendor/arrow-post.js";

const HIGHEST = 17; // metres, a little over the highest twig
const HALF_VIEW = Math.tan((13 * Math.PI) / 180);
const LATE = 0.5; // the map where no leaf is: the wood changes to its darker light when most leaves are open
const STIFF = 40, SLOWS = 6; // the leaves below a hand, as in garden/garden.ts

// The edge of a leaf has its alpha twice in it, once as colour and once as covered points. The root takes one away
const COPY = /* glsl */ `in vec2 vUv; out vec4 o; uniform sampler2D uT; void main() { o = texture(uT, vUv); o.a = sqrt(o.a); }`;

const TREES = /* glsl */ `
  in vec2 vUv; out vec4 o;
  uniform sampler2D uBare[2], uFull[2], uOpens[2], uShade[2];
  uniform float uTop, uAspect, uHorizon, uEyeHigh, uScale, uMiddle, uBloom, uShown, uTime, uMetres; uniform vec2 uHand, uPush; // uMetres: how many metres half of the screen is high
  float gustAt(vec2 p) { float travel = p.x * 0.22 - uTime * 0.85; return 0.12 + smoothstep(0.42, 0.95, 0.5 + 0.3 * sin(travel) + 0.2 * sin(travel * 2.3 + p.y * 0.3 + 1.7)); }
  // rgb: the light of the tree, a: how much of the wall is still seen
  vec4 over(vec4 under, sampler2D bare, sampler2D full_, sampler2D opens, sampler2D shade, float side) {
    vec2 see = vUv * 2.0 - 1.0, at = vec2((see.x - side * uMiddle) / uScale, -uHorizon + (see.y + uHorizon) / uScale);
    if (abs(at.x) > 1.0) return under;
    vec2 place = vec2(at.x * uAspect, at.y + uHorizon) * uMetres + vec2(0.0, uEyeHigh); // metres, from the foot of the tree
    // Boughs sway slowly, leaves tremble in a gust, and a hand pushes them
    float gust = gustAt(place + side * 9.0), high = smoothstep(3.5, 7.0, place.y), away = length((see - uHand) * vec2(uAspect, 1.0));
    vec2 sway = vec2(sin(uTime * 0.9 + place.y * 0.5 + place.x * 0.2), 0.35 * sin(uTime * 1.3 + place.x * 0.6)) * gust * 0.10 * high;
    vec2 tremble = vec2(sin(uTime * 6.0 + place.x * 5.0 + place.y * 3.0), sin(uTime * 7.3 + place.y * 6.0 - place.x * 2.0)) * gust * 0.028 * high * uBloom;
    vec2 moved = (sway + tremble + uPush * 0.35 * exp(-away * away / 0.035) * high) / uMetres / vec2(uAspect, 1.0);
    vec2 still_ = (at * 0.5 + 0.5) / vec2(1.0, uTop), uv = still_ - moved * 0.5 / vec2(1.0, uTop);
    if (still_.y < 0.0 || still_.y > 1.0) return under;
    float open = smoothstep(0.0, 0.26, uBloom * 1.70 - texture(opens, uv).r * 2.0);
    vec4 tree = mix(texture(bare, uv), texture(full_, uv), open);
    float shadow = mix(1.0, dot(texture(shade, still_).rgb, vec3(0.3333)), uShown * mix(0.5, 1.0, uBloom) * smoothstep(1.0, 0.8, abs(at.x)));
    return vec4(under.rgb * shadow * (1.0 - tree.a) + tree.rgb, under.a * shadow * (1.0 - tree.a));
  }
  void main() {
    if (vUv.y > uTop * uScale + 0.02) discard;
    o = over(vec4(0.0, 0.0, 0.0, 1.0), uBare[0], uFull[0], uOpens[0], uShade[0], -1.0);
    o = over(o, uBare[1], uFull[1], uOpens[1], uShade[1], 1.0);
  }`;

export type LiteGarden = ReturnType<typeof createLiteGarden>;
export function createLiteGarden(files: GardenFiles, face: THREE.IUniform<THREE.Vector4>) {
  const page = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
  const shared = createShared(files), tree = createTree(files, shared, true), leaves = createLeaves(files, shared, 46, 9), wall = createWall(files, face, leaves.drops);
  const sheet = createSheet(tree.casters, true), treeScene = new THREE.Scene().add(tree.group), leafScene = new THREE.Scene().add(leaves.mesh);
  // The ground is not seen, it only hides the lowest roots
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2).translate(0, GROUND, 0), createMaterial(shared, { vertex: `void main() { gl_Position = project(position); }`, fragment: `void main() { gl_FragColor = vec4(1.0); }`, colorWrite: false }));
  Object.assign(ground, { frustumCulled: false, renderOrder: -1 }); treeScene.add(ground);
  const shadeScene = new THREE.Scene().add(createShade(sheet.target.texture, { value: 1 })), copy = fsMaterial(COPY, { uT: V(null) });
  const camera = new THREE.PerspectiveCamera(26, 1, 5, 400), treeCamera = camera.clone();
  treeCamera.matrixAutoUpdate = treeCamera.matrixWorldAutoUpdate = false;
  const both = [{ turn: TURN, isPink: true }, { turn: 0, isPink: false }];
  const trees = fsMaterial(TREES, {
    uBare: V([null, null]), uFull: V([null, null]), uOpens: V([null, null]), uShade: V([null, null]), uTop: V(1), uAspect: V(1), uHorizon: V(0), uEyeHigh: V(0), uScale: V(1), uMiddle: V(0),
    uBloom: V(0), uShown: V(0), uTime: V(0), uMetres: V(1), uHand: V(new THREE.Vector2(9, 9)), uPush: V(new THREE.Vector2()),
  }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor });
  // The same leaves once more, but in the "colour" of the moment in which they open. Wood only hides what is behind it
  const openings = tree.group.children.map((one) => {
    const { material } = one as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, isLeaf = Boolean(material.uniforms.uMaple);
    return isLeaf ? new THREE.ShaderMaterial({ uniforms: material.uniforms, vertexShader: material.vertexShader, fragmentShader: material.fragmentShader, defines: { IS_OPENING: "" }, side: THREE.DoubleSide }) : undefined;
  });
  const hand = { x: 9, y: 9, goesX: 0, goesY: 0 }, bend = { x: 0, y: 0, goesX: 0, goesY: 0 };
  let place = placeGarden(1), aspect = 0, taken: THREE.WebGLRenderTarget[] = [], isPlanted = false;

  function look({ turn, isPink }: (typeof both)[number]) {
    const stand = new THREE.Matrix4().makeTranslation(0, 0, -place.distance).multiply(new THREE.Matrix4().makeRotationY(turn)).multiply(new THREE.Matrix4().makeTranslation(-TREE.x, 0, -TREE.z));
    treeCamera.projectionMatrix.copy(camera.projectionMatrix); if (isPink) treeCamera.projectionMatrix.multiply(MIRROR);
    treeCamera.projectionMatrixInverse.copy(treeCamera.projectionMatrix).invert();
    treeCamera.matrixWorld.copy(stand).invert().multiply(camera.matrixWorld); treeCamera.matrixWorldInverse.copy(treeCamera.matrixWorld).invert();
  }

  // One picture of a tree that stands in the middle of the screen. Only the part up to its highest twig is kept
  function take(renderer: THREE.WebGLRenderer, scene: THREE.Scene, samples: number, clear: [number, number]) {
    const { width, height } = page, top = trees.uniforms.uTop.value, high = Math.ceil(height * top);
    const board = new THREE.WebGLRenderTarget(width, high, { samples }); board.viewport.set(0, 0, width, height);
    renderer.setClearColor(new THREE.Color(clear[0], clear[0], clear[0]), clear[1]); renderer.setRenderTarget(board); renderer.clear(); renderer.render(scene, treeCamera);
    renderer.setClearColor(0x000000, 1);
    const kept = new THREE.WebGLRenderTarget(width, high, { depthBuffer: false });
    copy.uniforms.uT.value = board.texture; pass(renderer, copy, kept); board.dispose(); // the smooth edges need much memory, but only for this moment
    taken.push(kept);
    return kept.texture;
  }
  function setOpening(isOpening: boolean) {
    tree.group.children.forEach((one, i) => one.traverse((part) => {
      const mesh = part as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
      if (openings[i]) { const before = mesh.material; mesh.material = openings[i]; openings[i] = before; } else mesh.material.colorWrite = !isOpening;
    }));
  }

  // Every picture is one step, so the film can go on between them
  function steps(renderer: THREE.WebGLRenderer) {
    const u = trees.uniforms, start = () => { taken.forEach((one) => one.dispose()); taken = []; shared.uTime.value = 0; shared.uHand.value.set(9, 9); shared.uPush.value.set(0, 0); shared.uBloom.value = 1; renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(sheet.target); renderer.clear(); renderer.render(sheet.scene, camera); renderer.setClearColor(0x000000, 1); };
    return [start, ...both.flatMap((one, i) => {
      const ready = (bloom: number) => { look(one); shared.uPink.value = Number(one.isPink); shared.uBloom.value = bloom; };
      return [
        () => { ready(0); u.uBare.value[i] = take(renderer, treeScene, 4, [0, 0]); },
        () => { ready(1); u.uFull.value[i] = take(renderer, treeScene, 4, [0, 0]); },
        () => { ready(1); setOpening(true); u.uOpens.value[i] = take(renderer, treeScene, 0, [LATE, 1]); setOpening(false); },
        () => { ready(1); u.uShade.value[i] = take(renderer, shadeScene, 0, [1, 1]); },
      ];
    }), () => { isPlanted = true; }];
  }

  return {
    page, steps, isPlanted: () => isPlanted, isTurned: (next: number) => next !== aspect,
    materials: [wall, trees, copy], scenes: [[treeScene, camera], [shadeScene, camera], [leafScene, camera], [sheet.scene, camera]] as const,
    // The pictures of the trees stay when only the sharpness has changed
    resize(nextAspect: number, wide: number, high: number) {
      page.setSize(wide, high);
      if (nextAspect === aspect) return;
      aspect = nextAspect; place = placeGarden(aspect); shared.uAspect.value = wall.uniforms.uAspect.value = aspect;
      leaves.plant([{ x: -place.apart, z: -place.distance, isPink: true }, { x: place.apart, z: -place.distance, isPink: false }], place);
      Object.assign(camera, { aspect, fov: place.angle }); camera.position.set(0, place.eye, 0); camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[9] = place.horizon;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
      const u = trees.uniforms, metres = place.distance * HALF_VIEW;
      u.uAspect.value = aspect; u.uHorizon.value = place.horizon; u.uEyeHigh.value = place.eye; u.uMetres.value = metres;
      u.uTop.value = Math.min(1, ((HIGHEST - place.eye) / metres - place.horizon + 1) / 2);
    },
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
      const w = wall.uniforms, u = trees.uniforms;
      w.uTime.value = time; w.uWater.value = now.water; w.uGold.value = now.gold; w.uShine.value = now.shine; w.uFalling.value = now.leaves;
      pass(renderer, wall, page);
      if (now.trees <= 0 || !isPlanted) return;
      // They come in from the sides while we step back
      const nearer = 0.70 + 0.30 * now.trees, apart = place.apart + (1 - now.trees) * 11;
      u.uScale.value = 1 / nearer; u.uMiddle.value = apart / (u.uMetres.value * nearer * aspect);
      u.uTime.value = shared.uTime.value = time; u.uBloom.value = now.bloom; u.uShown.value = now.trees; u.uHand.value.set(hand.x, hand.y); u.uPush.value.set(bend.x, bend.y);
      pass(renderer, trees, page);
      if (now.leaves <= 0) return;
      leaves.uShown.value = now.leaves; renderer.setRenderTarget(page); renderer.render(leafScene, camera);
    },
  };
}
