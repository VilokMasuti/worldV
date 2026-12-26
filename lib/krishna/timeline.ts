import gsap from "gsap";
import { springEase } from "./springs.ts";

// The whole film. It is a circle: it begins and ends with his face looking at us, so the scroll never comes
// to an end.
//   his face, his wheel, the ten one after the other, Krishna,
// then the wheel throws off its gold and the gold becomes the ten around him, their light goes into his
// heart, out of it the wheel comes back,
//   and everything goes home into the face it came from.
// The scroll moves the time of this film directly, see scrollMath.ts. Everything here is a number at a
// second, so it is the same forwards and backwards.
// What has to live while nobody scrolls (sparks, the walking light, the weight of things) is not here, see
// createFilm.ts.

export function createState() {
  return {
    blur: 1, // the lens: 1 is far out of focus, 0 is sharp
    face: 0, // light on the great face
    lids: 0, // 0 is asleep, 1 is awake
    gaze: 0, // the gold that burns in his great eyes
    near: 0, // 0: the face alone, in front of us. 1: it stands behind everything
    lamp: 0, // the light in the visitor's hand
    // From which side the light falls on the wheel, in radians. The light travels, it is not switched on
    sweep: -2.7,
    wheel: 0, // how strong that light is
    // How much of the five rings of the wheel is there, from the lotus to the blades. 1 is all of them
    forge: 1,
    // How far the film itself has turned the wheel, in radians. The scroll holds the wheel in its hand
    turned: 0,
    spin: 0, // how fast the wheel turns by itself. 1 is its calm speed
    dark: 0, // 1: the night has swallowed everything except for eyes
    // Whose turn it is in the middle of the wheel: 0 to 1 is Matsya, 1 to 2 is Kurma, up to 10. See lifeOf
    turn: 0,
    krishna: 0, // how far he has come out of the wheel
    side: -1, // the light that walks over him, from the left (-1) to the right (1)
    colour: 0, // how far the colour has climbed, from his feet up
    eyes: 0, // his own eyes
    burn: 0, // the moment when everything shines
    away: 0, // how far we have gone back from him. 1: the ten have room around him
    sky: 0, // the stars
    thrown: 0, // the gold on its way from the wheel to the ten
    cast: 0, // how far the ten have become solid out of that gold
    ring: -0.55, // the ten turn into their places, all of them together, in radians
    feed: 0, // how far the light of the ten has come on its way into his heart
    loose: 0, // how far they have become light again: 0 not at all, 0.5 up to the waist, 1 all of them
    drained: 0, // how much of that light has gone into the heart for good
    home: 0, // how far the wheel has gone up to the point between his great eyes, where it ends
    blow: 0, // the wheel has struck into its place, and this wave runs out through everything
    hum: 0, // the low tone
  };
}
export type State = ReturnType<typeof createState>;

export const LOTUS = 0.118; // `forge` while only the innermost ring of the wheel is there, whole

// The scenes are counted from 0. The last one is the first one again.
export const FIRST_OF_TEN = 2;
export const KRISHNA_SCENE = 12;
export const TEN_SCENE = 13;
export const LIGHT_SCENE = 14;
export const SCENES = 16;

const GAP = 0.05; // seconds between two scenes, where nothing changes

// How things move.
const LIGHT = "sine.inOut";
const GOES = "power2.out";
const HEAVY = "power2.inOut";
const LANDS = springEase(0.34);

// The ten come one after the other: when the first one begins, and how long each of them has.
const FIRST = 0.4;
const EACH = 3.3;
const STANDS = 0.72; // the part of a turn after which he stands there in all his colours

// How far the wheel has turned after scenes 4, 5 and 6, in radians. SPOKE is the way from one spoke to the
// next.
const SPOKE = (2 * Math.PI) / 16;
const ROLLED = 1.6 + 20 * SPOKE + 1.3;
const THROWN = ROLLED + 9.5;
const STRUCK = THROWN + 5 * SPOKE;
const ROUND = 2 * Math.PI; // the light goes once around the wheel

export function createTimeline(state: State) {
  const timeline = gsap.timeline({ paused: true });
  const ends: number[] = []; // where every scene comes to rest
  const between: number[] = []; // two more pictures inside of the long scenes, where the scroll may rest too
  let start = 0;
  const change = (
    values: Partial<State>,
    after: number,
    seconds: number,
    ease: string | ((share: number) => number) = LIGHT,
  ) => timeline.to(state, { ...values, duration: seconds, ease }, start + after);
  // At once, while nobody can see it
  const unseen = (values: Partial<State>, after: number) => change(values, after, 0.02, "steps(1)");
  const rest = (seconds: number) => {
    ends.push(start + seconds);
    start += seconds + GAP;
  };

  // 1. Something golden in the dark, far out of focus. His eyes open first. Then they find us, and the
  // picture gets sharp.
  change({ face: 0.85 }, 0.2, 4.2);
  change({ blur: 0.62 }, 0.2, 3.4);
  change({ lids: 1 }, 1.9, 4.6, HEAVY);
  change({ gaze: 1 }, 3.4, 3.2);
  change({ blur: 0 }, 4.3, 3.4, HEAVY);
  change({ lamp: 1 }, 3.8, 3.6);
  rest(7.8);

  // 2. He goes back into the dark, but his eyes stay with us. Between them a light walks around the wheel.
  change({ face: 0.17 }, 0, 3.4);
  change({ near: 1 }, 0, 4.6, HEAVY);
  change({ gaze: 0.75 }, 1, 3);
  change({ sweep: 1.1 }, 1.6, 5.6, "power1.inOut");
  change({ wheel: 0.85 }, 1.6, 3.8);
  // It is heavy: it starts from nothing and finds its calm.
  change({ spin: 1 }, 1.6, 4.0);
  change({ turned: 1.6 }, 1.6, 7.2);
  change({ hum: 0.6 }, 1.5, 4);
  rest(8.8);

  // 3. In the middle of the wheel one of the ten comes after the other, always alone.
  change({ turn: 10 }, FIRST, 10 * EACH, "none");
  change({ turned: 1.6 + 20 * SPOKE }, FIRST, 10 * EACH, "none");
  for (let avatar = 0; avatar < 10; avatar++) ends.push(start + FIRST + (avatar + STANDS) * EACH);
  start += FIRST + 10 * EACH;

  // 4. Then Krishna, as stone. The colour climbs over him. The night swallows everything, his eyes open alone
  // in it, and then all of it burns at once.
  change({ krishna: 1 }, 0.2, 2.6);
  change({ turned: ROLLED }, 0, 10.6, GOES); // the wheel is heavy, so it rolls out slowly
  change({ side: 0.8 }, 0.2, 6.0);
  change({ hum: 1 }, 1, 4);
  change({ colour: 1 }, 2.6, 4.6, "power1.inOut");
  between.push(start + 6.5);
  change({ dark: 1 }, 6.6, 1.3);
  change({ gaze: 0.12, hum: 0 }, 6.4, 1.3);
  change({ eyes: 1 }, 7.3, 1.4, HEAVY);
  change({ dark: 0 }, 8.7, 1.1, GOES);
  change({ burn: 1, gaze: 1, hum: 1 }, 8.6, 1.5);
  change({ side: 0.35 }, 8.6, 2.4);
  rest(10.6);

  // 5. The wheel turns faster and heavier until it cannot hold its gold any longer. The blades go first. Only
  // the lotus in its middle stays, behind his head.
  // The great face goes back into the night it was made of, we go back with it, and out of the gold the ten
  // become solid around him.
  change({ turned: THROWN }, 0, 8.6, "power1.inOut");
  change({ face: 0, gaze: 0 }, 0.6, 3.2);
  change({ burn: 0.25 }, 3.4, 3.2);
  change({ hum: 0.7 }, 1.2, 4);
  change({ away: 1 }, 1.4, 6.2, HEAVY);
  change({ sky: 1 }, 1.6, 5.2);
  change({ forge: LOTUS }, 2.2, 4.2, "power1.in");
  change({ thrown: 1 }, 2.2, 6.2, "none");
  change({ cast: 1 }, 5.0, 4.0, "none");
  change({ ring: 0 }, 4.6, 4.4, LANDS);
  rest(9.1);

  // 6. From the feet up they become light, and the light goes into his heart. When it is full, the wheel
  // opens out of its lotus again,
  // ring by ring up to the blades. It turns three spokes further, strikes into its place, and the ten and all
  // stars feel the blow.
  change({ loose: 0.42 }, 0, 3.4, "power1.out");
  change({ loose: 0.56 }, 3.4, 6.0);
  change({ feed: 1 }, 0.2, 3.4, "power1.in");
  change({ turned: THROWN + 2 * SPOKE }, 0, 6.2);
  change({ burn: 0.9 }, 2.8, 1.6);
  change({ wheel: 0.95 }, 3.0, 1.8);
  change({ sweep: 1.1 + ROUND }, 2.6, 5.6, "power1.inOut");
  change({ forge: 1 }, 3.2, 3.9, "none");
  change({ turned: STRUCK }, 6.3, 2.4, springEase(0.3));
  change({ blow: 1 }, 7.2, 2.3, "power1.out");
  change({ burn: 0.35 }, 5.4, 3.4);
  change({ hum: 1 }, 3.0, 4);
  rest(9.5);

  // 7. All of them go home into him. We come back to him, the stars go back into his skin, and his great eyes
  // are there again.
  change({ loose: 1 }, 0, 3.0, "power1.inOut");
  change({ drained: 1 }, 1.4, 3.4, "power1.in");
  change({ burn: 0.8 }, 2.2, 2.2);
  change({ away: 0 }, 2.2, 4.8, HEAVY);
  change({ sky: 0 }, 2.6, 3.8);
  change({ face: 0.17, gaze: 0.8 }, 3.8, 3.2);
  change({ turned: STRUCK + 2.8 }, 1.6, 10.0);
  change({ burn: 0 }, 4.8, 2.4);
  between.push(start + 7.2);
  // Krishna goes back into the wheel. Then the wheel goes home too, from the blades to the lotus between his
  // eyes, and only his face is left.
  change({ eyes: 0 }, 7.3, 1.2);
  change({ krishna: 0 }, 7.7, 2.1);
  change({ sweep: 1.1 }, 7.6, 4.4, "power1.inOut");
  change({ spin: 0 }, 7.8, 3.6);
  change({ forge: 0 }, 8.2, 4.0, "power1.out");
  change({ home: 1 }, 9.8, 2.0, HEAVY);
  change({ near: 0 }, 9.6, 4.2, HEAVY);
  change({ face: 0.85, gaze: 1 }, 9.8, 4.0);
  change({ hum: 0 }, 6, 6);
  unseen(
    {
      turn: 0,
      colour: 0,
      side: -1,
      thrown: 0,
      cast: 0,
      ring: -0.55,
      feed: 0,
      loose: 0,
      drained: 0,
      blow: 0,
      turned: 0,
      wheel: 0,
      forge: 1,
      home: 0,
      sweep: -2.7,
    },
    12.3,
  );
  rest(13.8);

  return { timeline, ends, rests: [...ends, ...between].sort((a, b) => a - b) };
}

const soft = (from: number, to: number, value: number) => {
  const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};

// The golden words before the film: each language comes slowly out of the dark and goes back into it.
export const WORDS_LAST = 3.2; // seconds for each language
export function wordsAt(seconds: number) {
  const index = Math.floor(seconds / WORDS_LAST);
  const share = seconds / WORDS_LAST - index;
  const goes = soft(0.72, 1, share);
  return {
    index,
    there: soft(0, 0.42, share) * (1 - goes),
    blur: 0.5 * (1 - soft(0, 0.45, share) + goes), // the lens finds them, and loses them again
    side: share * 2.4 - 1.2, // the light that walks over them, from the left to the right
  };
}

// One turn in the middle of the wheel: he presses out of it as plain stone, the colour climbs over him, he
// stands, and he goes back.
// There is only one at any time, because this gives back only one.
// `side` is the light that walks over him from the left to the right. He stands still, and only the light
// makes him live.
export function lifeOf(turn: number) {
  const avatar = Math.min(9, Math.floor(turn));
  const share = turn - avatar;
  return {
    avatar,
    out: soft(0, 0.24, share) * (1 - soft(0.82, 1, share)),
    colour: soft(0.22, 0.62, share),
    side: share * 2.4 - 1.2,
  };
}

// The five rings of the wheel, from the lotus to the blades. Each comes with weight: it strikes a little over
// its place and swings back.
const strikes = springEase(0.38);
export function ringOf(forge: number, ring: number) {
  const share = Math.min(1, Math.max(0, forge * 1.9 - ring * 0.225));
  return { there: soft(0, 0.225, share), lean: (1 - strikes(share)) * 0.42 * (ring % 2 ? -1 : 1) };
}
