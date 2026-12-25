import type { WebcamPoint, WebcamsAnswer } from "@/features/webcams/logique/webcams";

/** Demande au relais d'AlpiSafe, qui détient la clé. Rien n'est gardé : les adresses d'images expirent. */
export async function fetchWebcams(point: WebcamPoint): Promise<WebcamsAnswer> {
  try {
    const response = await fetch(`/api/webcams?${new URLSearchParams({ lat: String(point.lat), lng: String(point.lng) })}`, { signal: AbortSignal.timeout(15_000) });
    if (response.status === 429) return { status: "busy" };
    const answer = (await response.json()) as WebcamsAnswer;
    return response.ok && answer.status === "ok" && Array.isArray(answer.webcams) ? answer : { status: "failed" };
  } catch (error) {
    console.warn("Webcams indisponibles", error);
    return { status: "failed" };
  }
}
