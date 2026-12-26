import * as THREE from "three";
import type { State } from "../timeline";
import { AVATAR_SHAPE, FACES, isMirrored, type Layout } from "../layout";
import { COMMON, createPicture, loadPicture, METAL, READABLE, type Shared } from "./surface";

// The ten behind him, in their own colours. They become solid out of the gold that the wheel has thrown off,
// and further down they are only grains of light.
// Every point has a slope, so the light that walks around him runs over their arms and faces.

export async function createStatues(shared: Shared, state: State, isSmallDevice: boolean) {
  const small = isSmallDevice ? "-small" : "";
  const pictures = await Promise.all(
    [`avatars${small}`, `avatars-colour${small}`, "avatars-light", "avatars-form"].map((name) =>
      loadPicture(name),
    ),
  );
  const [shape, colour, carving, form] = pictures;
  const statues = Array.from({ length: 10 }, (_, avatar) => {
    const uniforms = {
      ...shared,
      uShape: { value: shape },
      uColour: { value: colour },
      uCarving: { value: carving },
      uForm: { value: form },
      uCell: { value: new THREE.Vector4(avatar % 5, avatar < 5 ? 1 : 0, 1 / 5, 1 / 2) },
      uPlace: { value: new THREE.Vector4() },
      uFace: { value: new THREE.Vector2(...FACES[avatar]) },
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
    // In their arch the lower ones stand in front of the higher ones, so no face is covered
    const order = 3 + 0.1 * (avatar < 5 ? 4 - avatar : avatar - 5);
    return { uniforms, mesh: createPicture(uniforms, STANDS, ONE_BEHIND_HIM, order) };
  });

  return {
    meshes: statues.map(({ mesh }) => mesh),
    // `sway` is the weight of all ten when the visitor scrolls. They stand still, and only lean a little under
    // it.
    update(layout: Layout, sway: number) {
      const time = shared.uTime.value;
      statues.forEach(({ uniforms, mesh }, avatar) => {
        const { x, y, height, lean, pair } = layout.ten[avatar];
        const late = pair * 0.07;
        uniforms.uPlace.value.set(x, y, height * AVATAR_SHAPE, height);
        uniforms.uHeart.value.set(0, layout.heart);
        uniforms.uLean.value = lean - sway * 0.4;
        uniforms.uYaw.value = (sway * 6 - Math.sign(x) * 0.25) * uniforms.uMirror.value;
        uniforms.uCast.value = Math.min(1, Math.max(0, state.cast * 1.35 - late));
        uniforms.uLoose.value = state.loose;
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

const ONE_BEHIND_HIM = /* glsl */ `
  ${COMMON} ${METAL}
  uniform sampler2D uShape, uColour, uCarving, uForm;
  uniform vec4 uCell;
  uniform vec2 uHeart;
  uniform float uMirror, uCast, uLoose, uYaw, uWalk, uBurn, uBlow;
  varying vec2 vAt;
  vec2 onSheet(vec2 at) { return (uCell.xy + clamp(at, 0.003, 0.997)) * uCell.zw; }
  float formAt(vec2 at) { return textureLod(uForm, onSheet(at), 0.0).r; }
  float heightAt(vec2 at) { return formAt(at) * 9.0 + textureLod(uCarving, onSheet(at), 0.9).r * 0.95; }
  ${READABLE}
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
    float seen = still * 0.42 + key * 0.95 * mix(0.35, 1.0, comes) + his * (0.22 + 0.75 * uBurn) + 0.05;
    // Their own colours. Where they are formed they are brighter, so every face can be read
    float form = formOf(at, blur), face = faceAt(at);
    vec3 own = toLight(textureLod(uColour, onSheet(at), blur).rgb) * mix(0.62, 1.75, smoothstep(0.25, 0.80, form));
    float above = max(dot(surface, normalize(vec3(walk.x * 0.4, 0.65, 0.60))), 0.0),
      inner = max(dot(surface, normalize(vec3(-fromHeart * 1.6, 0.30))), 0.0);
    vec3 light = own * (0.34 + 1.25 * above + 0.35 * comes * key * (1.0 - 0.6 * face) + 0.45 * face
      + WARM * inner * (0.55 + 0.9 * uBurn));
    light += (own + 0.015) * WARM * pow(1.0 - surface.z, 2.0) * 0.9;
    // Single grains of light in them. Further down there are more, until only grains are left
    vec2 grid = at * vec2(94.0, 150.0), one = floor(grid), from = fract(grid) - 0.5;
    float luck = hash(one), twinkle = 0.5 + 0.5 * sin(uTime * mix(0.8, 2.4, hash(one + 7.0)) + luck * 90.0);
    float dust = exp(-dot(from, from) * 14.0) * (1.0 - 0.8 * face), low = (1.0 - smoothstep(0.12, 0.55, at.y));
    light *= mix(1.0, 0.35 + 1.3 * dust, 0.75 * low);
    light += mix(own * 2.0, vec3(1.0, 0.46, 0.14), 0.45 + 0.4 * low) * dust * step(0.88 - 0.35 * low, luck)
      * twinkle * twinkle * 0.8;
    vec3 gold = vec3(1.0, 0.62, 0.26) * (0.2 + own);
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
    // Behind him their feet go over into the dark, so all of them belong to one body
    here *= smoothstep(0.02, 0.42, at.y + (grain - 0.5) * 0.24);
    if (here < 0.004) discard;
    light = mix(light, vec3(1.0, 0.40, 0.09) * (0.35 + 1.3 * carved), hot * 0.85);
    if (uLoose > 0.0) light += vec3(1.0, 0.36, 0.07) * 0.55 * exp(-max(whole, 0.0) * 3.2) * (0.3 + carved);
    gl_FragColor = vec4(max(light, 0.0) * here, here);
  }`;
