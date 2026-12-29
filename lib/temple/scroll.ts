// The scroll. It belongs to the visitor alone: nothing is ever locked and nothing moves by itself, from the name to the last picture and back.
// Lenis reads the wheel and the finger, ScrollTrigger knows where the film begins and ends, and one spring makes the movement smooth.
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { OPENING, WEIGHT } from "./film";
import { pull } from "./spring";

const JUMP = 0.5; // a link that goes further than this is followed at once
export type Scroll = ReturnType<typeof createScroll>;

// A position is a place of the film. The opening with the name lies before it, from -OPENING.long to 0
export function createScroll(area: HTMLElement, stage: HTMLElement, onMove: () => void) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true }); // the bar of a phone comes and goes all the time
  const listeners = new AbortController(), { signal } = listeners;
  const lenis = new Lenis({ lerp: 0.1 });
  const trigger = ScrollTrigger.create({ trigger: area, start: "top top", end: () => `+=${area.offsetHeight - stage.clientHeight}`, invalidateOnRefresh: true });
  const long = 1 + OPENING.long;
  const topOf = (position: number) => trigger.start + ((position + OPENING.long) / long) * (trigger.end - trigger.start);
  const positionOf = (top: number) => Math.min(1, Math.max(0, (top - trigger.start) / (trigger.end - trigger.start || 1))) * long - OPENING.long;
  const at = { value: positionOf(scrollY), speed: 0 }, isReload = at.value > OPENING.waits;
  const kept = { position: at.value, wide: innerWidth }; // where the visitor is, for a phone that is turned
  let isReady = isReload;

  // A turned phone has another height, so the same line of the page would be another place of the film
  function onRefresh() {
    if (innerWidth !== kept.wide && kept.position < 1) lenis.scrollTo(topOf(kept.position), { immediate: true, force: true });
    kept.wide = innerWidth;
  }
  function tick(seconds: number, milliseconds: number) {
    lenis.raf(seconds * 1000);
    // The spring follows the raw goal of the scroll, not the one Lenis has already smoothed. Two of them would feel like rubber
    const wanted = positionOf(lenis.targetScroll), goal = isReady ? wanted : Math.min(wanted, OPENING.waits), before = at.value;
    if (Math.abs(goal - at.value) > JUMP) { at.value = goal; at.speed = 0; } else pull(at, goal, Math.min(milliseconds, 100) / 1000, WEIGHT);
    if (Math.abs(goal - at.value) < 0.00002 && Math.abs(at.speed) < 0.0002) { at.value = goal; at.speed = 0; }
    if (at.value !== before) onMove();
  }
  ScrollTrigger.addEventListener("refresh", onRefresh);
  lenis.on("scroll", ScrollTrigger.update);
  lenis.on("scroll", onMove); // below the film the place stays 1, but the film has to live again as soon as it is seen
  addEventListener("scroll", () => {
    if (lenis.isScrolling === "smooth" && Math.abs(scrollY - lenis.animatedScroll) > 3) lenis.reset(); // somebody took the scrollbar
    if (innerWidth === kept.wide) kept.position = positionOf(scrollY);
  }, { signal, passive: true });
  gsap.ticker.add(tick);

  return {
    position: () => at.value,
    // Until the film is loaded the golden O waits before us, wherever the page is. Then it goes on from there
    ready() { isReady = true; },
    dispose() {
      listeners.abort();
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      trigger.kill();
      gsap.ticker.remove(tick);
      lenis.destroy();
    },
  };
}
