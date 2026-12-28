import { afterEach, describe, expect, it, vi } from "vitest";
import { shareOrDownload } from "@/shared/stockage/files";

const file = new File(["{}"], "a.json", { type: "application/json" });
const failure = (name: string) => Object.assign(new Error(name), { name });

function browser(share: () => Promise<void>, canShare = true) {
  const clicked = vi.fn();
  vi.stubGlobal("navigator", { canShare: () => canShare, share });
  vi.stubGlobal("document", { createElement: () => ({ click: clicked, remove: () => {} }), body: { append: () => {} } });
  return clicked;
}

afterEach(() => vi.unstubAllGlobals());

describe("partager, sinon télécharger", () => {
  it("télécharge quand le partage annoncé échoue", async () => {
    const clicked = browser(() => Promise.reject(failure("NotAllowedError")));
    expect(await shareOrDownload(file, "a")).toBe("downloaded");
    expect(clicked).toHaveBeenCalledOnce();
  });
  it("ne télécharge rien quand la personne ferme le menu", async () => {
    const clicked = browser(() => Promise.reject(failure("AbortError")));
    expect(await shareOrDownload(file, "a")).toBe("cancelled");
    expect(clicked).not.toHaveBeenCalled();
  });
  it("partage quand l'appareil le fait, télécharge quand il ne sait pas", async () => {
    let clicked = browser(() => Promise.resolve());
    expect(await shareOrDownload(file, "a")).toBe("shared");
    expect(clicked).not.toHaveBeenCalled();
    clicked = browser(() => Promise.resolve(), false);
    expect(await shareOrDownload(file, "a")).toBe("downloaded");
    expect(clicked).toHaveBeenCalledOnce();
  });
});
