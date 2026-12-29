import { Castoro_Titling } from "next/font/google";
import type { CSSProperties, Ref } from "react";
import styles from "./GoldenWords.module.css";

const castoro = Castoro_Titling({ weight: "400", subsets: ["latin"], display: "block" }); // thin capitals like in the title of a film

// Every piece is a line of its own on a phone. On a wide screen the pieces of a sentence stand side by side
const SOURCE = ["I am", "the source", "of all"];
const MOVES = ["From me", "everything moves"];

// Every letter knows its number in the whole quote, so the light reaches one after the other, and how far it stands from the middle of its
// sentence (0 to 1), so the focus can spread from there
function Sentence({ lines, firstNumber, className }: { lines: string[]; firstNumber: number; className: string }) {
  const middle = (lines.join(" ").length - 1) / 2;
  let place = -1;
  return (
    <p className={className}>
      {lines.map((line, i) => {
        if (i > 0) place++; // the space between two pieces
        return [
          i > 0 && " ",
          <span key={line} className={styles.line}>
            {[...line].map((letter) => {
              place++;
              if (letter === " ") return " ";
              return <span key={place} className={styles.letter} data-letter={letter} style={{ "--number": firstNumber + place, "--aside": Math.abs(place / middle - 1) } as CSSProperties}>{letter}</span>;
            })}
          </span>,
        ];
      })}
    </p>
  );
}

// Bhagavad Gita 10.8, the heart of the film. TempleFilm.tsx only sets data-speech and the style sheet does the rest, so a visitor who turns round in the
// middle turns the words round too. Letter by letter is hard to listen to: screen readers get the quote as one sentence in the description of the film.
export function GoldenWords({ ref }: { ref: Ref<HTMLQuoteElement> }) {
  return (
    <blockquote ref={ref} data-speech="waits" aria-hidden="true" className={`${styles.words} ${castoro.className}`}>
      <Sentence lines={SOURCE} firstNumber={0} className={styles.source} />
      <Sentence lines={MOVES} firstNumber={SOURCE.join(" ").length + 1} className={styles.moves} />
    </blockquote>
  );
}
