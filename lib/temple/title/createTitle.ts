import gsap from "gsap";
import { FACE_HIGH, faceWideAt, OPENING } from "../film";
import { drawLetters, placeLetters, RING_WIDTH } from "./letters";
import { TITLE_SHADER } from "./titleShader";

// The first thing on the page. The golden name is already there in the dark, and a light comes from low beside the
// letters and finds them. Later the others go dark and the O comes loose, a heavy ring of gold. It comes close, turns
// once, falls away from us and becomes the bindu between his brows.
// It has a small canvas of its own and does not need three.js, so it is there before the film has been loaded.

const ARRIVED = 4; // seconds until the name and both lines below it can be read
const FALLS = 1.55; // seconds that the ring needs for its way from us to his brows
// The round bindu below his tilak in the picture of his face, from the left and from below, and how high it is. FACE in
// eye.ts has the same middle and shape, but that file needs three.js
const BINDU = { x: 0.52, y: 0.437, size: 0.04 };
const MIDDLE = { x: 0.517, y: 0.405 };
const FLATNESS = 9 / 16;
const MOST_WIDE = 2560;

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const part = (time: number, from: number, long: number) => Math.min(1, Math.max(0, (time - from) / long));
const calm = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

const CORNERS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, CORNERS],
    [gl.FRAGMENT_SHADER, TITLE_SHADER],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? "The name could not be drawn");
  return program;
}

export type Title = ReturnType<typeof createTitle>;

export function createTitle(words: HTMLElement, options: { isStill: boolean; isSmall: boolean; left: () => number }) {
  const canvas = words.querySelector("canvas")!;
  const lines = words.querySelector<HTMLElement>("[data-lines]")!;
  const gl = canvas.getContext("webgl2", { antialias: false })!;
  if (!gl) throw new Error("This browser has no WebGL 2");
  const program = createProgram(gl);
  gl.useProgram(program);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const spots = new Map<string, WebGLUniformLocation | null>();
  function spot(name: string) {
    if (!spots.has(name)) spots.set(name, gl.getUniformLocation(program, name));
    return spots.get(name)!;
  }

  let place = placeLetters(1, 1);
  let drawnSize = ""; // not the size of the canvas: React starts twice in development, and then it is already right
  let time = options.isStill ? ARRIVED + 2 : 0;
  let pace = 1;
  let isThere = () => {};
  const arrives = new Promise<void>((resolve) => (isThere = resolve));
  if (options.isStill) isThere();

  // One picture with three things in it. Red: the letters. Green: a little soft, for their relief. Blue: very soft,
  // for the light around them. The soft ones are shadows, because Safari has no filter for a canvas.
  function drawName() {
    const { width, height } = canvas;
    const sharp = document.createElement("canvas");
    const picture = document.createElement("canvas");
    sharp.width = picture.width = width;
    sharp.height = picture.height = height;
    drawLetters(sharp.getContext("2d")!, place);
    const ctx = picture.getContext("2d")!;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    ctx.shadowOffsetX = width;
    for (const [colour, soft] of [
      ["#f00", 0],
      ["#0f0", 2.6],
      ["#00f", 15],
    ] as const) {
      ctx.shadowColor = colour;
      ctx.shadowBlur = 2 * soft * place.unit;
      ctx.drawImage(sharp, -width, 0);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  }

  function resize() {
    const { clientWidth, clientHeight } = words;
    if (!clientWidth || !clientHeight) return;
    const sharpness = Math.min(devicePixelRatio, options.isSmall ? 1.75 : 2, MOST_WIDE / clientWidth);
    const width = Math.round(clientWidth * sharpness);
    const height = Math.round(clientHeight * sharpness);
    if (drawnSize === `${width}x${height}`) return;
    drawnSize = `${width}x${height}`;
    canvas.width = width;
    canvas.height = height;
    // The stage is as high as a phone without its bars. The name and its lines have to fit into what is seen now
    place = placeLetters(width, Math.min(height, Math.round(innerHeight * sharpness)));
    drawName();
    lines.style.left = `${(place.x + 6 * place.unit) / sharpness}px`;
    lines.style.right = `${(width - place.right + 6 * place.unit) / sharpness}px`;
    lines.style.top = `${place.lowest / sharpness + clientHeight * (place.isTall ? 0.025 : 0.055)}px`;
    draw();
  }

  function draw() {
    const { width, height } = canvas;
    const { y, unit, stretch, foot, hole, isTall } = place;
    const left = options.left(); // seconds since the name began to leave
    const wide = faceWideAt(width / height);
    // His bindu on the screen
    const goalX = width / 2 + (BINDU.x - MIDDLE.x) * wide * height;
    const goalY = height * (1 - FACE_HIGH - (BINDU.y - MIDDLE.y) * wide * FLATNESS);
    const smallest = (BINDU.size * wide * FLATNESS * height) / (RING_WIDTH * unit);
    const rises = calm(part(time, 0.3, 3.6));
    const dims = calm(part(left, 0, 1.2));
    const comes = calm(part(left, 0.15, 1.2));
    const sinks = part(left, OPENING.lands - FALLS, FALLS) ** 2.2;
    const turns = calm(part(left, 0.25, OPENING.lands + 0.05 - 0.25));
    // It falls into the depth: fast on the screen while it is near, and slowly when it is far
    const largest = isTall ? 2.4 : 2.3;
    const depth = mix(1 / mix(1, largest, comes), 1 / smallest, sinks);
    const down = Math.min(1, Math.max(0, (depth - 1 / largest) / (1 / smallest - 1 / largest)));
    const set = (name: string, ...values: number[]) => {
      if (values.length === 1) gl.uniform1f(spot(name), values[0]);
      else if (values.length === 2) gl.uniform2f(spot(name), values[0], values[1]);
      else gl.uniform3f(spot(name), values[0], values[1], values[2]);
    };
    set("uSize", width, height);
    set("uTime", time);
    set("uUnit", unit);
    set("uStretch", stretch);
    set("uHole", hole.x, hole.y);
    // It begins low and close to the metal, so only the edges are seen, and then it comes round to the front
    const lightX = mix(0.2, 0.43, rises) * width;
    const lightY = mix(foot, y, rises) + 0.02 * height;
    set("uLight", lightX, lightY, mix(0.035, 0.24, rises));
    set("uPower", calm(part(time, 0.3, 2.4)) * (1 - calm(part(left, 0.15, 1))));
    // In screen heights. Before it closes it is wider than the name, on every shape of screen
    set("uReach", mix(Math.max(1.6, (1.5 * width) / height), 0.3, dims));
    set("uLoose", left);
    set("uRing", mix(mix(hole.x, width / 2, comes), goalX, down), mix(mix(hole.y, height * 0.47, comes), goalY, down));
    set("uScale", 1 / depth);
    set("uSquash", mix(1, 1 / stretch, comes)); // on a phone the O is tall, but his bindu is round
    set("uTurn", turns * Math.PI * 2, Math.sin(turns * Math.PI) * 0.42);
    // It goes out slowly, while the gold of his tilak begins to burn in the same place
    // Flat against his brow it mirrors only the dark room, so it needs more light there
    set("uRingLight", mix(1.25, 3, sinks) * (1 - calm(part(left, OPENING.lands + 0.3, OPENING.gone - OPENING.lands - 0.3))));
    set("uLooks", options.isSmall ? 2 : 4);
    gl.viewport(0, 0, width, height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    lines.style.opacity = String(calm(part(time, 2.7, 1.3)) * (1 - part(left, 0, 0.4)));
  }

  function onFrame(_time: number, passed: number) {
    // While the film is being loaded a picture can take long. Then the name waits and does not jump
    const seconds = Math.min(0.05, passed / 1000);
    time += seconds * pace;
    if (time >= ARRIVED) isThere();
    const isGone = options.left() >= OPENING.gone;
    if (!isGone) draw();
    canvas.hidden = isGone;
  }

  resize();
  const watcher = new ResizeObserver(resize);
  watcher.observe(words);
  if (!options.isStill) gsap.ticker.add(onFrame);

  return {
    arrives,
    // For a visitor who already scrolls: everything comes faster, but nothing is left out.
    hurry() {
      pace = 2;
    },
    dispose() {
      gsap.ticker.remove(onFrame);
      watcher.disconnect();
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
}
