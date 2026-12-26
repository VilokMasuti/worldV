// Builds the whole scene and draws one picture of it after the other. It knows nothing about the page or the
// scroll.
import * as THREE from "three";
import { nextFrame } from "./breathe";
import { createSpring } from "./springs";
import { createFace } from "./objects/face";
import { createFigures } from "./objects/figures";
import {
  createState,
  createTimeline,
  FIRST_OF_TEN,
  KRISHNA_SCENE,
  LIGHT_SCENE,
  TEN_SCENE,
  WORDS_LAST,
} from "./timeline";
import { createLens } from "./objects/lens";
import { createLayout } from "./layout";
import { around, follow, mostBehind } from "./scroll/scrollMath";
import { createSky } from "./objects/sky";
import { createSparks } from "./objects/sparks";
import { createStatues } from "./objects/statues";
import { createShared } from "./objects/surface";
import { createWheel } from "./objects/wheel";
import { createWords, type Words } from "./objects/words";

const MOST_PIXELS = 8_300_000; // a whole 4K screen
const HAND = { mass: 1, stiffness: 70, damping: 15 }; // a lamp that is carried, not a cursor
const WORDS_LEAVE = 0.6; // seconds in which the words go when somebody does not want to wait
const QUIET = 3; // seconds without anything to do before the gold on his forehead calls
const CALLS = 5.5; // seconds from one call to the next
// How much faster his eyes open for somebody who already scrolls. They never open in a hurry
const HURRIED = 1.6;

// The weight of things. They give way when the visitor pulls, and swing back once when he lets go: gold is
// heavy and its ring is stiff.
const RING = { mass: 1.7, stiffness: 62, damping: 8 };
const WHEEL = { mass: 2.4, stiffness: 46, damping: 9 };
const SKY = { mass: 2, stiffness: 20, damping: 11 };
const MOST_SPEED = 3; // seconds of the film in one second. More does not bend anything further

export type Film = Awaited<ReturnType<typeof createFilm>>;

type Options = {
  isSmallDevice: boolean;
  isStill: boolean; // the visitor asked for less motion
  words: Words[];
  leave: AbortSignal; // the visitor does not want to wait for the last words
};

// Without a graphics card the processor has to draw everything. Then it gets much less to draw.
function hasGraphicsCard() {
  const probe = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  probe?.getExtension("WEBGL_lose_context")?.loseContext();
  return probe !== null;
}

export async function createFilm(canvas: HTMLCanvasElement, options: Options) {
  const isWeak = !hasGraphicsCard();
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 1);
  const shared = createShared();
  const state = createState();
  const { timeline, ends, rests } = createTimeline(state);
  const lens = createLens(shared);
  const isSmall = options.isSmallDevice || isWeak;
  const camera = new THREE.Camera();
  let aspect = 1;
  // How sharp the picture is, and whether fewer pixels make it faster. See watchSpeed.
  const leastSharp = isWeak ? 0.3 : 0.6;
  let sharpness = isWeak ? 0.45 : Math.min(devicePixelRatio, isSmall ? 1.75 : 2);

  // Fits the picture into the page.
  function fit() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return false;
    renderer.setPixelRatio(Math.min(sharpness, Math.sqrt(MOST_PIXELS / (width * height))));
    renderer.setSize(width, height, false);
    const { drawingBufferWidth, drawingBufferHeight } = renderer.getContext();
    shared.uScreen.value.set(drawingBufferWidth, drawingBufferHeight);
    lens.resize(drawingBufferWidth, drawingBufferHeight);
    aspect = width / height;
    return true;
  }

  // The golden words, while everything below is loaded behind them.
  async function tellWords() {
    const words = await createWords(shared, options.words);
    let seconds = 0;
    let fade = 1;
    let last = performance.now();
    while (seconds < options.words.length * WORDS_LAST && fade > 0) {
      const now = await nextFrame();
      const passed = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      seconds += passed;
      if (options.leave.aborted) fade = Math.max(0, fade - passed / WORDS_LEAVE);
      if (canvas.clientWidth / canvas.clientHeight !== aspect) fit();
      const blur = words.update(seconds, aspect, fade, options.isStill);
      lens.draw(renderer, words.scene, camera, blur, 0.5);
    }
    words.dispose();
  }

  fit();
  const told = tellWords();
  const [face, wheel, figures, statues, sparks] = await Promise.all([
    createFace(shared, state, isSmall),
    createWheel(shared, state),
    createFigures(shared, state, isSmall),
    createStatues(shared, state, isSmall),
    createSparks(shared, state, isSmall),
  ]);
  const sky = await createSky(shared, state, isSmall);
  const pictures = [face, wheel, figures, statues, lens];
  const things = [face.mesh, ...sky.things, wheel.mesh, ...statues.meshes, sparks.points, ...figures.meshes];
  const bodies = statues.meshes.map((mesh) => mesh.material.uniforms.uPlace.value as THREE.Vector4);
  const scene = new THREE.Scene().add(...things);

  // Where the film is.
  let time = 0;
  let speed = 0;
  let behind = 0; // seconds of the film that it still has to catch up with the scroll
  let rush = 0; // how far the visitor has scrolled in all. The streams of light run on with it
  let rested = 0;
  let hasMoved = false;
  let slowFrames = 0;
  let pace = 0;
  let lowered: { pace: number; sharpness: number } | undefined;
  let helps = true;
  // The hand of the visitor.
  let hand: { x: number; y: number } | undefined;
  let isPressed = false;
  const lampX = createSpring(HAND);
  const lampY = createSpring(HAND, 0.62);
  const flame = createSpring({ mass: 1, stiffness: 90, damping: 13 }, 1);
  const calls = createSpring({ mass: 1, stiffness: 60, damping: 15 });
  const ring = createSpring(RING);
  const push = createSpring(WHEEL);
  const pull = createSpring(SKY);

  function resize() {
    if (fit()) draw(0, 0);
  }

  // Puts everything into its place and gives back where his eyes are. `speed` is how many seconds of the film
  // go by in one second.
  function arrange(seconds: number, speed: number) {
    const now = shared.uTime.value;
    const layout = createLayout(aspect, state.away, state.home, state.near);
    const bends = Math.max(-1, Math.min(1, speed / MOST_SPEED));
    // Without a hand the lamp wanders slowly by itself.
    const goal = hand ?? {
      x: Math.min(0.42, aspect * 0.3) * Math.sin(now * 0.31 - 0.6),
      y: 0.58 + 0.1 * Math.sin(now * 0.23),
    };
    const strength =
      flame.move(isPressed ? 1.9 : 1, seconds) * (0.96 + 0.04 * Math.sin(now * 5.1) * Math.sin(now * 2.3));
    shared.uDark.value = state.dark;
    shared.uLamp.value.set(lampX.move(goal.x, seconds), lampY.move(goal.y, seconds), state.lamp * strength);
    const since = (rested - QUIET) % CALLS;
    const call = hasMoved || rested < QUIET ? 0 : Math.sin(Math.PI * Math.min(1, since / 2.4)) ** 2;
    const eyes = face.update(aspect, seconds, calls.move(call, seconds));
    const crowd = figures.update(layout);
    wheel.update(layout, seconds, push.move(bends * 0.42, seconds), crowd);
    statues.update(layout, ring.move(bends * 0.1, seconds));
    sparks.update(layout, bodies, aspect, rush);
    sky.update(pull.move(bends * 0.05, seconds));
    return eyes;
  }

  function draw(seconds: number, speed: number) {
    const eyes = arrange(seconds, speed);
    lens.draw(renderer, scene, camera, state.blur, eyes);
  }

  // A slow device draws fewer pixels, so the movement stays smooth. A phone that saves its battery only draws
  // 30 pictures in a second, and that is not slow.
  function watchSpeed(seconds: number) {
    slowFrames = seconds > (isSmall ? 0.036 : 0.022) ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    pace += (seconds - pace) * 0.1;
    // It helped, so the next heavy scene may ask again
    if (lowered && pace < lowered.pace * 0.92) lowered = undefined;
    if (slowFrames < 30 || sharpness <= leastSharp || !helps) return;
    slowFrames = 0;
    // Some screens only show 30 pictures in a second. Then fewer pixels do not help, and the sharp picture
    // comes back.
    if (lowered && pace > lowered.pace * 0.92) [sharpness, helps] = [lowered.sharpness, false];
    else {
      lowered = { pace, sharpness };
      sharpness = Math.max(leastSharp, renderer.getPixelRatio() * 0.8);
    }
    resize();
  }

  // Shows a second of the film at once. For a page that is opened further down, and for visitors who asked
  // for no motion.
  function showAt(second: number) {
    time = Math.min(timeline.duration(), Math.max(0, second));
    timeline.time(time);
    draw(0, 0);
  }

  // The graphics card prepares a thing when it is drawn for the first time, and that takes a moment. Here it
  // happens piece by piece behind the words, where nobody can see it.
  async function warmUp() {
    await lens.compile(renderer, scene, camera);
    const values = things.flatMap(({ material }) =>
      Object.values((material as THREE.ShaderMaterial).uniforms).map(({ value }) => value),
    );
    for (const value of new Set(values))
      if (value instanceof THREE.Texture) {
        await nextFrame();
        renderer.initTexture(value);
      }
    const [awake, ten, krishna] = [0, FIRST_OF_TEN, KRISHNA_SCENE].map((scene) => ends[scene]);
    for (const second of [awake, ten, krishna, ends[TEN_SCENE] - 4, ends[LIGHT_SCENE], 0]) {
      await nextFrame();
      timeline.time(second);
      arrange(0, 0);
      lens.expose(renderer, scene, camera);
    }
  }

  await warmUp();
  await told;

  return {
    ends,
    rests,
    resize,
    showAt,
    state,
    isAwake: () => time >= ends[0],
    get time() {
      return time;
    },
    // Seconds of the film in one second.
    get speed() {
      return speed;
    },
    get behind() {
      return behind;
    },
    catchUp() {
      behind = 0;
    },
    // One picture. `scrolled` is how many seconds of the film the visitor has scrolled since the last one.
    frame(passed: number, scrolled: number, isHurried: boolean) {
      const seconds = Math.min(0.05, passed);
      const isOpening = time < ends[0];
      let moved = 0; // seconds of the film in this picture
      if (passed > 0 && passed < 0.2) watchSpeed(passed);
      shared.uTime.value += seconds;
      // In the beginning his eyes open by themselves. From then on the scroll holds the film in its hand.
      if (isOpening) time = Math.min(ends[0], time + seconds * (isHurried ? HURRIED : 1));
      else {
        behind = mostBehind(behind + scrolled);
        moved = follow(behind, seconds);
        behind -= moved;
        time = around(time + moved, ends);
      }
      rush += moved * 0.8;
      rested = isOpening || moved ? 0 : rested + seconds;
      hasMoved ||= moved !== 0;
      timeline.time(time);
      speed = seconds ? moved / seconds : 0;
      draw(seconds, speed);
    },
    // Where the hand of the visitor is: x from the middle, y from the bottom, in screen heights.
    pointAt(place: { x: number; y: number }) {
      hand = place;
    },
    press(isDown: boolean) {
      isPressed = isDown;
    },
    letGo() {
      hand = undefined;
      isPressed = false;
    },
    dispose() {
      timeline.kill();
      pictures.forEach((part) => part.dispose());
      things.forEach(({ geometry, material }) => {
        geometry.dispose();
        (material as THREE.Material).dispose();
      });
      renderer.dispose();
    },
  };
}
