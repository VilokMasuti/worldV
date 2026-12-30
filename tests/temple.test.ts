import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { FILM, heardAt, LONG, momentAt, OPENING, openingAt, partAt, SONG, speechAt, WEIGHT, WHITE, type Moment } from "../lib/temple/film.ts";
import { frameAt, mixAt, piecesFor, settle } from "../lib/temple/recorded.ts";
import { createPace, MOST_LINES } from "../lib/temple/pace.ts";
import { createSharpness, LEAST_SHARP } from "../lib/temple/lite/sharpness.ts";
import { dampingRatio, pull } from "../lib/temple/spring.ts";
import { placeLetters } from "../lib/temple/title/letters.ts";
import { createFall } from "../lib/temple/garden/fall.ts";
import { placeGarden, toFace, toWorld } from "../lib/temple/garden/place.ts";
import { avatarAt, climbOf, LARGE_ROW, onWall, placeOf, settleTen, tenOn, toScreen, type Look } from "../lib/temple/niches.ts";
import { asideAt, cameraAt, chakraAt, chooseRing, createStory, lampAt, lightAt, riseAt, TOLD, wheelAt } from "../lib/temple/darshan.ts";

const STEP = 1 / LONG; // one hundredth of a screen
const places = Array.from({ length: LONG + 1 }, (_, i) => i / LONG);

test("every track goes forward and stays inside the film", () => {
  for (const [name, track] of Object.entries(FILM))
    track.forEach(([place], i) => {
      assert.ok(place >= 0 && place <= 1, name);
      if (i > 0) assert.ok(place > track[i - 1][0], name);
    });
});

test("nothing jumps", () => {
  for (const name of Object.keys(FILM) as (keyof Moment)[]) {
    const values = FILM[name].map(([, value]) => value), size = Math.max(...values) - Math.min(...values);
    for (const place of places.slice(1)) assert.ok(Math.abs(momentAt(place)[name] - momentAt(place - STEP)[name]) < size * 0.13, `${name} at ${place}`);
  }
});

test("his eyes are open whenever we go through one of them, on the way in and on the way out", () => {
  for (const place of places) if (momentAt(place).dive > 0.01) assert.ok(momentAt(place).lids >= 1, `at ${place}`);
});

test("the opening follows the scroll both ways: we go through the O, his tilak lights up behind it, and only then he wakes", () => {
  assert.deepEqual(openingAt(-OPENING.long), { left: 0, lit: 0 });
  assert.deepEqual(openingAt(0), { left: OPENING.lit, lit: 1 });
  assert.ok(openingAt(OPENING.waits).left < OPENING.lands && openingAt(OPENING.waits).lit === 0);
  let before = openingAt(-OPENING.long);
  for (let i = 1; i <= 100; i++) {
    const now = openingAt((i / 100 - 1) * OPENING.long);
    assert.ok(now.left > before.left && now.lit >= before.lit && now.left - before.left < 0.06);
    before = now;
  }
  assert.equal(momentAt(0).lids, 0);
  const { lids, gaze, dive } = momentAt(50 / LONG);
  assert.deepEqual([lids, gaze, dive], [1, 1, 0]);
});

test("the name fills a phone and stands wide on a computer, always as a whole and inside the screen", () => {
  for (const shape of [0.46, 0.56, 0.75, 1.33, 1.78, 2.4]) {
    const { x, right, y, foot, size, middles, hole } = placeLetters(shape * 1000, 1000), share = (right - x) / (shape * 1000);
    assert.ok(x > 0 && y - 142 * size > 0 && foot < 860, `at ${shape}`);
    assert.ok(share > (shape < 1 ? 0.80 : 0.40) && share < 0.9, `its width at ${shape}: ${share}`);
    assert.ok(middles.every((middle, i) => i === 0 || middle > middles[i - 1]) && hole.x > middles[2] && hole.x < middles[4]);
  }
});

test("the temple goes dark and wakes again before we leave it, and he looks at us before he closes his eyes", () => {
  for (const place of places) if (momentAt(place).dusk > 0) assert.equal(momentAt(place).dive, 1, `at ${place}`);
  assert.equal(momentAt(192 / LONG).dusk, 1);
  const { dive, lids, gaze, day } = momentAt(1274 / LONG);
  assert.deepEqual([dive, lids, gaze, day], [0, 1, 1, 0]);
});

test("the rings stand still while he is joined with his ten", () => {
  for (const place of places.slice(1)) {
    const now = momentAt(place), before = momentAt(place - STEP);
    if (now.lock === 1 && before.lock === 1) assert.ok(now.spin - before.spin < 0.01, `a ring turns at ${place}`);
    if (speechAt(place) === "said") assert.ok(now.lock === 1 && now.ten === TOLD, `at ${place}`);
  }
});

test("his eyes are closed before the white comes, everything is white before the gold rises, it glows before the trees stand, and the leaves fall last", () => {
  for (const place of places) {
    const { day, lids, water, gold, shine, trees, bloom, leaves } = momentAt(place);
    if (day > 0.6) assert.ok(lids < 0.05, `at ${place}`);
    if (water > 0) assert.ok(day === 1 && lids === 0, `at ${place}`);
    if (gold > 0) assert.equal(water, 1, `at ${place}`);
    if (trees > 0.6) assert.ok(gold === 1 && shine > 0.6, `at ${place}`);
    if (leaves > 0) assert.ok(bloom > 0.6 && trees === 1, `at ${place}`);
  }
  const { day, water, gold, shine, back, trees, bloom, leaves, lids } = momentAt(1);
  assert.deepEqual([day, water, gold, shine, back, trees, bloom, leaves, lids], [1, 1, 1, 1, 1, 1, 1, 1, 0]);
  assert.ok(SONG.to < WHITE); // its button is gone on the white wall, so the song must be over there
  assert.equal(partAt(WHITE), "white");
});

test("every avatar has at least a third of a screen for himself, and nothing holds the visitor for longer than one screen", () => {
  const at = (story: number) => places.find((place) => momentAt(place).ten >= story)! * LONG;
  for (let avatar = 0; avatar < 10; avatar++) { const vh = at(avatar + 1) - at(avatar); assert.ok(vh > 33 && vh < 55, `${avatar}: ${vh}`); }
  assert.ok(places.filter((place) => speechAt(place) === "said").length <= 101);
  const [[waterFrom], [waterTo]] = FILM.water; assert.ok((waterTo - waterFrom) * LONG <= 100.001);
});

test("he speaks when all ten are gold, and not before, however fast the visitor was", () => {
  assert.deepEqual([936, 1026, 1106].map((vh) => speechAt(vh / LONG)), ["waits", "said", "heard"]);
  assert.deepEqual([936, 1026, 1106].map((vh) => speechAt(heardAt(vh / LONG, false))), ["waits", "waits", "heard"]);
  assert.deepEqual([momentAt(1026 / LONG).ten, momentAt(1026 / LONG).taken], [TOLD, 0]);
});

// Plays the scene like the film does. goal: where the scroll is in the story at this second
function play(goal: (second: number) => number, seconds: number) {
  const story = createStory(), seen = new Set<number>(); let told = Infinity, silent = 0, flash = 0, before = lightAt(story.state);
  for (let second = 0; second < seconds; second += 1 / 60) {
    story.step(goal(second), 1 / 60, false);
    const light = lightAt(story.state);
    if (light.lamp > 0.25) seen.add(Math.round(light.turn));
    if (story.isTold()) told = Math.min(told, second);
    if (light.value > 9 && light.lamp < 0.02 && light.glow < 0.01 && light.him < 0.01) silent += 1 / 60;
    for (const name of ["lamp", "glow", "him"] as const) flash = Math.max(flash, Math.abs(light[name] - before[name]));
    before = light;
  }
  return { story, seen: [...seen], told, silent, flash };
}

test("slowly scrolled, the ten come through the light one after the other, then it is black, and then all of them are gold", () => {
  const { story, seen, silent, flash } = play((second) => Math.min(TOLD, -1 + second / 2), 44);
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.ok(story.isTold() && silent > 0.4 && flash < 0.13, `${silent} ${flash}`);
});

test("in a fling the silence and the great light are still seen, it is over in less than eighteen seconds, and the lamp never flickers", () => {
  const { seen, told, silent, flash } = play(() => TOLD, 20);
  assert.ok(seen.length === 10 && told > 4 && told < 18 && silent > 0.4 && flash < 0.13, `${told} ${silent} ${flash}`);
  const story = createStory(), lamps: number[] = [];
  for (let i = 0; i < 540; i++) { story.step(TOLD, 1 / 60, false); if (story.state.value > 2.5 && story.state.value < 7.5) lamps.push(lightAt(story.state).lamp); }
  assert.ok(Math.max(...lamps) - Math.min(...lamps) < 0.1, `${Math.min(...lamps)} ${Math.max(...lamps)}`);
});

test("wherever the visitor stops, the story comes to rest where the scroll says, forwards and backwards", () => {
  for (const from of [-1, TOLD]) for (const goal of [-1, 0.5, 6.5, 10.5, 11.5, 13.5, TOLD]) assert.equal(play((second) => (second < 20 ? from : goal), 45).story.state.value, goal);
});

test("each of the ten comes to the same place in front of the lamp, stands upright there, and fills the screen without being cut", () => {
  for (const { aspect, tall, eye, wellX } of [{ aspect: 16 / 9, tall: 0.47, eye: { x: 0, y: 0.10, z: 2.35 }, wellX: 1.0894 }, { aspect: 390 / 844, tall: 0.75, eye: { x: 0, y: 0.06, z: 2.15 }, wellX: 1.0249 }]) {
    const look: Look = { eye, tan: { x: tall * aspect, y: tall }, shift: (0.5 - eye.y) / (eye.z - 0.75) };
    for (const [spin, high] of [[0, -20], [3, -20.7], [11, -23], [1, 40]]) {
      const well = { x: wellX, y: 1.2, z: high }, ring = chooseRing(well, spin), settled = { ...well, z: high + ring.rises }, turn = settleTen(9.6, 0.93, well, spin + 9.5 * 0.2 * Math.PI).turn;
      assert.ok(Math.abs(ring.turns) <= Math.PI + 1e-9);
      for (let avatar = 0; avatar < 10; avatar++) {
        const light = lightAt({ value: avatar + 0.5, lamp: 1 }), stone = turn + 2 * avatar, place = placeOf(stone, settled, spin + wheelAt(1, ring, light));
        assert.ok(Math.abs(place.angle - ring.place.angle) < 1e-6 && Math.abs(place.climb - ring.place.climb) < 1e-6 && light.lamp === 1, `${avatar}`);
        assert.equal((LARGE_ROW[((stone % 20) + 20) % 20] + 3 * Math.floor(stone / 20) + ring.order + 1000) % 10, avatar); // the same count as in carvingAt(), so the first is Matsya
        const { x, y, zoom } = cameraAt(aspect, 0, ring, light, look, settled);
        const [foot, head] = [-0.75, 1.1].map((up) => { const p = toScreen(look, avatarAt({ ...place, climb: place.climb + up }, settled, eye)); return { x: x + (p.x * zoom) / aspect, y: y + p.y * zoom }; });
        assert.ok(head.y - foot.y > 0.4 && Math.abs(head.x - foot.x) * aspect < 0.12 && foot.y > 0.02 && head.y < 0.98, JSON.stringify({ aspect, foot, head }));
        const { lamp, pool } = lampAt(ring, light, { lean: 0 }, 0), { inward, point } = onWall(ring.place);
        assert.ok((lamp[0] - point.x) * inward.x + (lamp[1] - point.y) * inward.y + (lamp[2] - point.z) * inward.z > 0.2 && pool[3] > 0, "the lamp hangs in front of the wall");
      }
    }
  }
});

test("while we walk past an avatar he stays whole on the screen, and our way never jumps", () => {
  for (const { aspect, tall, y, z } of [{ aspect: 16 / 9, tall: 0.47, y: 0.10, z: 2.35 }, { aspect: 390 / 844, tall: 0.75, y: 0.06, z: 2.15 }]) {
    const well = { x: 1.06, y: 1.2, z: -20 }, ring = chooseRing(well, 0), settled = { ...well, z: well.z + ring.rises }; let before: number[] | undefined;
    for (let value = 0.01; value < TOLD; value += 0.01) {
      const light = lightAt({ value, lamp: 1 }), eye = { x: asideAt(light), y, z }, look: Look = { eye, tan: { x: tall * aspect, y: tall }, shift: (0.5 - y) / (z - 0.75) }, { x, y: high, zoom } = cameraAt(aspect, 0, ring, light, look, settled);
      const now = [eye.x, zoom, ...chakraAt(light).sun]; now.forEach((one, i) => assert.ok(before === undefined || Math.abs(one - before[i]) < 0.12, `${i} at ${value}`)); before = now;
      const share = value % 1; if (value > 10 || share < 0.2 || share > 0.8) continue;
      for (const up of [-0.75, 1.1]) { const p = toScreen(look, avatarAt({ ...ring.place, climb: ring.place.climb + up }, settled, eye)), at = [x + (p.x * zoom) / aspect, high + p.y * zoom]; assert.ok(at.every((one) => one > 0.02 && one < 0.98), `${aspect} ${value} ${at}`); }
    }
  }
});

test("on its way round him the chakra passes behind and before him, and comes home", () => {
  const at = (value: number) => chakraAt(lightAt({ value, lamp: 0 })).sun, way = Array.from({ length: 101 }, (_, i) => at(13 + i / 100)[2]);
  assert.ok(Math.max(...way) > 0.85 && Math.min(...way) < 0.6);
  for (const home of [at(13), at(14), at(TOLD)]) assert.ok(Math.abs(home[0]) < 1e-9 && Math.abs(home[1] - 0.86) < 1e-9 && Math.abs(home[2] - 0.56) < 1e-9);
});

test("while the wall comes to rest its own movement is taken back, so a slow visitor finds each of the ten in front of the lamp too", () => {
  const well = { x: 1.0894, y: 1.2, z: -20 }, ring = chooseRing(well, 3, 0.4, 0.1), light = lightAt({ value: 4.5, lamp: 1 });
  assert.ok(Math.abs(0.9 + wheelAt(1, ring, light, 0.9) - (0.4 + wheelAt(1, ring, light, 0.4))) < 1e-9);
  assert.ok(Math.abs(-0.7 + riseAt(1, ring, 0.7) - (-0.1 + riseAt(1, ring, 0.1))) < 1e-9);
  assert.equal(riseAt(0, ring, 0.7), 0);
});

test("on every visit his ten stand in the same places, in the wall", () => {
  assert.deepEqual([...tenOn(0).map((stone) => LARGE_ROW[stone])], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  
  for (const { aspect, tall, eye, wellX } of [
    { aspect: 16 / 9, tall: 0.47, eye: { x: 0, y: 0.10, z: 2.35 }, wellX: 1.0894 }, { aspect: 390 / 844, tall: 0.75, eye: { x: 0, y: 0.06, z: 2.15 }, wellX: 1.0249 }]) {
    const look: Look = { eye, tan: { x: tall * aspect, y: tall }, shift: (0.5 - eye.y) / (eye.z - 0.75) }; let first: number[] | undefined;
    for (const [spin, high] of [[0, -20], [3, -20.7], [11, -23], [1, 40]]) {
      const well = { x: wellX, y: 1.2, z: high }, { turn, turns, rises } = settleTen(9.6, 1.4, well, spin), settled = { ...well, z: high + rises }, stones = tenOn(turn);
      assert.ok(Math.abs(turns) <= Math.PI + 1e-9 && Math.abs(climbOf(turn + 10, settled, spin + turns) - 9.6) < 1e-6);
      const hearts = [...stones].sort((a, b) => a - b).map((stone) => toScreen(look, avatarAt(placeOf(stone, settled, spin + turns), settled, eye))).flatMap((p) => [p.x, p.y]);
      first ??= hearts; hearts.forEach((value, i) => assert.ok(Math.abs(value - first![i]) < 1e-6));
      stones.forEach((stone, avatar) => assert.equal((((LARGE_ROW[((stone % 20) + 20) % 20] + 3 * Math.floor(stone / 20)) % 10) + 10) % 10, avatar)); // the same count as in carvingAt()
    }
  }
});

test("at the end his face is inside the screen, above the trees", () => {
  for (const aspect of [0.46, 0.75, 1.33, 1.78, 2.4]) {
    const { face, apart } = placeGarden(aspect), half = (face.wide * 9) / 32;
    assert.ok(face.y - half > 0.25 && face.y + half < 1.02 && face.wide < aspect * 1.2 && apart > 0, `at ${aspect}`);
  }
});

test("leaves come to lie on his brows and lashes, never on his nama, and a gust takes them off again", () => {
  for (const aspect of [0.46, 1.78]) {
    const place = placeGarden(aspect), fall = createFall(20, 12), back = toWorld(place, 0.3, 0.4, 40), seen = new Set<number>(); let left = 0, before = 0;
    assert.ok(Math.abs(toFace(place, back.x, back.y, 40).u - 0.3) < 1e-9 && Math.abs(toFace(place, back.x, back.y, 40).v - 0.4) < 1e-9);
    fall.plant([{ x: -place.apart, z: -place.distance, isPink: true }, { x: place.apart, z: -place.distance, isPink: false }], place);
    for (let second = 0; second < 120; second += 0.1) {
      fall.move(0.1, second);
      const lying = fall.leaves.filter(({ rest }) => rest); left += Math.max(0, before - lying.length); before = lying.length;
      for (const leaf of lying) {
        const { u, v } = toFace(place, leaf.x, leaf.y, -leaf.z); seen.add(leaf.rest!.ledge);
        assert.ok(Math.abs(u - 0.517) > 0.09 && v > 0.2 && v < 0.62, `at ${aspect}: ${u} ${v}`);
      }
      assert.ok(lying.length <= 7 && fall.leaves.every(({ x, y, tilt }) => Number.isFinite(x + y + tilt)));
    }
    assert.ok(seen.size >= 3 && left >= 1, `at ${aspect}: ${seen.size} lines, ${left} left`);
  }
});

test("the scroll is heavy but never swings over its goal, at 30 and at 144 pictures in a second", () => {
  assert.ok(dampingRatio(WEIGHT) >= 1);
  const ends = [30, 144].map((rate) => {
    const film = { value: 0.1, speed: 0 };
    for (let i = 0; i < rate * 0.4; i++) { pull(film, 0.13, 1 / rate, WEIGHT); assert.ok(film.value <= 0.13); }
    return film.value;
  });
  assert.ok(Math.abs(ends[0] - ends[1]) < 0.001, ends.join(" "));
});

test("the film is with the finger: a quarter of a second after a push most of the way is done", () => {
  const film = { value: 0.1, speed: 0 };
  for (let i = 0; i < 24; i++) pull(film, 0.14, 1 / 60, WEIGHT);
  assert.ok(film.value > 0.13, `${film.value}`);
});

test("the temple rises at the pace of the scroll, and stands still while he is joined with his ten", () => {
  for (let vh = 80; vh < 1204; vh += 8) {
    const way = momentAt((vh + 8) / LONG).flow - momentAt(vh / LONG).flow;
    assert.ok(way > (vh > 157 && vh < 1169 ? -1e-9 : 0.1) && way < 0.14, `at ${vh}: ${way}`);
  }
});

test("water holds back a fast pull, and a slow one feels nothing of it", () => {
  const { water, ...dry } = WEIGHT, share = (way: number) => {
    const [wet, free] = [{ value: 0, speed: 0 }, { value: 0, speed: 0 }];
    for (let i = 0; i < 12; i++) { pull(wet, way, 1 / 60, WEIGHT); pull(free, way, 1 / 60, dry); }
    return wet.value / free.value;
  };
  assert.ok(water > 0 && share(0.005) > 0.97 && share(0.3) < 0.85, `${share(0.005)} ${share(0.3)}`);
});

test("a slow graphics card gets fewer lines, a capped browser keeps its sharp picture", () => {
  const run = (timeOf: (lines: number) => number) => {
    const pace = createPace();
    let lines = MOST_LINES;
    for (let i = 0; i < 600 && lines > 0; i++) lines = pace(timeOf(lines));
    return lines;
  };
  assert.equal(run(() => 8), MOST_LINES);
  assert.equal(run(() => 34), MOST_LINES);
  assert.ok(run((lines) => 40 * (lines / MOST_LINES) ** 2) < MOST_LINES);
  // A screen shows every 16.7 milliseconds, so one step down can change nothing and the second one everything
  assert.ok(run((lines) => Math.ceil((30 * (lines / MOST_LINES) ** 2) / 16.7) * 16.7) < MOST_LINES);
  assert.equal(run((lines) => 180 * (lines / MOST_LINES) ** 2), 0); // it gets the recording, not a blurred picture
  assert.equal(run((lines) => 400 * (lines / MOST_LINES) ** 2), 0); // too slow even with the fewest lines
  assert.equal(run(() => 90), 0); // too slow for the film
  let calls = 0;
  assert.equal(run(() => (++calls < 300 ? 34 : 70)), 0); // capped first, and later too hot
});

test("the live film for phones draws fewer pixels before it drops pictures", () => {
  // timeOf: how long one picture takes when so many pixels are drawn for one CSS pixel
  const play = (watch: (ms: number) => number, timeOf: (ratio: number) => number, pictures: number, ratio = 2.5) => { for (let i = 0; i < pictures && ratio > 0; i++) ratio = watch(timeOf(ratio)); return ratio; };
  assert.equal(play(createSharpness(2.5), () => 16.7, 3000), 2.5, "a fast phone keeps every pixel");
  const cost = (ratio: number) => Math.max(8.3, 4.5 * ratio ** 2), slow = play(createSharpness(2.5), cost, 3000);
  assert.ok(slow < 2.5 && slow >= LEAST_SHARP && cost(slow) <= 18.5, "a slower phone gets fewer pixels until it is smooth");
  assert.equal(play(createSharpness(2.5), () => 33.3, 3000), 2.5, "a phone that only shows 30 pictures keeps its sharp picture");
  assert.equal(play(createSharpness(2.5), () => 120, 3000), 0, "a hopeless phone gets the recording");
  assert.equal(play(createSharpness(1.8, 2.5), () => 8.3, 3000, 1.8), 2.5, "a phone with time left becomes sharper");
});

test("after a short slowdown the picture becomes sharp again, one step at a time", () => {
  const pace = createPace(720);
  const seen = [720];
  for (let i = 0; i < 1500; i++) {
    const lines = pace(i < 100 ? 40 : 16.7);
    if (lines !== seen[seen.length - 1]) seen.push(lines);
  }
  assert.ok(Math.min(...seen) < 720);
  assert.equal(seen[seen.length - 1], 720);
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] / seen[i - 1] < 1.3, seen.join(" "));
});

test("the recording follows the scroll, and the video chip only gets what is missing, always after a whole picture", () => {
  const index = { from: -62, step: 2, film: 830 };
  assert.deepEqual([-1, -62 / LONG, 0, 1].map((position) => Math.round(frameAt(position, index))), [0, 0, 31, 829]);
  assert.deepEqual(piecesFor([0, 1], -1, 8, false), { from: 0, to: 1 }); // the beginning
  assert.deepEqual(piecesFor([13], 12, 8, false), { from: 13, to: 13 }); // forwards: one picture for one step
  assert.deepEqual(piecesFor([16], 15, 8, false), { from: 16, to: 16 }); // into the next group
  assert.deepEqual(piecesFor([11], 13, 8, false), { from: 8, to: 11 }); // backwards: from the whole picture on
  assert.deepEqual(piecesFor([13, 14], -1, 8, false), { from: 8, to: 14 }); // after a flush too
  assert.deepEqual(piecesFor([405], 12, 8, true), { from: 400, to: 400 }); // a fling
  for (let first = 0; first < 60; first++) for (let given = -1; given < 60; given++) {
    const { from, to } = piecesFor([first], given, 8, false);
    assert.ok(to === first && to - from < 8 && (from % 8 === 0 || from === given + 1), `${first} after ${given}`);
  }
});

test("a resting finger sees one whole picture of the recording, never two on top of each other", () => {
  assert.deepEqual([0, 0.3, 0.5, 0.7, 1].map((share) => +mixAt(share).toFixed(3)), [0, 0, 0.5, 1, 1]);
  assert.equal(settle(3, 12.5, false, 1 / 60), 12.5); // while it moves, the film is with the finger
  for (const frame of [12.1, 12.5, 12.9]) {
    let shown = frame; for (let i = 0; i < 30; i++) { const next = settle(shown, frame, true, 1 / 60); assert.ok(Math.abs(next - shown) < 0.12); shown = next; }
    assert.equal(shown, Math.round(frame));
  }
});

test("every picture of the recording is there, in groups that begin with a whole picture", () => {
  for (const name of ["tall", "wide"]) {
    const folder = new URL("../public/krishna/recorded/", import.meta.url), index = JSON.parse(readFileSync(new URL(`${name}.json`, folder), "utf8"));
    assert.equal(frameAt(1, index), index.film - 1);
    assert.ok(index.film === (LONG - index.from) / index.step + 1 && index.file % index.group === 0, "the film has another length now, so it has to be recorded again");
    for (let n = 0; n * index.file < index.sizes.length; n++) {
      const sizes: number[] = index.sizes.slice(n * index.file, (n + 1) * index.file), bytes = sizes.reduce((sum, size) => sum + size, 0);
      assert.equal(statSync(new URL(`${name}-${n}.bin`, folder)).size, bytes, `${name}-${n}`);
    }
  }
});

test("every picture of the film is there", () => {
  const names = ["matsya", "kurma", "varaha", "narasimha", "vamana", "parashurama", "rama", "balarama", "krishna-avatar", "kalki"];
  const files = names.flatMap((name) => [`gold-${name}.png`]);
  for (const name of [...names, "plain"]) files.push(`wall-${name}.webp`, `wall-${name}-small.webp`);
  for (const name of ["face-open", "face-closed"]) files.push(`${name}.webp`, `${name}-small.webp`);
  for (const name of names) files.push(`${name}-small.webp`, `${name}-phone.webp`, `${name}-shape.webp`);
  files.push("face-relief.webp", "vishwarupa.m4a", "krishna.webp", "krishna-shape.webp", "krishna-depth-split.png", "chakra-silver.webp");
  files.push(...["tree.bin.gz", "tree.json", "maple.webp", "trunk.webp", "twig.webp", "bark.webp", "bark-depth.webp", "wall-skin.webp", "wall-skin-small.webp", "wall-form.webp", "wall-form-small.webp"].map((name) => `garden/${name}`));
  for (let i = 1; i <= 8; i++) files.push(`film/wide-${i}.webp`, `film/phone-${i}.webp`);
  for (const file of files) assert.ok(existsSync(new URL(`../public/krishna/${file}`, import.meta.url)), file);
});
