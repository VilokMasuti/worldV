import * as THREE from "three";
import { BROW, LID_CLOSED, LID_OPEN, LOWER_LID, type Line } from "./eyelidLines";
import { createSpring } from "../springs";
import type { State } from "../timeline";
import { createLayout } from "../layout";
import { COMMON, createPicture, loadPicture, WHOLE_SCREEN, type Shared } from "./surface";

// His face. There are two pictures of it, eyes open and eyes closed.
// A plain fade between them would look like a ghost. So the edge of the upper lid really travels from one
// line to the other,
// pulls the skin above it along, carries its lashes, and uncovers the eye.
// The lamp in the visitor's hand lights his skin, and he sees it: his eyes follow the mouse. Without one they
// stand still.

const POINTS = 256; // on every line
const SHAPE = 16 / 9; // of the pictures

// A smooth curve through the points.
function heightOf(line: Line, u: number) {
  const last = line.length - 1;
  if (u <= line[0][0]) return line[0][1];
  if (u >= line[last][0]) return line[last][1];
  const i = line.findIndex(([x]) => x > u) - 1;
  const slope = (k: number) => {
    const before = line[Math.max(0, k - 1)];
    const after = line[Math.min(last, k + 1)];
    return (after[1] - before[1]) / (after[0] - before[0]);
  };
  const [x0, y0] = line[i];
  const [x1, y1] = line[i + 1];
  const width = x1 - x0;
  const t = (u - x0) / width;
  return (
    y0 * (1 + 2 * t) * (1 - t) ** 2 +
    slope(i) * width * t * (1 - t) ** 2 +
    y1 * t * t * (3 - 2 * t) +
    slope(i + 1) * width * t * t * (t - 1)
  );
}

function drawLines() {
  const numbers = new Float32Array(POINTS * 4);
  for (let i = 0; i < POINTS; i++)
    [LID_OPEN, LID_CLOSED, LOWER_LID, BROW].forEach((line, k) => {
      numbers[i * 4 + k] = heightOf(line, (i + 0.5) / POINTS);
    });
  // Every phone can blend these, but not whole floats
  const half = Uint16Array.from(numbers, (number) => THREE.DataUtils.toHalfFloat(number));
  const texture = new THREE.DataTexture(half, POINTS, 1, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Eyes that find something and rest on it, without swinging
const LOOK = { mass: 1, stiffness: 42, damping: 14 };

export async function createFace(shared: Shared, state: State, isSmallDevice: boolean) {
  const small = isSmallDevice ? "-small" : "";
  const [open, closed, form] = await Promise.all(
    [`face-open${small}`, `face-closed${small}`, "face-form"].map((name) => loadPicture(name)),
  );
  const lines = drawLines();
  const uniforms = {
    ...shared,
    uOpen: { value: open },
    uClosed: { value: closed },
    uForm: { value: form },
    uLines: { value: lines },
    uPlace: { value: new THREE.Vector2() },
    uLook: { value: new THREE.Vector2() },
    uTilak: { value: 1 },
    uLids: { value: 0 },
    uFace: { value: 0 },
    uGaze: { value: 0 },
    uNear: { value: 0 },
  };
  const mesh = createPicture(
    uniforms,
    WHOLE_SCREEN,
    /* glsl */ `
    ${COMMON}
    uniform sampler2D uOpen, uClosed, uForm, uLines;
    uniform vec2 uPlace, uLook;
    uniform float uLids, uFace, uGaze, uNear, uTilak;
    const vec2 LEFT = vec2(0.2790, 0.412), RIGHT = vec2(0.7445, 0.412),
      SQUARE = vec2(${SHAPE.toFixed(4)}, 1.0);
    void main() {
      vec2 at = vec2(0.517, 0.405) + (placeOnScreen() - vec2(0.0, uPlace.x)) / uPlace.y
        * vec2(1.0, ${SHAPE.toFixed(4)});
      if (at.x <= 0.0 || at.x >= 1.0 || at.y <= 0.0 || at.y >= 1.0) discard;
      float blur = max(0.0, log2(float(textureSize(uOpen, 0).x) / uScreen.y / uPlace.y));
      #define OPEN(v) textureLod(uOpen, vec2(at.x, v), blur).rgb
      #define CLOSED(v) textureLod(uClosed, vec2(at.x, v), blur).rgb

      vec2 left = (at - uLook - LEFT) * SQUARE, right = (at - uLook - RIGHT) * SQUARE, eye = at.x < 0.517
        ? left : right;
      float near = dot(eye, eye);
      vec4 line = texture2D(uLines, vec2(at.x, 0.5));
      float edge = mix(line.y, line.x, uLids), brow = line.w;
      vec3 seen;
      if (at.y >= brow) seen = mix(CLOSED(at.y), OPEN(at.y), smoothstep(0.0, 1.0, uLids));
      else {
        // The skin between the edge of the lid and the brow is stretched when the lid goes down.
        float up = max(0.0, at.y - edge) / (brow - edge);
        vec3 lid = mix(CLOSED(mix(line.y, brow, up)), OPEN(mix(line.x, brow, up)),
          smoothstep(0.30, 0.95, uLids));
        // The eyeball turns: the iris moves, and the skin around the eye stays where it is.
        float turns = (1.0 - smoothstep(0.005, 0.022, near)) * smoothstep(line.z, line.z + 0.035, at.y);
        vec3 below = mix(CLOSED(at.y), textureLod(uOpen, at - uLook * turns, blur).rgb,
          smoothstep(0.0, 0.28, uLids));
        float under = edge - at.y, moving = smoothstep(0.0, 0.10, uLids)
          * (1.0 - smoothstep(0.62, 0.97, uLids));
        // The lid throws a soft shadow on the eye.
        float isEye = smoothstep(-0.002, 0.004, at.y - line.z);
        below *= 1.0 - isEye * (1.0 - smoothstep(0.0, 0.060, under)) * 0.75
          * (1.0 - smoothstep(0.55, 1.0, uLids));
        // Its lashes hang on the edge and get shorter while they turn up.
        float root = line.y - max(under, 0.0) / mix(1.0, 0.45, uLids);
        float skin = brightness(textureLod(uClosed, vec2(at.x, line.y - 0.10), 6.0).rgb);
        float lash = (1.0 - smoothstep(0.10, 0.75, brightness(CLOSED(root)) / max(skin, 0.02)))
          * (1.0 - smoothstep(0.07, 0.12, line.y - root));
        below *= 1.0 - lash * moving * step(0.004, line.x - line.y);
        seen = mix(lid, below, smoothstep(-0.0015, 0.0015, under));
      }
      float isGold = smoothstep(0.10, 0.45, seen.r - seen.b);
      vec3 paint = toLight(seen);
      // The gold of the tilak burns up to this line. Above it, it is cold metal, and the line itself is hot.
      float tilak = isGold * (1.0 - smoothstep(0.075, 0.095, abs(at.x - 0.517))), burns = mix(0.34, 1.08, uTilak);
      float hot = tilak * exp(-pow((at.y - burns) * 26.0, 2.0)) * (1.0 - smoothstep(0.9, 1.0, uTilak));
      paint *= mix(1.0, 0.07, tilak * smoothstep(burns - 0.03, burns + 0.03, at.y));

      // The moon of the picture, and the warm lamp that the visitor carries. It shines on the side that looks
      // towards it.
      vec3 shape = texture2D(uForm, at).rgb,
        surface = normalize(vec3((shape.xy * 2.0 - 1.0) * vec2(1.0, 1.0), 0.55));
      vec3 lamp = lampOn(surface, 0.30 - 0.12 * shape.z);
      float polish = smoothstep(0.10, 0.42, brightness(seen)); // where his skin shines
      vec3 light = paint * (1.0 - 0.55 * isGold) * (1.05 + lamp * (1.7 + 1.3 * polish)) + lamp * 0.010;
      // The tilak is real gold
      light += paint * isGold * step(brow, at.y + 0.25) * (0.10 + 0.7 * brightness(lamp));
      light += WARM * hot * 1.6;

      // His eyes. The gold in them burns by itself, and our lamp is a small light in both of them.
      float isIris = (1.0 - smoothstep(0.0052, 0.0082, near)) * smoothstep(-0.001, 0.003, edge - at.y)
        * step(line.z, at.y);
      vec3 eyes = paint * isIris * uGaze * (0.9 + 1.5 * isGold);
      vec2 to = vec2(-0.004, 0.004); // it stands still in the iris, and only moves with it
      float spark = exp(-dot(eye - to, eye - to) * 42000.0) + 0.16 * exp(-dot(eye - to, eye - to) * 5200.0);
      eyes += vec3(1.0, 0.80, 0.52) * spark * isIris * uGaze * uLamp.z * 1.7;

      // The night around him: his face comes out of it softly on all sides.
      vec2 from = (at - vec2(0.517, 0.47)) / vec2(0.515, 0.57);
      float away = length(from), night = (1.0 - smoothstep(0.45, 1.02, away)) * smoothstep(0.0, 0.16, at.y)
        * smoothstep(0.0, 0.08, 1.0 - at.y);
      // Behind Krishna it is darker, so he keeps his shape
      float middle = 1.0 - 0.9 * uNear * exp(-pow(abs(at.x - 0.517) * 6.0, 2.0));
      gl_FragColor = vec4(max((light * uFace * (1.0 - uDark) + eyes) * night * middle, 0.0), 1.0);
    }`,
    0,
  );

  const lookX = createSpring(LOOK);
  const lookY = createSpring(LOOK);
  return {
    mesh,
    // `hand` is where the mouse is. Without one he looks straight at us.
    update(aspect: number, seconds: number, hand?: { x: number; y: number }) {
      const { face: alone, behind } = createLayout(aspect);
      const { near } = state;
      const eyes = alone.y + (behind.y - alone.y) * near;
      // The same share in every second looks like one calm movement
      uniforms.uPlace.value.set(eyes, alone.width * (behind.width / alone.width) ** near);
      const limit = (value: number) => Math.max(-1, Math.min(1, value));
      uniforms.uLook.value.set(
        lookX.move(hand ? limit(hand.x * 1.7) : 0, seconds) * 0.014,
        lookY.move(hand ? limit((hand.y - eyes) * 1.7) : 0, seconds) * 0.009,
      );
      uniforms.uTilak.value = state.tilak;
      uniforms.uLids.value = state.lids;
      uniforms.uFace.value = state.face;
      uniforms.uGaze.value = state.gaze;
      uniforms.uNear.value = near;
      mesh.visible = Math.max(state.face, state.gaze) > 0;
      return eyes;
    },
    dispose() {
      [open, closed, form, lines].forEach((texture) => texture.dispose());
    },
  };
}
