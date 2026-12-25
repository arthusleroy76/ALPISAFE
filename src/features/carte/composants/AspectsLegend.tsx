import { ASPECT_COLORS, ASPECT_MIN_SLOPE, ASPECT_MIN_ZOOM, ASPECT_WORDS, ASPECTS } from "@/features/carte/relief/aspect";

const swatch = (aspect: (typeof ASPECTS)[number]) => `rgb(${ASPECT_COLORS[aspect].join(" ")})`;
const Swatch = ({ aspect }: { aspect: (typeof ASPECTS)[number] }) => <span className="swatch-area" style={{ background: swatch(aspect) }} aria-hidden="true" />;

/** Clé posée sur la carte : des directions écrites, pour que ces couleurs ne passent pas pour une échelle. */
export function AspectsKey() {
  return (
    <div className="slopes-key" data-testid="aspects-key">
      <p><strong>Orientation du versant</strong></p>
      <ul>
        {ASPECTS.map((a) => <li key={a}><Swatch aspect={a} />{ASPECT_WORDS[a]}</li>)}
      </ul>
      <p>Une orientation, pas un danger d’avalanche.</p>
    </div>
  );
}

/** Légende complète et limites, dans l'onglet Explorer. */
export function AspectsLegend() {
  return (
    <section aria-labelledby="aspects-title" className="stack">
      <h2 id="aspects-title">Légende des orientations</h2>
      <ul className="legend" aria-label="Orientations">
        {ASPECTS.map((a) => <li key={a}><Swatch aspect={a} />Versant {ASPECT_WORDS[a]}</li>)}
      </ul>
      <p className="hint">Couleur seulement sur les pentes de {ASPECT_MIN_SLOPE}° et plus, à partir du zoom {ASPECT_MIN_ZOOM}. Sans couleur : pente plus douce, ou relief absent à cet endroit.</p>
      <ul className="limits" aria-label="Ce que les orientations ne disent pas">
        <li>Une orientation n’est ni l’état de la neige ni un danger d’avalanche. Compare-la aux orientations dites dangereuses par le bulletin officiel, pas l’inverse.</li>
        <li>Calculée par AlpiSafe sur le relief de Mapterhorn, dont la finesse change d’un pays à l’autre : un modèle grossier adoucit les pentes et efface les petits versants, ravines et corniches.</li>
        <li>Une zone sans couleur n’est pas sans risque.</li>
        <li>Ces couleurs ne sont ni une échelle ni une cotation : ce sont huit directions.</li>
      </ul>
    </section>
  );
}
