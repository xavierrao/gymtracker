import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router'
import { useEffect, useCallback, useRef, useState } from 'react'
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Pressable,
    TextInput,
    AppState,
    AppStateStatus
} from 'react-native'
import {
    logSet,
    updateSet,
    deleteSet,
    getSetsForExercise,
    getSetsForExerciseName,
    calculatePlates,
    totalBarbellWeight,
    getProgressionSuggestion,
    getExercise,
    getExercises,
    updateExercise,
    type SetRecord,
} from '@/db/database'
import { getUnits, formatWeight, localDateKey, type Units } from '@/utils/settings'
import { WorkoutCompleteModal } from '@/components/workoutcompletemodal'
import CompletionRing from '@/components/completionring'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'
import {
    scheduleRestNotification,
    cancelRestNotification,
    requestNotificationPermission,
    scheduleWorkoutInactivityNotification,
    clearWorkoutState,
    recordWorkoutStart,
    getWorkoutDuration,
    setRestEndTime,
    getRestEndTime,
    clearRestEndTime,
    markExerciseForceEnded,
    getForceEndedExerciseIds,
    startBetweenExerciseRest,
} from '@/utils/notifications'
import React from 'react'

function getTodaysSets(exerciseId: number): SetRecord[] {
    const today = localDateKey(new Date())
    return getSetsForExercise(exerciseId)
        .filter(s => s.logged_at.slice(0, 10) === today)
        .sort((a, b) => a.logged_at.localeCompare(b.logged_at))
}

// Reps for each set of the most recent *previous* session of this exercise
// (matched by name, like the weights are shared across days), in the order
// they were logged. Index 0 is set 1, and so on.
function getPreviousSessionReps(exerciseName: string): number[] {
    const today = localDateKey(new Date())
    const earlier = getSetsForExerciseName(exerciseName, 200).filter(
        s => s.logged_at.slice(0, 10) < today
    )
    if (earlier.length === 0) return []
    const lastDate = earlier.reduce(
        (latest, s) => (s.logged_at.slice(0, 10) > latest ? s.logged_at.slice(0, 10) : latest),
        '0000-00-00'
    )
    return earlier
        .filter(s => s.logged_at.slice(0, 10) === lastDate)
        .sort((a, b) => a.logged_at.localeCompare(b.logged_at))
        .map(s => s.reps)
}

export default function LogSet() {
    const router = useRouter()
    const { colors } = useTheme()
    const styles = makeStyles(colors)

    const { id } = useLocalSearchParams<{ id: string }>()
    const exercise = id ? getExercise(parseInt(id)) : null
    const isBarbell = exercise?.type === 'barbell'
    const isBodyweight = exercise?.type === 'bodyweight'
    const setCount = exercise?.sets ?? 2
    const name = exercise?.name ?? ''

    const [todaysSets, setTodaysSetsState] = useState<SetRecord[]>(() => exercise ? getTodaysSets(exercise.id) : [])
    const setsLoggedToday = todaysSets.length
    const isDoneForToday = setsLoggedToday >= setCount
    const [showExtraSet, setShowExtraSet] = useState(false)

    const [currentSet, setCurrentSet] = useState(() => Math.min(setsLoggedToday + 1, setCount))
    const [sessionWeights, setSessionWeights] = useState<number[]>(() => {
        const base = exercise ? [...exercise.weights] : []
        todaysSets.forEach((s, i) => { if (i < base.length) base[i] = s.weight })
        return base
    })
    const [weight, setWeight] = useState(() => {
        const idx = Math.min(setsLoggedToday, setCount - 1)
        return exercise?.weights[idx] ?? 45
    })

    const [isBW, setIsBW] = useState(() => {
        if (exercise?.type !== 'bodyweight') return false
        const idx = Math.min(setsLoggedToday, setCount - 1)
        const lastWeight = exercise?.weights[idx] ?? 0
        return lastWeight === 0
    }) 

    // Reps from last session, per set. Falls back to the last set's reps if last
    // time had fewer sets than this time, and to 10 if there is no history.
    const [lastReps] = useState<number[]>(() => (exercise ? getPreviousSessionReps(exercise.name) : []))
    const repsForSet = (index: number) => lastReps[index] ?? lastReps[lastReps.length - 1] ?? 10

    const [reps, setReps] = useState(() => {
        const last = todaysSets[todaysSets.length - 1]
        // Already did every set today: an extra set starts from the last one
        if (last && setsLoggedToday >= setCount) return last.reps
        return repsForSet(setsLoggedToday)
    })
    const [toFailure, setToFailure] = useState(false)
    const [history, setHistory] = useState<SetRecord[]>([])
    const [suggestion, setSuggestion] = useState<{ suggestedWeights: number[]; reason: string } | null>(null)

    // Inline editing state for past sets
    const [editingSetId, setEditingSetId] = useState<number | null>(null)
    const [editWeight, setEditWeight] = useState<number>(0)
    const [editReps, setEditReps] = useState<number>(0)
    const [editFailure, setEditFailure] = useState<boolean>(false)

    const [restSeconds, setRestSeconds] = useState(exercise?.rest_secs ?? 90)
    const restDuration = exercise?.rest_secs ?? 90
    const [restActive, setRestActive] = useState(false)
    const [restFinished, setRestFinished] = useState(false)
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
    const restEndTimeRef = useRef<number | null>(null)

    const [units, setUnitsState] = useState<Units>('lbs')

    const [note, setNote] = useState('')
    const [noteExpanded, setNoteExpanded] = useState(false)

    const [completeModal, setCompleteModal] = useState<{
        day: string
        exercises: { name: string; sets: number }[]
        duration: string
    } | null>(null)

    const refreshData = useCallback(() => {
        if (!exercise) return
        const tSets = getTodaysSets(exercise.id)
        setTodaysSetsState(tSets)
        loadHistory()
    }, [exercise])

    const [isFinishedEarly, setIsFinishedEarly] = useState(false)

    useEffect(() => {
        if (!exercise) return
        refreshData()
        const s = getProgressionSuggestion(name, exercise.id, isBarbell, setCount)
        setSuggestion(s)
        getUnits().then(setUnitsState)
        requestNotificationPermission()
        // Covers revisiting an exercise that was already finished early in
        // this same session — the button shouldn't come back just because
        // you navigated away and back before the rest of the day was done.
        getForceEndedExerciseIds().then(ids => setIsFinishedEarly(ids.includes(exercise.id)))
    }, [id])

    useFocusEffect(
        useCallback(() => {
            getRestEndTime().then(async endTime => {
                if (!endTime) return
                const remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000))
                if (remaining > 0) {
                    restEndTimeRef.current = endTime
                    setRestSeconds(remaining)
                    setRestActive(true)
                    setRestFinished(false)
                } else {
                    setRestActive(false)
                    setRestFinished(true)
                    cancelRestNotification()
                    await clearRestEndTime()
                }
            })
        }, [])
    )

    useEffect(() => {
        if (!restActive) return

        const syncTimer = async () => {
            if (!restEndTimeRef.current) return
            const remaining = Math.max(0, Math.ceil((restEndTimeRef.current - Date.now()) / 1000))
            setRestSeconds(remaining)
            if (remaining <= 0) {
                if (intervalRef.current) clearInterval(intervalRef.current)
                setRestActive(false)
                setRestFinished(true)
                cancelRestNotification()
                await clearRestEndTime()
            }
        }

        intervalRef.current = setInterval(syncTimer, 1000)

        const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
            if (nextAppState === 'active') syncTimer()
        })

        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current)
            subscription.remove()
        }
    }, [restActive])

    function startRest() {
        const endTime = Date.now() + restDuration * 1000
        restEndTimeRef.current = endTime
        setRestSeconds(restDuration)
        setRestActive(true)
        setRestFinished(false)
        scheduleRestNotification(restDuration)
        setRestEndTime(endTime)
    }

    async function skipRest() {
        if (intervalRef.current) clearInterval(intervalRef.current)
        setRestActive(false)
        setRestFinished(false)
        setRestSeconds(restDuration)
        cancelRestNotification()
        await clearRestEndTime()
    }

    async function addTime(delta: number) {
        if (!restEndTimeRef.current) return
        const newEndTime = restEndTimeRef.current + delta * 1000
        restEndTimeRef.current = newEndTime
        const remaining = Math.max(0, Math.ceil((newEndTime - Date.now()) / 1000))
        setRestSeconds(remaining)
        if (remaining > 0) {
            scheduleRestNotification(remaining)
            setRestEndTime(newEndTime)
        } else {
            cancelRestNotification()
            await clearRestEndTime()
            setRestActive(false)
            setRestFinished(true)
        }
    }

    function loadHistory() {
        if (!exercise) return
        const sets = getSetsForExerciseName(exercise.name)
        setHistory(sets)
    }

    async function handleLog() {
        if (!exercise) return
        await recordWorkoutStart(exercise.day)
        await scheduleWorkoutInactivityNotification(10)

        const loggedWeight = isBW ? 0 : weight
        logSet(exercise.id, name, loggedWeight, reps, toFailure, note)
        refreshData()
        setNote('')
        setNoteExpanded(false)

        const updatedTodaysSets = getTodaysSets(exercise.id)
        const newCount = updatedTodaysSets.length

        if (newCount >= setCount && showExtraSet) {
            setToFailure(false)
            return
        }

        setSessionWeights(prev => {
            const next = [...prev]
            next[Math.min(newCount - 1, setCount - 1)] = loggedWeight
            return next
        })

        if (newCount < setCount) {
            const nextWeight = exercise?.weights[newCount] ?? weight
            setCurrentSet(newCount + 1)
            setWeight(nextWeight)
            setReps(repsForSet(newCount))
            setToFailure(false)
            setIsBW(exercise?.type === 'bodyweight' && (exercise?.weights[newCount] ?? 0) === 0)
            startRest()
        } else {
            setCurrentSet(setCount)
            await finishExercise(loggedWeight)
        }
    }

    // True when every exercise scheduled for this day has either hit its
    // planned set count today, or was explicitly force-ended — not just
    // that this was the last exercise positionally in the list. Force-ended
    // exercises count as "done" for completion purposes only; their actual
    // logged set count is never altered.
    async function isDayComplete(dayExercises: { id: number; sets: number }[]): Promise<boolean> {
        const forceEndedIds = await getForceEndedExerciseIds()
        return dayExercises.every(e =>
            forceEndedIds.includes(e.id) || getTodaysSets(e.id).length >= e.sets
        )
    }

    async function completeWorkout(dayExercises: { id: number; name: string; sets: number }[], day: string) {
        const durationStr = await getWorkoutDuration()
        await clearWorkoutState()

        const summary = dayExercises.map(e => ({
            name: e.name,
            sets: getTodaysSets(e.id).length,
        }))

        setCompleteModal({ day, exercises: summary, duration: durationStr })
    }

    async function finishExercise(lastLoggedWeight: number) {
        await cancelRestNotification()
        await clearRestEndTime()

        if (!exercise) {
            await clearWorkoutState()
            router.back()
            return
        }

        const finalWeights = [...sessionWeights]
        finalWeights[setCount - 1] = lastLoggedWeight
        updateExercise(exercise.id, exercise.sets, finalWeights, exercise.scheme, exercise.rest_secs)

        const dayExercises = getExercises().filter(e => e.day === exercise.day)

        if (await isDayComplete(dayExercises)) {
            await completeWorkout(dayExercises, exercise.day)
            return
        }

        // More exercises left for today — back to the day list so the
        // person picks what's next, instead of being funneled in list order.
        await startBetweenExerciseRest()
        router.back()
    }

    // Stops prompting for more sets on just this exercise. Doesn't fabricate
    // sets or alter the logged count — whatever was actually logged stays
    // exactly as logged. It does count as "done" for the purpose of whether
    // the overall workout is complete, so finishing everything else still
    // triggers the summary card instead of requiring End Workout.
    async function forceEndExercise() {
        if (!exercise) {
            router.back()
            return
        }
        // Guard + optimistic flip, both in one: blocks a second tap landing
        // during the awaits below, and immediately swaps the button for the
        // "Finished early" badge instead of leaving it tappable until the
        // storage write and navigation resolve.
        if (isFinishedEarly) return
        setIsFinishedEarly(true)

        await cancelRestNotification()
        await clearRestEndTime()
        await markExerciseForceEnded(exercise.id)

        const dayExercises = getExercises().filter(e => e.day === exercise.day)
        if (await isDayComplete(dayExercises)) {
            await completeWorkout(dayExercises, exercise.day)
            return
        }
        await startBetweenExerciseRest()
        router.back()
    }

    function startEditing(set: SetRecord) {
        setEditingSetId(set.id)
        setEditWeight(set.weight)
        setEditReps(set.reps)
        setEditFailure(set.to_failure === 1)
    }

    function saveEditedSet(id: number) {
        updateSet(id, editWeight, editReps, editFailure)
        setEditingSetId(null)
        refreshData()
    }

    function removeSet(id: number) {
        deleteSet(id)
        setEditingSetId(null)
        refreshData()
        if (!exercise) return
        const remainingTodays = getTodaysSets(exercise.id)
        setCurrentSet(Math.min(remainingTodays.length + 1, setCount))
    }

    const displayWeight = isBW
        ? 'Bodyweight'
        : isBarbell
            ? `${formatWeight(totalBarbellWeight(weight), units)} total`
            : formatWeight(weight, units)

    const plates = isBarbell ? calculatePlates(weight) : []

    const restMinutes = Math.floor(restSeconds / 60)
    const restSecs = restSeconds % 60
    const restLabel = `${restMinutes}:${String(restSecs).padStart(2, '0')}`
    const restProgress = restSeconds / restDuration

    const ringProgress = setCount > 0 ? setsLoggedToday / setCount : 0

    return (
        <>
            <ScrollView style={styles.container}>
                <View style={styles.headerRow}>
                    <Text style={styles.exerciseName}>{name}</Text>
                    <View style={styles.headerActions}>
                        {exercise && (
                            <Pressable
                                style={styles.editShortcut}
                                onPress={() => router.push(`/edit-exercise?id=${exercise.id}` as any)}
                            >
                                <Text style={styles.editShortcutText}>Edit</Text>
                            </Pressable>
                        )}
                        {!isDoneForToday && !isFinishedEarly && (
                            <Pressable
                                style={styles.finishExerciseShortcut}
                                onPress={forceEndExercise}
                            >
                                <Text style={styles.finishExerciseShortcutText}>Finish Exercise</Text>
                            </Pressable>
                        )}
                        {!isDoneForToday && isFinishedEarly && (
                            <View style={styles.finishedEarlyBadge}>
                                <Text style={styles.finishedEarlyBadgeText}>✓ Finished early</Text>
                            </View>
                        )}
                    </View>
                </View>

                <View style={styles.setCounterRow}>
                    <CompletionRing
                        progress={ringProgress}
                        size={40}
                        strokeWidth={4}
                        color={colors.accent}
                        trackColor={colors.surfaceMuted}
                        onColor={colors.accentOnFill}
                        label={`${Math.min(setsLoggedToday, setCount)}/${setCount}`}
                    />
                    <Text style={styles.setCounter}>
                        {isDoneForToday && !showExtraSet
                            ? `${setsLoggedToday} of ${setCount} sets done today`
                            : `Set ${currentSet} of ${setCount}`}
                    </Text>
                </View>

                {/* Today's Logged Sets List with Inline Editing */}
                {todaysSets.length > 0 && (
                    <View style={styles.todaysSetsContainer}>
                        <Text style={styles.historyTitle}>Today's Logged Sets</Text>
                        {todaysSets.map((set, index) => {
                            const isEditing = editingSetId === set.id
                            return (
                                <View key={set.id} style={styles.todaySetCard}>
                                    {isEditing ? (
                                        <View style={styles.inlineEditBox}>
                                            <Text style={styles.inlineEditTitle}>Edit Set {index + 1}</Text>

                                            <View style={styles.inlineEditRow}>
                                                <View style={styles.inlineField}>
                                                    <Text style={styles.inlineLabel}>Weight</Text>
                                                    <TextInput
                                                        style={styles.inlineInput}
                                                        keyboardType="numeric"
                                                        value={String(editWeight)}
                                                        onChangeText={t => setEditWeight(parseFloat(t) || 0)}
                                                    />
                                                </View>
                                                <View style={styles.inlineField}>
                                                    <Text style={styles.inlineLabel}>Reps</Text>
                                                    <TextInput
                                                        style={styles.inlineInput}
                                                        keyboardType="numeric"
                                                        value={String(editReps)}
                                                        onChangeText={t => setEditReps(parseInt(t) || 0)}
                                                    />
                                                </View>
                                            </View>

                                            <Pressable
                                                style={[styles.failureChip, editFailure && styles.failureChipActive]}
                                                onPress={() => setEditFailure(f => !f)}
                                            >
                                                <Text style={[styles.failureChipText, editFailure && styles.failureChipTextActive]}>
                                                    {editFailure ? '✓ To failure' : 'To failure'}
                                                </Text>
                                            </Pressable>

                                            <View style={styles.inlineEditActions}>
                                                <Pressable style={styles.inlineDeleteBtn} onPress={() => removeSet(set.id)}>
                                                    <Text style={styles.inlineDeleteText}>Delete</Text>
                                                </Pressable>
                                                <Pressable style={styles.inlineCancelBtn} onPress={() => setEditingSetId(null)}>
                                                    <Text style={styles.inlineCancelText}>Cancel</Text>
                                                </Pressable>
                                                <Pressable style={styles.inlineSaveBtn} onPress={() => saveEditedSet(set.id)}>
                                                    <Text style={styles.inlineSaveText}>Save</Text>
                                                </Pressable>
                                            </View>
                                        </View>
                                    ) : (
                                        <View style={styles.todaySetRow}>
                                            <View>
                                                <Text style={styles.todaySetText}>
                                                    Set {index + 1}: {isBarbell
                                                        ? formatWeight(totalBarbellWeight(set.weight), units)
                                                        : isBodyweight
                                                            ? (set.weight === 0 ? 'BW' : 'BW + ' + formatWeight(set.weight, units))
                                                            : formatWeight(set.weight, units)
                                                    } × {set.reps} reps
                                                    {set.to_failure === 1 ? ' · failure' : ''}
                                                </Text>
                                                {set.note ? <Text style={styles.todaySetNote}>"{set.note}"</Text> : null}
                                            </View>
                                            <Pressable style={styles.rowEditBtn} onPress={() => startEditing(set)}>
                                                <Text style={styles.rowEditText}>Edit</Text>
                                            </Pressable>
                                        </View>
                                    )}
                                </View>
                            )
                        })}
                    </View>
                )}

                {isDoneForToday && !showExtraSet && (
                    <View style={styles.doneCard}>
                        <Text style={styles.doneTitle}>Completed today</Text>
                        <Text style={styles.doneSub}>
                            You already logged {setsLoggedToday} set{setsLoggedToday === 1 ? '' : 's'} of {name} today.
                        </Text>
                        <Pressable style={styles.doneBtn} onPress={() => setShowExtraSet(true)}>
                            <Text style={styles.doneBtnText}>Log an extra set anyway</Text>
                        </Pressable>
                        <Pressable style={styles.doneBtnSecondary} onPress={() => router.back()}>
                            <Text style={styles.doneBtnSecondaryText}>Back to exercises</Text>
                        </Pressable>
                    </View>
                )}

                {(!isDoneForToday || showExtraSet) && suggestion && (
                    <View style={styles.suggestionCard}>
                        <Text style={styles.suggestionReason}>{suggestion.reason}</Text>
                        {suggestion.suggestedWeights.length > 0 && (
                            <Text style={styles.suggestionWeights}>
                                Suggested: {suggestion.suggestedWeights.map(w =>
                                    isBarbell ? formatWeight(totalBarbellWeight(w), units) : formatWeight(w, units)
                                ).join(' → ')}
                            </Text>
                        )}
                    </View>
                )}

                {(!isDoneForToday || showExtraSet) && (
                    <>
                        {(restActive || restFinished) && (
                            <View style={[styles.timerCard, restFinished && styles.timerCardDone]}>
                                {restFinished ? (
                                    <Text style={styles.timerDoneText}>Rest complete — go!</Text>
                                ) : (
                                    <>
                                        <View style={styles.timerTop}>
                                            <Text style={styles.timerLabel}>Resting</Text>
                                            <Text style={styles.timerCount}>{restLabel}</Text>
                                        </View>

                                        <View style={styles.timerBar}>
                                            <View style={[styles.timerBarFill, { width: `${restProgress * 100}%` }]} />
                                        </View>

                                        <View style={styles.timerActions}>
                                            <Pressable style={styles.timerBtn} onPress={() => addTime(-15)}>
                                                <Text style={styles.timerBtnText}>−15s</Text>
                                            </Pressable>
                                            <Pressable style={styles.timerBtn} onPress={() => addTime(15)}>
                                                <Text style={styles.timerBtnText}>+15s</Text>
                                            </Pressable>
                                            <Pressable style={[styles.timerBtn, styles.timerSkip]} onPress={skipRest}>
                                                <Text style={[styles.timerBtnText, styles.timerSkipText]}>Skip</Text>
                                            </Pressable>
                                        </View>
                                    </>
                                )}
                            </View>
                        )}

                        <View style={styles.row}>
                            <Text style={styles.label}>
                                {isBodyweight
                                    ? 'Weight'
                                    : isBarbell
                                        ? 'Weight per side'
                                        : 'Weight'}
                            </Text>

                            {isBodyweight && (
                                <Pressable
                                    style={[styles.bwToggle, isBW && styles.bwToggleActive]}
                                    onPress={() => {
                                        setIsBW(b => !b)
                                        setWeight(0)
                                    }}
                                >
                                    <Text style={[styles.bwToggleText, isBW && styles.bwToggleTextActive]}>
                                        {isBW ? '✓ Bodyweight' : 'Bodyweight'}
                                    </Text>
                                </Pressable>
                            )}

                            {(!isBodyweight || !isBW) && (
                                <View style={styles.stepper}>
                                    <Pressable
                                        style={styles.stepBtn}
                                        onPress={() => setWeight(w => Math.max(0, w - 5))}
                                    >
                                        <Text style={styles.stepLabel}>−</Text>
                                    </Pressable>
                                    <View style={styles.weightDisplay}>
                                        <Text style={styles.value}>{displayWeight}</Text>
                                        {isBarbell && (
                                            <Text style={styles.perSide}>{formatWeight(weight, units)} per side</Text>
                                        )}
                                    </View>
                                    <Pressable
                                        style={styles.stepBtn}
                                        onPress={() => setWeight(w => w + 5)}
                                    >
                                        <Text style={styles.stepLabel}>+</Text>
                                    </Pressable>
                                </View>
                            )}

                            {isBarbell && plates.length > 0 && units === 'lbs' && !isBW && (
                                <View style={styles.plateRow}>
                                    <Text style={styles.plateLabel}>Plates each side: </Text>
                                    <Text style={styles.plateValue}>{plates.join(' + ')} lbs</Text>
                                </View>
                            )}
                        </View>

                        <View style={styles.row}>
                            <Text style={styles.label}>Reps</Text>
                            <View style={styles.stepper}>
                                <Pressable style={styles.stepBtn} onPress={() => setReps(r => Math.max(1, r - 1))}>
                                    <Text style={styles.stepLabel}>−</Text>
                                </Pressable>
                                <Text style={styles.value}>{reps}</Text>
                                <Pressable style={styles.stepBtn} onPress={() => setReps(r => r + 1)}>
                                    <Text style={styles.stepLabel}>+</Text>
                                </Pressable>
                            </View>
                        </View>

                        <View style={styles.chipRow}>
                            <Pressable
                                style={[styles.failureChip, toFailure && styles.failureChipActive]}
                                onPress={() => setToFailure(f => !f)}
                            >
                                <Text style={[styles.failureChipText, toFailure && styles.failureChipTextActive]}>
                                    {toFailure ? '✓ To failure' : 'To failure'}
                                </Text>
                            </Pressable>

                            {!noteExpanded && (
                                <Pressable style={styles.noteChip} onPress={() => setNoteExpanded(true)}>
                                    <Text style={styles.noteChipText}>+ Note</Text>
                                </Pressable>
                            )}
                        </View>

                        {noteExpanded && (
                            <View style={styles.noteRow}>
                                <TextInput
                                    style={styles.noteInput}
                                    placeholder="Add a note... (optional)"
                                    placeholderTextColor={colors.textMuted}
                                    value={note}
                                    onChangeText={setNote}
                                    multiline
                                    autoFocus
                                />
                            </View>
                        )}

                        <Pressable style={styles.logBtn} onPress={handleLog}>
                            <Text style={styles.logBtnText}>
                                {isDoneForToday && showExtraSet
                                    ? 'Log extra set'
                                    : currentSet < setCount
                                        ? `Log set ${currentSet} →`
                                        : 'Log final set'}
                            </Text>
                        </Pressable>
                    </>
                )}

                {history.length > 0 && (
                    <View style={styles.history}>
                        <Text style={styles.historyTitle}>Past history</Text>
                        {history.map(set => (
                            <View key={set.id} style={styles.historyRow}>
                                <Text style={styles.historyText}>
                                    {isBarbell
                                        ? formatWeight(totalBarbellWeight(set.weight), units)
                                        : isBodyweight
                                            ? (set.weight === 0 ? 'BW' : 'BW + ' + formatWeight(set.weight, units))
                                            : formatWeight(set.weight, units)
                                    } × {set.reps}
                                    {set.to_failure === 1 ? ' · failure' : ''}
                                    {set.note ? ` · "${set.note}"` : ''}
                                </Text>
                                <Text style={styles.historyDate}>
                                    {new Date(set.logged_at).toLocaleDateString()}
                                </Text>
                            </View>
                        ))}
                    </View>
                )}
            </ScrollView>

            <WorkoutCompleteModal
                visible={!!completeModal}
                day={completeModal?.day ?? ''}
                exercises={completeModal?.exercises ?? []}
                duration={completeModal?.duration ?? '0m'}
                onDone={() => {
                    setCompleteModal(null)
                    router.back()
                }}
            />
        </>
    )
}

function makeStyles(colors: ThemeColors) {
    return StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: colors.bg,
            padding: 24,
        },
        headerRow: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            marginBottom: 4,
        },
        exerciseName: {
            fontSize: 24,
            fontWeight: '500',
            color: colors.text,
            flexShrink: 1,
            marginRight: 8,
        },
        headerActions: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            marginLeft: 'auto',
            marginTop: 4,
        },
        editShortcut: {
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 16,
            backgroundColor: colors.surfaceMuted,
        },
        editShortcutText: {
            fontSize: 13,
            color: colors.accentText,
            fontWeight: '500',
        },
        finishExerciseShortcut: {
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 16,
            backgroundColor: colors.surfaceMuted,
        },
        finishExerciseShortcutText: {
            fontSize: 13,
            color: colors.textSecondary,
            fontWeight: '500',
        },
        finishedEarlyBadge: {
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 16,
            backgroundColor: colors.accentSoft,
        },
        finishedEarlyBadgeText: {
            fontSize: 13,
            color: colors.accentText,
            fontWeight: '500',
        },
        setCounterRow: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            marginBottom: 20,
        },
        setCounter: {
            fontSize: 14,
            color: colors.textSecondary,
        },
        todaysSetsContainer: {
            marginBottom: 24,
        },
        todaySetCard: {
            backgroundColor: colors.surfaceMuted,
            borderRadius: 10,
            padding: 12,
            marginBottom: 8,
        },
        todaySetRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
        },
        todaySetText: {
            fontSize: 14,
            fontWeight: '500',
            color: colors.text,
            fontFamily: 'monospace',
        },
        todaySetNote: {
            fontSize: 12,
            color: colors.textSecondary,
            fontStyle: 'italic',
            marginTop: 2,
        },
        rowEditBtn: {
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 8,
            backgroundColor: colors.card,
        },
        rowEditText: {
            fontSize: 12,
            color: colors.accentText,
            fontWeight: '500',
        },
        inlineEditBox: {
            gap: 10,
        },
        inlineEditTitle: {
            fontSize: 13,
            fontWeight: '500',
            color: colors.accentText,
        },
        inlineEditRow: {
            flexDirection: 'row',
            gap: 12,
        },
        inlineField: {
            flex: 1,
        },
        inlineLabel: {
            fontSize: 10,
            color: colors.textMuted,
            textTransform: 'uppercase',
            marginBottom: 4,
        },
        inlineInput: {
            borderWidth: 1,
            borderColor: colors.inputBorder,
            backgroundColor: colors.inputBg,
            borderRadius: 8,
            padding: 8,
            fontSize: 14,
            color: colors.text,
            fontFamily: 'monospace',
        },
        inlineEditActions: {
            flexDirection: 'row',
            justifyContent: 'flex-end',
            gap: 8,
            marginTop: 4,
        },
        inlineDeleteBtn: {
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 8,
            backgroundColor: colors.card,
        },
        inlineDeleteText: {
            fontSize: 12,
            color: '#ff4d4d',
            fontWeight: '500',
        },
        inlineCancelBtn: {
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 8,
            backgroundColor: colors.card,
        },
        inlineCancelText: {
            fontSize: 12,
            color: colors.textSecondary,
        },
        inlineSaveBtn: {
            paddingHorizontal: 14,
            paddingVertical: 6,
            borderRadius: 8,
            backgroundColor: colors.accent,
        },
        inlineSaveText: {
            fontSize: 12,
            color: colors.accentOnFill,
            fontWeight: '500',
        },
        doneCard: {
            backgroundColor: colors.accentSoft,
            borderRadius: 12,
            padding: 20,
            marginBottom: 24,
            alignItems: 'center',
        },
        doneTitle: {
            fontSize: 17,
            fontWeight: '500',
            color: colors.accentText,
            marginBottom: 6,
        },
        doneSub: {
            fontSize: 13,
            color: colors.accentText,
            textAlign: 'center',
            marginBottom: 18,
        },
        doneBtn: {
            alignSelf: 'stretch',
            backgroundColor: colors.accent,
            padding: 14,
            borderRadius: 10,
            alignItems: 'center',
            marginBottom: 10,
        },
        doneBtnText: {
            color: colors.accentOnFill,
            fontSize: 15,
            fontWeight: '500',
        },
        doneBtnSecondary: {
            alignSelf: 'stretch',
            padding: 14,
            borderRadius: 10,
            alignItems: 'center',
        },
        doneBtnSecondaryText: {
            fontSize: 14,
            color: colors.accentText,
        },
        suggestionCard: {
            backgroundColor: colors.accentSoft,
            borderRadius: 10,
            padding: 14,
            marginBottom: 24,
        },
        suggestionReason: {
            fontSize: 13,
            color: colors.accentText,
            marginBottom: 4,
        },
        suggestionWeights: {
            fontSize: 14,
            fontWeight: '500',
            color: colors.accentText,
        },
        timerCard: {
            backgroundColor: colors.surfaceMuted,
            borderRadius: 12,
            padding: 16,
            marginBottom: 24,
        },
        timerCardDone: {
            backgroundColor: colors.accentSoft,
        },
        timerTop: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
        },
        timerLabel: {
            fontSize: 13,
            color: colors.textSecondary,
            textTransform: 'uppercase',
            letterSpacing: 0.5,
        },
        timerCount: {
            fontSize: 28,
            fontWeight: '500',
            fontVariant: ['tabular-nums'],
            color: colors.text,
        },
        timerBar: {
            height: 4,
            backgroundColor: colors.cardBorder,
            borderRadius: 2,
            marginBottom: 12,
            overflow: 'hidden',
        },
        timerBarFill: {
            height: 4,
            backgroundColor: colors.accent,
            borderRadius: 2,
        },
        timerActions: {
            flexDirection: 'row',
            gap: 8,
        },
        timerBtn: {
            flex: 1,
            padding: 8,
            borderRadius: 8,
            backgroundColor: colors.card,
            alignItems: 'center',
        },
        timerBtnText: {
            fontSize: 13,
            color: colors.textSecondary,
            fontWeight: '500',
        },
        timerSkip: {
            backgroundColor: colors.inputBg,
            borderWidth: 0.5,
            borderColor: colors.inputBorder,
        },
        timerSkipText: {
            color: colors.textMuted,
        },
        timerDoneText: {
            fontSize: 15,
            fontWeight: '500',
            color: colors.accentText,
            textAlign: 'center',
        },
        row: {
            marginBottom: 28,
        },
        label: {
            fontSize: 11,
            color: colors.textMuted,
            marginBottom: 10,
            textTransform: 'uppercase',
            letterSpacing: 0.6,
        },
        stepper: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 20,
        },
        stepBtn: {
            width: 40,
            height: 40,
            borderRadius: 10,
            backgroundColor: colors.surfaceMuted,
            alignItems: 'center',
            justifyContent: 'center',
        },
        stepLabel: {
            fontSize: 18,
            color: colors.text,
        },
        weightDisplay: {
            alignItems: 'center',
            minWidth: 100,
        },
        value: {
            fontSize: 32,
            fontWeight: '500',
            textAlign: 'center',
            color: colors.text,
            fontFamily: 'monospace',
        },
        perSide: {
            fontSize: 12,
            color: colors.textSecondary,
            marginTop: 2,
        },
        plateRow: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 10,
        },
        plateLabel: {
            fontSize: 13,
            color: colors.textSecondary,
        },
        plateValue: {
            fontSize: 13,
            fontWeight: '500',
            color: colors.text,
        },
        chipRow: {
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 8,
            marginBottom: 20,
        },
        failureChip: {
            borderWidth: 1,
            borderColor: colors.accent,
            borderRadius: 20,
            paddingVertical: 8,
            paddingHorizontal: 16,
            alignItems: 'center',
        },
        failureChipActive: {
            backgroundColor: colors.accentSoft,
        },
        failureChipText: {
            fontSize: 13,
            color: colors.accentText,
        },
        failureChipTextActive: {
            color: colors.accentText,
            fontWeight: '500',
        },
        noteChip: {
            borderWidth: 1,
            borderColor: colors.cardBorder,
            borderRadius: 20,
            paddingVertical: 8,
            paddingHorizontal: 14,
            alignItems: 'center',
        },
        noteChipText: {
            fontSize: 13,
            color: colors.textSecondary,
        },
        logBtn: {
            backgroundColor: colors.accent,
            padding: 15,
            borderRadius: 12,
            alignItems: 'center',
            marginBottom: 32,
        },
        logBtnText: {
            color: colors.accentOnFill,
            fontSize: 15,
            fontWeight: '500',
        },
        history: {
            marginTop: 8,
            paddingTop: 16,
            borderTopWidth: 0.5,
            borderTopColor: colors.divider,
        },
        historyTitle: {
            fontSize: 11,
            color: colors.textMuted,
            textTransform: 'uppercase',
            letterSpacing: 0.6,
            marginBottom: 8,
        },
        historyRow: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            paddingVertical: 7,
            borderTopWidth: 0.5,
            borderTopColor: colors.dividerSoft,
        },
        historyText: {
            fontSize: 13,
            color: colors.text,
            fontFamily: 'monospace',
        },
        historyDate: {
            fontSize: 12,
            color: colors.textMuted,
            fontFamily: 'monospace',
        },
        noteRow: {
            marginBottom: 12,
        },
        noteInput: {
            borderWidth: 1,
            borderColor: colors.inputBorder,
            backgroundColor: colors.inputBg,
            borderRadius: 10,
            padding: 12,
            fontSize: 14,
            color: colors.text,
            minHeight: 44,
        },
        bwToggle: {
            alignSelf: 'center',
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.cardBorder,
            backgroundColor: colors.surfaceMuted,
            marginBottom: 12,
        },
        bwToggleActive: {
            backgroundColor: colors.accentSoft,
            borderColor: colors.accent,
        },
        bwToggleText: {
            fontSize: 14,
            color: colors.textSecondary,
        },
        bwToggleTextActive: {
            color: colors.accentText,
            fontWeight: '500',
        },
    })
}