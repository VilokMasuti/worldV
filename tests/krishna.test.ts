import assert from "node:assert/strict";
import { test } from "node:test";
import { createSpring } from "../lib/krishna/springs.ts";
import {
  createTimeline,
  createState,
  FIRST_OF_TEN,
  KRISHNA_SCENE,
  lifeOf,
  ringOf,
  SCENES,
  TEN_SCENE,
  WHEEL_SCENE,
  type State,
} from "../lib/krishna/timeline.ts";
import { AVATAR_SHAPE, createLayout, FACES, isMirrored } from "../lib/krishna/layout.ts";
import { createCue } from "../lib/krishna/sound.ts";
import { around, fastestAt, glide, heave, nextRest, tighten } from "../lib/krishna/scroll/scrollMath.ts";

// From a tall phone to a very wide screen
const SHAPES = [0.46, 0.56, 0.75, 1, 1.25, 1.33, 1.6, 1.78, 2.4, 3.5];
const STEP = 0.05;
function watch(from: number, to: number, look: (state: State, time: number) => void) {
  const state = createState();
  const { timeline, ends } = createTimeline(state);
  for (let time = from < 0 ? 0 : ends[from]; time <= ends[to]; time += STEP) {
    timeline.time(time);
    look(state, time);
  }
}

test("the film is a circle: its last picture is the same as the first one, in every number", () => {
  const state = createState();
  const { timeline, ends } = createTimeline(state);
  assert.equal(ends.length, SCENES);
  timeline.time(timeline.duration()); // so all values have been read
  timeline.time(ends[0]);
  const first = { ...state };
  timeline.time(ends[SCENES - 1]);
  for (const name of Object.keys(createState()) as (keyof State)[])
    assert.ok(Math.abs(state[name] - first[name]) < 1e-6, `${name}: ${first[name]} and ${state[name]}`);
});

test("his eyes open once, and after that they never blink", () => {
  let lids = 0;
  watch(-1, 0, (state) => {
    assert.ok(state.lids >= lids);
    lids = state.lids;
  });
  watch(0, SCENES - 1, (state) => assert.equal(state.lids, 1));
});

test("the light never jumps", () => {
  const LIGHTS = [
    "face",
    "gaze",
    "wheel",
    "krishna",
    "colour",
    "burn",
    "lamp",
    "blur",
    "away",
    "sky",
    "forge",
    "loose",
    "feed",
    "drained",
    "cast",
    "opens",
    "gold",
    "near",
  ] as const;
  let before: State | undefined;
  watch(-1, SCENES - 1, (state, time) => {
    // Then the numbers of the ten may go back to their beginning
    const isHidden = state.krishna === 0 && time > 60;
    if (before && !isHidden)
      for (const light of LIGHTS)
        assert.ok(Math.abs(state[light] - before[light]) < 0.075, `${light} at ${time.toFixed(2)}`);
    before = { ...state };
  });
});

test("what goes back to its beginning cannot be seen while it does", () => {
  let before: State | undefined;
  watch(0, SCENES - 1, (state, time) => {
    if (before && Math.abs(state.turned - before.turned) > 0.9)
      assert.equal(state.wheel, 0, `the wheel turns back at ${time.toFixed(2)}`);
    if (
      before &&
      (state.loose < before.loose - 0.2 || state.cast < before.cast - 0.2 || state.turn < before.turn - 1)
    )
      assert.ok(state.krishna === 0 && state.wheel === 0 && state.drained <= 1, `at ${time.toFixed(2)}`);
    before = { ...state };
  });
});

test("the ten come alone, one after the other and in their order, and Krishna only after them", () => {
  const state = createState();
  const { timeline, ends } = createTimeline(state);
  const seen: number[] = [];
  watch(1, KRISHNA_SCENE, (now) => {
    const { avatar, out } = lifeOf(now.turn);
    if (out > 0.5 && seen.at(-1) !== avatar) seen.push(avatar);
    if (out > 0) assert.deepEqual([now.krishna, now.gold], [0, 0], "the wheel is silver behind them");
  });
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(lifeOf(10).out, 0);
  for (let scene = FIRST_OF_TEN; scene < KRISHNA_SCENE; scene++) {
    timeline.time(ends[scene]);
    assert.ok(
      lifeOf(state.turn).avatar === scene - FIRST_OF_TEN && lifeOf(state.turn).out === 1,
      `scene ${scene} rests while he stands there`,
    );
  }
});

test("one light: the wheel becomes the ten in complete darkness, and it only comes back when all of them are in his heart", () => {
  const state = createState();
  const { timeline, ends } = createTimeline(state);
  watch(KRISHNA_SCENE, TEN_SCENE, (now) => {
    if (now.cast > 0) assert.ok(now.thrown > 0.3);
  });
  timeline.time(ends[TEN_SCENE]);
  assert.deepEqual(
    [state.forge, state.sky, state.face, state.gaze, state.cast, state.opens, state.away, state.krishna],
    [0, 0, 0, 0, 1, 1, 1, 1],
  );
  assert.ok(state.loose > 0.4 && state.loose < 0.6 && state.feed === 1, "half light, and still known");
  watch(TEN_SCENE, WHEEL_SCENE, (now) => {
    if (now.forge > 0 || now.sky > 0) assert.ok(now.loose === 1 && now.drained === 1);
  });
  timeline.time(ends[WHEEL_SCENE]);
  assert.deepEqual([state.wheel, state.forge, state.sky, state.blow, state.gold], [0.95, 1, 1, 1, 1]);
});

test("the rings of the wheel come from the lotus to the blades, and strike a little over their place like metal", () => {
  for (let ring = 0; ring < 5; ring++) {
    assert.deepEqual([ringOf(0, ring).there, ringOf(1, ring).there], [0, 1]);
    assert.ok(Math.abs(ringOf(1, ring).lean) < 1e-9);
    const leans = Array.from({ length: 200 }, (_, i) => ringOf(i / 199, ring).lean * (ring % 2 ? -1 : 1));
    assert.ok(Math.min(...leans) < -0.03, `ring ${ring} has weight`);
    if (ring) assert.ok(ringOf(0.3, ring - 1).there >= ringOf(0.3, ring).there);
  }
});

test("every scroll ends on a picture that is made to be looked at, also around the end of the circle", () => {
  const { ends } = createTimeline(createState());
  const length = ends[SCENES - 1] - ends[0];
  const shareOf = (scene: number) => (ends[scene] - ends[0]) / length;
  assert.equal(nextRest(0, 1, ends), shareOf(1));
  assert.equal(nextRest(shareOf(1), 1, ends), shareOf(2));
  assert.equal(nextRest(shareOf(1) + 0.01, -1, ends), shareOf(1));
  assert.equal(nextRest(shareOf(WHEEL_SCENE) + 0.01, 1, ends), 1);
  assert.equal(nextRest(1, 1, ends), 1 + shareOf(1));
  assert.ok(Math.abs(nextRest(0, -1, ends) - (shareOf(WHEEL_SCENE) - 1)) < 1e-9);
  assert.ok(Math.abs(nextRest(-0.01, 1, ends)) < 1e-9);
});

test("the first scroll already brings the first of the ten, without a stop at the empty wheel", () => {
  const { ends, rests } = createTimeline(createState());
  const share = nextRest(0, 1, rests);
  assert.ok(Math.abs(share * (ends[SCENES - 1] - ends[0]) + ends[0] - ends[FIRST_OF_TEN]) < 1e-9);
});

test("when the hand lets go, the film goes on with the speed it already has, never turns back, and rests", () => {
  for (const [far, speed] of [
    [3.3, 0],
    [3.3, 1],
    [3.3, 15],
    [11, 2.9],
    [0.2, 9],
    [15, -2],
  ]) {
    const { seconds, easing } = glide(far, speed);
    const first = (easing(1e-4) * far) / (seconds * 1e-4);
    assert.ok(
      Math.abs(first - Math.max(0, speed)) < 0.02,
      `${far} seconds at ${speed}: begins with ${first}`,
    );
    assert.ok(seconds <= 10 && easing(0) === 0 && easing(1) === 1);
    for (let share = 0; share < 1; share += 0.01) assert.ok(easing(share + 0.01) >= easing(share) - 1e-9);
  }
});

test("the film is heavy: it starts slowly, the rope gets tight, and it goes on over both ends of the circle", () => {
  const ends = [5, 30, 105];
  const hero = { from: 50, to: 55 };
  assert.ok(Math.abs(around(105.1, ends) - 5.1) < 1e-9 && Math.abs(around(4.9, ends) - 104.9) < 1e-9);
  let behind = 0;
  let speed = 0;
  let first = 0;
  for (let picture = 0; picture < 300; picture++) {
    // the hardest throw: two seconds of the film in every picture
    behind = tighten(behind, 2);
    speed = heave(speed, behind, 0, 1 / 60, fastestAt(20, [hero]));
    first ||= speed;
    behind -= speed / 60;
    assert.ok(speed > 0 && speed <= 2.6 && behind <= 1.5);
  }
  assert.ok(first < speed / 4, "its weight has to get going first");
  assert.ok(tighten(1.4, 0.1) - 1.4 < 0.01, "a tight rope gives nearly nothing");
  assert.equal(tighten(1, -0.5), 0.5);
});

test("a scroll that carries itself on brings the film exactly to its picture, also through the slow part", () => {
  const hero = { from: 3, to: 7 };
  for (const rate of [30, 60, 165]) {
    const { seconds, easing } = glide(10, 1);
    let [time, behind, speed, share] = [0, 0, 1, 0];
    for (let clock = 1 / rate; clock < 25; clock += 1 / rate) {
      const next = easing(Math.min(1, clock / seconds));
      const scrolled = (next - share) * 10;
      share = next;
      behind += scrolled;
      speed = heave(speed, behind, scrolled * rate, 1 / rate, fastestAt(time, [hero]));
      if (time > hero.from && time < hero.to) assert.ok(speed <= 0.8 + 1e-9);
      behind -= speed / rate;
      time += speed / rate;
      assert.ok(time < 10.1, "it hardly swings over its place");
    }
    assert.ok(Math.abs(time - 10) < 0.001, `${time} at ${rate} pictures in a second`);
  }
});

test("at the end the wheel goes to the point between his great eyes, and leaves them free on its way", () => {
  const state = createState();
  const { timeline, ends } = createTimeline(state);
  for (const aspect of SHAPES)
    for (let time = ends[WHEEL_SCENE]; time < ends[SCENES - 1]; time += STEP) {
      timeline.time(time);
      if (!state.home || !state.wheel || state.forge < 0.02) continue;
      const { wheel, behind, face } = createLayout(aspect, state.away, state.home, state.near);
      const outer =
        [0.271, 0.543, 0.684, 0.874, 1].findLast((_, ring) => ringOf(state.forge, ring).there > 0.05) ?? 0;
      const width = face.width * (behind.width / face.width) ** state.near;
      const y = face.y + (behind.y - face.y) * state.near;
      assert.ok(
        width * 0.2 > wheel.radius * outer || y - wheel.y > wheel.radius * outer,
        `${time.toFixed(2)} at ${aspect}`,
      );
    }
});

test("close to him the wheel is complete, leaves his great eyes free, and Krishna stands on the screen", () => {
  for (const aspect of SHAPES) {
    const { wheel, krishna, behind } = createLayout(aspect);
    const eye = behind.width * 0.23; // from the middle of his face to one eye
    assert.ok(
      wheel.radius <= aspect / 2 && wheel.y + wheel.radius <= 1 && wheel.y - wheel.radius >= 0,
      `wheel at ${aspect}`,
    );
    assert.ok(
      krishna.y - krishna.height / 2 >= 0 && krishna.y + krishna.height / 2 <= 1,
      `Krishna at ${aspect}`,
    );
    assert.ok(
      eye > wheel.radius * 1.08 || behind.y > wheel.y + wheel.radius,
      `the wheel leaves his eyes free at ${aspect}`,
    );
  }
});

test("on a phone and a tablet both of his great eyes are whole, near and far", () => {
  const corner = 0.355; // from the middle of his face to the outer corner of an eye, in widths of the picture
  for (const aspect of [0.42, 0.46, 0.5, 0.56, 0.75, 1, 1.33]) {
    const { face, behind } = createLayout(aspect);
    assert.ok(face.width * corner < aspect / 2 && behind.width * corner < aspect / 2, `at ${aspect}`);
  }
});

test("all ten stand around him, no body covers a face, every face is on every screen and has a place of its own", () => {
  for (const aspect of SHAPES) {
    const { ten, wheel, krishna, heart } = createLayout(aspect, 1);
    const size = ten[0].height;
    // From a place in his picture to the screen
    const onScreen = (i: number, x: number, y: number) => {
      const { lean } = ten[i];
      const ownX = (x - 0.5) * AVATAR_SHAPE * size * (isMirrored(i) ? -1 : 1);
      const ownY = (y - 0.5) * size;
      return {
        x: ten[i].x + ownX * Math.cos(lean) - ownY * Math.sin(lean),
        y: ten[i].y + ownX * Math.sin(lean) + ownY * Math.cos(lean),
      };
    };
    const faces = FACES.map(([x, y], i) => onScreen(i, x, y));
    faces.forEach((face, i) => {
      assert.ok(Math.abs(face.x) + size * 0.12 < aspect / 2, `${i} is cut at the side at ${aspect}`);
      assert.ok(face.y + size * 0.12 < 1 && face.y > heart, `${i} is cut above or too low at ${aspect}`);
      faces
        .slice(i + 1)
        .forEach((other, k) =>
          assert.ok(
            Math.hypot(face.x - other.x, face.y - other.y) > size * 0.36,
            `${i} and ${i + 1 + k} at ${aspect}`,
          ),
        );
    });
    for (let i = 0; i < 4; i++)
      assert.ok(faces[i].x < 0 && faces[i].y < faces[i + 1].y && faces[i + 5].y > faces[i + 6].y);
    assert.ok(
      wheel.y + wheel.radius < 1 && wheel.radius < aspect / 2 && krishna.y - krishna.height * 0.422 > 0,
      `at ${aspect}`,
    );
  }
});

test("the song begins once when Krishna comes, and only a new round of the film plays it again", () => {
  const state = createState();
  const { timeline, ends } = createTimeline(state);
  const isCue = createCue();
  let songs = 0;
  const scroll = (from: number, to: number) => {
    const direction = Math.sign(to - from);
    for (let time = from; (to - time) * direction > 0; time += STEP * direction) {
      timeline.time(time);
      if (!isCue(state, direction, true)) continue;
      songs++;
      assert.ok(state.krishna < 0.1 && state.eyes === 0, "it begins with him");
    }
  };
  scroll(ends[0], ends[KRISHNA_SCENE]);
  assert.equal(songs, 1);
  scroll(ends[KRISHNA_SCENE], ends[KRISHNA_SCENE - 2]);
  scroll(ends[KRISHNA_SCENE - 2], ends[SCENES - 1]);
  assert.equal(songs, 1, "back and forth over his scene");
  scroll(ends[0], ends[SCENES - 1]);
  assert.equal(songs, 2, "the next round");
});

test("the wheel comes out of his tilak, and at the end its light goes back into it", () => {
  watch(1, SCENES - 1, (state) => {
    if (state.tilak > 0) assert.ok(state.home > 0.99 || state.wheel === 0, "first the wheel comes home");
  });
  watch(0, 1, (state) => assert.ok(state.wheel < 0.6 || state.tilak < 0.1));
});

test("all ten stand still around him for two seconds, also for the fastest scroll", () => {
  const state = createState();
  const { timeline, slow } = createTimeline(state);
  const { from, to } = slow[1];
  let seconds = 0;
  for (let time = from + 0.01; time < to; time += 0.01) {
    timeline.time(time);
    assert.deepEqual([state.opens, state.cast, state.loose, state.sky, state.forge], [1, 1, 0.44, 0, 0]);
    seconds += 0.01 / fastestAt(time, slow);
  }
  assert.ok(seconds >= 2, `only ${seconds}`);
});

test("a spring reaches its goal and rests there", () => {
  const spring = createSpring({ mass: 1, stiffness: 70, damping: 15 });
  for (let i = 0; i < 240; i++) spring.move(1, 1 / 60);
  assert.ok(Math.abs(spring.value - 1) < 0.001);
});
