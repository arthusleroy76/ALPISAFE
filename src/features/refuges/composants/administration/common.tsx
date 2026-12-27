"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createCatalogue } from "@/features/refuges/donnees/catalogue";
import { placeLabels } from "@/features/refuges/logique/catalogue/homonymes";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import { searchByName } from "@/features/refuges/logique/catalogue/recherche-nom";
import type { DeclarationOutcome } from "@/features/refuges/logique/declarations";
import { frAdministration as t } from "@/shared/i18n/fr-refuges-administration";
import { declarationErrors } from "@/shared/i18n/fr-refuges-declarations";

/** Jour de Paris, comme la base, au format AAAA-MM-JJ. */
export const parisToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());

export type Catalogue = {
  ready: boolean;
  failed: boolean;
  points: Point[];
  /** Nom d'un lieu, ou son identifiant s'il n'est pas au catalogue. */
  name: (id: string) => string;
  /** Ce qui départage les homonymes : altitude, pays, massif, et les coordonnées au besoin. */
  where: (id: string) => string;
  /** Nom suivi de `where`, pour les messages et les libellés. */
  full: (id: string) => string;
  /** Les identifiants d'un même lieu : quand deux fiches sont réunies, l'ancien et le nouveau. */
  related: (id: string) => string[];
};

export type PartProps = {
  catalogue: Catalogue;
  /** Session expirée ou droit retiré : `true`, et l'écran entier change. */
  lost: (outcome: DeclarationOutcome) => boolean;
  /** Écriture en cours, commune à toutes les parties. */
  sending: string | null;
  send: ReturnType<typeof useSend>["send"];
};

export function useCatalogue(): { catalogue: Catalogue; retry: () => void } {
  const [client] = useState(() => createCatalogue());
  const [loaded, setLoaded] = useState<{ points: Point[]; moved: Record<string, string> } | "failed" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    client.points().then((result) => live && setLoaded(result.status === "ok" ? result : "failed"));
    return () => {
      live = false;
    };
  }, [client, attempt]);

  const catalogue = useMemo((): Catalogue => {
    const ready = loaded !== null && loaded !== "failed";
    const points = ready ? loaded.points : [];
    const moved = ready ? loaded.moved : {};
    const byId = new Map(points.map((point) => [point.id, point]));
    const current = (id: string) => moved[id] ?? id;
    const name = (id: string) => {
      const point = byId.get(current(id));
      if (point) return point.name ?? `${t.unnamed} (${id})`;
      return ready ? t.unknownStructure(id) : id;
    };
    const places = placeLabels(points);
    const where = (id: string) => places.get(current(id)) ?? "";
    return {
      ready,
      failed: loaded === "failed",
      points,
      name,
      where,
      full: (id) => [name(id), where(id)].filter(Boolean).join(", "),
      related: (id) => [...new Set([id, current(id), ...Object.keys(moved).filter((old) => moved[old] === current(id))])],
    };
  }, [loaded]);

  return { catalogue, retry: () => { setLoaded(null); setAttempt((n) => n + 1); } };
}

/** Lecture d'une liste : `data` reste affichée pendant une relecture, une panne se dit et se réessaie. */
export function useLoad<T>(load: () => Promise<{ outcome: DeclarationOutcome } & T>, lost: PartProps["lost"]) {
  const [result, setResult] = useState<{ data: T | null; failed: DeclarationOutcome | null }>({ data: null, failed: null });
  const [version, setVersion] = useState(0);
  const waiting = useRef<Array<() => void>>([]);

  useEffect(() => {
    let live = true;
    const apply = (outcome: DeclarationOutcome, data: T | null) => {
      if (!live) return;
      if (!lost(outcome)) setResult({ data, failed: outcome === "ok" ? null : outcome });
      waiting.current.splice(0).forEach((done) => done());
    };
    load().then((answer) => apply(answer.outcome, answer.outcome === "ok" ? answer : null), () => apply("panne", null));
    return () => {
      live = false;
    };
  }, [load, lost, version]);
  // Écran quitté avant ou pendant une relecture : qui l'attend est libéré, sinon le verrou d'envoi resterait pris.
  const mounted = useRef(false);
  useEffect(() => {
    const queue = waiting.current;
    mounted.current = true;
    return () => {
      mounted.current = false;
      queue.splice(0).forEach((done) => done());
    };
  }, []);

  /** Résolue quand la liste fraîche est arrivée, ou que sa lecture a échoué. */
  const reload = useCallback(() => new Promise<void>((done) => {
    if (!mounted.current) return done();
    waiting.current.push(done);
    setResult((previous) => ({ data: previous.data, failed: null }));
    setVersion((n) => n + 1);
  }), []);
  return { ...result, reload };
}

/** Le message d'après une action : zone présente avant le texte, qui reçoit le clavier à chaque réponse. */
export function useAnnounce() {
  const [message, setMessage] = useState<{ text: string; count: number }>({ text: "", count: 0 });
  const zone = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (message.text) zone.current?.focus();
  }, [message]);
  const say = useCallback((text: string) => setMessage((previous) => ({ text, count: previous.count + 1 })), []);
  const status = (
    <div ref={zone} role="status" tabIndex={-1} className="radm-status">
      {message.text && <p className="notice">{message.text}</p>}
    </div>
  );
  return { say, status };
}

/**
 * Une seule écriture à la fois ; aucun message de réussite avant la réponse. Le verrou vit au-dessus des onglets et
 * ne se lève qu'après `after`, donc après la liste relue.
 */
export function useSend(lost: PartProps["lost"]) {
  const [sending, setSending] = useState<string | null>(null);
  const busy = useRef(false);
  const send = useCallback(async (key: string, write: () => Promise<DeclarationOutcome>, after: (outcome: DeclarationOutcome) => unknown) => {
    if (busy.current) return;
    busy.current = true;
    setSending(key);
    const outcome = await write().catch((): DeclarationOutcome => "panne");
    if (!lost(outcome)) await after(outcome);
    busy.current = false;
    setSending(null);
  }, [lost]);
  return { sending, send };
}

export function Failure({ text = t.readFailed, focus = false, onRetry }: { text?: string; focus?: boolean; onRetry: () => void }) {
  return (
    <div className="radm-failure">
      <p className="notice notice-warn">{text}</p>
      <button
        type="button" className="button" autoFocus={focus}
        onClick={(event) => { event.currentTarget.closest<HTMLElement>("[data-focus]")?.focus(); onRetry(); }}
      >
        {t.retry}
      </button>
    </div>
  );
}

/** Lecture : rien n'est écrit, le message ne parle donc pas d'enregistrement. */
export function ListState({ failed, loading, focusRetry, onRetry }: {
  failed: DeclarationOutcome | null;
  loading: boolean;
  focusRetry?: boolean;
  onRetry: () => void;
}) {
  if (failed && failed !== "ok") return <Failure text={failed === "panne" ? t.readFailed : declarationErrors[failed]} focus={focusRetry} onRetry={onRetry} />;
  return loading ? <p className="hint" aria-live="polite">{t.loading}</p> : null;
}

const RESULTS = 8;

/** Recherche par nom dans le catalogue ; chaque résultat dit altitude, pays et massif pour départager les homonymes. */
export function StructureSearch({ catalogue, label, action, onPick }: {
  catalogue: Catalogue;
  label: string;
  action: (name: string) => string;
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(RESULTS);
  /** Rang du premier résultat découvert par « Voir plus » : le clavier y va, le bouton pouvant disparaître. */
  const [revealed, setRevealed] = useState<number | null>(null);
  const [picked, setPicked] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const found = searchByName(catalogue.points, query, parisToday());

  useEffect(() => {
    if (revealed !== null) list.current?.querySelectorAll("button")[revealed]?.focus();
  }, [revealed]);
  return (
    <div className="radm-search">
      <label className="radm-field">
        <span>{label}</span>
        <input
          ref={input} type="search" autoComplete="off" value={query} disabled={!catalogue.ready}
          onChange={(event) => { setQuery(event.target.value); setShown(RESULTS); setRevealed(null); setPicked(""); }}
          onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
        />
      </label>
      <div aria-live="polite">
        {query.trim() && catalogue.ready && found.length === 0 && <p className="hint">{t.search.none}</p>}
        {query.trim() && found.length > 0 && <p className="sr-only">{t.search.found(found.length)}</p>}
        {picked && <p className="sr-only">{t.search.picked(picked)}</p>}
      </div>
      {found.length > 0 && (
        <ul className="radm-results" ref={list}>
          {found.slice(0, shown).map((point) => {
            const where = catalogue.where(point.id);
            return (
              <li key={point.id}>
                <button
                  type="button" aria-label={action(catalogue.full(point.id))}
                  onClick={() => { onPick(point.id); setPicked(catalogue.full(point.id)); setQuery(""); input.current?.focus(); }}
                >
                  {/* L'espace compte : sans lui, le texte visible colle le nom au lieu et ne figure plus dans le libellé. */}
                  <b>{catalogue.name(point.id)}</b>{" "}
                  <span>{where}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {found.length > shown && (
        <button type="button" className="button" onClick={() => { setRevealed(shown); setShown(shown + RESULTS); }}>
          {t.search.more(found.length - shown)}
        </button>
      )}
    </div>
  );
}

/** La demande de confirmation prend le clavier et vient entière à l'écran, boutons compris. */
export function showConfirm(warning: HTMLElement | null) {
  warning?.focus();
  warning?.parentElement?.scrollIntoView({ block: "nearest" });
}

/** « Retirer » en deux temps : l'avertissement prend le clavier, « Annuler » le rend au bouton. */
export function Withdraw({ id, warning, busy, onConfirm }: { id: string; warning: string; busy: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  const text = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (asking) showConfirm(text.current);
    else if (cancelled.current) opener.current?.focus();
  }, [asking]);

  if (!asking) return <button ref={opener} type="button" className="button" onClick={() => setAsking(true)}>{t.outdated.withdraw}</button>;
  return (
    <div className="radm-confirm">
      <p className="notice notice-warn" id={id} ref={text} tabIndex={-1}>{warning}</p>
      <div className="radm-actions">
        <button type="button" className="button button-primary" disabled={busy} aria-describedby={id} onClick={onConfirm}>{t.grants.revokeConfirm}</button>
        <button type="button" className="button" disabled={busy} aria-describedby={id} onClick={() => { cancelled.current = true; setAsking(false); }}>{t.grants.cancel}</button>
      </div>
    </div>
  );
}

export function Place({ catalogue, id }: { catalogue: Catalogue; id: string }) {
  const where = catalogue.where(id);
  return (
    <>
      {catalogue.name(id)}
      {where && <span className="radm-where">{where}</span>}
    </>
  );
}

export function Facts({ rows }: { rows: Array<[string, string]> }) {
  return (
    <dl className="radm-facts">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
