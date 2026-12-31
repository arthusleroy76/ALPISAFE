import { Fragment, type CSSProperties } from "react";
import { splitLetters } from "@/features/accueil/logique/letters";

/** Titre découpé en lettres pour l'animation. Les lecteurs d'écran entendent la phrase entière. */
export function KineticText({ text, id, lang }: { text: string; id?: string; lang?: string }) {
  return (
    <h1 id={id} lang={lang} className="kinetic" aria-label={text}>
      {splitLetters(text).map((word, i) => (
        <Fragment key={i}>
          {i > 0 ? " " : null}
          <span className="kinetic-mot" aria-hidden="true">
            {word.map(({ char, index }) => (
              <span key={index} className="lettre" style={{ "--i": index } as CSSProperties}>
                {char}
              </span>
            ))}
          </span>
        </Fragment>
      ))}
    </h1>
  );
}
