import Lenis from "lenis";
import type { Film } from "../createFilm";
import { glide, LEAST_PULL, nextRest, SCREEN_PER_SECOND } from "./scrollMath";

// Lets the scroll of the page move the film. The page is a circle: below its end it begins again, and both
// ends show the same picture.
// Whoever lets go in the middle of something is carried on to the next picture that is made to be looked at.

const LETS_GO = 130; // milliseconds after the last scroll until the film carries itself on
const KEY_SPEED = 1.2; // seconds of the film in one second. A key has no speed of its own, so it gives a push
const FURTHEST = 0.12; // the part of the circle that one throw can go
const KEYS: Record<string, number> = {
  ArrowDown: 1,
  PageDown: 1,
  End: 1,
  " ": 1,
  ArrowUp: -1,
  PageUp: -1,
  Home: -1,
};

export type ScrollDriver = ReturnType<typeof createScrollDriver>;

export function createScrollDriver(film: Film, scrollArea: HTMLElement) {
  const listeners = new AbortController();
  const length = film.ends[film.ends.length - 1] - film.ends[0];
  scrollArea.style.height = `calc(${(length * SCREEN_PER_SECOND).toFixed(0)}svh + 100lvh)`;

  let direction = 1;
  let isHurried = false; // the visitor scrolls while the eyes are still opening
  let isHeld = false; // a finger that rests on the screen holds the film
  let isCarried = true; // the scroll is on its way to a picture, or rests on one
  let goal = 0; // that picture, as a share of the circle
  let restedAt: number | undefined; // where the film stood when a finger began to pull it
  let touchedAt = 0;
  let lastTime = 0;
  let lastShare = 0;
  let lastHeight = 0;

  const lenis = new Lenis({
    infinite: true,
    syncTouch: true,
    lerp: 0.11,
    touchMultiplier: 0.9,
    virtualScroll: ({ event }) => {
      const isPinch = "touches" in event && event.touches.length > 1;
      const isZoom = "ctrlKey" in event && event.ctrlKey;
      if (isPinch || isZoom) return false;
      if (film.isAwake()) return true;
      // The first scroll only makes the eyes open a little faster.
      isHurried = true;
      if (event.cancelable) event.preventDefault();
      return false;
    },
  });

  const isGliding = () => lenis.isScrolling === "smooth";
  const scrollShare = () => (lenis.limit ? lenis.animatedScroll / lenis.limit : 0);
  const filmShare = () => (film.time - film.ends[0]) / length;
  const shortWay = (way: number) => way - Math.round(way); // around the circle

  // Puts the scroll exactly to where the film is.
  function meetFilm() {
    lastShare = filmShare();
    lenis.scrollTo(lastShare * lenis.limit, { immediate: true, force: true });
    film.catchUp();
  }

  // Goes on from where the film is, with the speed it already has.
  function carryOn(towards: number, isKey = false) {
    const here = filmShare();
    const speed = Math.max(isKey ? KEY_SPEED : 0, film.speed * towards);
    const isNextKey = isKey && isCarried && isGliding();
    const wanted = isNextKey
      ? shortWay(goal - here)
      : (lenis.targetScroll - lenis.animatedScroll) / lenis.limit + film.behind / length;
    const isTurning = isNextKey && wanted * towards < 0;

    // A throw is never stopped too early, and never goes further than the short way around the circle.
    const reach = isTurning ? 0 : Math.min(FURTHEST, Math.max(wanted * towards, (speed * 0.2) / length));
    goal = nextRest(here + reach * towards, towards, film.rests);
    isCarried = true;
    meetFilm();
    const { seconds, easing } = glide(Math.abs(goal - here) * length, speed);
    lenis.scrollTo(goal * lenis.limit, { duration: seconds, easing });
  }

  // A finger that hardly pulls does not move something this heavy.
  function rollBack() {
    if (restedAt === undefined) return false;
    const here = filmShare();
    const coming = (lenis.targetScroll - lenis.animatedScroll) / lenis.limit + film.behind / length;
    if (Math.abs(shortWay(here - restedAt) + coming) * length > LEAST_PULL) return false;
    goal = here + shortWay(restedAt - here);
    isCarried = true;
    meetFilm();
    const { seconds, easing } = glide(Math.abs(goal - here) * length, 0);
    lenis.scrollTo(goal * lenis.limit, { duration: seconds, easing });
    return true;
  }

  lenis.on("virtual-scroll", ({ deltaY, event }) => {
    if (!deltaY || !film.isAwake()) return;
    if (isCarried) restedAt = event.type.startsWith("touch") && !isGliding() ? filmShare() : undefined;
    direction = Math.sign(deltaY);
    touchedAt = performance.now();
    isCarried = false;
  });

  function onKey(event: KeyboardEvent) {
    const isButtonClick = event.key === " " && event.target instanceof HTMLButtonElement;
    const isShortcut = event.ctrlKey || event.altKey || event.metaKey;
    if (!KEYS[event.key] || isButtonClick || isShortcut) return;
    event.preventDefault();
    if (!film.isAwake()) {
      isHurried = true;
    } else if (!event.repeat) {
      direction = event.shiftKey ? -1 : KEYS[event.key];
      carryOn(direction, true);
    }
  }

  function onHold() {
    isHeld = true;
    if (isGliding()) isCarried = false; // the touch stops the glide, so it has to go on afterwards
  }

  function onRelease(event: TouchEvent) {
    if (event.touches.length) return; // another finger still holds the film
    isHeld = false;
    touchedAt = performance.now();
  }

  const { signal } = listeners;
  addEventListener("keydown", onKey, { signal });
  // Before Lenis stops the glide
  addEventListener("touchstart", onHold, { signal, passive: true, capture: true });
  addEventListener("touchend", onRelease, { signal });
  addEventListener("touchcancel", onRelease, { signal });

  return {
    get direction() {
      return direction;
    },

    // One picture. `time` is the clock of the page, in seconds.
    update(time: number) {
      // When the window gets a new height the page gets a new length, but the film stays where it is.
      if (lastHeight !== scrollArea.offsetHeight) {
        lastHeight = scrollArea.offsetHeight;
        isCarried &&= !isGliding();
        lenis.resize();
        if (film.isAwake()) meetFilm();
      }
      const hasLetGo = !isCarried && !isHeld && performance.now() - touchedAt > LETS_GO;
      if (hasLetGo && !rollBack()) carryOn(direction);
      lenis.raf(time * 1000);

      const share = scrollShare();
      const scrolled = shortWay(share - lastShare) * length;
      film.frame(lastTime ? time - lastTime : 0, scrolled, { isHurried, isPulled: !isCarried });
      lastTime = time;
      lastShare = share;
    },

    destroy() {
      listeners.abort();
      lenis.destroy();
    },
  };
}
