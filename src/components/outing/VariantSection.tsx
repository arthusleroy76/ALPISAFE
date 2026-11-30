"use client";

import { Icon } from "@/components/ui/Icon";
import type { ParsedGpx } from "@/domain/gpx/types";
import { compareRoutes } from "@/domain/outing/compare";
import type { Timing } from "@/domain/outing/schedule";
import { fr } from "@/i18n/fr";
import type { LoadedVariant } from "./useOuting";

export function VariantSection({ main, variant, error, timing, onFile, onSwap, onRemove }: {
  main: ParsedGpx;
  variant: LoadedVariant | null;
  error: string | null;
  timing: Timing;
  onFile: (file: File) => void;
  /** La variante devient le plan principal, et inversement. */
  onSwap: () => void;
  onRemove: () => void;
}) {
  return (
    <section aria-labelledby="variant-title" className="stack">
      <h2 id="variant-title">Variante</h2>
      <p className="hint">Importe une seconde trace : repli plus court, autre descente… Elle s’affiche en trait mixte et reste sur ton appareil. La trace principale est ton plan : horaire, points de passage et fiche partent d’elle.</p>
      {error && <p role="alert" className="notice notice-warn">{error}</p>}
      <label className="button">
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
      {variant && (
        <>
          <p><strong>{variant.gpx.name}</strong> <span className="hint">{variant.fileName}</span></p>
          <table className="comparison">
            <caption className="sr-only">Trace principale et variante</caption>
            <thead>
              <tr><td /><th scope="col">Principale</th><th scope="col">Variante</th></tr>
            </thead>
            <tbody>
              {compareRoutes(main, variant.gpx, timing).map((row) => (
                <tr key={row.label}><th scope="row">{row.label}</th><td>{row.main}</td><td>{row.variant}</td></tr>
              ))}
            </tbody>
          </table>
          {variant.gpx.warnings.length > 0 && (
            <ul className="warnings" aria-label="À savoir sur la variante">
              {variant.gpx.warnings.map((warning) => <li key={warning.code}>{fr.gpxWarnings[warning.code]}</li>)}
            </ul>
          )}
          <button type="button" className="button" onClick={onSwap}>En faire le plan principal</button>
          <p className="hint">Les deux traces échangent leurs rôles. Chacune garde ses points de passage et son point de demi-tour ; la note du plan B reste.</p>
          <button type="button" className="button button-quiet" onClick={onRemove}>Retirer la variante</button>
        </>
      )}
    </section>
  );
}
