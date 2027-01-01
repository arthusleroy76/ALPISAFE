import type { officialCredits } from "@/features/itineraires/logique/official-sets";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";

/** Sous une liste : chaque éditeur présent, avec le lien vers le texte de sa licence. */
export function PublicCredits({ credits }: { credits: ReturnType<typeof officialCredits> }) {
  return credits.map(({ text, licence }) => (
    <p key={text} className="hint">
      {frRoutesRecherche.publicCredit(text)} <a href={licence.url} target="_blank" rel="noopener">{licence.name}</a>
    </p>
  ));
}
