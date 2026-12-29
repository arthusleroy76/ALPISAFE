import { ComputedSlopesLegend, NO_COLOUR, NO_COLOUR_COMPUTED, SlopesKey, SlopesLegend } from "@/features/carte/composants/SlopesLegend";
import type { LayerNotice } from "@/features/carte/logique/ign-layers";
import type { SlopesLayer } from "@/features/carte/logique/slopes-choice";
import { COMPUTED_SLOPES_MIN_ZOOM } from "@/features/carte/relief/slope";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";

const t = frExplorateur.slopes;

/** Sur la carte : pourquoi rien ne s'affiche, ou les classes en degrés quand les couleurs sont là. */
export function SlopesBrief({ layer, notice, onReload }: { layer: SlopesLayer; notice: LayerNotice | null; onReload: () => void }) {
  const computed = layer === "computedSlopes";
  return (
    <>
      <div role="status">
        {notice && (
          <p className="notice notice-warn" data-testid="slopes-notice">
            {computed && notice === "zoom" ? t.computedZoom(COMPUTED_SLOPES_MIN_ZOOM) : t[notice]}
          </p>
        )}
      </div>
      {notice === "incomplete" && <button type="button" className="button" onClick={onReload}>{t.reload}</button>}
      {(notice === null || notice === "incomplete") && <SlopesKey computed={computed} />}
    </>
  );
}

/** La couche montrée, sa source et ses limites, avec les textes de l'ancienne carte. */
export function SlopesDetail({ layer, notice }: { layer: SlopesLayer; notice: LayerNotice | null }) {
  const computed = layer === "computedSlopes";
  return (
    <>
      {/* Sans les couleurs à l'écran (zoom, zone, image en échec), « moins de 30° » se lirait à tort. */}
      {notice === null && <p className="hint">{computed ? NO_COLOUR_COMPUTED : NO_COLOUR}</p>}
      <details className="prep-slopes-detail">
        <summary>{computed ? "Pentes calculées : source et limites" : "Carte de l’IGN : source et limites"}</summary>
        {computed ? <ComputedSlopesLegend alone /> : <SlopesLegend />}
      </details>
    </>
  );
}
