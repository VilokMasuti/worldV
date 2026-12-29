// The name in royal capitals, cut like an old inscription over the gate of a temple. The outlines are the ones of Cinzel Decorative Bold (see vendor/LICENSES.txt).
// Only the five we need are here, so the name is on the screen at once and never waits for a font. Their long strokes reach under and over each other, so
// the name is one piece. y goes down, 0 is the top of the capitals, TALL their foot.
const TALL = 400, WIDE = 2169; // WIDE: from the first stroke to the last one
const ABOVE = 142, BELOW = 138; // how far the longest strokes go over the top and under the foot
const LETTERS = [
  { x: 16, middle: 231, way: "M528.6 -141.7Q542.9 -141.7 552.6 -140.6L552.6 -134.9Q517.1 -133.1 491.4 -117.7Q462.3 -100 450 -84.9Q437.7 -69.7 430.6 -60.3Q423.4 -50.9 416.6 -37.7Q405.7 -17.7 396.6 1.7L243.4 336.6Q217.1 393.1 215.4 411.4L210.3 411.4L37.1 38.3Q28.6 22.3 15.4 14Q2.3 5.7 -11.4 5.7L-16 5.7L-16 0L165.7 0L165.7 5.7L161.1 5.7Q148.6 5.7 142.6 13.4Q136.6 21.1 136.6 28Q136.6 34.9 138.9 41.7L236 277.7L354.3 1.7Q381.1 -61.7 417.1 -93.7Q470.3 -141.7 528.6 -141.7Z" }, // V
  { x: 472, middle: 590, way: "M230.3 394.3L237.7 394.3L237.7 400L64 400L64 394.3L71.4 394.3Q86.3 394.3 96.9 383.7Q107.4 373.1 108 358.3L108 23.4L53.7 25.7Q0 28 0 65.7Q0 81.1 10.6 91.7Q21.1 102.3 40 102.3Q41.7 102.3 43.4 102.3L43.4 105.7Q32 109.7 24 109.7Q-1.7 109.7 -15.4 91.4Q-25.1 78.9 -25.1 62.9Q-25.1 37.7 -5.4 21.4Q14.3 5.1 55.4 2.3Q62.9 1.7 103.4 0Q196 -3.4 237.7 -11.4L238.9 -5.7Q214.3 -1.7 204.3 10.9Q194.3 23.4 193.7 48L193.7 358.3Q194.3 373.1 204.9 383.7Q215.4 394.3 230.3 394.3Z" }, // I
  { x: 754, middle: 879, way: "M488 479.4Q547.4 479.4 584 456L588 460.6Q538.9 528.6 465.7 536Q450.3 537.7 439.1 537.7Q428 537.7 413.4 536.9Q398.9 536 372.6 529.1Q346.3 522.3 326.3 515.1Q306.3 508 280 496.3Q253.7 484.6 236.6 475.7Q219.4 466.9 195.7 454.6Q172 442.3 154.3 433.7Q136.6 425.1 120 418.9Q73.1 400 24 400L24 394.3L31.4 394.3Q46.3 394.3 56.9 384Q67.4 373.7 68 358.3L68 41.7Q67.4 26.3 56.9 16Q46.3 5.7 31.4 5.7L24 5.7L24 0L197.7 0L197.1 5.7L191.4 5.7Q169.7 5.7 158.9 23.4Q153.7 31.4 153.7 41.7L153.7 373.1Q153.7 392 161.1 399.1Q168.6 406.3 177.7 409.1Q392.6 479.4 488 479.4Z" }, // L
  { x: 1020, middle: 1286, way: "M189.7 144.6Q179.4 122.9 179.4 103.1Q179.4 83.4 184.6 66.6Q189.7 49.7 201.7 33.4Q213.7 17.1 235.4 6.3Q265.1 -9.1 306.9 -9.1Q361.7 -9.1 410.9 18.9Q475.4 55.4 500.6 120Q514.9 155.4 514.9 196Q514.9 291.4 446 349.7Q377.1 408 266.6 408Q156 408 86.6 349.7Q17.1 291.4 17.1 196.6Q17.1 125.7 57.4 73.4Q97.7 21.1 166.3 2.3L169.7 7.4Q140.6 32 125.7 79.4Q110.9 126.9 110.9 181.7Q110.9 274.3 153.7 329.1Q196.6 384 266 384Q335.4 384 378 332.3Q420.6 280.6 420.6 195.4Q420.6 144 404.9 102.6Q389.1 61.1 359.4 38.6Q329.7 16 293.1 16Q252.6 16 227.4 37.1Q192 67.4 192 114.3Q192 129.1 196 144.6Z" }, // O
  { x: 1570, middle: 1785, way: "M31.4 394.3Q46.3 394.3 56.9 383.7Q67.4 373.1 68 358.3L68 41.1Q67.4 20.6 49.1 10.3Q41.1 5.7 31.4 5.7L24 5.7L24 0L197.7 0L197.1 5.7L190.3 5.7Q175.4 5.7 164.6 16Q153.7 26.3 153.7 41.1L153.7 358.3Q153.7 373.1 164.6 383.7Q175.4 394.3 190.3 394.3L197.1 394.3L197.7 400L24 400L24 394.3ZM598.9 497.1Q557.1 518.9 522.9 518.9Q488.6 518.9 461.1 509.1Q393.1 484.6 322.3 396.6L172 211.4L307.4 32Q312 26.3 312 21.7Q312 17.1 310.3 13.7Q305.7 5.1 294.3 5.1L288.6 5.1L288.6 0L419.4 0L419.4 5.1L417.1 5.1Q378.9 5.1 354.9 32.6L243.4 165.1L398.9 358.3Q450.9 426.9 496.6 457.7Q542.3 488.6 598.3 491.4Z" }, // K
];

// The O is measured as a ring: 100 pens wide, and `stretch` times as high as it is wide
export const RING_WIDTH = 100;
const O = { x: LETTERS[3].x + 266, y: 199.5, wide: 498, high: 417 };
const PEN = O.wide / RING_WIDTH;

// Where the name stands, in pixels. It is never stretched, it only gets larger or smaller as a whole
export function placeLetters(width: number, height: number) {
  const isTall = height > width, size = Math.min((width * (isTall ? 0.88 : 0.60)) / WIDE, (height * 0.52) / (ABOVE + TALL + BELOW)); // pixels for one unit
  const wide = WIDE * size, x = (width - wide) / 2, y = height * (isTall ? 0.43 : 0.44) - (TALL * size) / 2;
  return {
    size, x, y, isTall, middles: LETTERS.map(({ middle }) => x + middle * size),
    right: x + wide, foot: y + (TALL + BELOW) * size,
    unit: PEN * size, stretch: O.high / O.wide,
    hole: { x: x + O.x * size, y: y + O.y * size },
  };
}
export type LetterPlace = ReturnType<typeof placeLetters>;

export function drawLetters(ctx: CanvasRenderingContext2D, { x, y, size }: LetterPlace) {
  ctx.fillStyle = "white";
  for (const letter of LETTERS) {
    ctx.setTransform(size, 0, 0, size, x + letter.x * size, y);
    ctx.fill(new Path2D(letter.way));
  }
  ctx.resetTransform();
}
