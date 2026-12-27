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

export type ThemeLabels = Record<ThemeChoice, string> & { change: string };

const FRENCH: ThemeLabels = { auto: "Thème automatique", light: "Thème clair", dark: "Thème sombre", change: "Changer de thème" };

export function ThemeToggle({ labels = FRENCH }: { labels?: ThemeLabels }) {
  const [choice, setChoice] = useStoredValue(THEME_KEY, parseTheme);
  useEffect(() => {
    if (choice === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = choice;
  }, [choice]);
  return (
    <button type="button" className="theme-toggle" onClick={() => setChoice(stepTheme(choice))} aria-label={`${labels[choice]}. ${labels.change}`} title={labels[choice]}>
      <Icon name={choice === "light" ? "themeLight" : choice === "dark" ? "themeDark" : "themeAuto"} />
    </button>
  );
}
