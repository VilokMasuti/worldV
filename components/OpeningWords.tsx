import { Cinzel } from "next/font/google";
import type { Ref } from "react";
import styles from "./OpeningWords.module.css";

// The name has its own letters, see lib/temple/title/letters.ts. The lines below it are in Cinzel, like the words in the temple
const cinzel = Cinzel({ weight: "500", subsets: ["latin"], display: "block" });

// The first thing on the page, set like the title of a film: the name in the middle, its line right below it, and the way on at the foot of the
// screen. createTitle.ts draws the name into the canvas and puts the line below it.
export function OpeningWords({ ref, isOverStills }: { ref: Ref<HTMLDivElement>; isOverStills: boolean }) {
  return (
    <div ref={ref} className={`${styles.words} ${cinzel.className}`} data-over-stills={isOverStills}>
      <canvas className="absolute inset-0 size-full" aria-hidden="true" />
      <p data-lines className={styles.line}>Engineer who loves craft</p>
      <p data-scroll className={`${styles.line} ${styles.scroll}`}>For the best experience, scroll</p>
    </div>
  );
}
