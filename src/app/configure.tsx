import React from 'react'
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, KeyboardAvoidingView, Platform } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState, useEffect } from 'react'
import { addExercise, getDays, getSharedWeights, type ExerciseType, type SetScheme } from '@/db/database'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'

const SCHEMES: SetScheme[] = ['straight', 'pyramid', 'reverse_pyramid']

const SCHEME_LABELS: Record<SetScheme, string> = {
    straight: 'Straight sets',
    pyramid: 'Pyramid',
    reverse_pyramid: 'Reverse pyramid',
}

const MIN_SETS = 1
const MAX_SETS = 10

export default function Configure() {
    const { variantName, type, day } = useLocalSearchParams<{
        variantId: string
        variantName: string
        type: ExerciseType
        day?: string
    }>()
    const router = useRouter()
    const { colors } = useTheme()
    const styles = makeStyles(colors)

    const [days, setDays] = useState<string[]>([])
    const [selectedDay, setSelectedDay] = useState<string | null>(null)
    const [dayPickerOpen, setDayPickerOpen] = useState(!day)
    const [sets, setSets] = useState(2)
    const [weights, setWeights] = useState<string[]>(['', ''])
    const [scheme, setScheme] = useState<SetScheme>('straight')

    const [restSecs, setRestSecs] = useState(120)

    // If this exercise already exists under another day, its weight is
    // shared across days — so a new day-copy should start at the real
    // current working weight instead of blank/0.
    const [sharedWeights, setSharedWeights] = useState<number[] | null>(null)

    useEffect(() => {
        const d = getDays()
        setDays(d)
        if (day && d.includes(day)) {
            setSelectedDay(day)
        } else if (d.length > 0) {
            setSelectedDay(d[0])
            setDayPickerOpen(true)
        }

        const shared = getSharedWeights(variantName)
        if (shared && shared.length > 0) {
            setSharedWeights(shared)
            setWeights(prev => prev.map((_, i) => (shared[i] ?? shared[shared.length - 1]).toString()))
        }
    }, [])

    function handleSetsChange(n: number) {
        const clamped = Math.min(MAX_SETS, Math.max(MIN_SETS, n))
        setSets(clamped)
        setWeights(prev => {
            const next = [...prev]
            while (next.length < clamped) {
                const fallback = sharedWeights
                    ? (sharedWeights[next.length] ?? sharedWeights[sharedWeights.length - 1]).toString()
                    : ''
                next.push(fallback)
            }
            return next.slice(0, clamped)
        })
    }

    function handleSave() {
        if (!selectedDay) return
        const parsedWeights = weights.map(w => parseFloat(w) || 0)
        addExercise(variantName, selectedDay, sets, parsedWeights, type, scheme, restSecs)
        router.dismiss(3)
    }

    if (days.length === 0) {
        return (
            <View style={styles.noDays}>
                <Text style={styles.noDaysText}>
                    You need to add a training day before adding exercises.
                </Text>
                <Pressable style={styles.backBtn} onPress={() => router.dismiss(2)}>
                    <Text style={styles.backBtnText}>Go back and add a day first</Text>
                </Pressable>
            </View>
        )
    }

    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView style={styles.container}>
                <Text style={styles.exerciseName}>{variantName}</Text>

                <Text style={styles.label}>Day</Text>
                {dayPickerOpen ? (
                    <View style={styles.optionRow}>
                        {days.map(day => (
                            <Pressable
                                key={day}
                                style={[styles.option, selectedDay === day && styles.optionActive]}
                                onPress={() => {
                                    setSelectedDay(day)
                                    setDayPickerOpen(false)
                                }}
                            >
                                <Text style={[styles.optionText, selectedDay === day && styles.optionTextActive]}>
                                    {day}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                ) : (
                    <Pressable style={styles.dayCompact} onPress={() => setDayPickerOpen(true)}>
                        <Text style={styles.dayCompactText}>Adding to {selectedDay}</Text>
                        <Text style={styles.dayCompactChange}>Change</Text>
                    </Pressable>
                )}

                <Text style={styles.label}>Sets</Text>
                <View style={styles.stepperContainer}>
                    <Pressable
                        style={[styles.stepBtn, sets <= MIN_SETS && styles.stepBtnDisabled]}
                        onPress={() => handleSetsChange(sets - 1)}
                        disabled={sets <= MIN_SETS}
                    >
                        <Text style={styles.stepBtnText}>− Set</Text>
                    </Pressable>

                    <View style={styles.timerCenter}>
                        <Text style={styles.timerDisplay}>{sets}</Text>
                        <Text style={styles.timerSublabel}>{sets === 1 ? 'set' : 'sets'}</Text>
                    </View>

                    <Pressable
                        style={[styles.stepBtn, sets >= MAX_SETS && styles.stepBtnDisabled]}
                        onPress={() => handleSetsChange(sets + 1)}
                        disabled={sets >= MAX_SETS}
                    >
                        <Text style={styles.stepBtnText}>+ Set</Text>
                    </Pressable>
                </View>

                <Text style={styles.label}>Scheme</Text>
                <View style={styles.optionRow}>
                    {SCHEMES.map(s => (
                        <Pressable
                            key={s}
                            style={[styles.option, scheme === s && styles.optionActive]}
                            onPress={() => setScheme(s)}
                        >
                            <Text style={[styles.optionText, scheme === s && styles.optionTextActive]}>
                                {SCHEME_LABELS[s]}
                            </Text>
                        </Pressable>
                    ))}
                </View>

                <Text style={styles.label}>
                    Starting weights {type === 'barbell' ? '(lbs per side)' : '(lbs)'}
                </Text>
                {sharedWeights && (
                    <Text style={styles.sharedWeightHint}>
                        Pre-filled from your current {variantName} weight on other days.
                    </Text>
                )}
                {weights.map((w, i) => (
                    <View key={i} style={styles.weightRow}>
                        <Text style={styles.setNumLabel}>Set {i + 1}</Text>
                        <TextInput
                            style={styles.weightInput}
                            value={w}
                            onChangeText={val => {
                                const next = [...weights]
                                next[i] = val
                                setWeights(next)
                            }}
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor={colors.textMuted}
                        />
                        <Text style={styles.weightUnit}>
                            {type === 'barbell' ? 'lbs/side' : 'lbs'}
                        </Text>
                    </View>
                ))}

                <Text style={styles.label}>Rest timer</Text>
                <View style={styles.stepperContainer}>
                    <Pressable
                        style={styles.stepBtn}
                        onPress={() => setRestSecs(s => Math.max(15, s - 15))}
                    >
                        <Text style={styles.stepBtnText}>- 15s</Text>
                    </Pressable>

                    <View style={styles.timerCenter}>
                        <Text style={styles.timerDisplay}>
                            {Math.floor(restSecs / 60)}:{restSecs % 60 < 10 ? '0' : ''}{restSecs % 60}
                        </Text>
                        <Text style={styles.timerSublabel}>
                            {restSecs < 60 ? 'seconds' : 'minutes'}
                        </Text>
                    </View>

                    <Pressable
                        style={styles.stepBtn}
                        onPress={() => setRestSecs(s => Math.min(600, s + 15))}
                    >
                        <Text style={styles.stepBtnText}>+ 15s</Text>
                    </Pressable>
                </View>

                <View style={styles.restRow}>
                    {[60, 120, 180, 240, 300].map(s => (
                        <Pressable
                            key={s}
                            style={[styles.restBtn, restSecs === s && styles.restBtnActive]}
                            onPress={() => setRestSecs(s)}
                        >
                            <Text style={[styles.restBtnText, restSecs === s && styles.restBtnTextActive]}>
                                {s < 60 ? `${s}s` : `${s / 60}m`}
                            </Text>
                        </Pressable>
                    ))}
                </View>

                <Pressable
                    style={[styles.saveBtn, !selectedDay && styles.saveBtnDisabled]}
                    onPress={handleSave}
                    disabled={!selectedDay}
                >
                    <Text style={[styles.saveBtnText, !selectedDay && styles.saveBtnTextDisabled]}>Add to program</Text>
                </Pressable>
            </ScrollView>
        </KeyboardAvoidingView>
    )
}

function makeStyles(colors: ThemeColors) {
    return StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.bg,
            padding: 20,
        },
        noDays: {
            flex: 1,
            backgroundColor: colors.bg,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 32,
        },
        noDaysText: {
            fontSize: 15,
            color: colors.textSecondary,
            textAlign: 'center',
            marginBottom: 20,
            lineHeight: 22,
        },
        backBtn: {
            padding: 14,
            borderRadius: 10,
            backgroundColor: colors.accent,
        },
        backBtnText: {
            color: colors.accentOnFill,
            fontWeight: '500',
        },
        exerciseName: {
            fontSize: 22,
            fontWeight: '500',
            color: colors.text,
            marginBottom: 28,
        },
        label: {
            fontSize: 11,
            color: colors.textMuted,
            textTransform: 'uppercase',
            letterSpacing: 0.6,
            marginBottom: 10,
            marginTop: 20,
        },
        optionRow: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
        },
        dayCompact: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: colors.accentSoft,
            borderRadius: 10,
            paddingVertical: 12,
            paddingHorizontal: 14,
        },
        dayCompactText: {
            fontSize: 14,
            fontWeight: '500',
            color: colors.accentText,
        },
        dayCompactChange: {
            fontSize: 13,
            color: colors.accentText,
            textDecorationLine: 'underline',
        },
        option: {
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 20,
            backgroundColor: colors.surfaceMuted,
            borderWidth: 1,
            borderColor: 'transparent',
        },
        optionActive: {
            backgroundColor: colors.accent,
            borderColor: colors.accent,
        },
        optionText: {
            fontSize: 13,
            color: colors.accentSoftText,
        },
        optionTextActive: {
            color: colors.accentOnFill,
            fontWeight: '500',
        },
        sharedWeightHint: {
            fontSize: 12,
            color: colors.textSecondary,
            marginTop: -4,
            marginBottom: 10,
        },
        weightRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            marginBottom: 10,
        },
        setNumLabel: {
            fontSize: 13,
            color: colors.textSecondary,
            width: 40,
        },
        weightInput: {
            flex: 1,
            borderWidth: 1,
            borderColor: colors.inputBorder,
            backgroundColor: colors.inputBg,
            borderRadius: 10,
            padding: 12,
            fontSize: 16,
            color: colors.text,
            fontFamily: 'monospace',
        },
        weightUnit: {
            fontSize: 13,
            color: colors.textSecondary,
            width: 52,
        },
        saveBtn: {
            backgroundColor: colors.accent,
            padding: 16,
            borderRadius: 12,
            alignItems: 'center',
            marginTop: 32,
            marginBottom: 48,
        },
        saveBtnDisabled: {
            backgroundColor: colors.cardBorder,
        },
        saveBtnText: {
            color: colors.accentOnFill,
            fontSize: 16,
            fontWeight: '500',
        },
        saveBtnTextDisabled: {
            color: colors.textMuted,
        },
        restRow: {
            flexDirection: 'row',
            gap: 8,
            flexWrap: 'wrap',
        },
        restBtn: {
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 20,
            backgroundColor: colors.surfaceMuted,
            borderWidth: 1,
            borderColor: 'transparent',
        },
        restBtnActive: {
            backgroundColor: colors.accentSoft,
            borderColor: colors.accent,
        },
        restBtnText: {
            fontSize: 14,
            color: colors.accentSoftText,
        },
        restBtnTextActive: {
            color: colors.accentText,
            fontWeight: '500',
        },
        stepperContainer: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: colors.surfaceMuted,
            borderRadius: 14,
            padding: 8,
            marginBottom: 12,
        },
        stepBtn: {
            backgroundColor: colors.card,
            paddingVertical: 10,
            paddingHorizontal: 16,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.cardBorder,
        },
        stepBtnText: {
            fontSize: 14,
            fontWeight: '600',
            color: colors.text,
        },
        stepBtnDisabled: {
            opacity: 0.4,
        },
        timerCenter: {
            alignItems: 'center',
        },
        timerDisplay: {
            fontSize: 22,
            fontWeight: '700',
            color: colors.accentText,
            fontVariant: ['tabular-nums'],
        },
        timerSublabel: {
            fontSize: 11,
            color: colors.textMuted,
        },
    })
}