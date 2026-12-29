import * as THREE from "three";
import { blank } from "./stone";

const FOLDER = "/krishna/";
export const NAMES = ["matsya", "kurma", "varaha", "narasimha", "vamana", "parashurama", "rama", "balarama", "krishna-avatar", "kalki"];

// WebGL wants the lowest line of a picture first. Some browsers do not turn it for us and say nothing, so we try it once with
// a picture of two points, and turn all of them on our own if we have to
let canTurn: Promise<boolean> | undefined;
async function turnsPictures() {
  const two = blank(1, 2), pen = two.getContext("2d")!;
  pen.fillRect(0, 0, 1, 1); // black above, nothing below
  const file = await new Promise<Blob | null>((done) => two.toBlob(done));
  try {
    return pixelsOf(await createImageBitmap(file!, { imageOrientation: "flipY" }))[3] === 0;
  } catch {
    return false;
  }
}
function turned(bitmap: ImageBitmap) {
  const board = blank(bitmap.width, bitmap.height), pen = board.getContext("2d")!;
  pen.setTransform(1, 0, 0, -1, 0, bitmap.height);
  pen.drawImage(bitmap, 0, 0);
  return board;
}

async function fetchFile(name: string) {
  const answer = await fetch(FOLDER + name);
  if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
  return answer.blob();
}
async function unpack(file: Blob, isPremultiplied = false) {
  const how = { premultiplyAlpha: isPremultiplied ? "premultiply" : "none", colorSpaceConversion: "none" } as const;
  if (await (canTurn ??= turnsPictures())) return createImageBitmap(file, { ...how, imageOrientation: "flipY" });
  const upsideDown = await createImageBitmap(file, how), board = turned(upsideDown);
  upsideDown.close();
  return createImageBitmap(board, how);
}

export function toTexture(bitmap: ImageBitmap) {
  return Object.assign(new THREE.Texture(bitmap), { flipY: false, anisotropy: 8, needsUpdate: true });
}
function pixelsOf(bitmap: ImageBitmap) {
  const { width, height } = bitmap;
  const board = blank(width, height).getContext("2d", { willReadFrequently: true })!;
  board.drawImage(bitmap, 0, 0);
  return board.getImageData(0, 0, width, height).data;
}
// Heights have more steps than a normal picture can hold, so they come in two halves and are put together here.
// Many phones cannot mix the points of a picture with full numbers, they get shorter ones.
export function toHeights(bitmap: ImageBitmap, canMixFullNumbers: boolean) {
  const { width, height } = bitmap;
  const seen = pixelsOf(bitmap);
  const high = new Float32Array(width * height * 2);
  for (let i = 0; i < width * height; i++) {
    high[i * 2] = (seen[i * 4] * 256 + seen[i * 4 + 1]) / 65535;
    high[i * 2 + 1] = seen[i * 4 + 2] / 255;
  }
  const texture = canMixFullNumbers
    ? new THREE.DataTexture(high, width, height, THREE.RGFormat, THREE.FloatType)
    : new THREE.DataTexture(Uint16Array.from(high, THREE.DataUtils.toHalfFloat), width, height, THREE.RGFormat, THREE.HalfFloatType);
  return Object.assign(texture, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
}
// Where the avatars are on the ten stones, one layer for each. The plain blocks have none
export function toGold(layers: ImageBitmap[]) {
  const { width, height } = layers[0];
  const all = new Uint8Array(width * height * (layers.length + 1));
  layers.forEach((layer, n) => {
    const seen = pixelsOf(layer);
    for (let i = 0; i < width * height; i++) all[n * width * height + i] = seen[i * 4];
  });
  const texture = new THREE.DataArrayTexture(all, width, height, layers.length + 1);
  return Object.assign(texture, {
    format: THREE.RedFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, needsUpdate: true,
  });
}

export type Pictures = Awaited<ReturnType<typeof loadPictures>>;
export async function loadPictures(isSmall: boolean) {
  const made: ImageBitmap[] = [];
  const picture = async (name: string, isPremultiplied = false) => { const bitmap = await unpack(await fetchFile(name), isPremultiplied); made.push(bitmap); return bitmap; };
  try {
    const half = isSmall ? "-small" : "";
    const ofTen = (nameOf: (name: string) => string, isPremultiplied = false) => Promise.all(NAMES.map((name) => picture(nameOf(name), isPremultiplied)));
    const [open, closed, relief, god, cosmos, iris, body, shape, deep, chakra, limbNear, limbFar] = await Promise.all([
      picture(`face-open${half}.webp`), picture(`face-closed${half}.webp`), picture("face-relief.webp"), picture(`cosmos-god${half}.webp`), picture(`cosmos${half}.webp`), picture(`iris${half}.webp`),
      picture("krishna.webp", true), picture("krishna-shape.webp"), picture("krishna-depth-split.png"), picture("chakra-silver.webp", true),
      picture("limb-a.webp"), picture("limb-b.webp"),
    ]);
    const [walls, gold, carved, shapes, depths] = await Promise.all([
      // These are the largest pictures. All of them are loaded as files, and each one is only unpacked when it is its turn
      Promise.all([...NAMES, "plain"].map(async (name) => { const file = await fetchFile(`wall-${name}${half}.webp`); return () => unpack(file); })),
      ofTen((name) => `gold-${name}.png`), ofTen((name) => `${name}${isSmall ? "-phone" : "-small"}.webp`, true), ofTen((name) => `${name}-shape.webp`), ofTen((name) => `depth-${name}.webp`),
    ]);
    return { open, closed, relief, god, cosmos, iris, body, shape, deep, chakra, limbNear, limbFar, walls, gold, carved, shapes, depths };
  } catch (error) {
    made.forEach((bitmap) => bitmap.close()); // one file is missing, so the others give their memory back
    throw error;
  }
}
