// The ten avatars as gold statues, in front of the wall and behind Krishna. Their pictures come one by one after the film has begun, and each becomes one layer on the graphics card
import * as THREE from "three";
import { FIGURES, type Stand } from "./niches";
import { fetchFile, NAMES, toTexture, unpack } from "./pictures";
import { fsMaterial, HEAD, pass, V } from "./vendor/arrow-post.js";

// Red: how bright the gold is, green and blue: where the surface looks to, alpha: the figure
const PACK = /* glsl */ `
  in vec2 vUv; out vec4 o; uniform sampler2D uPicture, uShape; uniform vec2 uGrey;
  void main() { vec4 c = texture(uPicture, vUv); float grey = dot(c.rgb / max(c.a, 0.02), vec3(0.3, 0.59, 0.11)), inner = smoothstep(0.55, 1.0, textureLod(uPicture, vUv, 3.0).a); // a pale line is painted round some of them
    o = vec4(clamp(uGrey.x * pow(clamp(grey, 0.0, 1.0), uGrey.y), 0.0, 1.0) * mix(0.6, 1.0, inner), texture(uShape, vUv).rg, smoothstep(0.30, 0.85, c.a)); }`;

const vert = HEAD + /* glsl */ `
  in vec3 position; in float aNumber; uniform vec4 uStand[10], uState[10]; uniform vec3 uFigure[10], uPort; uniform vec2 uTan, uHub; uniform float uPart;
  out vec2 vUv, vAt, vSee, vTurn, vLamp; flat out float vLayer; flat out vec4 vState; flat out vec3 vFigure;
  void main() {
    int i = int(aNumber); vec4 stand = uStand[i]; vState = uState[i]; vFigure = uFigure[i]; vLayer = aNumber;
    if (vState.x < 0.004 || uPart < 0.5 && vState.y < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec2 corner = position.xy * (uPart < 0.5 ? 0.62 : 0.5), own = corner * vec2(vFigure.x, 1.0) * stand.z; vTurn = vec2(cos(stand.w), sin(stand.w));
    vec2 at = stand.xy + vec2(own.x * vTurn.x - own.y * vTurn.y, own.x * vTurn.y + own.y * vTurn.x) + (uPart < 0.5 ? vec2(0.05, -0.05) * stand.z : vec2(0.0));
    vUv = corner + 0.5; vAt = corner * vec2(vFigure.x, 1.0); vLamp = normalize(uHub - stand.xy + 1e-4);
    vec2 aspect = vec2(uTan.x / uTan.y, 1.0), screen = at / aspect * uPort.z + uPort.xy; vSee = at / aspect + 0.5;
    gl_Position = vec4(screen * 2.0 - 1.0, 0.0, 1.0);
  }`;
const frag = HEAD + /* glsl */ `
  in vec2 vUv, vAt, vSee, vTurn, vLamp; flat in float vLayer; flat in vec4 vState; flat in vec3 vFigure; out vec4 o; // vState: how much of him is there, how large he is, the light at his back, and the answer of his edge
  uniform highp sampler2DArray uTen; uniform sampler2D uBody; uniform vec3 uEye; uniform vec2 uTan; uniform float uShift, uPart;
  float alphaAt(float blur) { vec2 out_ = max(abs(vUv - 0.5) - 0.5, 0.0); return textureLod(uTen, vec3(clamp(vUv, 0.0, 1.0), vLayer), blur).a * (1.0 - smoothstep(0.0, 0.10, out_.x + out_.y)); }
  void main() {
    vec2 body = uEye.xy + ((vSee * 2.0 - 1.0) * uTan + vec2(0.0, uShift)) * (uEye.z - 0.75), at = vec2(body.x / 0.6548 + 0.478, body.y / 1.183 + 0.078), in_ = step(vec2(0.0), at) * step(at, vec2(1.0));
    float free = (1.0 - min(1.0, texture(uBody, clamp(at, 0.0, 1.0)).a * 1.08) * in_.x * in_.y) * vState.x;
    if (uPart < 0.5) { o = vec4(0.0, 0.0, 0.0, 0.55 * alphaAt(5.0) * vState.y * free); return; } // his shadow on the wall
    vec4 seen = texture(uTen, vec3(vUv, vLayer)); float a = seen.a * free; if (a < 0.004) discard;
    vec2 flat_ = seen.gb * 2.0 - 1.0; vec3 n = normalize(vec3(flat_.x * vTurn.x - flat_.y * vTurn.y, flat_.x * vTurn.y + flat_.y * vTurn.x, sqrt(max(1.0 - dot(flat_, flat_), 0.01))));
    // Large, he has the light of a workshop. In his stone the chakra is his lamp
    vec3 key = normalize(mix(vec3(vLamp * 0.62, 0.62), vec3(0.50, 0.66, 0.56), vState.y)); float face = max(dot(n, key), 0.0), look = max(dot(n, normalize(key + vec3(0.0, 0.0, 1.0))), 0.0), carved = pow(seen.r, 1.75);
    float bright = ((carved * 1.55 + 0.012) * (0.030 + 0.40 * pow(face, 1.8) + 0.62 * pow(look, 10.0)) + (0.15 + carved) * mix(0.35, 1.15, vState.y) * pow(look, 55.0)) * mix(2.4, 1.25, vState.y);
    vec3 light = bright * pow(vec3(1.0, 0.465, 0.105), vec3(1.0 + 0.75 * (1.0 - clamp(bright * 1.5, 0.0, 1.0)))) + max(bright - 0.55, 0.0) * 0.35 * vec3(0.5, 0.62, 0.42);
    // The light behind him comes round his edge, strong at his back and gone after a third of the figure
    float away = distance(vAt, vFigure.yz), reach = 1.0 - smoothstep(0.06, 0.36, away), thin = 1.0 - smoothstep(0.5, 0.97, alphaAt(2.0)), broad = 1.0 - smoothstep(0.52, 1.0, alphaAt(4.5)), graze = pow(clamp(1.12 - n.z, 0.0, 1.0), 1.5);
    light += reach * vState.z * (thin * 1.6 * vec3(1.0, 0.62, 0.26) + broad * (0.2 + graze) * (0.35 + 1.3 * seen.r) * vec3(1.0, 0.42, 0.08) * 2.0) + vState.w * thin * vec3(1.0, 0.50, 0.14) * 1.3;
    o = vec4(light * a, a);
  }`;

export function createStatues(shared: Record<string, { value: unknown }>, isSmall: boolean) {
  const tile = isSmall ? { wide: 384, high: 640 } : { wide: 768, high: 1280 };
  const pictures = new THREE.WebGLArrayRenderTarget(tile.wide, tile.high, 10, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
  const quad = new THREE.InstancedBufferGeometry(); quad.instanceCount = 10;
  quad.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); quad.setIndex([0, 1, 2, 2, 1, 3]);
  quad.setAttribute("aNumber", new THREE.InstancedBufferAttribute(Float32Array.from({ length: 10 }, (_, i) => i), 1));
  const stands = Array.from({ length: 10 }, () => new THREE.Vector4()), states = Array.from({ length: 10 }, () => new THREE.Vector4()), hub = V(new THREE.Vector2());
  const uniforms = { ...shared, uTen: V(pictures.texture), uStand: V(stands), uState: V(states), uHub: hub, uFigure: V(FIGURES.map(({ shape, back }) => new THREE.Vector3(shape, (back[0] - 0.5) * shape, 0.5 - back[1]))) };
  const meshes = [0, 1].map((part) => {
    const mesh = new THREE.Mesh(quad, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag, uniforms: { ...uniforms, uPart: V(part) }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    return Object.assign(mesh, { frustumCulled: false, renderOrder: part ? 3 : -1 }); // the shadows lie under the streams, the statues over them
  });
  const pack = fsMaterial(PACK, { uPicture: V(null), uShape: V(null), uGrey: V(new THREE.Vector2()) });
  let isLoaded = false;
  return {
    meshes, pack, isLoaded: () => isLoaded,
    stand(avatar: number, { x, y, high, lean }: Stand, there: number, large: number, back: number, answer: number) { stands[avatar].set(x, y, high, lean); states[avatar].set(isLoaded ? there : 0, large, back, answer); },
    lampAt(x: number, y: number) { hub.value.set(x, y); },
    // One avatar in one picture of the film, and only while the visitor rests, if he rests at all
    async load(renderer: THREE.WebGLRenderer, signal: AbortSignal, rests: () => Promise<void>) {
      for (const [layer, name] of NAMES.entries()) {
        const [picture, shape] = await Promise.all([`${name}${isSmall ? "-phone" : "-small"}.webp`, `${name}-shape.webp`].map(async (file) => unpack(await fetchFile(file), file.endsWith("-phone.webp") || file.endsWith("-small.webp"))));
        await rests();
        if (!signal.aborted) {
          const used = [toTexture(picture), toTexture(shape)]; [pack.uniforms.uPicture.value, pack.uniforms.uShape.value] = used; pack.uniforms.uGrey.value.set(...FIGURES[layer].grey);
          pass(renderer, pack, pictures, layer); used.forEach((one) => one.dispose());
        }
        picture.close(); shape.close();
        if (signal.aborted) return;
      }
      isLoaded = true;
    },
  };
}
