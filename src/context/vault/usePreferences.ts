// Theme preference: derives the active theme from the persisted vault
// payload, mirrors it onto the document (data-theme + theme-color meta),
// and provides set/toggle actions that write back into vaultData.
import { useCallback, useEffect } from "react";
import type { GameVaultDataPayload, ThemeMode } from "../../types/gamevault";
import type { SetVaultData } from "./types";

interface UsePreferencesOptions {
  vaultData: GameVaultDataPayload;
  setVaultData: SetVaultData;
}

export function usePreferences({ vaultData, setVaultData }: UsePreferencesOptions) {
  const theme = vaultData.preferences.theme;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.content =
        theme === "playstation" ? "#050814" : theme === "dark" ? "#151614" : "#f4f4f0";
    }
  }, [theme]);

  const setTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setVaultData((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, theme: nextTheme },
      }));
    },
    [setVaultData]
  );

  const toggleTheme = useCallback(() => {
    const order: ThemeMode[] = ["playstation", "dark", "light"];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  }, [theme, setTheme]);

  return { theme, setTheme, toggleTheme };
}
