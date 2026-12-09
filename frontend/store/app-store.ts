import { create } from "zustand";
import { persist } from "zustand/middleware";

type Theme = "dark" | "light";

type AppState = {
  userEmail: string;
  theme: Theme;
  setUserEmail: (email: string) => void;
  toggleTheme: () => void;
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      userEmail: "",
      theme: "dark",
      setUserEmail: (userEmail) => set({ userEmail }),
      toggleTheme: () =>
        set((state) => ({ theme: state.theme === "light" ? "dark" : "light" })),
    }),
    {
      name: "dequus-theme",
      partialize: (state) => ({ theme: state.theme }),
      skipHydration: true,
    }
  )
);
