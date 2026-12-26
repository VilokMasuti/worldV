import type { Film } from "./createFilm";

// The mouse carries a small lamp over the scene. Pressing makes it brighter. A finger does not: it pulls the
// film, and the light would jump with every swipe.
export function followPointer(film: Film, signal: AbortSignal) {
  function onMove({ clientX, clientY, pointerType }: PointerEvent) {
    if (pointerType === "touch") return;
    film.pointAt({ x: (clientX - innerWidth / 2) / innerHeight, y: 1 - clientY / innerHeight });
  }
  function onPress(event: PointerEvent) {
    onMove(event);
    film.press(event.pointerType !== "touch");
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
