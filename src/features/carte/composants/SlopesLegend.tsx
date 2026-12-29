import { SLOPE_CLASSES } from "@/features/carte/logique/slopes";
import { COMPUTED_SLOPES_MIN_ZOOM } from "@/features/carte/relief/slope";

const Swatch = ({ colour }: { colour: string }) => <span className="swatch-area" style={{ background: colour }} aria-hidden="true" />;

/** Sans couleur ne veut pas dire sans pente ni sans risque : les deux légendes et la carte de « Préparer ». */
export const NO_COLOUR = "Sans couleur : moins de 30° sur le modèle, ou pas de donnée. Ce n’est pas une zone sans risque : une avalanche peut venir d’au-dessus ou être déclenchée depuis un replat.";
/** Carte de l'IGN seulement. Écrit sans condition : le contour de la France utilisé par le site est approximatif. */
export const IGN_FRANCE = "Carte faite pour la France. Au-delà de la frontière, elle est grossière et des pentes raides peuvent rester sans couleur : n’y lis rien.";

const ABOVE_AND_BELOW = "Les pentes au-dessus et en dessous de ton itinéraire comptent aussi, pas seulement celles que tu traverses.";
const SURVEY_DATE = "Pente du sol à la date du relevé, sans la neige du jour ; sur un glacier, la surface a pu changer.";

/** Clé posée sur la carte : des degrés écrits, pour que ces couleurs ne passent pas pour une échelle de danger. */
export function SlopesKey({ computed = false }: { computed?: boolean }) {
  return (
    <div className="slopes-key" data-testid="slopes-key">
      <p><strong>Pente du terrain</strong></p>
      <ul>
        {SLOPE_CLASSES.map((c) => (
          <li key={c.from}><Swatch colour={c.swatch} />{c.label} <span>{c.colour}</span></li>
        ))}
      </ul>
      {computed && <p>Pente calculée par AlpiSafe sur le relief ; finesse variable selon la région.</p>}
      <p>Une pente, pas un danger d’avalanche.</p>
    </div>
  );
}

/** Légende complète et limites, dans l'onglet « Couches ». */
export function SlopesLegend() {
  return (
    <section aria-labelledby="slopes-title" className="stack">
      <h2 id="slopes-title">Légende des pentes</h2>
      <ul className="legend" aria-label="Classes de pente">
        {SLOPE_CLASSES.map((c) => (
          <li key={c.from}><Swatch colour={c.swatch} />{c.label} ({c.colour})</li>
        ))}
      </ul>
      <p className="hint">{NO_COLOUR}</p>
      <ul className="limits" aria-label="Ce que les pentes ne disent pas">
        <li>Une pente n’est ni l’état de la neige ni un danger d’avalanche. Ces couleurs ne sont ni celles d’un bulletin ni une cotation.</li>
        <li>Le modèle de terrain est lissé : les corniches, les accumulations et les petites ruptures de pente n’y apparaissent pas.</li>
        <li>{ABOVE_AND_BELOW}</li>
        <li>{SURVEY_DATE}</li>
        <li>En vue large, ou au loin en 3D, les petites pentes raides pâlissent : zoome pour les lire.</li>
        <li>{IGN_FRANCE}</li>
      </ul>
      <p className="hint">Carte des pentes de l’IGN, calculée selon sa description d’après le modèle LiDAR HD à 5 m lissé à 2 m. Date de mise à jour non publiée.</p>
    </section>
  );
}

/** Légende des pentes calculées sur le relief, pour tout l'arc alpin. */
export function ComputedSlopesLegend({ alone = false }: { alone?: boolean }) {
  return (
    <section aria-labelledby="computed-slopes-title" className="stack">
      <h2 id="computed-slopes-title">Légende des pentes calculées</h2>
      <ul className="legend" aria-label="Classes de pente">
        {SLOPE_CLASSES.map((c) => (
          <li key={c.from}><Swatch colour={c.swatch} />{c.label} ({c.colour})</li>
        ))}
      </ul>
      <p className="hint">Mêmes classes et mêmes couleurs que la carte de l’IGN. Couleur à partir du zoom {COMPUTED_SLOPES_MIN_ZOOM} seulement. {NO_COLOUR}</p>
      <ul className="limits" aria-label="Ce que les pentes calculées ne disent pas">
        <li>Une pente n’est ni l’état de la neige ni un danger d’avalanche. Ces couleurs ne sont ni celles d’un bulletin ni une cotation.</li>
        <li>Calculée par AlpiSafe sur le relief de Mapterhorn. Sa finesse change avec la région et le zoom. Un modèle grossier adoucit les pentes courtes et raides, et efface ravines, barres et corniches.</li>
        <li>{ABOVE_AND_BELOW}</li>
        <li>{SURVEY_DATE}</li>
        {!alone && <li>En France, quand la carte de l’IGN est aussi allumée, c’est elle qui se voit.</li>}
      </ul>
    </section>
  );
}
