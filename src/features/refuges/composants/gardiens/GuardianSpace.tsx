"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AttachRequests } from "./AttachRequests";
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

const movedIn = (catalogue: Catalogue): Record<string, string> => (catalogue.status === "ok" ? catalogue.moved : {});

/** Identifiant d'habilitation ou ancienne fiche : désigne-t-il ce refuge ? */
const designates = (hut: GuardedHut, id: string, moved: Record<string, string>) =>
  hut.sources.includes(id) || (moved[id] ?? id) === hut.structure;

function Huts({ email }: { email: string }) {
  const [catalogue, retryCatalogue] = useCatalogue();
  const [space, setSpace] = useState<Space>({ status: "loading" });
  // L'identifiant touché dans la liste, jamais remplacé par un autre : il sert de clé à l'écran du refuge.
  const [selected, setSelected] = useState<string | null>(null);
  /** Le refuge dont le droit vient d'être perdu. */
  const [lost, setLost] = useState<string | null>(null);
  // Après un choix, un retour, une relance ou un droit perdu : le clavier va au titre du contenu.
  const wantsTitle = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  // Lus à la réponse de la base, pas au geste : le gardien a pu changer de refuge, le catalogue a pu arriver.
  const chosen = useRef(selected);
  const places = useRef(catalogue);
  useEffect(() => {
    chosen.current = selected;
    places.current = catalogue;
  }, [selected, catalogue]);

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
      const moved = movedIn(places.current);
      const next = guardedHuts(habilitations, moved);
      const still = next.find((hut) => designates(hut, structure, moved));
      // Le refuge regardé n'est pas forcément celui qui a été refusé : le gardien a pu en ouvrir un autre.
      const id = chosen.current;
      const abandoned = id !== null && !next.some((hut) => designates(hut, id, moved));
      if (abandoned) {
        setSelected(null);
        setLost(id);
      } else if (!still) setLost(structure);
      if (abandoned || (!still && id === null)) wantsTitle.current = true;
      setSpace({ status: "ok", habilitations });
      return still ?? null;
    },
    [read],
  );
  const onDone = () => setLost(null);

  /** Relit le droit sans repasser par « Chargement… » ; en échec, l'écran garde ce qu'il montre. */
  const refresh = () => void read().then(({ outcome, habilitations }) => {
    if (outcome === "ok") setSpace({ status: "ok", habilitations });
  });
  const huts: GuardedHut[] = space.status === "ok" ? guardedHuts(space.habilitations, movedIn(catalogue)) : [];
  const moved = movedIn(catalogue);
  const open = huts.length === 1 ? huts[0] : huts.find((hut) => selected !== null && designates(hut, selected, moved));
  // Un refuge unique s'ouvre d'office : il est choisi lui aussi, et garde sa clé si sa première habilitation est retirée.
  if (selected === null && huts.length === 1) setSelected(huts[0].sources[0]);
  const gone = lost === null ? null : describe(catalogue, moved[lost] ?? lost);
  const go = (structure: string | null) => {
    wantsTitle.current = true;
    setSelected(structure);
  };

  return (
    <div ref={root} className="gardien-contenu">
      <div aria-live="polite">{gone && <p className="notice notice-warn">{t.lost(gone.name, gone.place)}</p>}</div>
      {catalogue.status === "failed" && huts.length > 0 && (
        <div>
          <p role="alert">{t.catalogueFailed}</p>
          <button type="button" className="button" data-tone="moyen" onClick={() => retryCatalogue(() => { wantsTitle.current = true; })}>{t.retry}</button>
        </div>
      )}
      {space.status === "loading" ? (
        <p aria-live="polite">{t.loading}</p>
      ) : space.status === "failed" ? (
        <>
          <p role="alert">{space.outcome === "non-connecte" ? declarationErrors["non-connecte"] : t.spaceFailed}</p>
          <button type="button" className="button" data-tone="moyen" onClick={() => { wantsTitle.current = true; load(); }}>{t.retry}</button>
        </>
      ) : huts.length === 0 ? (
        <>
          <p>{t.none}</p>
          <p className="gardien-meta">{t.noneHelp}</p>
        </>
      ) : open ? (
        <>
          {huts.length > 1 && (
            <button type="button" className="button button-quiet" onClick={() => go(null)}>{t.back}</button>
          )}
          {/* Une instance ne sert jamais à deux refuges : saisie et envoi restent sur le sien. */}
          <HutDeclarations key={selected !== null && designates(open, selected, moved) ? selected : open.sources[0]} hut={open} {...describe(catalogue, open.structure)} onRefused={onRefused} onDone={onDone} />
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
      {space.status === "ok" && (
        <AttachRequests
          email={email}
          folded={huts.length > 0}
          rights={{
            holds: (structure, role) => space.habilitations.some((h) => h.role === role && (moved[h.structure] ?? h.structure) === (moved[structure] ?? structure)),
            refresh,
          }}
          catalogue={{
            status: catalogue.status,
            points: catalogue.status === "ok" ? [...catalogue.points.values()] : [],
            describe: (structure) => describe(catalogue, moved[structure] ?? structure),
            retry: () => retryCatalogue(() => { wantsTitle.current = true; }),
          }}
        />
      )}
    </div>
  );
}

export function GuardianSpace() {
  // `undefined` : la session n'est pas encore lue.
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  // Bibliothèque des comptes non chargée : on ne sait pas si la personne est connectée. Dit jusqu'à une relance réussie.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stop = () => {};
    let gone = false;
    loadSupabaseBrowserClient().then(async (supabase) => {
      if (!supabase || gone) return;
      const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
        setFailed(false);
        setEmail(session?.user.email ?? null);
      });
      stop = () => subscription.subscription.unsubscribe();
    }).catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      stop();
    };
  }, [attempt]);
  // Après une relance réussie, le bouton « Réessayer » n'existe plus : le clavier va au titre.
  const known = !failed && email !== undefined;
  useEffect(() => {
    if (!known || attempt === 0) return;
    const title = document.querySelector<HTMLElement>("h1");
    if (!title) return;
    title.tabIndex = -1;
    title.focus();
  }, [known, attempt]);

  return (
    <div className="gardien">
      {failed ? (
        <>
          <p role="alert">{t.sessionFailed}</p>
          <button type="button" className="button" data-tone="moyen" onClick={() => setAttempt((n) => n + 1)}>{t.retry}</button>
        </>
      ) : email === undefined ? (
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
