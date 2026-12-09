"use client";

import { useEffect } from "react";
import { useAppStore } from "@/store/app-store";

export function ThemeSync() {
  const theme = useAppStore((state) => state.theme);

  useEffect(() => {
    useAppStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  return null;
}
