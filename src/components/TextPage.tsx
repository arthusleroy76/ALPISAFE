import type { ReactNode } from "react";

/** Nappe irisée « Glacier » : un décor, une fois par page, jamais derrière un texte ni une donnée. */
export function Nappe() {
  return (
    <div className="nappe" aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
  );
}

type Props = {
  eyebrow: string;
  title: string;
  /** Une phrase posée entre deux traits, en tête du texte. */
  lede?: ReactNode;
  notice?: ReactNode;
  /** Entrées du sommaire collant, dans l'ordre de la page ; chaque `id` doit exister dans le texte. */
  summary?: Array<{ id: string; label: string }>;
  children: ReactNode;
};

/** Pages de texte (Sécurité, Sources, Marketplace, 404) : titre géant, nappe sous lui, sommaire à gauche, texte à droite. */
export function TextPage({ eyebrow, title, lede, notice, summary = [], children }: Props) {
  return (
    <article className="page">
      <header className="page-head">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
      </header>
      <Nappe />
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
