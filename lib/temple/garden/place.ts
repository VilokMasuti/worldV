// Where everything stands at the end. Lengths on the screen are screen heights, from the lower left corner. Nothing here needs three.js
import { FACE } from "../faceLines.ts";

export const GROUND = 0.3; // metres. The scan of the tree was made below the soil, so the page covers the lowest roots
export const TREE = { x: 2.6, z: -46, left: 12.4, right: 12.6 }; // where the trunk stands in the scan, and how far the crown reaches
const HALF_VIEW = Math.tan((13 * Math.PI) / 180); // a long lens, so the near boughs do not stretch to the sides

// The trees frame the wall and leave its middle free. On a phone they stand further away and closer together, so their crowns are seen, and he stands above them
export function placeGarden(aspect: number) {
  const isTall = aspect < 0.8, distance = isTall ? 150 : 66, high = 2 * distance * HALF_VIEW; // metres to the trees, and how many of them the screen shows
  const horizon = isTall ? 0.6 : 0.5, edge = isTall ? aspect * 0.27 : Math.min(0.26, aspect * 0.09); // the horizon below the middle, and how far the trunks stand from the sides
  const face = isTall ? { y: 0.66, wide: aspect * 1.12 } : { y: 0.64, wide: Math.min(1.24, aspect * 0.69) }; // the middle of his face on the wall, and how wide its picture is
  return { aspect, isTall, distance, horizon, eye: distance * (isTall ? 0.066 : 0.074), angle: 26, apart: (aspect / 2 - edge) * high, face };
}
export type GardenPlace = ReturnType<typeof placeGarden>;

// From the picture of his face to metres over the ground, for something that is `away` metres from our eye, and back again
export function toWorld({ face, horizon, eye }: GardenPlace, u: number, v: number, away: number) {
  const metres = HALF_VIEW * away, y = face.y + ((v - FACE.y) * face.wide) / FACE.shape;
  return { x: (u - FACE.x) * face.wide * 2 * metres, y: (y * 2 - 1 + horizon) * metres + eye - GROUND };
}
export function toFace({ face, horizon, eye }: GardenPlace, x: number, y: number, away: number) {
  const metres = HALF_VIEW * away, screenY = ((y + GROUND - eye) / metres - horizon + 1) / 2;
  return { u: FACE.x + x / (2 * metres) / face.wide, v: FACE.y + ((screenY - face.y) * FACE.shape) / face.wide };
}
