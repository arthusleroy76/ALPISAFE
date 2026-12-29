import { SLOPE_CLASSES } from "@/features/carte/logique/slopes";
import { COMPUTED_SLOPES_MIN_ZOOM } from "@/features/carte/relief/slope";

const Swatch = ({ colour }: { colour: string }) => <span className="swatch-area" style={{ background: colour }} aria-hidden="true" />;

/** Sans couleur ne veut pas dire sans pente : écrit sous les deux légendes et sous la carte de « Préparer ». */
export const NO_COLOUR = "Sans couleur : moins de 30°, ou rien de calculé à cet endroit.";
export const NO_COLOUR_COMPUTED = "Sans couleur : moins de 30°, ou relief absent à cet endroit.";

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
      {computed && <p>Pente calculée sur le relief, moins fine que la carte de l’IGN.</p>}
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
        <li>Une zone sans couleur n’est pas sans risque.</li>
        <li>Les pentes au-dessus de ton itinéraire comptent aussi, pas seulement celles que tu traverses.</li>
        <li>En vue large, ou au loin en 3D, les petites pentes raides pâlissent : zoome pour les lire.</li>
        <li>France seulement. Au-delà de la frontière, des morceaux peuvent apparaître, visiblement moins fins : ne t’y fie pas.</li>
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
      <p className="hint">Mêmes classes et mêmes couleurs que la carte de l’IGN. Couleur à partir du zoom {COMPUTED_SLOPES_MIN_ZOOM} seulement. {NO_COLOUR_COMPUTED}</p>
      <ul className="limits" aria-label="Ce que les pentes calculées ne disent pas">
        <li>Une pente n’est ni l’état de la neige ni un danger d’avalanche. Ces couleurs ne sont ni celles d’un bulletin ni une cotation.</li>
        <li>Calculée par AlpiSafe sur le relief de Mapterhorn : moins fine que la carte de l’IGN, et sa finesse change d’un pays à l’autre. Un modèle grossier adoucit les pentes courtes et raides, et efface ravines, barres et corniches.</li>
        <li>Une zone sans couleur n’est pas sans risque.</li>
        <li>Les pentes au-dessus de ton itinéraire comptent aussi, pas seulement celles que tu traverses.</li>
        {!alone && <li>En France, quand la carte de l’IGN est aussi allumée, c’est elle qui se voit.</li>}
      </ul>
    </section>
  );
}
