"use client";

import { ElsewhereLinks } from "@/features/preparation-sorties/composants/atelier/ElsewhereSection";
import { useElsewhere } from "@/features/preparation-sorties/composants/atelier/useElsewhere";
import { elsewhereTexts } from "@/shared/i18n/fr-elsewhere";
import { meteoTexts as t } from "@/shared/i18n/fr-meteo";
import { useMeteo } from "./MeteoShell";
import { OutingLinks } from "./OutingLinks";

export function StoriesView() {
  const { place } = useMeteo();
  const found = useElsewhere(place ? { lat: place.lat, lng: place.lng } : null);
  const links = found?.groups.find((group) => group.need === "stories")?.links;
  return (
    <>
      {place ? (
        <section className="stack meteo-stories" aria-label={elsewhereTexts.needs.stories}>
          <p className="hint">{elsewhereTexts.intro}</p>
          <p className="hint">{elsewhereTexts.privacyPlace}</p>
          {found?.failed && <p className="notice notice-warn">{elsewhereTexts.failed}</p>}
          {links && <ElsewhereLinks links={links} />}
        </section>
      ) : <p className="prep-none">{t.noPlace} {t.storiesNone}</p>}
      <OutingLinks id="meteo-note-title" title={t.noteTitle} label={t.noteIn} empty={t.noteNew} />
    </>
  );
}
