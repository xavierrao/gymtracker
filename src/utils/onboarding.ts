import AsyncStorage from '@react-native-async-storage/async-storage'

const KEY = 'onboarding:completed'

export async function hasCompletedOnboarding(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(KEY)
  return raw === 'true'
}

// Called when the user finishes (or skips) the walkthrough on first launch.
// Not called when replaying from Settings — replaying shouldn't affect
// whether the app auto-redirects new sessions to onboarding.
export async function markOnboardingCompleted(): Promise<void> {
  await AsyncStorage.setItem(KEY, 'true')
}