import { useRef, useState } from "react";
import type { HutArea, NearHut } from "@/domain/refuges/refuges";
import { createRefuges, type HutList, type HutSheet } from "@/lib/refuges";

export type HutSearch = { step: "idle" } | { step: "asking" } | { step: "failed" } | { step: "found"; area: HutArea; answer: Extract<HutList, { status: "ok" }> };
export type OpenHut = { hut: NearHut } & ({ step: "asking" } | { step: "failed" } | { step: "found"; answer: Extract<HutSheet, { status: "ok" }> });

/** Rien ne part sans un geste, et rien n'est gardé après la page. */
export function useRefuges() {
  const [client] = useState(() => createRefuges());
  const [search, setSearch] = useState<HutSearch>({ step: "idle" });
  const [open, setOpen] = useState<OpenHut | null>(null);
  /** Les hébergements trouvés se posent sur la carte tant que la personne le veut. */
  const [mapped, setMapped] = useState(true);
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef({ search: 0, sheet: 0 });

  const find = async (area: HutArea) => {
    const request = (latest.current.search += 1);
    latest.current.sheet += 1;
    setOpen(null);
    setSearch({ step: "asking" });
    const answer = await client.list(area);
    if (request !== latest.current.search) return;
    setSearch(answer.status === "ok" ? { step: "found", area, answer } : { step: "failed" });
  };
  const show = async (hut: NearHut) => {
    const request = (latest.current.sheet += 1);
    setOpen({ hut, step: "asking" });
    const answer = await client.details(hut.id);
    if (request !== latest.current.sheet) return;
    setOpen(answer.status === "ok" ? { hut, step: "found", answer } : { hut, step: "failed" });
  };
  const close = () => {
    latest.current.sheet += 1;
    setOpen(null);
  };

  return { search, open, mapped, setMapped, find, show, close };
}

export type Refuges = ReturnType<typeof useRefuges>;
