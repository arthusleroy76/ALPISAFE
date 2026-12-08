"use client";

import { STEPS, type StepId } from "@/domain/outing/steps";

/** Où la personne en est dans la préparation. Le nombre compte ce qui n'est pas renseigné, rien de plus. */
export function StepBar({ step, gaps, onStep }: { step: StepId; gaps: Record<StepId, string[]>; onStep: (step: StepId) => void }) {
  return (
    <nav aria-label="Étapes de la préparation" className="stepbar">
      <ol>
        {STEPS.map((item, index) => {
          const open = gaps[item.id].length;
          return (
            <li key={item.id}>
              <button type="button" className="step" aria-current={step === item.id ? "step" : undefined} onClick={() => onStep(item.id)}>
                <span className="step-num" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span className="step-label">{item.label}</span>
                {open > 0 && <span className="sr-only">, {open} à renseigner</span>}
                {open > 0 && <span className="step-open" aria-hidden="true">{open}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
