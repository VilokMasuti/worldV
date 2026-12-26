import type { Film } from "../createFilm";
import { SCREEN_PER_SECOND } from "./scrollMath";

// For visitors who asked for less motion: one still picture for every part of the way, and between them the
// picture fades.

export const FADE = 700; // milliseconds, the same as .changing in KrishnaFilm.module.css

export function createStillPages(
  film: Film,
  scrollArea: HTMLElement,
  setIsChanging: (isChanging: boolean) => void,
) {
  const { ends } = film;
  const length = ends[ends.length - 1] - ends[0];
  scrollArea.style.height = `calc(${(length * SCREEN_PER_SECOND).toFixed(0)}svh + 100lvh)`;
  let shown = 0;
  let fading: ReturnType<typeof setTimeout> | undefined;
  film.showAt(ends[shown]);

  function onScroll() {
    const way = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const second = ends[0] + (scrollY / way) * length;
    const distances = ends.map((end) => Math.abs(end - second));
    const nearest = distances.indexOf(Math.min(...distances));
    if (nearest === shown) return;
    shown = nearest;
    clearTimeout(fading);
    setIsChanging(true);
    fading = setTimeout(() => {
      film.showAt(ends[shown]);
      setIsChanging(false);
    }, FADE);
  }
  addEventListener("scroll", onScroll, { passive: true });

  return {
    redraw() {
      film.showAt(ends[shown]);
    },
    destroy() {
      clearTimeout(fading);
      removeEventListener("scroll", onScroll);
    },
  };
}
