import React, { useState, useCallback } from 'react'
import { View, Pressable, Text, StyleSheet, ScrollView, Modal } from 'react-native'
import { useFocusEffect } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons'
import {
    getAllSets,
    getExercises,
    getLibraryParents,
    getLibraryVariants,
    moveSet,
    totalBarbellWeight,
    type SetRecord,
    type Exercise,
} from '@/db/database'
import { getUnits, formatWeight, localDateKey, type Units } from '@/utils/settings'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'
import ActivityCalendar from '@/components/activitycalendar'
import BodyWeightScreen from '@/app/body-weight'
import { WorkoutCompleteModal, type WorkoutSessionSummary } from '@/components/workoutcompletemodal'

const SESSION_GAP_MS = 2 * 60 * 60 * 1000 // 2 hours between sets starts a new session

type GroupedSets = {
    dateKey: string
    label: string
    sets: SetRecord[]
    volume: number
}

function effectiveWeight(set: SetRecord, exercises: Exercise[]): number {
    const ex = exercises.find(e => e.name === set.exercise)
    return ex?.type === 'barbell' ? totalBarbellWeight(set.weight) : set.weight
}

function parseDateKey(dateKey: string): Date {
    const [year, month, day] = dateKey.split('-').map(Number)
    return new Date(year, month - 1, day)
}

function dayLabel(dateKey: string): string {
    const todayKey = localDateKey(new Date())
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayKey = localDateKey(yesterday)

    if (dateKey === todayKey) return 'Today'
    if (dateKey === yesterdayKey) return 'Yesterday'
    return parseDateKey(dateKey).toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric',
    })
}

function formatDurationMs(ms: number): string {
    const totalMins = Math.round(ms / 60000)
    if (totalMins < 1) return '< 1m'
    const hours = Math.floor(totalMins / 60)
    const mins = totalMins % 60
    if (hours === 0) return `${mins}m`
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}

function buildSessionsForGroup(
    group: GroupedSets,
    exercises: Exercise[],
    units: Units
): WorkoutSessionSummary[] {
    const chronological = [...group.sets].sort((a, b) => {
        const byTime = a.logged_at.localeCompare(b.logged_at)
        return byTime !== 0 ? byTime : a.id - b.id
    })

    if (chronological.length === 0) return []

    // Cluster sets into sessions based on 2-hour inactivity gap
    const clusters: SetRecord[][] = [[chronological[0]]]
    for (let i = 1; i < chronological.length; i++) {
        const prevTime = new Date(chronological[i - 1].logged_at).getTime()
        const currTime = new Date(chronological[i].logged_at).getTime()
        if (currTime - prevTime > SESSION_GAP_MS) {
            clusters.push([chronological[i]])
        } else {
            clusters[clusters.length - 1].push(chronological[i])
        }
    }

    return clusters.map((cluster, idx) => {
        const firstTime = new Date(cluster[0].logged_at)
        const lastTime = new Date(cluster[cluster.length - 1].logged_at)
        const duration = formatDurationMs(lastTime.getTime() - firstTime.getTime())

        const startStr = firstTime.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
        })
        const endStr = lastTime.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
        })

        // Count sets per exercise in order of appearance within this session
        const exerciseCounts: { name: string; sets: number }[] = []
        for (const s of cluster) {
            const existing = exerciseCounts.find(e => e.name === s.exercise)
            if (existing) {
                existing.sets += 1
            } else {
                exerciseCounts.push({ name: s.exercise, sets: 1 })
            }
        }

        // Try to infer a day label from the logged exercise_id if it still exists
        const dayNames = Array.from(
            new Set(
                cluster
                    .map(s => exercises.find(e => e.id === s.exercise_id)?.day)
                    .filter((d): d is string => Boolean(d))
            )
        )

        const sessionTitle =
            dayNames.length === 1
                ? dayNames[0]
                : clusters.length > 1
                    ? `Workout ${idx + 1}`
                    : group.label

        const timeRange = startStr === endStr ? startStr : `${startStr} – ${endStr}`
        const subtitle =
            clusters.length > 1
                ? `Session ${idx + 1} of ${clusters.length} · ${timeRange}`
                : timeRange

        const volume = cluster.reduce(
            (sum, s) => sum + effectiveWeight(s, exercises) * s.reps,
            0
        )

        return {
            title: sessionTitle,
            subtitle,
            exercises: exerciseCounts,
            duration,
            totalVolume: formatWeight(volume, units),
        }
    })
}

function groupByDate(sets: SetRecord[], exercises: Exercise[]): GroupedSets[] {
    const groups: Record<string, SetRecord[]> = {}
    for (const set of sets) {
        const dateKey = set.logged_at.slice(0, 10)
        if (!groups[dateKey]) groups[dateKey] = []
        groups[dateKey].push(set)
    }
    return Object.entries(groups)
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([dateKey, daySets]) => ({
            dateKey,
            label: dayLabel(dateKey),
            sets: daySets,
            volume: daySets.reduce((sum, s) => sum + effectiveWeight(s, exercises) * s.reps, 0),
        }))
}

function setE1RM(weight: number, reps: number): number {
    if (reps <= 1) return weight
    return weight * (1 + reps / 30)
}

function computePRIds(sets: SetRecord[], exercises: Exercise[]): Set<number> {
    const chronological = [...sets].sort((a, b) => {
        const byTime = a.logged_at.localeCompare(b.logged_at)
        return byTime !== 0 ? byTime : a.id - b.id
    })

    const bestE1RMSoFar: Record<string, number> = {}
    const bestRepsSoFar: Record<string, number> = {}
    const prIds = new Set<number>()

    for (const set of chronological) {
        const ex = exercises.find(e => e.name === set.exercise)
        const isBodyweight = ex?.type === 'bodyweight'
        const useRepsPR = isBodyweight && set.weight <= 0

        if (useRepsPR) {
            const priorReps = bestRepsSoFar[set.exercise] ?? -Infinity
            if (set.reps > priorReps) {
                prIds.add(set.id)
                bestRepsSoFar[set.exercise] = set.reps
            }
        } else {
            const w = effectiveWeight(set, exercises)
            const e1rm = setE1RM(w, set.reps)
            const priorE1RM = bestE1RMSoFar[set.exercise] ?? -Infinity
            if (e1rm > priorE1RM) {
                prIds.add(set.id)
                bestE1RMSoFar[set.exercise] = e1rm
            }
        }
    }

    return prIds
}

function formatSetDetail(set: SetRecord, exercises: Exercise[], units: Units): string {
    const ex = exercises.find(e => e.name === set.exercise)
    const w = ex?.type === 'barbell' ? totalBarbellWeight(set.weight) : set.weight

    if (ex?.type === 'bodyweight') {
        return set.weight > 0
            ? `BW + ${formatWeight(set.weight, units)} × ${set.reps}`
            : `BW × ${set.reps}`
    }
    return `${formatWeight(w, units)} × ${set.reps}`
}

export default function HistoryTab() {
    const { colors } = useTheme()
    const styles = makeStyles(colors)

    const [activeTab, setActiveTab] = useState<'workouts' | 'weight'>('workouts')
    const [groups, setGroups] = useState<GroupedSets[]>([])
    const [exercises, setExercises] = useState<Exercise[]>([])
    const [prIds, setPrIds] = useState<Set<number>>(new Set())
    const [units, setUnits] = useState<Units>('lbs')
    const [allSets, setAllSets] = useState<SetRecord[]>([])
    const [selectedSessions, setSelectedSessions] = useState<WorkoutSessionSummary[] | null>(null)
    const [movingSet, setMovingSet] = useState<SetRecord | null>(null)
    const [availableExerciseNames, setAvailableExerciseNames] = useState<string[]>([])

    const reloadHistory = useCallback(() => {
        const sets = getAllSets()
        const exs = getExercises()

        const variantNames: string[] = []
        for (const parent of getLibraryParents()) {
            for (const variant of getLibraryVariants(parent.id)) {
                variantNames.push(variant.name)
            }
        }

        const allNames = Array.from(
            new Set([
                ...exs.map(e => e.name),
                ...variantNames,
                ...sets.map(s => s.exercise),
            ])
        ).sort((a, b) => a.localeCompare(b))

        setAllSets(sets)
        setGroups(groupByDate(sets, exs))
        setExercises(exs)
        setPrIds(computePRIds(sets, exs))
        setAvailableExerciseNames(allNames)
    }, [])

    useFocusEffect(
        useCallback(() => {
            reloadHistory()
            getUnits().then(setUnits)
        }, [reloadHistory])
    )

    const handleConfirmMove = (targetExerciseName: string) => {
        if (!movingSet) return
        if (targetExerciseName !== movingSet.exercise) {
            moveSet(movingSet.id, targetExerciseName)
            reloadHistory()
        }
        setMovingSet(null)
    }

    return (
        <View style={styles.outer}>
            {/* Top Segmented Tab Switcher */}
            <View style={styles.tabContainer}>
                <Pressable
                    style={[styles.tabButton, activeTab === 'workouts' && styles.tabButtonActive]}
                    onPress={() => setActiveTab('workouts')}
                >
                    <Feather
                        name="clock"
                        size={14}
                        color={activeTab === 'workouts' ? colors.accentText : colors.textSecondary}
                    />
                    <Text style={[styles.tabText, activeTab === 'workouts' && styles.tabTextActive]}>
                        Workout History
                    </Text>
                </Pressable>

                <Pressable
                    style={[styles.tabButton, activeTab === 'weight' && styles.tabButtonActive]}
                    onPress={() => setActiveTab('weight')}
                >
                    <MaterialCommunityIcons
                        name="scale-bathroom"
                        size={15}
                        color={activeTab === 'weight' ? colors.accentText : colors.textSecondary}
                    />
                    <Text style={[styles.tabText, activeTab === 'weight' && styles.tabTextActive]}>
                        Body Weight
                    </Text>
                </Pressable>
            </View>

            {/* Content Switcher */}
            {activeTab === 'weight' ? (
                <BodyWeightScreen />
            ) : (
                groups.length === 0 ? (
                    <View style={styles.empty}>
                        <Text style={styles.emptyText}>No sets logged yet.</Text>
                        <Text style={styles.emptyHint}>Head to an exercise and log your first set.</Text>
                    </View>
                ) : (
                    <ScrollView style={styles.container}>
                        <ActivityCalendar sets={allSets} exercises={exercises} units={units} />
                        {groups.map(group => (
                            <View key={group.dateKey} style={styles.group}>
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.dateHeaderRow,
                                        pressed && styles.dateHeaderPressed,
                                    ]}
                                    onPress={() =>
                                        setSelectedSessions(
                                            buildSessionsForGroup(group, exercises, units)
                                        )
                                    }
                                >
                                    <View style={styles.dateHeaderLeft}>
                                        <Text style={styles.dateHeader}>{group.label.toUpperCase()}</Text>
                                        <Feather
                                            name="chevron-right"
                                            size={13}
                                            color={colors.textMuted}
                                        />
                                    </View>
                                    {group.volume > 0 && (
                                        <Text style={styles.dateVolume}>
                                            {formatWeight(group.volume, units)} moved
                                        </Text>
                                    )}
                                </Pressable>
                                {group.sets.map(set => (
                                    <View key={set.id} style={styles.row}>
                                        <View style={styles.rowLeft}>
                                            <Text style={styles.exerciseName}>{set.exercise}</Text>
                                            <Text style={styles.setDetail}>
                                                {formatSetDetail(set, exercises, units)}
                                                {set.to_failure === 1 ? ' · failure' : ''}
                                                {set.note ? ` · "${set.note}"` : ''}
                                            </Text>
                                        </View>
                                        <View style={styles.rowRight}>
                                            {prIds.has(set.id) && (
                                                <Text style={styles.prArrow}>↑</Text>
                                            )}
                                            <Text style={styles.time}>
                                                {new Date(set.logged_at).toLocaleTimeString('en-US', {
                                                    hour: 'numeric',
                                                    minute: '2-digit',
                                                })}
                                            </Text>
                                            <Pressable
                                                hitSlop={8}
                                                style={styles.moveBtn}
                                                onPress={() => setMovingSet(set)}
                                            >
                                                <Feather
                                                    name="corner-up-right"
                                                    size={14}
                                                    color={colors.textMuted}
                                                />
                                            </Pressable>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        ))}
                    </ScrollView>
                )
            )}

            <WorkoutCompleteModal
                visible={!!selectedSessions}
                sessions={selectedSessions ?? []}
                onDone={() => setSelectedSessions(null)}
            />

            {/* Move Set Picker Modal */}
            <Modal
                visible={!!movingSet}
                transparent
                animationType="slide"
                onRequestClose={() => setMovingSet(null)}
            >
                <View style={styles.modalOverlay}>
                    <Pressable
                        style={StyleSheet.absoluteFill}
                        onPress={() => setMovingSet(null)}
                    />
                    <View style={styles.sheet}>
                        <View style={styles.sheetHeader}>
                            <View style={styles.sheetHeaderText}>
                                <Text style={styles.sheetTitle}>Move Set</Text>
                                {movingSet && (
                                    <Text style={styles.sheetSubtitle} numberOfLines={1}>
                                        {movingSet.exercise} · {formatSetDetail(movingSet, exercises, units)}
                                    </Text>
                                )}
                            </View>
                            <Pressable hitSlop={8} onPress={() => setMovingSet(null)}>
                                <Feather name="x" size={20} color={colors.textSecondary} />
                            </Pressable>
                        </View>
                        <ScrollView style={styles.sheetList}>
                            {availableExerciseNames.map(name => {
                                const isCurrent = movingSet?.exercise === name
                                return (
                                    <Pressable
                                        key={name}
                                        style={[styles.sheetItem, isCurrent && styles.sheetItemActive]}
                                        onPress={() => handleConfirmMove(name)}
                                    >
                                        <Text style={[styles.sheetItemText, isCurrent && styles.sheetItemTextActive]}>
                                            {name}
                                        </Text>
                                        {isCurrent && (
                                            <Feather name="check" size={16} color={colors.accentText} />
                                        )}
                                    </Pressable>
                                )
                            })}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    )
}

function makeStyles(colors: ThemeColors) {
    return StyleSheet.create({
        outer: {
            flex: 1,
            backgroundColor: colors.bg,
        },
        tabContainer: {
            flexDirection: 'row',
            backgroundColor: colors.surfaceMuted,
            marginHorizontal: 16,
            marginTop: 12,
            marginBottom: 8,
            borderRadius: 12,
            padding: 4,
            gap: 4,
        },
        tabButton: {
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            paddingVertical: 9,
            borderRadius: 10,
        },
        tabButtonActive: {
            backgroundColor: colors.accentSoft,
        },
        tabText: {
            fontSize: 13,
            fontWeight: '500',
            color: colors.textSecondary,
        },
        tabTextActive: {
            color: colors.accentText,
            fontWeight: '600',
        },
        container: {
            flex: 1,
            backgroundColor: colors.bg,
            padding: 16,
        },
        empty: {
            flex: 1,
            backgroundColor: colors.bg,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 40,
        },
        emptyText: {
            fontSize: 17,
            fontWeight: '500',
            color: colors.text,
            marginBottom: 8,
        },
        emptyHint: {
            fontSize: 14,
            color: colors.textSecondary,
            textAlign: 'center',
        },
        group: {
            marginBottom: 28,
        },
        dateHeaderRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingVertical: 4,
            marginBottom: 4,
        },
        dateHeaderPressed: {
            opacity: 0.6,
        },
        dateHeaderLeft: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
        },
        dateHeader: {
            fontSize: 11,
            color: colors.textMuted,
            letterSpacing: 0.6,
        },
        dateVolume: {
            fontSize: 11,
            color: colors.accentText,
            fontFamily: 'monospace',
        },
        row: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingVertical: 9,
            borderTopWidth: 0.5,
            borderTopColor: colors.dividerSoft,
        },
        rowLeft: {
            flex: 1,
        },
        exerciseName: {
            fontSize: 14,
            color: colors.text,
        },
        setDetail: {
            fontSize: 12,
            color: colors.textSecondary,
            marginTop: 1,
        },
        rowRight: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
        },
        prArrow: {
            fontSize: 13,
            color: colors.accent,
        },
        time: {
            fontSize: 12,
            color: colors.textMuted,
            fontFamily: 'monospace',
        },
        moveBtn: {
            paddingLeft: 2,
        },
        modalOverlay: {
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.4)',
            justifyContent: 'flex-end',
        },
        sheet: {
            backgroundColor: colors.bg,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: 20,
            maxHeight: '65%',
        },
        sheetHeader: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
            paddingBottom: 10,
            borderBottomWidth: 0.5,
            borderBottomColor: colors.divider,
        },
        sheetHeaderText: {
            flex: 1,
            marginRight: 12,
        },
        sheetTitle: {
            fontSize: 16,
            fontWeight: '600',
            color: colors.text,
        },
        sheetSubtitle: {
            fontSize: 12,
            color: colors.textSecondary,
            marginTop: 2,
        },
        sheetList: {
            marginBottom: 12,
        },
        sheetItem: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 12,
            paddingHorizontal: 12,
            borderRadius: 10,
            marginBottom: 4,
        },
        sheetItemActive: {
            backgroundColor: colors.accentSoft,
        },
        sheetItemText: {
            fontSize: 15,
            color: colors.text,
        },
        sheetItemTextActive: {
            color: colors.accentText,
            fontWeight: '500',
        },
    })
}