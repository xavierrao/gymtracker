# GymTracker

A local-first workout tracker built with **React Native**, **Expo**, and **SQLite**. Build your training split, log sets with plate math and weight suggestions, track body weight, and watch your strength trends over time. All data lives on-device.

Current version: **1.1.3**

---

## Features

### Workouts & routines
- **Custom training days**: add, rename, delete, and drag-to-reorder days.
- **Exercise library**: a built-in library organized by muscle group (Chest, Back, Shoulders, Arms, Legs, Core, Compound) using a parent → variant structure (e.g. *Bench Press* → *Incline Barbell Bench Press*). Create your own custom exercises too.
- **Per-exercise configuration**: set count (1–10), set scheme (straight, pyramid, reverse pyramid), per-set target weights, and rest time.
- **Duplicate and reorder**: copy an exercise to another day and drag to reorder exercises within a day. Working weights are shared across every day an exercise appears under, while sets, scheme, and rest stay independent per day.
- **Three exercise types**: cable/machine/dumbbell (weight), barbell (per-side weight with plate math), and bodyweight (reps, optional added weight).

### Logging
- **Set logging** with weight, reps, a "to failure" flag, and optional notes. Edit, delete, or move logged sets between exercises.
- **Progression suggestions**: when you hit 8+ reps to failure on your second set, the app suggests adding weight next session.
- **Plate calculator** for barbell lifts (45 lb bar; 45/35/25/10/5 lb plates), shown in lbs mode.
- **Rest timer** per exercise, with +/- adjustment. Syncs correctly after backgrounding the app, persists while logging sets, and sends a local notification when rest is up.
- **Rest between exercises**: optional timer that starts when you finish an exercise (configured in Settings; off by default).
- **Force-end exercise**: stop an exercise early without logging every planned set, and still have the workout count as complete.
- **Session persistence**: workout start time, active day, rest timers, and finished exercises survive navigating away or restarting the app, and reset on a new day.
- **Inactivity reminder**: a notification after 10 minutes of inactivity during an unfinished workout.
- **Completion tracking**: per-exercise completion rings on the home screen, plus session clustering (using a 2-hour inactivity gap) in history and workout summaries.

### History & analytics
- **History tab** with two views: *Workout History* and *Body Weight*.
- **Activity calendar**: swipeable month view with intensity shading by volume. Tap a day for its summary.
- **Workout summary card**: swipeable across multi-session days, showing duration, total sets, exercise count, and a per-exercise breakdown, shareable as an image (via `react-native-view-shot` and `expo-sharing`) for any past day.
- **PR detection**: sets that beat your previous best for an exercise are flagged in history—using Epley e1RM for weighted/barbell/cable lifts and weighted bodyweight sets (`weight > 0`), and raw reps for pure bodyweight sets (`weight <= 0`).
- **Progress tab**: per-exercise line charts of estimated 1RM (Epley formula: `weight × (1 + reps / 30)`) for weighted sets, or best reps for unweighted bodyweight sets. Tap any point to inspect the set, with markers for failure sets and notes.
- **Body weight tracking**: log weigh-ins, view a trend chart with current and since-start change, delete entries, and get a nudge after 7 days without a weigh-in.

### Settings & polish
- **Units**: lbs or kg.
- **Theme**: light, dark, or system, with five accent colors (Amber, Emerald, Cobalt, Rose, Violet).
- **Body weight reminders**: weekly notifications on chosen days and time.
- **Onboarding walkthrough**: a 7-slide intro on first launch, replayable from Settings.
- **Developer tools** (dev builds only): seed a few weeks of demo data and clear it again.

---

## Tech stack

| Area | Packages |
| :--- | :--- |
| Framework | React Native `0.88.0`, React `19.3.0`, Expo `^58.0.19` |
| Routing | `expo-router` (file-based, typed routes enabled) |
| Storage | `expo-sqlite` (workout data), `@react-native-async-storage/async-storage` (settings and session state) |
| Charts | `react-native-gifted-charts`, `react-native-svg` |
| Gestures & animation | `react-native-reanimated`, `react-native-gesture-handler`, `react-native-draggable-flatlist` |
| Notifications | `expo-notifications` |
| Sharing | `react-native-view-shot`, `expo-sharing` |
| Updates | `expo-updates` (EAS Update) |
| Other | `@react-native-community/datetimepicker`, `@expo/vector-icons` |

The React Compiler is enabled (`experiments.reactCompiler`). See `package.json` for exact versions.

---

## Getting started

### Prerequisites
- Node.js 18 or higher
- An iOS Simulator (Xcode), Android Emulator (Android Studio), or a physical device

### Install and run

```bash
npm install
npm run start
```

Then press **`i`** for iOS, **`a`** for Android, or **`w`** for web.

> **Note:** this app uses native modules (notifications, view-shot, etc.). Some features, particularly notifications, may not work fully in Expo Go. For the full experience, use a development build:
>
> ```bash
> eas build --profile development --platform ios   # or android
> ```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run start` | Start the Expo dev server |
| `npm run ios` | Start on the iOS Simulator |
| `npm run android` | Start on the Android Emulator |
| `npm run web` | Start the web version |
| `npm run lint` | Run Expo lint |

---

## Project structure

```text
src/
├── app/                        # Expo Router routes
│   ├── (tabs)/
│   │   ├── _layout.tsx         # Tab bar (Workouts, History, Progress, Settings)
│   │   ├── index.tsx           # Home: days, exercises, workout status
│   │   ├── history.tsx         # Workout history + body weight toggle
│   │   ├── progress.tsx        # e1RM / reps charts
│   │   └── settings.tsx        # Units, theme, reminders, dev tools
│   ├── _layout.tsx             # Root stack, theme provider, onboarding redirect
│   ├── onboarding.tsx          # First-run walkthrough
│   ├── log.tsx                 # Set logging, rest timer, plate math
│   ├── library.tsx             # Exercise library (by muscle group)
│   ├── variants.tsx            # Variant picker for a library exercise
│   ├── configure.tsx           # Add exercise to a day (sets, scheme, weights, rest)
│   ├── custom-exercise.tsx     # Create a custom exercise
│   ├── edit-exercise.tsx       # Edit an existing exercise
│   ├── reorder-days.tsx        # Drag to reorder days
│   ├── reorder-exercises.tsx   # Drag to reorder exercises in a day
│   ├── body-weight.tsx         # Body weight log and trend chart
│   └── explore.tsx             # Leftover Expo starter template screen
├── components/
│   ├── actionsheet.tsx
│   ├── activitycalendar.tsx    # Monthly calendar with volume shading
│   ├── completionring.tsx
│   ├── confirmdialog.tsx
│   └── workoutcompletemodal.tsx  # Shareable workout summary card
├── constants/
│   └── theme.ts                # Expo starter theme constants
├── context/
│   └── themecontext.tsx        # Theme mode + accent provider
├── db/
│   └── database.ts             # Schema, migrations, queries, exercise library, dev seed data
└── utils/
    ├── notifications.ts        # Rest, inactivity, and weigh-in notifications; session state
    ├── onboarding.ts           # Onboarding completion flag
    ├── settings.ts             # Units, theme mode, accent, between-exercise rest
    └── theme.ts                # Color palettes (light/dark × 5 accents)
```

---

## Data & storage

**SQLite** (`expo-sqlite`) holds:

| Table | Purpose |
| :--- | :--- |
| `days` | Training days and their order |
| `exercises` | Exercises per day: sets, target weights, type, scheme, rest, sort order |
| `sets` | Every logged set (`exercise_id`, `exercise` name, weight, reps, failure flag, note, timestamp) |
| `body_weight` | Weigh-in history |
| `library_parents` / `library_variants` | The exercise library |
| `db_version` | Migration tracking |

- **Migrations** run in `setupDatabase()` (currently at version 6). History is shared by exercise *name* across days while retaining `exercise_id` for per-day context, so deleting one day's copy of an exercise never removes logged sets.
- **Separate dev database**: development builds use `gymtracker_dev.db`; production builds use `gymtracker.db`, so testing never touches real data.
- **AsyncStorage** holds user settings (units, theme, accent, between-exercise rest), onboarding state, notification IDs, and in-progress workout session state.

---

## Building & releasing

Builds and over-the-air updates go through [EAS](https://docs.expo.dev/eas/). Profiles are defined in `eas.json`:

| Profile | Use |
| :--- | :--- |
| `development` | Dev client, internal distribution |
| `preview` | Internal testing, `preview` update channel |
| `production` | Store builds, auto-incrementing build number |

```bash
eas build --profile production --platform ios
eas update --channel preview
```

The runtime version is pinned in `app.json` (`"runtimeVersion": "1.0.0"`). Native dependency changes require a new build. JS-only changes can ship via `eas update`.

---

## Troubleshooting

- **Stale routes or styles**: run `npx expo start -c` to clear the Metro cache.
- **Typed route errors**: make sure files in `src/app/` match the routes you reference.
- **Database errors after a schema change**: clear the app's data, or reinstall the dev build. Dev builds use a separate database, so production data is unaffected.
- **Notifications not firing**: confirm permission is granted, and test on a development build or physical device rather than Expo Go.

---

## License

Private project, intended for local development and direct distribution.