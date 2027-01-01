"use client";

/** Le repli des 14 derniers jours : le bloc n'est téléchargé qu'à son ouverture. */
import dynamic from "next/dynamic";
import { useState } from "react";
import type { Level } from "@/features/meteo-avalanches/meteo/logique/levels";
import { altitudeTexts } from "@/shared/i18n/fr-altitude";

const PastDaysMissing = () => <p role="alert" className="notice">{altitudeTexts.pastDaysNotLoaded}</p>;
const PastDays = dynamic(() => import("./PastDays").then((module) => module.PastDays).catch(() => PastDaysMissing));

export function PastDaysFold({ levels, className, summaryClassName, heading }: { levels: Level[]; className: string; summaryClassName?: string; heading?: "h3" | "h4" }) {
  const [opened, setOpened] = useState(false);
  return (
    <details className={className} onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary className={summaryClassName}>{altitudeTexts.pastDays}</summary>
      {opened && <PastDays levels={levels} heading={heading} />}
    </details>
  );
}
