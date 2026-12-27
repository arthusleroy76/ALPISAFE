/** Clé posée sur la carte et légendes de l'onglet « Couches » pour les couches swisstopo. */
const WINTER = "https://www.swisstopo.admin.ch/fr/sports-de-neige-theme";

export function SwissRoutesKey() {
  return (
    <div className="slopes-key" data-testid="swiss-routes-key">
      <p><strong>Ski</strong> (bleu), <strong>raquettes</strong> (vert). Tirets : attention accrue. Points : à pied.</p>
      <p>Pas des traces du jour.</p>
    </div>
  );
}

export function SwissRoutesLegend() {
  return (
    <section aria-labelledby="swiss-routes-title" className="stack">
      <h2 id="swiss-routes-title">Légende des itinéraires swisstopo</h2>
      <ul className="legend" aria-label="Lire les itinéraires">
        <li><span className="swatch swatch-ski" aria-hidden="true" />Itinéraire à ski (trait bleu)</li>
        <li><span className="swatch swatch-snowshoe" aria-hidden="true" />Itinéraire à raquettes (trait vert)</li>
        <li>En tirets : « attention accrue ». En points : « seulement à pied ». Une flèche : sens recommandé.</li>
      </ul>
      <ul className="limits" aria-label="Ce que ces itinéraires ne disent pas">
        <li>Des itinéraires dessinés à l’avance : ce ne sont pas des traces du jour, ni un conseil, ni une indication sur la neige ou le danger d’avalanche.</li>
        <li>Le passage sur le terrain dépend des conditions du jour. swisstopo et le CAS ne garantissent ni l’exactitude ni l’actualité.</li>
        <li>Pas de trait ne veut pas dire pas d’itinéraire.</li>
      </ul>
      <p className="hint">swisstopo avec le Club Alpin Suisse, mise à jour annuelle ; au 25/12/2026, état du 10/11/2026. <a href={WINTER} target="_blank" rel="noopener">Thème sports de neige</a>.</p>
    </section>
  );
}

export function SwissPhotoLegend() {
  return (
    <section aria-labelledby="swiss-photo-title" className="stack">
      <h2 id="swiss-photo-title" className="sr-only">Photo aérienne (swisstopo)</h2>
      <ul className="limits" aria-label="Ce que la photo ne dit pas">
        <li>La neige et les glaciers visibles datent de la prise de vue, pas l’enneigement d’aujourd’hui.</li>
        <li>L’année change d’une région à l’autre et n’est pas écrite sur l’image.</li>
        <li>Les ombres cachent des détails dans les faces. Suisse seulement : blanc hors des frontières.</li>
      </ul>
    </section>
  );
}
