import React, { useRef, useState, useEffect } from 'react'
import {
    Modal,
    View,
    Text,
    StyleSheet,
    Pressable,
    ScrollView,
    Dimensions,
    NativeSyntheticEvent,
    NativeScrollEvent,
} from 'react-native'
import ViewShot from 'react-native-view-shot'
import * as Sharing from 'expo-sharing'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'

const SCREEN_WIDTH = Dimensions.get('window').width
const CARD_WIDTH = Math.min(SCREEN_WIDTH - 40, 340)

export interface ExerciseSummary {
    name: string
    sets: number
    weight?: string | number
}

export interface WorkoutSessionSummary {
    title: string
    subtitle?: string
    exercises: ExerciseSummary[]
    duration: string
    totalVolume?: string
}

export interface WorkoutCompleteModalProps {
    visible: boolean
    sessions: WorkoutSessionSummary[]
    onDone: () => void
}

export function WorkoutCompleteModal({
    visible,
    sessions,
    onDone,
}: WorkoutCompleteModalProps) {
    const { colors } = useTheme()
    const styles = makeStyles(colors)

    const [activeIndex, setActiveIndex] = useState(0)
    const viewShotRefs = useRef<Record<number, any>>({})

    useEffect(() => {
        if (visible) {
            setActiveIndex(0)
        }
    }, [visible, sessions])

    if (sessions.length === 0) return null

    const hasMultiple = sessions.length > 1

    function handleMomentumEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
        const offsetX = e.nativeEvent.contentOffset.x
        const index = Math.round(offsetX / CARD_WIDTH)
        if (index >= 0 && index < sessions.length) {
            setActiveIndex(index)
        }
    }

    async function handleShare() {
        try {
            const currentShot = viewShotRefs.current[activeIndex]
            if (!currentShot?.capture) return

            const uri = await currentShot.capture()

            const isAvailable = await Sharing.isAvailableAsync()
            if (!isAvailable) {
                alert('Sharing is not supported on this device')
                return
            }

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
                <Pressable style={StyleSheet.absoluteFill} onPress={onDone} />

                <View style={[styles.carouselWrapper, { width: CARD_WIDTH }]}>
                    <ScrollView
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={handleMomentumEnd}
                        scrollEnabled={hasMultiple}
                    >
                        {sessions.map((session, sIdx) => {
                            const totalSets = session.exercises.reduce(
                                (acc, curr) => acc + (curr.sets || 0),
                                0
                            )

                            return (
                                <View key={sIdx} style={{ width: CARD_WIDTH }}>
                                    <ViewShot
                                        ref={ref => {
                                            viewShotRefs.current[sIdx] = ref
                                        }}
                                        options={{ format: 'png', quality: 0.9 }}
                                        style={styles.container}
                                    >
                                        <View style={styles.iconWrapper}>
                                            <Ionicons name="trophy-outline" size={36} color={colors.accent} />
                                        </View>

                                        <Text style={styles.title}>{session.title}</Text>
                                        {session.subtitle ? (
                                            <Text style={styles.subtitle}>{session.subtitle}</Text>
                                        ) : (
                                            <View style={{ height: 16 }} />
                                        )}

                                        {/* Stats Grid */}
                                        <View style={styles.statsGrid}>
                                            <View style={styles.statBox}>
                                                <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
                                                <Text style={styles.statValue}>{session.duration}</Text>
                                                <Text style={styles.statLabel}>Duration</Text>
                                            </View>

                                            <View style={styles.statBox}>
                                                <Ionicons name="layers-outline" size={18} color={colors.textSecondary} />
                                                <Text style={styles.statValue}>{totalSets}</Text>
                                                <Text style={styles.statLabel}>Total Sets</Text>
                                            </View>

                                            <View style={styles.statBox}>
                                                <Ionicons name="barbell-outline" size={18} color={colors.textSecondary} />
                                                <Text style={styles.statValue}>{session.exercises.length}</Text>
                                                <Text style={styles.statLabel}>Exercises</Text>
                                            </View>
                                        </View>

                                        {/* Exercise Breakdown */}
                                        <View style={styles.exerciseList}>
                                            {session.exercises.slice(0, 5).map((item, index) => (
                                                <View key={index} style={styles.exerciseRow}>
                                                    <Text style={styles.exerciseName} numberOfLines={1}>
                                                        {item.name}
                                                    </Text>
                                                    <Text style={styles.exerciseSets}>
                                                        {item.sets} {item.sets === 1 ? 'set' : 'sets'}
                                                    </Text>
                                                </View>
                                            ))}
                                            {session.exercises.length > 5 && (
                                                <Text style={styles.moreExercisesText}>
                                                    + {session.exercises.length - 5} more exercise{session.exercises.length - 5 > 1 ? 's' : ''}
                                                </Text>
                                            )}
                                        </View>
                                    </ViewShot>
                                </View>
                            )
                        })}
                    </ScrollView>
                </View>

                {/* Pagination Dots when multiple sessions exist on the same day */}
                {hasMultiple && (
                    <View style={styles.paginationRow}>
                        {sessions.map((_, idx) => (
                            <View
                                key={idx}
                                style={[
                                    styles.dot,
                                    idx === activeIndex && styles.dotActive,
                                ]}
                            />
                        ))}
                    </View>
                )}

                {/* Action Buttons */}
                <View style={[styles.buttonContainer, { width: CARD_WIDTH }]}>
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
        carouselWrapper: {
            borderRadius: 20,
            overflow: 'hidden',
        },
        container: {
            width: '100%',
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
            fontSize: 13,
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
        paginationRow: {
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            marginTop: 12,
        },
        dot: {
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: 'rgba(255, 255, 255, 0.35)',
        },
        dotActive: {
            width: 18,
            backgroundColor: colors.accent,
        },
        buttonContainer: {
            gap: 10,
            marginTop: 14,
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