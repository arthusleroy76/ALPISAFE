import { describe, expect, it } from "vitest";
import { isSoftwareRenderer } from "@/features/accueil/logique/quality";

describe("rendu sans carte graphique", () => {
  it("reconnaît les moteurs qui dessinent avec le processeur", () => {
    for (const name of [
      "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
      "llvmpipe (LLVM 15.0.7, 256 bits)",
      "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)",
      "Apple Software Renderer",
    ]) {
      expect(isSoftwareRenderer(name), name).toBe(true);
    }
  });
  it("laisse la qualité entière aux vraies puces", () => {
    for (const name of [
      "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)",
      "Adreno (TM) 730",
      "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)",
      "",
    ]) {
      expect(isSoftwareRenderer(name), name).toBe(false);
    }
  });
});
