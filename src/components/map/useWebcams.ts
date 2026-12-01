import { useRef, useState } from "react";
import { askedPoint, webcamsNear, type NearWebcam, type WebcamPoint } from "@/domain/webcams/webcams";
import { fetchWebcams } from "@/lib/webcams";

export type WebcamSearch =
  | { step: "idle" | "asking" | "busy" | "failed" | "outside" }
  | { step: "found"; point: WebcamPoint; webcams: NearWebcam[]; total: number; receivedAt: number };

/** Rien ne part sans un geste, et rien n'est gardé après la page. */
export function useWebcams() {
  const [search, setSearch] = useState<WebcamSearch>({ step: "idle" });
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef(0);

  const find = async (center: WebcamPoint) => {
    const request = (latest.current += 1);
    const point = askedPoint(center.lat, center.lng);
    if (!point) {
      setSearch({ step: "outside" });
      return;
    }
    setSearch({ step: "asking" });
    const answer = await fetchWebcams(point);
    if (request !== latest.current) return;
    setSearch(answer.status === "ok" ? { step: "found", point, webcams: webcamsNear(answer.webcams, point), total: answer.total, receivedAt: answer.receivedAt } : { step: answer.status });
  };

  return { search, find };
}

export type Webcams = ReturnType<typeof useWebcams>;
