"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";
import { useParcours } from "./PrepContext";

const t = fr.prepare;

/** Tant que la sortie de l'adresse n'est pas lue, ou quand elle n'existe pas, la page ne montre pas une préparation neuve. */
export function Gate({ children }: { children: ReactNode }) {
  const { status, deleted } = useParcours();
  if (status === "loading") return <p role="status" className="hint">{t.loading}</p>;
  if (status === "missing" || status === "error") {
    return (
      <div className="stack">
        <p role="alert" className="notice notice-warn">{status === "error" ? t.unreadable : deleted ? t.deleted : t.missing}</p>
        <p><Link className="button" data-tone="valide" href={prepHref("lieu")}>{t.startNew}</Link></p>
      </div>
    );
  }
  return children;
}

export function NeedPlace() {
  const { id } = useParcours();
  return (
    <div className="stack">
      <p>{t.needPlace}</p>
      <p><Link className="button" data-tone="valide" href={prepHref("lieu", id)}>{t.choosePlace}</Link></p>
    </div>
  );
}
