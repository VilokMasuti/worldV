import gsap from "gsap";
import { faceAt, OPENING } from "../film";
import { drawLetters, placeLetters, RING_WIDTH } from "./letters";
import { LENS_SHADER, TITLE_SHADER } from "./titleShader";

// The first thing on the page, and it arrives like the title of a film: the letters already stand in the dark, a warm light finds the
// O first and then the others, and the name comes nearer very slowly. When the visitor scrolls, the light leaves the others and the O comes loose,
// a heavy oval ring of gold. It comes to us, swings a little like a gate, and we go through it. On a computer it
// is out of focus right before our eye, like everything that is too near to a lens. On a phone everything stays sharp. Behind it his tilak lights up.
// It has a small canvas of its own and does not need three.js, so it is there before the film has been loaded.

const ARRIVED = 4; // seconds until the name and both lines below it can be read
// The middle of the tilak in the picture of his face, from the left and from below, and the height that faceAt() counts from
const TILAK = { x: 0.518, y: 0.62 };
const MIDDLE_Y = 0.405;
const FLATNESS = 9 / 16;
const MOST_WIDE = 2560;

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const part = (time: number, from: number, long: number) => Math.min(1, Math.max(0, (time - from) / long));
const calm = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

const CORNERS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;

function createProgram(gl: WebGL2RenderingContext, picture: string) {
  const program = gl.createProgram();
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, CORNERS],
    [gl.FRAGMENT_SHADER, picture],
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
  const program = createProgram(gl, TITLE_SHADER), lens = createProgram(gl, LENS_SHADER);
  const lensSpots = Object.fromEntries(["uScreen", "uPart", "uDisc", "uTaps"].map((name) => [name, gl.getUniformLocation(lens, name)]));
  // When the ring is near our eye it is out of focus. It is drawn into this picture first, and then through the lens
  const nearPicture = gl.createTexture(), nearFrame = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, nearPicture);
  for (const [what, how] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, what, how);
  gl.useProgram(program);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const scrollLine = words.querySelector<HTMLElement>("[data-scroll]")!;
  const spots = new Map<string, WebGLUniformLocation | null>();
  function spot(name: string) {
    if (!spots.has(name)) spots.set(name, gl.getUniformLocation(program, name));
    return spots.get(name)!;
  }

  let place = placeLetters(1, 1);
  let drawnSize = ""; // not the size of the canvas: React starts twice in development, and then it is already right
  let time = options.isStill ? ARRIVED + 2 : 0;
  let pace = 1;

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
      ["#0f0", 1.3],
      ["#00f", 7],
    ] as const) {
      ctx.shadowColor = colour;
      ctx.shadowBlur = 2 * soft * place.unit;
      ctx.drawImage(sharp, -width, 0);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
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
    gl.bindTexture(gl.TEXTURE_2D, nearPicture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, nearFrame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, nearPicture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    drawName();
    lines.style.top = `${place.foot / sharpness + clientHeight * (place.isTall ? 0.03 : 0.035)}px`;
    draw();
  }

  function draw() {
    const { width, height } = canvas;
    const { y, unit, stretch, foot, hole, isTall } = place;
    const left = options.left(); // seconds since the name began to leave
    const face = faceAt(width / height);
    // His tilak on the screen. We go through the ring towards it
    const goalX = width / 2 + (TILAK.x - face.x) * face.wide * height;
    const goalY = height * (1 - face.high - (TILAK.y - MIDDLE_Y) * face.wide * FLATNESS);
    const rises = calm(part(time, 0, 2.4));
    const dims = calm(part(left, 0, 1.2));
    const comes = calm(part(left, 0.45, 1.0));
    const passes = calm(part(left, 1.4, OPENING.gone - 1.4)) * 0.6 + part(left, 1.4, OPENING.gone - 1.4) * 0.4;
    const swings = Math.sin(Math.PI * part(left, 0.45, 2.5));
    // The name is one piece and is never stretched. It comes towards us, a little faster at first and then almost standing still
    const near = 0.93 + 0.07 * (1 - (1 - part(time, 0, ARRIVED + 3)) ** 3) + 0.03 * calm(part(left, 0, 1.6)), middleY = height * 0.44;
    // At the end its opening is larger than the screen, and we are through
    const largest = isTall ? 1.5 : 1.7, through = 1.7 * Math.hypot(width / 2 / (31 * unit), height / 2 / (36 * unit));
    const scale = mix(near, largest, comes) * (through / largest) ** passes;
    // The light finds the O first, then its neighbours. On the way out it leaves the others almost together, or for a moment another name would stand there, and the O stays
    const lights = place.middles.map((_, i) => { const away = Math.abs(i - 3); return calm(part(time, away * 0.28, 2.0)) * (i === 3 ? 1 : 1 - calm(part(left, 0.10 + 0.05 * (3 - away), 0.62))); });
    const ringX = width / 2 + (hole.x - width / 2) * near, ringY = middleY + (hole.y - middleY) * near;
    const set = (name: string, ...values: number[]) => {
      if (values.length === 1) gl.uniform1f(spot(name), values[0]);
      else if (values.length === 2) gl.uniform2f(spot(name), values[0], values[1]);
      else gl.uniform3f(spot(name), values[0], values[1], values[2]);
    };
    set("uSize", width, height);
    set("uTime", time);
    gl.uniform1fv(spot("uMiddle"), place.middles);
    set("uNear", near);
    gl.uniform1fv(spot("uLights"), lights);
    set("uUnit", unit);
    set("uStretch", stretch);
    set("uHole", hole.x, hole.y);
    // It begins low and close to the metal, so only the edges are seen, and then it comes round to the front
    const lightX = mix(0.2, isTall ? 0.43 : 0.47, rises) * width;
    const lightY = mix(foot, isTall ? y : y + (foot - y) * 0.25, rises) + 0.02 * height;
    set("uLight", lightX, lightY, mix(0.09, isTall ? 0.24 : 0.40, rises));
    set("uPower", calm(part(time, 0, 1.6)) * (1 - calm(part(left, 0.15, 1))));
    // In screen heights. Before it closes it is wider than the name, on every shape of screen
    set("uReach", mix(Math.max(1.6, (1.5 * width) / height), 0.3, dims));
    set("uLoose", left);
    set("uRing", mix(mix(ringX, width / 2, comes), goalX, passes), mix(mix(ringY, height * 0.47, comes), goalY, passes));
    set("uScale", scale);
    set("uTurn", swings * 0.5, swings * 0.10);
    set("uRingLight", 1.25);
    // Our eye finds the name at the beginning. Then it follows the O, so the other letters go out of focus, and when the ring passes right before our eye it does too
    set("uSoft", options.isSmall ? 0 : Math.log2(1 + (unit * 7) * Math.max(1 - calm(part(time, 0, 1.9)), calm(part(left, 0.1, 0.9)))));
    const disc = options.isSmall ? 0 : Math.min(height, width * 1.2) * 0.030 * calm(part(passes, 0.10, 0.62)), isSoft = disc > 0.5, coarse = disc > 5 ? 2 : 1; // what is so soft needs only a quarter of the pixels
    set("uLooks", coarse > 1 ? 2 : options.isSmall ? 2 : 4);
    set("uPixel", coarse);
    gl.bindFramebuffer(gl.FRAMEBUFFER, isSoft ? nearFrame : null);
    gl.viewport(0, 0, Math.floor(width / coarse), Math.floor(height / coarse));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (isSoft) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.useProgram(lens);
      gl.bindTexture(gl.TEXTURE_2D, nearPicture);
      gl.uniform2f(lensSpots.uScreen, width, height);
      gl.uniform2f(lensSpots.uPart, Math.floor(width / coarse) / width, Math.floor(height / coarse) / height);
      gl.uniform1f(lensSpots.uDisc, disc);
      gl.uniform1f(lensSpots.uTaps, 32);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    }
    lines.style.opacity = String(calm(part(time, 1.9, 1.2)) * (1 - part(left, 0, 0.4)));
    scrollLine.style.opacity = String(calm(part(time, 2.5, 1.2)) * (1 - part(left, 0, 0.4)));
  }

  function onFrame(_time: number, passed: number) {
    // While the film is being loaded a picture can take long. Then the name waits and does not jump
    const seconds = Math.min(0.05, passed / 1000);
    time += seconds * pace;
    const isGone = options.left() >= OPENING.gone;
    if (!isGone) draw();
    canvas.hidden = isGone;
  }

  resize();
  const watcher = new ResizeObserver(resize);
  watcher.observe(words);
  if (!options.isStill) gsap.ticker.add(onFrame);

  return {
    // For a visitor who already scrolls: everything comes faster, but nothing is left out.
    hurry() {
      pace = 2;
    },
    dispose() {
      gsap.ticker.remove(onFrame);
      watcher.disconnect();
      for (const picture of [texture, nearPicture]) gl.deleteTexture(picture);
      gl.deleteFramebuffer(nearFrame);
      for (const each of [program, lens]) gl.deleteProgram(each);
    },
  };
}
