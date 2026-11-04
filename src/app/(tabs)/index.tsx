import {
  Text, StyleSheet, Pressable, SectionList, View,
  TextInput, Modal, KeyboardAvoidingView, Platform
} from 'react-native'
import { useRouter, useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import Feather from '@expo/vector-icons/Feather'
import {
  setupDatabase, getExercises, deleteExercise, addExercise,
  totalBarbellWeight, getDays, addDay, deleteDay, renameDay,
  getAllSets, type Exercise,
} from '@/db/database'
import { getUnits, formatWeight, localDateKey, type Units } from '@/utils/settings'
import {
  getActiveWorkoutDay, clearWorkoutState, getWorkoutDuration, getForceEndedExerciseIds,
  getBetweenExerciseRestEndTime, cancelBetweenExerciseRest,
} from '@/utils/notifications'
import ConfirmDialog from '@/components/confirmdialog'
import CompletionRing from '@/components/completionring'
import { WorkoutCompleteModal } from '@/components/workoutcompletemodal'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'
import React from 'react'

export default function ExerciseList() {
  const router = useRouter()
  const { colors } = useTheme()
  const styles = makeStyles(colors)

  const [exercises, setExercises] = useState<Exercise[]>([])
  const [days, setDays] = useState<string[]>([])
  const [units, setUnits] = useState<Units>('lbs')
  const [addDayModal, setAddDayModal] = useState(false)
  const [newDayName, setNewDayName] = useState('')
  const [renameDayModal, setRenameDayModal] = useState(false)
  const [renameDayTarget, setRenameDayTarget] = useState<string | null>(null)
  const [renameDayValue, setRenameDayValue] = useState('')

  const [exerciseMenuTarget, setExerciseMenuTarget] = useState<Exercise | null>(null)
  const [dayMenuTarget, setDayMenuTarget] = useState<string | null>(null)
  const [deleteExerciseTarget, setDeleteExerciseTarget] = useState<Exercise | null>(null)
  const [deleteDayTarget, setDeleteDayTarget] = useState<string | null>(null)
  const [todaysCounts, setTodaysCounts] = useState<Record<number, number>>({})
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  const [activeWorkoutDay, setActiveWorkoutDay] = useState<string | null>(null)
  const [finishedExerciseIds, setFinishedExerciseIds] = useState<number[]>([])
  const [showEndWorkoutConfirm, setShowEndWorkoutConfirm] = useState(false)

  // Rest between exercises: end timestamp (ms) while one is running, plus a
  // ticking "now" so the banner counts down.
  const [betweenEnd, setBetweenEnd] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [completeModal, setCompleteModal] = useState<{
    day: string
    exercises: { name: string; sets: number }[]
    duration: string
  } | null>(null)

  useEffect(() => {
    setupDatabase()
  }, [])

  useFocusEffect(
    useCallback(() => {
      refresh()
    }, [])
  )

  function refresh() {
    const fetchedDays = getDays()
    setExercises(getExercises())
    setDays(fetchedDays)
    getUnits().then(setUnits)

    const today = localDateKey(new Date())
    const counts: Record<number, number> = {}
    for (const set of getAllSets()) {
      if (set.logged_at.slice(0, 10) !== today) continue
      counts[set.exercise_id] = (counts[set.exercise_id] ?? 0) + 1
    }
    setTodaysCounts(counts)
    getActiveWorkoutDay().then(setActiveWorkoutDay)
    getForceEndedExerciseIds().then(setFinishedExerciseIds)
    getBetweenExerciseRestEndTime().then(end => {
      // A rest that ended long ago is stale, so don't resurrect its banner
      if (end && Date.now() - end > 5 * 60 * 1000) {
        cancelBetweenExerciseRest()
        setBetweenEnd(null)
      } else {
        setBetweenEnd(end)
      }
    })

    // Start collapsed by default (true), but preserve any user changes made during the session
    setCollapsed(prev => {
      const next = { ...prev }
      for (const d of fetchedDays) {
        if (next[d] === undefined) next[d] = true
      }
      return next
    })
  }

  useEffect(() => {
    if (!betweenEnd) return
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [betweenEnd])

  function dismissBetweenRest() {
    setBetweenEnd(null)
    cancelBetweenExerciseRest()
  }

  function toggleSection(title: string) {
    setCollapsed(prev => ({ ...prev, [title]: !prev[title] }))
  }

  function confirmDeleteExercise() {
    if (!deleteExerciseTarget) return
    deleteExercise(deleteExerciseTarget.id)
    setDeleteExerciseTarget(null)
    refresh()
  }

  function confirmDeleteDay() {
    if (!deleteDayTarget) return
    deleteDay(deleteDayTarget)
    setDeleteDayTarget(null)
    refresh()
  }

  function handleAddDay() {
    const name = newDayName.trim()
    if (!name) return
    addDay(name)
    setNewDayName('')
    setAddDayModal(false)
    refresh()
  }

  function handleRenameDay() {
    const newName = renameDayValue.trim()
    if (!newName || !renameDayTarget) return
    renameDay(renameDayTarget, newName)
    setRenameDayModal(false)
    setRenameDayTarget(null)
    setRenameDayValue('')
    refresh()
  }

  function duplicateExercise(item: Exercise) {
    addExercise(item.name, item.day, item.sets, item.weights, item.type, item.scheme)
    setExerciseMenuTarget(null)
    refresh()
  }

  // Manual escape hatch: end the active workout right now, regardless of
  // whether every exercise in the day has hit its planned sets. Lives here
  // rather than on the Log screen since "end the workout" is a day-level
  // decision, not something tied to whichever single exercise you happen to
  // be looking at.
  async function endWorkoutNow() {
    setShowEndWorkoutConfirm(false)
    if (!activeWorkoutDay) return

    const durationStr = await getWorkoutDuration()
    await clearWorkoutState()

    const dayExercises = exercises.filter(e => e.day === activeWorkoutDay)
    const summary = dayExercises.map(e => ({
      name: e.name,
      sets: todaysCounts[e.id] ?? 0,
    }))

    setActiveWorkoutDay(null)
    setCompleteModal({ day: activeWorkoutDay, exercises: summary, duration: durationStr })
  }

  const sections = days.map(day => {
    const dayExercises = exercises.filter(e => e.day === day)
    const completedToday = dayExercises.filter(
      e => finishedExerciseIds.includes(e.id) || (todaysCounts[e.id] ?? 0) >= e.sets
    ).length
    const isCollapsed = collapsed[day] ?? false

    return {
      title: day,
      data: isCollapsed ? [] : dayExercises,
      completedToday,
      totalToday: dayExercises.length,
      isCollapsed,
    }
  })

  const isEmpty = days.length === 0

  return (
    <View style={styles.outer}>
      {betweenEnd !== null && (
        <View style={styles.restBanner}>
          <Feather name="clock" size={16} color={colors.accentText} />
          <Text style={styles.restBannerText}>
            {now >= betweenEnd
              ? 'Rest complete. Pick your next exercise.'
              : `Rest  ${Math.floor(Math.ceil((betweenEnd - now) / 1000) / 60)}:${String(Math.ceil((betweenEnd - now) / 1000) % 60).padStart(2, '0')}`}
          </Text>
          <Pressable hitSlop={10} onPress={dismissBetweenRest}>
            <Feather name="x" size={16} color={colors.textSecondary} />
          </Pressable>
        </View>
      )}
      <SectionList
        style={styles.container}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled
        sections={sections}
        keyExtractor={item => item.id.toString()}
        renderSectionHeader={({ section }) => {
          const dayExpanded = dayMenuTarget === section.title
          const dayProgress = section.totalToday > 0 ? section.completedToday / section.totalToday : 0
          return (
            <View style={styles.sectionHeaderWrap}>
              <View style={styles.sectionHeader}>
                <Pressable
                  style={styles.sectionTitleRow}
                  onPress={() => toggleSection(section.title)}
                >
                  {section.totalToday > 0 && (
                    <CompletionRing
                      progress={dayProgress}
                      size={36}
                      strokeWidth={4}
                      color={colors.accent}
                      trackColor={colors.surfaceMuted}
                      onColor={colors.accentOnFill}
                      label={`${section.completedToday}/${section.totalToday}`}
                    />
                  )}
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  <Feather
                    name={section.isCollapsed ? 'chevron-down' : 'chevron-up'}
                    size={16}
                    color={colors.textMuted}
                    style={{ marginLeft: 4 }}
                  />
                </Pressable>
                <Pressable
                  style={styles.sectionMenu}
                  onPress={() => setDayMenuTarget(dayExpanded ? null : section.title)}
                >
                  <Feather
                    name={dayExpanded ? 'chevron-up' : 'more-horizontal'}
                    size={16}
                    color={dayExpanded ? colors.accent : colors.textSecondary}
                  />
                </Pressable>
              </View>

              {dayExpanded && (
                <View style={styles.dropdown}>
                  {activeWorkoutDay === section.title && (
                    <Pressable
                      style={styles.dropdownRow}
                      onPress={() => {
                        setDayMenuTarget(null)
                        setShowEndWorkoutConfirm(true)
                      }}
                    >
                      <Feather name="stop-circle" size={14} color={colors.danger} />
                      <Text style={[styles.dropdownText, styles.dropdownTextDanger]}>End Workout</Text>
                    </Pressable>
                  )}<Pressable
                    style={styles.dropdownRow}
                    onPress={() => {
                      setDayMenuTarget(null)
                      setRenameDayTarget(section.title)
                      setRenameDayValue(section.title)
                      setRenameDayModal(true)
                    }}
                  >
                    <Feather name="edit-2" size={14} color={colors.accentText} />
                    <Text style={styles.dropdownText}>Rename</Text>
                  </Pressable>
                  <Pressable
                    style={styles.dropdownRow}
                    onPress={() => {
                      setDayMenuTarget(null)
                      router.push(`/reorder-exercises?day=${encodeURIComponent(section.title)}` as any)
                    }}
                  >
                    <Feather name="list" size={14} color={colors.accentText} />
                    <Text style={styles.dropdownText}>Reorder exercises</Text>
                  </Pressable>
                  <Pressable
                    style={styles.dropdownRow}
                    onPress={() => {
                      setDayMenuTarget(null)
                      setDeleteDayTarget(section.title)
                    }}
                  >
                    <Feather name="trash-2" size={14} color={colors.danger} />
                    <Text style={[styles.dropdownText, styles.dropdownTextDanger]}>Delete day</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )
        }}
        renderItem={({ item }: { item: Exercise }) => {
          const doneCount = todaysCounts[item.id] ?? 0
          const isFinishedEarly = finishedExerciseIds.includes(item.id)
          const exerciseExpanded = exerciseMenuTarget?.id === item.id
          const exerciseProgress = isFinishedEarly ? 1 : (item.sets > 0 ? doneCount / item.sets : 0)

          return (
            <View style={styles.itemWrap}>
              <Pressable
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                onPress={() => {
                  dismissBetweenRest()
                  router.push(`/log?id=${item.id}` as any)
                }}
              >
                <View style={{ opacity: (doneCount > 0 || isFinishedEarly) ? 1 : 0 }}>
                  <CompletionRing
                    progress={exerciseProgress}
                    size={20}
                    strokeWidth={2.5}
                    color={colors.accent}
                    trackColor={colors.surfaceMuted}
                    onColor={colors.accentOnFill}
                  />
                </View>
                <View style={styles.rowLeft}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.detail}>
                    {item.sets} {item.sets === 1 ? 'set' : 'sets'}
                    {' · '}{item.scheme.replace('_', ' ')}
                    {item.type === 'barbell' ? ' · barbell' : ''}
                    {item.type === 'bodyweight' ? ' · bodyweight' : ''}
                  </Text>
                </View>
                <View style={styles.rowRight}>
                  {item.weights.map((w, i) => (
                    <Text key={i} style={styles.weight}>
                      {item.type === 'barbell'
                        ? formatWeight(totalBarbellWeight(w), units)
                        : item.type === 'bodyweight'
                          ? (w === 0 ? 'BW' : `BW + ${formatWeight(w, units)}`)
                          : formatWeight(w, units)
                      }
                    </Text>
                  ))}
                </View>
                <Pressable
                  hitSlop={8}
                  style={styles.menuBtn}
                  onPress={() => setExerciseMenuTarget(exerciseExpanded ? null : item)}
                >
                  <Feather
                    name={exerciseExpanded ? 'chevron-up' : 'more-horizontal'}
                    size={16}
                    color={exerciseExpanded ? colors.accent : colors.textSecondary}
                  />
                </Pressable>
              </Pressable>

              {exerciseExpanded && (
                <View style={styles.dropdown}>
                  <Pressable
                    style={styles.dropdownRow}
                    onPress={() => {
                      setExerciseMenuTarget(null)
                      router.push(`/edit-exercise?id=${item.id}` as any)
                    }}
                  >
                    <Feather name="edit-2" size={14} color={colors.accentText} />
                    <Text style={styles.dropdownText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    style={styles.dropdownRow}
                    onPress={() => duplicateExercise(item)}
                  >
                    <Feather name="copy" size={14} color={colors.accentText} />
                    <Text style={styles.dropdownText}>Duplicate</Text>
                  </Pressable>
                  <Pressable
                    style={styles.dropdownRow}
                    onPress={() => {
                      setExerciseMenuTarget(null)
                      setDeleteExerciseTarget(item)
                    }}
                  >
                    <Feather name="trash-2" size={14} color={colors.danger} />
                    <Text style={[styles.dropdownText, styles.dropdownTextDanger]}>Delete</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )
        }}
        renderSectionFooter={({ section }) => (
          !section.isCollapsed ? (
            <Pressable
              style={styles.addExerciseBtn}
              onPress={() => router.push(`/library?day=${encodeURIComponent(section.title)}` as any)}
            >
              <Text style={styles.addExerciseBtnText}>+ Add exercise</Text>
            </Pressable>
          ) : null
        )}
        ListEmptyComponent={
          isEmpty ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Welcome to GymTracker</Text>
              <Text style={styles.emptyText}>
                Start by adding a training day, then add exercises to it.
              </Text>
            </View>
          ) : undefined
        }
        ListFooterComponent={<View style={{ height: 130 }} />}
      />

      <View style={styles.addDayBar}>
        <Pressable style={styles.addDayBtn} onPress={() => setAddDayModal(true)}>
          <Text style={styles.addDayBtnText}>+ Add day</Text>
        </Pressable>
        <Pressable
          style={styles.reorderBtn}
          onPress={() => router.push('/reorder-days' as any)}
        >
          <Feather name="move" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>

      {/* Modals and Dialogs */}
      <Modal visible={addDayModal} transparent animationType="slide">
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modal}>
              <Text style={styles.modalTitle}>New training day</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. Push Day, Legs, Upper..."
                placeholderTextColor={colors.textMuted}
                value={newDayName}
                onChangeText={setNewDayName}
                autoFocus
              />
              <View style={styles.modalBtns}>
                <Pressable
                  style={styles.modalCancel}
                  onPress={() => {
                    setAddDayModal(false)
                    setNewDayName('')
                  }}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.modalSave} onPress={handleAddDay}>
                  <Text style={styles.modalSaveText}>Add</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={renameDayModal} transparent animationType="slide">
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modal}>
              <Text style={styles.modalTitle}>Rename day</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Day name..."
                placeholderTextColor={colors.textMuted}
                value={renameDayValue}
                onChangeText={setRenameDayValue}
                autoFocus
              />
              <View style={styles.modalBtns}>
                <Pressable
                  style={styles.modalCancel}
                  onPress={() => {
                    setRenameDayModal(false)
                    setRenameDayTarget(null)
                    setRenameDayValue('')
                  }}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.modalSave} onPress={handleRenameDay}>
                  <Text style={styles.modalSaveText}>Rename</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <ConfirmDialog
        visible={!!deleteExerciseTarget}
        title="Remove exercise"
        message={deleteExerciseTarget ? `Remove ${deleteExerciseTarget.name} from your program?` : undefined}
        confirmLabel="Remove"
        destructive
        onConfirm={confirmDeleteExercise}
        onCancel={() => setDeleteExerciseTarget(null)}
      />

      <ConfirmDialog
        visible={!!deleteDayTarget}
        title="Delete day"
        message={deleteDayTarget ? `Delete "${deleteDayTarget}" and all its exercises?` : undefined}
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDeleteDay}
        onCancel={() => setDeleteDayTarget(null)}
      />

      <ConfirmDialog
        visible={showEndWorkoutConfirm}
        title="End workout"
        message="This ends your workout now, even if you haven't finished every exercise. Sets you've already logged are kept."
        confirmLabel="End Workout"
        destructive
        onConfirm={endWorkoutNow}
        onCancel={() => setShowEndWorkoutConfirm(false)}
      />

      <WorkoutCompleteModal
        visible={!!completeModal}
        day={completeModal?.day ?? ''}
        exercises={completeModal?.exercises ?? []}
        duration={completeModal?.duration ?? '0m'}
        onDone={() => {
          setCompleteModal(null)
          refresh()
        }}
      />
    </View>
  )
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    outer: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    container: {
      flex: 1,
    },
    restBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginHorizontal: 16,
      marginTop: 12,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 12,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    restBannerText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: colors.accentText,
      fontVariant: ['tabular-nums'],
    },
    listContent: {
      padding: 16,
    },
    sectionHeaderWrap: {
      backgroundColor: colors.bg,
      marginBottom: 8,
      zIndex: 10,
    },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 8,
    },
    sectionTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
    },
    sectionTitle: {
      fontSize: 19,
      fontWeight: '700',
      color: colors.text,
    },
    sectionMenu: {
      padding: 6,
    },
    endWorkoutShortcut: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: colors.surfaceMuted,
      marginRight: 4,
    },
    endWorkoutShortcutText: {
      fontSize: 13,
      color: colors.danger,
      fontWeight: '500',
    },
    dropdown: {
      backgroundColor: colors.surfaceMuted,
      borderRadius: 12,
      paddingVertical: 4,
      marginBottom: 10,
    },
    dropdownRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      paddingVertical: 11,
      paddingHorizontal: 14,
    },
    dropdownText: {
      fontSize: 13,
      color: colors.accentText,
    },
    dropdownTextDanger: {
      color: colors.danger,
    },
    itemWrap: {
      marginBottom: 4,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 12,
      borderTopWidth: 0.5,
      borderTopColor: colors.dividerSoft,
    },
    rowPressed: {
      opacity: 0.6,
    },
    rowLeft: {
      flex: 1,
    },
    name: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.text,
    },
    detail: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    rowRight: {
      alignItems: 'flex-end',
      gap: 2,
    },
    weight: {
      fontSize: 13,
      color: colors.textSecondary,
      fontFamily: 'monospace',
    },
    menuBtn: {
      padding: 4,
    },
    addExerciseBtn: {
      marginTop: 4,
      marginBottom: 28,
      padding: 12,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderStyle: 'dashed',
      alignItems: 'center',
    },
    addExerciseBtnText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    addDayBar: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: colors.bg,
      borderTopWidth: 0.5,
      borderTopColor: colors.divider,
      paddingHorizontal: 24,
      paddingTop: 16,
      paddingBottom: 32,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    addDayBtn: {
      flex: 1,
      backgroundColor: colors.accent,
      padding: 16,
      borderRadius: 14,
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 10,
      elevation: 6,
    },
    addDayBtnText: {
      color: colors.accentOnFill,
      fontSize: 16,
      fontWeight: '500',
    },
    reorderBtn: {
      width: 52,
      height: 52,
      borderRadius: 14,
      backgroundColor: colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    empty: {
      alignItems: 'center',
      paddingTop: 80,
      paddingHorizontal: 32,
    },
    emptyTitle: {
      fontSize: 20,
      fontWeight: '500',
      color: colors.text,
      marginBottom: 10,
      textAlign: 'center',
    },
    emptyText: {
      fontSize: 15,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 22,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      justifyContent: 'flex-end',
    },
    modal: {
      backgroundColor: colors.bg,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: 24,
      paddingBottom: 40,
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: '500',
      color: colors.text,
      marginBottom: 16,
    },
    modalInput: {
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      borderRadius: 10,
      padding: 14,
      fontSize: 15,
      color: colors.text,
      marginBottom: 16,
    },
    modalBtns: {
      flexDirection: 'row',
      gap: 10,
    },
    modalCancel: {
      flex: 1,
      padding: 14,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      alignItems: 'center',
    },
    modalCancelText: {
      fontSize: 15,
      color: colors.textSecondary,
    },
    modalSave: {
      flex: 1,
      padding: 14,
      borderRadius: 10,
      backgroundColor: colors.accent,
      alignItems: 'center',
    },
    modalSaveText: {
      fontSize: 15,
      color: colors.accentOnFill,
      fontWeight: '500',
    },
  })
}