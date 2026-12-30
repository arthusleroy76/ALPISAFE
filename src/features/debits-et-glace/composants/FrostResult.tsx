import { frostBlocks, type IceSeries } from "@/features/debits-et-glace/logique/ice";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frConditions } from "@/shared/i18n/fr-conditions";

const t = frConditions.frost;
const ZONE = "Europe/Paris";
const temperature = (value: number | null) => (value === null ? t.missing : `${(Math.round(value) + 0).toLocaleString("fr-FR").replace("-", "−")} °C`);

/** Le modèle peut retenir une autre altitude que celle demandée : c'est la sienne qui est dite. */
function elevationLine(asked: number | null, used: number | null, typed: boolean) {
  const metres = used ?? asked;
  if (asked === null || metres === null) return t.modelElevation(used === null ? null : Math.round(used));
  return (typed ? t.atTyped : t.atStart)(Math.round(metres));
}

/** Températures du modèle par tranche de 24 h, données telles quelles : aucun seuil, aucune conclusion sur la glace. */
/** `typed` : l'altitude a été saisie ; sinon c'est celle du départ. */
export function FrostResult({ series, askedAt, askedElevation, typed = false }: { series: IceSeries; askedAt: number; askedElevation: number | null; typed?: boolean }) {
  const now = Math.floor(askedAt / 1000);
  const blocks = frostBlocks(series, now);
  const last3 = blocks.slice(-3);
  const below72 = last3.reduce((sum, b) => sum + b.hoursBelowZero, 0);
  const known72 = last3.reduce((sum, b) => sum + b.hoursKnown, 0);
  // Une tranche sans donnée (max inconnu) ne compte ni comme froide ni comme chaude : elle sort aussi du total.
  const knownDays = blocks.filter((b) => b.max !== null).length;
  const coldDays = blocks.filter((b) => b.max !== null && b.max < 0).length;
  return (
    <div className="stack" data-testid="frost-result">
      <p className="hint">{elevationLine(askedElevation, series.elevation, typed)}</p>
      <div className="table-scroll" tabIndex={0} aria-label={t.scrollLabel}>
        <table className="frost-table">
          <caption>{t.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{t.until}</th>
              <th scope="col">{t.min}</th>
              <th scope="col">{t.max}</th>
              <th scope="col">{t.below}</th>
            </tr>
          </thead>
          <tbody>
            {blocks.map((block) => (
              <tr key={block.end}>
                <th scope="row">{formatMoment(block.end - 1, ZONE)}</th>
                <td>{temperature(block.min)}</td>
                <td>{temperature(block.max)}</td>
                <td>
                  {block.hoursKnown === 0 ? t.missing : `${block.hoursBelowZero} / ${block.hoursKnown}`}
                  {block.incomplete && <small> {t.incomplete}</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>{t.summary72(below72, known72)}</p>
      <p>{knownDays === 0 ? t.summaryDaysUnknown : t.summaryDays(coldDays, knownDays)}</p>
      <p className="hint">{t.asked(formatMoment(now, ZONE))}</p>
    </div>
  );
}
