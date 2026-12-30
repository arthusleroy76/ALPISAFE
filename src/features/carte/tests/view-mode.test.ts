import { describe, expect, it } from "vitest";
import { initialViewState, setTerrainStatus, startPitch, switchMode } from "@/features/carte/logique/view-mode";

describe("switchMode", () => {
  it("passe en 3D avec une inclinaison par défaut en gardant le cap", () => {
    const result = switchMode(initialViewState(), "3d", { pitch: 0, bearing: 15 });
    expect(result.state.mode).toBe("3d");
    expect(result.camera).toEqual({ pitch: 62, bearing: 15 });
    expect(result.terrain).toBe(true);
  });
  it("revient à plat, nord en haut, et retrouve ensuite l'orientation 3D", () => {
    const in3d = switchMode(initialViewState(), "3d", { pitch: 0, bearing: 0 }).state;
    const flat = switchMode(in3d, "2d", { pitch: 48, bearing: -130 });
    expect(flat.camera).toEqual({ pitch: 0, bearing: 0 });
    expect(flat.terrain).toBe(false);
    expect(switchMode(flat.state, "3d", { pitch: 0, bearing: 0 }).camera).toEqual({ pitch: 48, bearing: -130 });
  });
  it("ne change rien quand le mode est déjà actif", () => {
    const state = initialViewState();
    const result = switchMode(state, "2d", { pitch: 0, bearing: 20 });
    expect(result.state).toBe(state);
    expect(result.camera).toEqual({ pitch: 0, bearing: 20 });
  });
  it("reste en 2D quand le relief est indisponible", () => {
    const broken = setTerrainStatus(initialViewState(), "unavailable").state;
    const result = switchMode(broken, "3d", { pitch: 0, bearing: 0 });
    expect(result.state.mode).toBe("2d");
    expect(result.terrain).toBe(false);
  });
  it("replie en 2D si le relief tombe pendant la 3D, puis le permet à nouveau", () => {
    const in3d = switchMode(initialViewState(), "3d", { pitch: 0, bearing: 0 }).state;
    const down = setTerrainStatus(in3d, "unavailable", { pitch: 55, bearing: 10 });
    expect(down.state.mode).toBe("2d");
    expect(down.camera).toEqual({ pitch: 0, bearing: 0 });
    const up = setTerrainStatus(down.state, "ok");
    expect(switchMode(up.state, "3d", { pitch: 0, bearing: 0 }).camera).toEqual({ pitch: 55, bearing: 10 });
  });
});

describe("startPitch", () => {
  it("reste à plat sans relief, même si une inclinaison a été gardée", () => {
    expect(startPitch(false, 62)).toBe(0);
  });
  it("reprend l'inclinaison gardée en 3D, sinon celle par défaut", () => {
    expect(startPitch(true, 40)).toBe(40);
    expect(startPitch(true, undefined)).toBe(62);
  });
});
