// Where everything is on the screen, for every shape of screen. Measured in screen heights: x from the
// middle, y from the bottom.

import { springEase } from "./springs.ts";

const mix = (a: number, b: number, share: number) => a + (b - a) * share;
export const KRISHNA_SHAPE = 996 / 1800; // width of his picture for every unit of height
export const AVATAR_SHAPE = 400 / 640;
const HEART = 0.232; // from the middle of his picture up to his chest, in his heights
const BOTH_EYES = 1.36; // his face can be this many screens wide, and both of his eyes are still whole
const BODY = 0.022; // his body stands left of the middle of his picture

// Balarama, Krishna and Kalki look to the right in their pictures. There they would turn their backs to him
const LEFT_HANDED = [7, 8, 9];
export const isMirrored = (avatar: number) => LEFT_HANDED.includes(avatar);
// Where the face of each of the ten is in his picture, from the left and from below
export const FACES = [
  [0.54, 0.76],
  [0.54, 0.695],
  [0.58, 0.757],
  [0.53, 0.825],
  [0.41, 0.762],
  [0.62, 0.675],
  [0.5, 0.7],
  [0.6, 0.65],
  [0.6, 0.7],
  [0.47, 0.625],
];
const LANDS = springEase(0.3);
const LEANS = 0.3; // how far they open to the sides in their arch, like his own many arms

// The picture with all ten around him, drawn by hand for a computer and for a phone. Every other screen is
// made from the nearer one.
// `arch` is the place of the face of each pair, from the highest to the lowest: how far from the middle of the
// screen, and how high over his heart.
const COMPUTER = {
  heart: 0.475,
  krishna: 0.66,
  radius: 0.315,
  halo: 0.09,
  ten: 0.38,
  arch: [
    [0.095, 0.381],
    [0.281, 0.353],
    [0.46, 0.29],
    [0.615, 0.184],
    [0.705, -0.02],
  ],
  shape: 1.72,
};
const PHONE = {
  heart: 0.49,
  krishna: 0.385,
  radius: 0.142,
  halo: 0.045,
  ten: 0.162,
  arch: [
    [0.044, 0.36],
    [0.107, 0.285],
    [0.148, 0.185],
    [0.168, 0.075],
    [0.17, -0.05],
  ],
  shape: 0.462,
};

// `away` is how far we have gone back from him: 0 is close, with only him and the wheel. 1 leaves room for
// the ten.
// `home` is how far the wheel has gone on its way to the point between his great eyes, and `behindUs` is
// `near` in timeline.ts, how far they stand behind everything.
// `opens` is how far the arch of the ten behind him has opened.
export function createLayout(aspect: number, away = 0, home = 0, behindUs = 1, opens = 1) {
  const wide = Math.min(1, Math.max(0, (aspect - 0.6) / 0.9)); // 0 on a phone, 1 on a desktop
  // The wheel never covers his great eyes. On a narrow screen they are above it, on a wide one it turns
  // between them.
  const isNarrow = aspect < 0.72;
  const near = isNarrow ? aspect * 0.47 : Math.min(0.4, aspect * 0.296);
  // The wheel and his chest share this one point. His feet always stay on the screen.
  const nearHeart = Math.max(mix(0.4, 0.565, wide), near * 1.6 * (HEART + 0.5) + 0.01);

  const far = aspect >= 1.2 ? COMPUTER : PHONE;
  const size = aspect >= 1.2 ? Math.min(1, aspect / far.shape) : Math.min(1.35, aspect / far.shape);
  const heart = mix(nearHeart, far.heart, away);
  // The same share in every second looks like one calm movement
  const radius = near * ((far.radius * size) / near) ** away;
  const height = near * 1.6 * ((far.krishna * size) / (near * 1.6)) ** away;
  // The ten belong to the same room, so they come nearer together with him.
  const scale = height / (far.krishna * size);
  const tenHeight = far.ten * Math.min(1, size) * scale;
  // A wide screen gives the ten more room to the sides
  const across = Math.min(aspect >= 1.2 ? 1.2 : Infinity, aspect / far.shape) * scale;
  const up = (aspect >= 1.2 ? 1 : Math.min(1, size)) * scale;
  // Traditional order: up on the left side from Matsya to Vamana, down on the right side from Parashurama to
  // Kalki.
  const ten = Array.from({ length: 10 }, (_, i) => {
    const pair = i < 5 ? 4 - i : i - 5;
    const side = i < 5 ? -1 : 1;
    // They are heavy: every pair comes out from behind him a little later than the one before, goes a little
    // over its place and swings back into it
    const comes = LANDS(Math.min(1, Math.max(0, opens * 1.4 - pair * 0.1)));
    const [faceX, faceY] = far.arch[pair];
    const lean = -side * LEANS * Math.atan2(faceX, faceY) * comes;
    const reach = mix(0.72, 1, comes);
    // His face has its place in the arch, and his body hangs from it
    const [ownX, ownY] = FACES[i];
    const toFaceX = (ownX - 0.5) * AVATAR_SHAPE * tenHeight * (isMirrored(i) ? -1 : 1);
    const toFaceY = (ownY - 0.5) * tenHeight;
    return {
      x: side * faceX * across * reach - toFaceX * Math.cos(lean) + toFaceY * Math.sin(lean),
      y: heart + faceY * up * reach - toFaceX * Math.sin(lean) - toFaceY * Math.cos(lean),
      height: tenHeight,
      lean,
      pair,
    };
  });
  const face = {
    y: mix(0.5, 0.42, wide),
    width: mix(Math.min(0.74, aspect * BOTH_EYES), Math.min(2.1, Math.max(1.5, aspect * 1.02)), wide),
  };
  const behind = isNarrow
    ? { y: nearHeart + near + 0.045, width: aspect * BOTH_EYES }
    : { y: 0.6, width: Math.min(2.3, aspect * 1.4) };
  const halo = heart + far.halo * size * away; // from far away the wheel is a halo behind his head
  return {
    heart,
    ten,
    unit: height / 0.62, // small lengths follow his size
    // On its way home it gets as small as the drop of his tilak
    wheel: { y: mix(halo, mix(face.y, behind.y, behindUs), home), radius: radius * (1 - 0.72 * home * home) },
    // His heart always stays in the same place of him
    krishna: { x: BODY * height, y: heart - HEART * height, width: height * KRISHNA_SHAPE, height },
    alone: radius * 1.4, // the height of one of the ten while he is alone in the middle of the wheel
    face,
    behind, // the point between his great eyes, and how wide the picture of his face is
  };
}
export type Layout = ReturnType<typeof createLayout>;
