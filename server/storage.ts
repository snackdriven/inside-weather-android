import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { eq, desc, and, gte, lte } from "drizzle-orm";
import {
  moodEntries,
  habits,
  tasks,
  type MoodEntry,
  type InsertMoodEntry,
  type Habit,
  type InsertHabit,
  type Task,
  type InsertTask,
} from "@shared/schema";

export interface IStorage {
  // Mood entries
  getMoodEntries(): MoodEntry[];
  getMoodEntry(id: number): MoodEntry | undefined;
  getMoodEntryByDate(date: string): MoodEntry | undefined; // latest of the day
  getMoodEntriesByDate(date: string): MoodEntry[]; // all entries for the day
  getMoodEntriesInRange(startDate: string, endDate: string): MoodEntry[];
  createMoodEntry(entry: InsertMoodEntry): MoodEntry;
  updateMoodEntry(id: number, entry: Partial<InsertMoodEntry>): MoodEntry | undefined;
  deleteMoodEntry(id: number): void;

  // Habits
  getHabits(): Habit[];
  getHabit(id: number): Habit | undefined;
  createHabit(habit: InsertHabit): Habit;
  updateHabit(id: number, habit: Partial<InsertHabit>): Habit | undefined;
  deleteHabit(id: number): void;

  // Tasks
  getTasks(): Task[];
  getTask(id: number): Task | undefined;
  createTask(task: InsertTask): Task;
  updateTask(id: number, task: Partial<InsertTask>): Task | undefined;
  deleteTask(id: number): void;
}

const sqlite = new Database("data.db");
sqlite.pragma("journal_mode = WAL");
const db = drizzle(sqlite);

export class DatabaseStorage implements IStorage {
  constructor() {
    // Create tables if not exist
    sqlite.exec(`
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

    // Defensive migrations for pre-existing DBs.
    try {
      const cols = sqlite
        .prepare("PRAGMA table_info(mood_entries)")
        .all() as Array<{ name: string }>;
      if (!cols.some((c) => c.name === "mood_adjective")) {
        sqlite.exec("ALTER TABLE mood_entries ADD COLUMN mood_adjective TEXT");
      }
      if (!cols.some((c) => c.name === "logged_at")) {
        sqlite.exec("ALTER TABLE mood_entries ADD COLUMN logged_at TEXT");
        // Backfill: if a row has no logged_at, treat created_at as the
        // logged time so ordering still works for legacy data.
        sqlite.exec(
          "UPDATE mood_entries SET logged_at = created_at WHERE logged_at IS NULL",
        );
      }
    } catch (err) {
      console.warn("mood_entries migration skipped:", err);
    }

    // Seed default habits if empty
    const count = db.select().from(habits).all().length;
    if (count === 0) {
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
        db.insert(habits).values(h).run();
      }
    }
  }

  // Mood entries
  getMoodEntries(): MoodEntry[] {
    return db.select().from(moodEntries).orderBy(desc(moodEntries.date)).all();
  }

  getMoodEntry(id: number): MoodEntry | undefined {
    return db.select().from(moodEntries).where(eq(moodEntries.id, id)).get();
  }

  getMoodEntryByDate(date: string): MoodEntry | undefined {
    // Return the LATEST entry for the date (by logged_at, falling back to
    // created_at for legacy rows).
    return db
      .select()
      .from(moodEntries)
      .where(eq(moodEntries.date, date))
      .orderBy(desc(moodEntries.loggedAt), desc(moodEntries.createdAt))
      .get();
  }

  getMoodEntriesByDate(date: string): MoodEntry[] {
    return db
      .select()
      .from(moodEntries)
      .where(eq(moodEntries.date, date))
      .orderBy(desc(moodEntries.loggedAt), desc(moodEntries.createdAt))
      .all();
  }

  getMoodEntriesInRange(startDate: string, endDate: string): MoodEntry[] {
    return db
      .select()
      .from(moodEntries)
      .where(and(gte(moodEntries.date, startDate), lte(moodEntries.date, endDate)))
      .orderBy(desc(moodEntries.date), desc(moodEntries.loggedAt), desc(moodEntries.createdAt))
      .all();
  }

  createMoodEntry(entry: InsertMoodEntry): MoodEntry {
    return db.insert(moodEntries).values(entry).returning().get();
  }

  updateMoodEntry(id: number, entry: Partial<InsertMoodEntry>): MoodEntry | undefined {
    return db.update(moodEntries).set(entry).where(eq(moodEntries.id, id)).returning().get();
  }

  deleteMoodEntry(id: number): void {
    db.delete(moodEntries).where(eq(moodEntries.id, id)).run();
  }

  // Habits
  getHabits(): Habit[] {
    return db.select().from(habits).orderBy(habits.sortOrder).all();
  }

  getHabit(id: number): Habit | undefined {
    return db.select().from(habits).where(eq(habits.id, id)).get();
  }

  createHabit(habit: InsertHabit): Habit {
    return db.insert(habits).values(habit).returning().get();
  }

  updateHabit(id: number, habit: Partial<InsertHabit>): Habit | undefined {
    return db.update(habits).set(habit).where(eq(habits.id, id)).returning().get();
  }

  deleteHabit(id: number): void {
    db.delete(habits).where(eq(habits.id, id)).run();
  }

  // Tasks
  getTasks(): Task[] {
    return db.select().from(tasks).orderBy(desc(tasks.createdAt)).all();
  }

  getTask(id: number): Task | undefined {
    return db.select().from(tasks).where(eq(tasks.id, id)).get();
  }

  createTask(task: InsertTask): Task {
    return db.insert(tasks).values(task).returning().get();
  }

  updateTask(id: number, task: Partial<InsertTask>): Task | undefined {
    return db.update(tasks).set(task).where(eq(tasks.id, id)).returning().get();
  }

  deleteTask(id: number): void {
    db.delete(tasks).where(eq(tasks.id, id)).run();
  }
}

export const storage = new DatabaseStorage();
