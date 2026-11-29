import { ImageResponse } from "next/og";
import { ACTIVE_DIRECTION, getDirection } from "@/design/tokens";

export const alt = "AlpiSafe : carte des Alpes en 2D et 3D";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return [{ lang: "fr" }];
}

export default function OpenGraphImage() {
  const p = getDirection(ACTIVE_DIRECTION).light;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 90, background: p.bg, color: p.ink }}>
        <div style={{ fontSize: 40, color: p.accent, marginBottom: 24 }}>AlpiSafe</div>
        <div style={{ fontSize: 78, fontWeight: 700, lineHeight: 1.05 }}>La carte des Alpes en 2D et 3D</div>
        <div style={{ fontSize: 36, marginTop: 28, color: p.inkMuted }}>Trace GPX et profil altimétrique synchronisés</div>
      </div>
    ),
    size,
  );
}
