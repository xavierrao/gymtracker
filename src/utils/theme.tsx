import { AccentColor } from './settings'

export type ThemeColors = {
    bg: string
    surface: string
    surfaceMuted: string
    card: string
    cardBorder: string
    text: string
    textSecondary: string
    textMuted: string
    inputBg: string
    inputBorder: string
    divider: string
    dividerSoft: string
    accent: string
    accentText: string
    accentOnFill: string
    accentSoft: string
    accentSoftText: string
    danger: string
    dangerSoft: string
}

export const ACCENT_PALETTES: Record<AccentColor, {
    name: string
    light: { accent: string; accentText: string; accentOnFill: string; accentSoft: string; accentSoftText: string }
    dark: { accent: string; accentText: string; accentOnFill: string; accentSoft: string; accentSoftText: string }
}> = {
    amber: {
        name: 'Amber',
        light: { accent: '#d97706', accentText: '#b45309', accentOnFill: '#ffffff', accentSoft: '#fef3c7', accentSoftText: '#92400e' },
        dark: { accent: '#f59e0b', accentText: '#fbbf24', accentOnFill: '#000000', accentSoft: '#2e210d', accentSoftText: '#fef3c7' },
    },
    emerald: {
        name: 'Emerald',
        light: { accent: '#059669', accentText: '#047857', accentOnFill: '#ffffff', accentSoft: '#d1fae5', accentSoftText: '#065f46' },
        dark: { accent: '#10b981', accentText: '#34d399', accentOnFill: '#000000', accentSoft: '#062d21', accentSoftText: '#d1fae5' },
    },
    cobalt: {
        name: 'Cobalt',
        light: { accent: '#2563eb', accentText: '#1d4ed8', accentOnFill: '#ffffff', accentSoft: '#dbeafe', accentSoftText: '#1e40af' },
        dark: { accent: '#3b82f6', accentText: '#60a5fa', accentOnFill: '#000000', accentSoft: '#102a45', accentSoftText: '#dbeafe' },
    },
    rose: {
        name: 'Rose',
        light: { accent: '#e11d48', accentText: '#be123c', accentOnFill: '#ffffff', accentSoft: '#ffe4e6', accentSoftText: '#9f1239' },
        dark: { accent: '#f43f5e', accentText: '#fb7185', accentOnFill: '#000000', accentSoft: '#3a131a', accentSoftText: '#ffe4e6' },
    },
    violet: {
        name: 'Violet',
        light: { accent: '#7c3aed', accentText: '#6d28d9', accentOnFill: '#ffffff', accentSoft: '#ede9fe', accentSoftText: '#5b21b6' },
        dark: { accent: '#8b5cf6', accentText: '#a78bfa', accentOnFill: '#000000', accentSoft: '#25173e', accentSoftText: '#ede9fe' },
    },
}

export function getColors(mode: 'light' | 'dark', accent: AccentColor = 'amber'): ThemeColors {
    const isDark = mode === 'dark'
    const accentTheme = ACCENT_PALETTES[accent][isDark ? 'dark' : 'light']

    const base = isDark ? {
        bg: '#09090b',
        surface: '#18181b',
        surfaceMuted: '#27272a',
        card: '#18181b',
        cardBorder: '#27272a',
        text: '#f4f4f5',
        textSecondary: '#a1a1aa',
        textMuted: '#71717a',
        inputBg: '#18181b',
        inputBorder: '#27272a',
        divider: '#27272a',
        dividerSoft: '#1f1f23',
        danger: '#ef4444',
        dangerSoft: '#3b1212',
    } : {
        bg: '#ffffff',
        surface: '#f4f4f5',
        surfaceMuted: '#e4e4e7',
        card: '#ffffff',
        cardBorder: '#e4e4e7',
        text: '#09090b',
        textSecondary: '#71717a',
        textMuted: '#a1a1aa',
        inputBg: '#f4f4f5',
        inputBorder: '#e4e4e7',
        divider: '#e4e4e7',
        dividerSoft: '#f4f4f5',
        danger: '#dc2626',
        dangerSoft: '#fef2f2',
    }

    return {
        ...base,
        ...accentTheme,
    }
}