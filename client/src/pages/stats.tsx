import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { MOOD_LEVELS } from "@/lib/constants";
import { Flame, Calendar, TrendingUp } from "lucide-react";
import type { MoodEntry, Habit } from "@shared/schema";
import MoodFace from "@/components/mood-face";

export default function StatsPage() {
  const { data: entries = [], isLoading } = useQuery<MoodEntry[]>({
    queryKey: ["/api/moods"],
  });

  const { data: habits = [] } = useQuery<Habit[]>({
    queryKey: ["/api/habits"],
  });

  const stats = useMemo(() => {
    if (entries.length === 0) return null;

    const avg = entries.reduce((sum, e) => sum + e.moodLevel, 0) / entries.length;

    const distribution = [0, 0, 0, 0, 0];
    entries.forEach((e) => {
      distribution[e.moodLevel - 1]++;
    });

    let streak = 0;
    const sorted = [...entries].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    const today = new Date();
    today.setHours(12, 0, 0, 0);

    for (let i = 0; i < sorted.length; i++) {
      const entryDate = new Date(sorted[i].date + "T12:00:00");
      const expectedDate = new Date(today);
      expectedDate.setDate(expectedDate.getDate() - i);
      expectedDate.setHours(12, 0, 0, 0);

      if (
        entryDate.getFullYear() === expectedDate.getFullYear() &&
        entryDate.getMonth() === expectedDate.getMonth() &&
        entryDate.getDate() === expectedDate.getDate()
      ) {
        streak++;
      } else {
        break;
      }
    }

    const habitCounts: Record<number, number> = {};
    entries.forEach((e) => {
      if (e.habits) {
        const ids: number[] = JSON.parse(e.habits);
        ids.forEach((id) => {
          habitCounts[id] = (habitCounts[id] || 0) + 1;
        });
      }
    });

    const topHabits = Object.entries(habitCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([id, count]) => {
        const habit = habits.find((h) => h.id === parseInt(id));
        return { name: habit?.name || "Unknown", count, color: habit?.color || "purple" };
      });

    const recentEntries = sorted.slice(0, 14).reverse();

    return { avg, distribution, streak, topHabits, totalEntries: entries.length, recentEntries };
  }, [entries, habits]);

  if (isLoading) {
    return (
      <div className="space-y-5 pt-2">
        <div className="space-y-2">
          <div className="h-3 w-20 bg-muted rounded animate-pulse" />
          <div className="h-7 w-48 bg-muted rounded animate-pulse" />
        </div>
        <div className="h-40 rounded-3xl bg-muted animate-pulse" />
        <div className="grid grid-cols-2 gap-2">
          <div className="h-24 rounded-2xl bg-muted animate-pulse" />
          <div className="h-24 rounded-2xl bg-muted animate-pulse" />
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="space-y-7 pt-2">
        <div className="hero-rail py-1 space-y-1.5">
          <p className="mono-label text-[10px] text-brand-magenta">
            // The numbers, allegedly
          </p>
          <h2 className="display-heading text-[26px] leading-[1.1]">
            A pristine void.<br />
            <span className="text-muted-foreground normal-case tracking-tight font-semibold" style={{fontFamily: 'var(--font-sans)'}}>Untouched by data, like a fresh croissant.</span>
          </h2>
        </div>
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <p className="font-display text-[13px] font-bold uppercase tracking-[0.1em] mb-2">The charts are hibernating.</p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Tap a face on the Today page and a tiny constellation<br />
            will quietly assemble itself in this space.<br />
            <span className="text-muted-foreground/70">No pressure. The bars are patient creatures.</span>
          </p>
        </div>
      </div>
    );
  }

  const avgMood = MOOD_LEVELS[Math.min(4, Math.max(0, Math.round(stats.avg) - 1))];
  const maxDist = Math.max(...stats.distribution, 1);
  const trendBarColors: Record<number, string> = {
    1: "#f43f5e",
    2: "#f97316",
    3: "#f59e0b",
    4: "#10b981",
    5: "#8b5cf6",
  };

  return (
    <div className="space-y-7 pt-2 pb-4">
      {/* Header */}
      <div className="hero-rail py-1 space-y-1.5">
        <p className="mono-label text-[10px] text-brand-magenta">
          // The numbers
        </p>
        <h2 data-testid="text-stats-title" className="display-heading text-[26px] leading-[1.1]">
          <span className="tabular text-brand-green" style={{fontFamily: 'var(--font-mono)', fontWeight: 500}}>{String(stats.totalEntries).padStart(2, '0')}</span> {stats.totalEntries === 1 ? "entry" : "entries"}<br />
          <span className="text-muted-foreground font-semibold normal-case tracking-tight" style={{fontFamily: 'var(--font-sans)'}}>preserved in amber.</span>
        </h2>
      </div>

      {/* Hero average mood card */}
      <div
        className={`relative overflow-hidden rounded-3xl border border-border`}
        data-testid="hero-avg-mood"
      >
        <div className={`absolute inset-0 bg-gradient-to-br ${avgMood.gradient} opacity-90`} />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.25),transparent_60%)]" />
        <div className="relative px-6 py-7 text-white">
          <p className="mono-label text-[10px] opacity-85">
            The vibe, on average
          </p>
          <div className="flex items-end gap-3 mt-1.5">
            <p className="display-heading text-[40px]">{avgMood.label}</p>
            <span className="text-white/70 pb-1.5">
              <MoodFace level={avgMood.level} size={32} />
            </span>
          </div>
          <p className="text-xs opacity-85 mt-2 leading-relaxed">
            Distilled from {stats.totalEntries} {stats.totalEntries === 1 ? "day" : "days"} of tiny taps and quiet thoughts.<br />
            <span className="opacity-75">Roughly the emotional weather. Bring a small umbrella.</span>
          </p>
        </div>
      </div>

      {/* Streak + entries */}
      <div className="grid grid-cols-2 gap-2.5" data-testid="stats-summary">
        <div className="bg-card border border-border rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-1.5">
            <Flame className="w-4 h-4 text-brand-magenta" strokeWidth={2.5} />
            <p className="mono-label text-[10px] text-muted-foreground">Streak</p>
          </div>
          <p className="font-display text-[34px] font-bold tracking-tight text-brand-green tabular leading-none">
            {String(stats.streak).padStart(2, '0')}
            <span className="font-mono text-[12px] text-muted-foreground font-medium ml-1.5 uppercase tracking-wider">
              {stats.streak === 1 ? "day" : "days"}
            </span>
          </p>
          <p className="text-[11px] text-muted-foreground mt-1.5">
            {stats.streak === 0 ? "The streak is napping in a sunbeam." : stats.streak < 3 ? "A small fire. Keep it fed with kindling." : stats.streak < 7 ? "It is officially a habit-shaped object." : stats.streak < 30 ? "This streak has its own LinkedIn now." : "Mythological. Bards may sing of this."}
          </p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-1.5">
            <Calendar className="w-4 h-4 text-brand-cyan" strokeWidth={2.5} />
            <p className="mono-label text-[10px] text-muted-foreground">Total</p>
          </div>
          <p className="font-display text-[34px] font-bold tracking-tight text-brand-green tabular leading-none">
            {String(stats.totalEntries).padStart(2, '0')}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1.5">
            {stats.totalEntries < 7 ? "A modest little pile of feelings." : stats.totalEntries < 30 ? "Enough to fill a small jar." : stats.totalEntries < 100 ? "Genuinely an archive at this point." : "A library. With a quiet section and everything."}
          </p>
        </div>
      </div>

      {/* Mood distribution */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <div className="accent-underline pb-2">
          <h3 className="mono-label text-[11px] text-brand-magenta">// The five flavors of you</h3>
          <p className="text-xs text-muted-foreground mt-1">Sorted by face. The bars are doing their best.</p>
        </div>
        <div className="space-y-2.5">
          {MOOD_LEVELS.map((mood, i) => {
            const count = stats.distribution[i];
            const pct = (count / maxDist) * 100;
            const totalPct = ((count / stats.totalEntries) * 100).toFixed(0);
            return (
              <div key={mood.level} className="flex items-center gap-3">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center bg-gradient-to-br ${mood.gradient} text-white shrink-0`}>
                  <MoodFace level={mood.level} size={18} />
                </div>
                <span className={`font-display text-[11px] font-bold uppercase tracking-[0.08em] w-10 ${mood.color}`}>
                  {mood.label}
                </span>
                <div className="flex-1 h-2 bg-muted/60 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700 ease-out"
                    style={{
                      width: `${pct}%`,
                      minWidth: count > 0 ? "6px" : "0px",
                      backgroundColor: trendBarColors[mood.level],
                      opacity: 0.85,
                    }}
                  />
                </div>
                <span className="font-mono text-[11px] text-muted-foreground tabular w-14 text-right">
                  {count} <span className="text-brand-magenta/80">·{totalPct}%</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent trend */}
      {stats.recentEntries.length > 1 && (
        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 accent-underline pb-2">
            <TrendingUp className="w-4 h-4 text-brand-magenta" strokeWidth={2.5} />
            <h3 className="mono-label text-[11px] text-brand-magenta">// {String(stats.recentEntries.length).padStart(2, '0')} {stats.recentEntries.length === 1 ? "day" : "days"} of you, in skyline</h3>
          </div>
          <div className="flex items-end gap-1 h-24">
            {stats.recentEntries.map((entry, i) => {
              const heightPct = (entry.moodLevel / 5) * 100;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                  <div
                    className="w-full rounded-md transition-all duration-500 hover:opacity-100"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: trendBarColors[entry.moodLevel],
                      opacity: 0.8,
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground tabular uppercase tracking-wider">
            <span>
              {new Date(stats.recentEntries[0].date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </span>
            <span>
              {new Date(stats.recentEntries[stats.recentEntries.length - 1].date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </span>
          </div>
        </div>
      )}

      {/* Top habits */}
      {stats.topHabits.length > 0 && (
        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <div className="accent-underline pb-2">
            <h3 className="mono-label text-[11px] text-brand-magenta">// Greatest hits, habit edition</h3>
            <p className="text-xs text-muted-foreground mt-1">The little rituals you keep returning to, like a friendly raccoon.</p>
          </div>
          <div className="space-y-2">
            {stats.topHabits.map((habit, i) => {
              const pct = (habit.count / stats.totalEntries) * 100;
              return (
                <div key={i}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium">{habit.name}</span>
                    <span className="font-mono text-[11px] text-muted-foreground tabular">
                      {habit.count} {habit.count === 1 ? "day" : "days"}
                    </span>
                  </div>
                  <div className="h-1.5 bg-muted/60 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-green rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, minWidth: "4px" }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
