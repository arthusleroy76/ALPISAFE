import type { ReactNode } from "react";

type Props = {
  title: string;
  /** Une information écrite sous le titre, en texte courant (les pays d'un massif). */
  context?: string;
  /** La phrase d'ouverture, en tête du texte. */
  lede?: ReactNode;
  notice?: ReactNode;
  /** Entrées du sommaire collant, dans l'ordre de la page ; chaque `id` doit exister dans le texte. */
  summary?: Array<{ id: string; label: string }>;
  children: ReactNode;
};

/** Pages de texte (Sécurité, Sources, Marketplace, 404) : titre géant, sommaire à gauche, texte à droite. */
export function TextPage({ title, context, lede, notice, summary = [], children }: Props) {
  return (
    <article className="page">
      <header className="page-head">
        <h1>{title}</h1>
        {context ? <p className="page-context">{context}</p> : null}
      </header>
      <div className="page-body">
        {summary.length > 1 ? (
          <nav aria-label="Sommaire" className="page-summary">
            <ul>
              {summary.map(({ id, label }) => (
                <li key={id}><a href={`#${id}`}>{label}</a></li>
              ))}
            </ul>
          </nav>
        ) : (
          <div />
        )}
        <div className="page-text">
          {lede ? <p className="lede">{lede}</p> : null}
          {notice}
          {children}
        </div>
      </div>
    </article>
  );
}
