"use client";

import { ElsewhereLinks } from "@/components/outing/ElsewhereSection";
import { elsewhere } from "@/domain/outing/elsewhere";
import { elsewhereTexts } from "@/i18n/fr-elsewhere";
import { meteoTexts as t } from "@/i18n/fr-meteo";
import { useMeteo } from "./MeteoShell";
import { OutingLinks } from "./OutingLinks";

export function StoriesView() {
  const { place } = useMeteo();
  const links = place ? elsewhere({ lat: place.lat, lng: place.lng }).find((group) => group.need === "stories")?.links : undefined;
  return (
    <>
      {links ? (
        <section className="stack meteo-stories" aria-label={elsewhereTexts.needs.stories}>
          <p className="hint">{elsewhereTexts.intro}</p>
          <p className="hint">{elsewhereTexts.privacyPlace}</p>
          <ElsewhereLinks links={links} />
        </section>
      ) : <p className="prep-none">{t.noPlace} {t.storiesNone}</p>}
      <OutingLinks id="meteo-note-title" title={t.noteTitle} label={t.noteIn} empty={t.noteNew} />
    </>
  );
}
