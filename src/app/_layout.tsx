import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import {
  Newsreader_400Regular,
  Newsreader_400Regular_Italic,
  Newsreader_500Medium,
  Newsreader_600SemiBold,
} from '@expo-google-fonts/newsreader';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { getDb } from '../db/client';
import { listHabits } from '../db/repos';
import { useSettings } from '../store/settings';
import { syncHabitReminders } from '../features/habits/notifications';
import { syncTaskNotifications } from '../features/tasks/taskNotifications';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import { darkColors } from '../theme/tokens';

function Shell() {
  const theme = useTheme();
  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}

function BootScreen({ error }: { error?: string }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: darkColors.bg,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        padding: 32,
      }}
    >
      <Text style={{ fontFamily: 'Newsreader_400Regular', fontSize: 26, color: darkColors.text }}>
        Life OS
      </Text>
      {error ? (
        <Text
          style={{
            fontFamily: 'Inter_400Regular',
            fontSize: 13,
            color: darkColors.danger,
            textAlign: 'center',
          }}
        >
          {error}
        </Text>
      ) : (
        <ActivityIndicator color={darkColors.accent} />
      )}
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Newsreader_400Regular,
    Newsreader_400Regular_Italic,
    Newsreader_500Medium,
    Newsreader_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [dbReady, setDbReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const themeMode = useSettings((s) => s.themeMode);

  useEffect(() => {
    (async () => {
      try {
        await getDb();
        await useSettings.getState().load();
        setDbReady(true);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        setBootError(`No se pudo iniciar la base de datos: ${msg}`);
      }
    })();
  }, []);

  useEffect(() => {
    if (!dbReady) return;
    (async () => {
      try {
        await syncHabitReminders(await listHabits());
        await syncTaskNotifications();
      } catch {
        // Los recordatorios son best-effort; nunca bloquean el arranque.
      }
    })();
  }, [dbReady]);

  if (!fontsLoaded || !dbReady) return <BootScreen error={bootError ?? undefined} />;

  return (
    <SafeAreaProvider>
      <ThemeProvider mode={themeMode}>
        <Shell />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
