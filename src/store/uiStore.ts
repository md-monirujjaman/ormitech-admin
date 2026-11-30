import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'light' | 'dark' | 'system';
/** The colour family. Red is the original OrmiTech look; blue is the second. Light/dark is `theme`, independent of this. */
export type Accent = 'red' | 'blue';

interface UIState {
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  theme: Theme;
  accent: Accent;
  /** Sidebar sections the administrator folded; the section holding the current page stays open regardless. */
  collapsedSections: string[];
  toggleSidebarCollapsed: () => void;
  setMobileSidebarOpen: (open: boolean) => void;
  setTheme: (theme: Theme) => void;
  setAccent: (accent: Accent) => void;
  toggleSection: (label: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      theme: 'system',
      accent: 'red',
      collapsedSections: [],
      toggleSidebarCollapsed: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
      toggleSection: (label) => set((state) => ({ collapsedSections: state.collapsedSections.includes(label) ? state.collapsedSections.filter((item) => item !== label) : [...state.collapsedSections, label] })),
    }),
    {
      name: 'ormitech-admin-ui',
      partialize: (state) => ({ sidebarCollapsed: state.sidebarCollapsed, theme: state.theme, accent: state.accent, collapsedSections: state.collapsedSections }),
    },
  ),
);
