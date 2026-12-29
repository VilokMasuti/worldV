import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { FILM, heardAt, LONG, momentAt, OPENING, openingAt, partAt, SONG, speechAt, WEIGHT, WHITE, type Moment } from "../lib/temple/film.ts";
import { createPace, MOST_LINES } from "../lib/temple/pace.ts";
import { dampingRatio, pull } from "../lib/temple/spring.ts";
import { placeLetters } from "../lib/temple/title/letters.ts";
import { createFall } from "../lib/temple/garden/fall.ts";
import { placeGarden, toFace, toWorld } from "../lib/temple/garden/place.ts";
import { avatarAt, backOf, climbOf, FIGURES, LARGE_ROW, settleTen, standsHome, tenOn, toScreen, type Look } from "../lib/temple/niches.ts";
import { createTurns, dueAt, poseOf, STRIKES } from "../lib/temple/turns.ts";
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
  assert.equal(momentAt(330 / LONG).dusk, 1);
  const { dive, lids, gaze, day } = momentAt(970 / LONG);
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

test("he speaks when all ten are at home, and not before the last one is, however fast the visitor was", () => {
  assert.deepEqual([632, 722, 802].map((vh) => speechAt(vh / LONG)), ["waits", "said", "heard"]);
  assert.deepEqual([632, 722, 802].map((vh) => speechAt(heardAt(vh / LONG, false))), ["waits", "waits", "heard"]);
  assert.deepEqual([momentAt(722 / LONG).wires, momentAt(722 / LONG).taken], [1, 0]);
});

// Plays the scene like the film does. at: where the scroll is at this second
function play(at: (second: number) => { comes: number; gone?: number; isFar?: boolean }, seconds: number) {
  const turns = createTurns(), starts: number[] = [], strikes: number[] = [], seen = new Array(10).fill(0); let mostLarge = 0, step = 0, jerk = 0;
  for (let second = 0; second < seconds; second += 1 / 60) {
    const before = turns.ten.map((one) => ({ ...one })), { comes, gone = 0, isFar = false } = at(second); turns.step(1 / 60, comes, gone, isFar);
    turns.ten.forEach((one, i) => {
      if (before[i].way === 0 && one.way > 0) starts[i] ??= second;
      if (before[i].way < STRIKES && one.way >= STRIKES) strikes[i] ??= second;
      seen[i] = Math.max(seen[i], poseOf(one).large); step = Math.max(step, Math.abs(one.way - before[i].way)); jerk = Math.max(jerk, Math.abs(one.speed - before[i].speed));
    });
    mostLarge = Math.max(mostLarge, turns.ten.filter((one) => poseOf(one).large > 0.5).length);
  }
  return { turns, starts, strikes, seen, mostLarge, step, jerk };
}

test("slowly scrolled, one avatar after the other comes, strikes and goes home", () => {
  const { turns, starts, seen, mostLarge } = play((second) => ({ comes: Math.min(1, second / 25) }), 29);
  assert.ok(turns.isHome() && mostLarge === 1 && seen.every((large) => large > 0.98));
  starts.forEach((start, avatar) => assert.ok(Math.abs(start - dueAt(avatar) * 25) < 0.1, `${avatar}: ${start}`));
});

test("in a fling every avatar is still seen large and strikes, a quarter of a second apart, and never more than two are large", () => {
  const { turns, starts, strikes, seen, mostLarge, step } = play(() => ({ comes: 1 }), 5);
  assert.ok(turns.isHome() && mostLarge <= 2 && step < 0.13 && seen.every((large) => large > 0.95), `${mostLarge} ${step} ${seen}`);
  strikes.forEach((strike, avatar) => assert.ok(strike - starts[avatar] < 0.47, `${avatar}: ${strike - starts[avatar]}`));
  starts.slice(1).forEach((start, i) => assert.ok(start - starts[i] > 0.2 && start - starts[i] < 0.35));
});

test("scrolling back undoes it in the opposite order, and turning round halfway keeps his place and is no jerk", () => {
  const { turns, seen, mostLarge, step } = play((second) => ({ comes: second < 5 ? 1 : 0 }), 10);
  assert.ok(!turns.isThere() && mostLarge <= 2 && step < 0.13 && seen.every((large) => large > 0.95));
  const { turns: turned, step: way, jerk } = play((second) => ({ comes: second < 0.6 ? 0.02 : 0 }), 3);
  assert.ok(!turned.isThere() && way < 0.03 && jerk < 0.7, `${way} ${jerk}`);
});

test("who is far past them sees them at home at once, without a flight, and who comes back finds them there", () => {
  const { turns, seen } = play((second) => ({ comes: 1, gone: second < 2 ? 0.01 : 1, isFar: true }), 1);
  assert.ok(turns.isHome() && seen.every((large) => large === 0));
  const back = play((second) => ({ comes: 1, gone: second < 6 ? 1 : 0, isFar: second < 6 }), 9).turns;
  assert.ok(back.isHome() && back.ten.every(({ gone }) => gone === 0));
});

test("on every visit his ten stand in the same places round him, all on the screen, and no stream crosses another avatar", () => {
  assert.deepEqual([...tenOn(0).map((stone) => LARGE_ROW[stone])], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const at = new Float32Array(3);
  for (const { aspect, tall, eye, wellX, zoom, y } of [
    { aspect: 16 / 9, tall: 0.47, eye: { x: 0, y: 0.10, z: 2.35 }, wellX: 1.0894, zoom: 0.754, y: 0.452 }, { aspect: 390 / 844, tall: 0.75, eye: { x: 0, y: 0.06, z: 2.15 }, wellX: 1.0249, zoom: 0.661, y: 0.492 }]) {
    const look: Look = { eye, tan: { x: tall * aspect, y: tall }, shift: (0.5 - eye.y) / (eye.z - 0.75) }; let first: number[] | undefined;
    for (const [spin, high] of [[0, -20], [3, -20.7], [11, -23], [1, 40]]) {
      const well = { x: wellX, y: 1.2, z: high }, { turn, turns, rises } = settleTen(9.6, 1.4, well, spin), settled = { ...well, z: high + rises }, stones = tenOn(turn);
      assert.ok(Math.abs(turns) <= Math.PI + 1e-9 && Math.abs(climbOf(turn + 10, settled, spin + turns) - 9.6) < 1e-6);
      const hearts = [...stones].sort((a, b) => a - b).map((stone) => toScreen(look, avatarAt(stone, settled, spin + turns, eye))).flatMap((p) => [p.x, p.y]);
      first ??= hearts; hearts.forEach((value, i) => assert.ok(Math.abs(value - first![i]) < 1e-6));
      stones.forEach((stone, avatar) => assert.equal((((LARGE_ROW[((stone % 20) + 20) % 20] + 3 * Math.floor(stone / 20)) % 10) + 10) % 10, avatar)); // the same count as in carvingAt()
      const stands = stones.map((stone, avatar) => standsHome(stone, FIGURES[avatar].shape, settled, spin + turns, look));
      stands.forEach((stand, avatar) => {
        const half = (stand.high * zoom) / 2, wide = (half * FIGURES[avatar].shape) / aspect, x = 0.5 + (stand.x * zoom) / aspect, up = y + stand.y * zoom;
        assert.ok(x - wide > 0 && x + wide < 1 && up - half > 0 && up + half < 1, `${avatar} is cut at ${aspect}: ${x} ${up}`);
        const rope = ropeOf(look, (stones[avatar] - turn) / 2, 0, 1, aspect < 1, backOf(stand, avatar), stand.near);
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
  for (let vh = 80; vh < 902; vh += 8) {
    const way = momentAt((vh + 8) / LONG).flow - momentAt(vh / LONG).flow;
    assert.ok(way > (vh > 280 && vh < 865 ? -1e-9 : 0.1) && way < 0.14, `at ${vh}: ${way}`);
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
  assert.equal(run((lines) => 180 * (lines / MOST_LINES) ** 2), 540);
  assert.equal(run((lines) => 400 * (lines / MOST_LINES) ** 2), 0); // 56 milliseconds even with the fewest lines
  assert.equal(run(() => 90), 0); // too slow for the film
  let calls = 0;
  assert.equal(run(() => (++calls < 300 ? 34 : 70)), 0); // capped first, and later too hot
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
