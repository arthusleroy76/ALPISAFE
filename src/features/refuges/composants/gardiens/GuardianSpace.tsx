"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HutDeclarations } from "./HutDeclarations";
import { createCatalogue } from "@/features/refuges/donnees/catalogue";
import { guardianSpace } from "@/features/refuges/donnees/declarations";
import { placeLabels } from "@/features/refuges/logique/catalogue/homonymes";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import type { DeclarationOutcome } from "@/features/refuges/logique/declarations";
import { guardedHuts, type GuardedHut } from "@/features/refuges/logique/guardian";
import type { Habilitation } from "@/features/refuges/donnees/declarations";
import { declarationErrors, declaredRoles } from "@/shared/i18n/fr-refuges-declarations";
import { gardien as t } from "@/shared/i18n/fr-refuges-gardien";
import { loadSupabaseBrowserClient } from "@/shared/supabase/supabase-browser-lazy";

type Space = { status: "loading" } | { status: "failed"; outcome: DeclarationOutcome } | { status: "ok"; habilitations: Habilitation[] };
type Catalogue =
  | { status: "loading" | "failed" }
  | { status: "ok"; points: Map<string, Point>; labels: Map<string, string>; moved: Record<string, string> };

function useCatalogue() {
  const files = useMemo(() => createCatalogue(), []);
  const [catalogue, setCatalogue] = useState<Catalogue>({ status: "loading" });
  // Pendant une relance, l'échec reste affiché : le bouton « Réessayer » garde le clavier.
  const load = useCallback((onSuccess?: () => void) => {
    files.points().then((result) => {
      if (result.status !== "ok") return setCatalogue({ status: "failed" });
      onSuccess?.();
      setCatalogue({ status: "ok", points: new Map(result.points.map((point) => [point.id, point])), labels: placeLabels(result.points), moved: result.moved });
    });
  }, [files]);
  useEffect(() => load(), [load]);
  return [catalogue, load] as const;
}

/** Nom et lieu d'un refuge : en chargement, catalogue en échec et fiche absente ne se confondent pas. */
function describe(catalogue: Catalogue, structure: string) {
  if (catalogue.status !== "ok") return { name: catalogue.status === "loading" ? t.nameLoading(structure) : t.nameFailed(structure), place: "" };
  const point = catalogue.points.get(structure);
  return { name: point ? point.name ?? t.unnamed(structure) : t.absent(structure), place: catalogue.labels.get(structure) ?? "" };
}

const movedIn = (catalogue: Catalogue) => (catalogue.status === "ok" ? catalogue.moved : {});

function Huts({ email }: { email: string }) {
  const [catalogue, retryCatalogue] = useCatalogue();
  const [space, setSpace] = useState<Space>({ status: "loading" });
  const [selected, setSelected] = useState<string | null>(null);
  // Change à chaque refuge ouvert : ni l'arrivée du catalogue ni un droit réduit ne remontent l'écran.
  const [visit, setVisit] = useState(0);
  /** Le refuge dont le droit vient d'être perdu. */
  const [lost, setLost] = useState<string | null>(null);
  // Après un choix, un retour, une relance ou un droit perdu : le clavier va au titre du contenu.
  const wantsTitle = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const chosen = useRef(selected);
  useEffect(() => {
    chosen.current = selected;
  }, [selected]);

  const read = useCallback(
    () => guardianSpace().catch(() => ({ outcome: "panne" as const, habilitations: [] })),
    [],
  );
  const load = useCallback(() => {
    read().then(({ outcome, habilitations }) =>
      setSpace(outcome === "ok" ? { status: "ok", habilitations } : { status: "failed", outcome }));
  }, [read]);
  useEffect(load, [load]);

  useEffect(() => {
    if (!wantsTitle.current || space.status !== "ok" || catalogue.status === "loading") return;
    wantsTitle.current = false;
    const title = root.current?.querySelector<HTMLElement>(".gardien-nom") ?? document.querySelector<HTMLElement>("h1");
    if (!title) return;
    title.tabIndex = -1;
    title.focus();
  });

  const onRefused = useCallback(
    async (structure: string) => {
      const { outcome, habilitations } = await read();
      if (outcome !== "ok") return "failed" as const;
      const moved = movedIn(catalogue);
      const still = guardedHuts(habilitations, moved).find((hut) => hut.structure === structure);
      // Le gardien a pu ouvrir un autre refuge pendant la relecture : son écran et sa saisie restent.
      const id = chosen.current;
      const concerned = id === null || (moved[id] ?? id) === (moved[structure] ?? structure);
      if (!still) {
        setLost(structure);
        if (concerned) {
          setSelected(null);
          setVisit((count) => count + 1);
          wantsTitle.current = true;
        }
      } else if (concerned && id !== null && !still.sources.includes(id)) {
        setSelected(still.target);
      }
      setSpace({ status: "ok", habilitations });
      return still ?? null;
    },
    [read, catalogue],
  );
  const onDone = () => setLost(null);

  const huts: GuardedHut[] = space.status === "ok" ? guardedHuts(space.habilitations, movedIn(catalogue)) : [];
  const open = huts.length === 1 ? huts[0] : huts.find((hut) => selected !== null && hut.sources.includes(selected));
  const gone = lost === null ? null : describe(catalogue, movedIn(catalogue)[lost] ?? lost);
  const go = (structure: string | null) => {
    wantsTitle.current = true;
    setSelected(structure);
    setVisit((count) => count + 1);
  };

  return (
    <div ref={root} className="gardien-contenu">
      <div aria-live="polite">{gone && <p className="notice notice-warn">{t.lost(gone.name, gone.place)}</p>}</div>
      {catalogue.status === "failed" && huts.length > 0 && (
        <div>
          <p role="alert">{t.catalogueFailed}</p>
          <button type="button" className="button" onClick={() => retryCatalogue(() => { wantsTitle.current = true; })}>{t.retry}</button>
        </div>
      )}
      {space.status === "loading" ? (
        <p aria-live="polite">{t.loading}</p>
      ) : space.status === "failed" ? (
        <>
          <p role="alert">{space.outcome === "non-connecte" ? declarationErrors["non-connecte"] : t.spaceFailed}</p>
          <button type="button" className="button" onClick={() => { wantsTitle.current = true; load(); }}>{t.retry}</button>
        </>
      ) : huts.length === 0 ? (
        <>
          <p>{t.none}</p>
          <p className="gardien-meta">{t.noneHelp(email)}</p>
        </>
      ) : open ? (
        <>
          {huts.length > 1 && (
            <button type="button" className="button button-quiet gardien-retour" onClick={() => go(null)}>{t.back}</button>
          )}
          <HutDeclarations key={visit} hut={open} {...describe(catalogue, open.structure)} onRefused={onRefused} onDone={onDone} />
        </>
      ) : (
        <>
          <h2 className="gardien-nom">{t.choose}</h2>
          <ul className="gardien-liste">
            {huts.map((hut) => {
              const { name, place } = describe(catalogue, hut.structure);
              return (
                <li key={hut.structure}>
                  {/* Sans les noms, on choisirait au hasard : attendre leur arrivée. */}
                  <button type="button" disabled={catalogue.status === "loading"} onClick={() => go(hut.sources[0])}>
                    <b>{name}</b>
                    {place && <span>{place}</span>}
                    <span>{t.role(hut.roles.map((role) => declaredRoles[role]).join(", "))}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

export function GuardianSpace() {
  // `undefined` : la session n'est pas encore lue.
  const [email, setEmail] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let stop = () => {};
    let gone = false;
    loadSupabaseBrowserClient().then(async (supabase) => {
      if (!supabase || gone) return;
      const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email ?? null));
      stop = () => subscription.subscription.unsubscribe();
    }).catch(() => setEmail(null));
    return () => {
      gone = true;
      stop();
    };
  }, []);

  return (
    <div className="gardien">
      {email === undefined ? (
        <p aria-live="polite">{t.checking}</p>
      ) : email === null ? (
        <>
          <p>{t.signedOut}</p>
          <Link href="/fr/compte" className="button button-primary">{t.signIn}</Link>
        </>
      ) : (
        <Huts key={email} email={email} />
      )}
    </div>
  );
}
