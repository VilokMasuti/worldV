// The name "Vilok" in letters of our own. Each stroke is the way of a broad reed pen that is held at
// one angle, as in a Sanskrit manuscript. So thick and thin come by themselves.
// y goes down: 0 is the top and 100 the foot.

type Stroke = { way: string; from: number; to: number }; // the width of the pen at both ends, 1 is PEN

const PEN = 17;
const ANGLE = (34 * Math.PI) / 180;
const STEPS = 160; // small pieces of every stroke
export const WIDTH = 494;
export const LOWEST = 127; // the leg of the k goes below the foot
export const RING_WIDTH = 100; // of the O
const HOLE = { x: 306, y: 50.5 }; // the middle of the O

const LETTERS: Stroke[][] = [
  [
    { way: "M12 0 C22 34 36 70 53 97", from: 1.05, to: 0.95 },
    { way: "M53 97 C68 66 82 34 89 0", from: 0.5, to: 0.78 },
  ], // V
  [{ way: "M133 0 L133 97", from: 1, to: 1 }], // i
  [
    { way: "M180 0 L180 90", from: 1, to: 1 },
    { way: "M180 90 C194 97 214 96 235 86", from: 1, to: 0.8 },
  ], // l
  [
    {
      way: "M306 4 C275 4 256 25 256 51 C256 78 276 97 306 97 C336 97 356 77 356 50 C356 24 337 4 306 4",
      from: 1,
      to: 1,
    },
  ], // o
  [
    { way: "M398 0 L398 97", from: 1, to: 1 },
    { way: "M400 56 C420 50 440 32 449 6", from: 0.42, to: 0.95 },
    { way: "M413 49 C430 64 448 104 487 121", from: 0.8, to: 1.05 },
  ], // k
];

// Where the name stands, in pixels. On a computer it takes half of the width. On a phone it fills
// the screen, and the letters grow taller instead of wider.
export function placeLetters(width: number, height: number) {
  const isTall = height > width;
  const unit = Math.min((width * (isTall ? 0.9 : 0.5)) / WIDTH, (height * 0.4) / 100);
  const stretch = isTall ? Math.min(2.9, Math.max(1, (height * 0.43) / (100 * unit))) : 1.12;
  const x = (width - WIDTH * unit) / 2;
  const y = isTall ? height * 0.22 : height * 0.4 - 58 * unit * stretch;
  return {
    x,
    y,
    unit,
    stretch,
    foot: y + 100 * unit * stretch,
    lowest: y + LOWEST * unit * stretch,
    right: x + WIDTH * unit,
    hole: { x: x + HOLE.x * unit, y: y + HOLE.y * unit * stretch },
    isTall,
  };
}
export type LetterPlace = ReturnType<typeof placeLetters>;

export function drawLetters(ctx: CanvasRenderingContext2D, { x, y, unit, stretch }: LetterPlace) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(unit, unit);
  ctx.fillStyle = ctx.strokeStyle = "white";
  ctx.lineWidth = 1.2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.rect(-WIDTH, 0, 3 * WIDTH, 9 * WIDTH); // all tops are cut at one height
  ctx.clip();
  for (const { way, from, to } of LETTERS.flat()) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", way);
    const length = path.getTotalLength();
    const penAt = (step: number) => {
      const share = step / STEPS;
      const point = path.getPointAtLength(length * share);
      const half = (PEN * (from + (to - from) * share)) / 2;
      return { x: point.x, y: point.y * stretch, penX: Math.cos(ANGLE) * half, penY: -Math.sin(ANGLE) * half };
    };
    let last = penAt(0);
    for (let step = 1; step <= STEPS; step++) {
      const now = penAt(step);
      ctx.beginPath();
      ctx.moveTo(last.x - last.penX, last.y - last.penY);
      ctx.lineTo(last.x + last.penX, last.y + last.penY);
      ctx.lineTo(now.x + now.penX, now.y + now.penY);
      ctx.lineTo(now.x - now.penX, now.y - now.penY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      last = now;
    }
  }
  ctx.restore();
}
