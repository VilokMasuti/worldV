import * as THREE from "three";

// What every picture on the page shares: the screen, the time and the lamp in the visitor's hand.
export const createShared = () => ({
  uScreen: { value: new THREE.Vector2(1, 1) }, // in pixels
  uTime: { value: 0 },
  uLamp: { value: new THREE.Vector3(0, 0.6, 0) }, // its place in screen heights, and its strength
  uDark: { value: 0 }, // 1 when only eyes are left
});
export type Shared = ReturnType<typeof createShared>;

// All light is counted as real light, without an upper end. lens.ts turns it into the colours of a screen.
export const COMMON = /* glsl */ `
  uniform vec2 uScreen;
  uniform float uTime, uDark;
  uniform vec3 uLamp;
  const vec3 WARM = vec3(1.0, 0.62, 0.28);
  const vec3 GOLD = vec3(1.0, 0.63, 0.24), SILVER = vec3(0.86, 0.90, 0.95);
  vec3 toLight(vec3 colour) { return colour * (colour * (colour * 0.305306011 + 0.682171111) + 0.012522878); }
  float brightness(vec3 colour) { return dot(colour, vec3(0.3, 0.5, 0.2)); }
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  vec2 placeOnScreen() { return vec2(gl_FragCoord.x - uScreen.x * 0.5, gl_FragCoord.y) / uScreen.y; }
  // The lamp is a small flame a little in front of everything: how much of it falls on this surface here.
  vec3 lampOn(vec3 surface, float height) {
    vec3 to = vec3(uLamp.xy - placeOnScreen(), height);
    float away = dot(to, to);
    return WARM * uLamp.z * max(dot(surface, to / sqrt(away)), 0.0) / (1.0 + 9.0 * away);
  }`;

// Polished metal: one soft window of light, and the small bright flash that metal shows inside of it. The
// wheel is made of it, and the light on the ten uses it too.
export const METAL = /* glsl */ `
  float window(vec3 mirror, vec3 from, float sharp, float polish) {
    float off = dot(mirror, normalize(from)) - 1.0;
    return exp(off * sharp) + 2.6 * polish * exp(off * sharp * 9.0);
  }`;

// How bright one of the ten is at a place of his picture, compared with the places around it: near ones for his
// eyes, far ones for his arms. So his face can be read, also a dark one. It needs onSheet() and uColour.
export const READABLE = /* glsl */ `
  uniform vec2 uFace;
  // A blurred picture must not reach over into the one beside it on the sheet
  float brightAt(vec2 at, float level) {
    float room = min(0.4, 0.5 * exp2(level) / (float(textureSize(uColour, 0).x) * uCell.z));
    return brightness(textureLod(uColour, onSheet(clamp(at, room, 1.0 - room)), level).rgb);
  }
  float faceAt(vec2 at) {
    vec2 to = (at - uFace) * vec2(0.625, 1.0);
    return exp(-dot(to, to) / 0.0055);
  }
  float formOf(vec2 at, float blur) {
    float wide = log2(float(textureSize(uColour, 0).x) * uCell.z / 800.0), here = brightAt(at, blur);
    float body = here / (0.5 * brightAt(at, 4.4 + wide) + 0.5 * brightAt(at, 6.4 + wide) + 0.05) * 0.50;
    // His face is compared with its own middle light and nothing else. So the painted light and shadow on it stay,
    // and his eyes, his nose and his mouth can be seen, whether his skin is dark or bright
    float middle = brightAt(uFace, 5.0 + wide), fine = here - brightAt(at, 2.6 + wide);
    float face = 0.50 * pow(here / (middle + 0.02), 1.25) + 1.6 * fine / (middle + 0.05);
    return clamp(mix(body, face, faceAt(at)), 0.0, 1.0);
  }`;

// A flat picture at a place on the screen, in screen heights. `uPlace` is its middle and its size.
const ROOM = 1.3; // around every body there is room for its shadow
export const PLACED = /* glsl */ `
  uniform vec4 uPlace;
  uniform vec2 uScreen;
  varying vec2 vAt;
  void main() {
    vAt = position.xy * ${ROOM.toFixed(1)} + 0.5;
    vec2 screen = uPlace.xy + (vAt - 0.5) * uPlace.zw;
    gl_Position = vec4(screen.x * 2.0 * uScreen.y / uScreen.x, screen.y * 2.0 - 1.0, 0.0, 1.0);
  }`;
export const WHOLE_SCREEN = /* glsl */ `void main() { gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }`;

export function createPicture(
  uniforms: Record<string, THREE.IUniform>,
  vertexShader: string,
  fragmentShader: string,
  order: number,
) {
  const picture = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    }),
  );
  picture.frustumCulled = false;
  picture.renderOrder = order;
  return picture;
}

// Several things use the same picture, and the graphics card only needs it once.
const loaded = new Map<string, Promise<THREE.Texture>>();
export function loadPicture(name: string, isPremultiplied = false) {
  const picture = loaded.get(name) ?? fetchPicture(name, isPremultiplied);
  loaded.set(name, picture);
  // After a failure the next try has to ask again
  picture.catch(() => loaded.delete(name));
  return picture;
}

// An ImageBitmap is unpacked beside everything else, so a large picture does not stop the page.
async function fetchPicture(name: string, isPremultiplied: boolean) {
  const answer = await fetch(`/krishna/${name}.webp`);
  if (!answer.ok) throw new Error(`${name}.webp: ${answer.status}`);
  const bitmap = await createImageBitmap(await answer.blob(), {
    imageOrientation: "flipY",
    premultiplyAlpha: isPremultiplied ? "premultiply" : "none",
    colorSpaceConversion: "none",
  });
  const picture = new THREE.Texture(bitmap);
  picture.flipY = false; // it already is
  picture.anisotropy = 8;
  picture.needsUpdate = true;
  return picture;
}
