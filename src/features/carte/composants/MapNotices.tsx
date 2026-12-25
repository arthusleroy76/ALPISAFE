import { fr } from "@/shared/i18n/fr";

/** Bandeau court sur la carte agrandie : la première alerte de la sortie, et le chemin vers son détail. */
export function MapNotices({ notices, onDetail }: { notices: { id: string; text: string }[]; onDetail: () => void }) {
  if (notices.length === 0) return null;
  const others = notices.length - 1;
  return (
    <div className="banner map-notices" role="group" aria-label={fr.mapSize.notices}>
      <p>
        {notices[0].text}
        {others > 0 && <> <span className="map-notices-more">{fr.mapSize.andOthers(others)}</span></>}
      </p>
      <button type="button" onClick={onDetail}>{fr.mapSize.seeDetail}</button>
    </div>
  );
}
