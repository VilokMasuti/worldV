// Puts the eleven stones of the wall into one texture on the graphics card, once, when the page opens.
import * as THREE from "three";
import { STONE } from "./sizes";
import { fsMaterial, pass, V } from "./vendor/arrow-post.js";

// An empty canvas that is never on the page. Older Safari has no OffscreenCanvas
export const blank = (width: number, height: number) => Object.assign(document.createElement("canvas"), { width, height });
export const STEEP = 8; // how the slopes were packed into the pictures
// Each picture holds four grey tiles: how far a point stands out, its slope to the side and upwards, and the open air it sees
const SURFACE = /* glsl */ `
  in vec2 vUv; out vec4 o; uniform sampler2D uTiles;
  float tile(vec2 at) { return texture(uTiles, (clamp(vUv, 0.002, 0.998) + at) * 0.5).r; }
  float slope(float v) { v = v * 2.0 - 1.0; return sign(v) * v * v * ${STEEP.toFixed(1)}; }
  void main() { o = vec4(tile(vec2(0.0, 0.0)) * ${STONE.most.toFixed(2)}, slope(tile(vec2(1.0, 0.0))), slope(tile(vec2(0.0, 1.0))), tile(vec2(1.0, 1.0)) * 2.0); }`;

// The same four tiles as they are. A phone reads short numbers twice as fast, and the pictures never had more. Whoever reads them unpacks them, see lite/wall.ts
const PACKED = SURFACE.replace(/o = vec4.*;/, "o = vec4(tile(vec2(0.0, 0.0)), tile(vec2(1.0, 0.0)), tile(vec2(0.0, 1.0)), tile(vec2(1.0, 1.0)));");

const LOOK = { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true } as const;

export async function prepareStones(renderer: THREE.WebGLRenderer, tiles: (() => Promise<ImageBitmap>)[], isSmall: boolean, isPacked = false) {
  const part = isSmall ? 2 : 1; // a phone shows them small and has less memory
  const stones = new THREE.WebGLArrayRenderTarget(STONE.wide / part, STONE.high / part, tiles.length, isPacked ? { ...LOOK, type: THREE.UnsignedByteType } : LOOK);
  const surface = fsMaterial(isPacked ? PACKED : SURFACE, { uTiles: V(null) });
  for (const [layer, unpack] of tiles.entries()) {
    const bitmap = await unpack();
    const four = Object.assign(new THREE.Texture(bitmap), { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, needsUpdate: true });
    surface.uniforms.uTiles.value = four;
    pass(renderer, surface, stones, layer);
    four.dispose();
    bitmap.close(); // never two of them in the memory at once
  }
  return stones.texture;
}
