import { ComputedSlopesLegend, IGN_FRANCE, NO_COLOUR, SlopesKey, SlopesLegend } from "@/features/carte/composants/SlopesLegend";
import type { LayerNotice } from "@/features/carte/logique/ign-layers";
import type { SlopesLayer } from "@/features/carte/logique/slopes-choice";
import { COMPUTED_SLOPES_MIN_ZOOM } from "@/features/carte/relief/slope";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import "./slopes-info.css";

const t = frExplorateur.slopes;

type Shown = { layer: SlopesLayer; notice: LayerNotice | null };

/** Dans la zone annoncée de la carte : pourquoi rien ne s'affiche, ou que les images sont en route. */
export function SlopesStatus({ layer, notice, loading }: Shown & { loading: boolean }) {
  if (notice) {
    return (
      <p className="notice notice-warn" data-testid="slopes-notice">
        {layer === "computedSlopes" && notice === "zoom" ? t.computedZoom(COMPUTED_SLOPES_MIN_ZOOM) : t[notice]}
      </p>
    );
  }
  return loading ? <p className="hint">{t.loading}</p> : null;
}

/** Sur la carte : le nouvel essai, et les classes en degrés quand des couleurs peuvent être là. */
export function SlopesBrief({ layer, notice, onReload }: Shown & { onReload: () => void }) {
  return (
    <>
      {notice === "incomplete" && <button type="button" className="button" data-tone="moyen" onClick={onReload}>{t.reload}</button>}
      {(notice === null || notice === "incomplete") && <SlopesKey computed={layer === "computedSlopes"} />}
    </>
  );
}

/** La couche montrée, sa source et ses limites. `ready` : ses images sont là. */
export function SlopesDetail({ layer, notice, ready }: Shown & { ready: boolean }) {
  const computed = layer === "computedSlopes";
  return (
    <>
      {/* Sans les couleurs à l'écran (zoom, zone, image en route ou en échec), « moins de 30° » se lirait à tort. */}
      {notice === null && ready && <p className="hint prep-slopes-nocolour">{NO_COLOUR}</p>}
      {!computed && <p className="hint">{IGN_FRANCE}</p>}
      <details className="prep-slopes-detail">
        <summary>{computed ? "Pentes calculées : source et limites" : "Carte de l’IGN : source et limites"}</summary>
        {computed ? <ComputedSlopesLegend alone /> : <SlopesLegend />}
      </details>
    </>
  );
}
