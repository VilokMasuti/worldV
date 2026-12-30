// The white wall, and on it his sleeping face. White comes from all sides as slowly as a tide takes the land, until his whole face is
// white and carved, lit as a form and not as a flat picture. Then the gold of his nama rises and begins to glow, the only colour on him. Both pictures of him come out of his 4K picture, see archive/film-tools/wall-face/bake.py.
import * as THREE from "three";
import { FACE } from "../faceLines";
import { fsMaterial, NOISE, V } from "../vendor/arrow-post.js";

const frag = (drops: number) => /* glsl */ `
  ${NOISE} in vec2 vUv; out vec4 o;
  uniform sampler2D uSkin, uForm; // uSkin: his colours, and how thick the paint is. uForm: how bright the carved wall is, and when the white arrives
  uniform vec4 uPlace, uDrops[${drops}]; uniform float uAspect, uTime, uFalling, uWater, uGold, uShine; // uPlace: where his face is, see eye.ts. uDrops: the leaves on him
  const vec3 PAGE = vec3(248.0, 246.0, 241.0) / 255.0; const vec2 SHAPE = vec2(1.0, ${FACE.shape.toFixed(4)});
  float speck(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  float sq(float x) { return x * x; }
  // It is alive: two soft beats, then a rest, like a heart
  float beat() { float t = fract(uTime / 3.4) * 3.4; return exp(-sq((t - 0.55) * 3.6)) + 0.7 * exp(-sq((t - 1.15) * 3.0)); }
  void main() {
    vec2 screen = vec2((vUv.x - 0.5) * uAspect, vUv.y), at = vec2(${FACE.pupilX}, ${FACE.pupilY}) + (screen - uPlace.xy) / uPlace.w * SHAPE;
    // Brushes leave a fine grain in thick paint, and the light comes from the upper left
    vec2 g = screen * 150.0; float grain = 1.0 + (gn(g, 0, 33) - gn(g + vec2(0.35, -0.3), 0, 33)) * 0.020 + gn(screen * vec2(9.0, 26.0), 0, 37) * 0.008;
    vec3 wall = PAGE * grain * mix(1.0, 0.94, dot(vec2(vUv.x, 1.0 - vUv.y), vec2(0.5))), page = wall;
    vec2 inside_ = step(vec2(0.0), at) * step(at, vec2(1.0)); bool isInside = inside_.x * inside_.y > 0.0;
    vec4 skin = vec4(0.0); float gold = 0.0, line = mix(0.33, 1.10, uGold), hot = exp(-sq((at.y - line + 0.04) * 17.0)) * step(0.001, uGold), glow = uShine * (0.62 + 0.38 * beat());
    if (isInside) {
      vec4 form = texture(uForm, at); skin = texture(uSkin, at); float order = (form.a - 0.35) / 0.65, top = smoothstep(0.0, 0.10, 1.0 - at.y) * smoothstep(0.0, 0.12, at.y) * smoothstep(0.0, 0.05, at.x) * smoothstep(0.0, 0.05, 1.0 - at.x) * mix(smoothstep(0.0, 0.11, 0.5 - abs(vUv.x - 0.5)), 1.0, smoothstep(1.4, 2.4, uPlace.w / uAspect)), risen = 1.0 - smoothstep(line - 0.07, line, at.y), thick = skin.a * top * smoothstep(0.0, 0.20, 1.0 - at.y - smoothstep(0.07, 0.20, abs(at.x - 0.517)) * (0.09 + 0.10 * gn(at * SHAPE.yx * 5.0, 0, 51) + 0.05 * gn(at * SHAPE.yx * 15.0, 0, 53))); // brushed paint has no straight end
      // How far the white has come. d is 0 between his eyes, where it arrives last, and 1 round his brows and his lids. The hollows go first, and the border has bays and tongues
      vec2 off_ = abs(at - vec2(0.517, 0.50)) / vec2(0.36, 0.42); float d = pow(pow(off_.x, 2.6) + pow(off_.y, 2.6), 1.0 / 2.6);
      float ago = d - mix(2.1, -0.6, uWater) + 0.35 * (0.5 - order) + 0.07 * gn(at * SHAPE.yx * 3.2, 0, 41) + 0.03 * gn(at * SHAPE.yx * 11.0, 0, 43), white = smoothstep(-0.15, 0.15, ago) * step(0.0001, uWater);
      // His own colours, darker and calmer, with the light and shadow of his form in them. The gold keeps its colour
      float isGold = smoothstep(0.16, 0.42, skin.r - skin.b) * (1.0 - smoothstep(0.075, 0.088, abs(at.x - 0.517)));
      vec3 stone = mix(vec3(dot(skin.rgb, vec3(0.3333))), skin.rgb, 0.62) * 0.75 * pow(min(form.r * 1.1, 1.2), 1.8);
      page = mix(wall, mix(skin.rgb, stone, smoothstep(0.0, 0.5, uWater) * (1.0 - isGold)) * grain, thick);
      vec3 near = textureLod(uSkin, at, log2(float(textureSize(uSkin, 0).x) / 240.0)).rgb; float mark = smoothstep(-0.10, 0.12, near.r - near.b) * (1.0 - smoothstep(0.08, 0.13, abs(at.x - 0.517))) * smoothstep(0.30, 0.40, at.y); // until its gold is there the mark is only a breath in the wall, not an empty frame
      page = mix(page, wall * mix(1.0, mix(pow(form.r, 0.55), 1.0, 0.72 * mark * (1.0 - risen)), smoothstep(-0.10, 0.30, ago) * top), white); // first it is only white, and then the form comes out
      // The gold rises from the point between his eyes up to his brow. Its upper end is hot
      gold = smoothstep(0.16, 0.42, skin.r - skin.b) * (1.0 - smoothstep(0.075, 0.088, abs(at.x - 0.517))) * smoothstep(0.35, 0.37, at.y) * top;
      float runs = exp(-sq((at.y - 1.35 + fract(uTime / 3.4) * 1.4) * 8.0)); // a shine runs down through it with every beat
      page = mix(page, skin.rgb * (0.96 + 0.10 * glow + 0.34 * runs * uShine) + vec3(0.85, 0.52, 0.16) * hot * 0.55, gold * risen * smoothstep(0.0, 0.02, uGold));
    }
    // The light of the gold lies on his brow, on his lids and on the wall round him
    vec2 to = (at - vec2(0.518, 0.40)) * SHAPE.yx; to.y -= clamp(to.y, 0.0, 0.42); float away = length(to);
    page = mix(page, page * vec3(1.03, 0.86, 0.52), (1.0 - gold) * min(1.0, glow * (0.95 * exp(-away * 11.0) + 0.42 * exp(-away * 3.6)) + 0.5 * hot * exp(-away * 14.0) * uGold * (1.0 - uShine)));
    if (isInside) {
      vec2 border = smoothstep(vec2(0.0), vec2(0.12), 0.5 - abs(at - 0.5)); float fades = uFalling * border.x * border.y; // or a wide shadow would end in a straight line
      if (uFalling > 0.0) for (int i = 0; i < ${drops}; i++) { // a leaf in the air has a wide, pale shadow, and it runs towards the leaf until both meet where it lies
        vec4 drop = uDrops[i]; if (drop.w < 0.0) continue;
        float gap = 1.0 - drop.w; vec2 off = (at - drop.xy) * vec2(1.0, ${(1 / FACE.shape).toFixed(4)}) + vec2(-0.70, 0.52) * (0.011 + 0.050 * gap);
        page *= 1.0 - fades * mix(0.50, 0.10, gap) * exp(-dot(off, off) / (drop.z * drop.z * mix(0.13, 0.9, gap)));
      }
    }
    o = vec4(min(page, vec3(1.0)) + (speck(gl_FragCoord.yx) - 0.5) / 255.0, 1.0);
  }`;

export function createWall({ skin, form }: Record<"skin" | "form", THREE.Texture>, place: THREE.IUniform<THREE.Vector4>, drops: THREE.Vector4[]) {
  return fsMaterial(frag(drops.length), { uSkin: V(skin), uForm: V(form), uPlace: place, uDrops: V(drops), uAspect: V(1), uTime: V(0), uFalling: V(0), uWater: V(0), uGold: V(0), uShine: V(0) });
}
