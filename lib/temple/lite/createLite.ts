// The film drawn live on a phone: his face, his eyes, the turning wall inside them, Krishna before his chakra, the ten who join him, and the white wall with the two maples.
// The laptop has its own film in createFilm.ts and never loads this one. TempleFilm.tsx decides who gets which.
// The picture has two parts. What we look at gets nearly every pixel of the screen, and only the wall behind it gets fewer when the phone is slow.
import * as THREE from "three";
import { createEye, ON_SCREEN } from "../eye";
import { FACE } from "../faceLines";
import { faceAt, heardAt, LONG, momentAt, openingAt, WHITE, type Moment } from "../film";
import { placeGarden } from "../garden/place";
import { avatarAt, backOf, FIGURES, settleTen, standsHome, SUN, tenOn, toScreen } from "../niches";
import { fetchFile, NAMES, toGold, toHeights, toTexture, unpack } from "../pictures";
import { pull } from "../spring";
import { createStatues } from "../statues";
import { prepareStones } from "../stone";
import { STATUE } from "../temple";
import { fsMaterial, NOISE, pass, Post, V } from "../vendor/arrow-post.js";
import { createTurns, poseOf, smooth } from "../turns";
import { HUB, ropeOf } from "../web";
import { createWires } from "../wires";
import type { LiteGarden } from "./garden";
import { createHim } from "./him";
import { createSharpness, LEAST_SHARP, MOST_SHARP } from "./sharpness";
import { createWall, FOUND_PART, paintStains } from "./wall";

// Where we stand and how much we see, the same as in createFilm.ts. A phone that is turned to its side sees the wide picture.
// cameras: how large and how high he stands while the ten join him, and when he speaks
const LOOKS = {
  wide: { eye: { x: 0, y: 0.10, z: 2.35 }, tall: 0.47, row: -0.5, cameras: [[0.754, 0.452], [0.554, 0.592]] },
  phone: { eye: { x: 0, y: 0.06, z: 2.15 }, tall: 0.75, row: 0.4, cameras: [[0.70, 0.492], [0.70, 0.617]] },
};
const WELL = { behind: 1.2, end: 15 }, RISE = 8.31;
const PACES = [0, 0.5, 1, 2].map((kind) => { const n = Math.sin(kind * 12.9898 + 21 * 78.233) * 43758.5453; return 0.35 + 0.65 * (n - Math.floor(n)); }); // every kind of row turns at its own pace
const SPEAKS = 600 / LONG, RING = 9.6, FIRST = 1.4; // where the ten stand on the wall
const CAMERA = { mass: 1, stiffness: 40, damping: 13 };
const SWAY = 0.045; // while the ten hold on to him the wall cannot turn round, so it sways a little, as an angle
const CRISP = 1.4; // the picture has so many times more pixels in a line than the wall
const FAST_ENOUGH = 12; // milliseconds for one picture while the film is loading
const CLEAR = 0.4; // his face is taken from a slightly larger copy of the picture, so the drawing of his skin stays crisp

// The film look: the same colours as the last pass of the laptop, in one cheap step. The fine noise keeps the dark free of stripes
const LOOK = /* glsl */ `
  ${NOISE} in vec2 vUv; out vec4 o; uniform sampler2D uT, uGlow; uniform float uAspect, uDark, uFrame, uIsPage;
  ${ON_SCREEN} vec3 look(vec2 at) { vec3 c = texture(uT, at).rgb; return uIsPage > 0.5 ? onScreen(c) : c; } // the finished white page comes here directly
  vec3 squeeze(vec3 c) { return c / (1.0 + c); }
  void main() {
    vec3 seen = look(vUv); vec2 px = 1.0 / vec2(textureSize(uT, 0));
    vec3 a = squeeze(look(vUv + vec2(px.x, 0.0))), b = squeeze(look(vUv - vec2(px.x, 0.0))), c = squeeze(look(vUv + vec2(0.0, px.y))), d = squeeze(look(vUv - vec2(0.0, px.y)));
    vec3 now = squeeze(seen), low = min(now, min(min(a, b), min(c, d))), high = max(now, max(max(a, b), max(c, d)));
    now = clamp(now + (now - (a + b + c + d) * 0.25) * 0.45, low * 0.8, min(high * 1.15, vec3(0.97))); seen = now / (1.0 - now);
    vec3 glow = texture(uGlow, vUv).rgb; seen += glow * (vec3(0.050, 0.060, 0.067) + vec3(0.095, 0.020, 0.004) * 0.5) * uDark;
    vec2 middle = (vUv - 0.5) * vec2(uAspect / 1.78, 1.0);
    seen *= mix(vec3(1.0), vec3(1.08, 1.0, 0.94), uDark) * (1.0 - 0.8 * uDark * smoothstep(0.10, 0.62, dot(middle, middle))) * 1.10;
    seen = clamp((seen * (2.51 * seen + 0.03)) / (seen * (2.43 * seen + 0.59) + 0.14), 0.0, 1.0);
    float grey = dot(seen, vec3(0.2126, 0.7152, 0.0722)); seen = mix(seen * vec3(0.905, 0.997, 1.085), seen, smoothstep(0.0, 0.30, grey)); grey = dot(seen, vec3(0.2126, 0.7152, 0.0722));
    seen = pow(max(mix(vec3(grey), seen, 1.04), vec3(0.0)), vec3(1.0 / 2.2));
    o = vec4(seen + (h1(ivec3(gl_FragCoord.xy, int(uFrame))) - 0.5) / 110.0 * step(0.004, seen.g), 1.0);
  }`;

export type Options = { signal: AbortSignal; position: () => number; onPlace: (place: number) => void; onTooSlow: (where: string) => void };
export type Lite = Awaited<ReturnType<typeof createLite>>;

async function loadPictures() {
  const half = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) < 4 ? "-small" : ""; // an old phone has no room for the 4K pictures of his face
  const picture = async (name: string, isPremultiplied = false) => unpack(await fetchFile(name), isPremultiplied);
  const [open, closed, relief, body, shape, deep, chakra, walls, gold] = await Promise.all([
    picture(`face-open${half}.webp`), picture(`face-closed${half}.webp`), picture("face-relief.webp"),
    picture("krishna.webp", true), picture("krishna-shape.webp"), picture("krishna-depth-split.png"), picture("chakra-silver.webp", true),
    Promise.all([...NAMES, "plain"].map(async (name) => { const file = await fetchFile(`wall-${name}-small.webp`); return () => unpack(file); })), // each one is only unpacked when it is its turn
    Promise.all(NAMES.map((name) => picture(`gold-${name}.png`))),
  ]);
  return { open, closed, relief, body, shape, deep, chakra, walls, gold };
}

export async function createLite(canvas: HTMLCanvasElement, area: HTMLElement, { signal, position, onPlace, onTooSlow }: Options) {
  const pictures = await loadPictures();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  function giveUp(why: string): never { renderer.dispose(); renderer.forceContextLoss(); throw new Error(why); } // the page shows the recording then
  if (signal.aborted) giveUp("The page does not want the film any more.");
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!["EXT_color_buffer_float", "EXT_color_buffer_half_float"].map((name) => gl.getExtension(name)).some(Boolean)) giveUp("This phone cannot draw into pictures with full light.");

  const stains = paintStains(renderer), wall = createWall({ stones: await prepareStones(renderer, pictures.walls, true, true), golden: toGold(pictures.gold), stains });
  const face = { open: toTexture(pictures.open), closed: toTexture(pictures.closed), relief: toTexture(pictures.relief) }, eye = createEye(face);
  const page = new THREE.DataTexture(new Uint8Array([248, 246, 241, 255]), 1, 1); page.needsUpdate = true; // the white page, until the garden is there
  let garden: LiteGarden | undefined;
  eye.uniforms.uPage.value = page;
  eye.uniforms.uFocus.value = -CLEAR;
  const own = { body: toTexture(pictures.body), shape: toTexture(pictures.shape), chakra: toTexture(pictures.chakra), deep: toHeights(pictures.deep, gl.getExtension("OES_texture_float_linear") !== null) };
  const him = createHim({ ...own, stains, wall: null }), wires = createWires(own.body, true), statues = createStatues(wires.shared, true), turns = createTurns();
  wires.scene.add(statues.mesh);
  let wallPicture: THREE.WebGLRenderTarget | undefined, found: THREE.WebGLRenderTarget | undefined; // the wall, and the small picture with its depth and shadows
  const glow = new Post(), look = fsMaterial(LOOK, { uT: V(null), uGlow: V(null), uAspect: V(1), uDark: V(1), uFrame: V(0), uIsPage: V(0) });

  const state = { position: 0, place: 0, time: 0, turn: 0, drift: 0, risen: 0, view: { value: 0, speed: 0 }, kick: 0, frame: 0 }, size = { wide: 0, high: 0 }, hand = { x: 0, y: 0, at: -9999 }; // the hand in screen heights, from the lower left corner
  const most = Math.min(devicePixelRatio, MOST_SHARP);
  let ratio = most, view = LOOKS.phone; // ratio: of the wall

  function resize() {
    if (canvas.clientWidth === 0 || canvas.clientHeight === 0) return;
    size.wide = canvas.clientWidth; size.high = canvas.clientHeight;
    const crisp = Math.min(most, ratio * CRISP), wide = Math.round(size.wide * crisp), high = Math.round(size.high * crisp), flat = { type: THREE.HalfFloatType, depthBuffer: false };
    renderer.setSize(wide, high, false);
    for (const target of [glow.hdr, wallPicture, found, ...glow.mips]) target?.dispose();
    wallPicture = new THREE.WebGLRenderTarget(Math.round(size.wide * ratio), Math.round(size.high * ratio), flat);
    found = new THREE.WebGLRenderTarget(Math.ceil(wallPicture.width / FOUND_PART), Math.ceil(wallPicture.height / FOUND_PART), flat);
    wall.paint.uniforms.uFound.value = found.texture;
    him.uniforms.uWall.value = wallPicture.texture;
    canvas.dataset.wall = ratio.toFixed(2); // for the readout in Why.tsx
    glow.hdr = new THREE.WebGLRenderTarget(wide, high, flat);
    glow.mips = [4, 8, 16, 32, 64].map((part) => new THREE.WebGLRenderTarget(Math.ceil(wide / part), Math.ceil(high / part), flat)); // the glow is soft, so small pictures are enough
    eye.uniforms.uSize.value.set(size.wide / size.high, high);
    look.uniforms.uAspect.value = size.wide / size.high;
    view = size.wide / size.high < 0.8 ? LOOKS.phone : LOOKS.wide;
    const isTurned = garden?.isPlanted() && garden.isTurned(size.wide / size.high);
    garden?.resize(size.wide / size.high, wide, high);
    if (isTurned) garden?.steps(renderer).forEach((step) => step()); // the trees stand in other places now
  }

  // His great eye: the iris grows from its place in the face until it is larger than the screen. At the end (back) his face goes to its place on the wall. Gives back where the temple is seen through it
  function placeEye(dive: number, aspect: number, back: number) {
    const near = faceAt(aspect), { face: home } = placeGarden(aspect), wideNow = near.wide * (home.wide / near.wide) ** back, middleX = near.x + (FACE.x - near.x) * back, high = near.high + (home.y - near.high) * back;
    const largest = (1.3 + 0.4 * aspect) / wideNow / FACE.iris, wide = wideNow * largest ** dive, share = Math.min(1, dive / (aspect < 0.8 ? 0.36 : 0.32)), middle = share * share * (3 - 2 * share);
    const x = (FACE.pupilX - middleX) * wideNow * (1 - middle), y = high + ((FACE.pupilY - FACE.y) * wideNow / FACE.shape) * (1 - middle) + (0.5 - high) * middle, iris = FACE.iris * wide;
    eye.uniforms.uPlace.value.set(x, y, iris, wide);
    if (dive >= 1) return { x: 0.5, y: 0.5, zoom: 1, other: -9 };
    return { x: 0.5 + x / aspect, y: y - 0.27 * iris * (1 - THREE.MathUtils.smoothstep(iris, 0.45, 1.2)), zoom: Math.min(1, iris * 1.35), other: 0.5 + (x - (FACE.pupilX - FACE.otherX) * wide) / aspect };
  }

  // The turn of the row with the ten stones is chosen when the temple goes dark, so on every visit the ten stand in the same places
  let ring: ReturnType<typeof settleTen> | undefined;
  const lookNow = () => { const u = wall.uniforms; return { eye: u.uEye.value, tan: u.uTan.value, shift: u.uShift.value, port: u.uPort.value }; };

  function moveTemple(now: Moment, port: ReturnType<typeof placeEye>, aspect: number) {
    const u = wall.uniforms, h = him.uniforms, well = u.uWell.value, { time } = state, { eye: from, tall } = view;
    u.uEye.value.set(from.x, from.y, from.z);
    u.uTan.value.set(tall * aspect, tall);
    u.uShift.value = (0.5 - from.y) / (from.z - STATUE.z);
    well.set(Math.PI / 2 - Math.atan2(SUN.y - from.y, from.z - SUN.z) - Math.atan2(WELL.behind, WELL.end), WELL.behind, view.row - now.flow * RISE - state.risen);
    const spin = now.spin + state.drift * 0.5;
    if (now.settle <= 0 && !turns.isThere()) ring = undefined;
    else ring ??= settleTen(RING, FIRST, { x: well.x, y: well.y, z: well.z - (momentAt(SPEAKS).flow - now.flow) * RISE }, (momentAt(SPEAKS).spin + state.drift * 0.5) * PACES[3]);
    const wheel = now.settle * (ring?.turns ?? 0), sway = SWAY * now.lock * Math.sin(time * 0.35);
    u.uSpins.value.set(PACES[0] * spin + wheel - 2 * sway, PACES[1] * spin + wheel + sway, PACES[2] * spin + wheel - 2 * sway, PACES[3] * spin + wheel + sway);
    well.z += now.settle * (ring?.rises ?? 0);
    const swing = state.turn * 1.4 + now.spin * 1.2;
    u.uSwing.value.set(Math.cos(swing), Math.sin(swing)).multiplyScalar(now.swing);
    u.uGrow.value = now.grow * (1 + 0.05 * Math.sin(time * 1.05) + 0.25 * Math.min(1, state.kick) + 0.45 * wires.gift(turns.ten));
    u.uGild.value = now.wake; u.uInto.value = now.into; u.uDusk.value = now.dusk; u.uTime.value = 16 + time;
    if (now.rise > 0) {
      const [zoom, high] = view.cameras[0].map((value, i) => value + (view.cameras[1][i] - value) * state.view.value);
      port.zoom += (zoom - port.zoom) * now.rise; port.y += (high - port.y) * now.rise;
    }
    u.uPort.value.set(port.x, port.y, port.zoom); u.uTwin.value.set(port.other, port.y);
    u.uPixel.value = (2 * tall) / wallPicture!.height / port.zoom;

    for (const name of ["uEye", "uTan", "uPort", "uTwin"] as const) h[name].value.copy(u[name].value);
    for (const name of ["uShift", "uGrow", "uTime", "uDusk"] as const) h[name].value = u[name].value;
    h.uPixel.value = (2 * tall) / glow.hdr!.height / port.zoom;
    h.uPower.value = 3.6 * (0.25 + 0.75 * Math.min(now.grow, 1)) * (1 - 0.35 * now.dusk);
    h.uRun.value = now.run; h.uTurn.value = state.turn; h.uStill.value = now.lock;
  }

  // Where each of the ten is in this picture. Nobody leaves his stone, only the streams move
  function placeTen() {
    const u = wall.uniforms, well = u.uWell.value, spin = u.uSpins.value.w, seen = lookNow(), first = ring?.turn ?? 0, isLoaded = statues.isLoaded(), { gold: gilded } = turns.state;
    const hub = toScreen(seen, HUB); statues.lampAt(hub.x, hub.y);
    const c = Math.cos(well.x), s = Math.sin(well.x);
    let hush = 0;
    const ropes = tenOn(first).map((stone, avatar) => {
      const { gold, there, near, wakes } = poseOf(turns.ten[avatar]), heart = avatarAt(stone, well, spin, seen.eye), stand = standsHome(stone, FIGURES[avatar].shape, well, spin, seen), spark = wires.sparkOf(avatar);
      statues.stand(avatar, stand, there, gilded, Math.max(1.5 * wakes, 0.5 * gold * (1 - near)) + spark, spark);
      const x = heart.x - view.eye.x, y = heart.y - view.eye.y, z = heart.z - view.eye.z; // the wall counts everything in the well, see toWell()
      u.uTen.value[avatar].set(x + view.eye.x, y * c - z * s, y * s + z * c + well.y, gold * (0.55 + 0.6 * spark));
      u.uEmpty.value[(stone - first) / 2] = isLoaded ? there : 0;
      hush = Math.max(hush, gold);
      return ropeOf(seen, backOf(stand, avatar), stand.near);
    });
    u.uFirst.value = first; u.uHush.value = 0.15 * hush;
    u.uJump.value = gilded; u.uBlaze.value = smooth(0, 0.12, gilded) * (1 - smooth(0.45, 0.95, momentAt(state.place).taken));
    him.uniforms.uStruck.value.set(0, 0.80, wires.struck());
    return ropes;
  }

  function moveTen(step: number) {
    const now = momentAt(state.place), heard = momentAt(heardAt(state.place, turns.isJoined()));
    turns.step(step, now.wires, now.taken, !statues.isLoaded() || now.taken > 0 || now.settle < 0.5);
    pull(state.view, now.taken > 0 ? now.view : heard.view, step, CAMERA);
    if (turns.isThere() || wires.struck() > 0.01) wires.move(step, lookNow(), { x: (hand.x * size.high) / size.wide, y: hand.y, isThere: performance.now() - hand.at < 900 }, turns.ten);
  }

  function draw() {
    const now = momentAt(state.place), aspect = size.wide / size.high, { lit } = openingAt(state.position), { time } = state, e = eye.uniforms, port = placeEye(now.dive, aspect, now.back);
    e.uTilak.value = lit;
    e.uKindle.value = now.kindle * lit * (1 + 0.06 * Math.sin(time * 1.05));
    e.uFace.value = now.face; e.uGaze.value = now.gaze; e.uDive.value = now.dive; e.uTime.value = time; e.uDay.value = now.day;
    e.uLids.value = Math.max(now.lids, now.day > 0 ? 0 : 0.24 * THREE.MathUtils.smoothstep(time, 1.2, 3.4) * THREE.MathUtils.smoothstep(lit, 0.75, 1)); // he sleeps until his tilak burns, then he begins to wake up
    if (now.day > 0) garden?.draw(renderer, now, time);
    e.uPage.value = garden?.page.texture ?? page;
    if (now.day >= 1) return finish(now, garden?.page.texture ?? page); // his eye and the glow are gone, only the page is left
    if (now.lids >= 0.01) {
      moveTemple(now, port, aspect);
      const isJoined = turns.isThere(), ropes = isJoined ? placeTen() : [];
      if (!isJoined) wall.uniforms.uHush.value = wall.uniforms.uBlaze.value = him.uniforms.uStruck.value.z = 0;
      pass(renderer, wall.find, found!);
      pass(renderer, wall.paint, wallPicture!);
      pass(renderer, him, glow.hdr!);
      if (isJoined) wires.draw(renderer, glow.hdr!, lookNow(), ropes, turns.ten, { time, heat: Math.min(1, state.kick * 0.3) + 1.5 * now.taken });
    } else { renderer.setRenderTarget(glow.hdr!); renderer.clear(); }
    if (now.dive < 1) pass(renderer, eye, glow.hdr!);
    glow.bloom(renderer);
    finish(now);
  }
  function finish(now: Moment, whole?: THREE.Texture) {
    look.uniforms.uT.value = whole ?? glow.hdr!.texture; look.uniforms.uIsPage.value = Number(Boolean(whole)); look.uniforms.uGlow.value = glow.mips[0].texture;
    look.uniforms.uDark.value = 1 - now.day; look.uniforms.uFrame.value = state.frame++ % 64;
    pass(renderer, look, null);
  }

  const goTo = (to: number) => { state.position = to; state.place = Math.max(0, to); };
  let watch = createSharpness(ratio, most), request = 0, last = 0;
  function onFrame(now: number) {
    request = 0;
    const before = state.place;
    goTo(position());
    if (state.place > 0.999 && area.getBoundingClientRect().bottom <= 0) return; // out of sight, it sleeps until the next scroll
    request = requestAnimationFrame(onFrame);
    const passed = Math.max(0, now - last), step = Math.min(passed / 1000, 0.1); last = now;
    // The wall always turns by itself, and the scroll only makes it faster. So it never stops under a slow finger
    const speed = step ? Math.abs(state.place - before) / step : 0, turned = step * (0.2 + Math.min(speed * 18, 1.6) + state.kick), free = 1 - momentAt(state.place).lock;
    state.time += step; state.turn += turned; state.drift += turned * free; state.risen += step * 0.05 * free;
    state.kick *= Math.exp(-step * 1.3);
    moveTen(step);
    const { day, leaves } = momentAt(state.place);
    if (day > 0) garden?.move(step, leaves, state.time);
    draw();
    onPlace(heardAt(state.place, turns.isJoined()));
    const next = watch(passed);
    if (next === 0) return onTooSlow(`at ${Math.round(state.place * LONG)}, ${Math.round(passed)} ms, ${canvas.dataset.costs ?? ""}`);
    if (next !== ratio) { ratio = next; resize(); draw(); }
  }
  function wake() {
    if (request) return;
    last = performance.now();
    request = requestAnimationFrame(onFrame);
  }

  // A finger over the streams bends them, at the end it moves the leaves on the trees, and a tap plucks them and pushes the chakra
  function onHand(event: TouchEvent) {
    const { clientX, clientY } = event.touches[0], x = clientX / size.high, y = 1 - clientY / size.high, now = performance.now(), passed = (now - hand.at) / 1000, isMoving = passed > 0 && passed < 0.2;
    if (momentAt(state.place).trees > 0) garden?.blow(clientX / size.wide, y, isMoving ? (x - hand.x) / passed : 0, isMoving ? (y - hand.y) / passed : 0);
    Object.assign(hand, { x, y, at: now });
  }
  function onTap(event: Event) {
    if (event.target instanceof Element && event.target.closest("button, a")) return;
    state.kick = Math.min(4, state.kick + 2.5);
    if (turns.isThere()) wires.pluck();
  }
  area.addEventListener("touchmove", onHand, { signal, passive: true });
  area.addEventListener("click", onTap, { signal });

  // The graphics card builds everything behind the golden name, where nobody waits for it
  resize();
  const latest = performance.now() + 5000;
  while (size.high === 0) { // the page has given the canvas no room yet
    if (signal.aborted || performance.now() > latest) giveUp("The page has no room for the film.");
    await new Promise(requestAnimationFrame);
    resize();
  }
  const waiting = new THREE.Scene();
  for (const material of [wall.find, wall.paint, him, eye, look, glow.down, glow.up, statues.pack]) waiting.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  await Promise.all([renderer.compileAsync(waiting, new THREE.Camera()), renderer.compileAsync(wires.scene, wires.camera)]);
  if (signal.aborted) giveUp("The page does not want the film any more.");
  if (renderer.info.programs?.some(({ program }) => !gl.getProgramParameter(program as WebGLProgram, gl.LINK_STATUS))) giveUp("This phone cannot build the film.");
  for (const texture of [...Object.values(face), ...Object.values(own)]) { renderer.initTexture(texture); await new Promise(requestAnimationFrame); }
  for (const bitmap of [pictures.open, pictures.closed, pictures.relief, pictures.body, pictures.shape, pictures.deep, pictures.chakra, ...pictures.gold]) bitmap.close(); // the graphics card has its own copies now

  // How long one picture takes at this place. Reading one pixel waits until the graphics card has really finished
  const pixel = new Uint8Array(4);
  function timeAt(vh: number) {
    state.place = vh / LONG; state.position = state.place;
    turns.set(momentAt(state.place).wires, momentAt(state.place).taken); wires.move(0.001, lookNow(), { x: 0, y: 0, isThere: false }, turns.ten);
    draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // the first one also prepares things
    // The best of three counts: a phone that is still busy with loading would look slower than it is
    return Math.min(...[1, 2, 3].map(() => {
      const began = performance.now();
      draw(); draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return (performance.now() - began) / 2;
    }));
  }
  // The heaviest places: his face, the way into his eye, the temple, and all ten with the golden wall. A slower phone begins with fewer pixels, so it never has to stutter first
  for (const vh of [20, 110, 215, 900]) {
    while (timeAt(vh) > FAST_ENOUGH && ratio > LEAST_SHARP) { ratio = Math.max(LEAST_SHARP, ratio * 0.85); resize(); await new Promise(requestAnimationFrame); }
    if (signal.aborted) giveUp("The page does not want the film any more.");
  }
  watch = createSharpness(ratio, most);

  // Only for the readout in Why.tsx: what each part costs on this phone, in milliseconds
  function timeParts(parts: Record<string, () => void>) {
    const costs = Object.entries(parts).map(([name, work]) => {
      const run = (times: number) => { const began = performance.now(); for (let i = 0; i < times; i++) work(); renderer.setRenderTarget(glow.mips[4]); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(4)); return performance.now() - began; };
      run(1);
      return `${name} ${Math.min(...[1, 2, 3].map(() => (run(10) - run(2)) / 8)).toFixed(1)}`;
    });
    canvas.dataset.costs = `${canvas.dataset.costs ?? ""} ${costs.join(", ")}`.trim();
  }
  const isWatched = new URLSearchParams(location.search).has("why");
  if (isWatched) timeParts({ find: () => pass(renderer, wall.find, found!), wall: () => pass(renderer, wall.paint, wallPicture!), him: () => pass(renderer, him, glow.hdr!), eye: () => pass(renderer, eye, glow.hdr!), glow: () => glow.bloom(renderer), look: () => pass(renderer, look, null) });

  function startHere() { goTo(position()); const { wires: comes, taken, view } = momentAt(state.place); turns.set(comes, taken); state.view.value = view; }
  // The pictures of the ten come after the film has begun, one by one, in moments without a scroll. But nobody waits for ever
  let scrolled = 0;
  const rests = async (most = 12) => { for (let i = 0; i < most && performance.now() - scrolled < 250; i++) await new Promise((done) => setTimeout(done, 100)); };
  addEventListener("scroll", () => { scrolled = performance.now(); }, { signal, passive: true });
  // The largest file. It is fetched at once, but unpacked only after the ten. A quick visitor sees his face on the wall first, and then the trees
  const fetchGarden = async () => { const [{ createLiteGarden }, { loadGarden }] = await Promise.all([import("./garden"), import("../garden/shared")]); return { createLiteGarden, files: await loadGarden(true) }; };
  async function plantGarden(coming: ReturnType<typeof fetchGarden>) {
    const { createLiteGarden, files } = await coming;
    if (signal.aborted) return;
    const made = createLiteGarden(files, eye.uniforms.uPlace), fit = () => made.resize(size.wide / size.high, canvas.width, canvas.height);
    waiting.clear(); for (const material of made.materials) waiting.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
    await Promise.all([renderer.compileAsync(waiting, new THREE.Camera()), ...made.scenes.map(([what, camera]) => renderer.compileAsync(what, camera))]);
    // Each thing gets a moment of its own in which nobody scrolls
    const inTurn = async (steps: (() => void)[]) => { for (const step of steps) { await rests(3); if (signal.aborted) return; step(); await new Promise((done) => setTimeout(done, 40)); } };
    fit();
    await inTurn([files.skin, files.form].map((picture) => () => renderer.initTexture(picture)));
    if (signal.aborted) return;
    garden = made;
    await inTurn([files.maple, files.trunk, files.twig, files.bark, files.barkDepth].map((picture) => () => renderer.initTexture(picture)));
    let drawnFor = 0;
    while (drawnFor !== size.wide / size.high && !signal.aborted) { drawnFor = size.wide / size.high; fit(); await inTurn(made.steps(renderer)); } // again when the phone was turned meanwhile
  }
  const watcher = new ResizeObserver(() => { if (canvas.clientWidth !== size.wide || canvas.clientHeight !== size.high) { resize(); draw(); wake(); } });
  return {
    state, draw, wake, wires,
    start() {
      startHere(); draw(); onPlace(state.place); watcher.observe(canvas); wake();
      const coming = fetchGarden(); coming.catch(() => {}); // a missing file is reported by plantGarden
      statues.load(renderer, signal, rests).catch((error) => console.error("The ten could not be loaded.", error)).then(() => plantGarden(coming)).catch((error) => console.error("The trees could not be drawn.", error));
    },
    dispose() { cancelAnimationFrame(request); watcher.disconnect(); renderer.dispose(); renderer.forceContextLoss(); }, // gives everything on the graphics card back at once
  };
}
