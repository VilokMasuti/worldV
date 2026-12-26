import * as THREE from "three";
import type { State } from "../timeline";
import { AVATAR_SHAPE, type Layout } from "../layout";
import { COMMON, createPicture, loadPicture, METAL, type Shared } from "./surface";

// The ten around him, cast out of the gold of the wheel. They are no pictures: from their pictures come only
// the outline and the depth.
// Every point has a slope, so the light that walks around him runs over their arms and faces like over real
// metal, and they can turn a little.

// Balarama, Krishna and Kalki look to the right in their pictures. There they would turn their backs to him
const LEFT_HANDED = [7, 8, 9];
export const isMirrored = (avatar: number) => LEFT_HANDED.includes(avatar);

export async function createStatues(shared: Shared, state: State, isSmallDevice: boolean) {
  const pictures = await Promise.all(
    [isSmallDevice ? "avatars-small" : "avatars", "avatars-light", "avatars-form"].map((name) =>
      loadPicture(name),
    ),
  );
  const [shape, carving, form] = pictures;
  const statues = Array.from({ length: 10 }, (_, avatar) => {
    const uniforms = {
      ...shared,
      uShape: { value: shape },
      uCarving: { value: carving },
      uForm: { value: form },
      uCell: { value: new THREE.Vector4(avatar % 5, avatar < 5 ? 1 : 0, 1 / 5, 1 / 2) },
      uPlace: { value: new THREE.Vector4() },
      uHeart: { value: new THREE.Vector2() },
      uMirror: { value: isMirrored(avatar) ? -1 : 1 },
      uCast: { value: 0 },
      uLoose: { value: 0 },
      uLean: { value: 0 },
      uYaw: { value: 0 },
      uWalk: { value: 0 },
      uBurn: { value: 0 },
      uBlow: { value: 0 },
    };
    return { uniforms, mesh: createPicture(uniforms, STANDS, GOLD_BODY, 3) };
  });

  return {
    meshes: statues.map(({ mesh }) => mesh),
    // `sway` is the weight of all ten when the visitor scrolls: they hang on one ring, and it gives way a
    // little.
    update(layout: Layout, sway: number) {
      const time = shared.uTime.value;
      statues.forEach(({ uniforms, mesh }, avatar) => {
        const { x, y, pair } = layout.ten[avatar];
        const angle = state.ring + sway;
        const side = Math.sign(x);
        const late = pair * 0.07;
        // They turn into their layout around his heart, on the same flat circle.
        const squeeze = 0.62;
        const dy = (y - layout.heart) / squeeze;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        uniforms.uPlace.value.set(
          x * c + dy * s,
          layout.heart + (dy * c - x * s) * squeeze,
          layout.tenHeight * AVATAR_SHAPE,
          layout.tenHeight,
        );
        uniforms.uHeart.value.set(0, layout.heart);
        uniforms.uCast.value = Math.min(1, Math.max(0, state.cast * 1.35 - late));
        uniforms.uLoose.value = state.loose;
        uniforms.uLean.value = -angle * 0.5;
        uniforms.uYaw.value =
          (0.45 * Math.sin(time * 0.33 + avatar * 0.9) + sway * 9 + state.ring * 1.6) *
            uniforms.uMirror.value -
          side * 0.25 * uniforms.uMirror.value;
        uniforms.uWalk.value = time * 0.55 + state.turned * 0.5;
        uniforms.uBurn.value = state.burn;
        uniforms.uBlow.value = state.blow;
        mesh.visible = uniforms.uCast.value > 0 && state.loose < 1;
      });
    },
    dispose() {
      pictures.forEach((picture) => picture.dispose());
    },
  };
}

const STANDS = /* glsl */ `
  uniform vec4 uPlace;
  uniform vec2 uScreen;
  uniform float uMirror, uLean;
  varying vec2 vAt;
  void main() {
    vAt = position.xy * 1.12 + 0.5;
    vec2 own = (vAt - 0.5) * uPlace.zw * vec2(uMirror, 1.0);
    own = vec2(own.x * cos(uLean) - own.y * sin(uLean), own.x * sin(uLean) + own.y * cos(uLean));
    vec2 screen = uPlace.xy + own;
    gl_Position = vec4(screen.x * 2.0 * uScreen.y / uScreen.x, screen.y * 2.0 - 1.0, 0.0, 1.0);
  }`;

const GOLD_BODY = /* glsl */ `
  ${COMMON} ${METAL}
  uniform sampler2D uShape, uCarving, uForm;
  uniform vec4 uCell;
  uniform vec2 uHeart;
  uniform float uMirror, uCast, uLoose, uYaw, uWalk, uBurn, uBlow;
  varying vec2 vAt;
  vec2 onSheet(vec2 at) { return (uCell.xy + clamp(at, 0.003, 0.997)) * uCell.zw; }
  float formAt(vec2 at) { return textureLod(uForm, onSheet(at), 0.0).r; }
  float heightAt(vec2 at) { return formAt(at) * 9.0 + textureLod(uCarving, onSheet(at), 0.9).r * 0.95; }
  void main() {
    float blur = max(0.0, log2(float(textureSize(uShape, 0).x) * uCell.z
      * length(vec2(dFdx(vAt.x), dFdy(vAt.x)))));
    // What stands out moves further when he turns, so he is a body and not a picture.
    vec2 at = vAt - vec2((formAt(vAt) - 0.35) * uYaw * 0.050, 0.0);
    at = vAt - vec2((formAt(at) - 0.35) * uYaw * 0.050, 0.0);
    vec2 inside = step(vec2(0.0), at) * step(at, vec2(1.0));
    float body = smoothstep(0.34, 0.62, textureLod(uShape, onSheet(at), blur).r) * inside.x * inside.y;
    if (body < 0.01) discard;
    float carved = textureLod(uCarving, onSheet(at), max(0.0, blur - 1.0)).r, high = formAt(at);

    vec2 d = vec2(0.0030, 0.0);
    vec2 slope = vec2(heightAt(at - d.xy) - heightAt(at + d.xy), heightAt(at - d.yx) - heightAt(at + d.yx))
      * vec2(uMirror, 1.0);
    vec3 surface = normalize(vec3(slope + vec2(uYaw * uMirror * 0.16, 0.0), 0.62));
    vec2 fromHeart = placeOnScreen() - uHeart;
    vec3 mirror = reflect(-normalize(vec3(-fromHeart * 0.5, 1.0)), surface);

    // One light walks around him and passes from one of the ten to the next. The other light is he himself.
    vec2 walk = vec2(sin(uWalk), cos(uWalk));
    float comes = smoothstep(0.10, 1.0, dot(normalize(fromHeart), walk) * 0.5 + 0.5),
      polish = smoothstep(0.35, 0.85, carved);
    float key = window(mirror, vec3(walk * 0.75 + vec2(0.0, 0.55), 0.65), 6.0, polish);
    float still = window(mirror, vec3(0.25, 0.85, 0.75), 5.0, polish),
      his = window(mirror, vec3(-normalize(fromHeart), 0.55), 6.5, polish);
    float seen = still * 0.34 + key * 0.95 * comes + his * (0.22 + 0.75 * uBurn) + 0.045;
    vec3 gold = mix(vec3(0.20, 0.070, 0.014), vec3(1.0, 0.56, 0.17), smoothstep(0.05, 0.80, carved)),
      white = vec3(1.0, 0.86, 0.62) * polish;
    vec3 light = gold * (0.05 + 1.25 * seen) * (0.40 + 0.75 * carved) + white * pow(seen, 2.2) * 0.16;
    vec3 toLamp = vec3(uLamp.xy - placeOnScreen(), 0.26);
    light += gold * WARM * window(mirror, toLamp, 8.0, polish) * uLamp.z
      * 1.5 / (1.0 + 16.0 * dot(toLamp.xy, toLamp.xy));
    float wave = (length(fromHeart) - uBlow * 1.25) / 0.10;
    light *= 1.0 + 1.6 * exp(-wave * wave) * step(0.001, uBlow) * (1.0 - uBlow);

    // Out of the gold the highest parts become solid first, still glowing. Later he becomes light again, from
    // the feet up.
    float grain = hash(floor(at * vec2(420.0, 672.0))), order = 0.62 * (1.0 - high) + 0.38 * grain;
    float solid = uCast * 1.25 - order, hot = exp(-max(solid, 0.0) * 9.0) * step(uCast, 0.999);
    float line = mix(-0.30, 1.10, uLoose), whole = (at.y - line) / 0.30 + (grain - 0.5) * 0.9;
    float here = body * smoothstep(0.0, 0.06, solid) * (uLoose > 0.0 ? smoothstep(-0.05, 0.30, whole) : 1.0);
    if (here < 0.004) discard;
    light = mix(light, vec3(1.0, 0.40, 0.09) * (0.35 + 1.3 * carved), hot * 0.85);
    if (uLoose > 0.0) light += vec3(1.0, 0.36, 0.07) * 0.55 * exp(-max(whole, 0.0) * 3.2) * (0.3 + carved);
    gl_FragColor = vec4(max(light, 0.0) * here, here);
  }`;
