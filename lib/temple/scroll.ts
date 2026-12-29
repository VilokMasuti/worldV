// The scroll. Lenis gives it weight, ScrollTrigger says where we are, and GSAP plays two parts by itself: the opening with the
// name, and the greatest moment in slow motion.
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { entersPeak, OPENING, PEAK } from "./film";

const PULL = 14; // how hard somebody has to scroll back before the peak lets go. A trackpad trembles a little on its own
const BACK_KEYS = ["Escape", "ArrowUp", "PageUp", "Home"];

export type Scroll = ReturnType<typeof createScroll>;

// `onAwake` is given when the name still stands there. Then the page waits for open()
export function createScroll(area: HTMLElement, stage: HTMLElement, onMove: () => void, onAwake?: () => void) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true }); // the bar of a phone comes and goes all the time
  const listeners = new AbortController(), { signal } = listeners;
  const lenis = new Lenis({ lerp: 0.07, wheelMultiplier: 0.85 });
  const long = () => area.offsetHeight - stage.clientHeight, topOf = (place: number) => area.getBoundingClientRect().top + scrollY + place * long();
  let isAsleep = onAwake !== undefined;
  const film = { place: 0, left: 0, lit: isAsleep ? 0 : 1 }; // left: for how many seconds the name is already leaving. lit: his tilak
  let before = -1, held = scrollY, peak: gsap.core.Timeline | undefined;

  function follow({ progress }: { progress: number }) {
    if (peak || isAsleep) return;
    if (before >= 0 && entersPeak(before, progress)) return play();
    before = film.place = progress;
    onMove();
  }
  const trigger = ScrollTrigger.create({ trigger: area, start: "top top", end: () => `+=${long()}`, invalidateOnRefresh: true, onUpdate: follow, onRefresh: follow });

  function open() {
    if (!isAsleep || peak) return;
    peak = gsap.timeline({ onUpdate: onMove, onComplete: () => letGo(OPENING.awake) })
      .to(film, { left: OPENING.gone, duration: OPENING.gone, ease: "none" })
      .to(film, { lit: 1, duration: OPENING.lit - OPENING.lands, ease: "sine.inOut" }, OPENING.lands)
      .to(film, { place: OPENING.awake, duration: OPENING.open - OPENING.lit, ease: "none" }, OPENING.lit);
  }
  function play() {
    lenis.stop();
    held = scrollY;
    film.place = PEAK.from;
    peak = gsap.timeline({ onUpdate: onMove, onComplete: () => letGo(PEAK.to) })
      .to(film, { place: PEAK.strikes, duration: 1.5, ease: "none" }) // dark and silence
      .to(film, { place: PEAK.stand, duration: 3.6, ease: "none" }) // the ten strike, pair after pair
      .to(film, { place: PEAK.light, duration: 4, ease: "sine.inOut" }) // light falls on them from above
      .to(film, { place: PEAK.to, duration: 4.4, ease: "none" }); // and it reaches his face
  }
  // Gives the scroll back. `place` is where the page then stands, without it the visitor has already gone somewhere else
  function letGo(place?: number) {
    peak?.kill();
    peak = undefined;
    if (isAsleep) {
      isAsleep = false;
      film.lit = 1;
      onAwake!();
    }
    lenis.start();
    if (place === undefined) {
      before = -1; // a jump never starts the peak
      trigger.update();
      return follow(trigger); // the trigger may have moved already, while nobody listened
    }
    before = film.place = place;
    lenis.scrollTo(topOf(place), { immediate: true, force: true });
    onMove();
  }
  function leave() {
    if (!peak || isAsleep) return; // the opening has nothing above it
    letGo(PEAK.from - 0.004);
    lenis.scrollTo(topOf(PEAK.from - 0.05), { duration: 1.6 });
  }

  lenis.on("scroll", ScrollTrigger.update);
  lenis.on("virtual-scroll", ({ deltaY }) => {
    if (deltaY < -PULL) leave();
    // Whoever wants to go on gets there sooner, but only when his tilak burns, or when all ten stand
    if (peak && deltaY > PULL && (isAsleep ? film.lit === 1 : film.place >= PEAK.stand)) peak.timeScale(2.5);
  });
  addEventListener("keydown", (event) => { if (BACK_KEYS.includes(event.key)) leave(); }, { signal });
  // A link or a search in the page can still move it
  addEventListener("scroll", () => { if ((peak || isAsleep) && Math.abs(scrollY - held) > innerHeight * 0.2) letGo(); }, { signal, passive: true });
  const tick = (seconds: number) => lenis.raf(seconds * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  if (isAsleep) lenis.stop();
  follow(trigger);

  return {
    open,
    goal: () => film.place,
    left: () => film.left,
    lit: () => film.lit,
    dispose() {
      listeners.abort();
      peak?.kill();
      trigger.kill();
      gsap.ticker.remove(tick);
      lenis.destroy();
    },
  };
}
