/** Demande des vigilances depuis le navigateur : les contours se chargent au clic, seuls les numéros de département partent. */
import { departmentsAt, MAX_DEPARTMENTS, sampled, type Department, type LatLng } from "@/features/vigilances/logique/departments";
import type { RelayAnswer } from "@/features/vigilances/donnees/vigilance-server";

export type VigilanceResult =
  | (Extract<RelayAnswer, { status: "ok" }> & { departments: string[] })
  | { status: "outside" }
  | { status: "failed" };

const contours = async () => (await import("@/features/vigilances/donnees/departements.json")).default.departments as Department[];

export async function askVigilances(points: LatLng[], fetcher: typeof fetch = fetch, load = contours): Promise<VigilanceResult> {
  try {
    const departments = departmentsAt(sampled(points), await load());
    if (!departments.length) return { status: "outside" };
    // Une partie des départements seulement se lirait comme toute la trace.
    if (departments.length > MAX_DEPARTMENTS) return { status: "failed" };
    const response = await fetcher(`/api/vigilance/fr?dep=${departments.map(({ code }) => code).join(",")}`, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    const answer = (await response.json()) as RelayAnswer;
    if (!response.ok || answer.status !== "ok" || !Array.isArray(answer.warnings)) return { status: "failed" };
    return { ...answer, departments: departments.map(({ name }) => name) };
  } catch (error) {
    console.warn("Vigilances non lues", error);
    return { status: "failed" };
  }
}
