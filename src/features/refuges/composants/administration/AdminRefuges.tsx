"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { guardianSpace } from "@/features/refuges/donnees/declarations";
import type { DeclarationOutcome } from "@/features/refuges/logique/declarations";
import { frAdministration as t } from "@/shared/i18n/fr-refuges-administration";
import { declarationErrors } from "@/shared/i18n/fr-refuges-declarations";
import { loadSupabaseBrowserClient } from "@/shared/supabase/supabase-browser-lazy";
import { TextPage } from "@/ui/layout/TextPage";
import { Failure, useCatalogue, type PartProps } from "./common";
import { HabilitationsPart } from "./HabilitationsPart";
import { JournalPart } from "./JournalPart";
import { OutdatedPart } from "./OutdatedPart";
import { PendingPart } from "./PendingPart";

const PARTS = { valider: PendingPart, habilitations: HabilitationsPart, actualiser: OutdatedPart, journal: JournalPart };
type TabId = keyof typeof PARTS;
const TABS = Object.keys(PARTS) as TabId[];

type View = "checking" | "signin" | "denied" | "failed" | "admin";

/**
 * Rien de l'administration ne se montre avant la réponse de la base.
 * Ce choix d'écran n'est qu'un affichage : le vrai contrôle est dans chaque fonction `refuge_admin_*`.
 */
export function AdminRefuges({ notFoundScreen }: { notFoundScreen: ReactNode }) {
  const [view, setView] = useState<View>("checking");
  const [expired, setExpired] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const account = useRef<string | null>(null);

  useEffect(() => {
    let live = true;
    guardianSpace().then(
      ({ outcome, admin }) => {
        if (!live) return;
        setView(outcome === "non-connecte" ? "signin" : outcome === "panne" ? "failed" : outcome === "ok" && admin ? "admin" : "denied");
      },
      () => live && setView("failed"),
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  // Déconnexion ou changement de compte dans un autre onglet : ce qui est affiché ne doit pas rester.
  useEffect(() => {
    let stop: (() => void) | undefined;
    let live = true;
    loadSupabaseBrowserClient().then((supabase) => {
      if (!supabase || !live) return;
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        const user = session?.user.id ?? null;
        if (account.current !== null && user !== account.current) {
          setView("checking");
          setAttempt((n) => n + 1);
        }
        account.current = user;
      });
      stop = () => data.subscription.unsubscribe();
    });
    return () => {
      live = false;
      stop?.();
    };
  }, []);

  const lost = useCallback((outcome: DeclarationOutcome) => {
    if (outcome === "non-connecte") {
      setExpired(true);
      setView("signin");
    } else if (outcome === "reserve") setView("denied");
    else return false;
    return true;
  }, []);

  if (view === "denied") return notFoundScreen;
  if (view === "admin") return <Administration lost={lost} />;
  return (
    <TextPage title={t.neutralTitle}>
      <div className="radm" aria-live="polite">
        {view === "checking" && <p className="hint">{t.checking}</p>}
        {view === "failed" && <Failure onRetry={() => { setView("checking"); setAttempt((n) => n + 1); }} />}
        {view === "signin" && (
          <>
            <p>{expired ? declarationErrors["non-connecte"] : t.signInNeeded}</p>
            <p><Link href="/fr/compte" className="button button-primary">{t.signInLink}</Link></p>
          </>
        )}
      </div>
    </TextPage>
  );
}

function Administration({ lost }: Pick<PartProps, "lost">) {
  const [tab, setTab] = useState<TabId>("valider");
  const { catalogue, retry } = useCatalogue();
  const Part = PARTS[tab];

  return (
    <TextPage title={t.title}>
      <div className="radm">
        <div role="tablist" aria-label={t.title} className="radm-tabs">
          {TABS.map((id) => (
            <button
              key={id} type="button" role="tab" id={`radm-tab-${id}`} aria-selected={tab === id} aria-controls="radm-panel" tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(event) => {
                const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                if (!move) return;
                const next = TABS[(TABS.indexOf(id) + move + TABS.length) % TABS.length];
                setTab(next);
                document.getElementById(`radm-tab-${next}`)?.focus();
              }}
            >
              {t.tabs[id]}
            </button>
          ))}
        </div>
        {catalogue.failed && <Failure text={t.catalogueFailed} onRetry={retry} />}
        <div role="tabpanel" id="radm-panel" tabIndex={-1} aria-labelledby={`radm-tab-${tab}`} className="radm-panel">
          <Part catalogue={catalogue} lost={lost} />
        </div>
      </div>
    </TextPage>
  );
}
