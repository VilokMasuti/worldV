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
import { avatarAt, backOf, climbOf, FIGURES, LARGE_ROW, settleTen, standsHome, tenOn, toScreen, type Look } from "../lib/temple/niches.ts";
import { createTurns, dueAt, GILDS, JOINED, STRIKES } from "../lib/temple/turns.ts";
import { arrangeFibres, breathAt, gripAt, hangAt, HANDS, ropeOf } from "../lib/temple/web.ts";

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
  assert.equal(momentAt(280 / LONG).dusk, 1);
  const { dive, lids, gaze, day } = momentAt(1154 / LONG);
  assert.deepEqual([dive, lids, gaze, day], [0, 1, 1, 0]);
});

test("the rings stand still while he is joined with his ten", () => {
  for (const place of places.slice(1)) {
    const now = momentAt(place), before = momentAt(place - STEP);
    if (now.lock === 1 && before.lock === 1) assert.ok(now.spin - before.spin < 0.01, `a ring turns at ${place}`);
    if (speechAt(place) === "said") assert.ok(now.lock === 1 && now.wires === 1, `at ${place}`);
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

test("every avatar has half a screen for himself, and nothing else holds the visitor for longer than one", () => {
  const [[from], [to]] = FILM.wires, vh = (to - from) * LONG;
  for (let avatar = 1; avatar < 10; avatar++) assert.ok(Math.abs((dueAt(avatar) - dueAt(avatar - 1)) * vh - 50) < 1);
  assert.ok((1 - GILDS) * vh < 130 && places.filter((place) => speechAt(place) === "said").length <= 101);
  const [[waterFrom], [waterTo]] = FILM.water; assert.ok((waterTo - waterFrom) * LONG <= 100.001);
});

test("he speaks when all ten are joined with him, and not before the last one does, however fast the visitor was", () => {
  assert.deepEqual([816, 906, 986].map((vh) => speechAt(vh / LONG)), ["waits", "said", "heard"]);
  assert.deepEqual([816, 906, 986].map((vh) => speechAt(heardAt(vh / LONG, false))), ["waits", "waits", "heard"]);
  assert.deepEqual([momentAt(906 / LONG).wires, momentAt(906 / LONG).taken], [1, 0]);
});

// Plays the scene like the film does. at: where the scroll is at this second. The times say when each one strikes and when the wall is golden
function play(at: (second: number) => { comes: number; gone?: number; isFar?: boolean }, seconds: number) {
  const turns = createTurns(), strikes: number[] = []; let golden = Infinity, step = 0, jerk = 0;
  for (let second = 0; second < seconds; second += 1 / 60) {
    const before = turns.ten.map((one) => ({ ...one })), { comes, gone = 0, isFar = false } = at(second); turns.step(1 / 60, comes, gone, isFar);
    if (turns.state.gold > 0.7) golden = Math.min(golden, second);
    assert.ok(turns.ten.every(({ way }) => way <= JOINED), "somebody leaves the wall");
    turns.ten.forEach((one, i) => {
      if (before[i].way < STRIKES && one.way >= STRIKES) strikes[i] ??= second;
      step = Math.max(step, Math.abs(one.way - before[i].way)); jerk = Math.max(jerk, Math.abs(one.speed - before[i].speed));
    });
  }
  return { turns, strikes, golden, step, jerk };
}

test("slowly scrolled, one after the other joins him from the wall, and only then the wall turns golden", () => {
  const { turns, strikes, golden } = play((second) => ({ comes: Math.min(1, second / 25) }), 29);
  assert.ok(turns.isJoined() && turns.state.gold === 1);
  strikes.slice(1).forEach((strike, i) => assert.ok(strike > strikes[i]));
  assert.ok(strikes.length === 10 && strikes[9] < golden, `${strikes[9]} ${golden}`);
});

test("in a fling all of it is still seen in the same order, and it takes less than five seconds", () => {
  const { turns, strikes, golden, step } = play(() => ({ comes: 1 }), 5);
  assert.ok(turns.isJoined() && turns.state.gold === 1 && step < 0.13 && strikes[9] < golden, `${step} ${strikes[9]} ${golden}`);
  strikes.slice(1).forEach((strike, i) => assert.ok(strike - strikes[i] > 0.05));
});

test("scrolling back undoes it in the opposite order, and turning round halfway keeps his place and is no jerk", () => {
  const { turns, step } = play((second) => ({ comes: second < 5 ? 1 : 0 }), 10);
  assert.ok(!turns.isThere() && turns.state.gold === 0 && step < 0.13);
  const { turns: turned, step: way, jerk } = play((second) => ({ comes: second < 0.6 ? 0.02 : 0 }), 3);
  assert.ok(!turned.isThere() && way < 0.13 && jerk < 2.6, `${way} ${jerk}`);
});

test("wherever the visitor stops, everything comes to rest where the scroll says, forwards and backwards", () => {
  for (const from of [0, 1]) for (const [comes, way, gold] of [[0, 0, 0], [0.89, JOINED, 0], [0.95, JOINED, 1], [1, JOINED, 1]]) {
    const { turns } = play((second) => ({ comes: second < 5 ? from : comes }), 15);
    assert.ok(turns.ten.every((one) => one.way === way) && turns.state.gold === gold, `from ${from} to ${comes}: ${turns.ten.map((one) => one.way)} ${turns.state.gold}`);
  }
});

test("who is far past them finds them joined with him when he comes back", () => {
  assert.ok(play((second) => ({ comes: 1, gone: second < 2 ? 0.01 : 1, isFar: true }), 3).turns.isJoined());
  const back = play((second) => ({ comes: 1, gone: second < 6 ? 1 : 0, isFar: second < 6 }), 9).turns;
  assert.ok(back.isJoined() && back.ten.every(({ gone }) => gone === 0));
});

test("on every visit his ten stand in the same places, in the wall, all on the screen, and no stream crosses another avatar", () => {
  assert.deepEqual([...tenOn(0).map((stone) => LARGE_ROW[stone])], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const at = new Float32Array(3);
  for (const { aspect, tall, eye, wellX, zoom, y } of [
    { aspect: 16 / 9, tall: 0.47, eye: { x: 0, y: 0.10, z: 2.35 }, wellX: 1.0894, zoom: 0.754, y: 0.452 }, { aspect: 390 / 844, tall: 0.75, eye: { x: 0, y: 0.06, z: 2.15 }, wellX: 1.0249, zoom: 0.70, y: 0.492 }]) {
    const look: Look = { eye, tan: { x: tall * aspect, y: tall }, shift: (0.5 - eye.y) / (eye.z - 0.75) }; let first: number[] | undefined;
    for (const [spin, high] of [[0, -20], [3, -20.7], [11, -23], [1, 40]]) {
      const well = { x: wellX, y: 1.2, z: high }, { turn, turns, rises } = settleTen(9.6, 1.4, well, spin), settled = { ...well, z: high + rises }, stones = tenOn(turn);
      assert.ok(Math.abs(turns) <= Math.PI + 1e-9 && Math.abs(climbOf(turn + 10, settled, spin + turns) - 9.6) < 1e-6);
      const hearts = [...stones].sort((a, b) => a - b).map((stone) => toScreen(look, avatarAt(stone, settled, spin + turns, eye))).flatMap((p) => [p.x, p.y]);
      first ??= hearts; hearts.forEach((value, i) => assert.ok(Math.abs(value - first![i]) < 1e-6));
      stones.forEach((stone, avatar) => assert.equal((((LARGE_ROW[((stone % 20) + 20) % 20] + 3 * Math.floor(stone / 20)) % 10) + 10) % 10, avatar)); // the same count as in carvingAt()
      const stands = stones.map((stone, avatar) => standsHome(stone, FIGURES[avatar].shape, settled, spin + turns, look)); stands.forEach((stand, avatar) => {
        const half = (stand.high * zoom) / 2, wide = (half * FIGURES[avatar].shape) / aspect, x = 0.5 + (stand.x * zoom) / aspect, up = y + stand.y * zoom;
        assert.ok(x - wide > 0 && x + wide < 1 && up - half > 0 && up + half < 1, `${avatar} is cut at ${aspect}: ${x} ${up}`);
        const rope = ropeOf(look, backOf(stand, avatar), stand.near);
        for (let along = 0; along <= 1; along += 0.02) {
          hangAt(at, 0, along, rope, look); const p = toScreen(look, { x: at[0], y: at[1], z: at[2] });
          stands.forEach((other, i) => { if (i !== avatar) assert.ok(Math.abs(p.x - other.x) > other.high * FIGURES[i].shape * 0.45 || Math.abs(p.y - other.y) > other.high * 0.45, `the stream of ${avatar} crosses ${i} at ${aspect}`); });
        }
      });
    }
  }
});

test("every avatar has the same number of fibres on both sides, and the power that goes into him arrives before it comes out again", () => {
  for (const isSmall of [true, false]) for (let avatar = 0; avatar < 10; avatar++) {
    const own = arrangeFibres(isSmall).filter((fibre) => fibre.avatar === avatar && !fibre.isCore);
    assert.ok(own.length >= 7 && Math.abs(own.reduce((sum, { side }) => sum + side, 0)) <= 1);
  }
  for (let time = 0; time < 12; time += 0.05) {
    const { goesIn, comesOut, swells, flares } = breathAt(time, 4);
    assert.ok(!(goesIn >= 0 && comesOut >= 0) && goesIn <= 1 && comesOut <= 1);
    if (swells > 0.95) assert.ok(goesIn < 0.1);
    if (flares > 0.95) assert.ok(comesOut > 0.9 || comesOut < 0);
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

test("a visitor cannot pull a wire into his hands, and everywhere else the wires answer", () => {
  for (const [x, y] of HANDS) assert.equal(gripAt(x, y), 0);
  assert.equal(gripAt(0.8, 0.6), 1);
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
  for (let vh = 80; vh < 1084; vh += 8) {
    const way = momentAt((vh + 8) / LONG).flow - momentAt(vh / LONG).flow;
    assert.ok(way > (vh > 238 && vh < 1049 ? -1e-9 : 0.1) && way < 0.14, `at ${vh}: ${way}`);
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
