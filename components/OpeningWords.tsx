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

// The words before the film, written on the dark in the gold of his tilak.
export function OpeningWords({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    // The status in KrishnaFilm.tsx says the same to a screen reader, without five languages at once
    <div ref={ref} className={styles.words} aria-hidden="true">
      {WORDS.map(({ lang, font, why, what }, turn) => (
        <p key={lang} lang={lang} className={font.className} style={{ "--turn": turn } as CSSProperties}>
          <span className={styles.gold}>
            <span>{why}</span> <span>{what}</span>
          </span>
        </p>
      ))}
    </div>
  );
}

// Resolves when the last words are gone, or soon after the visitor wants to go on.
export function wordsAreOver(words: HTMLElement, leave: AbortSignal) {
  return new Promise<void>((resolve) => {
    // On a slow connection they can be over before this runs, so it asks the animation and waits for no event
    const passing = words.lastElementChild!.getAnimations().map((animation) => animation.finished);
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
