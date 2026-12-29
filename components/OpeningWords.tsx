import { Gotu } from "next/font/google";
import type { Ref } from "react";
import styles from "./OpeningWords.module.css";

const gotu = Gotu({ weight: "400", subsets: ["latin"] });

// The first thing on the page, and the only place where a name stands. createTitle.ts draws it into the canvas and
// puts the two lines below it.
export function OpeningWords({ ref, isOverStills }: { ref: Ref<HTMLDivElement>; isOverStills: boolean }) {
  return (
    // While the name waits over the film, globals.css keeps the page from scrolling
    <div ref={ref} className={styles.words} data-words={isOverStills ? undefined : "waiting"} data-over-stills={isOverStills}>
      <canvas className="absolute inset-0 size-full" aria-hidden="true" />
      <div
        data-lines
        className={`${gotu.className} absolute flex flex-wrap justify-between gap-x-[2em] gap-y-[0.4em] text-[clamp(17px,1.35vw,34px)] leading-tight text-[rgb(217_174_104)] opacity-0 portrait:flex-col portrait:text-[clamp(19px,5vw,40px)]`}
      >
        <p>Engineer who loves craft</p>
        <p>For the best experience, scroll</p>
      </div>
    </div>
  );
}
