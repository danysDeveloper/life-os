import React from 'react';
import { Tabs } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';

export default function TabsLayout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { colors, fonts, fontSizes } = theme;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.hairline,
          borderTopWidth: 1,
          height: 72 + insets.bottom,
          paddingTop: 10,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.body.medium,
          fontSize: fontSizes.caption,
          letterSpacing: 0.4,
        },
        tabBarItemStyle: { paddingVertical: 2 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hoy',
          tabBarIcon: ({ color, size }) => <Feather name="check-square" size={size - 2} color={String(color ?? colors.accent)} />,
        }}
      />
      <Tabs.Screen
        name="habits"
        options={{
          title: 'Hábitos',
          tabBarIcon: ({ color, size }) => <Feather name="sunrise" size={size - 2} color={String(color ?? colors.accent)} />,
        }}
      />
      <Tabs.Screen
        name="focus"
        options={{
          title: 'Enfoque',
          tabBarIcon: ({ color, size }) => <Feather name="target" size={size - 2} color={String(color ?? colors.accent)} />,
        }}
      />
      <Tabs.Screen
        name="finance"
        options={{
          title: 'Dinero',
          tabBarIcon: ({ color, size }) => <Feather name="credit-card" size={size - 2} color={String(color ?? colors.accent)} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ color, size }) => <Feather name="sliders" size={size - 2} color={String(color ?? colors.accent)} />,
        }}
      />
    </Tabs>
  );
}
