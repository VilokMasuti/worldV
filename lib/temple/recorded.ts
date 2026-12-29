// The film for phones. A phone cannot calculate the temple sixty times in a second, so here it is recorded, and the scroll turns its pages. The video chip of the
// phone unpacks the pictures, and between two of them we mix, so a slow finger sees no steps. The recording is made by archive/film-tools/record.mjs.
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
const MOST_WIDE = 1440; // pixels of the canvas. The recording has no more detail than that

// Which picture belongs to this place of the film. 12.3 is the twelfth one with a little of the next
export const frameAt = (position: number, { from, step, film }: Pick<Index, "from" | "step" | "film">) => Math.min(film - 1, Math.max(0, (position * LONG - from) / step));
// Only a whole group of pictures can be unpacked. We hold two: the one we look at, and the one the visitor scrolls to. The first is the more urgent one
export function groupsFor(frame: number, direction: number, group: number, count: number) {
  const now = Math.floor(frame), next = Math.min(count - 1, now + 1), far = direction < 0 ? Math.max(0, next - group + 1) : Math.min(count - 1, now + group - 1);
  return [...new Set([now, next, far].map((one) => Math.floor(one / group)))].slice(0, 2);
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
      wakeDecoder();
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
    const texture = gl!.createTexture(); gl!.bindTexture(gl!.TEXTURE_2D, texture); gl!.texStorage2D(gl!.TEXTURE_2D, 1, gl!.RGBA8, wide, high);
    for (const [what, how] of [[gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_MIN_FILTER, gl!.LINEAR]]) gl!.texParameteri(gl!.TEXTURE_2D, what, how);
    return texture;
  }
  // Room for two groups. `has` says which pictures of the group are already there
  const rooms = [0, 1].map(() => ({ group: -1, isFull: false, has: new Array<boolean>(group).fill(false), textures: Array.from({ length: group }, blankPicture) }));

  let frame = frameAt(position(), index), direction = 1, tail = 0, request = 0, last = 0, drawn = "", isOver = false;
  let wakeDecoder = () => {};

  // Unpacks what is needed, one group after the other. Between two of them it looks where the visitor is now. In a fling only the first picture of a group is
  // unpacked, eight times as fast, so also a weak chip keeps up with the finger
  async function unpack() {
    let room = rooms[0], fault: Error | undefined, before = frame;
    const decoder = new VideoDecoder({
      error: (error) => { fault = error; },
      output: (picture) => {
        const i = Math.round(picture.timestamp / 1000) - room.group * group;
        if (!isOver && i >= 0 && i < group) { gl!.activeTexture(gl!.TEXTURE0); gl!.bindTexture(gl!.TEXTURE_2D, room.textures[i]); gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, wide, high, gl!.RGBA, gl!.UNSIGNED_BYTE, picture); room.has[i] = true; drawn = ""; }
        picture.close(); wake();
      },
    });
    decoder.configure(config);
    try {
      while (!isOver) {
        const wanted = groupsFor(frame, direction, group, count), isFling = Math.abs(frame - before) > group, missing = wanted.find((one) => !rooms.some((room) => room.group === one && (room.isFull || isFling)) && loaded[Math.floor((one * group) / file)]);
        for (const part of wanted.map((one) => Math.floor((one * group) / file))) if (!loaded[part]) load(part).then(() => wakeDecoder(), () => {}); // only for a file that is still missing, or this would wake itself for ever
        before = frame;
        if (missing === undefined) { await new Promise<void>((done) => { wakeDecoder = done; }); continue; }
        const away = (one: { group: number }) => Math.abs(one.group - frame / group); // the picture we see right now stays until a nearer one is there
        room = rooms.find((one) => one.group === missing) ?? rooms.filter((one) => !wanted.includes(one.group)).sort((a, b) => away(b) - away(a))[0] ?? rooms[1];
        if (room.group !== missing) { room.group = missing; room.has.fill(false); }
        room.isFull = !isFling;
        const first = missing * group, part = Math.floor(first / file); let at = 0;
        for (let i = part * file; i < first; i++) at += sizes[i];
        for (let i = first; i < Math.min(count, first + (isFling ? 1 : group)); i++) { decoder.decode(new EncodedVideoChunk({ type: i === first ? "key" : "delta", timestamp: i * 1000, data: new Uint8Array(loaded[part]!, at, sizes[i]) })); at += sizes[i]; }
        await decoder.flush();
        if (fault) throw fault;
      }
    } finally { if (decoder.state !== "closed") decoder.close(); }
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas, sharp = Math.min(devicePixelRatio, MOST_WIDE / Math.min(clientWidth, clientHeight));
    canvas.width = Math.round(clientWidth * sharp); canvas.height = Math.round(clientHeight * sharp); drawn = "";
  }
  const pictureAt = (i: number) => { const room = rooms.find((one) => one.group === Math.floor(i / group)); return room?.has[i % group] ? room.textures[i % group] : undefined; };
  // While a picture is still on its way we show the nearest one that is there, so the film never stands still under a finger
  function nearest(to: number) {
    let best = -1;
    for (const room of rooms) room.has.forEach((has, i) => { const one = room.group * group + i; if (has && (best < 0 || Math.abs(one - to) < Math.abs(best - to))) best = one; });
    return best;
  }
  function draw() {
    const now = Math.floor(frame), next = Math.min(count - 1, now + 1), isThere = pictureAt(now) && pictureAt(next), a = isThere ? now : nearest(frame), b = isThere ? next : a, share = isThere ? frame - now : 0, what = `${a} ${b} ${share.toFixed(3)}`;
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
    if (frame !== before) { direction = Math.sign(frame - before); wakeDecoder(); }
    const isThere = draw();
    onPlace(Math.max(0, at));
    if (frame !== before || !isThere || (at >= 1 && tail < count - film)) wake();
  }
  function wake() {
    if (request || isOver) return;
    request = requestAnimationFrame((now) => { if (now - last > 100) last = now; onFrame(now); });
  }

  function dispose() {
    isOver = true; wakeDecoder(); cancelAnimationFrame(request); watcher.disconnect();
    gl!.getExtension("WEBGL_lose_context")?.loseContext(); // gives everything on the graphics card back at once
  }
  const watcher = new ResizeObserver(() => { if (canvas.clientWidth === 0) return; if (isTall(canvas) !== wasTall) return onTurned(); resize(); draw(); wake(); }); // a turned phone gets the other recording
  await load(Math.floor(frame / file));
  resize();
  const working = unpack();
  working.catch((error) => { if (!isOver && !signal.aborted) { console.error("The recording could not be unpacked.", error); onBroken(); } });
  const latest = performance.now() + 8000;
  while (!pictureAt(Math.floor(frame))) {
    if (signal.aborted || performance.now() > latest) { dispose(); throw new Error("The first picture of the recording did not come."); }
    await new Promise((done) => setTimeout(done, 16));
    frame = frameAt(position(), index); wakeDecoder();
  }
  return { start() { last = performance.now(); draw(); onPlace(Math.max(0, position())); watcher.observe(canvas); loadAll(); wake(); }, wake, dispose, name, seen: () => ({ frame, drawn }) }; // seen: so a check can see whether the picture follows the scroll
}
export type Recorded = Awaited<ReturnType<typeof createRecorded>>;
