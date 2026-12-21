import { useRef, useState } from "react";
import type { HutArea, NearHut } from "@/domain/refuges/refuges";
import { createRefuges, type HutComments, type HutList, type HutOpening, type HutSheet } from "@/lib/refuges";

export type HutSearch = { step: "idle" } | { step: "asking" } | { step: "failed" } | { step: "found"; area: HutArea; answer: Extract<HutList, { status: "ok" }> };
/** Demandée en même temps que la fiche, mais jamais à sa place : une panne des commentaires ne cache pas la fiche. */
export type OpenComments = { step: "asking" } | { step: "failed" } | { step: "found"; answer: Extract<HutComments, { status: "ok" }> };
/** Demandée à part : Overpass peut être lent ou en panne sans retenir la fiche. */
export type OpenOpening = { step: "asking" } | { step: "failed" } | { step: "found"; answer: Extract<HutOpening, { status: "ok" }> };
/** `opening` à `null` : Overpass est coupé. */
export type OpenHut = { hut: NearHut; comments: OpenComments; opening: OpenOpening | null } & ({ step: "asking" } | { step: "failed" } | { step: "found"; answer: Extract<HutSheet, { status: "ok" }> });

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
    setOpen({ hut, step: "asking", comments: { step: "asking" }, opening: client.opens ? { step: "asking" } : null });
    if (client.opens) {
      void client.opening(hut).then((answer) => {
        if (request !== latest.current.sheet) return;
        setOpen((shown) => shown && { ...shown, opening: answer.status === "ok" ? { step: "found", answer } : { step: "failed" } });
      });
    }
    const [answer, comments] = await Promise.all([client.details(hut.id), client.comments(hut.id)]);
    if (request !== latest.current.sheet) return;
    const commentsState: OpenComments = comments.status === "ok" ? { step: "found", answer: comments } : { step: "failed" };
    setOpen((shown) => {
      const opening = shown?.opening ?? null;
      return answer.status === "ok" ? { hut, step: "found", answer, comments: commentsState, opening } : { hut, step: "failed", comments: commentsState, opening };
    });
  };
  const close = () => {
    latest.current.sheet += 1;
    setOpen(null);
  };

  return { search, open, mapped, setMapped, find, show, close, opens: client.opens };
}

export type Refuges = ReturnType<typeof useRefuges>;
