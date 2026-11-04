import React from 'react'
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, KeyboardAvoidingView, Platform } from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { addCustomExerciseToLibrary, getLibraryVariants, type ExerciseType } from '@/db/database'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'

const MUSCLE_GROUPS = [
    'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Compound', 'Other',
]

const TYPES: { value: ExerciseType; label: string; sub: string }[] = [
    { value: 'cable', label: 'Cable / Machine / Dumbbell', sub: 'Tracks weight in lbs or kg' },
    { value: 'barbell', label: 'Barbell', sub: 'Tracks per-side weight + plates' },
    { value: 'bodyweight', label: 'Bodyweight', sub: 'Tracks reps, optional belt weight' },
]

export default function CustomExercise() {
    const router = useRouter()
    const { colors } = useTheme()
    const styles = makeStyles(colors)
    const { day } = useLocalSearchParams<{ day?: string }>()

    const [name, setName] = useState('')
    const [muscleGroup, setMuscleGroup] = useState<string | null>(null)
    const [type, setType] = useState<ExerciseType | null>(null)
    const [error, setError] = useState<string | null>(null)

    function handleSave() {
        if (!name.trim()) {
            setError('Please enter an exercise name.')
            return
        }
        if (!muscleGroup) {
            setError('Please select a muscle group.')
            return
        }
        if (!type) {
            setError('Please select an exercise type.')
            return
        }

        const parentId = addCustomExerciseToLibrary(name.trim(), muscleGroup, type)
        const variants = getLibraryVariants(parentId)

        if (variants.length === 1) {
            router.replace(
                `/configure?variantId=${variants[0].id}&variantName=${encodeURIComponent(variants[0].name)}&type=${variants[0].type}${day ? `&day=${encodeURIComponent(day)}` : ''}` as any
            )
        }
    }

    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView style={styles.container}>
                <Text style={styles.heading}>Custom exercise</Text>

                <Text style={styles.label}>Exercise name</Text>
                <TextInput
                    style={[styles.input, error && !name.trim() && styles.inputError]}
                    placeholder="e.g. Cable Kickback"
                    placeholderTextColor={colors.textMuted}
                    value={name}
                    onChangeText={val => {
                        setName(val)
                        setError(null)
                    }}
                    autoFocus
                    autoCapitalize="words"
                />

                <Text style={styles.label}>Muscle group</Text>
                <View style={styles.optionRow}>
                    {MUSCLE_GROUPS.map(g => (
                        <Pressable
                            key={g}
                            style={[styles.option, muscleGroup === g && styles.optionActive]}
                            onPress={() => {
                                setMuscleGroup(g)
                                setError(null)
                            }}
                        >
                            <Text style={[styles.optionText, muscleGroup === g && styles.optionTextActive]}>
                                {g}
                            </Text>
                        </Pressable>
                    ))}
                </View>

                <Text style={styles.label}>Type</Text>
                {TYPES.map(t => (
                    <Pressable
                        key={t.value}
                        style={[styles.typeCard, type === t.value && styles.typeCardActive]}
                        onPress={() => {
                            setType(t.value)
                            setError(null)
                        }}
                    >
                        <View style={styles.typeCardLeft}>
                            <Text style={[styles.typeCardLabel, type === t.value && styles.typeCardLabelActive]}>
                                {t.label}
                            </Text>
                            <Text style={styles.typeCardSub}>{t.sub}</Text>
                        </View>
                        <View style={[styles.radio, type === t.value && styles.radioActive]}>
                            {type === t.value && <View style={styles.radioDot} />}
                        </View>
                    </Pressable>
                ))}

                {error && (
                    <Text style={styles.error}>{error}</Text>
                )}

                <Pressable
                    style={[
                        styles.saveBtn,
                        (!name.trim() || !muscleGroup || !type) && styles.saveBtnDisabled,
                    ]}
                    onPress={handleSave}
                >
                    <Text style={[
                        styles.saveBtnText,
                        (!name.trim() || !muscleGroup || !type) && styles.saveBtnTextDisabled,
                    ]}>Continue to configure →</Text>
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
        heading: {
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
            marginTop: 24,
        },
        input: {
            borderWidth: 1,
            borderColor: colors.inputBorder,
            backgroundColor: colors.inputBg,
            borderRadius: 10,
            padding: 14,
            fontSize: 16,
            color: colors.text,
        },
        inputError: {
            borderColor: colors.danger,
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
        typeCard: {
            flexDirection: 'row',
            alignItems: 'center',
            padding: 14,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.cardBorder,
            backgroundColor: colors.surfaceMuted,
            marginBottom: 10,
        },
        typeCardActive: {
            borderColor: colors.accent,
            backgroundColor: colors.accentSoft,
        },
        typeCardLeft: {
            flex: 1,
        },
        typeCardLabel: {
            fontSize: 15,
            fontWeight: '500',
            color: colors.text,
        },
        typeCardLabelActive: {
            color: colors.accentText,
        },
        typeCardSub: {
            fontSize: 12,
            color: colors.textSecondary,
            marginTop: 2,
        },
        radio: {
            width: 20,
            height: 20,
            borderRadius: 10,
            borderWidth: 1.5,
            borderColor: colors.cardBorder,
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: 12,
        },
        radioActive: {
            borderColor: colors.accent,
        },
        radioDot: {
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: colors.accent,
        },
        error: {
            fontSize: 13,
            color: colors.danger,
            marginTop: 16,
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
    })
}