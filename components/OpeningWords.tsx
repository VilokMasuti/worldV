import { Anek_Devanagari, Anek_Kannada, Anek_Latin, Anek_Tamil, Anek_Telugu } from "next/font/google";
import type { CSSProperties, Ref } from "react";
import styles from "./OpeningWords.module.css";

// Anek is one family for all of these scripts, drawn very wide here, so the five languages look like one hand.
const kannada = Anek_Kannada({ subsets: ["kannada"], axes: ["wdth"] });
const english = Anek_Latin({ subsets: ["latin"], axes: ["wdth"] });
const hindi = Anek_Devanagari({ subsets: ["devanagari"], axes: ["wdth"] });
const telugu = Anek_Telugu({ subsets: ["telugu"], axes: ["wdth"] });
const tamil = Anek_Tamil({ subsets: ["tamil"], axes: ["wdth"] });

const WORDS = [
  { lang: "kn", font: kannada, why: "ಅತ್ಯುತ್ತಮ ಅನುಭವಕ್ಕಾಗಿ", what: "ನಿಧಾನವಾಗಿ ಸ್ಕ್ರೋಲ್ ಮಾಡಿ" },
  { lang: "en", font: english, why: "For the best experience", what: "Scroll slowly" },
  { lang: "hi", font: hindi, why: "सबसे अच्छे अनुभव के लिए", what: "धीरे-धीरे स्क्रॉल करें" },
  { lang: "te", font: telugu, why: "అత్యుత్తమ అనుభవం కోసం", what: "నెమ్మదిగా స్క్రోల్ చేయండి" },
  { lang: "ta", font: tamil, why: "சிறந்த அனுபவத்திற்கு", what: "மெதுவாக ஸ்க்ரோல் செய்யுங்கள்" },
];

// The words before the film, written in the gold of his tilak. Behind them his wheel turns slowly, until the film is
// ready.
export function OpeningWords({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    // The status in KrishnaFilm.tsx says the same to a screen reader, without five languages at once
    <div
      ref={ref}
      aria-hidden="true"
      // An iPhone only sends a click for a tap on something that looks clickable
      className={`${styles.words} fixed inset-x-0 top-0 grid h-dvh cursor-pointer place-items-center overflow-hidden px-6 perspective-[1200px]`}
    >
      <div className={`${styles.wheel} relative col-start-1 row-start-1 aspect-square w-[min(94vw,90dvh)]`}>
        <div className={`${styles.disc} absolute inset-0`} />
        <div className={`${styles.light} absolute inset-0 rounded-full`} />
      </div>
      <div className={`${styles.text} relative col-start-1 row-start-1 grid place-items-center`}>
        {WORDS.map(({ lang, font, why, what }, turn) => (
          <p
            key={lang}
            lang={lang}
            className={`${font.className} relative col-start-1 row-start-1 max-w-[min(74vw,66dvh)] text-center text-[clamp(18px,1.9vw,36px)] leading-[1.75] font-light text-balance [font-stretch:125%] lang-en:tracking-[0.16em] lang-en:uppercase`}
            style={{ "--turn": turn } as CSSProperties}
          >
            <span className={`${styles.gold} block`}>
              <span className="block">{why}</span> <span className="block">{what}</span>
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

// Resolves when the last words are gone, or soon after the visitor wants to go on.
export function wordsAreOver(words: HTMLElement, leave: AbortSignal) {
  return new Promise<void>((resolve) => {
    // On a slow connection they can be over before this runs, so it asks the animation and waits for no event
    const passing = words
      .querySelector("p:last-child")!
      .getAnimations()
      .map((animation) => animation.finished);
    Promise.all(passing).then(
      () => resolve(),
      () => {},
    ); // it fails when the page is left
    const goOn = () => {
      words.dataset.leaving = "true";
      setTimeout(resolve, 700); // the same as in OpeningWords.module.css
    };
    if (leave.aborted) goOn();
    else leave.addEventListener("abort", goOn, { once: true });
  });
}

// The wheel gets small and goes into the point between his eyes, where the film begins.
export function wheelGoesHome(words: HTMLElement) {
  words.dataset.home = "true";
  return new Promise<void>((resolve) => setTimeout(resolve, 1500)); // the same as in OpeningWords.module.css
}
