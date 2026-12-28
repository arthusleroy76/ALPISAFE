import { describe, expect, it } from "vitest";
import { bubblePanel } from "@/features/carte/logique/bubble-panel";

const phone = { desktop: false, peek: false };

describe("panneau et bulle sur la carte", () => {
  it("replie un panneau ouvert, puis le rouvre", () => {
    expect(bubblePanel(false, { ...phone, open: true })).toEqual({ collapsed: true, action: "collapse" });
    expect(bubblePanel(true, { desktop: false, peek: true, open: false })).toEqual({ collapsed: false, action: "restore" });
  });

  it("ne rouvre pas un panneau que la personne a replié", () => {
    expect(bubblePanel(false, { desktop: false, peek: true, open: true })).toEqual({ collapsed: false, action: null });
    expect(bubblePanel(false, { desktop: false, peek: true, open: false })).toEqual({ collapsed: false, action: null });
  });

  it("panneau déjà rouvert par la personne : la fermeture ne fait rien", () => {
    expect(bubblePanel(true, { ...phone, open: false })).toEqual({ collapsed: false, action: null });
  });

  it("fermée en paysage, la bulle oublie qu’elle avait replié le panneau", () => {
    expect(bubblePanel(true, { desktop: true, peek: true, open: false })).toEqual({ collapsed: false, action: null });
    expect(bubblePanel(false, { desktop: true, peek: false, open: true })).toEqual({ collapsed: false, action: null });
  });
});
