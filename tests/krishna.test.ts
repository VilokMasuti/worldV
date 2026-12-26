import assert from "node:assert/strict";
import { test } from "node:test";
import { createSpring } from "../lib/krishna/springs.ts";
import {
  createTimeline,
  createState,
  FIRST_OF_TEN,
  KRISHNA_SCENE,
  lifeOf,
  LIGHT_SCENE,
  LOTUS,
  ringOf,
  SCENES,
  TEN_SCENE,
  type State,
  WORDS_LAST,
  wordsAt,
} from "../lib/krishna/timeline.ts";
import { AVATAR_SHAPE, createLayout } from "../lib/krishna/layout.ts";
import { bellAt } from "../lib/krishna/sound.ts";
import { around, follow, glide, mostBehind, nextRest } from "../lib/krishna/scroll/scrollMath.ts";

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
    if (out > 0) assert.equal(now.krishna, 0);
  });
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(lifeOf(10).out, 0);
  for (let scene = FIRST_OF_TEN; scene < KRISHNA_SCENE; scene++) {
    timeline.time(ends[scene]);
    assert.ok(
      lifeOf(state.turn).avatar === scene - FIRST_OF_TEN &&
        lifeOf(state.turn).out === 1 &&
        lifeOf(state.turn).colour === 1,
      `scene ${scene} rests while he stands there`,
    );
  }
});

test("one light: the wheel gives its gold, the ten are made of it, and out of its lotus it only opens again when their light is in his heart", () => {
  const state = createState();
  const { timeline, ends } = createTimeline(state);
  watch(KRISHNA_SCENE, TEN_SCENE, (now) => {
    if (now.cast > 0) assert.ok(now.thrown > 0.3);
  });
  timeline.time(ends[TEN_SCENE]);
  assert.deepEqual(
    [state.forge, state.cast, state.away, state.sky, state.face, state.gaze, state.krishna],
    [LOTUS, 1, 1, 1, 0, 0, 1],
  );
  watch(TEN_SCENE, LIGHT_SCENE, (now) => {
    if (now.forge > LOTUS + 0.01) assert.ok(now.feed > 0.7);
  });
  timeline.time(ends[LIGHT_SCENE]);
  assert.deepEqual([state.wheel, state.forge, state.feed], [0.95, 1, 1]);
  assert.ok(state.loose > 0.4 && state.loose < 0.6, "they are half light and can still be known");
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((ring) => ringOf(LOTUS, ring).there > 0.99),
    [true, false, false, false, false],
  );
  assert.equal(ringOf(LOTUS, 1).there, 0);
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
  assert.equal(nextRest(shareOf(LIGHT_SCENE) + 0.01, 1, ends), 1);
  assert.equal(nextRest(1, 1, ends), 1 + shareOf(1));
  assert.ok(Math.abs(nextRest(0, -1, ends) - (shareOf(LIGHT_SCENE) - 1)) < 1e-9);
  assert.ok(Math.abs(nextRest(-0.01, 1, ends)) < 1e-9);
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
    assert.ok(seconds <= 8 && easing(0) === 0 && easing(1) === 1);
    for (let share = 0; share < 1; share += 0.01) assert.ok(easing(share + 0.01) >= easing(share) - 1e-9);
  }
});

test("the film follows the scroll at once, never the wrong way, and goes on over both ends of the circle", () => {
  const ends = [5, 30, 105];
  assert.equal(follow(0.05, 1 / 60), 0.05);
  assert.equal(follow(-0.05, 1 / 60), -0.05);
  assert.ok(follow(40, 1 / 60) < 0.1, "a hard throw still shows every one of the ten");
  assert.ok(Math.abs(around(105.1, ends) - 5.1) < 1e-9 && Math.abs(around(4.9, ends) - 104.9) < 1e-9);
  let behind = 0;
  for (let picture = 0; picture < 300; picture++) {
    // the hardest throw: two seconds of the film in every picture
    behind = mostBehind(behind + 2);
    const moved = follow(behind, 1 / 60);
    assert.ok(moved > 0);
    behind -= moved;
  }
  assert.ok(mostBehind(behind - 6.5) < 0, "and one turn of the hand is enough to turn it around");
});

test("at the end the wheel goes to the point between his great eyes, and leaves them free on its way", () => {
  const state = createState();
  const { timeline, ends } = createTimeline(state);
  for (const aspect of SHAPES)
    for (let time = ends[LIGHT_SCENE]; time < ends[SCENES - 1]; time += STEP) {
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

test("with room for the ten, everybody is on every screen, in the traditional order, and has a place of his own", () => {
  for (const aspect of SHAPES) {
    const { ten, tenHeight, wheel, krishna, heart } = createLayout(aspect, 1);
    ten.forEach((one, i) => {
      assert.ok(
        Math.abs(one.x) + tenHeight * AVATAR_SHAPE * 0.46 < aspect / 2 + 0.01,
        `${i} is cut at the side at ${aspect}`,
      );
      assert.ok(
        one.y + tenHeight * 0.48 < 1 && one.y - tenHeight * 0.48 > 0,
        `${i} is cut above or below at ${aspect}`,
      );
      ten
        .slice(i + 1)
        .forEach((other, k) =>
          assert.ok(
            Math.hypot((one.x - other.x) * 1.25, one.y - other.y) > tenHeight * 0.6,
            `${i} and ${i + 1 + k} at ${aspect}`,
          ),
        );
    });
    for (let i = 0; i < 4; i++)
      assert.ok(ten[i].x < 0 && ten[i].y < ten[i + 1].y && ten[i + 5].x > 0 && ten[i + 5].y > ten[i + 6].y);
    assert.ok(
      wheel.y + wheel.radius < 1 &&
        wheel.radius < aspect / 2 &&
        krishna.y - krishna.height * 0.422 > 0 &&
        heart > 0.3,
      `at ${aspect}`,
    );
  }
});

test("every language comes out of the dark, can be read in sharp letters, and is gone before the next one", () => {
  for (let index = 0; index < 5; index++) {
    const begins = index * WORDS_LAST;
    assert.equal(wordsAt(begins + 1e-6).index, index);
    assert.ok(wordsAt(begins + 1e-6).there < 0.001 && wordsAt(begins + WORDS_LAST - 1e-6).there < 0.001);
    const middle = wordsAt(begins + WORDS_LAST * 0.6);
    assert.deepEqual([middle.there, middle.blur], [1, 0]);
  }
});

test("each of the ten has one bell, in their order, and it is silent before and after them", () => {
  const rung: number[] = [];
  watch(-1, SCENES - 1, (state) => {
    const bell = bellAt(state.turn);
    if (bell >= 0 && bell !== rung.at(-1)) rung.push(bell);
  });
  assert.deepEqual(rung, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual([bellAt(0), bellAt(10)], [-1, -1]);
});

test("it is silent while his great eyes open", () => {
  watch(-1, 0, (state) => assert.deepEqual([state.hum, state.wheel, state.krishna], [0, 0, 0]));
});

test("a spring reaches its goal and rests there", () => {
  const spring = createSpring({ mass: 1, stiffness: 70, damping: 15 });
  for (let i = 0; i < 240; i++) spring.move(1, 1 / 60);
  assert.ok(Math.abs(spring.value - 1) < 0.001);
});
