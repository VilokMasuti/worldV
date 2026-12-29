"use client";

import { useEffect, useRef, useState } from "react";
import type { Film } from "@/lib/temple/createFilm";
import type { Scroll } from "@/lib/temple/scroll";
import { createSound, type Sound } from "@/lib/temple/sound";
import { createTitle, type Title } from "@/lib/temple/title/createTitle";
import { OpeningWords } from "./OpeningWords";
import styles from "./TempleFilm.module.css";

const DESCRIPTION =
  "The golden O of a name falls and becomes the bindu between two brows. A tilak lights up above it, and its light finds the sleeping face of black Krishna. He opens his eyes, and we go into one of them. " +
  "Inside of it he floats in an endless round temple, and the ten avatars carved in its walls turn to gold. Then the stone is gone and it is dark again. " +
  "Out of him strike the ten, two by two, great sculptures that turn to gold, and they stand behind his shoulders like wings: his Vishwarupa. " +
  "Light falls on them from above. Behind him he stands once more, as large as the sky, with many arms. At last the light reaches his face. " +
  "The ten return into him as sand, and he becomes dust. Morning light makes everything white, and the shadows of leaves fall on it.";
const STILLS = [1, 2, 3, 4, 5, 6, 7, 8];
const PATIENCE = 20000; // milliseconds. On a slow line the row of pictures is shown until the film is there
const MOST_ROUNDS = 2; // a phone without enough memory would lose the canvas again and again

const partAt = (place: number) => (place < 0.01 ? "opening" : place < 0.91 ? "film" : "morning");

export function TempleFilm() {
  const areaRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  const soundRef = useRef<Sound>(undefined);
  const isMuted = useRef(false);
  const [round, setRound] = useState(0); // a new canvas, when the graphics card has lost the old one
  const [hasName, setHasName] = useState(true); // the name stands there only once, before he wakes up
  const [isLate, setIsLate] = useState(false); // the visitor wants to go on, but the film is not loaded yet
  const [isReady, setIsReady] = useState(false);
  const [isSilent, setIsSilent] = useState(true);
  const [still, setStill] = useState<number>(); // without WebGL 2 the film is a row of pictures

  useEffect(() => {
    const canvas = canvasRef.current!;
    const area = areaRef.current!;
    const listeners = new AbortController();
    const { signal } = listeners;
    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sound = isCalm ? undefined : createSound();
    soundRef.current = sound;
    sound?.setMuted(isMuted.current); // a new round keeps the choice of the visitor
    setIsSilent(true);
    let film: Film | undefined;
    let scroll: Scroll | undefined;
    let title: Title | undefined;
    let areStills = false;

    function endName() {
      title?.dispose();
      title = undefined;
      setHasName(false);
    }
    const isBelow = () => scrollY > innerHeight * 0.2; // a reload in the middle, or the link that skips the film
    const isForPictures = process.env.NODE_ENV === "development" && location.search.includes("still");

    function onPlace(place: number) {
      sound?.follow(place);
      area.dataset.part = partAt(place);
    }

    let stills = new AbortController();
    function showStills() {
      areStills = true;
      stills.abort();
      stills = new AbortController();
      const follow = () => {
        const share = -area.getBoundingClientRect().top / (area.offsetHeight - canvas.clientHeight);
        setStill(Math.round(Math.min(1, Math.max(0, share)) * (STILLS.length - 1)));
        area.dataset.part = partAt(share);
      };
      follow();
      addEventListener("scroll", follow, { signal: stills.signal, passive: true });
    }

    function onTooSlow() {
      listeners.abort();
      film?.dispose();
      film = undefined;
      scroll?.dispose();
      sound?.setHidden(true);
      setIsReady(false);
      showStills();
    }

    // Browsers only allow sound after a click, a key or a touch. We keep listening: after a phone call it has to be allowed again
    async function allowSound(event: Event) {
      const isOnButton = event.target instanceof Element && event.target.closest("button");
      if (event.type !== "click" && isOnButton) return; // a click follows, and the button would turn it off again
      const isAllowed = await sound?.allow().catch(() => false);
      if (isAllowed && !signal.aborted) setIsSilent(isMuted.current);
    }

    // The first scroll, touch or key sets the name free
    const begins = new Promise<void>((resolve) => {
      function begin(event: Event) {
        if (event instanceof KeyboardEvent && ["Tab", "Shift", "Control", "Alt", "Meta"].includes(event.key)) return; // they only move the focus
        if (event.target instanceof Element && event.target.closest("a, button")) return;
        setIsLate(true);
        title?.hurry();
        resolve();
      }
      for (const name of ["wheel", "touchmove", "click", "keydown"]) addEventListener(name, begin, { signal, passive: true });
    });

    async function start() {
      const line = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
      const isDear = line?.saveData || ["slow-2g", "2g", "3g"].includes(line?.effectiveType ?? ""); // the film is 6 to 10 MB
      if (isCalm || isDear) { clearTimeout(late); return showStills(); } // who asked for less motion or less data gets quiet pictures
      const trial = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }); // without a graphics card the film would only stutter
      const isOldCard = (trial?.getParameter(trial.MAX_TEXTURE_SIZE) ?? 0) < 4096; // the large pictures do not fit on it
      trial?.getExtension("WEBGL_lose_context")?.loseContext(); // a page may only have a few of them
      if (round > MOST_ROUNDS || !trial) { clearTimeout(late); return showStills(); }
      const isSmall = isOldCard || Math.min(screen.width, screen.height) < 700 || matchMedia("(pointer: coarse)").matches || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || navigator.hardwareConcurrency <= 4; // a tablet has the memory of a phone, and an old laptop its speed
      const [{ createFilm }, { loadPictures }, { createScroll }] = await Promise.all([import("@/lib/temple/createFilm"), import("@/lib/temple/pictures"), import("@/lib/temple/scroll")]);
      if (signal.aborted) return;
      const pictures = await loadPictures(isSmall);
      const close = () => Object.values(pictures).flat().forEach((one) => one instanceof ImageBitmap && one.close()); // gives their memory back at once
      // In development React starts twice, and two films must never share one canvas
      if (signal.aborted) return close();
      const made = await createFilm(canvas, area, pictures, { isSmall, signal, goal: () => scroll?.goal() ?? 0, lit: () => scroll?.lit() ?? 1, isForPictures, onPlace, onTooSlow }).finally(isForPictures ? undefined : close); // the graphics card has its own copies by then
      if (signal.aborted) return made.dispose();
      film = made;
      if (!isForPictures) {
        if (isBelow()) endName();
        scroll = createScroll(area, canvas, made.wake, title && endName); // only now, so the peak never plays behind a film that is still loading
        film.state.place = scroll.goal();
      }
      film.start();
      clearTimeout(late);
      stills.abort();
      areStills = false;
      setStill(undefined);
      setIsReady(true);
      if (process.env.NODE_ENV === "development") Object.assign(window, { film }); // to look at any place from the console
      if (!title) return;
      await Promise.all([begins, title.arrives]);
      if (!signal.aborted) scroll?.open();
    }

    canvas.addEventListener("webglcontextlost", () => { if (signal.aborted) return; setIsReady(false); setRound((before) => before + 1); }, { signal });
    if (sound) {
      for (const name of ["click", "keydown", "touchend"]) addEventListener(name, allowSound, { signal });
      document.addEventListener("visibilitychange", () => {
        sound.setHidden(document.hidden);
        if (document.hidden) setIsSilent(true); // some phones ask for a new touch after that, and allowSound turns the button on again
      }, { signal });
    }
    const late = setTimeout(showStills, PATIENCE);
    if (isBelow() || isForPictures) endName();
    else if (wordsRef.current) {
      try {
        title = createTitle(wordsRef.current, { isStill: isCalm, isSmall: matchMedia("(pointer: coarse)").matches, left: () => scroll?.left() ?? 0 });
      } catch {
        endName(); // without WebGL 2 the row of pictures begins at once
      }
    }
    addEventListener("scroll", () => { if (title && !scroll && !areStills && isBelow()) endName(); }, { signal, passive: true });
    start().catch((error) => {
      if (signal.aborted) return;
      clearTimeout(late);
      console.error("The film could not be drawn.", error);
      scroll?.dispose();
      listeners.abort(); // before the canvas gives the memory of the graphics card back, or it would start a new round
      canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
      showStills();
    });

    return () => {
      listeners.abort();
      stills.abort();
      clearTimeout(late);
      title?.dispose();
      film?.dispose();
      scroll?.dispose();
      sound?.dispose();
    };
  }, [round]);

  function toggleSound() {
    soundRef.current?.allow().catch(() => false);
    if (isSilent && !isMuted.current) return; // the first click only allows the sound
    isMuted.current = !isMuted.current;
    soundRef.current?.setMuted(isMuted.current);
    setIsSilent(isMuted.current);
  }

  return (
    <section ref={areaRef} className={styles.film} data-part="opening">
      <div className={styles.stage}>
        <canvas key={round} ref={canvasRef} className={`${styles.picture} ${isReady ? styles.ready : ""}`} role="img" aria-label="A film of Krishna, moved by scrolling" aria-hidden={!isReady} />
        <p className="sr-only">{DESCRIPTION}</p>
        {still !== undefined &&
          STILLS.map((number, place) => Math.abs(place - still) < 2 && ( // only the ones we need soon, the film is still loading
            <picture key={number} className={`${styles.still} ${place === still ? styles.ready : ""}`}>
              <source media="(max-aspect-ratio: 4/5)" srcSet={`/krishna/film/phone-${number}.webp`} />
              <img src={`/krishna/film/wide-${number}.webp`} alt="" />
            </picture>
          ))}
        {hasName && <OpeningWords ref={wordsRef} isOverStills={still !== undefined} />}
        {hasName && isLate && !isReady && still === undefined && <span className={styles.sound} data-on="true" role="status" aria-label="Loading" />}
        {!hasName && (isReady || still !== undefined) && <span className={styles.more} aria-hidden="true" />}
        {isReady && !hasName && <button type="button" className={styles.sound} onClick={toggleSound} data-on={!isSilent} aria-label={isSilent ? "Turn sound on" : "Turn sound off"} />}
      </div>
    </section>
  );
}
