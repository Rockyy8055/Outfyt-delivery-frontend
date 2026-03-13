import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { themes, ThemeMode, Theme } from '../constants/theme';

const STORAGE_KEY = 'outfyt:ui_theme';

interface ThemeState {
  initialized: boolean;
  mode: ThemeMode;
  theme: Theme;
  initialize: () => Promise<void>;
  setMode: (mode: ThemeMode) => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  initialized: false,
  mode: 'dark',
  theme: themes.dark,
  initialize: async () => {
    if (get().initialized) return;
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') {
        set({ mode: stored, theme: themes[stored] });
      }
    } finally {
      set({ initialized: true });
    }
  },
  setMode: async (mode: ThemeMode) => {
    const nextTheme = themes[mode];
    set({ mode, theme: nextTheme });
    await AsyncStorage.setItem(STORAGE_KEY, mode);
  },
}));

export const useAppTheme = () => useThemeStore((state) => ({ theme: state.theme, mode: state.mode }));
