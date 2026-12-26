import * as THREE from "three";
import { createPicture, WHOLE_SCREEN, type Shared } from "./surface";

// Real light in, the colours of a screen out. Like film: bright gold gets paler, not flat.
const FILM = /* glsl */ `
  vec3 develop(vec3 light) {
    light *= 1.15;
    light = clamp((light * (2.51 * light + 0.03)) / (light * (2.43 * light + 0.59) + 0.14), 0.0, 1.0);
    return mix(light * 12.92, 1.055 * pow(max(light, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, light));
  }`;

// The lens between the page and the visitor. The scene is painted with real light, brighter than any screen
// can show.
// The lens can be out of focus, lets very bright gold shine a little into its surroundings, and develops
// everything like film.
export function createLens(shared: Shared) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const uniforms = {
    uScreen: shared.uScreen,
    uScene: { value: target.texture },
    uBlur: { value: 0 },
    uFocus: { value: new THREE.Vector2(0, 0.5) },
  };
  const mesh = createPicture(
    uniforms,
    WHOLE_SCREEN,
    /* glsl */ `
    ${FILM}
    uniform sampler2D uScene;
    uniform vec2 uScreen, uFocus;
    uniform float uBlur;
    // Nine looks into a smaller copy of the picture, so its large pixels cannot be seen.
    vec3 softly(vec2 at, float level) {
      vec2 one = exp2(level) / uScreen;
      vec3 sum = vec3(0.0);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) sum += textureLod(uScene, at
        + vec2(x, y) * one, level).rgb * float((2 - abs(x)) * (2 - abs(y)));
      return sum / 16.0;
    }
    void main() {
      vec2 at = gl_FragCoord.xy / uScreen;
      vec3 light = textureLod(uScene, at, 0.0).rgb;
      if (uBlur > 0.001) {
        // A round opening, like in a real lens: bright points become soft discs. What lies around his eyes
        // gets sharp last.
        vec2 from = (at - vec2(0.5, uFocus.y)) * vec2(uScreen.x / uScreen.y, 1.0);
        float open = uBlur * 0.050 * (0.75 + 0.9 * min(dot(from, from) * 2.0, 1.0)),
          level = max(0.0, log2(open * uScreen.y / 4.5));
        light = vec3(0.0);
        for (int i = 0; i < 32; i++) {
          float turn = float(i) * 2.39996323;
          light += textureLod(uScene, at
            + vec2(cos(turn) * uScreen.y / uScreen.x, sin(turn)) * sqrt((float(i) + 0.5) / 32.0) * open,
            level).rgb;
        }
        light /= 32.0;
      }
      vec3 shine = softly(at, 3.0) * 0.40 + softly(at, 4.5) * 0.35 + softly(at, 6.0) * 0.25;
      light += max(shine - 0.10, 0.0) * 0.42;
      vec3 colour = develop(light);
      // Or the dark would show stripes
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
      gl_FragColor = vec4(colour + grain / 255.0, 1.0);
    }`,
    0,
  );
  mesh.material.blending = THREE.NoBlending;
  const scene = new THREE.Scene().add(mesh);

  // The scene as it is, with real light. Nobody can see this one yet.
  function expose(renderer: THREE.WebGLRenderer, picture: THREE.Scene, camera: THREE.Camera) {
    renderer.setRenderTarget(target);
    renderer.render(picture, camera);
    renderer.setRenderTarget(null);
  }

  return {
    expose,
    // The graphics card translates every shader once. It does that beside everything else.
    async compile(renderer: THREE.WebGLRenderer, picture: THREE.Scene, camera: THREE.Camera) {
      renderer.setRenderTarget(target);
      const compiled = renderer.compileAsync(picture, camera);
      renderer.setRenderTarget(null);
      await compiled;
    },
    resize(width: number, height: number) {
      target.setSize(width, height);
    },
    draw(
      renderer: THREE.WebGLRenderer,
      picture: THREE.Scene,
      camera: THREE.Camera,
      blur: number,
      eyes: number,
    ) {
      uniforms.uBlur.value = blur;
      uniforms.uFocus.value.y = eyes;
      expose(renderer, picture, camera);
      renderer.render(scene, camera);
    },
    dispose() {
      target.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
