"use client";

import { AnimatePresence, domAnimation, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { OPENING, openingAt, partAt, SONG, speechAt, type Part } from "@/lib/temple/film";
import type { Film } from "@/lib/temple/createFilm";
import type { Lite } from "@/lib/temple/lite/createLite";
import type { Recorded } from "@/lib/temple/recorded";
import type { Scroll } from "@/lib/temple/scroll";
import { createSound, type Sound } from "@/lib/temple/sound";
import { createTitle, type Title } from "@/lib/temple/title/createTitle";
import { Chakra } from "./Chakra";
import { GoldenWords } from "./GoldenWords";
import { OpeningWords } from "./OpeningWords";
import styles from "./TempleFilm.module.css";

const DESCRIPTION =
  "The name Vilok stands in royal golden letters. Its O comes nearer like a gate, and we go through it. Behind it a tilak lights up between two brows, and its light finds the sleeping face of black Krishna. He opens his eyes, and he himself stands in both of them. We go into one. " +
  "Inside he floats in an endless round temple, a burning chakra behind his head, and the ten avatars carved in its walls turn to gold. The temple goes dark. " +
  "Then his ten avatars turn to gold in the wall one after the other, from Matsya to Kalki, and from the back of each one a stream of light winds in a spiral to his back. When all ten are joined, golden light runs over every ring of the wall. He says: I am the source of all. From me everything moves. Bhagavad Gita 10.8. " +
  "The light of the ten goes home into him, and we return through the same eye. He closes his eyes, and it becomes day: his sleeping face is on a white wall. White comes slowly from all sides until his whole face is white. Then the gold of his tilak begins to glow, the only colour on him. A pink and an orange maple open their leaves before it.";
const STILLS = [1, 2, 3, 4, 5, 6, 7, 8];
const PATIENCE = 20000; // milliseconds. On a slow line the row of pictures is shown until the film is there
const MOST_ROUNDS = 3; // a phone without enough memory would lose the canvas again and again
// The film can be shown in four ways: drawn live, as a recording for phones and slow computers, or as a row of still pictures.
// "lite" is the lighter live film for phones. It is not finished, so only an address with ?live shows it
type Way = "live" | "lite" | "recorded" | "stills";

const APPEARS = { initial: { opacity: 0, scale: 0.6 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.6 }, transition: { type: "spring", stiffness: 260, damping: 26 } } as const;

export function TempleFilm() {
  const areaRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  const sayingRef = useRef<HTMLQuoteElement>(null);
  const soundRef = useRef<Sound>(undefined);
  const isMuted = useRef(false);
  const [round, setRound] = useState(0); // a new canvas, when the graphics card has lost the old one or the film goes on in another way
  const wayRef = useRef<Way>(undefined);
  const [hasName, setHasName] = useState(true); // false when the name cannot be drawn
  const [isLate, setIsLate] = useState(false); // the visitor wants to go on, but the film is not loaded yet
  const [isReady, setIsReady] = useState(false);
  const [isSilent, setIsSilent] = useState(true);
  const hasCalled = useRef(false);
  const [isCalling, setIsCalling] = useState(false); // the song would begin, but the browser waits for a touch: the button breathes once
  const [part, setPart] = useState<Part>("name"); // which screen of the film we are in. What stands over the picture comes and goes with it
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
    let film: Film | Lite | Recorded | undefined;
    let scroll: Scroll | undefined;
    let title: Title | undefined;

    function endName() {
      title?.dispose();
      title = undefined;
      setHasName(false);
    }
    const isForPictures = process.env.NODE_ENV === "development" && location.search.includes("still");

    // The scroll only says when he speaks. How his words come and go is in GoldenWords.module.css, and React does not draw again for it
    function speak(place: number) {
      const saying = sayingRef.current, speech = speechAt(place);
      if (!saying || saying.dataset.speech === speech) return;
      saying.dataset.speech = speech;
      if (speech === "said" && film && "wires" in film) film.wires.speak(); // the same power runs in the ropes and in the words
    }

    function onPlace(place: number) {
      speak(place);
      const isInSong = place >= SONG.from && place < SONG.to;
      sound?.follow(isInSong);
      if (isInSong && !hasCalled.current) {
        hasCalled.current = true;
        setIsCalling(!isMuted.current);
      }
      setPart(partAt(scroll?.position() ?? place)); // React only draws again when it is another one
    }

    let leftOfStills: number | undefined; // how far the name has left while the still pictures are shown
    let stills = new AbortController(), stillsShown = false;
    function showStills() {
      stills.abort();
      stills = new AbortController();
      stillsShown = true;
      const follow = () => {
        const share = -area.getBoundingClientRect().top / (area.offsetHeight - canvas.clientHeight);
        setStill(Math.round(Math.min(1, Math.max(0, share)) * (STILLS.length - 1)));
        const now = partAt(share * (1 + OPENING.long) - OPENING.long);
        setPart(now);
        speak(Math.min(1, Math.max(0, share * (1 + OPENING.long) - OPENING.long)));
        leftOfStills = now === "name" ? 0 : OPENING.gone; // the name never stands over his face
      };
      follow();
      addEventListener("scroll", follow, { signal: stills.signal, passive: true });
    }

    // The film goes on in another way, on a new canvas and at the same place. Everything of this round is thrown away when React draws again
    function goOn(way: Way) {
      if (signal.aborted) return;
      wayRef.current = way;
      setIsReady(false);
      setRound((before) => before + 1);
    }

    // Browsers only allow sound after a click, a key or a touch. We keep listening: after a phone call it has to be allowed again
    async function allowSound(event: Event) {
      const isOnButton = event.target instanceof Element && event.target.closest("button");
      if (event.type !== "click" && isOnButton) return; // a click follows, and the button would turn it off again
      const isAllowed = await sound?.allow().catch(() => false);
      if (isAllowed && !signal.aborted) setIsSilent(isMuted.current);
    }

    // Whoever scrolls before the film is loaded sees that it is on its way
    function hurry(event: Event) {
      if (event.target instanceof Element && event.target.closest("a, button")) return;
      setIsLate(true);
      title?.hurry();
    }
    for (const name of ["wheel", "touchmove"]) addEventListener(name, hurry, { signal, passive: true });

    async function start() {
      const line = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
      const isDear = line?.saveData || ["slow-2g", "2g"].includes(line?.effectiveType ?? ""); // the film has many megabytes. A phone also says "3g" on a good line that answers late, so that one gets the film
      if (isCalm || isDear) { clearTimeout(late); return showStills(); } // who asked for less motion or less data gets quiet pictures
      const trial = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }); // without a graphics card the film would only stutter
      const isOldCard = (trial?.getParameter(trial.MAX_TEXTURE_SIZE) ?? 0) < 4096; // the large pictures do not fit on it
      trial?.getExtension("WEBGL_lose_context")?.loseContext(); // a page may only have a few of them
      if (round > MOST_ROUNDS || !trial || wayRef.current === "stills") { clearTimeout(late); return showStills(); }
      // The film was already running, or the page opens somewhere in the middle: the screen must not be dark until the film is there
      const isInside = () => scrollY > innerHeight * 1.5;
      if (round > 0 || isInside()) showStills();
      else addEventListener("scroll", () => { if (!film && !stillsShown && isInside()) showStills(); }, { signal, passive: true });
      const isSmall = isOldCard || Math.min(screen.width, screen.height) < 700 || matchMedia("(pointer: coarse)").matches || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || navigator.hardwareConcurrency <= 4; // a tablet has the memory of a phone, and an old laptop its speed
      const [{ createRecorded, canPlay }, { createScroll }] = await Promise.all([import("@/lib/temple/recorded"), import("@/lib/temple/scroll")]);
      if (signal.aborted) return;
      if (!isForPictures) scroll = createScroll(area, canvas, () => film?.wake()); // at once, so the name answers while the film is still loading
      // No phone can draw the temple live, but its video chip shows the recording without effort
      const wantsLite = isSmall && !isOldCard && new URLSearchParams(location.search).has("live");
      wayRef.current ??= wantsLite ? "lite" : isSmall && canPlay() && !isForPictures ? "recorded" : "live";
      if (wayRef.current === "lite") {
        const { createLite } = await import("@/lib/temple/lite/createLite");
        if (signal.aborted) return;
        const made = await createLite(canvas, area, { signal, position: () => scroll?.position() ?? 0, onPlace, onTooSlow: () => { console.error("This phone is too slow for the live film."); goOn("recorded"); } });
        if (signal.aborted) return made.dispose();
        film = made;
        return begin(made);
      }
      if (wayRef.current === "recorded") {
        if (!canPlay()) return goOn("stills");
        try {
          film = await createRecorded(canvas, { signal, position: () => scroll?.position() ?? 0, onPlace, onTurned: () => goOn("recorded"), onBroken: () => goOn("stills") });
        } catch (error) {
          if (!signal.aborted) console.error("The recording could not be shown.", error);
          return goOn("stills");
        }
        if (signal.aborted) return film.dispose();
        return begin(film);
      }
      const [{ createFilm }, { loadPictures }] = await Promise.all([import("@/lib/temple/createFilm"), import("@/lib/temple/pictures")]);
      if (signal.aborted) return;
      const pictures = await loadPictures(isSmall);
      const close = () => Object.values(pictures).flat().forEach((one) => one instanceof ImageBitmap && one.close()); // gives their memory back at once
      // In development React starts twice, and two films must never share one canvas
      if (signal.aborted) return close();
      const made = await createFilm(canvas, area, pictures, { isSmall, signal, position: () => scroll?.position() ?? 0, isForPictures, onPlace, onTooSlow: () => goOn("recorded") }).finally(isForPictures ? undefined : close); // the graphics card has its own copies by then
      if (signal.aborted) return made.dispose();
      film = made;
      begin(made);
    }

    function begin(film: Film | Lite | Recorded) {
      if (process.env.NODE_ENV === "development") Object.assign(window, { film }); // to look at any place from the console
      film.start();
      scroll?.ready();
      sound?.prepare();
      clearTimeout(late);
      stills.abort();
      leftOfStills = undefined;
      setStill(undefined);
      setIsReady(true);
    }

    canvas.addEventListener("webglcontextlost", () => goOn("recorded"), { signal });
    if (sound) {
      for (const name of ["click", "keydown", "touchend"]) addEventListener(name, allowSound, { signal });
      document.addEventListener("visibilitychange", () => {
        sound.setHidden(document.hidden);
        if (document.hidden) setIsSilent(true); // some phones ask for a new touch after that, and allowSound turns the button on again
      }, { signal });
    }
    const late = setTimeout(showStills, PATIENCE);
    if (isForPictures) endName();
    else if (wordsRef.current) {
      try {
        title = createTitle(wordsRef.current, { isStill: isCalm, isSmall: matchMedia("(pointer: coarse)").matches, left: () => leftOfStills ?? (scroll ? openingAt(scroll.position()).left : 0) });
      } catch {
        endName(); // without WebGL 2 the row of pictures begins at once
      }
    }
    start().catch((error) => {
      if (signal.aborted) return;
      clearTimeout(late);
      console.error("The film could not be drawn.", error);
      goOn(wayRef.current === "live" || wayRef.current === "lite" ? "recorded" : "stills");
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
    setIsCalling(false); // the visitor has found it
    if (isSilent && !isMuted.current) return; // the first click only allows the sound
    isMuted.current = !isMuted.current;
    soundRef.current?.setMuted(isMuted.current);
    setIsSilent(isMuted.current);
  }

  const isOver = still !== undefined, isLoading = hasName && isLate && !isReady && !isOver;
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <section ref={areaRef} className={styles.film} data-part={part}>
          <div className={styles.stage}>
            <canvas key={round} ref={canvasRef} className={`${styles.picture} ${isReady ? styles.ready : ""}`} role="img" aria-label="A film of Krishna, moved by scrolling" aria-hidden={!isReady} />
            <p className="sr-only">{DESCRIPTION}</p>
            {isOver &&
              STILLS.map((number, place) => Math.abs(place - still) < 2 && ( // only the ones we need soon, a phone that has lost its canvas is short of memory
                <picture key={number} className={`${styles.still} ${place === still ? styles.ready : ""}`}>
                  <source media="(max-aspect-ratio: 4/5)" srcSet={`/krishna/film/phone-${number}.webp`} />
                  <img src={`/krishna/film/wide-${number}.webp`} alt="" />
                </picture>
              ))}
            {hasName && <OpeningWords ref={wordsRef} isOverStills={isOver} />}
            <GoldenWords ref={sayingRef} />
            {part !== "white" && <a href="#after" className={styles.skip}>Skip the film</a>}
            <AnimatePresence>
              {part === "opening" && (isReady || isOver) && <m.span key="more" className={styles.more} aria-hidden="true" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }} />}
              {isLoading && <m.span key="loading" className={styles.sound} data-on="true" role="status" aria-label="Loading" {...APPEARS}><Chakra isTurning /></m.span>}
              {isReady && part !== "white" && <m.button key="sound" type="button" className={styles.sound} onClick={toggleSound} data-on={!isSilent} data-calling={isCalling && isSilent} onAnimationEnd={() => setIsCalling(false)} aria-label={isSilent ? "Turn sound on" : "Turn sound off"} whileTap={{ scale: 0.96 }} {...APPEARS}><Chakra isTurning={!isSilent} /></m.button>}
            </AnimatePresence>
          </div>
        </section>
      </MotionConfig>
    </LazyMotion>
  );
}
