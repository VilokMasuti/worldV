// The endless temple, moved by the scroll: the temple with him in it, and his great face on top of it.
import * as THREE from "three";
import { createEye } from "./eye";
import { FACE } from "./faceLines";
import { FACE_HIGH, faceWideAt, heardAt, LONG, momentAt, openingAt, WHITE, type Moment } from "./film";
import type { Garden } from "./garden/garden";
import { placeGarden } from "./garden/place";
import { createPace, MOST_LINES } from "./pace";
import { toGold, toHeights, toTexture, type Pictures } from "./pictures";
import { prepareStones } from "./stone";
import { createTemple, STATUE } from "./temple";
import { pass, Post } from "./vendor/arrow-post.js";
import { avatarAt, backOf, FIGURES, settleTen, standsBetween, standsHome, SUN, tenOn, toScreen } from "./niches";
import { pull } from "./spring";
import { createStatues } from "./statues";
import { createTurns, poseOf } from "./turns";
import { HUB, ropeOf } from "./web";
import { createWires } from "./wires";

// Where we stand and how much we see. "tall" decides how large he is, "ring" how far up the wall the ten stand that he is joined with
const LOOK = {
  wide: { eye: [0, 0.10, 2.35], tall: 0.47, well: [1.2, -0.5], ring: 9.6 },
  phone: { eye: [0, 0.06, 2.15], tall: 0.75, well: [1.2, 0.4], ring: 9.6 },
};
// How fast each kind of row turns: small stones, plain blocks, the second small ones, large ones
const PACES = [0, 0.5, 1, 2].map((kind) => { const n = Math.sin(kind * 12.9898 + 21 * 78.233) * 43758.5453; return 0.35 + 0.65 * (n - Math.floor(n)); });
const SPEAKS = 500 / LONG, FIRST = 1.4; // a place where the ten stand still, and where the first of them stands, as an angle
// How large and how high he stands with his ten: while the large ones come, when all are at home, and when he speaks
const CAMERAS = { wide: [[0.86, 0.47], [0.754, 0.452], [0.554, 0.592]], phone: [[0.60, 0.70], [0.661, 0.492], [0.661, 0.617]] };
const CAMERA = { mass: 1, stiffness: 40, damping: 13 };
const RISE = 8.31; // how far the rows of stones rise while `flow` goes up by one

const NAMA = { y: 0.62 }; // the middle of the nama in the picture of the face, from below
const REST = 8000; // milliseconds without a scroll, then the temple turns on with half of the pictures and saves the battery

export type Film = Awaited<ReturnType<typeof createFilm>>;
export type Options = { isSmall: boolean; signal: AbortSignal; position: () => number; isForPictures?: boolean; onPlace?: (place: number) => void; onTooSlow?: () => void };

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
  const wires = createWires(body, isSmall), statues = createStatues(wires.shared, isSmall), turns = createTurns();
  wires.scene.add(...statues.meshes);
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
    const isTall = aspect < 0.8, near = faceWideAt(aspect), { face } = placeGarden(aspect), wideNow = near * (face.wide / near) ** back;
    const high = FACE_HIGH + (face.y - FACE_HIGH) * back;
    const largest = (1.3 + 0.4 * aspect) / wideNow / FACE.iris, wide = wideNow * largest ** dive, share = Math.min(1, dive / (isTall ? 0.36 : 0.32)), middle = share * share * (3 - 2 * share);
    const x = (FACE.pupilX - FACE.x) * wideNow * (1 - middle), y = high + ((FACE.pupilY - FACE.y) * wideNow / FACE.shape) * (1 - middle) + (0.5 - high) * middle, iris = FACE.iris * wide;
    eye.uniforms.uPlace.value.set(x, y, iris, wide);
    if (dive >= 1) return { x: 0.5, y: 0.5, zoom: 1, other: -9 };
    // The temple behind it is seen through both, small at first. The lid covers the upper part of an iris, so he stands in the middle of what is open
    return { x: 0.5 + x / aspect, y: y - 0.27 * iris * (1 - THREE.MathUtils.smoothstep(iris, 0.45, 1.2)), zoom: Math.min(1, iris * 1.35), other: 0.5 + (x - (FACE.pupilX - FACE.otherX) * wide) / aspect };
  }

  function draw() {
    const { time } = state, u = scene.uniforms, now = momentAt(state.place), aspect = size.wide / size.high;
    const from = look.eye, tall = look.tall;
    shared.uTan.value.set(tall * aspect, tall);
    shared.uEye.value.set(from[0], from[1], from[2]); // straight before him, so he always stands in the middle
    shared.uShift.value = (0.50 - from[1]) / (from[2] - STATUE.z); // the middle of him is the middle of the screen
    // The well leans so far that its far end stands exactly behind the chakra
    const [behind, row] = look.well, end = u.uTop.value;
    u.uWell.value.set(Math.PI / 2 - Math.atan2(SUN.y - look.eye[1], from[2] - SUN.z) - Math.atan2(behind, end), behind, row - now.flow * RISE - state.risen);
    if (now.settle <= 0 && !turns.isThere()) ring = undefined; else ring ??= chooseTen(now);
    const spin = now.spin + state.drift * 0.5, wheel = now.settle * (ring?.turns ?? 0);
    u.uSpins.value.set(...PACES.map((pace) => spin * pace + wheel) as [number, number, number, number]);
    u.uWell.value.z += now.settle * (ring?.rises ?? 0);
    u.uStill.value = now.lock;
    u.uSwing.value.set(Math.cos(state.turn * 1.4 + now.spin * 1.2), Math.sin(state.turn * 1.4 + now.spin * 1.2)).multiplyScalar(now.swing);
    const breath = 1 + 0.05 * Math.sin(time * 1.05) + 0.25 * Math.min(1, state.kick) + 0.45 * wires.gift(turns.ten);
    shared.uPower.value = 3.6 * (0.25 + 0.75 * Math.min(now.grow, 1)) * (1 - 0.35 * now.dusk);
    shared.uRun.value = now.run;
    shared.uGrow.value = now.grow * breath;
    shared.uTurn.value = state.turn;
    shared.uTime.value = 16 + time;
    shared.uFrame.value = post.up2.uniforms.uFrame.value = state.frame++ % 64; // the grain of the film lives
    u.uGild.value = now.wake;
    u.uInto.value = now.into;
    u.uDusk.value = now.dusk;

    const e = eye.uniforms, port = placeEye(now.dive, aspect, now.back);
    e.uTilak.value = lit(); e.uFocus.value = 3.2 * (1 - THREE.MathUtils.smoothstep(lit(), 0.25, 0.97)); // our eye follows the O until it has passed us, and only then it finds him
    e.uKindle.value = now.kindle * lit() * (1 + 0.06 * Math.sin(time * 1.05)) * (aspect < 0.8 ? 1 - Math.min(1, now.dive / 0.2) : 1); // on a phone the tilak goes out before it reaches the edge
    // He sleeps until his tilak burns. Then he begins to wake up on his own
    e.uFace.value = now.face; e.uLids.value = Math.max(now.lids, now.day > 0 ? 0 : 0.24 * THREE.MathUtils.smoothstep(time, 1.2, 3.4) * THREE.MathUtils.smoothstep(lit(), 0.75, 1));
    e.uGaze.value = now.gaze; e.uDive.value = now.dive; e.uTime.value = time; e.uSoft.value = aspect < 0.8 ? 1 : 0; e.uDay.value = now.day;
    e.uPage.value = garden?.page.texture ?? white;
    if (now.day > 0) garden?.draw(renderer, now, time);
    if (isForPictures) { turns.set(now.wires, now.taken); state.view.value = now.view; }
    if (now.rise > 0) {
      const cameras = aspect < 0.8 ? CAMERAS.phone : CAMERAS.wide, at = Math.min(1, Math.floor(state.view.value)), share = state.view.value - at, [zoom, high] = cameras[at].map((value, i) => value + (cameras[at + 1][i] - value) * share);
      port.zoom += (zoom - port.zoom) * now.rise; port.y += (high - port.y) * now.rise;
    }
    u.uPort.value.set(port.x, port.y, port.zoom); u.uTwin.value.set(port.other, port.y);
    u.uPixel.value = (2 * tall) / post.hdr!.height / port.zoom;
    const isJoined = turns.isThere(), ropes = isJoined ? placeTen(aspect) : [];
    if (!isJoined) { u.uHush.value = u.uSoft.value = 0; u.uStruck.value.z = 0; }
    if (now.lids >= 0.01) drawTemple();
    else { renderer.setRenderTarget(post.hdr!); renderer.clear(); }
    if (isJoined) wires.draw(renderer, post.hdr!, lookNow(), ropes, turns.ten, { time, heat: Math.min(1, state.kick * 0.3) + 1.5 * now.taken });
    if (now.dive < 1) pass(renderer, eye, post.hdr!);
    finish(1 - now.day);
  }

  // The turn of the row with the ten stones is chosen when the temple goes dark. The wall also moves with the time, so it settles while nobody can see it
  let ring: ReturnType<typeof settleTen> | undefined;
  function chooseTen(now: Moment) {
    const { x, y, z } = scene.uniforms.uWell.value as THREE.Vector3, then = momentAt(SPEAKS);
    return settleTen(look.ring, FIRST, { x, y, z: z - (then.flow - now.flow) * RISE }, (then.spin + state.drift * 0.5) * PACES[3]);
  }
  // Where each of the ten is in this picture: in his stone, large beside Krishna or on the way. The wall and the streams follow him
  function placeTen(aspect: number) {
    const u = scene.uniforms, well = u.uWell.value, spin = u.uSpins.value.w, seen = lookNow(), port = seen.port, first = ring?.turn ?? 0, isPhone = aspect < 0.8, { haste } = turns.state;
    const hub = toScreen(seen, HUB); statues.lampAt(hub.x, hub.y);
    let away = 0, side = 1;
    const ropes = tenOn(first).map((stone, avatar) => {
      const { large, gold, out, near, wakes } = poseOf(turns.ten[avatar]), slot = (stone - first) / 2, heart = avatarAt(stone, well, spin, seen.eye), { shape } = FIGURES[avatar], isLoaded = statues.isLoaded(), isRight = avatar % 2, sideNow = isRight ? 1 : -1;
      const high = (isPhone ? 0.40 : Math.min(0.90, aspect * 0.52)) * (1 - 0.24 * haste), aside = isPhone ? 0.075 : Math.min(0.47, aspect / 2 - (shape * high) / 2 - 0.02);
      const home = standsHome(stone, shape, well, spin, seen), beside = { x: ((0.5 - port.x) * aspect + sideNow * aside) / port.z, y: ((isPhone ? 0.33 : 0.49) - port.y + 0.004 * Math.sin(state.time + avatar)) / port.z, high: high / port.z, lean: 0, near: 0.8 };
      const stand = standsBetween(home, beside, isLoaded ? large : 0), back = backOf(stand, avatar), spark = wires.sparkOf(avatar);
      statues.stand(avatar, stand, out, large, Math.max(1.5 * wakes, 0.5 * gold * (1 - near)) + spark, spark);
      u.uTen.value[avatar].set(heart.x, heart.y, heart.z, gold * (1 - 0.75 * large) * (0.55 + 0.6 * spark)); u.uEmpty.value[slot] = isLoaded ? out : 0;
      if (large > away) { away = large; side = sideNow; }
      return ropeOf(seen, slot, isLoaded ? large : 0, sideNow, isPhone, back, stand.near);
    });
    u.uFirst.value = first; u.uSoft.value = away * (isPhone ? 0.7 : 2.3); u.uHush.value = 0.15 + 0.45 * away;
    u.uStruck.value.set(side * (isPhone ? 0.07 : 0.04), isPhone ? 0.765 : 0.812, wires.struck() + 0.25 * away);
    return ropes;
  }
  const lookNow = () => ({ eye: shared.uEye.value, tan: shared.uTan.value, shift: shared.uShift.value, port: scene.uniforms.uPort.value });
  function moveWires(step: number) {
    const now = momentAt(state.place), heard = momentAt(heardAt(state.place, turns.isHome()));
    if (!isForPictures) {
      turns.step(step, now.wires, now.taken, isCalm || !statues.isLoaded() || now.taken > 0 || now.settle < 0.5);
      pull(state.view, now.taken > 0 ? now.view : heard.view, step, CAMERA); // it waits for the ten as well
    }
    if (turns.isThere() || wires.struck() > 0.01) wires.move(step, lookNow(), { x: (hand.x * size.high) / size.wide, y: hand.y, isThere: performance.now() - hand.at < 900 }, turns.ten);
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
    const turned = step * (0.12 + Math.min(speed * 18, 1.6) + state.kick), { lock, day, leaves } = momentAt(state.place); // the wheel answers the scroll and the hand
    state.turn += turned; state.drift += turned * (1 - lock); state.risen += step * 0.05 * (1 - lock);
    state.kick *= Math.exp(-step * 1.3);
    moveWires(step);
    if (day > 0) garden?.move(step, leaves, state.time);
    draw();
    onPlace?.(heardAt(state.place, turns.isHome()));
    const lines = lit() < 1 || isQuiet ? state.mostLines : pace(step * 1000);
    if (lines === 0) return onTooSlow?.();
    if (lines !== state.mostLines) { state.mostLines = lines; resize(); draw(); }
  }

  function wake() {
    if (request) return;
    last = performance.now();
    request = requestAnimationFrame(onFrame);
  }

  // A hand over the screen moves the wires, and at the end the boughs of the trees. A touch pushes the chakra
  function onHand(event: PointerEvent | TouchEvent) {
    const at = "touches" in event ? event.touches[0] : event;
    const x = at.clientX / size.high, y = 1 - at.clientY / size.high, passed = (event.timeStamp - hand.at) / 1000, isMoving = passed < 0.2 && passed > 0, { wires: joined, trees } = momentAt(state.place);
    if (joined > 0) moved = performance.now();
    if (trees > 0) garden?.blow(at.clientX / size.wide, y, isMoving ? (x - hand.x) / passed : 0, isMoving ? (y - hand.y) / passed : 0);
    Object.assign(hand, { x, y, at: event.timeStamp });
  }
  function onTouch(event: Event) {
    if (event.target instanceof Element && event.target.closest("button, a")) return;
    moved = performance.now(); state.kick = Math.min(4, state.kick + 2.5);
    const now = momentAt(state.place);
    if (turns.isThere()) wires.pluck(); // nobody can touch what is not there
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
  for (const material of [temple.air, soft, scene, eye, statues.pack, post.down, post.up, post.final, post.aa, post.up2]) waiting.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  await Promise.all([renderer.compileAsync(waiting, noCamera), renderer.compileAsync(wires.scene, wires.camera)]);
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
  for (const place of isForPictures ? [] : [0, 64, 138, 276, 480, 866, 972, 1042, 1212, LONG].map((vh) => vh / LONG)) {
    if (signal.aborted) giveUp("The page does not want the film any more.");
    state.place = place;
    turns.set(momentAt(place).wires, momentAt(place).taken);
    moveWires(0);
    draw();
    if (place === 1 && isBlack()) giveUp("This graphics card draws only black.");
    await new Promise((done) => setTimeout(done, 30)); // the page stays awake
  }
  goTo(position());
  function startHere() { const { wires: comes, taken, view } = momentAt(state.place); turns.set(comes, taken); state.view.value = view; }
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
  // The pictures of the ten come first. Each waits until the page rests, but not for ever
  const rests = async () => { for (let i = 0; i < 12 && performance.now() - moved < 250 && !isForPictures; i++) await new Promise((done) => setTimeout(done, 100)); };
  const planted = statues.load(renderer, signal, rests).catch((error) => console.error("The ten could not be loaded.", error)).then(plantGarden).catch((error) => console.error("The trees could not be drawn.", error));
  if (isForPictures) await planted;

  return {
    state, draw, resize, wake, wires, turns, moveWires, hand, moveGarden: (seconds: number) => garden?.move(seconds, 1, (state.time += seconds)),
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
