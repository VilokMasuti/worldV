// The film is prepared behind the opening words. Long work is cut into short pieces, or the words would stand
// still while it runs.

const MOST_WORK = 6; // milliseconds in one picture
let began = 0;

export const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

// Called again and again inside of long work: when it has worked long enough, the next picture comes first.
export async function breathe() {
  if (performance.now() - began < MOST_WORK) return;
  await nextFrame();
  began = performance.now();
}
