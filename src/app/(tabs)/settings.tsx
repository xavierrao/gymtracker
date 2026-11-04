import React, { useEffect, useState } from 'react'
import { View, Text, StyleSheet, ScrollView, Pressable, Switch, Platform, Alert } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import DateTimePicker from '@react-native-community/datetimepicker'
import Constants from 'expo-constants'
import { useTheme } from '@/context/themecontext'
import { ACCENT_PALETTES, type ThemeColors } from '@/utils/theme'
import { seedDatabase, clearSeedData } from '@/db/database'
import {
  getUnits,
  setUnits as persistUnits,
  getBetweenExerciseRest,
  setBetweenExerciseRest,
  type Units,
  type ThemeMode,
  type AccentColor,
} from '@/utils/settings'
import {
  scheduleBodyWeightReminders,
  cancelBodyWeightReminders,
  getBodyWeightReminderSettings,
  requestNotificationPermission,
} from '@/utils/notifications'

// JS Weekday values: 0 = Sun, 1 = Mon, ..., 6 = Sat
const DAYS = [
  { label: 'S', value: 0 },
  { label: 'M', value: 1 },
  { label: 'T', value: 2 },
  { label: 'W', value: 3 },
  { label: 'T', value: 4 },
  { label: 'F', value: 5 },
  { label: 'S', value: 6 },
]

export default function SettingsScreen() {
  const { colors, mode, resolvedTheme, accent, setMode, setAccent } = useTheme()
  const router = useRouter()
  const styles = makeStyles(colors)

  const [units, setUnitsState] = useState<Units>('lbs')
  const [betweenRest, setBetweenRest] = useState(0)

  const appVersion = Constants.expoConfig?.version ?? '1.0.0'

  // Body weight reminder states
  const [reminderEnabled, setReminderEnabled] = useState(false)
  const [selectedDays, setSelectedDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6])

  // Time picker states
  const [hasSavedTime, setHasSavedTime] = useState(false)
  const [isEditingTime, setIsEditingTime] = useState(false)
  const [tempTime, setTempTime] = useState<Date>(() => {
    const d = new Date()
    d.setHours(8, 0, 0, 0)
    return d
  })
  const [savedTime, setSavedTime] = useState<Date>(() => {
    const d = new Date()
    d.setHours(8, 0, 0, 0)
    return d
  })

  useEffect(() => {
    getUnits().then(setUnitsState)
    getBetweenExerciseRest().then(setBetweenRest)

    // Load saved notification settings
    getBodyWeightReminderSettings().then((settings) => {
      if (settings && settings.days.length > 0) {
        setReminderEnabled(true)
        setSelectedDays(settings.days)

        const date = new Date()
        date.setHours(settings.hour, settings.minute, 0, 0)
        setSavedTime(date)
        setTempTime(date)
        setHasSavedTime(true)
      } else {
        setReminderEnabled(false)
        setHasSavedTime(false)
      }
    })
  }, [])

  // 0 = off. From off, + jumps straight to 1:00; stepping down past 0:15 turns it off.
  function changeBetweenRest(delta: number) {
    let next = betweenRest === 0 ? (delta > 0 ? 60 : 0) : Math.min(600, betweenRest + delta)
    if (next < 15) next = 0
    setBetweenRest(next)
    setBetweenExerciseRest(next)
  }

  function handleUnitChange(newUnits: Units) {
    setUnitsState(newUnits)
    persistUnits(newUnits)
  }

  async function handleSeedDemoData() {
    await seedDatabase()
    Alert.alert('Demo data added', 'A few weeks of sample workouts and body weight entries have been added.')
  }

  function handleClearDemoData() {
    Alert.alert(
      'Clear demo data?',
      "This removes only the sample data Seed Demo Data added — anything you've logged yourself is untouched.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            const cleared = await clearSeedData()
            Alert.alert(cleared ? 'Demo data cleared' : 'Nothing to clear', cleared ? '' : "No demo data was found — it may already be cleared, or you haven't seeded yet.")
          },
        },
      ]
    )
  }

  // Toggle reminder on/off
  async function handleToggleReminder(enabled: boolean) {
    if (enabled) {
      const hasPermission = await requestNotificationPermission()
      if (!hasPermission) {
        setReminderEnabled(false)
        return
      }

      setReminderEnabled(true)
      if (hasSavedTime) {
        await scheduleBodyWeightReminders(
          selectedDays,
          savedTime.getHours(),
          savedTime.getMinutes()
        )
      } else {
        setIsEditingTime(true)
      }
    } else {
      setReminderEnabled(false)
      setIsEditingTime(false)
      await cancelBodyWeightReminders()
    }
  }

  // Toggle specific day
  async function handleDayToggle(dayValue: number) {
    let updatedDays: number[]
    if (selectedDays.includes(dayValue)) {
      updatedDays = selectedDays.filter((d) => d !== dayValue)
    } else {
      updatedDays = [...selectedDays, dayValue].sort((a, b) => a - b)
    }

    setSelectedDays(updatedDays)

    if (updatedDays.length === 0) {
      setReminderEnabled(false)
      await cancelBodyWeightReminders()
    } else if (reminderEnabled && hasSavedTime) {
      await scheduleBodyWeightReminders(
        updatedDays,
        savedTime.getHours(),
        savedTime.getMinutes()
      )
    }
  }

  // Handle Wheel Value Changes
  function handleValueChange(_event: any, selectedDate?: Date) {
    if (selectedDate) {
      setTempTime(selectedDate)
    }
  }

  function handleDismiss() {
    if (Platform.OS === 'android') {
      setIsEditingTime(false)
    }
  }

  // Save selected time and schedule reminder
  async function handleSaveTime() {
    setSavedTime(tempTime)
    setHasSavedTime(true)
    setIsEditingTime(false)

    if (reminderEnabled) {
      await scheduleBodyWeightReminders(
        selectedDays,
        tempTime.getHours(),
        tempTime.getMinutes()
      )
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      {/* Units Selection */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Units</Text>
        <View style={styles.optionRow}>
          {(['lbs', 'kg'] as Units[]).map((u) => {
            const isSelected = units === u
            return (
              <Pressable
                key={u}
                style={[styles.segmentBtn, isSelected && styles.segmentBtnActive]}
                onPress={() => handleUnitChange(u)}
              >
                <Text style={[styles.segmentText, isSelected && styles.segmentTextActive]}>
                  {u.toUpperCase()}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {/* Rest Between Exercises */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Rest Between Exercises</Text>
        <View style={styles.restStepper}>
          <Pressable style={styles.restStepBtn} onPress={() => changeBetweenRest(-15)}>
            <Text style={styles.restStepBtnText}>- 15s</Text>
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.restValue}>
              {betweenRest === 0
                ? 'Off'
                : `${Math.floor(betweenRest / 60)}:${String(betweenRest % 60).padStart(2, '0')}`}
            </Text>
            <Text style={styles.restHint}>
              {betweenRest === 0 ? 'no timer after finishing an exercise' : 'timer after finishing an exercise'}
            </Text>
          </View>
          <Pressable style={styles.restStepBtn} onPress={() => changeBetweenRest(15)}>
            <Text style={styles.restStepBtnText}>+ 15s</Text>
          </Pressable>
        </View>
      </View>

      {/* Theme Mode Selection */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Theme Mode</Text>
        <View style={styles.optionRow}>
          {(['light', 'dark', 'system'] as ThemeMode[]).map((m) => {
            const isSelected = mode === m
            return (
              <Pressable
                key={m}
                style={[styles.segmentBtn, isSelected && styles.segmentBtnActive]}
                onPress={() => setMode(m)}
              >
                <Text style={[styles.segmentText, isSelected && styles.segmentTextActive]}>
                  {m.charAt(0).toUpperCase() + m.slice(1)}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {/* Accent Color Selection */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Accent Color</Text>
        <View style={styles.accentGrid}>
          {(Object.keys(ACCENT_PALETTES) as AccentColor[]).map((key) => {
            const palette = ACCENT_PALETTES[key][resolvedTheme]
            const isSelected = accent === key

            return (
              <Pressable
                key={key}
                style={[styles.colorChip, isSelected && styles.colorChipSelected]}
                onPress={() => setAccent(key)}
              >
                <View style={[styles.colorDot, { backgroundColor: palette.accent }]} />
                <Text style={[styles.colorLabel, isSelected && styles.colorLabelSelected]}>
                  {ACCENT_PALETTES[key].name}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {/* Body Weight Reminder */}
      <View style={styles.section}>
        <View style={styles.toggleRow}>
          <Text style={styles.sectionTitleNoMargin}>Body Weight Reminder</Text>
          <Switch
            value={reminderEnabled}
            onValueChange={handleToggleReminder}
            trackColor={{ false: colors.surfaceMuted, true: colors.accent }}
            thumbColor={colors.card}
          />
        </View>

        {reminderEnabled && (
          <View style={styles.reminderContent}>
            {/* Day Selector */}
            <Text style={styles.subLabel}>Repeat Days</Text>
            <View style={styles.daysRow}>
              {DAYS.map((day) => {
                const isSelected = selectedDays.includes(day.value)
                return (
                  <Pressable
                    key={day.value}
                    style={[
                      styles.dayCircle,
                      isSelected && styles.dayCircleSelected,
                    ]}
                    onPress={() => handleDayToggle(day.value)}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isSelected && styles.dayTextSelected,
                      ]}
                    >
                      {day.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            {/* Reminder Time Section */}
            <Text style={styles.subLabel}>Reminder Time</Text>
            <View style={styles.timeSectionContainer}>
              {/* Display Saved Time + Action Button */}
              <View style={styles.timeHeaderRow}>
                <Text style={styles.displayTimeText}>
                  {hasSavedTime
                    ? savedTime.toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                    : 'No time set'}
                </Text>

                {!isEditingTime && (
                  <Pressable
                    style={styles.actionButton}
                    onPress={() => {
                      setTempTime(savedTime)
                      setIsEditingTime(true)
                    }}
                  >
                    <Text style={styles.actionButtonText}>
                      {hasSavedTime ? 'Edit Time' : 'Set Time'}
                    </Text>
                  </Pressable>
                )}
              </View>

              {/* Wheel Picker + Save Button */}
              {isEditingTime && (
                <View style={styles.wheelWrapper}>
                  <DateTimePicker
                    value={tempTime}
                    mode="time"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onValueChange={handleValueChange}
                    onDismiss={handleDismiss}
                    textColor={colors.text}
                  />
                  <Pressable style={styles.saveButton} onPress={handleSaveTime}>
                    <Text style={styles.saveButtonText}>Save Time</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </View>
        )}
        {/* App Info Section */}
        <View style={styles.section}>
          <Pressable
            style={styles.replayButton}
            onPress={() => router.push({ pathname: '/onboarding', params: { replay: '1' } })}
          >
            <Ionicons name="refresh-outline" size={17} color={colors.accentOnFill} />
            <Text style={styles.replayButtonText}>Replay Walkthrough</Text>
          </Pressable>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>GymTracker</Text>
            <Text style={styles.rowSub}>Version {appVersion}</Text>
          </View>
        </View>

        {__DEV__ && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Developer Tools</Text>
            <Pressable style={styles.devButton} onPress={handleSeedDemoData}>
              <Ionicons name="flask-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.devButtonText}>Seed Demo Data</Text>
            </Pressable>
            <Pressable style={[styles.devButton, styles.devButtonSpacing]} onPress={handleClearDemoData}>
              <Ionicons name="trash-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.devButtonText}>Clear Demo Data</Text>
            </Pressable>
          </View>
        )}
      </View>
    </ScrollView>
  )
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    scrollContent: {
      padding: 20,
    },
    section: {
      marginBottom: 28,
    },
    restStepper: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceMuted,
      borderRadius: 14,
      padding: 8,
    },
    restStepBtn: {
      backgroundColor: colors.card,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    restStepBtnText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text,
    },
    restValue: {
      fontSize: 22,
      fontWeight: '700',
      color: colors.accentText,
      fontVariant: ['tabular-nums'],
    },
    restHint: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 2,
    },
    sectionTitle: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginBottom: 12,
    },
    sectionTitleNoMargin: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    toggleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    reminderContent: {
      marginTop: 8,
      gap: 12,
    },
    subLabel: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: '500',
      marginTop: 4,
    },
    optionRow: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceMuted,
      borderRadius: 12,
      padding: 4,
      gap: 4,
    },
    segmentBtn: {
      flex: 1,
      paddingVertical: 10,
      alignItems: 'center',
      borderRadius: 8,
    },
    segmentBtnActive: {
      backgroundColor: colors.card,
    },
    segmentText: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.textSecondary,
    },
    segmentTextActive: {
      color: colors.text,
    },
    accentGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    colorChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    colorChipSelected: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    colorDot: {
      width: 14,
      height: 14,
      borderRadius: 7,
    },
    colorLabel: {
      fontSize: 14,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    colorLabelSelected: {
      color: colors.accentText,
    },
    daysRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 6,
    },
    dayCircle: {
      flex: 1,
      aspectRatio: 1,
      borderRadius: 20,
      backgroundColor: colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayCircleSelected: {
      backgroundColor: colors.accent,
    },
    dayText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    dayTextSelected: {
      color: colors.accentOnFill,
    },
    timeSectionContainer: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    timeHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    displayTimeText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
    },
    actionButton: {
      paddingVertical: 8,
      paddingHorizontal: 14,
      backgroundColor: colors.surfaceMuted,
      borderRadius: 8,
    },
    actionButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.accentText,
    },
    wheelWrapper: {
      marginTop: 12,
      alignItems: 'center',
      gap: 12,
    },
    saveButton: {
      width: '100%',
      backgroundColor: colors.accent,
      paddingVertical: 10,
      borderRadius: 8,
      alignItems: 'center',
    },
    saveButtonText: {
      color: colors.accentOnFill,
      fontWeight: '600',
      fontSize: 14,
    },
    devButtonSpacing: {
      marginTop: 10,
    },
    devButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.cardBorder,
    },
    devButtonText: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.textSecondary,
    },
    replayButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.accent,
      paddingVertical: 13,
      borderRadius: 12,
      marginTop: 12,
      marginBottom: 4,
    },
    replayButtonText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.accentOnFill,
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 14,
      marginTop: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.cardBorder,
      borderTopWidth: 0.5,
      borderTopColor: colors.cardBorder,
    },
    rowLabel: {
      fontSize: 15,
      fontWeight: '500',
      color: colors.text,
    },
    rowSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
  })
}