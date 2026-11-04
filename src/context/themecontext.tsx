import React from 'react'
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import { useColorScheme } from 'react-native'
import {
    getThemeMode,
    setThemeMode as persistThemeMode,
    getAccentColor,
    setAccentColor as persistAccentColor,
    type ThemeMode,
    type AccentColor,
} from '@/utils/settings'
import { getColors, type ThemeColors } from '@/utils/theme'

type ThemeContextValue = {
    mode: ThemeMode
    resolvedTheme: 'light' | 'dark'
    accent: AccentColor
    colors: ThemeColors
    setMode: (mode: ThemeMode) => void
    setAccent: (accent: AccentColor) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
    const systemScheme = useColorScheme()
    const [mode, setModeState] = useState<ThemeMode>('system')
    const [accent, setAccentState] = useState<AccentColor>('amber')
    const [loaded, setLoaded] = useState(false)

    useEffect(() => {
        Promise.all([getThemeMode(), getAccentColor()]).then(([m, a]) => {
            setModeState(m)
            setAccentState(a)
            setLoaded(true)
        })
    }, [])

    const setMode = useCallback((next: ThemeMode) => {
        setModeState(next)
        persistThemeMode(next)
    }, [])

    const setAccent = useCallback((next: AccentColor) => {
        setAccentState(next)
        persistAccentColor(next)
    }, [])

    if (!loaded) return null

    const resolvedTheme: 'light' | 'dark' =
        mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode

    const colors = getColors(resolvedTheme, accent)

    return (
        <ThemeContext.Provider value={{ mode, resolvedTheme, accent, colors, setMode, setAccent }}>
            {children}
        </ThemeContext.Provider>
    )
}

export function useTheme(): ThemeContextValue {
    const ctx = useContext(ThemeContext)
    if (!ctx) throw new Error('useTheme must be used within a ThemeProvider')
    return ctx
}