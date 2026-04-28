// Local SQLite-on-device for the Capacitor build.
//
// Mirrors the same data model and ordering as the Express server (see
// server/storage.ts) so the React Query cache keys + components don't have to
// change at all. We use raw SQL here instead of Drizzle to avoid pulling
// better-sqlite3 into the browser bundle.

import {
  CapacitorSQLite,
  SQLiteConnection,
  SQLiteDBConnection,
} from "@capacitor-community/sqlite";
import { Capacitor } from "@capacitor/core";
import type {
  MoodEntry,
  InsertMoodEntry,
  Habit,
  InsertHabit,
  Task,
  InsertTask,
} from "@shared/schema";

const DB_NAME = "inside_weather";
const DB_VERSION = 1;

let sqlite: SQLiteConnection | null = null;
let db: SQLiteDBConnection | null = null;

export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

async function getDb(): Promise<SQLiteDBConnection> {
  if (db) return db;

  sqlite = new SQLiteConnection(CapacitorSQLite);

  // Reuse a connection if one already exists (Capacitor lifecycle quirk).
  const isConn = (await sqlite.isConnection(DB_NAME, false)).result;
  db = isConn
    ? await sqlite.retrieveConnection(DB_NAME, false)
    : await sqlite.createConnection(DB_NAME, false, "no-encryption", DB_VERSION, false);

  await db.open();

  // Schema — mirrors server/storage.ts. Indexes added for date/range queries.
  await db.execute(`
    CREATE TABLE IF NOT EXISTS mood_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      mood_level INTEGER NOT NULL,
      mood_adjective TEXT,
      note TEXT,
      habits TEXT,
      logged_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_mood_entries_date ON mood_entries(date);
    CREATE TABLE IF NOT EXISTS habits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      archived INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      completed INTEGER DEFAULT 0,
      completed_at TEXT,
      due_date TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Defensive migrations for older DBs.
  const colsRes = await db.query("PRAGMA table_info(mood_entries)");
  const cols = (colsRes.values || []) as Array<{ name: string }>;
  if (!cols.some((c) => c.name === "mood_adjective")) {
    await db.execute("ALTER TABLE mood_entries ADD COLUMN mood_adjective TEXT");
  }
  if (!cols.some((c) => c.name === "logged_at")) {
    await db.execute("ALTER TABLE mood_entries ADD COLUMN logged_at TEXT");
    await db.execute(
      "UPDATE mood_entries SET logged_at = created_at WHERE logged_at IS NULL",
    );
  }

  // Seed default habits if empty.
  const countRes = await db.query("SELECT COUNT(*) as n FROM habits");
  const n = ((countRes.values || [])[0] as { n: number } | undefined)?.n ?? 0;
  if (n === 0) {
    const defaults: InsertHabit[] = [
      { name: "Exercise", icon: "dumbbell", color: "rose", sortOrder: 0 },
      { name: "Read", icon: "book-open", color: "blue", sortOrder: 1 },
      { name: "Meditate", icon: "brain", color: "purple", sortOrder: 2 },
      { name: "Cook", icon: "chef-hat", color: "orange", sortOrder: 3 },
      { name: "Walk", icon: "footprints", color: "green", sortOrder: 4 },
      { name: "Journal", icon: "pen-line", color: "amber", sortOrder: 5 },
      { name: "Sleep well", icon: "moon", color: "indigo", sortOrder: 6 },
      { name: "Hydrate", icon: "droplets", color: "cyan", sortOrder: 7 },
    ];
    for (const h of defaults) {
      await db.run(
        "INSERT INTO habits (name, icon, color, archived, sort_order) VALUES (?, ?, ?, ?, ?)",
        [h.name, h.icon, h.color, h.archived ?? 0, h.sortOrder ?? 0],
      );
    }
  }

  return db;
}

// ---------------------------------------------------------------------------
// Row mapping — DB columns are snake_case, app types are camelCase.
// ---------------------------------------------------------------------------

interface MoodEntryRow {
  id: number;
  date: string;
  mood_level: number;
  mood_adjective: string | null;
  note: string | null;
  habits: string | null;
  logged_at: string | null;
  created_at: string;
}

interface HabitRow {
  id: number;
  name: string;
  icon: string;
  color: string;
  archived: number | null;
  sort_order: number | null;
}

interface TaskRow {
  id: number;
  title: string;
  completed: number | null;
  completed_at: string | null;
  due_date: string | null;
  created_at: string;
}

const mapMood = (r: MoodEntryRow): MoodEntry => ({
  id: r.id,
  date: r.date,
  moodLevel: r.mood_level,
  moodAdjective: r.mood_adjective,
  note: r.note,
  habits: r.habits,
  loggedAt: r.logged_at,
  createdAt: r.created_at,
});

const mapHabit = (r: HabitRow): Habit => ({
  id: r.id,
  name: r.name,
  icon: r.icon,
  color: r.color,
  archived: r.archived,
  sortOrder: r.sort_order,
});

const mapTask = (r: TaskRow): Task => ({
  id: r.id,
  title: r.title,
  completed: r.completed,
  completedAt: r.completed_at,
  dueDate: r.due_date,
  createdAt: r.created_at,
});

// ---------------------------------------------------------------------------
// Mood entries
// ---------------------------------------------------------------------------

export async function getAllMoodEntries(): Promise<MoodEntry[]> {
  const d = await getDb();
  const r = await d.query(
    "SELECT * FROM mood_entries ORDER BY date DESC, logged_at DESC, created_at DESC",
  );
  return ((r.values || []) as MoodEntryRow[]).map(mapMood);
}

export async function getMoodEntriesInRange(
  start: string,
  end: string,
): Promise<MoodEntry[]> {
  const d = await getDb();
  const r = await d.query(
    "SELECT * FROM mood_entries WHERE date >= ? AND date <= ? ORDER BY date DESC, logged_at DESC, created_at DESC",
    [start, end],
  );
  return ((r.values || []) as MoodEntryRow[]).map(mapMood);
}

export async function getMoodEntryByDate(date: string): Promise<MoodEntry | undefined> {
  const d = await getDb();
  const r = await d.query(
    "SELECT * FROM mood_entries WHERE date = ? ORDER BY logged_at DESC, created_at DESC LIMIT 1",
    [date],
  );
  const rows = (r.values || []) as MoodEntryRow[];
  return rows[0] ? mapMood(rows[0]) : undefined;
}

export async function getMoodEntriesByDate(date: string): Promise<MoodEntry[]> {
  const d = await getDb();
  const r = await d.query(
    "SELECT * FROM mood_entries WHERE date = ? ORDER BY logged_at DESC, created_at DESC",
    [date],
  );
  return ((r.values || []) as MoodEntryRow[]).map(mapMood);
}

export async function createMoodEntry(entry: InsertMoodEntry): Promise<MoodEntry> {
  const d = await getDb();
  const r = await d.run(
    "INSERT INTO mood_entries (date, mood_level, mood_adjective, note, habits, logged_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      entry.date,
      entry.moodLevel,
      entry.moodAdjective ?? null,
      entry.note ?? null,
      entry.habits ?? null,
      entry.loggedAt ?? null,
      entry.createdAt,
    ],
  );
  const id = r.changes?.lastId ?? 0;
  const fetched = await d.query("SELECT * FROM mood_entries WHERE id = ?", [id]);
  return mapMood((fetched.values || [])[0] as MoodEntryRow);
}

export async function updateMoodEntry(
  id: number,
  patch: Partial<InsertMoodEntry>,
): Promise<MoodEntry | undefined> {
  const d = await getDb();
  // Map camelCase keys to snake_case columns. Only allow known columns.
  const colMap: Record<string, string> = {
    date: "date",
    moodLevel: "mood_level",
    moodAdjective: "mood_adjective",
    note: "note",
    habits: "habits",
    loggedAt: "logged_at",
    createdAt: "created_at",
  };
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  for (const [k, v] of Object.entries(patch)) {
    const col = colMap[k];
    if (!col) continue;
    sets.push(`${col} = ?`);
    vals.push(v as string | number | null);
  }
  if (sets.length === 0) {
    return getMoodEntryById(id);
  }
  vals.push(id);
  await d.run(`UPDATE mood_entries SET ${sets.join(", ")} WHERE id = ?`, vals);
  return getMoodEntryById(id);
}

async function getMoodEntryById(id: number): Promise<MoodEntry | undefined> {
  const d = await getDb();
  const r = await d.query("SELECT * FROM mood_entries WHERE id = ?", [id]);
  const rows = (r.values || []) as MoodEntryRow[];
  return rows[0] ? mapMood(rows[0]) : undefined;
}

export async function deleteMoodEntry(id: number): Promise<void> {
  const d = await getDb();
  await d.run("DELETE FROM mood_entries WHERE id = ?", [id]);
}

// ---------------------------------------------------------------------------
// Habits
// ---------------------------------------------------------------------------

export async function getAllHabits(): Promise<Habit[]> {
  const d = await getDb();
  const r = await d.query("SELECT * FROM habits ORDER BY sort_order ASC");
  return ((r.values || []) as HabitRow[]).map(mapHabit);
}

export async function createHabit(h: InsertHabit): Promise<Habit> {
  const d = await getDb();
  const r = await d.run(
    "INSERT INTO habits (name, icon, color, archived, sort_order) VALUES (?, ?, ?, ?, ?)",
    [h.name, h.icon, h.color, h.archived ?? 0, h.sortOrder ?? 0],
  );
  const id = r.changes?.lastId ?? 0;
  const fetched = await d.query("SELECT * FROM habits WHERE id = ?", [id]);
  return mapHabit((fetched.values || [])[0] as HabitRow);
}

export async function updateHabit(
  id: number,
  patch: Partial<InsertHabit>,
): Promise<Habit | undefined> {
  const d = await getDb();
  const colMap: Record<string, string> = {
    name: "name",
    icon: "icon",
    color: "color",
    archived: "archived",
    sortOrder: "sort_order",
  };
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  for (const [k, v] of Object.entries(patch)) {
    const col = colMap[k];
    if (!col) continue;
    sets.push(`${col} = ?`);
    vals.push(v as string | number | null);
  }
  if (sets.length === 0) return getHabitById(id);
  vals.push(id);
  await d.run(`UPDATE habits SET ${sets.join(", ")} WHERE id = ?`, vals);
  return getHabitById(id);
}

async function getHabitById(id: number): Promise<Habit | undefined> {
  const d = await getDb();
  const r = await d.query("SELECT * FROM habits WHERE id = ?", [id]);
  const rows = (r.values || []) as HabitRow[];
  return rows[0] ? mapHabit(rows[0]) : undefined;
}

export async function deleteHabit(id: number): Promise<void> {
  const d = await getDb();
  await d.run("DELETE FROM habits WHERE id = ?", [id]);
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export async function getAllTasks(): Promise<Task[]> {
  const d = await getDb();
  const r = await d.query("SELECT * FROM tasks ORDER BY created_at DESC");
  return ((r.values || []) as TaskRow[]).map(mapTask);
}

export async function createTask(t: InsertTask): Promise<Task> {
  const d = await getDb();
  const r = await d.run(
    "INSERT INTO tasks (title, completed, completed_at, due_date, created_at) VALUES (?, ?, ?, ?, ?)",
    [t.title, t.completed ?? 0, t.completedAt ?? null, t.dueDate ?? null, t.createdAt],
  );
  const id = r.changes?.lastId ?? 0;
  const fetched = await d.query("SELECT * FROM tasks WHERE id = ?", [id]);
  return mapTask((fetched.values || [])[0] as TaskRow);
}

export async function updateTask(
  id: number,
  patch: Partial<InsertTask>,
): Promise<Task | undefined> {
  const d = await getDb();
  const colMap: Record<string, string> = {
    title: "title",
    completed: "completed",
    completedAt: "completed_at",
    dueDate: "due_date",
    createdAt: "created_at",
  };
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  for (const [k, v] of Object.entries(patch)) {
    const col = colMap[k];
    if (!col) continue;
    sets.push(`${col} = ?`);
    vals.push(v as string | number | null);
  }
  if (sets.length === 0) return getTaskById(id);
  vals.push(id);
  await d.run(`UPDATE tasks SET ${sets.join(", ")} WHERE id = ?`, vals);
  return getTaskById(id);
}

async function getTaskById(id: number): Promise<Task | undefined> {
  const d = await getDb();
  const r = await d.query("SELECT * FROM tasks WHERE id = ?", [id]);
  const rows = (r.values || []) as TaskRow[];
  return rows[0] ? mapTask(rows[0]) : undefined;
}

export async function deleteTask(id: number): Promise<void> {
  const d = await getDb();
  await d.run("DELETE FROM tasks WHERE id = ?", [id]);
}
