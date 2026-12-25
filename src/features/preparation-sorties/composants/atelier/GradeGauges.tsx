import { shadeOf, type Gauge } from "@/features/preparation-sorties/logique/sortie/scales";

/** Code B : des crans d'un seul bleu pour la place du degré, toujours doublés de cette place écrite. */
export function GradeGauges({ gauges }: { gauges: Gauge[] }) {
  return (
    <>
      {gauges.map(({ at, of, label }) => (
        <span className="gauge" key={label}>
          <span className="steps" aria-hidden="true">
            {Array.from({ length: of }, (_, i) => {
              const on = at !== null && i < at;
              return <i key={i} data-on={on || undefined} style={on ? { background: `var(--as-grade-${shadeOf(at, of)})`, borderColor: "transparent" } : undefined} />;
            })}
          </span>
          <span>{label}</span>
        </span>
      ))}
    </>
  );
}
