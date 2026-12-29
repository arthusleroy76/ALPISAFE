"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { VigilanceResult } from "@/features/vigilances/donnees/vigilance";
import type { LatLng } from "@/features/vigilances/logique/departments";
import { providers } from "@/shared/providers";
import { vigilanceHeading, vigilanceNotLoaded } from "@/shared/i18n/fr-vigilances-titre";

/** Sans ce repli, un code introuvable (réseau coupé) ferait tomber toute la page. */
const Missing = () => <p role="alert" className="notice notice-warn">{vigilanceNotLoaded}</p>;
const Vigilances = dynamic(() => import("./Vigilances").then((module) => module.Vigilances).catch(() => Missing));

/** Bloc replié pour les pages météo : rien n'est chargé avant son ouverture. Une autre `key` pour un autre point. */
export function VigilanceFold({ point }: { point: LatLng }) {
  const [opened, setOpened] = useState(false);
  const [result, setResult] = useState<VigilanceResult | null>(null);
  if (!providers.meteoalarm.enabled) return null;
  return (
    <details className="prep-hourly" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary>{vigilanceHeading}</summary>
      {opened && <Vigilances points={[point]} result={result} onResult={setResult} />}
    </details>
  );
}
