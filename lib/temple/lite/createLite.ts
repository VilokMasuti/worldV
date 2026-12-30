// The film drawn live on a phone: his face, his eyes, the turning wall inside them, Krishna before his chakra, and the ten who join him. The trees come later.
// The laptop has its own film in createFilm.ts and never loads this one. The page opens it with ?live, see TempleFilm.tsx.
// The picture has two parts. What we look at gets nearly every pixel of the screen, and only the wall behind it gets fewer when the phone is slow.
import * as THREE from "three";
import { createEye } from "../eye";
import { FACE } from "../faceLines";
import { faceAt, heardAt, LONG, momentAt, openingAt, type Moment } from "../film";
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
import { createHim } from "./him";
import { createSharpness, LEAST_SHARP, MOST_SHARP } from "./sharpness";
import { createWall, paintStains } from "./wall";

// Where we stand and how much we see, the same as on the laptop when its window is as narrow as a phone
const EYE = { x: 0, y: 0.06, z: 2.15 }, TALL = 0.75, WELL = { behind: 1.2, row: 0.4, end: 15 }, RISE = 8.31;
const PACES = [0, 0.5, 1, 2].map((kind) => { const n = Math.sin(kind * 12.9898 + 21 * 78.233) * 43758.5453; return 0.35 + 0.65 * (n - Math.floor(n)); }); // every kind of row turns at its own pace
const SPEAKS = 600 / LONG, RING = 9.6, FIRST = 1.4; // where the ten stand on the wall
const CAMERAS = [[0.70, 0.492], [0.70, 0.617]], CAMERA = { mass: 1, stiffness: 40, damping: 13 }; // how large and how high he stands while the ten join him, and when he speaks
const SWAY = 0.045; // while the ten hold on to him the wall cannot turn round, so it sways a little, as an angle
const CRISP = 1.4; // the picture has so many times more pixels in a line than the wall
const FAST_ENOUGH = 12; // milliseconds for one picture while the film is loading
const CLEAR = 0.4; // his face is taken from a slightly larger copy of the picture, so the drawing of his skin stays crisp

// The film look: the same colours as the last pass of the laptop, in one cheap step. The fine noise keeps the dark free of stripes
const LOOK = /* glsl */ `
  ${NOISE} in vec2 vUv; out vec4 o; uniform sampler2D uT, uGlow; uniform float uAspect, uDark, uFrame;
  vec3 squeeze(vec3 c) { return c / (1.0 + c); }
  void main() {
    vec3 seen = texture(uT, vUv).rgb; vec2 px = 1.0 / vec2(textureSize(uT, 0));
    vec3 a = squeeze(texture(uT, vUv + vec2(px.x, 0.0)).rgb), b = squeeze(texture(uT, vUv - vec2(px.x, 0.0)).rgb), c = squeeze(texture(uT, vUv + vec2(0.0, px.y)).rgb), d = squeeze(texture(uT, vUv - vec2(0.0, px.y)).rgb);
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

export type Options = { signal: AbortSignal; position: () => number; onPlace: (place: number) => void; onTooSlow: () => void };
export type Lite = Awaited<ReturnType<typeof createLite>>;

async function loadPictures() {
  const picture = async (name: string, isPremultiplied = false) => unpack(await fetchFile(name), isPremultiplied);
  const [open, closed, relief, body, shape, deep, chakra, walls, gold] = await Promise.all([
    picture("face-open.webp"), picture("face-closed.webp"), picture("face-relief.webp"), // the large ones, 3840 x 2160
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
  const gl = renderer.getContext();
  if (!["EXT_color_buffer_float", "EXT_color_buffer_half_float"].map((name) => gl.getExtension(name)).some(Boolean)) giveUp("This phone cannot draw into pictures with full light.");

  const stains = paintStains(renderer), wall = createWall({ stones: await prepareStones(renderer, pictures.walls, true), golden: toGold(pictures.gold), stains });
  const face = { open: toTexture(pictures.open), closed: toTexture(pictures.closed), relief: toTexture(pictures.relief) }, eye = createEye(face);
  const page = new THREE.DataTexture(new Uint8Array([248, 246, 241, 255]), 1, 1); page.needsUpdate = true; // the white page at the end
  eye.uniforms.uPage.value = page;
  eye.uniforms.uFocus.value = -CLEAR;
  const own = { body: toTexture(pictures.body), shape: toTexture(pictures.shape), chakra: toTexture(pictures.chakra), deep: toHeights(pictures.deep, gl.getExtension("OES_texture_float_linear") !== null) };
  const him = createHim({ ...own, stains, wall: null }), wires = createWires(own.body, true), statues = createStatues(wires.shared, true), turns = createTurns();
  wires.scene.add(statues.mesh);
  let wallPicture: THREE.WebGLRenderTarget | undefined;
  const glow = new Post(), look = fsMaterial(LOOK, { uT: V(null), uGlow: V(null), uAspect: V(1), uDark: V(1), uFrame: V(0) });

  const state = { position: 0, place: 0, time: 0, turn: 0, drift: 0, risen: 0, view: { value: 0, speed: 0 }, kick: 0, frame: 0 }, size = { wide: 0, high: 0 }, hand = { x: 0, y: 0, at: -9999 }; // the hand in screen heights, from the lower left corner
  const most = Math.min(devicePixelRatio, MOST_SHARP);
  let ratio = most; // of the wall

  function resize() {
    if (canvas.clientWidth === 0 || canvas.clientHeight === 0) return;
    size.wide = canvas.clientWidth; size.high = canvas.clientHeight;
    const crisp = Math.min(most, ratio * CRISP), wide = Math.round(size.wide * crisp), high = Math.round(size.high * crisp), flat = { type: THREE.HalfFloatType, depthBuffer: false };
    renderer.setSize(wide, high, false);
    for (const target of [glow.hdr, wallPicture, ...glow.mips]) target?.dispose();
    wallPicture = new THREE.WebGLRenderTarget(Math.round(size.wide * ratio), Math.round(size.high * ratio), flat);
    him.uniforms.uWall.value = wallPicture.texture;
    canvas.dataset.wall = ratio.toFixed(2); // for the readout in Why.tsx
    glow.hdr = new THREE.WebGLRenderTarget(wide, high, flat);
    glow.mips = [4, 8, 16, 32, 64].map((part) => new THREE.WebGLRenderTarget(Math.ceil(wide / part), Math.ceil(high / part), flat)); // the glow is soft, so small pictures are enough
    eye.uniforms.uSize.value.set(size.wide / size.high, high);
    look.uniforms.uAspect.value = size.wide / size.high;
  }

  // His great eye: the iris grows from its place in the face until it is larger than the screen. Gives back where the temple is seen through it
  function placeEye(dive: number, aspect: number) {
    const near = faceAt(aspect), largest = (1.3 + 0.4 * aspect) / near.wide / FACE.iris, wide = near.wide * largest ** dive, share = Math.min(1, dive / 0.36), middle = share * share * (3 - 2 * share);
    const x = (FACE.pupilX - near.x) * near.wide * (1 - middle), y = near.high + ((FACE.pupilY - FACE.y) * near.wide / FACE.shape) * (1 - middle) + (0.5 - near.high) * middle, iris = FACE.iris * wide;
    eye.uniforms.uPlace.value.set(x, y, iris, wide);
    if (dive >= 1) return { x: 0.5, y: 0.5, zoom: 1, other: -9 };
    return { x: 0.5 + x / aspect, y: y - 0.27 * iris * (1 - THREE.MathUtils.smoothstep(iris, 0.45, 1.2)), zoom: Math.min(1, iris * 1.35), other: 0.5 + (x - (FACE.pupilX - FACE.otherX) * wide) / aspect };
  }

  // The turn of the row with the ten stones is chosen when the temple goes dark, so on every visit the ten stand in the same places
  let ring: ReturnType<typeof settleTen> | undefined;
  const lookNow = () => { const u = wall.uniforms; return { eye: u.uEye.value, tan: u.uTan.value, shift: u.uShift.value, port: u.uPort.value }; };

  function moveTemple(now: Moment, port: ReturnType<typeof placeEye>, aspect: number) {
    const u = wall.uniforms, h = him.uniforms, well = u.uWell.value as THREE.Vector3, { time } = state;
    u.uEye.value.set(EYE.x, EYE.y, EYE.z);
    u.uTan.value.set(TALL * aspect, TALL);
    u.uShift.value = (0.5 - EYE.y) / (EYE.z - STATUE.z);
    well.set(Math.PI / 2 - Math.atan2(SUN.y - EYE.y, EYE.z - SUN.z) - Math.atan2(WELL.behind, WELL.end), WELL.behind, WELL.row - now.flow * RISE - state.risen);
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
      const [zoom, high] = CAMERAS[0].map((value, i) => value + (CAMERAS[1][i] - value) * state.view.value);
      port.zoom += (zoom - port.zoom) * now.rise; port.y += (high - port.y) * now.rise;
    }
    u.uPort.value.set(port.x, port.y, port.zoom); u.uTwin.value.set(port.other, port.y);
    u.uPixel.value = (2 * TALL) / wallPicture!.height / port.zoom;

    for (const name of ["uEye", "uTan", "uPort", "uTwin"]) h[name].value.copy(u[name].value);
    for (const name of ["uShift", "uGrow", "uTime", "uDusk"]) h[name].value = u[name].value;
    h.uPixel.value = (2 * TALL) / glow.hdr!.height / port.zoom;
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
      const x = heart.x - EYE.x, y = heart.y - EYE.y, z = heart.z - EYE.z; // the wall counts everything in the well, see toWell()
      u.uTen.value[avatar].set(x + EYE.x, y * c - z * s, y * s + z * c + well.y, gold * (0.55 + 0.6 * spark));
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
    const now = momentAt(state.place), aspect = size.wide / size.high, { lit } = openingAt(state.position), { time } = state, e = eye.uniforms, port = placeEye(now.dive, aspect);
    e.uTilak.value = lit;
    e.uKindle.value = now.kindle * lit * (1 + 0.06 * Math.sin(time * 1.05));
    e.uFace.value = now.face; e.uGaze.value = now.gaze; e.uDive.value = now.dive; e.uTime.value = time; e.uDay.value = now.day;
    e.uLids.value = Math.max(now.lids, now.day > 0 ? 0 : 0.24 * THREE.MathUtils.smoothstep(time, 1.2, 3.4) * THREE.MathUtils.smoothstep(lit, 0.75, 1)); // he sleeps until his tilak burns, then he begins to wake up
    if (now.lids >= 0.01) {
      moveTemple(now, port, aspect);
      const isJoined = turns.isThere(), ropes = isJoined ? placeTen() : [];
      if (!isJoined) wall.uniforms.uHush.value = wall.uniforms.uBlaze.value = him.uniforms.uStruck.value.z = 0;
      pass(renderer, wall, wallPicture!);
      pass(renderer, him, glow.hdr!);
      if (isJoined) wires.draw(renderer, glow.hdr!, lookNow(), ropes, turns.ten, { time, heat: Math.min(1, state.kick * 0.3) + 1.5 * now.taken });
    } else { renderer.setRenderTarget(glow.hdr!); renderer.clear(); }
    if (now.dive < 1) pass(renderer, eye, glow.hdr!);
    glow.bloom(renderer);
    look.uniforms.uT.value = glow.hdr!.texture; look.uniforms.uGlow.value = glow.mips[0].texture;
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
    draw();
    onPlace(heardAt(state.place, turns.isJoined()));
    const next = watch(passed);
    if (next === 0) return onTooSlow();
    if (next !== ratio) { ratio = next; resize(); draw(); }
  }
  function wake() {
    if (request) return;
    last = performance.now();
    request = requestAnimationFrame(onFrame);
  }

  // A finger over the streams bends them, and a tap plucks them and pushes the chakra
  function onHand(event: TouchEvent) {
    const { clientX, clientY } = event.touches[0];
    Object.assign(hand, { x: clientX / size.high, y: 1 - clientY / size.high, at: performance.now() });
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
  for (const material of [wall, him, eye, look, glow.down, glow.up, statues.pack]) waiting.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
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

  function startHere() { goTo(position()); const { wires: comes, taken, view } = momentAt(state.place); turns.set(comes, taken); state.view.value = view; }
  // The pictures of the ten come after the film has begun, one by one, in moments without a scroll. But nobody waits for ever
  let scrolled = 0;
  const rests = async () => { for (let i = 0; i < 12 && performance.now() - scrolled < 250; i++) await new Promise((done) => setTimeout(done, 100)); };
  addEventListener("scroll", () => { scrolled = performance.now(); }, { signal, passive: true });
  const watcher = new ResizeObserver(() => { if (canvas.clientWidth !== size.wide || canvas.clientHeight !== size.high) { resize(); draw(); wake(); } });
  return {
    state, draw, wake, wires,
    start() {
      startHere(); draw(); onPlace(state.place); watcher.observe(canvas); wake();
      statues.load(renderer, signal, rests).catch((error) => console.error("The ten could not be loaded.", error));
    },
    dispose() { cancelAnimationFrame(request); watcher.disconnect(); renderer.dispose(); renderer.forceContextLoss(); }, // gives everything on the graphics card back at once
  };
}
