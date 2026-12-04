import { View, Text, StyleSheet, Pressable, Modal, ScrollView, Dimensions } from 'react-native'
import { useState, useMemo, useRef } from 'react'
type ScrollViewInstance = React.ComponentRef<typeof ScrollView>
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '@/context/themecontext'
import type { ThemeColors } from '@/utils/theme'
import type { SetRecord, Exercise } from '@/db/database'
import { totalBarbellWeight } from '@/db/database'
import { formatWeight, localDateKey, type Units } from '@/utils/settings'
import { WorkoutCompleteModal, type WorkoutSessionSummary } from '@/components/workoutcompletemodal'
import React from 'react'

const SESSION_GAP_MS = 2 * 60 * 60 * 1000 // 2 hours between sets starts a new session

type DayData = {
  dateKey: string
  volume: number
  sets: SetRecord[]
}

type Props = {
  sets: SetRecord[]
  exercises: Exercise[]
  units: Units
}

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

function effectiveWeight(set: SetRecord, exercises: Exercise[]): number {
  const ex = exercises.find(e => e.name === set.exercise)
  return ex?.type === 'barbell' ? totalBarbellWeight(set.weight) : set.weight
}

function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function ymOf(d: Date): number {
  return d.getFullYear() * 12 + d.getMonth()
}

function buildMonthGrid(year: number, month: number): (Date | null)[][] {
  const firstOfMonth = new Date(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const startDow = firstOfMonth.getDay()

  const cells: (Date | null)[] = [
    ...Array(startDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  const weeks: (Date | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

function formatDurationMs(ms: number): string {
  const totalMins = Math.round(ms / 60000)
  if (totalMins < 1) return '< 1m'
  const hours = Math.floor(totalMins / 60)
  const mins = totalMins % 60
  if (hours === 0) return `${mins}m`
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}

function buildSessionsForDay(
  dayData: DayData,
  exercises: Exercise[],
  units: Units
): WorkoutSessionSummary[] {
  const chronological = [...dayData.sets].sort((a, b) => {
    const byTime = a.logged_at.localeCompare(b.logged_at)
    return byTime !== 0 ? byTime : a.id - b.id
  })

  if (chronological.length === 0) return []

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

  const fullDateTitle = parseDateKey(dayData.dateKey).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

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

    const exerciseCounts: { name: string; sets: number }[] = []
    for (const s of cluster) {
      const existing = exerciseCounts.find(e => e.name === s.exercise)
      if (existing) {
        existing.sets += 1
      } else {
        exerciseCounts.push({ name: s.exercise, sets: 1 })
      }
    }

    const dayNames = Array.from(
      new Set(
        cluster
          .map(s => exercises.find(e => e.id === s.exercise_id)?.day)
          .filter((d): d is string => Boolean(d))
      )
    )

    const title =
      dayNames.length === 1
        ? dayNames[0]
        : clusters.length > 1
          ? `Workout ${idx + 1}`
          : fullDateTitle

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
      title,
      subtitle,
      exercises: exerciseCounts,
      duration,
      totalVolume: formatWeight(volume, units),
    }
  })
}

function volumeToIntensity(volume: number, max: number): 0 | 1 | 2 | 3 {
  if (volume === 0 || max === 0) return 0
  const ratio = volume / max
  if (ratio < 0.25) return 1
  if (ratio < 0.6) return 2
  return 3
}

export default function ActivityCalendar({ sets, exercises, units }: Props) {
  const { colors } = useTheme()
  const styles = makeStyles(colors)

  const today = new Date()
  const [selectedDay, setSelectedDay] = useState<DayData | null>(null)
  const [showSummaryModal, setShowSummaryModal] = useState(false)
  const horizontalScrollRef = useRef<ScrollViewInstance>(null)

  const byDate = useMemo(() => {
    const map: Record<string, SetRecord[]> = {}
    for (const set of sets) {
      const key = set.logged_at.slice(0, 10)
      if (!map[key]) map[key] = []
      map[key].push(set)
    }
    return map
  }, [sets])

  const currentYM = ymOf(today)
  const earliestYM = useMemo(() => {
    if (sets.length === 0) return currentYM
    const earliestLoggedAt = sets.reduce(
      (min, s) => (s.logged_at < min ? s.logged_at : min),
      sets[0].logged_at
    )
    return ymOf(new Date(earliestLoggedAt))
  }, [sets, currentYM])

  // Generate an array of all months from earliest recorded set up to current month
  const monthsList = useMemo(() => {
    const list: { year: number; month: number; label: string }[] = []

    let currY = Math.floor(earliestYM / 12)
    let currM = earliestYM % 12

    while (currY * 12 + currM <= currentYM) {
      const dateObj = new Date(currY, currM, 1)
      list.push({
        year: currY,
        month: currM,
        label: dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      })
      currM++
      if (currM > 11) {
        currM = 0
        currY++
      }
    }
    return list
  }, [earliestYM, currentYM])

  const [currentIndex, setCurrentIndex] = useState(monthsList.length - 1)

  const maxVol = useMemo(() => {
    const { year, month } = monthsList[currentIndex] ?? { year: today.getFullYear(), month: today.getMonth() }
    const weeks = buildMonthGrid(year, month)
    let max = 1
    for (const week of weeks) {
      for (const date of week) {
        if (!date) continue
        const dateKey = localDateKey(date)
        const daySets = byDate[dateKey] ?? []
        const vol = daySets.reduce((sum, s) => sum + effectiveWeight(s, exercises) * s.reps, 0)
        if (vol > max) max = vol
      }
    }
    return max
  }, [byDate, exercises, currentIndex, monthsList])

  const todayKey = localDateKey(today)

  const intensityColors = [
    colors.surfaceMuted,
    colors.accent + '55',
    colors.accent + 'aa',
    colors.accent,
  ]

  const screenWidth = Dimensions.get('window').width - 32 // Accounting for container padding

  const summarySessions = useMemo(
    () => (selectedDay ? buildSessionsForDay(selectedDay, exercises, units) : []),
    [selectedDay, exercises, units]
  )

  return (
    <View style={styles.wrap}>
      {/* Month Header showing current active month title */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => {
            if (currentIndex > 0) {
              const newIdx = currentIndex - 1
              setCurrentIndex(newIdx)
              horizontalScrollRef.current?.scrollTo({ x: newIdx * screenWidth, animated: true })
            }
          }}
          hitSlop={8}
          disabled={currentIndex === 0}
        >
          <Text style={[styles.navArrow, currentIndex === 0 && styles.navArrowDisabled]}>‹</Text>
        </Pressable>

        <Text style={styles.heading}>{monthsList[currentIndex]?.label ?? ''}</Text>

        <Pressable
          onPress={() => {
            if (currentIndex < monthsList.length - 1) {
              const newIdx = currentIndex + 1
              setCurrentIndex(newIdx)
              horizontalScrollRef.current?.scrollTo({ x: newIdx * screenWidth, animated: true })
            }
          }}
          hitSlop={8}
          disabled={currentIndex === monthsList.length - 1}
        >
          <Text style={[styles.navArrow, currentIndex === monthsList.length - 1 && styles.navArrowDisabled]}>›</Text>
        </Pressable>
      </View>

      <View style={styles.dowRow}>
        {DAY_LABELS.map((l, i) => (
          <View key={i} style={styles.dowCell}>
            <Text style={styles.dowText}>{l}</Text>
          </View>
        ))}
      </View>

      {/* Horizontally swipeable months container */}
      <ScrollView
        ref={horizontalScrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => {
          const offsetX = event.nativeEvent.contentOffset.x
          const index = Math.round(offsetX / screenWidth)
          setCurrentIndex(index)
        }}
        contentOffset={{ x: (monthsList.length - 1) * screenWidth, y: 0 }}
      >
        {monthsList.map((mObj) => {
          const weeks = buildMonthGrid(mObj.year, mObj.month)
          return (
            <View key={`${mObj.year}-${mObj.month}`} style={{ width: screenWidth }}>
              {weeks.map((week, wi) => (
                <View key={wi} style={styles.weekRow}>
                  {week.map((date, di) => {
                    if (!date) return <View key={di} style={styles.cell} />

                    const dateKey = localDateKey(date)
                    const daySets = byDate[dateKey] ?? []
                    const volume = daySets.reduce((sum, s) => sum + effectiveWeight(s, exercises) * s.reps, 0)
                    const intensity = volumeToIntensity(volume, maxVol)
                    const isToday = dateKey === todayKey
                    const onFilledCell = intensity >= 2
                    const numberColor = onFilledCell
                      ? colors.accentOnFill
                      : isToday
                        ? colors.accent
                        : colors.textMuted
                    const todayBorderColor = onFilledCell ? colors.accentOnFill : colors.accent

                    return (
                      <Pressable
                        key={dateKey}
                        style={[
                          styles.cell,
                          styles.cellFilled,
                          { backgroundColor: intensityColors[intensity] },
                          isToday && { borderWidth: 1.5, borderColor: todayBorderColor },
                        ]}
                        onPress={() => {
                          if (daySets.length === 0) {
                            setSelectedDay(null)
                            return
                          }
                          const chronological = [...daySets].sort(
                            (a, b) => a.logged_at.localeCompare(b.logged_at)
                          )
                          setSelectedDay({ dateKey, volume, sets: chronological })
                        }}
                      >
                        <Text style={[
                          styles.cellText,
                          { color: numberColor },
                          isToday && styles.cellTextToday,
                        ]}>
                          {date.getDate()}
                        </Text>
                      </Pressable>
                    )
                  })}
                </View>
              ))}
            </View>
          )
        })}
      </ScrollView>

      <View style={styles.legend}>
        <Text style={styles.legendLabel}>Less</Text>
        {intensityColors.map((c, i) => (
          <View key={i} style={[styles.legendDot, { backgroundColor: c }]} />
        ))}
        <Text style={styles.legendLabel}>More</Text>
      </View>

      <Modal
        visible={!!selectedDay && !showSummaryModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowSummaryModal(false)
          setSelectedDay(null)
        }}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              setShowSummaryModal(false)
              setSelectedDay(null)
            }}
          />
          <View style={styles.sheet}>
            {selectedDay && (
              <>
                <Text style={styles.sheetDate}>
                  {parseDateKey(selectedDay.dateKey).toLocaleDateString('en-US', {
                    weekday: 'long', month: 'long', day: 'numeric',
                  })}
                </Text>
                <Text style={styles.sheetVolume}>
                  {formatWeight(selectedDay.volume, units)} total volume
                </Text>
                <ScrollView style={styles.sheetScroll}>
                  {(() => {
                    const byExercise: Record<string, SetRecord[]> = {}
                    for (const s of selectedDay.sets) {
                      if (!byExercise[s.exercise]) byExercise[s.exercise] = []
                      byExercise[s.exercise].push(s)
                    }
                    return Object.entries(byExercise).map(([exName, exSets]) => {
                      const ex = exercises.find(e => e.name === exName)
                      return (
                        <View key={exName} style={styles.sheetExercise}>
                          <Text style={styles.sheetExName}>{exName}</Text>
                          {exSets.map((s, i) => {
                            const w = ex?.type === 'barbell'
                              ? totalBarbellWeight(s.weight)
                              : s.weight
                            return (
                              <Text key={s.id} style={styles.sheetSet}>
                                Set {i + 1}:{' '}
                                {ex?.type === 'bodyweight'
                                  ? s.weight > 0
                                    ? `BW + ${formatWeight(s.weight, units)}`
                                    : 'BW'
                                  : formatWeight(w, units)
                                } × {s.reps}
                                {s.to_failure === 1 ? ' · failure' : ''}
                                {s.note ? ` · "${s.note}"` : ''}
                              </Text>
                            )
                          })}
                        </View>
                      )
                    })
                  })()}
                </ScrollView>
                <Pressable style={styles.sheetSummaryBtn} onPress={() => setShowSummaryModal(true)}>
                  <Ionicons name="trophy-outline" size={16} color={colors.accentOnFill} />
                  <Text style={styles.sheetSummaryBtnText}>View Summary Card</Text>
                </Pressable>

                <Pressable
                  style={styles.sheetClose}
                  onPress={() => {
                    setShowSummaryModal(false)
                    setSelectedDay(null)
                  }}
                >
                  <Text style={styles.sheetCloseText}>Close</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>

      <WorkoutCompleteModal
        visible={showSummaryModal && summarySessions.length > 0}
        sessions={summarySessions}
        onDone={() => setShowSummaryModal(false)}
      />
    </View>
  )
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      marginBottom: 24,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
    },
    heading: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
    },
    navArrow: {
      fontSize: 20,
      color: colors.textSecondary,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    navArrowDisabled: {
      color: colors.textMuted,
      opacity: 0.4,
    },
    dowRow: {
      flexDirection: 'row',
      marginBottom: 6,
      gap: 6,
    },
    dowCell: {
      flex: 1,
      alignItems: 'center',
    },
    dowText: {
      fontSize: 11,
      color: colors.textMuted,
    },
    weekRow: {
      flexDirection: 'row',
      gap: 6,
      marginBottom: 6,
    },
    cell: {
      flex: 1,
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 8,
    },
    cellFilled: {
      borderWidth: 0,
    },
    cellText: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: 'center',
    },
    cellTextToday: {
      fontWeight: '600',
    },
    legend: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 10,
    },
    legendLabel: {
      fontSize: 11,
      color: colors.textMuted,
    },
    legendDot: {
      width: 14,
      height: 14,
      borderRadius: 3,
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
      padding: 24,
      paddingBottom: 40,
      maxHeight: '70%',
    },
    sheetDate: {
      fontSize: 17,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 4,
    },
    sheetVolume: {
      fontSize: 13,
      color: colors.accentText,
      marginBottom: 16,
    },
    sheetScroll: {
      marginBottom: 16,
    },
    sheetExercise: {
      marginBottom: 14,
    },
    sheetExName: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.text,
      marginBottom: 4,
    },
    sheetSet: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 20,
      fontFamily: 'monospace',
    },
    sheetSummaryBtn: {
      flexDirection: 'row',
      backgroundColor: colors.accent,
      padding: 14,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginBottom: 10,
    },
    sheetSummaryBtnText: {
      color: colors.accentOnFill,
      fontSize: 15,
      fontWeight: '500',
    },
    sheetClose: {
      backgroundColor: colors.surfaceMuted,
      padding: 14,
      borderRadius: 12,
      alignItems: 'center',
    },
    sheetCloseText: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '500',
    },
  })
}