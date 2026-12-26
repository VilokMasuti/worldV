// How the scroll moves the film. The page is a circle, and every place on it is one second of the film.
// The film follows the scroll at once. When the visitor lets go, the scroll carries itself on to the next
// picture that is made to be looked at.

// Hundredths of a screen height that the visitor scrolls for one second of the film
export const SCREEN_PER_SECOND = 9;
const FASTEST = 15; // seconds of the film in one second, for somebody who throws the page
const CALM = 0.62; // the part of the film's own time that it takes to carry itself on
const SHORTEST = 1.1;
const LONGEST = 5; // seconds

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

// How far the film moves in one picture, when it still has to catch up `behind` seconds with the scroll.
export const follow = (behind: number, seconds: number) =>
  Math.max(-FASTEST * seconds, Math.min(FASTEST * seconds, behind));
// More than this is forgotten. So the film turns around at once when the hand does, also after a hard throw.
export const mostBehind = (behind: number) => Math.max(-6, Math.min(6, behind));

// After its last second the film goes on with its first awake one, and the other way around.
export function around(time: number, ends: number[]) {
  const from = ends[0];
  const length = ends[ends.length - 1] - from;
  return from + ((((time - from) % length) + length) % length);
}
