import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Mood entries — the core of the app. Multiple entries per day are allowed;
// loggedAt orders them within a day. createdAt is db-write time and may differ
// if we ever support backdating an entry.
export const moodEntries = sqliteTable("mood_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(), // YYYY-MM-DD
  moodLevel: integer("mood_level").notNull(), // 1-5 (awful to rad)
  moodAdjective: text("mood_adjective"), // whimsical adjective shown at save time
  note: text("note"),
  habits: text("habits"), // JSON array of habit IDs completed
  loggedAt: text("logged_at"), // ISO timestamp of when this mood was logged
  createdAt: text("created_at").notNull(),
});

// Habits — customizable activities to track
export const habits = sqliteTable("habits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  icon: text("icon").notNull(), // lucide icon name
  color: text("color").notNull(), // tailwind color class
  archived: integer("archived").default(0),
  sortOrder: integer("sort_order").default(0),
});

// Tasks — to-do items with completion
export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  completed: integer("completed").default(0),
  completedAt: text("completed_at"),
  dueDate: text("due_date"), // YYYY-MM-DD
  createdAt: text("created_at").notNull(),
});

// Insert schemas
export const insertMoodEntrySchema = createInsertSchema(moodEntries).omit({ id: true });
export const insertHabitSchema = createInsertSchema(habits).omit({ id: true });
export const insertTaskSchema = createInsertSchema(tasks).omit({ id: true });

// Types
export type MoodEntry = typeof moodEntries.$inferSelect;
export type InsertMoodEntry = z.infer<typeof insertMoodEntrySchema>;
export type Habit = typeof habits.$inferSelect;
export type InsertHabit = z.infer<typeof insertHabitSchema>;
export type Task = typeof tasks.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;
