// How the scroll moves the film. The page is a circle, and every place on it is one second of the film.
// The visitor pulls the film like a heavy wheel on a rope. When he lets go, the scroll carries itself on to
// the next picture that is made to be looked at.

// Hundredths of a screen height that the visitor scrolls for one second of the film
export const SCREEN_PER_SECOND = 26;
const FASTEST = 2.6; // seconds of the film in one second, for somebody who throws the page
// While Krishna opens his eyes, and while all ten stand at his back, nobody can hurry him
const HERO_SPEED = 0.8;
const ROPE = 1.5; // seconds of the film that the rope can stretch. Then it is tight
const PULLS = 4; // how stiff the rope is, against the weight of the wheel
// Seconds of the film. After a smaller pull with a finger the wheel rolls back
export const LEAST_PULL = 0.3;
const CALM = 1.15; // it carries itself on a little slower than the film's own time
const SHORTEST = 1.1;
const LONGEST = 10; // seconds

// The next place of rest, in shares of the circle. It can be larger than 1 or below 0, which is the next or
// the last time around.
export function nextRest(share: number, direction: number, places: number[]) {
  const from = places[0];
  const length = places[places.length - 1] - from;
  const round = Math.floor(share);
  const inside = share - round;
  const rests = places.slice(0, -1).map((place) => (place - from) / length);
  const near = 0.0005; // who already stands on one goes to the next
  if (direction > 0) return round + (rests.find((rest) => rest > inside + near) ?? 1);
  return round + (rests.findLast((rest) => rest < inside - near) ?? rests[rests.length - 1] - 1);
}

// How the film carries itself on over `far` seconds of the film. It begins with exactly the speed that it
// already has, so nobody feels where the hand
// lets go, and it comes to rest slowly, like something heavy that rolls.
export function glide(far: number, speed: number) {
  const calm = Math.min(LONGEST, Math.max(SHORTEST, far * CALM));
  // 3 is the steepest start that never goes too far
  const seconds = speed > 0 ? Math.min(calm, (3 * far) / speed) : calm;
  const start = far > 0 ? Math.min(3, (Math.max(0, speed) * seconds) / far) : 0;
  return {
    seconds,
    easing: (share: number) => start * share * (1 - share) ** 2 + share * share * (3 - 2 * share),
  };
}

// The rope between the hand and the wheel. The tighter it is, the less a further pull does. Pulling the other
// way loosens it at once.
export function tighten(behind: number, pulled: number) {
  const isTightening = behind * pulled > 0;
  const gives = isTightening ? Math.max(0, 1 - Math.abs(behind) / ROPE) : 1;
  const longest = Math.max(ROPE, Math.abs(behind));
  return Math.max(-longest, Math.min(longest, behind + pulled * gives));
}

// The new speed of the film, in seconds of the film in one second. The rope pulls it `behind` seconds
// further, and its weight has to get going first. `wanted` is the speed of a scroll that carries itself on.
export function heave(speed: number, behind: number, wanted: number, seconds: number, fastest: number) {
  const next = speed + (PULLS * PULLS * behind + 2 * PULLS * (wanted - speed)) * seconds;
  return Math.max(-fastest, Math.min(fastest, next));
}

// It slows down softly before each of his great moments, and is free again after it.
export function fastestAt(time: number, slow: { from: number; to: number }[]) {
  const outside = Math.min(1, ...slow.map(({ from, to }) => Math.max(from - time, time - to, 0)));
  return HERO_SPEED + (FASTEST - HERO_SPEED) * outside;
}

// After its last second the film goes on with its first awake one, and the other way around.
export function around(time: number, ends: number[]) {
  const from = ends[0];
  const length = ends[ends.length - 1] - from;
  return from + ((((time - from) % length) + length) % length);
}
