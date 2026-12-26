// Where everything is on the screen, for every shape of screen. Measured in screen heights: x from the
// middle, y from the bottom.

const mix = (a: number, b: number, share: number) => a + (b - a) * share;
export const KRISHNA_SHAPE = 996 / 1800; // width of his picture for every unit of height
export const AVATAR_SHAPE = 400 / 640;
const HEART = 0.232; // from the middle of his picture up to his chest, in his heights
const BODY = 0.022; // his body stands left of the middle of his picture

// The picture with all ten around him, drawn by hand for a computer and for a phone. Every other screen is
// made from the nearer one.
// `fan` is the place of each pair, from the highest to the lowest, in degrees, on a flat circle of `wide` by
// `high` whose middle is `low` under his heart.
const COMPUTER = {
  heart: 0.455,
  krishna: 0.62,
  radius: 0.315,
  halo: 0.09,
  low: 0.05,
  ten: 0.215,
  fan: [64, 38, 12, -13, -37],
  wide: 0.748,
  high: 0.442,
  shape: 1.72,
};
const PHONE = {
  heart: 0.527,
  krishna: 0.385,
  radius: 0.142,
  halo: 0.045,
  low: 0.047,
  ten: 0.13,
  fan: [69, 42, 14, -14, -42],
  wide: 0.166,
  high: 0.392,
  shape: 0.462,
};

// `away` is how far we have gone back from him: 0 is close, with only him and the wheel. 1 leaves room for
// the ten.
// `home` is how far the wheel has gone on its way to the point between his great eyes, and `behindUs` is
// `near` in timeline.ts, how far they stand behind everything.
export function createLayout(aspect: number, away = 0, home = 0, behindUs = 1) {
  const wide = Math.min(1, Math.max(0, (aspect - 0.6) / 0.9)); // 0 on a phone, 1 on a desktop
  // The wheel never covers his great eyes. On a narrow screen they are above it, on a wide one it turns
  // between them.
  const isNarrow = aspect < 0.72;
  const near = isNarrow ? aspect * 0.47 : Math.min(0.4, aspect * 0.373);
  // The wheel and his chest share this one point. His feet always stay on the screen.
  const nearHeart = Math.max(mix(0.44, 0.565, wide), near * 1.6 * (HEART + 0.5) + 0.01);

  const far = aspect >= 1.2 ? COMPUTER : PHONE;
  const size = aspect >= 1.2 ? Math.min(1, aspect / far.shape) : Math.min(1.35, aspect / far.shape);
  const heart = mix(nearHeart, far.heart, away);
  // The same share in every second looks like one calm movement
  const radius = near * ((far.radius * size) / near) ** away;
  const height = near * 1.6 * ((far.krishna * size) / (near * 1.6)) ** away;
  // The ten belong to the same room, so they come nearer together with him.
  const scale = height / (far.krishna * size);
  const tenHeight = far.ten * size * scale;
  const fanWide = (aspect >= 1.2 ? far.wide * size : Math.min(far.wide * (aspect / far.shape), 0.46)) * scale;
  const fanHigh = far.high * (aspect >= 1.2 ? 1 : Math.min(1, size)) * scale;
  // Traditional order: up on the left side from Matsya to Vamana, down on the right side from Parashurama to
  // Kalki.
  const ten = Array.from({ length: 10 }, (_, i) => {
    const pair = i < 5 ? 4 - i : i - 5;
    const angle = (far.fan[pair] * Math.PI) / 180;
    return {
      x: (i < 5 ? -1 : 1) * Math.cos(angle) * fanWide,
      y: heart - far.low * scale + Math.sin(angle) * fanHigh,
      pair,
    };
  });
  const face = {
    y: mix(0.5, 0.42, wide),
    width: mix(0.74, Math.min(2.1, Math.max(1.5, aspect * 1.02)), wide),
  };
  const behind = isNarrow
    ? { y: nearHeart + near + 0.045, width: aspect * 1.5 }
    : { y: 0.6, width: Math.min(2.3, aspect * 1.786) };
  const halo = heart + far.halo * size * away; // from far away the wheel is a halo behind his head
  return {
    heart,
    ten,
    tenHeight,
    unit: height / 0.62, // small lengths follow his size
    wheel: { y: mix(halo, mix(face.y, behind.y, behindUs), home), radius },
    // His heart always stays in the same place of him
    krishna: { x: BODY * height, y: heart - HEART * height, width: height * KRISHNA_SHAPE, height },
    alone: radius * 1.62, // the height of one of the ten while he is alone in the middle of the wheel
    face,
    behind, // the point between his great eyes, and how wide the picture of his face is
  };
}
export type Layout = ReturnType<typeof createLayout>;
