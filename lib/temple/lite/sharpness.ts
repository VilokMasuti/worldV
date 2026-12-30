// How sharp the phone draws the live film. When it becomes slow it first draws fewer pixels, so the movement stays smooth.
// "ratio" is how many pixels we draw for one CSS pixel.
export const MOST_SHARP = 2.5; // more is not seen on a phone, and every pixel costs time
export const LEAST_SHARP = 1.4;
const WATCHED = 30; // pictures for one decision
const TOO_SLOW = 18.5; // milliseconds for one picture. 60 pictures in a second need 16.7
const FAST = 13; // only a screen with 90 or 120 pictures in a second gets here, and then there is time left
const HOPELESS = 45, MOST_HOPELESS = 4; // so slow, so often, with the fewest pixels: the recording is better
const CALM = 6, MOST_RAISES = 4; // so many fast decisions before we draw more. Every new size costs a small stop

export function createSharpness(start: number, most = start) {
  let ratio = start, sum = 0, count = 0, calm = 0, raises = 0, hopeless = 0;
  let slowSince: { time: number; ratio: number; steps: number } | undefined; // how it was before we began to draw fewer pixels
  let normal = TOO_SLOW;

  // Gives back the ratio for the next picture, or 0 when this phone cannot draw the film live
  return (milliseconds: number) => {
    if (milliseconds > 250) return ratio; // the page was asleep, that says nothing about the phone
    sum += milliseconds;
    if (++count < WATCHED) return ratio;
    const time = sum / count;
    sum = count = 0;

    if (time <= normal) {
      slowSince = undefined;
      hopeless = 0;
      calm = time < FAST ? calm + 1 : 0;
      if (calm >= CALM && ratio < most && raises < MOST_RAISES) {
        calm = 0;
        raises++;
        ratio = Math.min(most, ratio / 0.85);
      }
      return ratio;
    }

    calm = 0;
    slowSince ??= { time, ratio, steps: 0 };
    // A phone that saves its battery only shows 30 pictures in a second. Then fewer pixels do not help, and the sharp picture comes back
    if (slowSince.steps >= 2 && time > slowSince.time * 0.93 && time < HOPELESS) {
      normal = time * 1.1;
      ratio = slowSince.ratio;
      slowSince = undefined;
      return ratio;
    }
    if (ratio > LEAST_SHARP) {
      slowSince.steps++;
      ratio = Math.max(LEAST_SHARP, ratio * 0.85);
    } else if (time > HOPELESS && ++hopeless >= MOST_HOPELESS) return 0;
    return ratio;
  };
}
