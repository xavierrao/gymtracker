import AsyncStorage from '@react-native-async-storage/async-storage'

export type Units = 'lbs' | 'kg'
export type ThemeMode = 'light' | 'dark' | 'system'
export type AccentColor = 'amber' | 'emerald' | 'cobalt' | 'rose' | 'violet'

const KEYS = {
    units: 'settings:units',
    themeMode: 'settings:theme_mode',
    accentColor: 'settings:accent_color',
    betweenExerciseRest: 'settings:between_exercise_rest_secs',
}

export async function getUnits(): Promise<Units> {
    const val = await AsyncStorage.getItem(KEYS.units)
    return (val as Units) ?? 'lbs'
}

export async function setUnits(units: Units): Promise<void> {
    await AsyncStorage.setItem(KEYS.units, units)
}

// Seconds of rest to run after finishing an exercise (before the next one).
// 0 means off, which is the default.
export async function getBetweenExerciseRest(): Promise<number> {
    const val = await AsyncStorage.getItem(KEYS.betweenExerciseRest)
    const n = val ? parseInt(val, 10) : 0
    return Number.isFinite(n) && n > 0 ? n : 0
}

export async function setBetweenExerciseRest(seconds: number): Promise<void> {
    await AsyncStorage.setItem(KEYS.betweenExerciseRest, String(Math.max(0, seconds)))
}

export function convertWeight(weight: number, units: Units): number {
    if (units === 'kg') {
        const kg = weight * 0.453592
        return Math.round(kg / 2.5) * 2.5
    }
    return weight
}

export function formatWeight(weight: number, units: Units): string {
    const converted = convertWeight(weight, units)
    // Rounds away binary floating-point artifacts (e.g. 181.6 - 182 producing
    // 181.60000000000002 as a raw JS number) before it ever hits the screen.
    const rounded = Math.round(converted * 10) / 10
    return `${rounded} ${units}`
}

export function localDateKey(date: Date): string {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
}

export async function getThemeMode(): Promise<ThemeMode> {
    const val = await AsyncStorage.getItem(KEYS.themeMode)
    return (val as ThemeMode) ?? 'system'
}

export async function setThemeMode(mode: ThemeMode): Promise<void> {
    await AsyncStorage.setItem(KEYS.themeMode, mode)
}

export async function getAccentColor(): Promise<AccentColor> {
    const val = await AsyncStorage.getItem(KEYS.accentColor)
    return (val as AccentColor) ?? 'amber'
}

export async function setAccentColor(accent: AccentColor): Promise<void> {
    await AsyncStorage.setItem(KEYS.accentColor, accent)
}