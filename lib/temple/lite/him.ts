// Krishna and his chakra for phones, drawn over the wall. They get every pixel of the picture, while the wall behind them may have fewer.
// His stone, his gold and the fire of the chakra are the same as in temple.ts, copied from there so that the laptop's film is never touched for a phone.
// Left out: the smoke in the air, and most of the looks for the shadow that he throws on himself.
import * as THREE from "three";
import { ORBIT } from "../darshan";
import { SUN } from "../niches";
import { STATUE } from "../temple";
import { fsMaterial, V } from "../vendor/arrow-post.js";

const HIM = /* glsl */ `
  in vec2 vUv; out vec4 o;
  uniform sampler2D uWall, uBody, uShape, uDeep, uChakra, uStains;
  uniform vec3 uEye, uPort; uniform vec2 uTan, uTwin;
  uniform float uShift, uPixel, uPower, uTurn, uTime, uRun, uGrow, uStill, uDusk, uDim; // uDim: how much of the light on him is left
  const vec3 DOOR = vec3(-1.5, 1.7, 2.9); const float uDry = 0.75, uFeather = 7.0, uRound = 3.9, uHot = 3.8;
  const float Z = ${STATUE.z.toFixed(3)};
  const vec3 FIRE = vec3(1.0, 0.50, 0.165); const float PI = 3.14159265;

  #define ASPECT (uTan.x / uTan.y)
  vec3 lookAt(vec2 at) { return vec3((at * 2.0 - 1.0) * uTan + vec2(-uEye.x / (uEye.z - Z), uShift), -1.0); } // wherever our eye goes, he stays in the middle
  vec2 onBody(vec2 p) { return vec2(p.x / ${STATUE.wide.toFixed(4)} + 0.478, p.y / 1.183 + 0.078); }
  ${ORBIT}
  // The ring as a few lights. Each one starts when the fire has come past it
  vec3 ringAt(float way) { float a = -2.4504 - way * 6.2831853 + uTurn; return SUN + vec3(cos(a), sin(a), 0.0) * ${(SUN.radius * 1.08).toFixed(4)} ; }
  float ringOn(float way) { return smoothstep(-0.03, 0.05, uRun - way) * (0.22 + 0.78 * uGrow); }
  float bodyAt(vec2 at, float blur) {
    vec2 out_ = max(abs(at - 0.5) - 0.5, 0.0);
    return textureLod(uBody, clamp(at, 0.0, 1.0), blur).a * (1.0 - smoothstep(0.0, 0.012 * exp2(max(blur - 3.0, 0.0)), out_.x + out_.y));
  }
  float falls(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }

  // Light on a rough surface: the soft part and the shine (GGX)
  vec3 lit(vec3 n, vec3 v, vec3 l, vec3 colour, vec3 mirror, float rough) {
    vec3 h = normalize(v + l); float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.02), nh = max(dot(n, h), 0.0), a = rough * rough, a2 = a * a;
    float d = nh * nh * (a2 - 1.0) + 1.0, k = a * 0.5;
    float shine = a2 / (PI * d * d) / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
    return (colour / PI + (mirror + (1.0 - mirror) * pow(1.0 - max(dot(v, h), 0.0), 5.0)) * shine) * nl;
  }

  // What stands out of him throws its shadow on the rest: his arm on his chest, his brow on his eyes
  float bodyShade(vec3 p, vec3 l, float start) {
    float shade = 1.0;
    for (int i = 0; i < 6; i++) {
      float k = (float(i) + 0.3 + start) / 6.0; k *= k; vec3 q = p + l * k * 0.42; vec2 a = onBody(q.xy); if (q.z > Z + 0.09) break;
      float over = Z + textureLod(uDeep, a, 0.0).r * ${STATUE.deep.toFixed(2)} * step(0.5, textureLod(uBody, a, 1.0).a) - q.z - 0.004;
      shade = min(shade, 1.0 - clamp(over / (0.006 + 0.09 * k), 0.0, 1.0));
    }
    return shade;
  }
  // He is polished black stone. His robe and what he wears are gold
  vec4 him(vec2 at, vec3 p, vec3 v, vec3 from, float power, float blur) {
    vec4 seen = textureLod(uBody, at, blur); float there = bodyAt(at, blur); if (there < 0.004) return vec4(0.0);
    vec2 px = exp2(blur) / vec2(textureSize(uBody, 0));
    const vec3 GREY = vec3(0.3, 0.59, 0.11);
    #define CUT(d) (dot(textureLod(uBody, at + d, blur).rgb, GREY) / max(textureLod(uBody, at + d, blur).a, 0.05))
    vec3 paint = seen.rgb / max(seen.a, 0.05); float cut = dot(paint, GREY); there = min(there * 1.08, 1.0);
    vec4 wide = textureLod(uBody, at, blur + 2.5); float inner = smoothstep(0.75, 1.0, textureLod(uBody, at, blur + 2.0).a);
    float robe = smoothstep(0.35, 0.60, (wide.r - wide.b) / (wide.r + 0.03)) * (1.0 - smoothstep(0.605, 0.625, at.y)), feather = smoothstep(0.885, 0.90, at.y) * smoothstep(0.51, 0.53, at.x);
    // Between the folds the picture is black. There it is still cloth, only dark
    vec4 around = textureLod(uBody, at, blur + 5.0); robe = max(robe, smoothstep(0.20, 0.40, (around.r - around.b) / (around.r + 0.03)) * (1.0 - smoothstep(0.585, 0.605, at.y)) * smoothstep(0.20, 0.23, at.y));
    float metal = max(robe, smoothstep(0.38, 0.62, cut) * inner * step(at.y, 0.835) * (1.0 - robe));
    vec2 fine = vec2(CUT(vec2(-px.x, 0.0)) - CUT(vec2(px.x, 0.0)), CUT(vec2(0.0, -px.y)) - CUT(vec2(0.0, px.y))) * 0.7 * smoothstep(0.5, 1.0, seen.a) / exp2(blur * 0.6);
    float soft = max(0.0, blur + log2(float(textureSize(uShape, 0).y) / float(textureSize(uBody, 0).y)));
    vec3 n = textureLod(uShape, at, soft).rgb * 2.0 - 1.0; n = normalize(vec3(n.xy + fine, max(n.z, 0.06)));
    float high = texture(uDeep, at).r * ${STATUE.deep.toFixed(2)};
    p.z += high; vec3 to = from - p; float away = dot(to, to); vec3 l = to / sqrt(away);
    float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), shade = bodyShade(p, l, start);
    float old = mix(1.0, pow(clamp(cut * 3.0, 0.0, 1.0), 0.8), robe); // in the deep lines the gold is dark
    vec3 gold = mix(vec3(0.50, 0.20, 0.045), vec3(1.0, 0.70, 0.30), old);
    vec3 skin = vec3(0.010, 0.010, 0.012), own = mix(skin, gold * 0.16, metal), mirror = mix(vec3(0.075), gold, metal) * mix(1.0, 0.55, uDry);
    float rough = min(mix(0.34, mix(0.62, 0.30, old), metal) + 0.16 * uDry + 0.10 * (texture(uStains, at * vec2(2.3, 4.2)).g * 2.0 - 1.0), 0.95), fall = power * 0.90 / (away + 0.44);
    vec3 light = (lit(n, v, l, own, mirror, rough) + 0.45 * lit(n, v, l, vec3(0.0), mirror, min(rough * 1.9, 0.95))) * shade * fall * FIRE;
    // Metal shows what is around it: the lit floor below, the wall beside him, the dark temple in front
    vec3 r = reflect(-v, n); float down = (1.0 - smoothstep(-0.75, 0.15, r.y)), wall_ = (1.0 - smoothstep(-0.6, 0.25, r.z)), over_ = smoothstep(-0.2, 1.0, dot(normalize(r.xy + 0.001), normalize(from.xy - p.xy)));
    light += mirror * FIRE * vec3(1.0, 0.8, 0.6) * (power + 1.5 * uGrow) * (0.022 * down + 0.020 * wall_ * over_ + 0.004) * (0.35 + 0.65 * old);
    // The lit wall stands all round him, also in front, and polished stone shows it as wide soft light
    vec3 round_ = lit(n, v, normalize(vec3(-0.75, 0.10, 0.65)), skin, mirror, 0.42) + 0.45 * lit(n, v, normalize(vec3(0.80, -0.15, 0.55)), skin, mirror, 0.50) + 0.35 * lit(n, v, normalize(vec3(0.0, -0.8, 0.6)), skin, mirror, 0.55);
    light += round_ * FIRE * vec3(1.0, 1.05, 1.25) * uRound * uGrow * (1.0 - 0.8 * robe) * (1.0 - feather) * (1.0 - 0.9 * (1.0 - smoothstep(0.58, 0.62, at.y)) * smoothstep(0.19, 0.23, at.y)); // between the folds of the robe it is dark
    // His face is the one of the picture, calm and dark, with the tilak it has
    float face = 1.0 - smoothstep(0.5, 2.3, length((at - vec2(0.4725, 0.826)) / vec2(0.054, 0.032)));
    light = mix(light, pow(cut, 1.55) * vec3(1.0, 0.74, 0.50) * (1.25 * uGrow + 0.90 * uDusk), face); // its light only, the dark of the picture has a green tint
    // The same light as on the rest of the statue gives his face its form
    light = mix(light, light * (0.45 + 1.25 * max(dot(n, normalize(vec3(-0.45, 0.45, 0.77))), 0.0)) + round_ * FIRE * uRound * uGrow * 0.42, face);
    // The picture knows every finger, every muscle and every vein. Its own light is laid over the stone, most on his hands, which are too fine for the stone alone
    vec2 hand_ = (vec2(abs(at.x - 0.478), at.y) - vec2(0.292, 0.535)) / vec2(0.080, 0.050); float hand = 1.0 - smoothstep(0.75, 1.35, length(hand_)), stone_ = (1.0 - robe) * (1.0 - feather) * smoothstep(0.215, 0.235, at.y) * (1.0 - face);
    float drawn = pow(clamp(cut * 1.30, 0.0, 1.0), mix(1.75, 1.20, hand)); light = mix(light, light * 0.35, hand * stone_) + vec3(1.0, 0.66, 0.36) * drawn * mix(2.30, 2.10, hand) * stone_ * (0.35 + 0.65 * uGrow);
    // His tilak burns as it does on his great face, and its light falls on his brow
    vec2 mark = (vec2(at.x * 996.0, (1.0 - at.y) * 1800.0) - vec2(469.0, 262.0)) / vec2(13.0, 17.0);
    light += (vec3(1.0, 0.44, 0.07) * smoothstep(0.40, 0.75, cut) * falls(0.8, 1.1, length(mark)) * 9.0 + vec3(1.0, 0.42, 0.10) * (0.030 + 0.9 * cut) * exp(-dot(mark, mark) * 0.09) * face + vec3(1.0, 0.62, 0.34) * 1.70 * cut * face);
    light *= mix(vec3(1.0), vec3(0.55, 0.49, 0.43), uStill * (1.0 - robe) * (1.0 - feather) * (1.0 - smoothstep(0.755, 0.79, at.y))); // beside the gold of his ten his body stays black, and his face stays readable
    // His eyes are open and look at us, the same gold as the eyes we came in through
    vec2 near_eye = vec2(abs(at.x - 0.4720) - 0.0262, at.y - 0.8330) / vec2(0.0135, 0.0085); float look = smoothstep(0.35, 0.80, cut) * falls(0.9, 1.3, length(near_eye));
    light = mix(light, vec3(1.0, 0.58, 0.20) * (1.5 + 0.9 * uGrow + 2.5 * uStill), look) + vec3(1.0, 0.46, 0.13) * 0.10 * (0.4 + uGrow) * exp(-dot(near_eye, near_eye) * 0.35) * face * (1.0 - look);
    light += pow(paint, vec3(2.2)) * feather * inner * (0.5 * fall + 0.35 * uGrow) * uFeather;
    // The ring is behind him. His outline burns, most where it looks at the ring, and nothing of it comes to his front
    vec2 out_ = p.xy - SUN.xy; float away2 = max(length(out_) - ${(SUN.radius * 0.9).toFixed(3)}, 0.0), way = fract((-2.4504 - atan(out_.y, out_.x) + uTurn) / 6.2831853);
    float edge = 1.0 - smoothstep(0.50, 0.985, textureLod(uBody, at, blur + 1.6).a), faces = clamp(dot(n.xy, normalize(-out_ + 0.0001)) * 0.9 + 0.32, 0.0, 1.2);
    float burns = mix(ringOn(way), 0.22 + 0.78 * uGrow, smoothstep(0.5, 1.0, uRun)) * smoothstep(0.0, 0.1, uRun) / (1.0 + 2.5 * away2 * away2) * mix(1.0, 0.10 + 0.85 * smoothstep(0.60, 0.77, at.y), uStill); // with his ten only his hair, neck and shoulders burn
    light += FIRE * burns * (vec3(1.0, 0.72, 0.5) * 0.7 * pow(edge, 2.2) * faces + vec3(1.0, 0.56, 0.28) * 5.4 * pow(edge, 2.2) * (1.0 - 0.7 * robe) + mirror * 0.9 * faces * pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0) + vec3(1.0, 0.5, 0.2) * robe * 0.45 * cut * smoothstep(0.05, 0.28, abs(at.x - 0.47)));
    // His feet with their anklets are the ones of the picture too, and the robe is yellow silk
    float feet = 1.0 - smoothstep(0.185, 0.215, at.y); light = mix(light, (pow(paint, vec3(2.2)) * vec3(3.3, 1.55, 0.58) * (1.0 - 0.75 * edge) + vec3(0.012, 0.008, 0.005) + round_ * FIRE * 0.9) * uGrow, feet);
    light *= mix(vec3(1.0), vec3(1.75, 1.88, 1.15), robe * (1.0 - feet));
    return vec4(light * uDim * there, there);
  }

  // The chakra stands behind him like the halo of a temple statue, and its rim burns
  vec4 halo(vec3 dir, vec3 from, float power, vec3 v) {
    vec3 facing = vec3(sin(uTilt), 0.0, cos(uTilt)), q = uEye + dir * (dot(SUN - uEye, facing) / min(dot(dir, facing), -0.05)); vec2 p = vec2(dot(q - SUN, vec3(facing.z, 0.0, -facing.x)), q.y - SUN.y) / ${SUN.radius}; float r = length(p), px = fwidth(r), inside = 1.0 - smoothstep(1.16, 1.16 + px, r); vec2 dx = dFdx(p) * 0.435, dy = dFdy(p) * 0.435; vec4 seen = vec4(0.0);
    if (r < 1.18) {
      float c = cos(uTurn), s = sin(uTurn); vec2 at = mat2(c, -s, s, c) * p * 0.435 + 0.5; vec4 cut = textureGrad(uChakra, at, dx, dy);
      float carved = dot(cut.rgb, vec3(0.3, 0.6, 0.1)); vec3 gold = vec3(1.0, 0.56, 0.18) * carved * carved, to = from - q; float away = dot(to, to);
      vec3 light = gold * FIRE * power * 0.55 / (away + 0.44);
      float way = fract((-2.4504 - atan(p.y, p.x) + uTurn) / 6.2831853); light += gold * FIRE * (3.0 * ringOn(way) * exp(-abs(1.0 - r) * 5.0) + 0.7 * uGrow * smoothstep(-0.03, 0.05, uRun - way));
      float hot = 0.65 + 0.6 * (texture(uStains, p * 0.375 + vec2(uTime * 0.015, -uTime * 0.025)).r * 2.0 - 1.0);
      light += (vec3(1.0, 0.20, 0.018) * 0.9 * smoothstep(0.1, 0.6, carved) + vec3(1.0, 0.46, 0.10) * uHot * carved * carved * carved) * uGrow * hot * smoothstep(-0.05, 0.08, uRun - way) * (0.22 + 1.15 * smoothstep(0.35, 1.0, r));
      seen = vec4(light, cut.a) * inside;
    }
    return seen * vec4(vec3(uRing), 1.0) * uHere;
  }

  // The wall has fewer pixels than the screen. This way to mix them (Catmull-Rom) keeps its edges crisp
  vec3 wallAt(vec2 uv) {
    vec2 size = vec2(textureSize(uWall, 0)), at = uv * size, middle = floor(at - 0.5) + 0.5, f = at - middle;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2;
    vec2 a = (middle - 1.0) / size, b = (middle + w2 / w12) / size, c = (middle + 2.0) / size;
    vec4 sum = vec4(texture(uWall, vec2(b.x, a.y)).rgb, 1.0) * w12.x * w0.y + vec4(texture(uWall, vec2(a.x, b.y)).rgb, 1.0) * w0.x * w12.y + vec4(texture(uWall, b).rgb, 1.0) * w12.x * w12.y
      + vec4(texture(uWall, vec2(c.x, b.y)).rgb, 1.0) * w3.x * w12.y + vec4(texture(uWall, vec2(b.x, c.y)).rgb, 1.0) * w12.x * w3.y;
    return max(sum.rgb / sum.a, 0.0);
  }

  void main() {
    // Through the pupils of his great eyes we see all of it, small, and the same in both
    vec2 see = (vUv - (abs(vUv.x - uTwin.x) < abs(vUv.x - uPort.x) ? uTwin : uPort.xy)) / uPort.z + 0.5;
    vec3 light = wallAt(vUv), dir = lookAt(see), from = DOOR, v = normalize(-dir), q = uEye + dir * (uEye.z - Z); float power = uPower;
    vec4 ring = halo(dir, from, power, v); bool isBefore = SUN.z > Z; // on its way round him the chakra passes before him too
    light += trail(dir, false); if (!isBefore) light = light * (1.0 - ring.a) + ring.rgb;
    vec2 at = onBody(q.xy);
    // Only the cloth moves in the wind. His hands, his legs and his feet are stone and never bend
    vec4 cloth = textureLod(uBody, clamp(at, 0.0, 1.0), 4.5); float hang = (1.0 - smoothstep(0.25, 0.60, at.y)) * smoothstep(0.20, 0.30, at.y) * smoothstep(0.10, 0.30, (cloth.r - cloth.b) / (cloth.r + 0.03)) * smoothstep(0.02, 0.12, abs(at.x - 0.47)) * (1.0 - uStill), side = abs(at.x - 0.47);
    at.x += hang * (0.006 + 0.10 * side) * (0.6 * sin(uTime * 0.9 + at.y * 11.0) + 0.4 * sin(uTime * 1.7 + at.y * 23.0 + at.x * 9.0)) * 0.42;
    at.y += hang * side * 0.045 * sin(uTime * 1.1 + at.x * 17.0);
    at = mix(at, vec2(0.47, 0.70), 0.0045 * (1.0 - uStill) * sin(uTime * 1.05) * (1.0 - smoothstep(0.10, 0.30, length((at - vec2(0.47, 0.70)) * vec2(0.8, 1.6))))); // his chest
    float blur = max(0.0, log2(uPixel * (uEye.z - Z) / 1.183 * float(textureSize(uBody, 0).y)));
    vec4 gold = uHere > 0.0 ? him(at, vec3(q.xy, Z), v, from, power, blur) : vec4(0.0);
    light = light * (1.0 - gold.a) + gold.rgb + trail(dir, true); if (isBefore) light = light * (1.0 - ring.a) + ring.rgb;
    o = vec4(min(light, vec3(40.0)), 1.0);
  }`;

export function createHim(textures: Record<"wall" | "body" | "shape" | "deep" | "chakra" | "stains", THREE.Texture | null>) {
  return fsMaterial(HIM, {
    uWall: V(textures.wall), uBody: V(textures.body), uShape: V(textures.shape), uDeep: V(textures.deep), uChakra: V(textures.chakra), uStains: V(textures.stains),
    uEye: V(new THREE.Vector3()), uTan: V(new THREE.Vector2()), uShift: V(0), uPort: V(new THREE.Vector3(0.5, 0.5, 1)), uTwin: V(new THREE.Vector2(-9, 0)), uDim: V(1), uSun: V(new THREE.Vector3()), uOrbit: V(new THREE.Vector2()), uTilt: V(0), uRing: V(0), uHere: V(0),
    uPixel: V(0.001), uPower: V(0), uTurn: V(0), uTime: V(0), uRun: V(0), uGrow: V(0), uStill: V(0), uDusk: V(0),
  });
}
