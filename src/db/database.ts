import * as SQLite from 'expo-sqlite'
import AsyncStorage from '@react-native-async-storage/async-storage'

// __DEV__ is true only when Metro is serving the JS (npx expo start), and
// false for any built/published bundle — including one loaded via EAS
// Update in Expo Go. That's the exact split we want. The production name
// stays 'gymtracker.db' unchanged, since real installs already have data
// under that filename.
const dbName = __DEV__ ? 'gymtracker_dev.db' : 'gymtracker.db'

const db = SQLite.openDatabaseSync(dbName)

export type ExerciseType = 'barbell' | 'cable' | 'bodyweight'
export type SetScheme = 'straight' | 'pyramid' | 'reverse_pyramid'

export type LibraryParent = {
  id: number
  name: string
  muscle_group: string
}

export type LibraryVariant = {
  id: number
  parent_id: number
  name: string
  type: ExerciseType
}

export type Exercise = {
  id: number
  name: string
  day: string
  sets: number
  weights: number[]
  type: ExerciseType
  scheme: SetScheme
  rest_secs: number
  sort_order: number
}

export type SetRecord = {
  id: number
  exercise_id: number
  exercise: string
  weight: number
  reps: number
  to_failure: number
  note: string
  logged_at: string
}

export type BodyWeightEntry = {
  id: number
  weight: number
  logged_at: string
}

const LIBRARY: {
  muscle_group: string
  parents: {
    name: string
    variants: { name: string; type: ExerciseType }[]
  }[]
}[] = [
    {
      muscle_group: 'Chest',
      parents: [
        {
          name: 'Bench Press', variants: [
            { name: 'Flat Barbell Bench Press', type: 'barbell' },
            { name: 'Incline Barbell Bench Press', type: 'barbell' },
            { name: 'Decline Barbell Bench Press', type: 'barbell' },
            { name: 'Flat Dumbbell Bench Press', type: 'cable' }, // Note: type depends on your setup
            { name: 'Incline Dumbbell Bench Press', type: 'cable' },
            { name: 'Decline Dumbbell Bench Press', type: 'cable' },
          ]
        },
        {
          name: 'Chest Fly', variants: [
            { name: 'Cable Fly', type: 'cable' },
            { name: 'Dumbbell Fly', type: 'cable' },
            { name: 'Pec Deck', type: 'cable' },
          ]
        },
        {
          name: 'Push-up', variants: [
            { name: 'Standard Push-up', type: 'bodyweight' },
            { name: 'Incline Push-up', type: 'bodyweight' },
            { name: 'Decline Push-up', type: 'bodyweight' },
          ]
        },
      ],
    },
    {
      muscle_group: 'Back',
      parents: [
        {
          name: 'Row', variants: [
            { name: 'Barbell Row', type: 'barbell' },
            { name: 'Single Arm Dumbbell Row', type: 'cable' },
            { name: 'Single Arm Cable Row', type: 'cable' },
            { name: 'Seated Cable Row', type: 'cable' },
          ]
        },
        {
          name: 'Lat Pulldown', variants: [
            { name: 'Cable Lat Pulldown', type: 'cable' },
            { name: 'Single Arm Cable Lat Pulldown', type: 'cable' },
          ]
        },
        {
          name: 'Pull-up', variants: [
            { name: 'Pull-up', type: 'bodyweight' },
          ]
        },
        {
          name: 'Chin-up', variants: [
            { name: 'Chin-up', type: 'bodyweight' },
          ]
        },
        {
          name: 'Face Pull', variants: [
            { name: 'Cable Face Pull', type: 'cable' },
          ]
        },
        {
          name: 'Deadlift', variants: [
            { name: 'Conventional Deadlift', type: 'barbell' },
            { name: 'Romanian Deadlift', type: 'barbell' },
            { name: 'Dumbbell Romanian Deadlift', type: 'cable' },
            { name: 'Single Arm Romanian Deadlift', type: 'cable' },
          ]
        },
      ],
    },
    {
      muscle_group: 'Shoulders',
      parents: [
        {
          name: 'Shoulder Press', variants: [
            { name: 'Barbell Shoulder Press', type: 'barbell' },
            { name: 'Dumbbell Shoulder Press', type: 'cable' },
          ]
        },
        {
          name: 'Lateral Raise', variants: [
            { name: 'Cable Lateral Raise', type: 'cable' },
            { name: 'Dumbbell Lateral Raise', type: 'cable' },
          ]
        },
        {
          name: 'Rear Delt Fly', variants: [
            { name: 'Cable Rear Delt Fly', type: 'cable' },
            { name: 'Dumbbell Rear Delt Fly', type: 'cable' },
          ]
        },
        {
          name: 'External Rotation', variants: [
            { name: 'Cable External Rotation', type: 'cable' },
          ]
        },
        {
          name: 'Upright Row', variants: [
            { name: 'Barbell Upright Row', type: 'barbell' },
            { name: 'Cable Upright Row', type: 'cable' },
          ]
        },
      ],
    },
    {
      muscle_group: 'Arms',
      parents: [
        {
          name: 'Curl', variants: [
            { name: 'Barbell Curl', type: 'barbell' },
            { name: 'Dumbbell Curl', type: 'cable' },
            { name: 'Cable Curl', type: 'cable' },
            { name: 'Hammer Curl', type: 'cable' },
            { name: 'Bayesian Cable Curl', type: 'cable' },
            { name: 'Reverse Curl', type: 'cable' },
            { name: 'Preacher Curl', type: 'barbell' },
            { name: 'Dumbbell Preacher Curl', type: 'cable' },
            { name: 'Cable Preacher Curl', type: 'cable' },
          ]
        },
        {
          name: 'Tricep Pushdown', variants: [
            { name: 'Cable Tricep Pushdown', type: 'cable' },
          ]
        },
        {
          name: 'Tricep Kickback', variants: [
            { name: 'Dumbbell Tricep Kickback', type: 'cable' },
            { name: 'Cable Tricep Kickback', type: 'cable' },
          ]
        },
        {
          name: 'Tricep Overhead Extension', variants: [
            { name: 'Cable Tricep Overhead Extension', type: 'cable' },
            { name: 'Dumbbell Tricep Overhead Extension', type: 'cable' },
          ]
        },
        {
          name: 'Skull Crusher', variants: [
            { name: 'Barbell Skull Crusher', type: 'barbell' },
            { name: 'Dumbbell Skull Crusher', type: 'cable' },
          ]
        },
        {
          name: 'Wrist Work', variants: [
            { name: 'Dumbbell Wrist Curl', type: 'cable' },
            { name: 'Dumbbell Wrist Extension', type: 'cable' },
          ]
        },
        {
          name: 'Dip', variants: [
            { name: 'Dip', type: 'bodyweight' },
          ]
        },
      ],
    },
    {
      muscle_group: 'Legs',
      parents: [
        {
          name: 'Squat', variants: [
            { name: 'Barbell Back Squat', type: 'barbell' },
            { name: 'Barbell Front Squat', type: 'barbell' },
            { name: 'Goblet Squat', type: 'cable' },
          ]
        },
        {
          name: 'Leg Press', variants: [
            { name: 'Leg Press', type: 'cable' },
          ]
        },
        {
          name: 'Leg Extension', variants: [
            { name: 'Leg Extension', type: 'cable' },
            { name: 'Single Leg Leg Extension', type: 'cable' },
          ]
        },
        {
          name: 'Leg Curl', variants: [
            { name: 'Seated Leg Curl', type: 'cable' },
            { name: 'Single Leg Seated Leg Curl', type: 'cable' },
            { name: 'Lying Leg Curl', type: 'cable' },
            { name: 'Single Leg Lying Leg Curl', type: 'cable' },
          ]
        },
        {
          name: 'Calf Raise', variants: [
            { name: 'Standing Calf Raise', type: 'cable' },
            { name: 'Seated Calf Raise', type: 'cable' },
          ]
        },
        {
          name: 'Hip Thrust', variants: [
            { name: 'Barbell Hip Thrust', type: 'barbell' },
            { name: 'Machine Hip Thrust', type: 'cable' },
          ]
        },
      ],
    },
    {
      muscle_group: 'Core',
      parents: [
        {
          name: 'Crunch', variants: [
            { name: 'Cable Crunch', type: 'cable' },
            { name: 'Weighted Sit-up', type: 'cable' },
          ]
        },
        {
          name: 'Leg Raise', variants: [
            { name: 'Lying Leg Raise', type: 'bodyweight' },
            { name: 'Hanging Leg Raise', type: 'bodyweight' },
          ]
        },
        {
          name: 'Plank', variants: [
            { name: 'Plank', type: 'bodyweight' },
          ]
        },
        {
          name: 'Ab Wheel', variants: [
            { name: 'Ab Wheel Rollout', type: 'bodyweight' },
          ]
        },
        {
          name: 'Side Bend', variants: [
            { name: 'Dumbbell Side Bend', type: 'cable' },
            { name: 'Cable Side Bend', type: 'cable' },
          ]
        },
        {
          name: 'Oblique Twist', variants: [
            { name: 'Cable Oblique Twist', type: 'cable' },
          ]
        },
        {
          name: 'Russian Twist', variants: [
            { name: 'Bodyweight Russian Twist', type: 'bodyweight' },
            { name: 'Weighted Russian Twist', type: 'cable' },
          ]
        },
      ],
    },
    {
      muscle_group: 'Compound',
      parents: [
        {
          name: 'Olympic Lift', variants: [
            { name: 'Clean and Press', type: 'barbell' },
            { name: 'Power Clean', type: 'barbell' },
            { name: 'Hang Clean', type: 'barbell' },
            { name: 'Snatch', type: 'barbell' },
          ]
        },
        {
          name: "Farmer's Walk", variants: [
            { name: "Dumbbell Farmer's Walk", type: 'cable' },
            { name: "Trap Bar Farmer's Walk", type: 'barbell' },
          ]
        },
      ],
    },
  ]

export function setupDatabase() {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS db_version (
      version INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sets (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      exercise    TEXT    NOT NULL,
      weight      REAL    NOT NULL,
      reps        INTEGER NOT NULL,
      to_failure  INTEGER NOT NULL DEFAULT 0,
      logged_at   TEXT    NOT NULL
    );

    CREATE TABLE IF NOT EXISTS library_parents (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      name         TEXT NOT NULL,
      muscle_group TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS library_variants (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_id INTEGER NOT NULL,
      name      TEXT    NOT NULL,
      type      TEXT    NOT NULL,
      FOREIGN KEY (parent_id) REFERENCES library_parents(id)
    );

    CREATE TABLE IF NOT EXISTS exercises (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL,
      day        TEXT    NOT NULL,
      sets       INTEGER NOT NULL DEFAULT 2,
      weights    TEXT    NOT NULL DEFAULT '[]',
      type       TEXT    NOT NULL DEFAULT 'cable',
      scheme     TEXT    NOT NULL DEFAULT 'straight',
      rest_secs  INTEGER NOT NULL DEFAULT 90,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS body_weight (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      weight     REAL    NOT NULL,
      logged_at  TEXT    NOT NULL
    );

    CREATE TABLE IF NOT EXISTS days (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
  `)

  const version = getDbVersion()
  if (version < 1) {
    seedLibrary()
    setDbVersion(1)
  }
  if (version < 2) {
    db.execSync(`ALTER TABLE sets ADD COLUMN note TEXT NOT NULL DEFAULT ''`)
    setDbVersion(2)
  }
  if (version < 3) {
    fixUTCTimestamps()
    setDbVersion(3)
  }
  if (version < 4) {
    db.execSync(`
      CREATE TABLE IF NOT EXISTS sets_new (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        exercise_id   INTEGER NOT NULL,
        exercise      TEXT    NOT NULL,
        weight        REAL    NOT NULL,
        reps          INTEGER NOT NULL,
        to_failure    INTEGER NOT NULL DEFAULT 0,
        note          TEXT    NOT NULL DEFAULT '',
        logged_at     TEXT    NOT NULL,
        FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
      );
    `)
    // Migrate old sets matching by name (or default to first matching exercise id)
    db.execSync(`
      INSERT INTO sets_new (id, exercise_id, exercise, weight, reps, to_failure, note, logged_at)
      SELECT s.id, COALESCE((SELECT e.id FROM exercises e WHERE e.name = s.exercise LIMIT 1), 0), s.exercise, s.weight, s.reps, s.to_failure, s.note, s.logged_at
      FROM sets s;
    `)
    db.execSync(`DROP TABLE sets;`)
    db.execSync(`ALTER TABLE sets_new RENAME TO sets;`)
    setDbVersion(4)
  }
  if (version < 5) {
    // Drops the ON DELETE CASCADE from exercise_id. History is now shared
    // by exercise name across every day-row that uses it (see
    // getSetsForExerciseName / getProgressionSuggestion below), so deleting
    // one day's copy of an exercise must never cascade-delete sets that
    // still belong to that exercise's shared history under another day.
    // exercise_id is kept as a plain (non-FK) column — it still records
    // which specific day-row a set was logged through, used for today's
    // per-day completion tracking, just without delete-cascade behavior.
    db.execSync(`
      CREATE TABLE IF NOT EXISTS sets_v5 (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        exercise_id   INTEGER NOT NULL,
        exercise      TEXT    NOT NULL,
        weight        REAL    NOT NULL,
        reps          INTEGER NOT NULL,
        to_failure    INTEGER NOT NULL DEFAULT 0,
        note          TEXT    NOT NULL DEFAULT '',
        logged_at     TEXT    NOT NULL
      );
    `)
    db.execSync(`INSERT INTO sets_v5 SELECT * FROM sets;`)
    db.execSync(`DROP TABLE sets;`)
    db.execSync(`ALTER TABLE sets_v5 RENAME TO sets;`)
    setDbVersion(5)
  }
  if (version < 6) {
    db.execSync(`UPDATE exercises SET name = 'Flat Barbell Bench Press' WHERE name = 'Barbell Flat Bench Press'`)
    db.execSync(`UPDATE exercises SET name = 'Incline Barbell Bench Press' WHERE name = 'Barbell Incline Bench Press'`)
    db.execSync(`UPDATE exercises SET name = 'Decline Barbell Bench Press' WHERE name = 'Barbell Decline Bench Press'`)
    db.execSync(`UPDATE exercises SET name = 'Flat Dumbbell Bench Press' WHERE name = 'Dumbbell Flat Press'`)
    db.execSync(`UPDATE exercises SET name = 'Incline Dumbbell Bench Press' WHERE name = 'Dumbbell Incline Press'`)

    db.execSync(`UPDATE sets SET exercise = 'Flat Barbell Bench Press' WHERE exercise = 'Barbell Flat Bench Press'`)
    db.execSync(`UPDATE sets SET exercise = 'Incline Barbell Bench Press' WHERE exercise = 'Barbell Incline Bench Press'`)
    db.execSync(`UPDATE sets SET exercise = 'Decline Barbell Bench Press' WHERE exercise = 'Barbell Decline Bench Press'`)
    db.execSync(`UPDATE sets SET exercise = 'Flat Dumbbell Bench Press' WHERE exercise = 'Dumbbell Flat Press'`)
    db.execSync(`UPDATE sets SET exercise = 'Incline Dumbbell Bench Press' WHERE exercise = 'Dumbbell Incline Press'`)

    setDbVersion(6)
  }
  if (version < 7) {
    const renames: [oldName: string, newName: string][] = [
      ['Barbell Flat Bench Press', 'Flat Barbell Bench Press'],
      ['Barbell Incline Bench Press', 'Incline Barbell Bench Press'],
      ['Barbell Decline Bench Press', 'Decline Barbell Bench Press'],
      ['Dumbbell Flat Press', 'Flat Dumbbell Bench Press'],
      ['Dumbbell Incline Press', 'Incline Dumbbell Bench Press'],
    ]

    for (const [oldName, newName] of renames) {
      db.runSync('UPDATE library_variants SET name = ? WHERE name = ?', [newName, oldName])
      db.runSync('UPDATE exercises SET name = ? WHERE name = ?', [newName, oldName])
      db.runSync('UPDATE sets SET exercise = ? WHERE exercise = ?', [newName, oldName])
    }

    const ensuredVariants: {
      name: string
      parent: string
      muscleGroup: string
      type: ExerciseType
    }[] = [
        { name: 'Hang Clean', parent: 'Olympic Lift', muscleGroup: 'Compound', type: 'barbell' },
        { name: 'Cable Oblique Twist', parent: 'Oblique Twist', muscleGroup: 'Core', type: 'cable' },
        { name: 'Single Leg Seated Leg Curl', parent: 'Leg Curl', muscleGroup: 'Legs', type: 'cable' },
        { name: 'Single Leg Lying Leg Curl', parent: 'Leg Curl', muscleGroup: 'Legs', type: 'cable' },
        { name: 'Single Leg Leg Extension', parent: 'Leg Extension', muscleGroup: 'Legs', type: 'cable' },
        { name: 'Dumbbell Wrist Curl', parent: 'Wrist Work', muscleGroup: 'Arms', type: 'cable' },
        { name: 'Dumbbell Wrist Extension', parent: 'Wrist Work', muscleGroup: 'Arms', type: 'cable' },
        { name: 'Dumbbell Tricep Kickback', parent: 'Tricep Kickback', muscleGroup: 'Arms', type: 'cable' },
        { name: 'Cable Tricep Kickback', parent: 'Tricep Kickback', muscleGroup: 'Arms', type: 'cable' },
      ]

    for (const v of ensuredVariants) {
      ensureLibraryVariant(v.name, v.parent, v.muscleGroup, v.type)
      db.runSync('UPDATE exercises SET type = ? WHERE name = ?', [v.type, v.name])
    }

    setDbVersion(7)
  }
}

function fixUTCTimestamps() {
  const offset = new Date().getTimezoneOffset()
  const offsetMs = offset * 60000

  const sets = db.getAllSync<{ id: number; logged_at: string }>(
    'SELECT id, logged_at FROM sets'
  )
  for (const row of sets) {
    const original = new Date(row.logged_at)
    const fixed = new Date(original.getTime() - offsetMs)
    db.runSync(
      'UPDATE sets SET logged_at = ? WHERE id = ?',
      [fixed.toISOString(), row.id]
    )
  }

  const bodyWeights = db.getAllSync<{ id: number; logged_at: string }>(
    'SELECT id, logged_at FROM body_weight'
  )
  for (const row of bodyWeights) {
    const original = new Date(row.logged_at)
    const fixed = new Date(original.getTime() - offsetMs)
    db.runSync(
      'UPDATE body_weight SET logged_at = ? WHERE id = ?',
      [fixed.toISOString(), row.id]
    )
  }
}

function getDbVersion(): number {
  const rows = db.getAllSync<{ version: number }>('SELECT version FROM db_version')
  return rows.length > 0 ? rows[0].version : 0
}

function setDbVersion(version: number) {
  db.execSync('DELETE FROM db_version')
  db.runSync('INSERT INTO db_version (version) VALUES (?)', [version])
}

function seedLibrary() {
  for (const group of LIBRARY) {
    for (const parent of group.parents) {
      const result = db.runSync(
        'INSERT INTO library_parents (name, muscle_group) VALUES (?, ?)',
        [parent.name, group.muscle_group]
      )
      const parentId = result.lastInsertRowId
      for (const variant of parent.variants) {
        db.runSync(
          'INSERT INTO library_variants (parent_id, name, type) VALUES (?, ?, ?)',
          [parentId, variant.name, variant.type]
        )
      }
    }
  }
}

function ensureLibraryVariant(
  variantName: string,
  parentName: string,
  muscleGroup: string,
  type: ExerciseType
) {
  const existing = db.getFirstSync<{ id: number }>(
    'SELECT id FROM library_variants WHERE name = ? LIMIT 1',
    [variantName]
  )
  if (existing) {
    db.runSync(
      'UPDATE library_variants SET type = ? WHERE id = ?',
      [type, existing.id]
    )
    return
  }

  let parent = db.getFirstSync<{ id: number }>(
    'SELECT id FROM library_parents WHERE name = ? AND muscle_group = ? LIMIT 1',
    [parentName, muscleGroup]
  )
  if (!parent) {
    const res = db.runSync(
      'INSERT INTO library_parents (name, muscle_group) VALUES (?, ?)',
      [parentName, muscleGroup]
    )
    parent = { id: res.lastInsertRowId }
  }

  db.runSync(
    'INSERT INTO library_variants (parent_id, name, type) VALUES (?, ?, ?)',
    [parent.id, variantName, type]
  )
}

function localISOString(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const seconds = String(d.getSeconds()).padStart(2, '0')

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`
}

export function getDays(): string[] {
  const rows = db.getAllSync<{ name: string }>(
    'SELECT name FROM days ORDER BY sort_order'
  )
  return rows.map(r => r.name)
}

export function addDay(name: string) {
  const count = db.getFirstSync<{ count: number }>(
    'SELECT COUNT(*) as count FROM days'
  )?.count ?? 0
  db.runSync(
    'INSERT INTO days (name, sort_order) VALUES (?, ?)',
    [name, count]
  )
}

export function renameDay(oldName: string, newName: string) {
  db.runSync('UPDATE days SET name = ? WHERE name = ?', [newName, oldName])
  db.runSync('UPDATE exercises SET day = ? WHERE day = ?', [newName, oldName])
}

export function deleteDay(name: string) {
  db.runSync('DELETE FROM days WHERE name = ?', [name])
  db.runSync('DELETE FROM exercises WHERE day = ?', [name])
}

export function getExercises(): Exercise[] {
  const rows = db.getAllSync<{
    id: number
    name: string
    day: string
    sets: number
    weights: string
    type: ExerciseType
    scheme: SetScheme
    rest_secs: number
    sort_order: number
  }>('SELECT * FROM exercises ORDER BY day, sort_order')

  return rows.map(row => ({
    ...row,
    weights: JSON.parse(row.weights) as number[],
  }))
}

export function getExercise(id: number): Exercise | null {
  const row = db.getFirstSync<{
    id: number
    name: string
    day: string
    sets: number
    weights: string
    type: ExerciseType
    scheme: SetScheme
    rest_secs: number
    sort_order: number
  }>('SELECT * FROM exercises WHERE id = ?', [id])

  if (!row) return null
  return { ...row, weights: JSON.parse(row.weights) as number[] }
}

export function addExercise(
  name: string,
  day: string,
  sets: number,
  weights: number[],
  type: ExerciseType,
  scheme: SetScheme,
  restSecs: number = 90,
): number {
  const count = db.getFirstSync<{ count: number }>(
    'SELECT COUNT(*) as count FROM exercises WHERE day = ?',
    [day]
  )?.count ?? 0

  const result = db.runSync(
    `INSERT INTO exercises (name, day, sets, weights, type, scheme, rest_secs, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [name, day, sets, JSON.stringify(weights), type, scheme, restSecs, count]
  )
  return result.lastInsertRowId
}

export function updateExercise(
  id: number,
  sets: number,
  weights: number[],
  scheme: SetScheme,
  restSecs: number,
) {
  const exercise = getExercise(id)
  if (!exercise) return

  // sets/scheme/rest_secs are day-config and stay scoped to this row only —
  // that's the "independent per day" part.
  db.runSync(
    `UPDATE exercises SET sets = ?, scheme = ?, rest_secs = ? WHERE id = ?`,
    [sets, scheme, restSecs, id]
  )

  // weights are shared across every day this exercise appears under, so a
  // PR or progression bump on one day carries over to the others.
  db.runSync(
    `UPDATE exercises SET weights = ? WHERE name = ?`,
    [JSON.stringify(weights), exercise.name]
  )
}

// Looks up the shared working weight for an exercise name, if it's already
// configured under any day. Useful when adding a new day-copy of an
// exercise that already exists elsewhere, so the new copy can start from
// the current weight instead of a blank default.
export function getSharedWeights(name: string): number[] | null {
  const row = db.getFirstSync<{ weights: string }>(
    'SELECT weights FROM exercises WHERE name = ? LIMIT 1',
    [name]
  )
  return row ? (JSON.parse(row.weights) as number[]) : null
}

export function deleteExercise(id: number) {
  db.runSync('DELETE FROM exercises WHERE id = ?', [id])
}

export function getLibraryParents(): LibraryParent[] {
  return db.getAllSync<LibraryParent>(
    'SELECT * FROM library_parents ORDER BY muscle_group, name'
  )
}

export function getLibraryVariants(parentId: number): LibraryVariant[] {
  return db.getAllSync<LibraryVariant>(
    'SELECT * FROM library_variants WHERE parent_id = ? ORDER BY name',
    [parentId]
  )
}

export function addCustomExerciseToLibrary(
  name: string,
  muscleGroup: string,
  type: ExerciseType,
): number {
  const parent = db.runSync(
    'INSERT INTO library_parents (name, muscle_group) VALUES (?, ?)',
    [name, muscleGroup]
  )
  db.runSync(
    'INSERT INTO library_variants (parent_id, name, type) VALUES (?, ?, ?)',
    [parent.lastInsertRowId, name, type]
  )
  return parent.lastInsertRowId
}

const PLATE_SIZES = [45, 35, 25, 10, 5]
const BAR_WEIGHT = 45

export function calculatePlates(weightPerSide: number): number[] {
  const plates: number[] = []
  let remaining = weightPerSide
  for (const plate of PLATE_SIZES) {
    while (remaining >= plate) {
      plates.push(plate)
      remaining -= plate
      remaining = Math.round(remaining * 10) / 10
    }
  }
  return plates
}

export function totalBarbellWeight(weightPerSide: number): number {
  return weightPerSide * 2 + BAR_WEIGHT
}

export function getProgressionSuggestion(
  exerciseName: string,
  exerciseId: number,
  isBarbell: boolean,
  sets: number,
): { suggestedWeights: number[]; reason: string } | null {
  const recentSets = db.getAllSync<SetRecord>(
    `SELECT * FROM sets
     WHERE exercise = ?
     ORDER BY logged_at DESC
     LIMIT ?`,
    [exerciseName, sets * 2]
  )

  if (recentSets.length < sets) return null

  const lastSession = recentSets.slice(0, sets)
  const secondSet = lastSession[1]
  if (!secondSet) return null

  const exercise = getExercise(exerciseId)
  const currentWeights = exercise?.weights ?? []
  const increase = isBarbell ? 5 : 5
  const hitTarget = secondSet.reps >= 8 && secondSet.to_failure === 1

  if (hitTarget) {
    return {
      suggestedWeights: currentWeights.map(w => w + increase),
      reason: `You hit ${secondSet.reps} reps to failure — time to go up!`,
    }
  }

  return {
    suggestedWeights: currentWeights,
    reason: `Keep the same weight — hit 8 reps on set 2 to progress.`,
  }
}

export function logSet(
  exerciseId: number,
  exerciseName: string,
  weight: number,
  reps: number,
  toFailure: boolean,
  note: string = '',
) {
  db.runSync(
    `INSERT INTO sets (exercise_id, exercise, weight, reps, to_failure, note, logged_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [exerciseId, exerciseName, weight, reps, toFailure ? 1 : 0, note, localISOString()]
  )
}

export function moveSet(setId: number, targetExerciseName: string) {
  const matchingExercise = db.getFirstSync<{ id: number }>(
    'SELECT id FROM exercises WHERE name = ? LIMIT 1',
    [targetExerciseName]
  )

  if (matchingExercise) {
    db.runSync(
      'UPDATE sets SET exercise = ?, exercise_id = ? WHERE id = ?',
      [targetExerciseName, matchingExercise.id, setId]
    )
  } else {
    db.runSync(
      'UPDATE sets SET exercise = ? WHERE id = ?',
      [targetExerciseName, setId]
    )
  }
}

export function updateSet(id: number, weight: number, reps: number, toFailure: boolean) {
  db.runSync(
    `UPDATE sets SET weight = ?, reps = ?, to_failure = ? WHERE id = ?`,
    [weight, reps, toFailure ? 1 : 0, id]
  )
}

export function deleteSet(id: number) {
  db.runSync(`DELETE FROM sets WHERE id = ?`, [id])
}

// Row-scoped: sets logged through this exact day-row. Used for today's
// set-counter/session state, which is intentionally per-day, not shared.
export function getSetsForExercise(exerciseId: number): SetRecord[] {
  return db.getAllSync<SetRecord>(
    `SELECT * FROM sets WHERE exercise_id = ? ORDER BY logged_at DESC LIMIT 20`,
    [exerciseId]
  )
}

// Name-scoped: every set ever logged for this exercise, regardless of which
// day-row it was logged through. Used for "Past History" and progression,
// since that history belongs to the exercise, not to one day's copy of it.
export function getSetsForExerciseName(name: string, limit: number = 20): SetRecord[] {
  return db.getAllSync<SetRecord>(
    `SELECT * FROM sets WHERE exercise = ? ORDER BY logged_at DESC LIMIT ?`,
    [name, limit]
  )
}

export function getAllSets(): SetRecord[] {
  return db.getAllSync<SetRecord>(
    `SELECT * FROM sets ORDER BY logged_at DESC`
  )
}

export function logBodyWeight(weight: number) {
  db.runSync(
    'INSERT INTO body_weight (weight, logged_at) VALUES (?, ?)',
    [weight, localISOString()]
  )
}

export function getBodyWeights(): BodyWeightEntry[] {
  return db.getAllSync<BodyWeightEntry>(
    'SELECT * FROM body_weight ORDER BY logged_at ASC'
  )
}

export function getLatestBodyWeight(): BodyWeightEntry | null {
  return db.getFirstSync<BodyWeightEntry>(
    'SELECT * FROM body_weight ORDER BY logged_at DESC LIMIT 1'
  )
}

export function deleteBodyWeight(id: number) {
  db.runSync('DELETE FROM body_weight WHERE id = ?', [id])
}

export function reorderDays(orderedNames: string[]) {
  orderedNames.forEach((name, index) => {
    db.runSync(
      'UPDATE days SET sort_order = ? WHERE name = ?',
      [index, name]
    )
  })
}

export function reorderExercises(orderedIds: number[]) {
  orderedIds.forEach((id, index) => {
    db.runSync(
      'UPDATE exercises SET sort_order = ? WHERE id = ?',
      [index, id]
    )
  })
}

// ─── Dev-only seed data ────────────────────────────────────────────────────
// seedDatabase() backdates a few weeks of varied sets + body weight so the
// calendar, progress charts, and PR detection have something real to show.
// clearSeedData() removes exactly what it added. Both are __DEV__-gated —
// the guards below are a second, redundant safety net in case either is
// ever called from a place that isn't already dev-only.

const SEED_PUSH_DAY = 'Push Day (Demo)'
const SEED_PULL_DAY = 'Pull Day (Demo)'
const SEED_LEDGER_KEY = 'dev:seed_ledger'

type SeedLedger = {
  dayNames: string[]
  exerciseIds: number[]
  setIds: number[]
  bodyWeightIds: number[]
}

function seedLocalISOString(d: Date): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const seconds = String(d.getSeconds()).padStart(2, '0')
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`
}

export async function seedDatabase(): Promise<void> {
  if (!__DEV__) return

  // Idempotent: bail if we've already seeded, so tapping the dev button
  // twice doesn't double up data.
  const already = db.getFirstSync<{ count: number }>(
    'SELECT COUNT(*) as count FROM exercises WHERE day = ?',
    [SEED_PUSH_DAY]
  )?.count ?? 0
  if (already > 0) return

  const ledger: SeedLedger = {
    dayNames: [SEED_PUSH_DAY, SEED_PULL_DAY],
    exerciseIds: [],
    setIds: [],
    bodyWeightIds: [],
  }

  addDay(SEED_PUSH_DAY)
  addDay(SEED_PULL_DAY)

  // ids come from AUTOINCREMENT and are recorded below — never hardcode
  // these, since they could collide with exercises you've already created.
  ledger.exerciseIds.push(
    addExercise('Bench Press', SEED_PUSH_DAY, 3, [40, 45, 45], 'barbell', 'straight', 90),
    addExercise('Triceps Pushdown', SEED_PUSH_DAY, 3, [45, 50, 50], 'cable', 'straight', 60),
    addExercise('Barbell Row', SEED_PULL_DAY, 3, [55, 60, 60], 'barbell', 'straight', 90),
    addExercise('Barbell Curl', SEED_PULL_DAY, 3, [25, 30, 30], 'cable', 'straight', 60),
  )

  const today = new Date()

  // 4 weeks back, Push/Pull alternating roughly 3x/week, weight trending
  // up slightly week over week so PR detection has something to flag.
  for (let weekAgo = 3; weekAgo >= 0; weekAgo--) {
    for (const daysBack of [1, 3, 5]) {
      const sessionDate = new Date(today)
      sessionDate.setDate(sessionDate.getDate() - weekAgo * 7 - daysBack)
      sessionDate.setHours(17, 30, 0, 0)

      const isPush = daysBack !== 3
      const weekBump = 3 - weekAgo // earlier weeks are lighter

      const mainName = isPush ? 'Bench Press' : 'Barbell Row'
      const mainBase = isPush ? 40 : 55
      const secondaryName = isPush ? 'Triceps Pushdown' : 'Barbell Curl'
      const secondaryBase = isPush ? 45 : 25

      for (let i = 0; i < 3; i++) {
        const t = new Date(sessionDate)
        t.setMinutes(t.getMinutes() + i * 3)
        const result = db.runSync(
          `INSERT INTO sets (exercise, weight, reps, to_failure, note, logged_at) VALUES (?, ?, ?, ?, ?, ?)`,
          [mainName, mainBase + weekBump, i === 2 ? 8 : 10, i === 2 ? 1 : 0, '', seedLocalISOString(t)]
        )
        ledger.setIds.push(result.lastInsertRowId)
      }
      for (let i = 0; i < 3; i++) {
        const t = new Date(sessionDate)
        t.setMinutes(t.getMinutes() + 12 + i * 2)
        const result = db.runSync(
          `INSERT INTO sets (exercise, weight, reps, to_failure, note, logged_at) VALUES (?, ?, ?, ?, ?, ?)`,
          [secondaryName, secondaryBase + weekBump, 10, 0, '', seedLocalISOString(t)]
        )
        ledger.setIds.push(result.lastInsertRowId)
      }
    }
  }

  // Gentle downward body-weight trend, logged every few days.
  let weight = 182
  for (let daysAgo = 28; daysAgo >= 0; daysAgo -= 3) {
    const t = new Date(today)
    t.setDate(t.getDate() - daysAgo)
    t.setHours(7, 0, 0, 0)
    weight -= Math.random() * 0.6
    const result = db.runSync(
      'INSERT INTO body_weight (weight, logged_at) VALUES (?, ?)',
      [Math.round(weight * 10) / 10, seedLocalISOString(t)]
    )
    ledger.bodyWeightIds.push(result.lastInsertRowId)
  }

  await AsyncStorage.setItem(SEED_LEDGER_KEY, JSON.stringify(ledger))
}

// Builds a "col IN (?, ?, ?)" fragment with matching bind params. Guards
// against the empty-array case, since `IN ()` is invalid SQL.
function deleteByIds(table: string, ids: number[]) {
  if (ids.length === 0) return
  const placeholders = ids.map(() => '?').join(', ')
  db.runSync(`DELETE FROM ${table} WHERE id IN (${placeholders})`, ids)
}

// Removes exactly the rows seedDatabase() inserted last time, using the
// ledger recorded at seed time — not by matching on exercise name or day,
// so it can never touch anything you logged yourself, even if you've since
// created a real exercise with the same name as a demo one.
export async function clearSeedData(): Promise<boolean> {
  if (!__DEV__) return false

  const raw = await AsyncStorage.getItem(SEED_LEDGER_KEY)
  if (!raw) return false

  const ledger: SeedLedger = JSON.parse(raw)

  deleteByIds('sets', ledger.setIds)
  deleteByIds('body_weight', ledger.bodyWeightIds)
  deleteByIds('exercises', ledger.exerciseIds)
  for (const name of ledger.dayNames) {
    db.runSync('DELETE FROM days WHERE name = ?', [name])
  }

  await AsyncStorage.removeItem(SEED_LEDGER_KEY)
  return true
}