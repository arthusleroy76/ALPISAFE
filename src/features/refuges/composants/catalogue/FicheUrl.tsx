"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

/** La fiche ouverte est celle de l'adresse : partageable, et « précédent » la referme. */
export function FicheUrl({ onFiche }: { onFiche: (id: string | null) => void }) {
  const id = useSearchParams().get("fiche");
  useEffect(() => onFiche(id || null), [id, onFiche]);
  return null;
}
