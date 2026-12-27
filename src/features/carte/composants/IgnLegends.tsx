/** Clés posées sur la carte et légendes de l'onglet « Couches » pour les couches IGN. */
const PHOTO_DATES = "https://data.geopf.fr/annexes/ressources/fiches/photographies-aeriennes-RVB/geoportail_dates_des_prises_de_vues_aeriennes-RVB.pdf";

export function TracesKey() {
  return (
    <div className="slopes-key" data-testid="traces-key">
      <p><strong>Traces hivernales</strong> (bleu). Pointillés : passage délicat, risque de glissade.</p>
      <p>Pas des traces du jour.</p>
    </div>
  );
}

export function PhotoKey() {
  return (
    <div className="slopes-key" data-testid="photo-key">
      <p><strong>Photo aérienne</strong> : neige et glaciers du jour de la prise de vue, pas d’aujourd’hui.</p>
    </div>
  );
}

export function TracesLegend() {
  return (
    <section aria-labelledby="traces-title" className="stack">
      <h2 id="traces-title">Légende des traces hivernales</h2>
      <ul className="legend" aria-label="Lire les traces">
        <li><span className="swatch swatch-ign" aria-hidden="true" />Trace de randonnée hivernale, à ski ou à raquettes (trait bleu)</li>
        <li><span className="swatch swatch-ign swatch-ign-delicate" aria-hidden="true" />Passage délicat : risque de glissade dangereuse, d’après la légende officielle (pointillés)</li>
      </ul>
      <ul className="limits" aria-label="Ce que ces traces ne disent pas">
        <li>Des itinéraires connus, dessinés à l’avance : ce ne sont pas des traces du jour, ni un conseil, ni une indication sur la neige ou le danger d’avalanche.</li>
        <li>Un trait continu n’est pas sans risque : avalanches, crevasses, chutes et barres n’y sont pas signalées.</li>
        <li>Pas de trace ne veut pas dire pas d’itinéraire. France seulement ; aucune trace vue en Corse.</li>
      </ul>
      <p className="hint">Numérisées par la Fondation Petzl avec Skitourenguru, diffusées par l’IGN (Licence Ouverte). La date de chaque trace n’est pas publiée. Une erreur ? randohiver@fondation-petzl.org.</p>
    </section>
  );
}

export function ReliefLegend() {
  return (
    <section aria-labelledby="relief-title" className="stack">
      <h2 id="relief-title" className="sr-only">Relief fin (LiDAR HD)</h2>
      <ul className="limits" aria-label="Ce que le relief fin ne dit pas">
        <li>Ombrage du sol d’après le modèle LiDAR HD de l’IGN : barres, ravines et couloirs s’y lisent mieux, à partir du zoom 12.</li>
        <li>La lumière est artificielle : un versant sombre n’est pas forcément raide, ni à l’ombre.</li>
        <li>Ni la neige, ni la végétation, ni l’état du terrain aujourd’hui. France seulement ; la date des relevés n’est pas lisible ici.</li>
      </ul>
    </section>
  );
}

export function PhotoLegend() {
  return (
    <section aria-labelledby="photo-title" className="stack">
      <h2 id="photo-title" className="sr-only">Photo aérienne (IGN)</h2>
      <ul className="limits" aria-label="Ce que la photo ne dit pas">
        <li>La neige et les glaciers visibles datent de la prise de vue, entre avril et octobre selon la fiche IGN : pas l’enneigement d’aujourd’hui.</li>
        <li>La date change d’un département à l’autre : <a href={PHOTO_DATES} target="_blank" rel="noopener">dates des prises de vue (PDF de l’IGN)</a>.</li>
        <li>Les ombres cachent des détails dans les faces. France seulement.</li>
      </ul>
    </section>
  );
}
