"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { RefugesWords } from "@/shared/i18n/refuges/fr";
import type { RefugeLocale } from "@/shared/i18n/refuges/locales";
import { refugesTexts } from "@/shared/i18n/refuges/texts";

const Texts = createContext<ReturnType<typeof refugesTexts> | null>(null);

/** Les mots viennent de la page : le navigateur ne reçoit que sa langue. */
export function TextsProvider({ words, locale, children }: { words: RefugesWords; locale: RefugeLocale; children?: ReactNode }) {
  const texts = useMemo(() => refugesTexts(words, locale), [words, locale]);
  return <Texts value={texts}>{children}</Texts>;
}

export function useTexts() {
  const texts = useContext(Texts);
  if (!texts) throw new Error("useTexts sans TextsProvider");
  return texts;
}
