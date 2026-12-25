"use client";

import { useEffect } from "react";
import { Icon } from "@/ui/composants/Icon";
import { useMediaQuery, useStoredValue } from "@/shared/stockage/browser-store";
import { stepTheme, type ThemeChoice } from "@/shared/stockage/preferences";
import { THEME_KEY } from "@/ui/styles/theme-script";

function parseTheme(raw: string | null): ThemeChoice {
  return raw === '"light"' ? "light" : raw === '"dark"' ? "dark" : "auto";
}

export function useEffectiveTheme(): "light" | "dark" {
  const [choice] = useStoredValue(THEME_KEY, parseTheme);
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  return choice === "auto" ? (systemDark ? "dark" : "light") : choice;
}

const LABELS: Record<ThemeChoice, string> = { auto: "automatique", light: "clair", dark: "sombre" };

export function ThemeToggle() {
  const [choice, setChoice] = useStoredValue(THEME_KEY, parseTheme);
  useEffect(() => {
    if (choice === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = choice;
  }, [choice]);
  return (
    <button type="button" className="theme-toggle" onClick={() => setChoice(stepTheme(choice))} aria-label={`Thème ${LABELS[choice]}. Changer de thème`} title={`Thème ${LABELS[choice]}`}>
      <Icon name={choice === "light" ? "themeLight" : choice === "dark" ? "themeDark" : "themeAuto"} />
    </button>
  );
}
