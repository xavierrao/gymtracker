import React from 'react'
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, KeyboardAvoidingView, Platform } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState, useEffect } from 'react'
import { getExercise, updateExercise, type SetScheme } from '@/db/database'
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

export default function EditExercise() {
    const { id } = useLocalSearchParams<{ id: string }>()
    const router = useRouter()
    const { colors } = useTheme()
    const styles = makeStyles(colors)

    const [sets, setSets] = useState(2)
    const [weights, setWeights] = useState<string[]>([])
    const [scheme, setScheme] = useState<SetScheme>('straight')
    const [restSecs, setRestSecs] = useState(120)
    const [name, setName] = useState('')
    const [type, setType] = useState('')

    useEffect(() => {
        const ex = getExercise(parseInt(id))
        if (!ex) return
        setName(ex.name)
        setType(ex.type)
        setSets(ex.sets)
        setWeights(ex.weights.map(w => w.toString()))
        setScheme(ex.scheme)
        setRestSecs(ex.rest_secs)
    }, [])

    function handleSetsChange(n: number) {
        const clamped = Math.min(MAX_SETS, Math.max(MIN_SETS, n))
        setSets(clamped)
        setWeights(prev => {
            const next = [...prev]
            while (next.length < clamped) next.push('0')
            return next.slice(0, clamped)
        })
    }

    function handleSave() {
        const parsedWeights = weights.map(w => parseFloat(w) || 0)
        updateExercise(parseInt(id), sets, parsedWeights, scheme, restSecs)
        router.back()
    }

    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView style={styles.container}>
                <Text style={styles.exerciseName}>{name}</Text>
                <Text style={styles.exerciseType}>{type}</Text>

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
                    Weights {type === 'barbell' ? '(lbs per side)' : '(lbs)'}
                </Text>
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

                <Pressable style={styles.saveBtn} onPress={handleSave}>
                    <Text style={styles.saveBtnText}>Save changes</Text>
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
        exerciseName: {
            fontSize: 22,
            fontWeight: '500',
            color: colors.text,
            marginBottom: 4,
        },
        exerciseType: {
            fontSize: 13,
            color: colors.textSecondary,
            textTransform: 'capitalize',
            marginBottom: 8,
        },
        label: {
            fontSize: 11,
            color: colors.textMuted,
            textTransform: 'uppercase',
            letterSpacing: 0.6,
            marginBottom: 10,
            marginTop: 24,
        },
        optionRow: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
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
        saveBtn: {
            backgroundColor: colors.accent,
            padding: 16,
            borderRadius: 12,
            alignItems: 'center',
            marginTop: 32,
            marginBottom: 48,
        },
        saveBtnText: {
            color: colors.accentOnFill,
            fontSize: 16,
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