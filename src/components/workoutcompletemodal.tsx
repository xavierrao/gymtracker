import React, { useRef } from 'react'
import { Modal, View, Text, StyleSheet, Pressable } from 'react-native'
import ViewShot from 'react-native-view-shot'
import * as Sharing from 'expo-sharing'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'

export interface ExerciseSummary {
    name: string
    sets: number
    weight?: string | number
}

export interface WorkoutCompleteModalProps {
    visible: boolean
    day: string
    exercises: ExerciseSummary[]
    duration?: string
    totalVolume?: string
    onDone: () => void
}

export function WorkoutCompleteModal({
    visible,
    day,
    exercises,
    duration = '0m',
    totalVolume = '0 lbs',
    onDone,
}: WorkoutCompleteModalProps) {
    const { colors } = useTheme()
    const styles = makeStyles(colors)
    
    // Ref for ViewShot to capture the card view
    const viewShotRef = useRef<any>(null)

    const totalSets = exercises.reduce((acc, curr) => acc + (curr.sets || 0), 0)

    async function handleShare() {
        try {
            if (!viewShotRef.current?.capture) return

            // 1. Capture the view as a image file
            const uri = await viewShotRef.current.capture()

            // 2. Check if sharing is available on the device
            const isAvailable = await Sharing.isAvailableAsync()
            if (!isAvailable) {
                alert('Sharing is not supported on this device')
                return
            }

            // 3. Share the captured image URI
            await Sharing.shareAsync(uri, {
                mimeType: 'image/png',
                dialogTitle: 'Share Workout Summary',
            })
        } catch (error) {
            console.error('Error sharing workout image:', error)
        }
    }

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onDone}
        >
            <View style={styles.overlay}>
                {/* ViewShot wraps the visual card so buttons are excluded if desired */}
                <ViewShot
                    ref={viewShotRef}
                    options={{ format: 'png', quality: 0.9 }}
                    style={styles.container}
                >
                    {/* Header Icon */}
                    <View style={styles.iconWrapper}>
                        <Ionicons name="trophy-outline" size={36} color={colors.accent} />
                    </View>

                    <Text style={styles.title}>Workout Complete!</Text>
                    <Text style={styles.subtitle}>{day}</Text>

                    {/* Stats Grid */}
                    <View style={styles.statsGrid}>
                        <View style={styles.statBox}>
                            <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
                            <Text style={styles.statValue}>{duration}</Text>
                            <Text style={styles.statLabel}>Duration</Text>
                        </View>

                        <View style={styles.statBox}>
                            <Ionicons name="layers-outline" size={18} color={colors.textSecondary} />
                            <Text style={styles.statValue}>{totalSets}</Text>
                            <Text style={styles.statLabel}>Total Sets</Text>
                        </View>

                        <View style={styles.statBox}>
                            <Ionicons name="barbell-outline" size={18} color={colors.textSecondary} />
                            <Text style={styles.statValue}>{exercises.length}</Text>
                            <Text style={styles.statLabel}>Exercises</Text>
                        </View>
                    </View>

                    {/* Exercise Breakdown */}
                    <View style={styles.exerciseList}>
                        {exercises.slice(0, 4).map((item, index) => (
                            <View key={index} style={styles.exerciseRow}>
                                <Text style={styles.exerciseName} numberOfLines={1}>
                                    {item.name}
                                </Text>
                                <Text style={styles.exerciseSets}>
                                    {item.sets} {item.sets === 1 ? 'set' : 'sets'}
                                </Text>
                            </View>
                        ))}
                        {exercises.length > 4 && (
                            <Text style={styles.moreExercisesText}>
                                + {exercises.length - 4} more exercise{exercises.length - 4 > 1 ? 's' : ''}
                            </Text>
                        )}
                    </View>
                </ViewShot>

                {/* Buttons are placed outside ViewShot so they aren't in the shared image */}
                <View style={styles.buttonContainer}>
                    <Pressable style={styles.shareBtn} onPress={handleShare}>
                        <Ionicons name="share-outline" size={18} color={colors.accentOnFill} />
                        <Text style={styles.shareBtnText}>Share Image</Text>
                    </Pressable>

                    <Pressable style={styles.doneBtn} onPress={onDone}>
                        <Text style={styles.doneBtnText}>Done</Text>
                    </Pressable>
                </View>
            </View>
        </Modal>
    )
}

function makeStyles(colors: ThemeColors) {
    return StyleSheet.create({
        overlay: {
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20,
        },
        container: {
            width: '100%',
            maxWidth: 340,
            backgroundColor: colors.surface,
            borderRadius: 20,
            padding: 24,
            alignItems: 'center',
            borderWidth: 1,
            borderColor: colors.cardBorder,
        },
        iconWrapper: {
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: colors.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
        },
        title: {
            fontSize: 20,
            fontWeight: '700',
            color: colors.text,
            textAlign: 'center',
        },
        subtitle: {
            fontSize: 14,
            color: colors.textSecondary,
            marginTop: 4,
            marginBottom: 20,
            textAlign: 'center',
        },
        statsGrid: {
            flexDirection: 'row',
            width: '100%',
            backgroundColor: colors.surfaceMuted,
            borderRadius: 14,
            paddingVertical: 12,
            paddingHorizontal: 8,
            marginBottom: 16,
        },
        statBox: {
            flex: 1,
            alignItems: 'center',
            gap: 4,
        },
        statValue: {
            fontSize: 15,
            fontWeight: '700',
            color: colors.text,
            marginTop: 2,
        },
        statLabel: {
            fontSize: 11,
            color: colors.textMuted,
            textTransform: 'uppercase',
            fontWeight: '500',
        },
        exerciseList: {
            width: '100%',
            gap: 6,
        },
        exerciseRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
        },
        exerciseName: {
            fontSize: 13,
            color: colors.text,
            fontWeight: '500',
            flex: 1,
            marginRight: 8,
        },
        exerciseSets: {
            fontSize: 12,
            color: colors.textSecondary,
            fontWeight: '600',
        },
        moreExercisesText: {
            fontSize: 11,
            color: colors.textMuted,
            textAlign: 'center',
            marginTop: 4,
            fontStyle: 'italic',
        },
        buttonContainer: {
            width: '100%',
            maxWidth: 340,
            gap: 10,
            marginTop: 16,
        },
        shareBtn: {
            flexDirection: 'row',
            backgroundColor: colors.accent,
            paddingVertical: 12,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
        },
        shareBtnText: {
            color: colors.accentOnFill,
            fontSize: 15,
            fontWeight: '600',
        },
        doneBtn: {
            backgroundColor: colors.surfaceMuted,
            paddingVertical: 12,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
        },
        doneBtnText: {
            color: colors.text,
            fontSize: 15,
            fontWeight: '600',
        },
    })
}