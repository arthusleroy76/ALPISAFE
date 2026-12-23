"use client";

import Link from "next/link";
import { ElsewhereLinks } from "@/components/outing/ElsewhereSection";
import { elsewhere } from "@/domain/outing/elsewhere";
import { prepHref } from "@/domain/prepare/prep";
import { elsewhereTexts } from "@/i18n/fr-elsewhere";
import { meteoTexts as t } from "@/i18n/fr-meteo";
import { useSavedOutings } from "@/lib/outing-store";
import { useMeteo } from "./MeteoShell";

export function StoriesView() {
  const { place } = useMeteo();
  const { outings } = useSavedOutings();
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
      <section className="stack meteo-add" aria-labelledby="meteo-note-title">
        <h2 id="meteo-note-title">{t.noteTitle}</h2>
        {outings.length ? (
          <ul className="meteo-note-links">
            {outings.map((outing) => <li key={outing.id}><Link href={prepHref("conditions", outing.id)} prefetch={false}>{t.noteIn(outing.title)}</Link></li>)}
          </ul>
        ) : <p><Link href="/fr/preparer" prefetch={false}>{t.noteNew}</Link></p>}
      </section>
    </>
  );
}
