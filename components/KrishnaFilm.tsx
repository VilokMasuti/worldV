"use client";

import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import type { Film } from "@/lib/krishna/createFilm";
import { followPointer } from "@/lib/krishna/followPointer";
import { createScrollDriver, type ScrollDriver } from "@/lib/krishna/scroll/createScrollDriver";
import { createStillPages } from "@/lib/krishna/scroll/createStillPages";
import { createSound, type Sound } from "@/lib/krishna/sound";
import { OPENING_WORDS } from "./openingWords";
import styles from "./KrishnaFilm.module.css";

const DESCRIPTION =
  "Two eyes open in the dark and find us: the black face of Krishna, with a golden tilak and galaxies in his skin. " +
  "The visitor carries a small lamp that lights his face. Then he goes back into the dark, and between his eyes a light walks around a great golden wheel. " +
  "In its middle the ten avatars of Vishnu come one after the other: each presses out of the wheel as stone, takes his colours and goes back. " +
  "Then Krishna comes and opens his eyes. The wheel turns faster until it throws off its gold and only its lotus stays behind his head, " +
  "and in a night full of stars the gold becomes ten golden statues around him, from Matsya to Kalki. " +
  "They become light that flows into his heart, and out of the lotus the wheel opens again behind him and strikes into its place. " +
  "At the end all of them go home into him, and his face looks at us again, as in the beginning.";

export function KrishnaFilm() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const soundRef = useRef<Sound>(undefined);
  const isMuted = useRef(false);
  const [isShown, setIsShown] = useState(false);
  const [isChanging, setIsChanging] = useState(false);
  const [isSilent, setIsSilent] = useState(true);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const scrollArea = scrollAreaRef.current!;
    const wantsStillness = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isSmallDevice = matchMedia("(pointer: coarse)").matches;
    const listeners = new AbortController();
    const { signal } = listeners;
    const sound = wantsStillness ? undefined : createSound();
    soundRef.current = sound;

    const entering = new AbortController(); // a click or a key goes on without the last words
    let lastTime = 0;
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
      sound?.follow(film.state, driver.direction, time - lastTime);
      lastTime = time;
    }

    // Browsers only allow sound after a click, a key or a touch.
    const allowing = new AbortController();
    async function allowSound(event: Event) {
      const isOnButton = event.target instanceof Element && event.target.closest("button");
      // A click follows, and the button would turn the sound off again
      if (event.type !== "click" && isOnButton) return;
      const isAllowed = await sound?.allow().catch(() => false);
      if (!isAllowed || signal.aborted) return;
      allowing.abort();
      setIsSilent(isMuted.current);
    }

    for (const name of ["click", "keydown"])
      addEventListener(name, () => entering.abort(), { signal, once: true });
    if (sound) {
      for (const name of ["click", "keydown", "touchend"])
        addEventListener(name, allowSound, { signal: allowing.signal });
      document.addEventListener("visibilitychange", () => sound.setHidden(document.hidden), { signal });
    }

    async function start() {
      const { createFilm } = await import("@/lib/krishna/createFilm");
      // In development React starts twice, and two films must never share one canvas
      if (signal.aborted) return;
      sound?.load().catch((error) => console.warn("The song could not be loaded.", error));
      const created = await createFilm(canvas, {
        isSmallDevice,
        isStill: wantsStillness,
        words: OPENING_WORDS,
        leave: AbortSignal.any([signal, entering.signal]),
      });
      if (signal.aborted) return created.dispose();
      film = created;
      resizeWatcher.observe(canvas);

      if (wantsStillness) {
        stillPages = createStillPages(film, scrollArea, setIsChanging);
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
      allowing.abort();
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
    if (isSilent && !isMuted.current) return; // the first click only allows the sound
    isMuted.current = !isMuted.current;
    soundRef.current?.setMuted(isMuted.current);
    setIsSilent(isMuted.current);
  }

  if (hasFailed) {
    return (
      <main className={styles.failed}>
        This page could not be drawn. Please reload it, or open it in another browser.
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <canvas
        ref={canvasRef}
        className={`${styles.picture} ${isChanging ? styles.changing : ""}`}
        role="img"
        aria-label={DESCRIPTION}
      />
      <div ref={scrollAreaRef} />
      {isShown ? (
        <button
          type="button"
          className={styles.sound}
          onClick={toggleSound}
          aria-pressed={!isSilent}
          aria-label="Sound"
        />
      ) : (
        <>
          <p className={styles.hint}>Tap to enter with sound</p>
          <span
            className={`${styles.sound} ${styles.waiting}`}
            role="status"
            aria-label="Loading. For the best experience, scroll slowly."
          />
        </>
      )}
    </main>
  );
}
