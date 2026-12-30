// The endless temple, moved by the scroll: the temple with him in it, and his great face on top of it.
import * as THREE from "three";
import { asideAt, cameraAt, chakraAt, chooseRing, createStory, lampAt, lightAt, riseAt, wheelAt, type Ring } from "./darshan";
import { createEye } from "./eye";
import { FACE } from "./faceLines";
import { faceAt, heardAt, LONG, momentAt, openingAt, WHITE, type Moment } from "./film";
import type { Garden } from "./garden/garden";
import { placeGarden } from "./garden/place";
import { createPace, MOST_LINES } from "./pace";
import { toGold, toHeights, toTexture, type Pictures } from "./pictures";
import { prepareStones } from "./stone";
import { createTemple, STATUE } from "./temple";
import { pass, Post } from "./vendor/arrow-post.js";
import { SUN } from "./niches";
import { pull } from "./spring";

// Where we stand and how much we see. "tall" decides how large he is
const LOOK = {
  wide: { eye: [0, 0.10, 2.35], tall: 0.47, well: [1.2, -0.5] },
  phone: { eye: [0, 0.06, 2.15], tall: 0.75, well: [1.2, 0.4] },
};
// How fast each kind of row turns: small stones, plain blocks, the second small ones, large ones
const PACES = [0, 0.5, 1, 2].map((kind) => { const n = Math.sin(kind * 12.9898 + 21 * 78.233) * 43758.5453; return 0.35 + 0.65 * (n - Math.floor(n)); });
const SPEAKS = 600 / LONG; // a place where the wall stands still
const CAMERA = { mass: 1, stiffness: 40, damping: 13 };
const RISE = 8.31; // how far the rows of stones rise while `flow` goes up by one

const NAMA = { y: 0.62 }; // the middle of the nama in the picture of the face, from below
const REST = 8000; // milliseconds without a scroll, then the temple turns on with half of the pictures and saves the battery

export type Film = Awaited<ReturnType<typeof createFilm>>;
export type Options = { isSmall: boolean; signal: AbortSignal; position: () => number; isForPictures?: boolean; onPlace?: (place: number, isSilent?: boolean) => void; onTooSlow?: () => void };

export async function createFilm(canvas: HTMLCanvasElement, area: HTMLElement, pictures: Pictures, { isSmall, signal, position, isForPictures = false, onPlace, onTooSlow }: Options) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: isForPictures });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const canMixFullNumbers = renderer.getContext().getExtension("OES_texture_float_linear") !== null;
  const canDrawLight = ["EXT_color_buffer_float", "EXT_color_buffer_half_float"].map((name) => renderer.getContext().getExtension(name));
  // The page shows its pictures then
  function giveUp(why: string): never { renderer.dispose(); renderer.forceContextLoss(); throw new Error(why); }
  if (!canDrawLight.some(Boolean)) giveUp("This graphics card cannot draw into pictures with full light.");

  const stones = await prepareStones(renderer, pictures.walls, isSmall), golden = toGold(pictures.gold);
  const body = toTexture(pictures.body), chakra = toTexture(pictures.chakra);
  const temple = createTemple({
    body, shape: toTexture(pictures.shape), deep: toHeights(pictures.deep, canMixFullNumbers), chakra,
    stones, golden, isSmall,
  });
  const { shared, scene, soft } = temple, post = new Post();
  const eye = createEye({ open: toTexture(pictures.open), closed: toTexture(pictures.closed), relief: toTexture(pictures.relief) });
  const white = new THREE.DataTexture(new Uint8Array([248, 246, 241, 255]), 1, 1); white.needsUpdate = true; // the page, until the garden is there
  let garden: Garden | undefined;
  const story = createStory();
  const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const flat = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
  const air = [0, 1].map(() => new THREE.WebGLRenderTarget(2, 2, flat));
  const noCamera = new THREE.Camera();

  // drift: how far the rings have turned on their own, risen: how far they have risen on their own, view: which camera, kick: a touch gives the chakra a push
  const state = { position: 0, place: 0, time: 0, turn: 0, drift: 0, risen: 0, view: { value: 0, speed: 0 }, kick: 0, frame: 0, mostLines: isSmall ? 720 : MOST_LINES };
  const lit = () => openingAt(state.position).lit, goTo = (to: number) => { state.position = to; state.place = Math.max(0, to); };
  const size = { wide: 0, high: 0 };
  let look = LOOK.wide;
  const hand = { x: 0, y: 0, at: -9999 }; // in screen heights, from the lower left corner

  function resize() {
    if (canvas.clientWidth === 0 || canvas.clientHeight === 0) return;
    size.wide = canvas.clientWidth; size.high = canvas.clientHeight;
    const aspect = size.wide / size.high, ratio = Math.min(devicePixelRatio, 2, (state.mostLines * Math.max(1, Math.sqrt(1.78 / aspect))) / size.high);
    const high = Math.round(size.high * ratio), wide = Math.round(size.wide * ratio);
    look = aspect < 0.8 ? LOOK.phone : LOOK.wide;
    renderer.setSize(wide, high, false);
    post.resize(wide, high);
    air.forEach((target) => target.setSize(wide >> 1, high >> 1));
    post.final.uniforms.uAsp.value = aspect;
    eye.uniforms.uSize.value.set(aspect, high);
    garden?.resize(aspect, wide, high);
  }

  // His great eye: the iris grows from its place in the face until it is larger than the screen. It is the same way in and out, and its middle is
  // always the middle of his eye. At the end it goes to its place on the wall
  function placeEye(dive: number, aspect: number, back: number) {
    const isTall = aspect < 0.8, near = faceAt(aspect), { face } = placeGarden(aspect), wideNow = near.wide * (face.wide / near.wide) ** back, middleX = near.x + (FACE.x - near.x) * back;
    const high = near.high + (face.y - near.high) * back;
    const largest = (1.3 + 0.4 * aspect) / wideNow / FACE.iris, wide = wideNow * largest ** dive, share = Math.min(1, dive / (isTall ? 0.36 : 0.32)), middle = share * share * (3 - 2 * share);
    const x = (FACE.pupilX - middleX) * wideNow * (1 - middle), y = high + ((FACE.pupilY - FACE.y) * wideNow / FACE.shape) * (1 - middle) + (0.5 - high) * middle, iris = FACE.iris * wide;
    eye.uniforms.uPlace.value.set(x, y, iris, wide);
    if (dive >= 1) return { x: 0.5, y: 0.5, zoom: 1, other: -9 };
    // The temple behind it is seen through both, small at first. The lid covers the upper part of an iris, so he stands in the middle of what is open
    return { x: 0.5 + x / aspect, y: y - 0.27 * iris * (1 - THREE.MathUtils.smoothstep(iris, 0.45, 1.2)), zoom: Math.min(1, iris * 1.35), other: 0.5 + (x - (FACE.pupilX - FACE.otherX) * wide) / aspect };
  }

  function draw() {
    if (isForPictures) { const { ten, view } = momentAt(state.place); story.set(ten, false); story.state.revolve = Math.max(0, state.place * LONG - 940) * 0.006; state.view.value = view; }
    const { time } = state, u = scene.uniforms, now = momentAt(state.place), light = lightAt(story.state), aspect = size.wide / size.high;
    const from = [asideAt(light) * now.rise, look.eye[1], look.eye[2]], tall = look.tall, chakra = chakraAt(light);
    shared.uTan.value.set(tall * aspect, tall);
    shared.uEye.value.set(from[0], from[1], from[2]); 
    shared.uShift.value = (0.50 - from[1]) / (from[2] - STATUE.z); // the middle of him is the middle of the screen
    // The well leans so far that its far end stands exactly behind the chakra
    const [behind, row] = look.well, end = u.uTop.value;
    u.uWell.value.set(Math.PI / 2 - Math.atan2(SUN.y - look.eye[1], from[2] - SUN.z) - Math.atan2(behind, end), behind, row - now.flow * RISE - state.risen);
    if (now.settle <= 0) ring = undefined; else ring ??= chooseTen(now);
    const spin = now.spin + state.drift * 0.5, wheel = wheelAt(now.settle, ring, light, state.drift * 0.5 * PACES[3]) + story.state.revolve;
    u.uSpins.value.set(...PACES.map((pace) => spin * pace + wheel) as [number, number, number, number]);
    u.uWell.value.z += riseAt(now.settle, ring, state.risen);
    u.uStill.value = now.lock;
    u.uSwing.value.set(Math.cos(state.turn * 1.4 + now.spin * 1.2), Math.sin(state.turn * 1.4 + now.spin * 1.2)).multiplyScalar(now.swing);
    const breath = 1 + 0.05 * Math.sin(time * 1.05) + 0.25 * Math.min(1, state.kick);
    const dusk = now.dusk * (1 - 0.38 * light.settled);
    shared.uPower.value = 3.6 * (0.25 + 0.75 * Math.min(now.grow, 1)) * (1 - 0.35 * dusk) * light.him;
    shared.uRun.value = light.run; shared.uRing.value = light.ring; shared.uHere.value = Number(light.isHere);
    shared.uSun.value.set(...chakra.sun); shared.uOrbit.value.set(...chakra.orbit); shared.uTilt.value = chakra.tilt;
    shared.uGrow.value = now.grow * breath * (light.isHere ? light.glow : now.ember);
    shared.uTurn.value = state.turn;
    shared.uTime.value = 16 + time;
    shared.uFrame.value = post.up2.uniforms.uFrame.value = state.frame++ % 64; // the grain of the film lives
    u.uGild.value = now.wake;
    u.uInto.value = now.into;
    u.uDusk.value = dusk;
    u.uFaint.value = light.faint; u.uWave.value = light.wave; u.uMolten.value.set(Math.round(light.turn), light.gold); u.uDim.value = light.him; u.uJump.value = light.front;
    u.uBlaze.value = light.blaze * (1 - THREE.MathUtils.smoothstep(now.taken, 0.45, 0.95));
    if (ring && (light.isDark || story.state.hasJumped)) u.uOrder.value = ring.order; // the pictures only change places while nobody can see it
    story.state.hasJumped = false;
    if (ring) { const { lamp, pool } = lampAt(ring, light, story.state, time); u.uLamp.value.set(...lamp); u.uPool.value.set(...pool); } else u.uLamp.value.w = 0;

    const e = eye.uniforms, port = placeEye(now.dive, aspect, now.back);
    e.uTilak.value = lit(); e.uFocus.value = aspect < 0.8 ? 0 : 3.2 * (1 - THREE.MathUtils.smoothstep(lit(), 0.25, 0.97)); // on a phone he is always sharp. On a wide screen our eye follows the O until it has passed us, and only then it finds him
    e.uKindle.value = now.kindle * lit() * (1 + 0.06 * Math.sin(time * 1.05));
    // He sleeps until his tilak burns. Then he begins to wake up on his own
    e.uFace.value = now.face; e.uLids.value = Math.max(now.lids, now.day > 0 ? 0 : 0.24 * THREE.MathUtils.smoothstep(time, 1.2, 3.4) * THREE.MathUtils.smoothstep(lit(), 0.75, 1));
    e.uGaze.value = now.gaze; e.uDive.value = now.dive; e.uTime.value = time; e.uDay.value = now.day;
    e.uPage.value = garden?.page.texture ?? white;
    if (now.day > 0) garden?.draw(renderer, now, time);
    if (now.rise > 0) {
      const { x, y, zoom } = cameraAt(aspect, state.view.value, ring, light, lookNow(), u.uWell.value);
      port.x += (x - port.x) * now.rise; port.y += (y - port.y) * now.rise; port.zoom += (zoom - port.zoom) * now.rise;
    }
    u.uPort.value.set(port.x, port.y, port.zoom); u.uTwin.value.set(port.other, port.y);
    u.uPixel.value = (2 * tall) / post.hdr!.height / port.zoom;
    if (now.lids >= 0.01) drawTemple();
    else { renderer.setRenderTarget(post.hdr!); renderer.clear(); }
    if (now.dive < 1) pass(renderer, eye, post.hdr!);
    finish(1 - now.day);
  }

  // The turn of the wall is chosen when the temple goes dark. It also moves with the time, so it settles while nobody can see it
  let ring: Ring | undefined;
  function chooseTen(now: Moment) {
    const { x, y, z } = scene.uniforms.uWell.value as THREE.Vector3, then = momentAt(SPEAKS);
    return chooseRing({ x, y, z: z - (then.flow - now.flow) * RISE }, (then.spin + state.drift * 0.5) * PACES[3], state.drift * 0.5 * PACES[3], state.risen);
  }
  const lookNow = () => ({ eye: shared.uEye.value, tan: shared.uTan.value, shift: shared.uShift.value });
  function tell(step: number) {
    const now = momentAt(state.place), heard = momentAt(heardAt(state.place, story.isTold()));
    if (!isForPictures) {
      story.step(now.ten, step, isCalm || now.taken > 0 || now.settle < 0.5, performance.now() - hand.at < 1500 ? (hand.x * size.high) / size.wide : undefined);
      pull(state.view, now.taken > 0 ? now.view : heard.view, step, CAMERA); // it waits for the light as well
    }
  }

  function drawTemple() {
    pass(renderer, temple.air, air[0]);
    for (const [source, target, x, y] of [[0, 1, 1.4 / air[0].width, 0], [1, 0, 0, 1.4 / air[0].height]]) {
      soft.uniforms.uT.value = air[source].texture;
      soft.uniforms.uStep.value.set(x, y);
      pass(renderer, soft, air[target]);
    }
    scene.uniforms.uAir.value = air[0].texture;
    pass(renderer, scene, post.hdr!);
  }

  // The glow, the film look, smooth edges, and up to the size of the screen
  function finish(dark: number) {
    post.bloom(renderer);
    const final = post.final.uniforms;
    final.uT.value = post.hdr!.texture;
    final.uBl.value = post.mips[0].texture;
    final.uTint.value.set(1 + 0.08 * dark, 1, 1 - 0.06 * dark);
    final.uHal.value = 0.5 * dark;
    final.uBloom.value = dark;
    final.uVig.value = 0.8 * dark;
    final.uCa.value = 0; // colour fringes of a lens would tint the fine gold
    pass(renderer, post.final, post.ldr!);
    post.aa.uniforms.uT.value = post.ldr!.texture;
    pass(renderer, post.aa, post.ldr2!);
    post.up2.uniforms.uT.value = post.ldr2!.texture;
    renderer.getDrawingBufferSize(post.up2.uniforms.uOut.value);
    pass(renderer, post.up2, null);
  }

  const pace = createPace(state.mostLines);
  let request = 0, last = performance.now(), moved = last;
  function onFrame(now: number) {
    request = 0;
    const before = state.place, wasAt = state.position;
    goTo(position());
    const isResting = state.position === wasAt, isOutOfSight = state.place > 0.999 && area.getBoundingClientRect().bottom <= 0;
    if (!isResting) moved = now;
    if (isOutOfSight) return; // sleeps until the next scroll
    request = requestAnimationFrame(onFrame);
    const isQuiet = now - moved > REST;
    if (isQuiet && now - last < 30) return;
    const step = Math.min(Math.max(now - last, 0) / 1000, 0.1);
    last = now;
    const speed = step ? Math.abs(state.place - before) / step : 0;
    state.time += step;
    const turned = step * (0.12 + Math.min(speed * 18, 1.6) + state.kick + 5 * lightAt(story.state).whirl), { lock, day, leaves } = momentAt(state.place); // the wheel answers the scroll and the hand
    state.turn += turned; state.drift += turned * (1 - lock); state.risen += step * 0.05 * (1 - lock);
    state.kick *= Math.exp(-step * 1.3);
    tell(step);
    if (day > 0) garden?.move(step, leaves, state.time);
    draw();
    onPlace?.(heardAt(state.place, story.isTold()), story.isSilent());
    const lines = lit() < 1 || isQuiet ? state.mostLines : pace(step * 1000);
    if (lines === 0) return onTooSlow?.();
    if (lines !== state.mostLines) { state.mostLines = lines; resize(); draw(); }
  }

  function wake() {
    if (request) return;
    last = performance.now();
    request = requestAnimationFrame(onFrame);
  }

  // A hand over the screen draws the lamp to itself, and at the end the boughs of the trees. A touch pushes the chakra
  function onHand(event: PointerEvent | TouchEvent) {
    const at = "touches" in event ? event.touches[0] : event;
    const x = at.clientX / size.high, y = 1 - at.clientY / size.high, passed = (event.timeStamp - hand.at) / 1000, isMoving = passed < 0.2 && passed > 0, { ten, trees } = momentAt(state.place);
    if (ten > 0) moved = performance.now();
    if (trees > 0) garden?.blow(at.clientX / size.wide, y, isMoving ? (x - hand.x) / passed : 0, isMoving ? (y - hand.y) / passed : 0);
    Object.assign(hand, { x, y, at: event.timeStamp });
  }
  function onTouch(event: Event) {
    if (event.target instanceof Element && event.target.closest("button, a")) return;
    moved = performance.now(); state.kick = Math.min(4, state.kick + 2.5);
  }
  if (!isForPictures) {
    area.addEventListener("pointermove", onHand, { signal, passive: true });
    area.addEventListener("touchmove", onHand, { signal, passive: true }); // a finger that scrolls sends no pointer events
    area.addEventListener("click", onTouch, { signal });
  }

  // The bar of a phone that comes and goes changes nothing here, because the canvas keeps its size
  const watcher = new ResizeObserver(() => { if (canvas.clientWidth !== size.wide || canvas.clientHeight !== size.high) { resize(); draw(); wake(); } });
  resize();
  // The graphics card needs seconds to build the large shader. It does that beside the page, which shows a picture until then
  const waiting = new THREE.Scene();
  for (const material of [temple.air, soft, scene, eye, post.down, post.up, post.final, post.aa, post.up2]) waiting.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  await renderer.compileAsync(waiting, noCamera);
  const gl = renderer.getContext();
  const isBroken = renderer.info.programs?.some(({ program }) => !gl.getProgramParameter(program as WebGLProgram, gl.LINK_STATUS));
  if (isBroken) giveUp("This graphics card cannot build the film.");
  const latest = performance.now() + 5000;
  while (size.high === 0) { // the page has given the canvas no room yet
    if (performance.now() > latest) giveUp("The page has no room for the film.");
    if (signal.aborted) giveUp("The page does not want the film any more.");
    await new Promise(requestAnimationFrame);
    resize();
  }
  for (const target of [...air, post.hdr!, post.ldr!, post.ldr2!, ...post.mips]) {
    renderer.setRenderTarget(target);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) giveUp("This graphics card cannot draw into the pictures of the film.");
  }
  // Some drivers report no fault and draw nothing. The last picture is a white wall, so it can never be black
  function isBlack() {
    const seen = new Uint8Array(4);
    gl.readPixels(canvas.width >> 1, canvas.height >> 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, seen);
    return seen[0] < 40;
  }
  // Every act is drawn once behind the opening picture. The first time costs the most, and nobody should feel it while scrolling
  for (const place of isForPictures ? [] : [0, 64, 138, 417, 850, 920, 1010, 1170, 1276, 1346, 1479, LONG].map((vh) => vh / LONG)) {
    if (signal.aborted) giveUp("The page does not want the film any more.");
    state.place = place;
    story.set(momentAt(place).ten);
    tell(0);
    draw();
    if (place === 1 && isBlack()) giveUp("This graphics card draws only black.");
    await new Promise((done) => setTimeout(done, 30)); // the page stays awake
  }
  goTo(position());
  function startHere() { const { ten, view } = momentAt(state.place); story.set(ten); state.view.value = view; }
  startHere();

  // The trees are far away and the largest file, so they come after the film has begun. Until then the end is a white page
  async function plantGarden() {
    const [{ createGarden }, { loadGarden }] = await Promise.all([import("./garden/garden"), import("./garden/shared")]), files = await loadGarden(isSmall);
    if (signal.aborted) return;
    const made = createGarden(files, isSmall, eye.uniforms.uPlace);
    waiting.clear(); waiting.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), made.material));
    await Promise.all([renderer.compileAsync(waiting, noCamera), ...made.scenes.map(([what, camera]) => renderer.compileAsync(what, camera))]);
    if (signal.aborted) return;
    made.resize(size.wide / size.high, canvas.width, canvas.height);
    // The first time costs the most, so the graphics card gets one thing in one picture of the film, and nobody feels it
    const steps = [...[files.maple, files.trunk, files.twig, files.bark, files.barkDepth, files.skin, files.form].map((picture) => () => renderer.initTexture(picture)), () => made.draw(renderer, momentAt(WHITE), 0), () => made.draw(renderer, momentAt(1), 0)];
    for (const step of steps) { await new Promise((done) => setTimeout(done, 40)); if (signal.aborted) return; step(); }
    made.resize(size.wide / size.high, canvas.width, canvas.height); // the phone may have been turned meanwhile
    garden = made;
  }
  // They wait until the page rests, but not for ever
  const rests = async () => { for (let i = 0; i < 12 && performance.now() - moved < 250 && !isForPictures; i++) await new Promise((done) => setTimeout(done, 100)); };
  const planted = rests().then(plantGarden).catch((error) => console.error("The trees could not be drawn.", error));
  if (isForPictures) await planted;

  return {
    state, draw, resize, wake, story, tell, hand, grain: post.up2.uniforms.uGrain, moveGarden: (seconds: number) => garden?.move(seconds, 1, (state.time += seconds)),
    start() {
      if (!isForPictures) { goTo(position()); startHere(); }
      draw();
      onPlace?.(state.place);
      last = moved = performance.now();
      watcher.observe(canvas);
      if (isForPictures) return;
      wake();
    },
    dispose() {
      cancelAnimationFrame(request);
      watcher.disconnect();
      renderer.dispose();
      renderer.forceContextLoss(); // gives everything on the graphics card back at once, also all textures
    },
  };
}
