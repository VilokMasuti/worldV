// Draws the name in beaten gold, and its O as a real ring of gold that comes loose, comes to us and lets us through.
export const TITLE_SHADER = /* glsl */ `#version 300 es
precision highp float;
out vec4 colour;
uniform sampler2D uName;
uniform vec2 uSize, uHole, uRing, uTurn;
uniform vec3 uLight;
uniform float uTime, uPower, uUnit, uStretch, uReach, uLoose, uScale, uRingLight, uLooks, uNear, uPixel, uSoft, uMiddle[5], uLights[5]; // uNear: how near the name has come. uPixel: how large a pixel of this picture is on the screen. uSoft: how far the letters are out of focus. uMiddle, uLights: where each letter is, and how much light it has
float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + 1.0), f.x), f.y); }
float hills(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 9.0) * 0.3 + noise(p * 4.3 + 3.0) * 0.15; }
vec3 nameAt(vec2 p) { return textureLod(uName, p / uSize, 0.0).rgb; }
// The letters through a lens that looks at something nearer or further away
vec3 softNameAt(vec2 p) {
  if (uSoft < 0.05) return nameAt(p);
  float off = (exp2(uSoft) - 1.0) * 0.6; vec3 sum = vec3(0.0);
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854 + 0.3; sum += textureLod(uName, (p + vec2(cos(a), sin(a)) * off * (i % 2 == 0 ? 1.0 : 0.5)) / uSize, max(uSoft - 1.0, 0.0)).rgb; }
  return sum / 8.0;
}

// The light goes softly from one letter to the next
float lightAt(float x) {
  if (x <= uMiddle[0]) return uLights[0];
  for (int i = 1; i < 5; i++) if (x < uMiddle[i]) return mix(uLights[i - 1], uLights[i], smoothstep(uMiddle[i - 1], uMiddle[i], x));
  return uLights[4];
}

// THE RING. Everything is measured in units of the pen, from the middle of the O.
const float THICK = 11.0;
const float STEPS = 48.0;
bool isRing(vec2 at) { return length(at / vec2(52.0, 52.0 * uStretch)) < 1.0; } // the stroke of the L reaches under the O and does not belong to it
bool isGold(vec2 at) { return isRing(at) && nameAt(uHole + at * uUnit).r > 0.5; }
// Inside the opening, below the small hook in it. Most of our looks go through here, and they can stop
bool isOpening(vec2 at) { return at.y > -11.0 && length(at / vec2(31.0, 36.6)) < 0.92; }
vec2 slopeOf(vec2 at, float e) {
  vec2 p = uHole + at * uUnit;
  e *= uUnit;
  return vec2(nameAt(p + vec2(e, 0)).g - nameAt(p - vec2(e, 0)).g, nameAt(p + vec2(0, e)).g - nameAt(p - vec2(0, e)).g);
}
// Hammered long ago, and worn smooth since. Its front is a little round, so the lamps glide over it when it turns
vec2 wornAt(vec2 at) {
  float b = 0.6, high = hills(at * 0.09);
  return vec2(hills((at + vec2(b, 0)) * 0.09), hills((at + vec2(0, b)) * 0.09)) - high;
}
// A dark room with three lamps. Polished gold shows nothing but what is around it
vec3 roomAt(vec3 way) {
  float key = smoothstep(0.62, 0.93, dot(way, normalize(vec3(-0.62, -0.62, 0.48))));
  float strip = (1.0 - smoothstep(0.02, 0.22, abs(dot(way, normalize(vec3(0.86, -0.30, -0.42)))))) * smoothstep(-0.3, 0.5, way.x);
  float back = smoothstep(0.70, 0.98, dot(way, normalize(vec3(0.75, 0.35, -0.55))));
  return vec3(1.0, 0.93, 0.82) * (key * 2.6 + strip * 0.55 + back * 1.5) + vec3(0.10, 0.075, 0.055) * (0.75 - 0.5 * way.y);
}
vec3 metalOf(vec3 normal, vec3 way) {
  vec3 mirrored = reflect(way, normal);
  // It is a little rough, so it looks four times around the mirrored way
  vec3 a = normalize(cross(mirrored, vec3(0.3, 0.9, 0.2))) * 0.13, b = cross(mirrored, a);
  vec3 seen = (roomAt(normalize(mirrored + a)) + roomAt(normalize(mirrored - a)) + roomAt(normalize(mirrored + b)) + roomAt(normalize(mirrored - b))) * 0.25;
  float rim = pow(1.0 - clamp(dot(normal, -way), 0.0, 1.0), 5.0);
  return seen * mix(vec3(1.0, 0.56, 0.17), vec3(1.0, 0.68, 0.30), rim * 0.5);
}
// Our look goes in small steps through the plate, until it meets gold
vec4 ringAt(vec2 p) {
  vec2 q = (p - uRing) / (uUnit * uScale);
  float deep = 520.0 / uScale, wider = deep / (deep - THICK); // how far it is from us. We really come nearer, so its inner side opens like a gate
  if (abs(q.x) > 70.0 * wider || abs(q.y) > 70.0 * wider * uStretch) return vec4(0.0);
  float cy = cos(uTurn.x), sy = sin(uTurn.x), cx = cos(uTurn.y), sx = sin(uTurn.y);
  mat3 turn = mat3(cy, 0, -sy, 0, 1, 0, sy, 0, cy) * mat3(1, 0, 0, 0, cx, sx, 0, -sx, cx); // from the ring to the room
  vec3 eye = vec3(0, 0, deep), way = normalize(vec3(q, 0.0) - eye);
  vec3 from = transpose(turn) * (eye + vec3(0, 0, THICK * 0.5)), go = transpose(turn) * way;
  from.z -= THICK * 0.5; // the front of the plate is at 0, and its back at -THICK
  float dz = abs(go.z) < 0.0001 ? 0.0001 : go.z, front = -from.z / dz, rear = (-THICK - from.z) / dz;
  float near = max(min(front, rear), 0.1), last = max(front, rear);
  if (near >= last || (isOpening((from + go * near).xy) && isOpening((from + go * last).xy))) return vec4(0.0);
  float stride = (last - near) / STEPS, along = near + 0.001;
  for (float i = 0.0; i <= STEPS; i++, along += stride) {
    vec3 at = from + go * along;
    if (!isGold(at.xy)) continue;
    vec3 normal;
    if (i == 0.0) {
      vec2 flatAt = at.xy, fine = vec2(noise(flatAt * 1.7), noise(flatAt * 1.7 + 31.0)) - 0.5;
      normal = vec3(-slopeOf(flatAt, 0.8) * 3.0 - wornAt(flatAt) * 0.55 + fine * 0.05 + vec2(flatAt.x, flatAt.y / uStretch) * 0.0075, go.z > 0.0 ? -1.0 : 1.0);
    } else {
      float outside = along - stride, inside = along;
      for (int k = 0; k < 6; k++) {
        float middle = (outside + inside) * 0.5;
        if (isGold((from + go * middle).xy)) inside = middle; else outside = middle;
      }
      at = from + go * inside;
      float high = (at.z + THICK * 0.5) / (THICK * 0.5); // the sides are round, like a ring that has been worn
      vec2 worn = wornAt(at.xy + vec2(at.z * 0.7, at.z * 0.4 + 80.0));
      normal = vec3(-normalize(slopeOf(at.xy, 3.0) + 0.0001), high * high * high * 0.9 + worn.y * 2.2);
      normal.xy += vec2(-normal.y, normal.x) * worn.x * 2.2;
    }
    return vec4(metalOf(normalize(turn * normal), way), 1.0);
  }
  return vec4(0.0);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x * uPixel, uSize.y - gl_FragCoord.y * uPixel);
  vec2 middle = uSize * vec2(0.5, 0.44), seenAt = middle + (p - middle) / uNear; float light = lightAt(seenAt.x);
  vec3 name = softNameAt(seenAt);
  // The relief: polished in the middle, falling off at the edges, and beaten by hand
  vec2 skin = (seenAt - uHole) / uUnit;
  vec2 slope = slopeOf(skin, max(1.5 / uUnit, 0.5));
  float b = 0.25;
  float beat = hills(skin * 0.42);
  vec2 dents = vec2(hills((skin + vec2(b, 0)) * 0.42) - beat, hills((skin + vec2(0, b)) * 0.42) - beat);
  vec3 normal = normalize(vec3(-slope * 1.5 - dents * 3.2, 1.0));
  vec3 toLight = vec3(uLight.xy - p, uLight.z * uSize.y);
  float far = length(toLight) / uSize.y;
  toLight = normalize(toLight);
  // The light reaches only so far around the O. When it closes, the outer letters go dark first
  float inside = 1.0 - smoothstep(uReach * 0.35, uReach, length(p - uHole) / uSize.y);
  float reach = uPower * inside * light * (0.16 + 1.0 / (0.50 + far * far * (uSize.x > uSize.y ? 1.8 : 7.0)));
  float shine = pow(max(dot(reflect(-toLight, normal), vec3(0, 0, 1)), 0.0), 14.0);
  float body = max(dot(normal, toLight), 0.0);
  // Gold has no grey: its shadow is red brown, its light is nearly white
  vec3 gold = mix(vec3(0.20, 0.045, 0.004), vec3(1.0, 0.56, 0.13), clamp(body * reach * 0.75, 0.0, 1.0)) * (0.03 * uPower * inside * light + body * reach * 0.8);
  gold += vec3(1.0, 0.80, 0.44) * shine * reach * 1.25;
  vec3 sum = gold * name.r + vec3(1.0, 0.42, 0.09) * name.b * reach * 0.018;
  // As soon as the name leaves, its O is a thing of its own
  if (uLoose > 0.0) {
    // A few looks for every pixel make its edge smooth. ringAt stands here only once, or the first picture comes late
    vec4 ring = vec4(0.0);
    for (float i = 0.0; i < uLooks; i++) {
      vec2 aside = i < 2.0 ? vec2(0.25, 0.1) : vec2(0.1, -0.35);
      ring += ringAt(p + (mod(i, 2.0) < 0.5 ? aside : -aside)) / uLooks;
    }
    float isRest = isRing(skin * 0.97) ? 0.0 : 1.0;
    vec3 lit = mix(gold, ring.rgb * uRingLight / max(ring.a, 0.01), smoothstep(0.05, 0.7, uLoose));
    sum = sum * isRest * (1.0 - ring.a) + lit * ring.a;
  }
  float bright = max(max(sum.r, sum.g), sum.b);
  sum = mix(sum, vec3(bright), 0.35 * smoothstep(1.0, 4.0, bright)); // what is too bright gets white, not orange
  vec3 seen = pow(1.0 - exp(-max(sum, 0.0) * 1.15), vec3(1.0 / 1.35));
  // Or the dark would show stripes
  seen += (dice(gl_FragCoord.xy + fract(uTime) * 91.0) + dice(gl_FragCoord.yx + 17.0 + fract(uTime) * 53.0) - 1.0) * 0.012 * smoothstep(0.0, 0.03, seen.r);
  seen = clamp(seen, 0.0, 1.0);
  // Dark is clear, so the film below can be seen through it
  colour = vec4(seen, max(max(seen.r, seen.g), seen.b));
}`;


// What is out of focus: every point becomes a small round disc, and bright points shine through as discs of their own
export const LENS_SHADER = /* glsl */ `#version 300 es
precision highp float;
out vec4 colour;
uniform sampler2D uPicture;
uniform vec2 uScreen, uPart; // uPart: which part of the picture is used
uniform float uDisc, uTaps; // uDisc: the radius of the disc, in pixels of the screen. uTaps: how many points of it are looked at, 32 at most
void main() {
  vec2 at = gl_FragCoord.xy / uScreen;
  vec4 sum = vec4(0.0); float all = 0.0, start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832; // every point begins somewhere else, or the edges would show steps
  for (float i = 0.0; i < 32.0; i++) {
    if (i >= uTaps) break;
    float a = i * 2.39996 + start, r = sqrt((i + 0.5) / uTaps) * uDisc;
    vec4 seen = textureLod(uPicture, clamp(at + vec2(cos(a), sin(a)) * r / uScreen, vec2(0.002), vec2(0.998)) * uPart, 0.0);
    float weight = 1.0 + 2.5 * seen.a * seen.a; sum += seen * weight; all += weight;
  }
  colour = sum / all;
}`;
