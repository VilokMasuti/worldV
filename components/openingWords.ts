import { Tiro_Devanagari_Hindi, Tiro_Kannada, Tiro_Tamil, Tiro_Telugu } from "next/font/google";
import type { Words } from "@/lib/krishna/objects/words";

// Tiro is one family for all of these scripts, so the five languages look like one hand wrote them.
const kannada = Tiro_Kannada({ weight: "400", subsets: ["kannada", "latin"] });
const hindi = Tiro_Devanagari_Hindi({ weight: "400", subsets: ["devanagari"] });
const telugu = Tiro_Telugu({ weight: "400", subsets: ["telugu"] });
const tamil = Tiro_Tamil({ weight: "400", subsets: ["tamil"] });

export const OPENING_WORDS: Words[] = [
  { font: kannada.style.fontFamily, lines: ["ಅತ್ಯುತ್ತಮ ಅನುಭವಕ್ಕಾಗಿ", "ನಿಧಾನವಾಗಿ ಸ್ಕ್ರೋಲ್ ಮಾಡಿ"] },
  { font: kannada.style.fontFamily, lines: ["For the best experience", "scroll slowly"] },
  { font: hindi.style.fontFamily, lines: ["सबसे अच्छे अनुभव के लिए", "धीरे-धीरे स्क्रॉल करें"] },
  { font: telugu.style.fontFamily, lines: ["అత్యుత్తమ అనుభవం కోసం", "నెమ్మదిగా స్క్రోల్ చేయండి"] },
  { font: tamil.style.fontFamily, lines: ["சிறந்த அனுபவத்திற்கு", "மெதுவாக ஸ்க்ரோல் செய்யுங்கள்"] },
];
