"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { HutDeclarations } from "./HutDeclarations";
import { createCatalogue } from "@/features/refuges/donnees/catalogue";
import { guardianSpace } from "@/features/refuges/donnees/declarations";
import type { DeclarationOutcome } from "@/features/refuges/logique/declarations";
import { guardedHuts, hutName, type GuardedHut } from "@/features/refuges/logique/guardian";
import { declarationErrors, declaredRoles } from "@/shared/i18n/fr-refuges-declarations";
import { gardien as t } from "@/shared/i18n/fr-refuges-gardien";
import { loadSupabaseBrowserClient } from "@/shared/supabase/supabase-browser-lazy";

type Space = { status: "loading" } | { status: "failed"; outcome: DeclarationOutcome } | { status: "ok"; huts: GuardedHut[] };
type Names = (structure: string) => string;

function useHutNames(): Names {
  const [find, setFind] = useState<Names>(() => (structure: string) => t.unnamed(structure));
  useEffect(() => {
    createCatalogue().points().then((catalogue) => {
      if (catalogue.status === "ok") setFind(() => (structure: string) => hutName(structure, catalogue.points, catalogue.moved) ?? t.unnamed(structure));
    });
  }, []);
  return find;
}

function Huts({ email }: { email: string }) {
  const name = useHutNames();
  const [space, setSpace] = useState<Space>({ status: "loading" });
  const [selected, setSelected] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  // Vrai après un choix dans la liste : le clavier va alors au nom du refuge.
  const [chosen, setChosen] = useState(false);

  const load = useCallback(() => {
    guardianSpace()
      .catch(() => ({ outcome: "panne" as const, habilitations: [] }))
      .then(({ outcome, habilitations }) =>
        setSpace(outcome === "ok" ? { status: "ok", huts: guardedHuts(habilitations) } : { status: "failed", outcome }));
  }, []);
  useEffect(load, [load]);

  const retry = () => {
    setSpace({ status: "loading" });
    load();
  };
  const onLost = useCallback(() => {
    setLost(true);
    setSelected(null);
    setSpace({ status: "loading" });
    load();
  }, [load]);

  const huts = space.status === "ok" ? space.huts : [];
  const open = huts.length === 1 ? huts[0] : huts.find((hut) => hut.structure === selected);

  return (
    <>
      <div aria-live="polite">{lost && <p className="notice notice-warn">{declarationErrors["non-habilite"]}</p>}</div>
      {space.status === "loading" ? (
        <p aria-live="polite">{t.loading}</p>
      ) : space.status === "failed" ? (
        <>
          <p role="alert">{space.outcome === "non-connecte" ? declarationErrors["non-connecte"] : t.spaceFailed}</p>
          <button type="button" className="button" onClick={retry}>{t.retry}</button>
        </>
      ) : huts.length === 0 ? (
        <>
          <p>{t.none}</p>
          <p className="gardien-meta">{t.noneHelp(email)}</p>
        </>
      ) : open ? (
        <>
          {huts.length > 1 && (
            <button type="button" className="button button-quiet gardien-retour" onClick={() => setSelected(null)}>{t.back}</button>
          )}
          <HutDeclarations key={open.structure} hut={open} name={name(open.structure)} takeFocus={chosen} onLost={onLost} />
        </>
      ) : (
        <>
          <h2 className="gardien-nom">{t.choose}</h2>
          <ul className="gardien-liste">
            {huts.map((hut) => (
              <li key={hut.structure}>
                <button type="button" onClick={() => { setChosen(true); setLost(false); setSelected(hut.structure); }}>
                  <b>{name(hut.structure)}</b>
                  <span>{t.role(hut.roles.map((role) => declaredRoles[role]).join(", "))}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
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
