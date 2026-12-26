import type { Film } from "./createFilm";

// The hand of the visitor carries a small lamp over the scene. Pressing makes it brighter.
export function followPointer(film: Film, signal: AbortSignal) {
  function onMove({ clientX, clientY }: PointerEvent) {
    film.pointAt({ x: (clientX - innerWidth / 2) / innerHeight, y: 1 - clientY / innerHeight });
  }
  function onPress(event: PointerEvent) {
    onMove(event);
    film.press(true);
  }
  function onRelease(event: PointerEvent) {
    if (event.pointerType === "mouse") film.press(false);
    else film.letGo(); // a finger that is gone does not carry a lamp
  }

  addEventListener("pointermove", onMove, { signal, passive: true });
  addEventListener("pointerdown", onPress, { signal, passive: true });
  addEventListener("pointerup", onRelease, { signal });
  addEventListener("pointercancel", onRelease, { signal });
  document.documentElement.addEventListener("pointerleave", () => film.letGo(), { signal });
}
