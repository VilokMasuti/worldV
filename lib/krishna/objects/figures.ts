import * as THREE from "three";
import { lifeOf, type State } from "../timeline";
import { AVATAR_SHAPE, type Layout } from "../layout";
import { COMMON, createPicture, loadPicture, PLACED, type Shared } from "./surface";

// The ten while they come alone, and Krishna. Each of them presses out of the wheel as plain stone, at the
// place where he stays, and nobody moves.
// Then the colour climbs over him from below.

export async function createFigures(shared: Shared, state: State, isSmallDevice: boolean) {
  const small = isSmallDevice ? "-small" : "";
  const pictures = await Promise.all([
    loadPicture(`avatars${small}`),
    loadPicture(`avatars-colour${small}`),
    loadPicture("avatars-light"),
    loadPicture("avatars-form"),
    loadPicture("krishna", true),
    loadPicture("krishna-form"),
  ]);
  const [shape, colour, carving, form, krishnaColour, krishnaForm] = pictures;

  const createBody = () => ({
    ...shared,
    uPlace: { value: new THREE.Vector4() },
    uOut: { value: 0 },
    uClimb: { value: 0 },
    uSide: { value: 0 },
    uBurn: { value: 0 },
  });
  const avatar = {
    ...createBody(),
    uShape: { value: shape },
    uColour: { value: colour },
    uCarving: { value: carving },
    uForm: { value: form },
    uCell: { value: new THREE.Vector4(0, 0, 1 / 5, 1 / 2) },
    uHeart: { value: new THREE.Vector2() },
  };
  const alone = createPicture(avatar, PLACED, ONE_OF_TEN, 13);
  const krishna = {
    ...createBody(),
    uColour: { value: krishnaColour },
    uForm: { value: krishnaForm },
    uEyes: { value: 0 },
    uLit: { value: 0 },
  };
  const him = createPicture(krishna, PLACED, KRISHNA, 14);

  return {
    meshes: [alone, him],
    // Gives back how much stands in front of the wheel.
    update(layout: Layout) {
      const { wheel, alone: size } = layout;
      const life = lifeOf(state.turn);
      avatar.uCell.value.set(life.avatar % 5, life.avatar < 5 ? 1 : 0, 1 / 5, 1 / 2);
      avatar.uPlace.value.set(0, wheel.y, size * AVATAR_SHAPE, size);
      avatar.uHeart.value.set(wheel.y, wheel.radius);
      avatar.uOut.value = life.out;
      avatar.uSide.value = life.side;
      avatar.uClimb.value = wheel.y + size * (life.colour * 1.1 - 0.55);
      alone.visible = life.out > 0;

      const { x, y, width, height } = layout.krishna;
      const feet = y - height / 2 - 0.02;
      krishna.uPlace.value.set(x, y, width, height);
      krishna.uOut.value = state.krishna;
      krishna.uClimb.value = feet + state.colour * (height * 1.08 + 0.04); // from his feet to the feather
      krishna.uSide.value = state.side;
      krishna.uEyes.value = state.eyes;
      krishna.uBurn.value = state.burn;
      krishna.uLit.value = state.loose > 0 ? state.feed * (1 - 0.6 * state.drained) : 0;
      him.visible = state.krishna > 0;
      return Math.max(life.out, state.krishna * (1 - state.away));
    },
    dispose() {
      pictures.forEach((picture) => picture.dispose());
    },
  };
}

// What all of them share. `coloured` is 1 where the colour has already been, and where it climbs just now
// there is a thin line of fire.
const BODY = /* glsl */ `
  uniform float uOut, uClimb, uSide, uBurn;
  varying vec2 vAt;
  // What is highest comes first
  float pressedOut(float height) {
    return smoothstep(0.0, 0.5, uOut * 1.5 - (1.0 - height));
  }
  // The edge of the colour is never a straight line: it runs ahead in the folds, like fire on paper.
  float aboveColour(float carved) {
    vec2 at = placeOnScreen();
    return at.y - uClimb + 0.013 * sin(at.x * 41.0 + uTime * 0.7) + 0.008 * sin(at.x * 97.0 - uTime * 1.1)
      + (carved - 0.4) * 0.045;
  }
  float coloured(float above) { return smoothstep(0.004, -0.016, above); }
  float fire(float above) { return exp(-above * above / 0.000025) + 0.25 * exp(-above * above / 0.0006); }`;

const ONE_OF_TEN = /* glsl */ `
  ${COMMON} ${BODY}
  uniform sampler2D uShape, uColour, uCarving, uForm;
  uniform vec4 uCell;
  uniform vec2 uHeart;
  vec2 onSheet(vec2 at) { return (uCell.xy + clamp(at, 0.002, 0.998)) * uCell.zw; }
  float shapeAt(vec2 at, float blur) {
    vec2 inside = step(vec2(0.0), at) * step(at, vec2(1.0));
    return textureLod(uShape, onSheet(at), blur).r * inside.x * inside.y;
  }
  float heightAt(vec2 at) {
    return textureLod(uForm, onSheet(at), 0.0).r * 9.0 + textureLod(uCarving, onSheet(at), 1.2).r * 0.65;
  }
  void main() {
    // Asked for first, because the graphics card cannot know the sharpness inside of a branch.
    float blur = max(0.0, log2(float(textureSize(uShape, 0).x) * uCell.z
      * length(vec2(dFdx(vAt.x), dFdy(vAt.x)))));
    float body = smoothstep(0.30, 0.66, shapeAt(vAt, blur));
    vec3 own = toLight(textureLod(uColour, onSheet(vAt), blur).rgb);
    float carved = textureLod(uCarving, onSheet(vAt), blur).r;
    vec2 d = vec2(0.0035, 0.0);
    vec2 slope = vec2(heightAt(vAt - d.xy) - heightAt(vAt + d.xy),
      heightAt(vAt - d.yx) - heightAt(vAt + d.yx));
    vec3 surface = normalize(vec3(slope, 0.60));
    vec2 fromHeart = placeOnScreen() - vec2(0.0, uHeart.x);

    float tone = brightness(own);
    vec3 painted = mix(SILVER * (0.02 + 0.95 * tone), own * 1.35, 0.90);
    vec3 stone = SILVER * (0.05 + 0.55 * toLight(vec3(carved)));
    float edge = aboveColour(carved);
    vec3 skin = mix(stone, painted, coloured(edge));
    float above = max(dot(surface, normalize(vec3(uSide * 1.1, 0.62, 0.50))), 0.0),
      inner = max(dot(surface, normalize(vec3(-fromHeart * 1.6, 0.30))), 0.0);
    vec3 light = skin * (0.07 + 1.05 * above + vec3(1.0, 0.72, 0.42) * inner * (0.34 + 1.3 * uBurn));
    light += skin * lampOn(surface, 0.30) * 1.6;
    light += WARM * fire(edge) * (0.10 + 1.3 * carved * carved);
    light *= 1.0 - uDark;

    float there = pressedOut(textureLod(uForm, onSheet(vAt), 0.0).r);
    float here = body * there, shadow = smoothstep(0.05, 0.75, shapeAt(vAt, 5.0)) * 0.90 * uOut * uOut;
    if (max(here, shadow) < 0.003) discard;
    gl_FragColor = vec4(max(light, 0.0) * here, here + (1.0 - here) * shadow);
  }`;

const KRISHNA = /* glsl */ `
  ${COMMON} ${BODY}
  uniform sampler2D uColour, uForm;
  uniform float uEyes, uLit;
  vec4 at(vec2 place, float blur) {
    vec2 inside = step(vec2(0.0), place) * step(place, vec2(1.0));
    return textureLod(uColour, place, blur) * inside.x * inside.y;
  }
  float heightAt(vec2 place) { return textureLod(uForm, clamp(place, 0.0, 1.0), 1.5).r; }
  // One of his eyes: an almond that opens from a line, measured in pixels of his picture.
  float eye(vec2 middle, float outside) {
    vec2 from = (vAt - middle) * vec2(996.0, 1800.0);
    from.y -= from.x * 0.13 * outside; // the outer corner is a little higher
    float lid = 6.0 * uEyes * (1.0 - from.x * from.x / 196.0);
    return smoothstep(1.6, -0.8, abs(from.y) - lid) * step(abs(from.x), 14.0) * smoothstep(0.0, 0.3, uEyes);
  }
  void main() {
    float blur = max(0.0, log2(1800.0 * fwidth(vAt.y)));
    vec4 own = at(vAt, blur);
    vec2 d = vec2(0.012, 0.0);
    vec3 surface = normalize(vec3(heightAt(vAt - d.xy) - heightAt(vAt + d.xy),
      (heightAt(vAt - d.yx) - heightAt(vAt + d.yx)) * 0.55, 0.26));
    vec3 paint = toLight(own.rgb / max(own.a, 0.001));
    // The picture has a painted line of its own around him. Only the feather keeps its edge
    paint *= 1.0 - 0.75 * smoothstep(0.98, 0.55, at(vAt, blur + 2.4).a) * step(vAt.x + vAt.y * 0.4, 0.93);
    paint = mix(vec3(brightness(paint)), paint, 0.80);
    // The light walks over him from one side to the other. His skin is black, so it only answers where it
    // shines.
    float key = max(dot(surface, normalize(vec3(uSide * 1.1, 0.50, 0.55))), 0.0);
    float face = smoothstep(1.0, 0.55, length((vAt - vec2(0.478, 0.825)) / vec2(0.085, 0.052)));
    vec3 light = paint * (0.25 + 3.4 * key) * (1.0 - 0.10 * face);
    light += vec3(0.60, 0.72, 0.90) * pow(key, 5.0) * 0.050 * (1.0 - 0.6 * face);
    float carved = pow(brightness(paint), 0.60), edge = aboveColour(carved), has = coloured(edge);
    light = mix(SILVER * (0.012 + 0.09 * key * key + 1.5 * carved * (0.15 + 0.85 * key)), light, has);
    light += (mix(SILVER * carved * 0.4, paint * 5.0, has) + 0.020) * lampOn(surface, 0.26);
    light += WARM * fire(edge) * (0.10 + 1.6 * carved);
    float rim = smoothstep(0.94, 0.40, at(vAt, blur + 1.8).a);
    light += GOLD * rim * (0.03 + 0.25 * max(surface.y, 0.0)) * (0.6 + 0.6 * uBurn);
    light *= 1.0 + 0.6 * uBurn;
    // While the light of the ten goes into his heart, it shines on the edges of his muscles around it, and
    // his skin stays black. It beats slowly.
    vec2 toHeart = (vAt - vec2(0.460, 0.732)) * vec2(0.553, 1.0);
    vec3 near = normalize(vec3(-toHeart, 0.10));
    light += vec3(1.0, 0.60, 0.26) * (paint * 1.5 + 0.004) * pow(max(dot(surface, near), 0.0), 2.0)
      * exp(-dot(toHeart, toHeart) * 46.0) * uLit * (0.85 + 0.20 * sin(uTime * 1.7));
    light *= 1.0 - uDark;
    // In the dark his eyes are the only lamp, and they light his own face.
    vec2 toLeft = (vAt - vec2(0.4491, 0.8306)) * vec2(0.553, 1.0),
      toRight = (vAt - vec2(0.4976, 0.8306)) * vec2(0.553, 1.0);
    light += vec3(1.0, 0.72, 0.40) * (paint * 3.0 + 0.004)
      * (exp(-dot(toLeft, toLeft) * 900.0) + exp(-dot(toRight, toRight) * 900.0)) * uEyes * (0.12 + uDark);
    light = mix(light, vec3(1.0, 0.90, 0.72) * (2.4 + 2.0 * uBurn + 6.0 * uDark),
      max(eye(vec2(0.4491, 0.8306), -1.0), eye(vec2(0.4976, 0.8306), 1.0)));
    // He stands in front of the wheel, so he darkens it
    float here = own.a * pressedOut(heightAt(vAt)),
      shadow = smoothstep(0.02, 0.8, at(vAt, 6.0).a) * 0.70 * uOut * uOut;
    if (max(here, shadow) < 0.003) discard;
    gl_FragColor = vec4(max(light, 0.0) * here, here + (1.0 - here) * shadow);
  }`;
