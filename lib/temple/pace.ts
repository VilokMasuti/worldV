// How many lines we draw. A slow graphics card gets fewer, and gets them back step by step when it is fast again. A phone or a
// laptop that saves its battery shows only 30 pictures in a second, however little there is to draw. Then that is its normal speed.
// The answer 0 means: this card is too slow to draw the film live. Then the recording is sharper than fewer lines would be, see recorded.ts.
export const MOST_LINES = 1440;
const FEWEST = 900, WATCHED = 45, HOPELESS = 45, LONG_ENOUGH = 1000; // milliseconds for one picture, and pictures for one decision
const SLOW = 1.55, FAST = 1.15; // compared with the normal time for one picture
const CALM = 4, MOST_RAISES = 4; // so many fast decisions before we draw more. Every new size costs a small stop, so it may not go up and down for ever

export function createPace(most = MOST_LINES) {
  const fewest = Math.min(FEWEST, most * 0.75); // a phone that cannot play the recording begins with less
  let lines = most, sum = 0, count = 0, normal = 1000 / 60, first = 0, steps = 0, tries = 0, calm = 0, raises = 0;
  return (milliseconds: number) => {
    sum += Math.min(milliseconds, 100);
    if (++count < WATCHED && sum < LONG_ENOUGH) return lines;
    const now = sum / count;
    sum = count = 0;
    if (steps === 0) first = now;
    if (steps === 2 && raises === 0 && now > first * 0.92 && now < HOPELESS) normal = Math.max(normal, now); // half of the work is gone and it is not faster
    if (now <= normal * SLOW) {
      calm = now <= normal * FAST ? calm + 1 : 0;
      if (calm >= CALM && lines < most && raises < MOST_RAISES) {
        calm = 0;
        raises++;
        lines = Math.min(most, Math.round(lines / 0.8));
      }
      return lines;
    }
    calm = 0;
    if (lines > fewest) {
      steps++;
      lines = Math.max(fewest, Math.round(lines * (now > 60 ? 0.6 : 0.8)));
    } else if (now > HOPELESS && ++tries === 3) return 0;
    return lines;
  };
}
