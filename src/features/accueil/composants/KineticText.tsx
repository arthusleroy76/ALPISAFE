import { Fragment, type CSSProperties } from "react";
import { splitLetters } from "@/features/accueil/logique/letters";

/** Titre découpé en lettres pour l'animation. Les lecteurs d'écran entendent la phrase entière. */
export function KineticText({ as: Tag, text, id }: { as: "h1" | "h2"; text: string; id?: string }) {
  return (
    <Tag id={id} className="kinetic" aria-label={text}>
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
    </Tag>
  );
}
