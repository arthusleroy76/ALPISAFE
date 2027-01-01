"use client";

/** La liste autour du tracé, avec « Noter dans ma sortie » sous chaque lieu. Chargé à part de l’étape, comme la liste. */
import type { ComponentProps } from "react";
import CorridorHuts from "@/features/refuges/composants/catalogue/CorridorHuts";
import { HUTS_MAX } from "@/features/preparation-sorties/logique/sortie/huts";
import { catalogueHut } from "@/features/preparation-sorties/logique/sortie/huts-catalogue";
import { fr } from "@/shared/i18n/fr";
import { refugeLabels } from "@/shared/i18n/fr-refuges-catalogue";
import { KeepHut } from "./KeepHut";
import { useParcours } from "./PrepContext";

export default function CorridorKeep(props: Omit<ComponentProps<typeof CorridorHuts>, "note" | "noteFoot">) {
  const { outing } = useParcours();
  return (
    <CorridorHuts
      {...props} note={(found) => {
        const hut = catalogueHut(found, props.today);
        // Deux « Abri sans nom » se départagent à l’altitude.
        return <KeepHut hut={hut} label={found.name ? hut.name : `${hut.name}, ${refugeLabels.altitude(found.altitude)}`} />;
      }}
      noteFoot={outing && outing.huts.length >= HUTS_MAX ? fr.refuges.keepFull : null}
    />
  );
}
