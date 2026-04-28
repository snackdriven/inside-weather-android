import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { MOOD_LEVELS, MOOD_ADJECTIVES, HABIT_COLORS, HABIT_COLORS_ACTIVE, getTodayDate, getGreeting } from "@/lib/constants";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Check, Lock, Unlock, Dices, EyeOff, RotateCcw, Plus, Pencil, Trash2 } from "lucide-react";
import type { MoodEntry, Habit } from "@shared/schema";
import HabitIcon from "@/components/habit-icon";
import MoodFace from "@/components/mood-face";

const LONG_PRESS_MS = 450;

// Pick a random adjective for a mood level, optionally avoiding the current one
// and respecting a banished set. Falls back to the full pool if everything is
// banished (so the user always sees something).
function pickAdjective(
  level: number,
  avoid?: string,
  banished?: Set<string>,
): string {
  const fullPool = MOOD_ADJECTIVES[level] || [];
  if (fullPool.length === 0) return "";
  const pool = banished
    ? fullPool.filter((a) => !banished.has(a))
    : fullPool;
  const usePool = pool.length > 0 ? pool : fullPool;
  if (usePool.length === 1) return usePool[0];
  let pick = usePool[Math.floor(Math.random() * usePool.length)];
  let guard = 0;
  while (avoid && pick === avoid && guard < 8) {
    pick = usePool[Math.floor(Math.random() * usePool.length)];
    guard++;
  }
  return pick;
}

export default function HomePage() {
  const today = getTodayDate();
  const { toast } = useToast();

  const [selectedMood, setSelectedMood] = useState<number | null>(null);
  const [selectedHabits, setSelectedHabits] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [existingEntry, setExistingEntry] = useState<MoodEntry | null>(null);

  // Whimsical adjective state: one current adjective per mood level + lock map.
  const initialAdjectives = useMemo(() => {
    const map: Record<number, string> = {};
    MOOD_LEVELS.forEach((m) => {
      map[m.level] = pickAdjective(m.level);
    });
    return map;
  }, []);
  const [adjectives, setAdjectives] = useState<Record<number, string>>(initialAdjectives);
  const [locked, setLocked] = useState<Record<number, boolean>>({});
  const [rerollSpin, setRerollSpin] = useState(0);

  // Banished adjectives per mood level (Set for fast membership checks).
  const [banished, setBanished] = useState<Record<number, Set<string>>>(() => {
    const map: Record<number, Set<string>> = {};
    MOOD_LEVELS.forEach((m) => {
      map[m.level] = new Set();
    });
    return map;
  });
  const [showBanished, setShowBanished] = useState(false);

  // Long-press tracking: timer + flag so the click that follows a long-press
  // doesn't also fire the regular onClick (mood selection).
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);

  const toggleLock = (level: number) => {
    setLocked((prev) => ({ ...prev, [level]: !prev[level] }));
  };

  // A level is "pinned" if it matches today's saved entry. Saved adjectives
  // never reroll, never get banished — they're the source of truth for the day.
  const isPinned = (level: number) =>
    !!existingEntry && existingEntry.moodLevel === level && !!existingEntry.moodAdjective;

  const rerollAdjectives = () => {
    setAdjectives((prev) => {
      const next = { ...prev };
      MOOD_LEVELS.forEach((m) => {
        if (!locked[m.level] && !isPinned(m.level)) {
          next[m.level] = pickAdjective(m.level, prev[m.level], banished[m.level]);
        }
      });
      return next;
    });
    setRerollSpin((n) => n + 1);
  };

  const banishAdjective = (level: number, word: string) => {
    // A pinned (saved) word can't be banished — it's the day's truth.
    if (isPinned(level)) {
      toast({
        title: "Already in the archive",
        description: `"${word}" is today's official label. Amend the entry first if you want to change it.`,
      });
      return;
    }
    setBanished((prev) => {
      const nextSet = new Set(prev[level]);
      nextSet.add(word);
      return { ...prev, [level]: nextSet };
    });
    // Immediately replace the banished word with a fresh pick.
    setAdjectives((prev) => {
      const merged = new Set(banished[level]);
      merged.add(word);
      return { ...prev, [level]: pickAdjective(level, word, merged) };
    });
    // If it was locked, unlock — keeping a banished lock makes no sense.
    setLocked((prev) => ({ ...prev, [level]: false }));
    toast({
      title: "Banished",
      description: `"${word}" has been escorted out. It will not return uninvited.`,
    });
  };

  const restoreAdjective = (level: number, word: string) => {
    setBanished((prev) => {
      const nextSet = new Set(prev[level]);
      nextSet.delete(word);
      return { ...prev, [level]: nextSet };
    });
  };

  const handlePressStart = (level: number, word: string) => {
    longPressFiredRef.current = false;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      longPressFiredRef.current = true;
      // Haptic nudge on supported devices.
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try { navigator.vibrate?.(15); } catch {}
      }
      banishAdjective(level, word);
    }, LONG_PRESS_MS);
  };

  const handlePressEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const allLocked = MOOD_LEVELS.every((m) => locked[m.level]);
  const totalBanished = MOOD_LEVELS.reduce(
    (sum, m) => sum + (banished[m.level]?.size || 0),
    0,
  );

  const { data: habits = [] } = useQuery<Habit[]>({
    queryKey: ["/api/habits"],
  });

  // All of today's entries (most recent first). Multiple moods per day are
  // allowed — we load them all so the user can amend a specific one or stack
  // a new entry on top.
  const { data: todayEntries = [], isLoading } = useQuery<MoodEntry[]>({
    queryKey: ["/api/moods/date-all", today],
    queryFn: async () => {
      try {
        const res = await apiRequest("GET", `/api/moods/date/${today}/all`);
        return await res.json();
      } catch {
        return [];
      }
    },
  });

  // Hydrate the editor with the latest entry on first load. After that, the
  // user controls what's loaded via the "Today's log" rail and the New/Amend
  // buttons — we don't want re-renders from the query to clobber edits.
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (hydratedRef.current) return;
    if (todayEntries.length > 0) {
      const latest = todayEntries[0];
      setExistingEntry(latest);
      setSelectedMood(latest.moodLevel);
      setSelectedHabits(latest.habits ? JSON.parse(latest.habits) : []);
      setNote(latest.note || "");
      if (latest.moodAdjective) {
        setAdjectives((prev) => ({
          ...prev,
          [latest.moodLevel]: latest.moodAdjective as string,
        }));
      }
      hydratedRef.current = true;
    }
  }, [todayEntries]);

  // Load a specific past entry from today into the editor.
  const loadEntryIntoEditor = (entry: MoodEntry) => {
    setExistingEntry(entry);
    setSelectedMood(entry.moodLevel);
    setSelectedHabits(entry.habits ? JSON.parse(entry.habits) : []);
    setNote(entry.note || "");
    if (entry.moodAdjective) {
      setAdjectives((prev) => ({
        ...prev,
        [entry.moodLevel]: entry.moodAdjective as string,
      }));
    }
  };

  // Reset the editor to a blank slate so the user can log a fresh new mood.
  const startNewEntry = () => {
    setExistingEntry(null);
    setSelectedMood(null);
    setSelectedHabits([]);
    setNote("");
    // Re-roll all unlocked adjectives so the new entry feels fresh.
    setAdjectives((prev) => {
      const next = { ...prev };
      MOOD_LEVELS.forEach((m) => {
        if (!locked[m.level]) {
          next[m.level] = pickAdjective(m.level, prev[m.level], banished[m.level]);
        }
      });
      return next;
    });
    setRerollSpin((n) => n + 1);
  };

  const invalidateMoodQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/moods/date-all", today] });
    queryClient.invalidateQueries({ queryKey: ["/api/moods/date", today] });
    queryClient.invalidateQueries({ queryKey: ["/api/moods"] });
    queryClient.invalidateQueries({ queryKey: ["/api/moods/range"] });
  };

  // Amend the currently-loaded entry in place.
  const amendMutation = useMutation({
    mutationFn: async () => {
      if (!existingEntry) throw new Error("No entry loaded to amend");
      const payload = {
        date: today,
        moodLevel: selectedMood!,
        moodAdjective: selectedMood ? adjectives[selectedMood] || null : null,
        note: note || null,
        habits: JSON.stringify(selectedHabits),
      };
      return apiRequest("PATCH", `/api/moods/${existingEntry.id}`, payload);
    },
    onSuccess: async (res) => {
      const updated = await res.json();
      setExistingEntry(updated);
      invalidateMoodQueries();
      toast({
        title: "Re-recorded",
        description: "Past you and present you have reached an understanding.",
      });
    },
  });

  // Save a brand-new entry for today (stacks on top of any existing).
  const newMutation = useMutation({
    mutationFn: async () => {
      const now = new Date().toISOString();
      const payload = {
        date: today,
        moodLevel: selectedMood!,
        moodAdjective: selectedMood ? adjectives[selectedMood] || null : null,
        note: note || null,
        habits: JSON.stringify(selectedHabits),
        loggedAt: now,
        createdAt: now,
      };
      return apiRequest("POST", "/api/moods", payload);
    },
    onSuccess: async (res) => {
      const created = await res.json();
      setExistingEntry(created);
      invalidateMoodQueries();
      toast({
        title: todayEntries.length > 0 ? "Stacked" : "Logged",
        description:
          todayEntries.length > 0
            ? "Another mood, dutifully recorded. The day contains multitudes."
            : "Tucked into the archive next to a small ceramic frog.",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/moods/${id}`),
    onSuccess: () => {
      // If the deleted entry was loaded, reset the editor.
      setExistingEntry(null);
      setSelectedMood(null);
      setSelectedHabits([]);
      setNote("");
      invalidateMoodQueries();
      toast({
        title: "Stricken from the record",
        description: "That mood has been quietly excused from the archive.",
      });
    },
  });

  const toggleHabit = (id: number) => {
    setSelectedHabits((prev) =>
      prev.includes(id) ? prev.filter((h) => h !== id) : [...prev, id]
    );
  };

  const activeHabits = habits.filter((h) => !h.archived);
  const moodConfig = selectedMood ? MOOD_LEVELS[selectedMood - 1] : null;
  const selectedAdjective = selectedMood ? adjectives[selectedMood] : null;

  if (isLoading) {
    return (
      <div className="space-y-8 pt-6">
        <div className="space-y-3">
          <div className="h-4 w-24 bg-muted rounded animate-pulse" />
          <div className="h-7 w-48 bg-muted rounded animate-pulse" />
        </div>
        <div className="aspect-[4/3] rounded-3xl bg-muted animate-pulse" />
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="aspect-square rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const dateDisplay = new Date(today + "T12:00:00").toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="space-y-7 pt-2 pb-4">
      {/* Greeting header */}
      <div className="hero-rail py-1 space-y-1.5">
        <p className="mono-label text-[10px] text-brand-magenta">
          {dateDisplay}
        </p>
        <h2 data-testid="text-page-title" className="display-heading text-[26px] leading-[1.1]">
          {existingEntry ? (
            <>
              {getGreeting()}.<br />
              <span className="text-muted-foreground font-semibold normal-case tracking-tight" style={{fontFamily: 'var(--font-sans)'}}>Today is filed under “handled.”</span>
            </>
          ) : (
            <>
              {getGreeting()}.<br />
              <span className="text-muted-foreground font-semibold normal-case tracking-tight" style={{fontFamily: 'var(--font-sans)'}}>What's the weather inside.</span>
            </>
          )}
        </h2>
      </div>

      {/* Hero mood card */}
      <div
        data-testid="mood-hero"
        className={`relative overflow-hidden rounded-3xl border border-border transition-all duration-500 ${
          moodConfig ? "" : "bg-card"
        }`}
      >
        {/* Gradient backdrop when mood selected */}
        {moodConfig && (
          <>
            <div
              className={`absolute inset-0 bg-gradient-to-br ${moodConfig.gradient} opacity-90`}
            />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.25),transparent_60%)]" />
          </>
        )}

        <div className="relative px-6 py-8">
          {moodConfig ? (
            <div className="flex flex-col items-center text-center text-white">
              <MoodFace level={selectedMood as 1 | 2 | 3 | 4 | 5} size={88} className="mb-3 drop-shadow-sm" />
              <p className="mono-label text-[10px] opacity-85">
                Reading: today, you are
              </p>
              <p
                key={`hero-${selectedMood}-${selectedAdjective}`}
                className="display-heading text-[40px] mt-1 leading-[1.05] animate-in fade-in slide-in-from-bottom-1 duration-300"
              >
                {selectedAdjective}
              </p>
              <p className="mono-label text-[9px] opacity-70 mt-1.5">
                aka {moodConfig.label.toLowerCase()}
              </p>
            </div>
          ) : (
            <p className="text-center text-muted-foreground text-sm py-6 leading-relaxed px-4">
              Five faces. One of them is approximately you.<br />
              <span className="text-muted-foreground/70">Tap the one that wouldn't lie under oath.</span>
            </p>
          )}
        </div>
      </div>

      {/* Mood selector — pills with lockable, banishable adjectives */}
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between accent-underline">
          <h3 className="mono-label text-[11px] text-brand-magenta">// Pick your flavor</h3>
          <span className="font-mono text-[10px] text-muted-foreground tabular">
            🔒 keep · 🎲 swap · hold to banish
          </span>
        </div>
        <div className="flex gap-1.5 justify-between" data-testid="mood-selector">
          {MOOD_LEVELS.map((mood) => {
            const isSelected = selectedMood === mood.level;
            const adj = adjectives[mood.level];
            const isLocked = !!locked[mood.level];
            const pinned = isPinned(mood.level);
            return (
              <div
                key={mood.level}
                className={`group relative flex-1 flex flex-col items-center gap-1.5 py-3 px-1 rounded-2xl transition-all ${
                  isSelected
                    ? `${mood.softBg} ring-2 ring-current ${mood.color}`
                    : "bg-card border border-border hover:border-foreground/20"
                }`}
              >
                {/* Top-right indicator: archived (saved) takes precedence over lock */}
                {pinned ? (
                  <div
                    aria-label={`${adj} is archived for today`}
                    title="Archived for today"
                    className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center bg-brand-green/20 text-brand-green"
                  >
                    <Check className="w-2.5 h-2.5" strokeWidth={3} />
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid={`lock-${mood.level}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleLock(mood.level);
                    }}
                    aria-label={isLocked ? `Unlock ${adj}` : `Lock ${adj}`}
                    className={`absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                      isLocked
                        ? "bg-brand-magenta/20 text-brand-magenta"
                        : "text-muted-foreground/50 hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {isLocked ? (
                      <Lock className="w-2.5 h-2.5" strokeWidth={2.8} />
                    ) : (
                      <Unlock className="w-2.5 h-2.5" strokeWidth={2.2} />
                    )}
                  </button>
                )}

                {/* Main mood button — click to select, long-press to banish */}
                <button
                  type="button"
                  data-testid={`mood-${mood.level}`}
                  onClick={() => {
                    if (longPressFiredRef.current) {
                      longPressFiredRef.current = false;
                      return;
                    }
                    setSelectedMood(mood.level);
                  }}
                  onPointerDown={() => handlePressStart(mood.level, adj)}
                  onPointerUp={handlePressEnd}
                  onPointerLeave={handlePressEnd}
                  onPointerCancel={handlePressEnd}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{ touchAction: "manipulation", WebkitTouchCallout: "none", userSelect: "none" }}
                  className="flex flex-col items-center gap-1.5 w-full pt-1"
                >
                  <div className={isSelected ? mood.color : "text-muted-foreground group-hover:text-foreground transition-colors"}>
                    <MoodFace level={mood.level} size={28} />
                  </div>
                  <span
                    key={`adj-${mood.level}-${rerollSpin}-${adj}`}
                    className={`text-[10px] font-semibold tracking-tight leading-tight text-center px-0.5 line-clamp-2 min-h-[24px] flex items-center animate-in fade-in slide-in-from-bottom-1 duration-300 ${
                      isSelected ? mood.color : "text-muted-foreground"
                    }`}
                  >
                    {adj}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Reroll + banished controls */}
        <div className="flex gap-2">
          <button
            type="button"
            data-testid="button-reroll"
            onClick={rerollAdjectives}
            disabled={allLocked}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-border hover:border-brand-green/60 hover:bg-brand-green/5 disabled:opacity-40 disabled:cursor-not-allowed transition-all group"
          >
            <Dices
              className="w-3.5 h-3.5 text-brand-green transition-transform duration-500 group-hover:rotate-[20deg]"
              strokeWidth={2.4}
              style={{ transform: `rotate(${rerollSpin * 60}deg)` }}
            />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground group-hover:text-brand-green transition-colors">
              {allLocked ? "All locked in" : "Roll the dice"}
            </span>
          </button>
          {totalBanished > 0 && (
            <button
              type="button"
              data-testid="button-toggle-banished"
              onClick={() => setShowBanished((s) => !s)}
              className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-dashed transition-all ${
                showBanished
                  ? "border-brand-magenta/60 bg-brand-magenta/5 text-brand-magenta"
                  : "border-border text-muted-foreground hover:border-brand-magenta/60 hover:text-brand-magenta"
              }`}
              aria-label="Toggle banished list"
            >
              <EyeOff className="w-3.5 h-3.5" strokeWidth={2.4} />
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] tabular">
                {String(totalBanished).padStart(2, "0")}
              </span>
            </button>
          )}
        </div>

        {/* Banished tray */}
        {showBanished && totalBanished > 0 && (
          <div
            data-testid="banished-tray"
            className="bg-card border border-border rounded-2xl p-4 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200"
          >
            <div className="flex items-baseline justify-between">
              <h4 className="mono-label text-[10px] text-brand-magenta">
                // The banished
              </h4>
              <span className="font-mono text-[9px] text-muted-foreground tabular">
                tap to pardon
              </span>
            </div>
            <div className="space-y-2">
              {MOOD_LEVELS.map((mood) => {
                const set = banished[mood.level];
                if (!set || set.size === 0) return null;
                return (
                  <div key={mood.level} className="flex items-start gap-2">
                    <div className={`mt-1 ${mood.color} shrink-0`}>
                      <MoodFace level={mood.level} size={16} />
                    </div>
                    <div className="flex flex-wrap gap-1.5 flex-1">
                      {Array.from(set).map((word) => (
                        <button
                          key={word}
                          type="button"
                          onClick={() => restoreAdjective(mood.level, word)}
                          className={`group inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold ${mood.chipBg} hover:ring-2 hover:ring-current transition-all line-through decoration-current/40`}
                        >
                          <span>{word}</span>
                          <RotateCcw
                            className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100 group-hover:-rotate-45 transition-all"
                            strokeWidth={2.5}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[10px] text-muted-foreground/80 leading-relaxed pt-1 border-t border-border">
              Pardoned words rejoin the dice pool immediately. No grudges.
            </p>
          </div>
        )}
      </div>

      {/* Habits */}
      {selectedMood && (
        <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="flex items-baseline justify-between accent-underline">
            <h3 className="mono-label text-[11px] text-brand-magenta">// Did anything happen</h3>
            {selectedHabits.length > 0 && (
              <span className="font-mono text-[10px] text-muted-foreground tabular">
                [{selectedHabits.length}] selected
              </span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2" data-testid="habit-grid">
            {activeHabits.map((habit) => {
              const isActive = selectedHabits.includes(habit.id);
              const colorClass = isActive
                ? HABIT_COLORS_ACTIVE[habit.color] || HABIT_COLORS_ACTIVE.purple
                : HABIT_COLORS[habit.color] || HABIT_COLORS.purple;
              return (
                <button
                  key={habit.id}
                  data-testid={`habit-${habit.id}`}
                  onClick={() => toggleHabit(habit.id)}
                  className={`flex flex-col items-center justify-center gap-1.5 aspect-square rounded-2xl transition-all duration-200 ${colorClass} ${
                    isActive ? "scale-[1.03] -translate-y-0.5" : "ring-1"
                  }`}
                >
                  <HabitIcon name={habit.icon} className="w-5 h-5" strokeWidth={2.2} />
                  <span className="text-[10px] font-semibold leading-tight text-center px-1 line-clamp-1">
                    {habit.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Note */}
      {selectedMood && (
        <div className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-300 delay-75">
          <h3 className="mono-label text-[11px] text-brand-magenta accent-underline pb-1.5">// A note for the time capsule</h3>
          <Textarea
            data-testid="input-note"
            placeholder="A small dispatch from inside your head. Optional."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="resize-none bg-card border-border min-h-[88px] rounded-2xl px-4 py-3 text-sm placeholder:text-muted-foreground/60"
          />
        </div>
      )}

      {/* Today's log — visible whenever there are existing entries today */}
      {todayEntries.length > 0 && (
        <div className="space-y-2.5 animate-in fade-in duration-300">
          <div className="flex items-baseline justify-between accent-underline">
            <h3 className="mono-label text-[11px] text-brand-magenta">
              // Today's log
            </h3>
            <span className="font-mono text-[10px] text-muted-foreground tabular">
              [{String(todayEntries.length).padStart(2, "0")}] {todayEntries.length === 1 ? "entry" : "entries"}
            </span>
          </div>
          <div className="space-y-1.5" data-testid="today-log">
            {todayEntries.map((entry) => {
              const cfg = MOOD_LEVELS[entry.moodLevel - 1];
              const isLoaded = existingEntry?.id === entry.id;
              const time = entry.loggedAt
                ? new Date(entry.loggedAt).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : "";
              const label = entry.moodAdjective || cfg.label;
              return (
                <div
                  key={entry.id}
                  data-testid={`log-row-${entry.id}`}
                  className={`group flex items-center gap-3 px-3 py-2.5 rounded-2xl border transition-all ${
                    isLoaded
                      ? `${cfg.softBg} ${cfg.color} border-current ring-2 ring-current/30`
                      : "bg-card border-border hover:border-foreground/20"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => loadEntryIntoEditor(entry)}
                    className="flex-1 flex items-center gap-3 text-left min-w-0"
                    data-testid={`button-load-entry-${entry.id}`}
                  >
                    <div className={isLoaded ? cfg.color : cfg.color + " opacity-80"}>
                      <MoodFace level={entry.moodLevel as 1 | 2 | 3 | 4 | 5} size={28} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-[13px] font-semibold leading-tight truncate ${isLoaded ? cfg.color : "text-foreground"}`}>
                        {label}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground tabular mt-0.5">
                        {time}
                        {isLoaded && <span className="ml-1.5 opacity-80">· editing</span>}
                      </p>
                    </div>
                    {isLoaded && (
                      <Pencil className={`w-3.5 h-3.5 ${cfg.color}`} strokeWidth={2.4} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("Strike this mood from the record?")) {
                        deleteMutation.mutate(entry.id);
                      }
                    }}
                    aria-label="Delete entry"
                    data-testid={`button-delete-entry-${entry.id}`}
                    className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </button>
                </div>
              );
            })}
            {existingEntry && (
              <button
                type="button"
                data-testid="button-start-new"
                onClick={startNewEntry}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-dashed border-border hover:border-brand-green/60 hover:bg-brand-green/5 text-muted-foreground hover:text-brand-green transition-all group"
              >
                <Plus className="w-3.5 h-3.5 transition-transform group-hover:rotate-90" strokeWidth={2.4} />
                <span className="font-mono text-[10px] uppercase tracking-[0.14em]">
                  Log another mood
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Save */}
      {selectedMood && (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 delay-100 pt-1">
          {existingEntry ? (
            <div className="flex gap-2">
              <Button
                data-testid="button-amend-mood"
                onClick={() => amendMutation.mutate()}
                disabled={amendMutation.isPending || newMutation.isPending}
                variant="outline"
                className="flex-1 h-12 rounded-2xl font-display font-bold text-[12px] uppercase tracking-[0.1em] border-2"
                size="lg"
              >
                <Pencil className="w-3.5 h-3.5 mr-1.5" strokeWidth={2.6} />
                {amendMutation.isPending ? "Amending..." : "Amend"}
              </Button>
              <Button
                data-testid="button-new-mood"
                onClick={() => newMutation.mutate()}
                disabled={amendMutation.isPending || newMutation.isPending}
                className="flex-1 h-12 rounded-2xl font-display font-bold text-[12px] uppercase tracking-[0.1em] shadow-lg shadow-primary/30"
                size="lg"
              >
                <Plus className="w-4 h-4 mr-1.5" strokeWidth={3} />
                {newMutation.isPending ? "Filing..." : "Log new"}
              </Button>
            </div>
          ) : (
            <Button
              data-testid="button-save-mood"
              onClick={() => newMutation.mutate()}
              disabled={newMutation.isPending}
              className="w-full h-12 rounded-2xl font-display font-bold text-[13px] uppercase tracking-[0.12em] shadow-lg shadow-primary/30"
              size="lg"
            >
              <Check className="w-4 h-4 mr-2" strokeWidth={3} />
              {newMutation.isPending
                ? "Filing..."
                : todayEntries.length > 0
                ? "Stack onto today"
                : "Send it to the archive"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
