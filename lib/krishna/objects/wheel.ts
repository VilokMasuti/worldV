import * as THREE from "three";
import { lifeOf, ringOf, type State } from "../timeline";
import type { Layout } from "../layout";
import { COMMON, createPicture, loadPicture, METAL, type Shared } from "./surface";

// The Sudarshana chakra: his own wheel. It is silver behind the golden avatars, and turns to gold when
// Krishna comes. It is one flat picture with five rings, and every ring turns
// on its own.
// Its bright and dark parts are read as high and low. The lights stand still and the wheel turns through them,
// so every blade flashes when it comes by, like real metal. It can give its light away ring by ring, and get it
// back.

const RING_ENDS = [0.271, 0.543, 0.684, 0.874, 1]; // the clean lines between two rings
const TURNS = [-0.55, 0.35, -0.22, 1, 1]; // compared with the blades. Below 0 a ring turns the other way
const SPEED = 0.1; // radians in a second
const AROUND = 1.02; // a little room around the blades

export async function createWheel(shared: Shared, state: State, isSmallDevice: boolean) {
  const picture = await loadPicture(isSmallDevice ? "chakra-small" : "chakra");
  const uniforms = {
    ...shared,
    uPicture: { value: picture },
    uPlace: { value: new THREE.Vector2() },
    uAngles: { value: TURNS.map(() => 0) },
    uThere: { value: TURNS.map(() => 1) },
    uSweep: { value: 0 },
    uLight: { value: 0 },
    uBurn: { value: 0 },
    uGold: { value: 0 },
    uCrowd: { value: 0 },
    uTilt: { value: new THREE.Vector2() },
    uGlow: { value: 0 },
  };
  const mesh = createPicture(
    uniforms,
    /* glsl */ `
    uniform vec2 uPlace, uScreen, uTilt;
    varying vec2 vAt;
    void main() {
      vAt = position.xy * 2.0 * ${AROUND.toFixed(1)};
      // A heavy disc in space: it turns around its upright and its level axis, and what is further away is smaller
      vec3 on = vec3(vAt.x * cos(uTilt.x), vAt.y, -vAt.x * sin(uTilt.x));
      on = vec3(on.x, on.y * cos(uTilt.y) - on.z * sin(uTilt.y), on.y * sin(uTilt.y) + on.z * cos(uTilt.y));
      float far = 1.0 - on.z * 0.34 + 0.10 * min(1.0, abs(uTilt.y) * 4.0);
      vec2 screen = vec2(0.0, uPlace.x) * far + on.xy * uPlace.y;
      gl_Position = vec4(screen.x * 2.0 * uScreen.y / uScreen.x, screen.y * 2.0 - far, 0.0, far);
    }`,
    /* glsl */ `
    ${COMMON} ${METAL}
    uniform sampler2D uPicture;
    uniform float uAngles[5], uThere[5], uSweep, uLight, uBurn, uGold, uCrowd, uGlow;
    varying vec2 vAt;
    const float ENDS[5] = float[](${RING_ENDS.map((end) => end.toFixed(3)).join(", ")});
    void main() {
      float away = length(vAt), blur = max(0.0, log2(0.5 * float(textureSize(uPicture, 0).x) * fwidth(vAt.y)));
      if (away > 1.0) discard; // there is no glow around it
      int ring = 0;
      for (int i = 0; i < 4; i++) if (away > ENDS[i]) ring = i + 1;
      float c = cos(uAngles[ring]), s = sin(uAngles[ring]);
      mat2 back = mat2(c, -s, s, c); // from the screen into the picture
      #define SEEN(at, much) textureLod(uPicture, back * (at) * 0.5 + 0.5, much)
      #define HEIGHT(at) dot(SEEN(at, max(1.2, blur)), vec4(0.25, 0.25, 0.25, 0.55))
      vec4 own = SEEN(vAt, blur);
      vec2 d = vec2(0.005, 0.0);
      vec2 slope = vec2(HEIGHT(vAt - d.xy) - HEIGHT(vAt + d.xy),
        HEIGHT(vAt - d.yx) - HEIGHT(vAt + d.yx)) / (2.0 * d.x) * 0.135;
      vec3 surface = normalize(vec3(slope * own.a, 1.0));
      float bright = dot(own.rgb, vec3(0.333)), polish = smoothstep(0.30, 0.75, bright);
      // What lies deep between higher parts gets less light. That is what makes it thick
      float deep = clamp(1.0 - 3.2 * (HEIGHT(vAt) * -1.0 + dot(SEEN(vAt, blur + 3.5), vec4(0.25, 0.25, 0.25, 0.55))), 0.12, 1.25);
      vec3 view = normalize(vec3(-vAt * 0.30, 1.0)), mirror = reflect(-view, surface);
      // The light walks around the wheel: first only a few blades catch it, then its whole side.
      vec2 from = vec2(sin(uSweep - 1.1), cos(uSweep - 1.1));
      float side = smoothstep(-1.05, 0.75, dot(vAt / max(away, 0.25), from) * min(away * 1.6, 1.0)
        + uLight * 0.95 - 0.70);
      float seen = window(mirror, vec3(from * 0.95, 0.55), 9.0, polish) * 1.35
        + window(mirror, vec3(from.y, -from.x, 0.55) * vec3(0.9, 0.9, 1.0), 13.0, polish) * 0.50
        + exp((dot(mirror, normalize(vec3(-from, 0.5))) - 1.0) * 9.0) * 0.16 + 0.035;
      // His picture gives every engraved line, and the metal is silver: cold, nearly black where no light falls,
      // and white where it is polished.
      vec3 metal = vec3(0.74, 0.83, 0.96) * pow(brightness(toLight(own.rgb)), 0.62) * 1.45 * deep,
        white = vec3(0.92, 0.96, 1.0) * polish * deep;
      // The gold runs from its middle out to the blades
      float golden = smoothstep(0.0, 0.25, uGold * 1.25 - away);
      metal = mix(metal, toLight(own.rgb) * vec3(1.34, 1.06, 0.66), golden);
      white = mix(white, vec3(1.0, 0.86, 0.62) * polish * 0.5, golden);
      vec3 shines = (metal * (0.12 + 3.6 * seen) + white * pow(seen, 1.8) * 0.50) * side * uLight
        * (1.0 + (0.3 + 0.7 * golden) * uBurn);
      // The lamp in the visitor's hand has a reflection of its own.
      vec3 toLamp = normalize(vec3(uLamp.xy - placeOnScreen(), 0.34));
      float lamp = uLamp.z / (1.0 + 14.0 * dot(uLamp.xy - placeOnScreen(), uLamp.xy - placeOnScreen()));
      shines += metal * WARM * (window(mirror, toLamp, 14.0, polish) * 1.6 + 0.15) * lamp * uLight;
      // Behind a body the wheel is calmer, so the body can be read.
      shines *= mix(1.0, 0.42, uCrowd * (1.0 - smoothstep(0.62, 0.98, away)));
      // The golden one in front of it shines on it, and every engraved line around him answers
      float falls = max(dot(surface, normalize(vec3(-vAt, 0.42))), 0.0);
      shines += (metal + 0.02) * vec3(1.0, 0.55, 0.18) * falls * falls * uGlow * 1.5 * exp(-away * away * 2.6);
      shines *= 1.0 - uDark;
      // A ring that comes or goes is glowing, grain by grain and not as one piece.
      vec2 on = back * vAt;
      float grain = 0.55 * hash(floor(on * 330.0)) + 0.45 * hash(floor(on * 46.0)),
        solid = uThere[ring] * 1.25 - grain;
      shines = mix(shines, vec3(1.0, 0.42, 0.10) * (0.25 + 1.5 * bright) * (1.0 - uDark),
        exp(-max(solid, 0.0) * 8.0) * step(uThere[ring], 0.999) * 0.85);
      // It covers the face behind it
      float here = own.a * smoothstep(0.0, 0.25, uLight) * smoothstep(0.0, 0.05, solid);
      gl_FragColor = vec4(max(shines, 0.0) * here, here);
    }`,
    1,
  );
  let angle = 0;

  return {
    mesh,
    // `crowd` is how much stands in front of its middle. `push` is how far the weight of the scroll has
    // turned it.
    update({ wheel }: Layout, seconds: number, push: number, crowd: number) {
      angle -= SPEED * state.spin * seconds; // clockwise, the way its blades point
      const rings = TURNS.map((_, ring) => ringOf(state.forge, ring));
      uniforms.uAngles.value = TURNS.map(
        (turn, ring) => (angle - state.turned - push) * turn + rings[ring].lean,
      );
      uniforms.uThere.value = rings.map(({ there }) => there);
      uniforms.uPlace.value.set(wheel.y, wheel.radius);
      uniforms.uSweep.value = state.sweep;
      uniforms.uLight.value = state.wheel;
      uniforms.uBurn.value = state.burn;
      uniforms.uGold.value = state.gold;
      uniforms.uCrowd.value = crowd;
      // It leans back while one of the ten comes forward out of it, once to the left and once to the right
      const life = lifeOf(state.turn);
      uniforms.uTilt.value.set(life.out * (life.avatar % 2 ? -0.34 : 0.34), life.out * -0.24);
      uniforms.uGlow.value = life.out;
      mesh.visible = state.wheel > 0;
    },
    dispose() {
      picture.dispose();
    },
  };
}
