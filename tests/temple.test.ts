import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { entersPeak, FILM, momentAt, OPENING, PEAK, type Moment } from "../lib/temple/film.ts";
import { createPace, MOST_LINES } from "../lib/temple/pace.ts";
import { createCue } from "../lib/temple/sound.ts";
import { placeLetters } from "../lib/temple/title/letters.ts";

const STEP = 0.001;
const places = Array.from({ length: 1 / STEP + 1 }, (_, i) => i * STEP);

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
    for (const place of places.slice(1))
      assert.ok(Math.abs(momentAt(place)[name] - momentAt(place - STEP)[name]) < size * 0.08, `${name} at ${place}`);
  }
});

test("his eyes are open before we go through them, and never close again", () => {
  for (const place of places) if (momentAt(place).dive > 0) assert.ok(momentAt(place).lids >= 1 || momentAt(place).dive < 0.01);
  for (const place of places) if (place >= 0.065) assert.equal(momentAt(place).lids, 1);
});

test("the opening: the O lands, then his tilak lights up, then he wakes, and he looks at us before we go in", () => {
  assert.ok(OPENING.lands < OPENING.gone && OPENING.gone < OPENING.lit && OPENING.lit < OPENING.open);
  assert.equal(momentAt(0).lids, 0);
  const { lids, gaze, dive } = momentAt(OPENING.awake);
  assert.deepEqual([lids, gaze, dive], [1, 1, 0]);
});

test("the name fills a phone, takes half of a computer, and leaves room for the two lines below it", () => {
  for (const shape of [0.46, 0.56, 0.75, 1.33, 1.78, 2.4]) {
    const { x, right, y, lowest } = placeLetters(shape * 1000, 1000), share = (right - x) / (shape * 1000);
    assert.ok(x > 0 && y > 0 && lowest < 860, `at ${shape}`);
    assert.ok(Math.abs(share - (shape < 1 ? 0.9 : 0.5)) < 0.01, `its width at ${shape}: ${share}`);
  }
});

test("he dissolves only after most of the ten have returned into him", () => {
  for (const place of places) if (momentAt(place).gone > 0.01) assert.ok(momentAt(place).home > 0.8, `at ${place}`);
});

test("all ten stand around him for a while before they return", () => {
  for (const place of [0.67, 0.69, 0.71]) {
    const { comes, home, night } = momentAt(place);
    assert.ok(comes === 1 && home === 0 && night === 1, `at ${place}`);
  }
});

test("behind the ten there is no chakra, light falls only when they have come, and it reaches his face last", () => {
  for (const place of places) {
    const { heaven, wheel, comes, blessed } = momentAt(place);
    if (heaven > 0) assert.equal(wheel, 0, `at ${place}`);
    if (place < PEAK.stand && comes < 0.9) assert.equal(heaven, 0, `at ${place}`);
    if (place < PEAK.light) assert.equal(blessed, 0, `at ${place}`);
  }
});

test("the peak starts from above only, never after a jump past it or from below", () => {
  assert.ok(entersPeak(0.39, 0.41));
  assert.ok(!entersPeak(0.41, 0.42));
  assert.ok(!entersPeak(0.2, 0.9));
  assert.ok(!entersPeak(0.75, 0.69));
});

test("the film ends on the white page with the leaves", () => {
  const { dawn, plain, leaf, land, gone } = momentAt(1);
  assert.deepEqual([dawn, plain, leaf, land, gone], [1, 1, 1, 1, 1]);
});

test("the song begins once with the ten, and again only on a new way down", () => {
  const isCue = createCue();
  const go = (...way: number[]) => way.filter((place) => isCue(place, true)).length;
  assert.equal(go(0, 0.3, 0.46, 0.5, 0.42, 0.5, 0.9), 1);
  assert.equal(go(0.5, 0.05), 0);
  assert.equal(go(0.3, 0.5), 1);
});

test("a visitor who arrives at the end hears nothing", () => {
  const isCue = createCue();
  assert.equal(isCue(0.95, true), false);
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

test("every picture of the film is there", () => {
  const names = ["matsya", "kurma", "varaha", "narasimha", "vamana", "parashurama", "rama", "balarama", "krishna-avatar", "kalki"];
  const files = names.flatMap((name) => [`${name}-small.webp`, `${name}-phone.webp`, `${name}-shape.webp`, `depth-${name}.webp`, `gold-${name}.png`]);
  for (const name of [...names, "plain"]) files.push(`wall-${name}.webp`, `wall-${name}-small.webp`);
  for (const name of ["face-open", "face-closed"]) files.push(`${name}.webp`, `${name}-small.webp`);
  files.push("face-relief.webp", "cosmos-god.webp", "cosmos-god-small.webp", "cosmos.webp", "cosmos-small.webp", "iris.webp", "iris-small.webp", "krishna.webp", "krishna-shape.webp", "krishna-depth-split.png", "chakra-silver.webp", "limb-a.webp", "limb-b.webp", "brahma.mp3");
  for (let i = 1; i <= 8; i++) files.push(`film/wide-${i}.webp`, `film/phone-${i}.webp`);
  for (const file of files) assert.ok(existsSync(new URL(`../public/krishna/${file}`, import.meta.url)), file);
});
