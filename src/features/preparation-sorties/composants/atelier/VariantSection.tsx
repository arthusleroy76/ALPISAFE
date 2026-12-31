"use client";

import { Icon } from "@/ui/composants/Icon";
import { compareRoutes, STATUS_LABELS, variantSide, type Cell, type Side } from "@/features/preparation-sorties/logique/sortie/compare";
import { describeRating, type Rating, type TrackRating } from "@/features/preparation-sorties/logique/sortie/rating";
import type { Timing } from "@/features/preparation-sorties/logique/sortie/schedule";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { providers } from "@/shared/providers";
import { RouteOriginNotice } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import { GradeGauges } from "./GradeGauges";
import { RatingFields } from "./RatingFields";
import { GradesReminder } from "./RatingSection";
import type { LoadedVariant } from "./useOuting";

function Compared({ value, status, why, gauges }: Cell) {
  return (
    <td>
      <span className="comparison-value">{gauges ? <span className="grade" data-state={gauges.length ? "plein" : "vide"}>{value}</span> : value}</span>
      {gauges && <GradeGauges gauges={gauges} />}
      {status !== "non-cote" && <span className="status" data-status={status}>{STATUS_LABELS[status]}</span>}
      {why && <span className="why">{why}</span>}
    </td>
  );
}

export function VariantSection({ main, variant, error, timing, severalDays, onFile, onRating, onSwap, onRemove, embedded }: {
  main: Side;
  variant: LoadedVariant | null;
  error: string | null;
  /** Heure de départ vidée sur plusieurs jours : aucune heure d'arrivée. */
  timing: Timing;
  severalDays: boolean;
  onFile: (file: File) => void;
  onRating: (rating: TrackRating) => void;
  /** La variante devient le plan principal, et inversement. */
  onSwap: () => void;
  onRemove: () => void;
  /** Dans « Préparer » : le bloc replié porte déjà le titre, et l'échange peut ne pas être proposé. */
  embedded?: { intro: string; swap: string; swapHint: string; swapBlocked: string | null };
}) {
  const thisYear = new Date().getFullYear();
  const side = variant && variantSide(variant, main.rating.activity);
  const compared = side && compareRoutes(main, side, { timing, severalDays, thisYear });
  const rate = ({ scale, grade, source, year }: Rating) => onRating({ scale, grade, source, year });
  return (
    <section aria-labelledby="variant-title" className="stack">
      <h2 id="variant-title" className={embedded && "sr-only"}>Variante</h2>
      <p className="hint">{embedded?.intro ?? <>Importe une seconde trace : repli plus court, autre descente… Elle s’affiche en trait mixte et reste sur ton appareil{providers.accounts.enabled && ", sauf si tu demandes la copie de la sortie dans ton compte"}. La trace principale est ton plan : horaire, points de passage et fiche partent d’elle.</>}</p>
      {error && <p role="alert" className="notice notice-warn">{error}</p>}
      <label className="button" data-tone={variant ? "moyen" : undefined}>
        <Icon name="upload" />
        <span>{variant ? "Changer de variante" : "Comparer avec une variante"}</span>
        <input
          type="file" accept=".gpx,application/gpx+xml" className="sr-only" aria-label="Comparer avec une variante"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onFile(file);
            event.target.value = "";
          }}
        />
      </label>
      {variant && side && compared && (
        <>
          <p><strong>{variant.gpx.name}</strong> <span className="hint">{variant.fileName}</span></p>
          {variant.gpx.origin && <RouteOriginNotice origin={variant.gpx.origin} />}
          <table className="comparison">
            <caption className="sr-only">Trace principale et variante</caption>
            <thead>
              <tr><td /><th scope="col">Principale</th><th scope="col">Variante</th></tr>
            </thead>
            {compared.groups.map((group) => (
              <tbody key={group.title}>
                <tr><th colSpan={3} scope="colgroup" className="comparison-group">{group.title}</th></tr>
                {group.rows.map((row) => (
                  <tr key={row.label}><th scope="row">{row.label}</th><Compared {...row.main} /><Compared {...row.variant} /></tr>
                ))}
                {group.warnings.map((warning) => (
                  <tr key={warning}><td colSpan={3} className="comparison-warning">{warning}</td></tr>
                ))}
              </tbody>
            ))}
          </table>
          {variant.gpx.warnings.length > 0 && (
            <ul className="warnings" aria-label="À savoir sur la variante">
              {variant.gpx.warnings.map((warning) => <li key={warning.code}>{frAtelier.gpxWarnings[warning.code]}</li>)}
            </ul>
          )}
          <div className="stack" role="group" aria-labelledby="unchecked-title">
            <h3 id="unchecked-title">{frAtelier.compare.uncheckedTitle}</h3>
            <ul className="unchecked">
              {compared.unchecked.map((item) => (
                <li key={item}><span>{item}</span><span className="status" data-status="indisponible">{STATUS_LABELS.indisponible}</span></li>
              ))}
            </ul>
            <p className="notice">{frAtelier.compare.noRanking}</p>
          </div>
          <GradesReminder origin={variant.gpx.origin} />
          <RatingFields of="variant" rating={side.rating} view={describeRating(side.rating, thisYear)} thisYear={thisYear} onChange={rate} />
          {embedded?.swapBlocked ? <p className="notice">{embedded.swapBlocked}</p> : (
            <>
              <button type="button" className="button" data-tone="moyen" onClick={onSwap}>{embedded?.swap ?? "En faire le plan principal"}</button>
              <p className="hint">{embedded?.swapHint ?? "Les deux traces échangent leurs rôles. Chacune garde sa cotation, ses points de passage et son point de demi-tour ; la note du plan B reste."}</p>
            </>
          )}
          <button type="button" className="button button-quiet" data-tone="danger" onClick={onRemove}>Retirer la variante</button>
        </>
      )}
    </section>
  );
}
