// The film for phones. A phone cannot calculate the temple sixty times in a second, so here it is recorded, and the scroll turns its pages. The video chip of the
// phone unpacks the pictures. Between two of them we mix for a moment, so a slow finger sees no steps, and at rest one whole picture is seen. The recording is made by archive/film-tools/record.mjs.
import { LONG } from "./film.ts";

type Index = { wide: number; high: number; from: number; step: number; film: number; group: number; file: number; sizes: number[] };
const FOLDER = "/krishna/recorded/", TAIL_PACE = 24; // pictures in a second, for the leaves that go on falling at the end
const CODEC = "avc1.640028", SHARP = "avc1.640033"; // H.264, which every phone has a chip for
const isSupported = async (config: VideoDecoderConfig) => (await VideoDecoder.isConfigSupported(config).catch(() => undefined))?.supported ?? false;
const isTall = (canvas: HTMLCanvasElement) => canvas.clientWidth / canvas.clientHeight < 0.8;

// A phone with much memory and a strong video chip gets the recording that has as many pixels as its screen
async function chooseName(canvas: HTMLCanvasElement) {
  if (!isTall(canvas)) return "wide";
  const { deviceMemory = 8 } = navigator as { deviceMemory?: number };
  return deviceMemory >= 8 && canvas.clientWidth * devicePixelRatio > 950 && (await isSupported({ codec: SHARP, codedWidth: 1080, codedHeight: 2272, hardwareAcceleration: "prefer-hardware" })) ? "sharp" : "tall";
}
const HELD = 3; // pictures on the graphics card: the one we see, the one we mix it with, and one more for the way back
const MOST_ON_THE_WAY = 8, PATIENCE = 150; // pictures inside the video chip, and milliseconds until we ask it to hand over what it still holds
const MOST_WIDE = 1440; // pixels of the canvas. The recording has no more detail than that

// Which picture belongs to this place of the film. 12.3 is the twelfth one with a little of the next
export const frameAt = (position: number, { from, step, film }: Pick<Index, "from" | "step" | "film">) => Math.min(film - 1, Math.max(0, (position * LONG - from) / step));
// Two pictures on top of each other look blurred. So for most of the way between them only one is seen, and when the finger rests the film goes on to the nearer one
export const mixAt = (share: number) => { const t = Math.min(1, Math.max(0, (share - 0.3) / 0.4)); return t * t * (3 - 2 * t); };
export function settle(shown: number, frame: number, isResting: boolean, seconds: number) {
  const goal = isResting ? Math.round(frame) : frame, next = goal + (shown - goal) * Math.exp(-seconds * 14);
  return !isResting || Math.abs(goal - next) < 0.01 ? goal : next;
}
// A picture can only be unpacked after the ones before it in its group, because it only holds what has changed since then. The first of a group is a whole picture.
// So we go on where the video chip is, or begin again at the start of the group. In a fling the whole picture is enough, and the chip keeps up with the finger
export function piecesFor(needed: number[], lastGiven: number, group: number, isFling: boolean) {
  const first = needed[0], groupStart = first - (first % group);
  if (isFling) return { from: groupStart, to: groupStart };
  const canGoOn = lastGiven >= groupStart - 1 && lastGiven < first;
  return { from: canGoOn ? lastGiven + 1 : groupStart, to: needed[needed.length - 1] };
}

export const canPlay = () => "VideoDecoder" in window; // browsers only have it on https and on localhost

const CORNERS = `#version 300 es
out vec2 vUv; void main() { vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }`;
const PICTURE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uNow, uNext; uniform float uShare; uniform vec2 uPart; // uPart: how much of the recording fits on this screen
void main() { vec2 at = (vUv - 0.5) * uPart + 0.5; at.y = 1.0 - at.y; vec3 seen = mix(texture(uNow, at).rgb, texture(uNext, at).rgb, uShare);
  o = vec4(seen + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 160.0 * step(0.004, seen.r), 1.0); }`; // a fine grain, or the dark would show stripes

type Options = { signal: AbortSignal; position: () => number; onPlace: (place: number) => void; onTurned: () => void; onBroken: () => void };

export async function createRecorded(canvas: HTMLCanvasElement, { signal, position, onPlace, onTurned, onBroken }: Options) {
  const name = await chooseName(canvas), wasTall = isTall(canvas);
  const answer = await fetch(`${FOLDER}${name}.json`, { signal });
  if (!answer.ok) throw new Error(`${name}.json: ${answer.status}`);
  const index: Index = await answer.json(), { wide, high, film, group, file } = index;
  // The video chip first, and only without one the processor
  const configs = (["prefer-hardware", "no-preference"] as const).map((hardwareAcceleration): VideoDecoderConfig => ({ codec: name === "sharp" ? SHARP : CODEC, codedWidth: wide, codedHeight: high, optimizeForLatency: true, hardwareAcceleration }));
  const config = (await isSupported(configs[0])) ? configs[0] : configs[1], { sizes } = index, count = sizes.length;
  const starts: number[] = []; // where each picture begins inside its file
  sizes.forEach((_, i) => starts.push(i % file === 0 ? 0 : starts[i - 1] + sizes[i - 1]));
  if (!(await isSupported(config))) throw new Error("This browser cannot unpack the recording.");

  // The files come one after the other, and the one we need now comes before all others
  const files: (Promise<ArrayBuffer> | undefined)[] = new Array(Math.ceil(count / file)).fill(undefined), loaded: (ArrayBuffer | undefined)[] = [];
  async function fetchPart(n: number) {
    for (let tries = 0; ; tries++) {
      try {
        const part = await fetch(`${FOLDER}${name}-${n}.bin`, { signal });
        if (!part.ok) throw new Error(`${name}-${n}.bin: ${part.status}`);
        return (loaded[n] = await part.arrayBuffer());
      } catch (error) {
        if (signal.aborted || tries === 3) throw error;
        await new Promise((done) => setTimeout(done, 500 * 2 ** tries)); // a phone in a train loses its line for a moment
      }
    }
  }
  const load = (n: number) => (files[n] ??= fetchPart(n).catch((error) => { files[n] = undefined; throw error; }));
  async function loadAll() {
    while (!signal.aborted) {
      const here = Math.floor(frame / file), left = files.map((_, n) => n).filter((n) => !loaded[n]).sort((a, b) => Math.abs(a - here - 0.4) - Math.abs(b - here - 0.4)); // the next one before the last one
      if (left.length === 0) return;
      await load(left[0]).catch(() => new Promise((done) => setTimeout(done, 3000)));
      wake();
    }
  }

  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("This browser has no WebGL 2.");
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, PICTURE]] as const) { const shader = gl.createShader(type)!; gl.shaderSource(shader, code); gl.compileShader(shader); gl.attachShader(program, shader); }
  gl.linkProgram(program); gl.useProgram(program);
  const spot = (what: string) => gl.getUniformLocation(program, what), spots = { share: spot("uShare"), part: spot("uPart") };
  gl.uniform1i(spot("uNow"), 0); gl.uniform1i(spot("uNext"), 1);
  function blankPicture() {
    const texture = gl!.createTexture(); gl!.bindTexture(gl!.TEXTURE_2D, texture);
    for (const [what, how] of [[gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_MIN_FILTER, gl!.LINEAR]]) gl!.texParameteri(gl!.TEXTURE_2D, what, how);
    return texture;
  }
  const held = Array.from({ length: HELD }, () => ({ frame: -Infinity, texture: blankPicture() }));

  let frame = frameAt(position(), index), shown = frame, tail = 0, request = 0, last = 0, drawn = "", isOver = false;

  const onTheWay = new Set<number>(); // pictures that the video chip is unpacking
  let lastGiven = -1, lastAnswer = 0, isFlushing = false;
  const decoder = new VideoDecoder({ output: takePicture, error: breakDown });
  decoder.configure(config);

  function breakDown(error: Error) {
    if (isOver || signal.aborted) return;
    console.error("The recording could not be unpacked.", error); onBroken();
  }

  // A picture comes out of the video chip. It takes the place of the one that is furthest away from what we see
  function takePicture(picture: VideoFrame) {
    const number = Math.round(picture.timestamp / 1000), awayFrom = (one: number) => Math.abs(one - shown);
    onTheWay.delete(number); lastAnswer = performance.now();
    const furthest = held.reduce((a, b) => (awayFrom(b.frame) > awayFrom(a.frame) ? b : a));
    if (!isOver && !pictureAt(number) && awayFrom(number) < awayFrom(furthest.frame)) {
      gl!.activeTexture(gl!.TEXTURE0); gl!.bindTexture(gl!.TEXTURE_2D, furthest.texture);
      // texImage2D and not texSubImage2D: on Android the first stays on the graphics card (under 1 ms), the second goes through the processor (60 ms) and stops the page
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, picture);
      furthest.frame = number; drawn = "";
    }
    picture.close(); // gives its memory back at once
    wake();
  }

  // Gives the video chip only what is missing for the picture we want to see
  function unpackMissing(isFling: boolean) {
    const now = Math.floor(shown), needed = (shown === now ? [now] : [now, Math.min(count - 1, now + 1)]).filter((one) => !pictureAt(one));
    if (needed.length === 0 || isFlushing) return;
    if (onTheWay.has(needed[0]) || onTheWay.size >= MOST_ON_THE_WAY) return askForRest();
    const { from, to } = piecesFor(needed, lastGiven, group, isFling);
    if (isFling && (pictureAt(from) || onTheWay.has(from))) return;
    for (let i = from; i <= to; i++) {
      const part = Math.floor(i / file), data = loaded[part];
      if (!data) { load(part).then(wake, () => {}); return; }
      if (onTheWay.size === 0) lastAnswer = performance.now();
      decoder.decode(new EncodedVideoChunk({ type: i % group === 0 ? "key" : "delta", timestamp: i * 1000, data: new Uint8Array(data, starts[i], sizes[i]) }));
      onTheWay.add(i); lastGiven = i;
    }
  }
  // Some video chips keep the last pictures until more come. After a flush they have to begin with a whole picture again
  function askForRest() {
    if (performance.now() - lastAnswer < PATIENCE) return;
    isFlushing = true;
    decoder.flush().then(() => { isFlushing = false; lastGiven = -1; onTheWay.clear(); wake(); }, () => {}); // a fault goes to breakDown
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas, sharp = Math.min(devicePixelRatio, MOST_WIDE / Math.min(clientWidth, clientHeight));
    canvas.width = Math.round(clientWidth * sharp); canvas.height = Math.round(clientHeight * sharp); drawn = "";
  }
  function pictureAt(number: number) { return held.find((one) => one.frame === number)?.texture; }
  // While a picture is still on its way we show the nearest one that is there, so the film never stands still under a finger
  function nearest(to: number) {
    const best = held.reduce((a, b) => (Math.abs(b.frame - to) < Math.abs(a.frame - to) ? b : a));
    return Math.max(-1, best.frame);
  }
  function draw() {
    const now = Math.floor(shown), next = shown === now ? now : Math.min(count - 1, now + 1), isThere = pictureAt(now) && pictureAt(next), a = isThere ? now : nearest(shown), b = isThere ? next : a, share = isThere ? mixAt(shown - now) : 0, what = `${a} ${b} ${share.toFixed(3)}`;
    if (a < 0 || what === drawn) return isThere;
    drawn = what;
    const screen = canvas.width / canvas.height, own = wide / high;
    gl!.viewport(0, 0, canvas.width, canvas.height); gl!.uniform1f(spots.share, share); gl!.uniform2f(spots.part, Math.min(1, screen / own), Math.min(1, own / screen));
    [a, b].forEach((one, unit) => { gl!.activeTexture(gl!.TEXTURE0 + unit); gl!.bindTexture(gl!.TEXTURE_2D, pictureAt(one)!); });
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    return isThere;
  }

  function onFrame(now: number) {
    request = 0;
    if (isOver) return;
    const at = position(), before = frame, step = Math.min(0.1, (now - last) / 1000); last = now;
    tail = at >= 1 ? Math.min(count - film, tail + step * TAIL_PACE) : 0; // at the end the leaves go on falling
    frame = Math.min(count - 1, frameAt(at, index) + tail);
    const wasShown = shown; shown = settle(shown, frame, frame === before, step);
    unpackMissing(Math.abs(frame - before) > group);
    const isThere = draw();
    onPlace(Math.max(0, at));
    if (frame !== before || shown !== wasShown || !isThere || (at >= 1 && tail < count - film)) wake();
  }
  function wake() {
    if (request || isOver) return;
    request = requestAnimationFrame((now) => { if (now - last > 100) last = now; onFrame(now); });
  }

  function dispose() {
    isOver = true; if (decoder.state !== "closed") decoder.close(); cancelAnimationFrame(request); watcher.disconnect();
    gl!.getExtension("WEBGL_lose_context")?.loseContext(); // gives everything on the graphics card back at once
  }
  const watcher = new ResizeObserver(() => { if (canvas.clientWidth === 0) return; if (isTall(canvas) !== wasTall) return onTurned(); resize(); draw(); wake(); }); // a turned phone gets the other recording
  await load(Math.floor(frame / file));
  resize();
  const latest = performance.now() + 8000;
  while (!pictureAt(Math.floor(frame))) {
    if (signal.aborted || performance.now() > latest) { dispose(); throw new Error("The first picture of the recording did not come."); }
    shown = frame = Math.round(frameAt(position(), index)); unpackMissing(false);
    await new Promise((done) => setTimeout(done, 16));
  }
  return { start() { last = performance.now(); draw(); onPlace(Math.max(0, position())); watcher.observe(canvas); loadAll(); wake(); }, wake, dispose, name, seen: () => ({ frame, drawn }) }; // seen: so a check can see whether the picture follows the scroll
}
export type Recorded = Awaited<ReturnType<typeof createRecorded>>;
