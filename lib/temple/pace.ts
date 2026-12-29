// How many lines we draw. A slow graphics card gets fewer. But a phone or a laptop that saves its battery shows only 30 pictures
// in a second, however little there is to draw. Then fewer lines help nothing, and it gets its sharp picture back.
// The answer 0 means: this card is too slow for the film, show the still pictures.
export const MOST_LINES = 1440;
const FEWEST_LINES = 540, SLOW = 26, WATCHED = 45, HOPELESS = 45, LONG_ENOUGH = 1000; // milliseconds for one picture, and pictures for one decision

export function createPace(most = MOST_LINES) {
  let lines = most, sum = 0, count = 0, first = 0, steps = 0, tries = 0, isCapped = false;
  return (milliseconds: number) => {
    sum += Math.min(milliseconds, 100);
    if (++count < WATCHED && sum < LONG_ENOUGH) return lines;
    const now = sum / count;
    sum = count = 0;
    if (now <= SLOW) return lines;
    if (isCapped) return now > HOPELESS && ++tries === 3 ? 0 : lines; // a phone can still get hot and slow later
    if (steps === 0) first = now;
    if (steps === 2 && now > first * 0.92 && now < HOPELESS) { // half of the work is gone and it is not faster
      isCapped = true;
      lines = most;
    } else if (lines > FEWEST_LINES) {
      steps++;
      lines = Math.max(FEWEST_LINES, Math.round(lines * (now > 60 ? 0.6 : 0.8)));
    } else if (now > HOPELESS && ++tries === 3) return 0;
    return lines;
  };
}
