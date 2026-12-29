/**
 * Ce que « Relire » dit du matériel : des nombres sans prénom, et rien quand il n'y a rien à compter. Une checklist
 * toute cochée ne vaut pas validation : aucune phrase ne le dit.
 */
import { calledBy } from "@/features/preparation-sorties/logique/groupe/gaps";
import { frPorteursRelire as t } from "@/shared/i18n/fr-porteurs-relire";
import type { SavedOuting } from "./saved";

export function kitReview(outing: SavedOuting): string | null {
  const { checklist } = outing;
  const { participants, checks } = outing.details;
  const open = checklist.filter((item) => !item.done).length;
  const unheld = checklist.some((item) => item.holders) ? checklist.filter((item) => !item.holders).length : 0;
  const { ski, steep } = participants.length ? calledBy(outing) : { ski: false, steep: false };
  const undeclared = ski || steep ? participants.filter((name) => checks[name]?.dva !== "declare").length : 0;
  const text = [open > 0 && t.open(open), unheld > 0 && t.unheld(unheld), undeclared > 0 && t.dva(undeclared, participants.length)];
  return text.filter(Boolean).join(" ") || null;
}
