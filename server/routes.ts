import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { insertMoodEntrySchema, insertHabitSchema, insertTaskSchema } from "@shared/schema";

export async function registerRoutes(server: Server, app: Express) {
  // === Mood Entries ===
  app.get("/api/moods", (_req, res) => {
    const entries = storage.getMoodEntries();
    res.json(entries);
  });

  app.get("/api/moods/range", (req, res) => {
    const { start, end } = req.query;
    if (!start || !end) return res.status(400).json({ error: "start and end required" });
    const entries = storage.getMoodEntriesInRange(start as string, end as string);
    res.json(entries);
  });

  app.get("/api/moods/date/:date", (req, res) => {
    const entry = storage.getMoodEntryByDate(req.params.date);
    if (!entry) return res.status(404).json({ error: "Not found" });
    res.json(entry);
  });

  // All entries for a given date (multiple moods per day are allowed).
  app.get("/api/moods/date/:date/all", (req, res) => {
    const entries = storage.getMoodEntriesByDate(req.params.date);
    res.json(entries);
  });

  app.post("/api/moods", (req, res) => {
    const parsed = insertMoodEntrySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
    const entry = storage.createMoodEntry(parsed.data);
    res.status(201).json(entry);
  });

  app.patch("/api/moods/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const entry = storage.updateMoodEntry(id, req.body);
    if (!entry) return res.status(404).json({ error: "Not found" });
    res.json(entry);
  });

  app.delete("/api/moods/:id", (req, res) => {
    storage.deleteMoodEntry(parseInt(req.params.id));
    res.status(204).send();
  });

  // === Habits ===
  app.get("/api/habits", (_req, res) => {
    const habits = storage.getHabits();
    res.json(habits);
  });

  app.post("/api/habits", (req, res) => {
    const parsed = insertHabitSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
    const habit = storage.createHabit(parsed.data);
    res.status(201).json(habit);
  });

  app.patch("/api/habits/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const habit = storage.updateHabit(id, req.body);
    if (!habit) return res.status(404).json({ error: "Not found" });
    res.json(habit);
  });

  app.delete("/api/habits/:id", (req, res) => {
    storage.deleteHabit(parseInt(req.params.id));
    res.status(204).send();
  });

  // === Tasks ===
  app.get("/api/tasks", (_req, res) => {
    const tasks = storage.getTasks();
    res.json(tasks);
  });

  app.post("/api/tasks", (req, res) => {
    const parsed = insertTaskSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
    const task = storage.createTask(parsed.data);
    res.status(201).json(task);
  });

  app.patch("/api/tasks/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const task = storage.updateTask(id, req.body);
    if (!task) return res.status(404).json({ error: "Not found" });
    res.json(task);
  });

  app.delete("/api/tasks/:id", (req, res) => {
    storage.deleteTask(parseInt(req.params.id));
    res.status(204).send();
  });
}
