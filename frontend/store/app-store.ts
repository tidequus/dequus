import { create } from "zustand";
import { persist } from "zustand/middleware";

type Theme = "dark" | "light";

type AppState = {
  userEmail: string;
  /** Supabase 로그인 토큰. 관리자 API 호출에만 쓰고 저장소에는 남기지 않는다(메모리 전용). */
  accessToken: string;
  theme: Theme;
  setUserEmail: (email: string) => void;
  setAccessToken: (token: string) => void;
  toggleTheme: () => void;
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      userEmail: "",
      accessToken: "",
      theme: "dark",
      setUserEmail: (userEmail) => set({ userEmail }),
      setAccessToken: (accessToken) => set({ accessToken }),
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
