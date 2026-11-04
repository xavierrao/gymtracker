import React from 'react'
import { DarkTheme, DefaultTheme, ThemeProvider as NavThemeProvider } from 'expo-router'
import { Stack, useRouter, useRootNavigationState } from 'expo-router'
import { useEffect, useState } from 'react'
import * as SplashScreen from 'expo-splash-screen'
import { ThemeProvider, useTheme } from '@/context/themecontext'
import { hasCompletedOnboarding } from '@/utils/onboarding'

SplashScreen.preventAutoHideAsync()

function RootLayoutInner() {
  const { resolvedTheme, colors } = useTheme()
  const router = useRouter()
  const rootNavigationState = useRootNavigationState()

  const [onboardingChecked, setOnboardingChecked] = useState(false)
  const [needsOnboarding, setNeedsOnboarding] = useState(false)

  useEffect(() => {
    hasCompletedOnboarding().then(done => {
      setNeedsOnboarding(!done)
      setOnboardingChecked(true)
    })
  }, [])

  // Wait for both: our own AsyncStorage check, and the navigator itself
  // being mounted (rootNavigationState.key is undefined until then) —
  // replacing before the navigator exists throws.
  useEffect(() => {
    if (!rootNavigationState?.key) return
    if (!onboardingChecked) return
    if (needsOnboarding) router.replace('./onboarding')
  }, [rootNavigationState?.key, onboardingChecked, needsOnboarding])

  const navTheme = resolvedTheme === 'dark'
    ? {
      ...DarkTheme,
      colors: {
        ...DarkTheme.colors,
        background: colors.bg,
        card: colors.bg,
        text: colors.text,
        border: colors.divider,
        primary: colors.accent,
      },
    }
    : {
      ...DefaultTheme,
      colors: {
        ...DefaultTheme.colors,
        background: colors.bg,
        card: colors.bg,
        text: colors.text,
        border: colors.divider,
        primary: colors.accent,
      },
    }

  return (
    <NavThemeProvider value={navTheme}>
      <Stack
        screenOptions={{
          headerShown: true,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { color: colors.text, fontWeight: '600' },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ title: 'Home', headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="log" options={{ title: 'Log Set' }} />
        <Stack.Screen name="library" options={{ title: 'Exercise Library' }} />
        <Stack.Screen name="variants" options={{ title: 'Choose Variant' }} />
        <Stack.Screen name="configure" options={{ title: 'Configure' }} />
        <Stack.Screen name="custom-exercise" options={{ title: 'Custom Exercise' }} />
        <Stack.Screen name="edit-exercise" options={{ title: 'Edit Exercise' }} />
        <Stack.Screen name="reorder-days" options={{ title: 'Reorder Days' }} />
        <Stack.Screen name="reorder-exercises" options={{ title: 'Reorder Exercises' }} />
        <Stack.Screen name="body-weight" options={{ title: 'Body Weight' }} />
      </Stack>
    </NavThemeProvider>
  )
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootLayoutInner />
    </ThemeProvider>
  )
}