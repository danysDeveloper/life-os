import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import {
  Colors,
  darkColors,
  lightColors,
  habitPaletteDark,
  habitPaletteLight,
  fonts,
  fontSizes,
  spacing,
  radii,
} from './tokens';

export type ThemeMode = 'system' | 'light' | 'dark';

export type Theme = {
  dark: boolean;
  colors: Colors;
  habitPalette: readonly string[];
  fonts: typeof fonts;
  fontSizes: typeof fontSizes;
  spacing: typeof spacing;
  radii: typeof radii;
};

const darkTheme: Theme = {
  dark: true,
  colors: darkColors,
  habitPalette: habitPaletteDark,
  fonts,
  fontSizes,
  spacing,
  radii,
};

const lightTheme: Theme = {
  dark: false,
  colors: lightColors,
  habitPalette: habitPaletteLight,
  fonts,
  fontSizes,
  spacing,
  radii,
};

type ThemeContextValue = { theme: Theme };

const ThemeContext = createContext<ThemeContextValue>({ theme: darkTheme });

export function ThemeProvider({
  mode,
  children,
}: {
  mode: ThemeMode;
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme();
  const theme = useMemo(() => {
    const resolved = mode === 'system' ? systemScheme : mode;
    return resolved === 'light' ? lightTheme : darkTheme;
  }, [mode, systemScheme]);

  return <ThemeContext.Provider value={{ theme }}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext).theme;
}
