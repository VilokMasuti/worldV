// The endless temple, moved by the scroll: the temple, his great eye, the ten and the dust are drawn on top of each other.
import * as THREE from "three";
import { createDust } from "./dust";
import { createEye, FACE } from "./eye";
import { FACE_HIGH, faceWideAt, momentAt, type Moment } from "./film";
import { createPace, MOST_LINES } from "./pace";
import { toGold, toHeights, toTexture, type Pictures } from "./pictures";
import { prepareStones } from "./stone";
import { createTemple, STATUE, SUN } from "./temple";
import { createTen, TEN } from "./ten";
import { fsMaterial, pass, Post } from "./vendor/arrow-post.js";

// Where we stand and how much we see. He is always in the middle and always large: "tall" decides how large
const LOOK = {
  wide: { eye: [0, 0.10, 2.35], tall: 0.47, well: [1.2, -0.5], god: [0.44, 0.225], low: 0.12 },
  phone: { eye: [0, 0.06, 2.15], tall: 0.75, well: [1.2, 0.4], god: [0.30, 0.31], low: 0 },
};
const RISE = 8.31; // how far the rows of stones rise while `flow` goes up by one

// The white of the next page, before the film look of the last pass is put on it
const filmLook = (x: number) => { const y = x * 1.1; return (y * (2.51 * y + 0.03)) / (y * (2.43 * y + 0.59) + 0.14); };
const PAGE = [248, 246, 241].map((c) => {
  const wanted = ((c / 255 + 0.055) / 1.055) ** 2.2;
  let low = 0, high = 12;
  for (let i = 0; i < 40; i++) { const middle = (low + high) / 2; if (filmLook(middle) < wanted) low = middle; else high = middle; }
  return low;
});
const wave = (t: number) => Math.sin(t) * 0.6 + Math.sin(t * 2.3 + 1.7) * 0.4;

const REST = 8000; // milliseconds without a scroll, then the film stands still

export type Film = Awaited<ReturnType<typeof createFilm>>;
export type Options = { isSmall: boolean; signal: AbortSignal; goal: () => number; lit: () => number; isForPictures?: boolean; onPlace?: (place: number) => void; onTooSlow?: () => void };

export async function createFilm(canvas: HTMLCanvasElement, area: HTMLElement, pictures: Pictures, { isSmall, signal, goal, lit, isForPictures = false, onPlace, onTooSlow }: Options) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: isForPictures });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = false;
  const canMixFullNumbers = renderer.getContext().getExtension("OES_texture_float_linear") !== null;
  const canDrawLight = ["EXT_color_buffer_float", "EXT_color_buffer_half_float"].map((name) => renderer.getContext().getExtension(name));
  // The page shows its pictures then
  function giveUp(why: string): never { renderer.dispose(); renderer.forceContextLoss(); throw new Error(why); }
  if (!canDrawLight.some(Boolean)) giveUp("This graphics card cannot draw into pictures with full light.");

  const stones = await prepareStones(renderer, pictures.walls, isSmall), golden = toGold(pictures.gold);
  const temple = createTemple({
    body: toTexture(pictures.body), shape: toTexture(pictures.shape), deep: toHeights(pictures.deep, canMixFullNumbers), chakra: toTexture(pictures.chakra), god: toTexture(pictures.god), cosmos: toTexture(pictures.cosmos),
    stones, golden, limbs: [pictures.limbNear, pictures.limbFar].map(toTexture), isSmall,
  });
  const { shared, scene, soft } = temple, post = new Post();
  const eye = createEye({ open: toTexture(pictures.open), closed: toTexture(pictures.closed), relief: toTexture(pictures.relief), iris: toTexture(pictures.iris), stones, golden });
  const ten = createTen({ carved: pictures.carved, shapes: pictures.shapes.map(toTexture), depths: pictures.depths.map(toTexture), isSmall });
  const dust = await createDust({ body: pictures.body, limb: pictures.limbNear, ten: pictures.carved, depths: pictures.depths, places: ten.turns, kinds: ten.kinds, him: scene.uniforms.uBody, shared, many: isSmall ? 160000 : 560000 });

  const flat = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
  const shrine = new THREE.WebGLRenderTarget(2, 2, { ...flat, depthBuffer: true, samples: isSmall ? 2 : 4 });
  const air = [0, 1].map(() => new THREE.WebGLRenderTarget(2, 2, flat));
  const noCamera = new THREE.Camera(), nothing = Object.assign(new THREE.DataTexture(new Uint8Array(4), 1, 1), { needsUpdate: true });
  scene.uniforms.uPage.value.set(...PAGE);

  const state = { place: 0, time: 0, turn: 0, frame: 0, mostLines: isSmall ? 720 : MOST_LINES };
  const size = { wide: 0, high: 0 };
  let look = LOOK.wide;

  function resize() {
    if (canvas.clientWidth === 0 || canvas.clientHeight === 0) return;
    size.wide = canvas.clientWidth; size.high = canvas.clientHeight;
    const aspect = size.wide / size.high, ratio = Math.min(devicePixelRatio, 2, (state.mostLines * Math.max(1, Math.sqrt(1.78 / aspect))) / size.high);
    const high = Math.round(size.high * ratio), wide = Math.round(size.wide * ratio);
    look = aspect < 0.8 ? LOOK.phone : LOOK.wide;
    renderer.setSize(wide, high, false);
    post.resize(wide, high);
    shrine.setSize(wide, high);
    air.forEach((target) => target.setSize(wide >> 1, high >> 1));
    shared.uTan.value.set(look.tall * aspect, look.tall);
    post.final.uniforms.uAsp.value = aspect;
    scene.uniforms.uStands.value.set(...look.god);
    eye.uniforms.uSize.value.set(aspect, high);
    dust.uniforms.uSize.value = Math.max(1.25, high / 860);
  }

  // His great eye: the pupil grows from its place in the face until it is larger than the screen
  function placeEye(dive: number, aspect: number) {
    const faceWide = faceWideAt(aspect), largest = Math.hypot(aspect, 1) * 0.56;
    const wide = faceWide * (largest / FACE.pupil / faceWide) ** dive, share = Math.min(1, dive / (aspect < 0.8 ? 0.36 : 0.32)), middle = share * share * (3 - 2 * share);
    const x = (FACE.pupilX - FACE.x) * faceWide * (1 - middle), y = FACE_HIGH + ((FACE.pupilY - FACE.y) * faceWide / FACE.shape) * (1 - middle) + 0.04 * middle, radius = FACE.pupil * wide;
    eye.uniforms.uPlace.value.set(x, y, radius, wide);
    // The temple behind it is seen through the pupil, small at first
    if (dive >= 1) return { x: 0.5, y: 0.5, zoom: 1 };
    return { x: 0.5 + x / aspect, y, zoom: Math.min(1, (radius / largest) ** 0.62) };
  }

  function draw() {
    const { time } = state, u = scene.uniforms, now = momentAt(state.place), aspect = size.wide / size.high;
    const from = look.eye, low = now.looksUp * look.low; // we never come nearer to him
    shared.uEye.value.set(...from);
    shared.uShift.value = (0.50 - from[1]) / (from[2] - STATUE.z) + low * 2 * look.tall; // the middle of him is the middle of the screen, until we look up
    u.uFloor.value = aspect < 0.8 ? -1 : 0.5 - 0.5 / (2 * look.tall * (from[2] - STATUE.z)) - 0.022 - low; // just below his feet. On a phone the ten stand there
    // The well leans so far that its far end stands exactly behind the chakra
    const [behind, row] = look.well, end = u.uTop.value;
    u.uWell.value.set(Math.PI / 2 - Math.atan2(SUN.y - from[1], from[2] - SUN.z) - Math.atan2(behind, end), behind, row - now.flow * RISE - time * 0.05);
    const breath = 1 + 0.05 * Math.sin(time * 1.05);
    shared.uPower.value = 3.6 * (0.25 + 0.75 * Math.min(now.grow, 1)) * (1 - 0.5 * now.night);
    shared.uRun.value = now.run;
    shared.uGrow.value = now.grow * breath;
    shared.uTurn.value = state.turn;
    shared.uTime.value = 16 + time;
    shared.uFrame.value = post.up2.uniforms.uFrame.value = state.frame++ % 64; // the grain of the film lives
    u.uGild.value = now.wake;
    u.uInto.value = now.into;
    u.uNight.value = now.night;
    u.uSpin.value = now.spin + state.turn * 0.5;
    u.uDawn.value = now.dawn;
    u.uLeaf.value = now.leaf;
    u.uGone.value = now.gone;
    u.uHush.value = now.hush;
    u.uWheel.value = now.wheel;
    u.uHeaven.value = now.heaven;
    u.uBlessed.value = now.blessed;
    u.uPlain.value = now.plain;
    const gust = Math.max(0, wave(time * 0.35)) ** 2;
    u.uGust.value = gust;
    u.uSway.value.set(wave(time * 0.5) * 0.04 + gust * 0.035, wave(time * 0.43 + 7) * 0.045 - gust * 0.016);

    const port = placeEye(now.dive, aspect), e = eye.uniforms, d = dust.uniforms;
    e.uTilak.value = lit();
    e.uKindle.value = now.kindle * lit() * (1 + 0.06 * Math.sin(time * 1.05)) * (aspect < 0.8 ? 1 - Math.min(1, now.dive / 0.2) : 1); // on a phone the tilak goes out before it reaches the edge
    // He sleeps until his tilak burns. Then he begins to wake up on his own
    e.uFace.value = now.face; e.uLids.value = Math.max(now.lids, 0.24 * THREE.MathUtils.smoothstep(time, 1.2, 3.4) * THREE.MathUtils.smoothstep(lit(), 0.75, 1));
    e.uGaze.value = now.gaze; e.uDive.value = now.dive; e.uTime.value = time;
    e.uSoft.value = aspect < 0.8 ? 1 : 0;
    u.uPort.value.set(port.x, port.y, port.zoom);
    u.uPixel.value = (2 * look.tall) / post.hdr!.height / port.zoom;
    d.uHome.value = now.home; d.uGone.value = now.gone; d.uLand.value = now.land; d.uDawn.value = now.dawn;
    d.uDrift.value = now.drift + (now.gone > 0 ? 0.02 * Math.sin(time * 0.3) : 0);

    if (now.lids >= 1) drawTemple(now, aspect, from, low);
    else { renderer.setRenderTarget(post.hdr!); renderer.clear(); }
    if (now.home > 0 && now.land < 1) { d.uSway.value.copy(u.uSway.value); renderer.setRenderTarget(post.hdr!); renderer.render(dust.scene, noCamera); }
    if (now.dive < 1) pass(renderer, eye, post.hdr!);
    finish(1 - now.dawn, now.heaven);
  }

  function drawTemple({ comes, home, heaven }: Moment, aspect: number, from: number[], low: number) {
    pass(renderer, temple.air, air[0]);
    const lamp = [0, ((SUN.y - from[1]) / (from[2] - SUN.z) - shared.uShift.value) / (2 * look.tall)];
    ten.update({ comes, aspect, low, sun: lamp, grow: shared.uGrow.value, home, heaven, time: state.time });
    const areTen = ten.isAny();
    if (areTen) { ten.drawShadow(renderer); ten.draw(renderer, shrine); }
    scene.uniforms.uTenth.value = areTen ? shrine.texture : nothing;
    for (const [source, target, x, y] of [[0, 1, 1.4 / air[0].width, 0], [1, 0, 0, 1.4 / air[0].height]]) {
      soft.uniforms.uT.value = air[source].texture;
      soft.uniforms.uStep.value.set(x, y);
      pass(renderer, soft, air[target]);
    }
    scene.uniforms.uAir.value = air[0].texture;
    pass(renderer, scene, post.hdr!);
  }

  // The glow, the film look, smooth edges, and up to the size of the screen
  function finish(dark: number, heaven: number) {
    post.bloom(renderer);
    const final = post.final.uniforms;
    final.uT.value = post.hdr!.texture;
    final.uBl.value = post.mips[0].texture;
    final.uTint.value.set(1 + 0.08 * dark, 1, 1 - 0.06 * dark);
    final.uHal.value = 0.5 * dark;
    final.uBloom.value = dark * (1 + 0.8 * heaven);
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
    const isLighting = lit() > 0 && lit() < 1; // the tilak lights up while the scroll stands still
    const isResting = !isLighting && Math.abs(goal() - state.place) < 0.0004, isOutOfSight = state.place > 0.999 && area.getBoundingClientRect().bottom <= 0;
    if (!isResting) moved = now;
    if (isOutOfSight || (isResting && now - moved > REST)) return; // sleeps until the next scroll and keeps the battery
    request = requestAnimationFrame(onFrame);
    if (isResting && isSmall && now - last < 30) return;
    const step = Math.min(Math.max(now - last, 0) / 1000, 0.1), before = state.place;
    last = now;
    state.place += (goal() - before) * (1 - Math.exp(-step * 4.2)); // heavy, like stone
    const speed = step ? Math.abs(state.place - before) / step : 0;
    state.time += step;
    state.turn += step * (0.12 + Math.min(speed * 14, 1.6)); // the wheel answers the scroll
    draw();
    onPlace?.(state.place);
    const lines = lit() < 1 || (isSmall && isResting) ? state.mostLines : pace(step * 1000);
    if (lines === 0) return onTooSlow?.();
    if (lines !== state.mostLines) { state.mostLines = lines; resize(); draw(); }
  }

  function wake() {
    if (request) return;
    last = performance.now();
    request = requestAnimationFrame(onFrame);
  }

  // The bar of a phone that comes and goes changes nothing here, because the canvas keeps its size
  const watcher = new ResizeObserver(() => { if (canvas.clientWidth !== size.wide || canvas.clientHeight !== size.high) { resize(); draw(); wake(); } });
  resize();
  state.place = goal();
  // The graphics card needs seconds to build the large shader. It does that beside the page, which shows a picture until then
  const waiting = new THREE.Scene();
  for (const material of [temple.air, soft, scene, eye, post.down, post.up, post.final, post.aa, post.up2]) waiting.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  await Promise.all([waiting, dust.scene, ten.scene, ten.dark].map((one) => renderer.compileAsync(one, noCamera)));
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
  for (const target of [shrine, ...air, ten.shadow, post.hdr!, post.ldr!, post.ldr2!, ...post.mips]) {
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
  for (const place of isForPictures ? [] : [0, 0.13, 0.184, 0.48, 0.69, 0.751, 0.805, 1]) {
    if (signal.aborted) giveUp("The page does not want the film any more.");
    state.place = place;
    draw();
    if (place === 1 && isBlack()) giveUp("This graphics card draws only black.");
    await new Promise((done) => setTimeout(done, 30)); // the page stays awake
  }
  state.place = goal();

  return {
    state, draw, resize, wake,
    start() {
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
