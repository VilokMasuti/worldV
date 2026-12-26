import * as THREE from "three";
import { wordsAt } from "../timeline";
import { COMMON, createPicture, METAL, PLACED, type Shared } from "./surface";

// The golden words before the film. They are made of the same metal as the wheel: they come together out of
// glowing grains, one light walks over them, and they go back into the dark.

export type Words = { font: string; lines: [string, string] };

const PAGE = { width: 2048, height: 512 }; // pixels
const LETTERS = [112, 164]; // the height of the two lines, in pixels of the page

async function write({ font, lines }: Words) {
  // Without the font the words are still there, in a font of the computer
  await document.fonts.load(`100px ${font}`, lines.join("")).catch(() => {});
  const page = document.createElement("canvas");
  page.width = PAGE.width;
  page.height = PAGE.height;
  const pen = page.getContext("2d")!;
  pen.fillRect(0, 0, page.width, page.height);
  pen.fillStyle = "white";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  lines.forEach((line, i) => {
    pen.font = `${LETTERS[i]}px ${font}`;
    const tooWide = pen.measureText(line).width / (page.width * 0.92);
    if (tooWide > 1) pen.font = `${LETTERS[i] / tooWide}px ${font}`;
    pen.fillText(line, page.width / 2, page.height * (i ? 0.66 : 0.27));
  });
  const texture = new THREE.CanvasTexture(page);
  texture.anisotropy = 8;
  return texture;
}

export async function createWords(shared: Shared, words: Words[]) {
  const pages = await Promise.all(words.map(write));
  const uniforms = {
    ...shared,
    uPage: { value: pages[0] },
    uPlace: { value: new THREE.Vector4() },
    uThere: { value: 0 },
    uSide: { value: 0 },
    uFade: { value: 1 },
  };
  const mesh = createPicture(uniforms, PLACED, GOLD_WORDS, 0);

  return {
    scene: new THREE.Scene().add(mesh),
    // `fade` is 0 when the visitor has already gone on. Gives back how far the lens is out of focus.
    update(seconds: number, aspect: number, fade: number, isStill: boolean) {
      const { index, there, blur, side } = wordsAt(seconds);
      const width = Math.min(aspect * 0.94, 1.35);
      uniforms.uPlace.value.set(0, 0.5, width, (width * PAGE.height) / PAGE.width);
      uniforms.uPage.value = pages[Math.min(index, pages.length - 1)];
      uniforms.uThere.value = isStill ? 1 : there;
      uniforms.uFade.value = isStill ? there * fade : fade;
      uniforms.uSide.value = isStill ? 0 : side;
      mesh.visible = there > 0 && index < pages.length;
      return isStill ? 0 : blur;
    },
    dispose() {
      pages.forEach((page) => page.dispose());
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}

const GOLD_WORDS = /* glsl */ `
  ${COMMON} ${METAL}
  uniform sampler2D uPage;
  uniform float uThere, uSide, uFade;
  varying vec2 vAt;
  // Letters have no depth of their own. Their soft copies are high in the middle of a stroke and low at its
  // edge, like letters of cast gold.
  float heightAt(vec2 at) { return textureLod(uPage, at, 1.6).r * 0.7 + textureLod(uPage, at, 3.0).r; }
  void main() {
    float letter = texture2D(uPage, vAt).r;
    vec2 d = vec2(0.0012, 0.0);
    vec2 slope = vec2(heightAt(vAt - d.xy) - heightAt(vAt + d.xy),
      heightAt(vAt - d.yx * 4.0) - heightAt(vAt + d.yx * 4.0));
    vec3 surface = normalize(vec3(slope * 1.5, 1.0)),
      mirror = reflect(-normalize(vec3((0.5 - vAt) * 0.5, 1.0)), surface);
    // The light walks over them from the left to the right
    float near = exp(-pow((vAt.x - 0.5 - uSide * 0.55) * 3.2, 2.0));
    float seen = window(mirror, vec3(0.25, 0.85, 0.75), 5.0, 1.0) * 0.40
      + window(mirror, vec3(uSide - (vAt.x - 0.5) * 2.0, 0.55, 0.65), 6.0, 1.0) * near + 0.10;
    vec3 light = vec3(1.0, 0.56, 0.17) * (0.16 + 1.25 * seen)
      + vec3(1.0, 0.86, 0.62) * pow(seen, 2.2) * 0.20;

    // Out of the dust: what the light reaches first becomes solid first, and it still glows
    float grain = hash(floor(vAt * vec2(620.0, 155.0)));
    float solid = uThere * 1.35 - (0.55 * vAt.x + 0.45 * grain);
    light = mix(light, vec3(1.0, 0.42, 0.10) * 1.3, exp(-max(solid, 0.0) * 7.0) * step(uThere, 0.999));
    float here = letter * smoothstep(0.0, 0.18, solid) * uFade;
    gl_FragColor = vec4(light * here, here);
  }`;
