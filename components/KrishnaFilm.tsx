"use client";

import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import type { Film } from "@/lib/krishna/createFilm";
import { followPointer } from "@/lib/krishna/followPointer";
import { createScrollDriver, type ScrollDriver } from "@/lib/krishna/scroll/createScrollDriver";
import { createStillPages } from "@/lib/krishna/scroll/createStillPages";
import { createSound, type Sound } from "@/lib/krishna/sound";
import { OpeningWords, wheelGoesHome, wordsAreOver } from "./OpeningWords";
import styles from "./KrishnaFilm.module.css";

const DESCRIPTION =
  "Two eyes open in the dark and find us: the black face of Krishna, with a golden tilak and galaxies in his skin. " +
  "The visitor carries a small lamp that lights his face. Then he goes back into the dark, and between his eyes a light walks around a great silver wheel. " +
  "In front of it the ten avatars of Vishnu come one after the other, each woven out of golden threads and grains of light. " +
  "Then Krishna comes, the wheel turns to gold, and he opens his eyes. The wheel turns faster until it becomes light, the stars go out, " +
  "and in complete darkness all ten stand around him in their own colours, from Matsya to Kalki, and below the waist they are light that streams into him: his Vishwarupa. " +
  "Then all of them go into his heart, and out of it the golden wheel comes back behind him and strikes into its place, and the stars are there again. " +
  "At the end everything goes home into him, and his face looks at us again, as in the beginning.";

const CORNER =
  "fixed right-[max(12px,env(safe-area-inset-right))] bottom-[max(12px,env(safe-area-inset-bottom))] size-12 cursor-pointer rounded-full";
const SIGN = "pointer-events-none fixed inset-x-0 text-center font-[Georgia,serif] text-sm/[1.4]";

export function KrishnaFilm() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  const soundRef = useRef<Sound>(undefined);
  const isMuted = useRef(false);
  const [isShown, setIsShown] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [isChanging, setIsChanging] = useState(false);
  const [isSilent, setIsSilent] = useState(true);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const scrollArea = scrollAreaRef.current!;
    const words = wordsRef.current!;
    const wantsStillness = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isSmallDevice = matchMedia("(pointer: coarse)").matches;
    const listeners = new AbortController();
    const { signal } = listeners;
    const sound = wantsStillness ? undefined : createSound();
    soundRef.current = sound;

    const entering = new AbortController(); // a click or a key goes on without the last words
    let film: Film | undefined;
    let driver: ScrollDriver | undefined;
    let stillPages: ReturnType<typeof createStillPages> | undefined;

    history.scrollRestoration = "manual";
    scrollTo(0, 0);

    const resizeWatcher = new ResizeObserver(() => {
      film?.resize();
      stillPages?.redraw();
    });

    function onFrame(time: number) {
      if (!film || !driver) return;
      driver.update(time);
      setIsWaiting(film.isWaiting());
      sound?.follow(film.state, driver.direction);
    }

    // Browsers only allow sound after a click, a key or a touch. A phone call can stop it later, and then the
    // next touch brings it back.
    async function allowSound(event: Event) {
      const isOnButton = event.target instanceof Element && event.target.closest("button");
      // A click follows, and the button would turn the sound off again
      if (event.type !== "click" && isOnButton) return;
      const isAllowed = await sound?.allow().catch(() => false);
      if (!isAllowed || signal.aborted) return;
      setIsSilent(isMuted.current);
    }

    for (const name of ["click", "keydown"])
      addEventListener(name, () => entering.abort(), { signal, once: true });
    if (sound) {
      for (const name of ["click", "keydown", "touchend"]) addEventListener(name, allowSound, { signal });
      document.addEventListener("visibilitychange", () => sound.setHidden(document.hidden), { signal });
    }

    const over = wordsAreOver(words, entering.signal);
    async function start() {
      const { createFilm } = await import("@/lib/krishna/createFilm");
      // In development React starts twice, and two films must never share one canvas
      if (signal.aborted) return;
      sound?.load().catch((error) => console.warn("The song could not be loaded.", error));
      const [created] = await Promise.all([createFilm(canvas, { isSmallDevice }), over]);
      if (!wantsStillness) await wheelGoesHome(words);
      if (signal.aborted) return created.dispose();
      film = created;
      resizeWatcher.observe(canvas);

      if (wantsStillness) {
        stillPages = createStillPages(film, scrollArea, setIsChanging);
        setIsWaiting(true);
        addEventListener("scroll", () => setIsWaiting(false), { signal, once: true });
      } else {
        driver = createScrollDriver(film, scrollArea);
        followPointer(film, signal);
        gsap.ticker.lagSmoothing(0);
        gsap.ticker.add(onFrame);
      }
      // To look at any second from the console: film.showAt(30)
      if (process.env.NODE_ENV === "development") Object.assign(window, { film });
      setIsShown(true);
    }

    start().catch((error) => {
      if (signal.aborted) return;
      console.error("The page could not be drawn.", error);
      setHasFailed(true);
    });

    return () => {
      listeners.abort();
      resizeWatcher.disconnect();
      gsap.ticker.remove(onFrame);
      driver?.destroy();
      stillPages?.destroy();
      film?.dispose();
      sound?.dispose();
      history.scrollRestoration = "auto";
    };
  }, []);

  function toggleSound() {
    // A phone call can stop all sound of the page, and only a touch brings it back
    soundRef.current?.allow().catch(() => false);
    if (isSilent && !isMuted.current) return; // the first click only allows the sound
    isMuted.current = !isMuted.current;
    soundRef.current?.setMuted(isMuted.current);
    setIsSilent(isMuted.current);
  }

  if (hasFailed) {
    return (
      <main className="grid min-h-dvh place-items-center bg-black p-6 text-center text-[rgb(80%_77%_71%)]">
        This page could not be drawn. Please reload it, or open it in another browser.
      </main>
    );
  }

  return (
    <main className={`${styles.page} relative`}>
      <canvas
        ref={canvasRef}
        // The part that can be seen. The page never scrolls by itself here, so the bar of a phone never goes away
        className={`${styles.picture} fixed inset-x-0 top-0 block h-dvh w-full ${isChanging ? styles.changing : ""}`}
        role="img"
        aria-label={DESCRIPTION}
      />
      <div ref={scrollAreaRef} />
      {isWaiting && (
        <p
          className={`${styles.scroll} ${SIGN} bottom-[max(22px,env(safe-area-inset-bottom))] text-[rgb(231_226_214)]`}
        >
          Scroll slowly
        </p>
      )}
      {isShown ? (
        <button
          type="button"
          className={`${styles.sound} ${CORNER}`}
          onClick={toggleSound}
          aria-pressed={!isSilent}
          aria-label="Sound"
        />
      ) : (
        <>
          <OpeningWords ref={wordsRef} />
          <p
            className={`${styles.hint} ${SIGN} bottom-[max(28px,env(safe-area-inset-bottom))] text-[rgb(150_146_138)]`}
          >
            Tap or press any key for sound
          </p>
          <span
            className={`${styles.sound} ${styles.waiting} ${CORNER}`}
            role="status"
            aria-label="Loading. For the best experience, scroll slowly."
          />
        </>
      )}
    </main>
  );
}
