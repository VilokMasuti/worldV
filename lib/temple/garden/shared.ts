// What the trees, their shadows and the falling leaves have in common: the files, the light, the wind and the film look.
// The tree is a scan of a real maple. The light of the white page is stored in every leaf, so nothing has to be lit here.
import * as THREE from "three";
import { toTexture, unpack } from "../pictures";
import { GROUND, TREE } from "./place";

const FOLDER = "/krishna/garden/";

type Part = { type: string; offset: number; length: number; lo?: number[]; size?: number[]; big?: number; range?: number };
type Light = { sunDir: number[]; sun: number[]; open: number[] };
const ARRAY_TYPES = { Float32Array, Uint32Array, Uint16Array, Int8Array, Uint8Array };

async function fetchOk(name: string) {
  const response = await fetch(FOLDER + name);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response;
}
async function unzip(response: Response) {
  const file = await response.arrayBuffer(), start = new Uint8Array(file, 0, 2);
  if (start[0] !== 0x1f || start[1] !== 0x8b) return file; // some servers unzip .gz files on their own
  return new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
async function loadTexture(name: string, isColour = true) {
  const texture = toTexture(await unpack(await (await fetchOk(name)).blob()));
  if (isColour) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
async function loadScan(name: string) { // the scan counts its pictures from the top
  const texture = toTexture(await unpack(await (await fetchOk(name)).blob(), false, false));
  return Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
}

export type GardenFiles = Awaited<ReturnType<typeof loadGarden>>;
export async function loadGarden(isSmall: boolean) {
  const size = isSmall ? "-small" : "";
  const [manifest, bytes, maple, trunk, twig, bark, barkDepth, skin, form] = await Promise.all([
    fetchOk("tree.json").then((response) => response.json() as Promise<Record<string, unknown>>), fetchOk("tree.bin.gz").then(unzip),
    loadScan("maple.webp"), loadScan("trunk.webp"), loadScan("twig.webp"), loadTexture("bark.webp"), loadTexture("bark-depth.webp", false),
    loadTexture(`wall-skin${size}.webp`, false), loadTexture(`wall-form${size}.webp`, false),
  ]);
  const info = (name: string) => manifest[name] as Part;
  const read = (name: string) => { const { type, offset, length } = info(name); return new ARRAY_TYPES[type as keyof typeof ARRAY_TYPES](bytes, offset, length); };
  return { info, read, light: manifest.light as Light, maple, trunk, twig, bark, barkDepth, skin, form };
}

export type Shared = ReturnType<typeof createShared>;
export function createShared({ light }: GardenFiles) {
  return {
    uTime: { value: 0 }, uAspect: { value: 1 }, uBloom: { value: 0 }, uPink: { value: 0 }, // uBloom: how far the leaves have opened
    uSun: { value: new THREE.Vector3(...light.sun) }, uSunDir: { value: new THREE.Vector3(...light.sunDir) }, uOpenSky: { value: new THREE.Vector3(...light.open) },
    uHand: { value: new THREE.Vector2(9, 9) }, uPush: { value: new THREE.Vector2() }, // where the hand is, from -1 to 1, and how it pushes the leaves below it
  };
}

const COMMON = /* glsl */ `
  uniform float uTime, uAspect, uBloom, uPink; uniform vec3 uSun, uSunDir, uOpenSky; uniform vec2 uHand, uPush;
  const float PI = 3.14159265;`;

const VERTEX = COMMON + /* glsl */ `
  vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  vec3 unpackLight(vec3 stored) { return stored * stored * 8.0; }
  #ifdef IS_SHADOW
  // Slides a point along the sunlight until it lands on the ground, seen from straight above
  uniform vec2 uSlide; uniform vec4 uSheet; varying float vHeight; // the middle of the sheet, then half its size
  vec4 project(vec3 place) { vHeight = place.y; return vec4((place.xz - uSlide * max(place.y - ${GROUND}, 0.0) - uSheet.xy) / uSheet.zw, 0.0, 1.0); }
  #else
  vec4 project(vec3 place) { return projectionMatrix * viewMatrix * vec4(place, 1.0); }
  #endif

  // Gusts travel across the land from left to right, with calm air between them
  float gustAt(vec3 place) {
    float travel = place.x * 0.22 + place.z * 0.07 - uTime * 0.85, front = 0.5 + 0.3 * sin(travel) + 0.2 * sin(travel * 2.3 + place.y * 0.3 + 1.7);
    return 0.12 + smoothstep(0.42, 0.95, front);
  }
  // Whole boughs sway slowly, a few centimetres, and the trunk stands still. This is the wind of the first maple. Wood and leaves ask the same question, so a
  // leaf always stays on its twig
  vec3 swayAt(vec3 place) { return vec3(sin(uTime * 0.9 + place.y * 0.5 + place.x * 0.2), 0.35 * sin(uTime * 1.3 + place.x * 0.6), 0.3) * gustAt(place) * 0.09 * smoothstep(3.5, 7.0, place.y); }
  // A hand pushes the leaves that are under it. The push swings back like a spring
  vec3 pushAt(vec3 place) {
    #ifdef IS_SHADOW
    return vec3(0.0);
    #else
    vec4 seen = project(place); vec2 away = (seen.xy / seen.w - uHand) * vec2(uAspect, 1.0);
    return (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * uPush.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * uPush.y) * exp(-dot(away, away) / 0.035) * min(seen.w, 30.0);
    #endif
  }
  // The leaves open like a wave of light, from the middle of the page to the outer tips. Some boughs are earlier than their neighbours
  float farAt(vec3 place) { return clamp(length((place - vec3(${(TREE.x - TREE.left).toFixed(1)}, 1.0, ${TREE.z.toFixed(1)})) * vec3(1.0, 1.1, 0.5)) / ${(TREE.left + TREE.right).toFixed(1)}, 0.0, 1.0); }`;

// The colours of the tree as they were approved: a film curve, deep shadows, and pink for the left tree. The result is the colour on the screen
const LOOK = /* glsl */ `
  ${THREE.ShaderChunk.tonemapping_pars_fragment.replace("uniform float toneMappingExposure;", "const float toneMappingExposure = 1.0;")}
  vec3 blossom(vec3 orange) { // every orange has its own pink, and keeps its own light
    float light = max(orange.r, max(orange.g, orange.b)), tone = orange.g / max(orange.r, 0.02);
    vec3 pink = mix(vec3(0.86, 0.270, 0.345), vec3(0.97, 0.455, 0.535), smoothstep(0.18, 0.40, tone));
    pink = mix(mix(pink, vec3(1.0, 0.620, 0.625), smoothstep(0.40, 0.56, tone)), vec3(1.0, 0.845, 0.840), smoothstep(0.56, 0.76, tone));
    return pink * pow(light, 0.70) * 1.01;
  }
  vec3 develop(vec3 light, bool isLeaf, float isPink) {
    vec3 c = AgXToneMapping(light * vec3(0.80, 0.72, 0.72));
    c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    c = clamp((c - 0.42) * 1.22 + 0.42, 0.0, 1.0); c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.08);
    float warm = clamp((c.r - c.b) * 1.6, 0.0, 1.0); c *= vec3(1.0, 1.0 + 0.05 * warm, 1.0 - 0.38 * warm);
    if (!isLeaf) return c;
    float bright = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(0.74, 1.0, smoothstep(0.10, 0.52, bright)); c *= mix(vec3(1.0, 1.0, 0.88), vec3(1.0, 0.95, 0.86), smoothstep(0.65, 0.90, bright));
    return mix(c, blossom(c), isPink);
  }`;

export function createMaterial(shared: Shared, { uniforms, vertex, fragment, ...rest }: { uniforms?: Record<string, THREE.IUniform>; vertex: string; fragment: string } & Partial<THREE.ShaderMaterialParameters>) {
  // The pink tree is drawn in a mirror, which turns every face around, so all faces are drawn
  return new THREE.ShaderMaterial({ uniforms: { ...uniforms, ...shared }, vertexShader: VERTEX + vertex, fragmentShader: COMMON + LOOK + fragment, side: THREE.DoubleSide, ...rest });
}
