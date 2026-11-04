import * as Notifications from 'expo-notifications'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getBetweenExerciseRest } from '@/utils/settings'

// How notifications behave when the app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList:   true,
    shouldPlaySound:  true,
    shouldSetBadge:   false,
  }),
})

const KEYS = {
  restNotificationId:  'notification:rest_id',
  restEndTime:         'notification:rest_end_time',
  betweenRestId:       'notification:between_rest_id',
  betweenRestEndTime:  'notification:between_rest_end_time',
  bodyWeightDays:      'notification:bodyweight_days',
  bodyWeightHour:      'notification:bodyweight_hour',
  bodyWeightMinute:    'notification:bodyweight_minute',
  workoutInactivityId: 'notification:workout_inactivity_id',
  workoutStartTime:    'workout:start_time',
  workoutDay:          'workout:active_day',
  forceEndedExercises: 'workout:force_ended_exercise_ids',
}

function todayKey(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// ─── Permissions ─────────────────────────────────────────────────────────────

export async function requestNotificationPermission(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync()
  if (existing === 'granted') return true
  const { status } = await Notifications.requestPermissionsAsync()
  return status === 'granted'
}

// ─── Rest timer ──────────────────────────────────────────────────────────────

export async function scheduleRestNotification(seconds: number): Promise<void> {
  await cancelRestNotification()
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Rest complete',
      body:  'Time for your next set!',
      sound: true,
    },
    trigger: {
      type:    Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
    },
  })
  await AsyncStorage.setItem(KEYS.restNotificationId, id)
}

export async function cancelRestNotification(): Promise<void> {
  const id = await AsyncStorage.getItem(KEYS.restNotificationId)
  if (id) {
    await Notifications.cancelScheduledNotificationAsync(id)
    await AsyncStorage.removeItem(KEYS.restNotificationId)
  }
  // NOTE: restEndTime is intentionally left alone here so screen rehydration 
  // still works if notifications are cancelled or cleaned up mid-rest.
}

// Persisted separately from the notification itself so the Log screen can
// rehydrate its countdown UI after being unmounted (e.g. navigating away and
// back) — the notification alone has no way to tell the UI what to show.
export async function setRestEndTime(endTime: number): Promise<void> {
  await AsyncStorage.setItem(KEYS.restEndTime, endTime.toString())
}

export async function getRestEndTime(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(KEYS.restEndTime)
  return raw ? parseInt(raw) : null
}

export async function clearRestEndTime(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.restEndTime)
}

// ─── Rest between exercises ──────────────────────────────────────────────────
// Kept under its own keys so it never collides with the between-sets timer
// (which the Log screen rehydrates from restEndTime).

// Starts the between-exercises rest using the length from Settings. Does
// nothing when that setting is off.
export async function startBetweenExerciseRest(): Promise<void> {
  const seconds = await getBetweenExerciseRest()
  if (seconds <= 0) return
  await cancelBetweenExerciseRest()
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Rest complete',
      body:  'Time for your next exercise!',
      sound: true,
    },
    trigger: {
      type:    Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
    },
  })
  await AsyncStorage.setItem(KEYS.betweenRestId, id)
  await AsyncStorage.setItem(KEYS.betweenRestEndTime, (Date.now() + seconds * 1000).toString())
}

export async function cancelBetweenExerciseRest(): Promise<void> {
  const id = await AsyncStorage.getItem(KEYS.betweenRestId)
  if (id) {
    await Notifications.cancelScheduledNotificationAsync(id)
    await AsyncStorage.removeItem(KEYS.betweenRestId)
  }
  await AsyncStorage.removeItem(KEYS.betweenRestEndTime)
}

export async function getBetweenExerciseRestEndTime(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(KEYS.betweenRestEndTime)
  return raw ? parseInt(raw) : null
}

// ─── Body weight reminder ─────────────────────────────────────────────────────

export async function scheduleBodyWeightReminders(
  days:   number[],
  hour:   number,
  minute: number,
): Promise<void> {
  await cancelBodyWeightReminders()
  for (const day of days) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Time to weigh in',
        body:  'Log your weight to keep your trend up to date.',
        sound: true,
      },
      trigger: {
        type:    Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: day + 1, // expo uses 1–7, Sunday = 1
        hour,
        minute,
      },
    })
  }
  await AsyncStorage.setItem(KEYS.bodyWeightDays,   JSON.stringify(days))
  await AsyncStorage.setItem(KEYS.bodyWeightHour,   hour.toString())
  await AsyncStorage.setItem(KEYS.bodyWeightMinute, minute.toString())
}

export async function cancelBodyWeightReminders(): Promise<void> {
  const all = await Notifications.getAllScheduledNotificationsAsync()
  for (const n of all) {
    if (n.content.title === 'Time to weigh in') {
      await Notifications.cancelScheduledNotificationAsync(n.identifier)
    }
  }
  await AsyncStorage.removeItem(KEYS.bodyWeightDays)
  await AsyncStorage.removeItem(KEYS.bodyWeightHour)
  await AsyncStorage.removeItem(KEYS.bodyWeightMinute)
}

export async function getBodyWeightReminderSettings(): Promise<{
  days:   number[]
  hour:   number
  minute: number
} | null> {
  const days   = await AsyncStorage.getItem(KEYS.bodyWeightDays)
  const hour   = await AsyncStorage.getItem(KEYS.bodyWeightHour)
  const minute = await AsyncStorage.getItem(KEYS.bodyWeightMinute)
  if (!days || !hour || !minute) return null
  return {
    days:   JSON.parse(days),
    hour:   parseInt(hour),
    minute: parseInt(minute),
  }
}

// ─── Workout inactivity reminder ──────────────────────────────────────────────

export async function scheduleWorkoutInactivityNotification(minutes: number = 10): Promise<void> {
  await cancelWorkoutInactivityNotification()
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Still working out?',
      body:  "Don't forget to complete your workout session!",
      sound: true,
    },
    trigger: {
      type:    Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: minutes * 60,
    },
  })
  await AsyncStorage.setItem(KEYS.workoutInactivityId, id)
}

export async function cancelWorkoutInactivityNotification(): Promise<void> {
  const id = await AsyncStorage.getItem(KEYS.workoutInactivityId)
  if (id) {
    await Notifications.cancelScheduledNotificationAsync(id)
    await AsyncStorage.removeItem(KEYS.workoutInactivityId)
  }
}

// ─── Workout start time (persists across screen remounts) ────────────────────

// `day` is only persisted the first time a workout starts (mirroring the
// existing start-time behavior) — once a workout is active, which day it
// belongs to doesn't change until it's cleared.
export async function recordWorkoutStart(day: string): Promise<void> {
  const existing = await AsyncStorage.getItem(KEYS.workoutStartTime)
  if (existing) {
    // If there's a start time but it's from a previous day, clear it
    const startDate = new Date(parseInt(existing))
    const startKey = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`
    if (startKey !== todayKey()) {
      await clearWorkoutState()
    } else {
      return // Valid start time from today, keep it
    }
  }
  await AsyncStorage.setItem(KEYS.workoutStartTime, Date.now().toString())
  await AsyncStorage.setItem(KEYS.workoutDay, day)
}

// The day of the currently in-progress workout, or null if nothing's active.
// Lets screens other than Log (e.g. the home list) know which day's "End
// Workout" control should be shown.
export async function getActiveWorkoutDay(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.workoutDay)
}

export async function getWorkoutDuration(): Promise<string> {
  const raw = await AsyncStorage.getItem(KEYS.workoutStartTime)
  if (!raw) return '0m'
  const elapsed = Math.floor((Date.now() - parseInt(raw)) / 1000)
  const totalMinutes = Math.floor(elapsed / 60)
  const hours        = Math.floor(totalMinutes / 60)
  const minutes      = totalMinutes % 60
  const seconds      = elapsed % 60
  if (elapsed < 60)  return `${seconds}s`
  if (hours > 0)     return `${hours}h ${minutes}m`
  return `${totalMinutes}m`
}

// ─── Force-ended exercises (session-scoped, like workoutStartTime) ───────────
// Tracks which exercises were manually "force ended" mid-workout — stopped
// short of their planned sets on purpose. Used so that finishing every other
// exercise still counts the workout as complete, without faking the actual
// logged set count anywhere.

export async function markExerciseForceEnded(exerciseId: number): Promise<void> {
  const today = todayKey()
  const raw = await AsyncStorage.getItem(KEYS.forceEndedExercises)
  const stored = raw ? JSON.parse(raw) : { date: today, ids: [] }

  // If stored date is a different day, start fresh
  const ids: number[] = stored.date === today ? stored.ids : []
  if (!ids.includes(exerciseId)) ids.push(exerciseId)

  await AsyncStorage.setItem(KEYS.forceEndedExercises, JSON.stringify({ date: today, ids }))
}

export async function getForceEndedExerciseIds(): Promise<number[]> {
  const today = todayKey()
  const raw = await AsyncStorage.getItem(KEYS.forceEndedExercises)
  if (!raw) return []
  const stored = JSON.parse(raw)
  // Discard if from a previous day
  if (stored.date !== today) return []
  return stored.ids ?? []
}

export async function clearForceEndedExercises(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.forceEndedExercises)
}

export async function clearWorkoutState(): Promise<void> {
  await cancelWorkoutInactivityNotification()
  await cancelRestNotification()
  await clearRestEndTime()
  await cancelBetweenExerciseRest()
  await AsyncStorage.removeItem(KEYS.workoutStartTime)
  await AsyncStorage.removeItem(KEYS.workoutDay)
}