import { useRef, useState } from "react";
import { askedPoint, webcamsNear, type NearWebcam, type WebcamPoint } from "@/features/webcams/logique/webcams";
import { fetchWebcams } from "@/features/webcams/donnees/webcams";

/** `from` : le centre demandé, tel que reçu, pour savoir à quel endroit la réponse affichée se rapporte. */
export type WebcamSearch =
  | { step: "idle" }
  | { step: "asking" | "busy" | "failed" | "outside"; from: WebcamPoint }
  | { step: "found"; from: WebcamPoint; point: WebcamPoint; webcams: NearWebcam[]; total: number; receivedAt: number };

/** Rien ne part sans un geste, et rien n'est gardé après la page. */
export function useWebcams() {
  const [search, setSearch] = useState<WebcamSearch>({ step: "idle" });
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef(0);

  const find = async (center: WebcamPoint) => {
    const request = (latest.current += 1);
    const point = askedPoint(center.lat, center.lng);
    if (!point) {
      setSearch({ step: "outside", from: center });
      return;
    }
    setSearch({ step: "asking", from: center });
    const answer = await fetchWebcams(point);
    if (request !== latest.current) return;
    setSearch(answer.status === "ok" ? { step: "found", from: center, point, webcams: webcamsNear(answer.webcams, point), total: answer.total, receivedAt: answer.receivedAt } : { step: answer.status, from: center });
  };

  return { search, find };
}

export type Webcams = ReturnType<typeof useWebcams>;
