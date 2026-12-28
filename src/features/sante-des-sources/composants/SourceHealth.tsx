"use client";

import { useEffect, useRef, useState } from "react";
import type { BrowserId, HealthReport } from "@/features/sante-des-sources/logique/sources";

type Props = {
  labels: { button: string; loading: string; failed: string };
  browserEnabled: Record<BrowserId, boolean>;
};

type Loaded = { report: HealthReport; view: typeof import("./SourceHealthReport") };

/** Le bouton seul : la liste et ses textes ne sont chargés qu'au premier test. */
export function SourceHealth({ labels, browserEnabled }: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [phase, setPhase] = useState<"idle" | "loading" | "failed">("idle");
  const summary = useRef<HTMLParagraphElement>(null);

  useEffect(() => { if (loaded) summary.current?.focus(); }, [loaded]);

  const test = async () => {
    if (phase === "loading") return;
    setPhase("loading");
    try {
      const [view, response] = await Promise.all([
        import("./SourceHealthReport"),
        fetch("/api/sources/etat", { signal: AbortSignal.timeout(20_000) }),
      ]);
      if (!response.ok) throw new Error(String(response.status));
      setLoaded({ view, report: (await response.json()) as HealthReport });
      setPhase("idle");
    } catch {
      setLoaded(null);
      setPhase("failed");
    }
  };

  return (
    <div className="source-health">
      {/* `aria-disabled` et non `disabled` : le bouton garde le focus pendant le test. */}
      <button type="button" className="button" aria-disabled={phase === "loading"} onClick={test}>{labels.button}</button>
      <p ref={summary} role="status" tabIndex={-1} className={phase === "failed" ? "notice-warn" : undefined}>
        {phase === "loading" ? labels.loading : phase === "failed" ? labels.failed : loaded && loaded.view.summaryOf(loaded.report)}
      </p>
      {loaded && <loaded.view.default report={loaded.report} browserEnabled={browserEnabled} />}
    </div>
  );
}
