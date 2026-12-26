import * as THREE from "three";
import { lifeOf, type State } from "../timeline";
import { ALONE, AVATAR_SHAPE, FACES, type Layout } from "../layout";
import { COMMON, createPicture, loadPicture, METAL, PLACED, READABLE, type Shared } from "./surface";

// The ten while they come alone, and Krishna. Each of the ten is woven out of golden threads in front of the
// silver wheel, and sparks.ts brings the grains for it. They turn a little with the mouse and the scroll, and
// what stands out moves further, so they are bodies and not pictures.

export async function createFigures(shared: Shared, state: State, isSmallDevice: boolean) {
  const small = isSmallDevice ? "-small" : "";
  const pictures = await Promise.all([
    loadPicture(`avatars${small}`),
    loadPicture(`avatars-colour${small}`),
    loadPicture("avatars-light"),
    loadPicture("avatars-form"),
    loadPicture("threads"),
    loadPicture("krishna", true),
    loadPicture("krishna-form"),
  ]);
  const [shape, colour, carving, form, threads, krishnaColour, krishnaForm] = pictures;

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
    uThreads: { value: threads },
    uFace: { value: new THREE.Vector2() },
    uCell: { value: new THREE.Vector4(0, 0, 1 / 5, 1 / 2) },
    uHeart: { value: new THREE.Vector2() },
    uYaw: { value: 0 },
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
    // `turned` is how far the visitor turns them.
    update(layout: Layout, turned: number) {
      const { wheel } = layout;
      const life = lifeOf(state.turn);
      const size = layout.alone * ALONE[life.avatar] * life.near;
      avatar.uCell.value.set(life.avatar % 5, life.avatar < 5 ? 1 : 0, 1 / 5, 1 / 2);
      avatar.uFace.value.set(FACES[life.avatar][0], FACES[life.avatar][1]);
      avatar.uPlace.value.set(0, wheel.y, size * AVATAR_SHAPE, size);
      avatar.uHeart.value.set(wheel.y, wheel.radius);
      avatar.uOut.value = life.out;
      avatar.uSide.value = life.side;
      avatar.uYaw.value = turned + life.swing;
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
      return Math.max(life.out, state.krishna * (1 - 0.45 * state.away));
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
  float coloured(float above) { return (1.0 - smoothstep(-0.016, 0.004, above)); }
  float fire(float above) { return exp(-above * above / 0.000025) + 0.25 * exp(-above * above / 0.0006); }`;

const ONE_OF_TEN = /* glsl */ `
  ${COMMON} ${METAL} ${BODY}
  uniform sampler2D uShape, uColour, uCarving, uForm, uThreads;
  uniform vec4 uCell;
  uniform vec2 uHeart;
  uniform float uYaw;
  vec2 onSheet(vec2 at) { return (uCell.xy + clamp(at, 0.002, 0.998)) * uCell.zw; }
  ${READABLE}
  float formAt(vec2 at) { return textureLod(uForm, onSheet(at), 0.0).r; }
  float shapeAt(vec2 at, float blur) {
    vec2 inside = step(vec2(0.0), at) * step(at, vec2(1.0));
    return textureLod(uShape, onSheet(at), blur).r * inside.x * inside.y;
  }
  float heightAt(vec2 at) {
    return textureLod(uForm, onSheet(at), 0.0).r * 9.0 + textureLod(uCarving, onSheet(at), 1.2).r * 0.65;
  }
  // Threads of light without an end: the middle of their picture, folded so that it has no edge
  float threadsAt(vec2 at, float wide) {
    vec2 folded = abs(fract(at) * 2.0 - 1.0) * vec2(0.40, 0.76) + vec2(0.10, 0.12);
    vec3 seen = textureLod(uThreads, folded, max(0.0, log2(wide * 1800.0))).rgb;
    return sqrt(max(seen.r, max(seen.g, seen.b))) / 0.30;
  }
  void main() {
    // Asked for first, because the graphics card cannot know the sharpness inside of a branch.
    float pixel = length(vec2(dFdx(vAt.x), dFdy(vAt.x)));
    float blur = max(0.0, log2(float(textureSize(uShape, 0).x) * uCell.z * pixel));
    // Where the eye meets his body: nearer parts have moved further to the side
    vec2 at = vAt;
    for (int i = 0; i < 4; i++) at = vAt - vec2((formAt(at) - 0.35) * uYaw * 0.060, 0.0);
    float body = smoothstep(0.30, 0.66, shapeAt(at, blur));
    vec2 d = vec2(0.0030, 0.0);
    vec2 slope = vec2(heightAt(at - d.xy) - heightAt(at + d.xy), heightAt(at - d.yx) - heightAt(at + d.yx));
    vec3 surface = normalize(vec3(slope + vec2(uYaw * 0.20, 0.0), 0.50));
    vec2 fromHeart = placeOnScreen() - vec2(0.0, uHeart.x);
    vec3 mirror = reflect(-normalize(vec3(-fromHeart * 0.5, 1.0)), surface);

    // Golden threads weave him, and then he is a statue of gold: the painted light and shadow of his picture stay,
    // so his face and his muscles can be read.
    float form = formOf(at, blur), face = faceAt(at);
    vec2 on = at * vec2(0.625, 1.0) + slope * 0.012 + vec2(uCell.x * 0.37 + uCell.y * 0.21, uTime * 0.006);
    float coarse = threadsAt(on * 1.7, pixel * 1.7), fine = threadsAt(on * 4.6 + 0.3, pixel * 4.6);
    float threads = coarse * (0.25 + 0.75 * fine);
    // Light runs through them, like blood
    float pulse = pow(0.5 + 0.5 * sin(at.y * 11.0 + sin(at.x * 7.0) * 1.6 - uTime * 1.5), 6.0);
    float edge = (1.0 - smoothstep(0.30, 0.95, shapeAt(at, blur + 2.2)));
    float key = window(mirror, vec3(uSide * 0.9, 0.62, 0.60), 5.0, 0.4);
    float burns = mix(smoothstep(0.34, 0.88, form), smoothstep(0.12, 0.95, form), face);
    float weaves = 1.0 - smoothstep(0.55, 1.0, uOut);
    float statue = 0.012 + 1.15 * pow(form, 2.3) * (0.62 + 0.75 * key);
    float web = threads * (0.045 + 0.46 * burns + 0.14 * edge);
    float strength = mix(statue * mix(0.86 + 0.22 * fine, 1.0, face) + threads * (0.05 * edge + 0.03 * pulse) * (1.0 - face),
      web, weaves * (1.0 - 0.7 * face));
    vec3 light = mix(vec3(1.0, 0.40, 0.09), vec3(1.0, 0.78, 0.44), smoothstep(0.05, 0.9, strength)) * strength;
    light += vec3(1.0, 0.70, 0.36) * burns * uLamp.z * 0.16
      / (1.0 + 14.0 * dot(uLamp.xy - placeOnScreen(), uLamp.xy - placeOnScreen()));

    // The brightest threads are there first and gone last, and the web closes from his heart to his hands
    float order = 0.50 * (1.0 - smoothstep(0.2, 2.4, threads)) + 0.38 * length((at - vec2(0.5, 0.55)) * vec2(0.8, 1.0))
      + 0.16 * (1.0 - form);
    float woven = uOut * 1.10 - order;
    light += vec3(1.0, 0.62, 0.26) * exp(-woven * woven / 0.0035) * (0.25 + 0.5 * threads) * step(uOut, 0.999);
    light *= 1.0 - uDark;
    // While he is woven, the silver behind him can still be guessed between the threads
    float here = body * smoothstep(0.0, 0.10, woven) * mix(1.0, 0.55 + 0.45 * smoothstep(0.03, 0.30, strength), weaves);
    // The wheel lies in his shadow, or its engraving would shine through him
    float shadow = smoothstep(0.05, 0.75, shapeAt(vAt, 5.0)) * 0.80 * uOut * uOut;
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
    return (1.0 - smoothstep(-0.8, 1.6, abs(from.y) - lid)) * step(abs(from.x), 14.0) * smoothstep(0.0, 0.3, uEyes);
  }
  void main() {
    float blur = max(0.0, log2(1800.0 * fwidth(vAt.y)));
    vec4 own = at(vAt, blur);
    vec2 d = vec2(0.012, 0.0);
    vec3 surface = normalize(vec3(heightAt(vAt - d.xy) - heightAt(vAt + d.xy),
      (heightAt(vAt - d.yx) - heightAt(vAt + d.yx)) * 0.55, 0.26));
    vec3 paint = toLight(own.rgb / max(own.a, 0.001));
    // The picture has a painted line of its own around him. Only the feather keeps its edge
    paint *= 1.0 - 0.75 * (1.0 - smoothstep(0.55, 0.98, at(vAt, blur + 2.4).a)) * step(vAt.x + vAt.y * 0.4, 0.93);
    paint = mix(vec3(brightness(paint)), paint, 0.80);
    // The light walks over him from one side to the other. His skin is black, so it only answers where it
    // shines.
    float key = max(dot(surface, normalize(vec3(uSide * 1.1, 0.50, 0.55))), 0.0);
    float face = (1.0 - smoothstep(0.55, 1.0, length((vAt - vec2(0.478, 0.825)) / vec2(0.085, 0.052))));
    vec3 light = paint * (0.25 + 3.4 * key) * (1.0 - 0.10 * face);
    light += vec3(0.60, 0.72, 0.90) * pow(key, 5.0) * 0.050 * (1.0 - 0.6 * face);
    float carved = pow(brightness(paint), 0.60), edge = aboveColour(carved), has = coloured(edge);
    light = mix(SILVER * (0.012 + 0.09 * key * key + 1.5 * carved * (0.15 + 0.85 * key)), light, has);
    light += (mix(SILVER * carved * 0.4, paint * 5.0, has) + 0.020) * lampOn(surface, 0.26);
    light += WARM * fire(edge) * (0.10 + 1.6 * carved);
    float rim = (1.0 - smoothstep(0.40, 0.94, at(vAt, blur + 1.8).a));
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
