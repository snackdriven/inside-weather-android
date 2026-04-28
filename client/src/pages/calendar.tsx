import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { MOOD_LEVELS } from "@/lib/constants";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { MoodEntry } from "@shared/schema";
import MoodFace from "@/components/mood-face";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  addMonths,
  subMonths,
  isToday,
  isFuture,
} from "date-fns";

export default function CalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const startDate = format(startOfMonth(currentMonth), "yyyy-MM-dd");
  const endDate = format(endOfMonth(currentMonth), "yyyy-MM-dd");

  const { data: entries = [] } = useQuery<MoodEntry[]>({
    queryKey: ["/api/moods/range", startDate, endDate],
    queryFn: async () => {
      const res = await apiRequest(
        "GET",
        `/api/moods/range?start=${startDate}&end=${endDate}`
      );
      return res.json();
    },
  });

  // Multiple entries per day are possible. Group them and pick the latest
  // for the calendar grid; keep all for the expanded popover.
  const entriesByDate = useMemo(() => {
    const map: Record<string, MoodEntry[]> = {};
    entries.forEach((e) => {
      if (!map[e.date]) map[e.date] = [];
      map[e.date].push(e);
    });
    return map;
  }, [entries]);

  const [openDate, setOpenDate] = useState<string | null>(null);

  const days = eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth),
  });

  const startDayOfWeek = getDay(startOfMonth(currentMonth));
  const blanks = Array.from({ length: startDayOfWeek }, (_, i) => i);

  const monthLabel = format(currentMonth, "MMMM yyyy");
  const monthEntryCount = entries.length;
  const daysLogged = Object.keys(entriesByDate).length;
  const totalDays = days.filter((d) => !isFuture(d)).length;

  return (
    <div className="space-y-7 pt-2 pb-4">
      {/* Header */}
      <div className="hero-rail py-1 space-y-1.5">
        <p className="mono-label text-[10px] text-brand-magenta">
          // A grid of feelings
        </p>
        <h2 data-testid="text-page-title" className="display-heading text-[26px] leading-[1.1]">
          Every day,<br />
          <span className="text-muted-foreground normal-case tracking-tight font-semibold" style={{fontFamily: 'var(--font-sans)'}}>a tiny portrait of itself.</span>
        </h2>
      </div>

      {/* Month nav */}
      <div className="flex items-center justify-between bg-card border border-border rounded-2xl px-2 py-1.5" data-testid="calendar-nav">
        <button
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          data-testid="button-prev-month"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-brand-green hover:bg-muted transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <p className="font-display text-[13px] font-bold uppercase tracking-[0.1em]" data-testid="text-month-label">
            {monthLabel}
          </p>
          <p className="font-mono text-[9px] text-muted-foreground tabular uppercase tracking-wider">
            {daysLogged} / {totalDays} {totalDays === 1 ? "day" : "days"} · {monthEntryCount} {monthEntryCount === 1 ? "mood" : "moods"}
          </p>
        </div>
        <button
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          data-testid="button-next-month"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-brand-green hover:bg-muted transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Calendar grid */}
      <div className="bg-card border border-border rounded-2xl p-3">
        <div className="grid grid-cols-7 gap-1.5 mb-2">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <div
              key={i}
              className="text-center font-mono text-[10px] font-medium text-brand-magenta/80 py-1 uppercase tracking-[0.2em]"
            >
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {blanks.map((b) => (
            <div key={`blank-${b}`} className="aspect-square" />
          ))}

          {days.map((day) => {
            const dateStr = format(day, "yyyy-MM-dd");
            const dayEntries = entriesByDate[dateStr] || [];
            // Latest entry first (storage orders by loggedAt desc).
            const latest = dayEntries[0];
            const moodConfig = latest
              ? MOOD_LEVELS.find((m) => m.level === latest.moodLevel)
              : null;
            const today = isToday(day);
            const future = isFuture(day);
            const hasMultiple = dayEntries.length > 1;
            const hasEntry = !!latest && !!moodConfig;

            return (
              <button
                key={dateStr}
                type="button"
                disabled={!hasEntry || future}
                onClick={() => setOpenDate(dateStr)}
                data-testid={`calendar-day-${dateStr}`}
                className={`relative flex flex-col items-center justify-center aspect-square rounded-xl text-sm transition-all overflow-hidden ${
                  hasEntry
                    ? `bg-gradient-to-br ${moodConfig!.gradient} hover:scale-[1.05] active:scale-95 cursor-pointer`
                    : today
                    ? "bg-primary/10 ring-1 ring-primary"
                    : future
                    ? "opacity-30"
                    : "bg-muted/40"
                }`}
              >
                {hasEntry ? (
                  <>
                    <span className="text-white drop-shadow-sm">
                      <MoodFace level={latest.moodLevel as 1 | 2 | 3 | 4 | 5} size={24} />
                    </span>
                    <span className="text-[9px] text-white/90 font-bold leading-none mt-0.5">
                      {format(day, "d")}
                    </span>
                    {hasMultiple && (
                      <span
                        aria-label={`${dayEntries.length} entries`}
                        className="absolute top-0.5 right-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-white/95 text-[8px] font-bold tabular flex items-center justify-center text-foreground shadow-sm"
                      >
                        {dayEntries.length}
                      </span>
                    )}
                  </>
                ) : (
                  <span
                    className={`text-xs font-semibold ${
                      today
                        ? "text-primary"
                        : "text-muted-foreground"
                    }`}
                  >
                    {format(day, "d")}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Day detail popover — lists every entry from a tapped day */}
      {openDate && entriesByDate[openDate] && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setOpenDate(null)}
          data-testid="day-detail-overlay"
        >
          <div
            className="w-full max-w-md bg-background border border-border rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300 max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="mono-label text-[10px] text-brand-magenta">
                  // {entriesByDate[openDate].length === 1 ? "One mood" : `${entriesByDate[openDate].length} moods`} on file
                </p>
                <h3 className="display-heading text-[20px] mt-1 leading-tight">
                  {format(new Date(openDate + "T12:00:00"), "EEEE, MMM d")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenDate(null)}
                aria-label="Close"
                data-testid="button-close-day"
                className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={2.4} />
              </button>
            </div>
            <div className="space-y-2">
              {entriesByDate[openDate].map((entry) => {
                const mood = MOOD_LEVELS.find((m) => m.level === entry.moodLevel)!;
                const time = entry.loggedAt
                  ? format(new Date(entry.loggedAt), "h:mm a")
                  : "";
                return (
                  <div
                    key={entry.id}
                    data-testid={`day-entry-${entry.id}`}
                    className={`flex items-start gap-3 p-3 rounded-2xl bg-gradient-to-br ${mood.gradient} text-white shadow-sm`}
                  >
                    <div className="shrink-0 mt-0.5">
                      <MoodFace level={entry.moodLevel as 1 | 2 | 3 | 4 | 5} size={28} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-[14px] font-bold leading-tight">
                          {entry.moodAdjective || mood.label}
                        </span>
                        <span className="font-mono text-[10px] tabular text-white/85 shrink-0">
                          {time}
                        </span>
                      </div>
                      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-white/75 mt-0.5">
                        aka {mood.label.toLowerCase()}
                      </p>
                      {entry.note && (
                        <p className="text-xs text-white/95 mt-1.5 leading-relaxed">
                          {entry.note}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[10px] text-muted-foreground/80 leading-relaxed text-center pt-1">
              Tap outside to close. Each mood is a tiny dispatch from a different hour.
            </p>
          </div>
        </div>
      )}

      {/* Recent entries list — every entry, not deduped by date */}
      {entries.length > 0 && (
        <div className="space-y-3">
          <h3 className="mono-label text-[11px] text-brand-magenta accent-underline pb-1.5">// Recent dispatches</h3>
          <div className="space-y-2">
            {entries.slice(0, 8).map((entry) => {
              const mood = MOOD_LEVELS.find(
                (m) => m.level === entry.moodLevel
              )!;
              const date = new Date(entry.date + "T12:00:00");
              const time = entry.loggedAt
                ? format(new Date(entry.loggedAt), "h:mm a")
                : "";
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setOpenDate(entry.date)}
                  data-testid={`entry-${entry.id}`}
                  className="w-full flex items-start gap-3 p-3.5 rounded-2xl bg-card border border-border text-left hover:border-foreground/20 transition-colors"
                >
                  <div className={`w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br ${mood.gradient} flex items-center justify-center text-white shadow-sm`}>
                    <MoodFace level={entry.moodLevel as 1 | 2 | 3 | 4 | 5} size={26} />
                  </div>
                  <div className="flex-1 min-w-0 pt-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] tabular uppercase tracking-[0.08em] font-medium">
                        {format(date, "EEE, MMM d")}
                      </span>
                      {time && (
                        <span className="font-mono text-[10px] text-muted-foreground/80 tabular">
                          {time}
                        </span>
                      )}
                      <span className={`font-display text-[11px] font-bold uppercase tracking-[0.1em] ${mood.color}`}>
                        {entry.moodAdjective || mood.label}
                      </span>
                      {entry.moodAdjective && (
                        <span className="font-mono text-[9px] text-muted-foreground/70 tabular uppercase tracking-[0.12em]">
                          · {mood.label}
                        </span>
                      )}
                    </div>
                    {entry.note && (
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                        {entry.note}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {entries.length === 0 && (
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <p className="font-display text-[13px] font-bold uppercase tracking-[0.1em] mb-2">A pristine month.</p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Untouched. Like a fresh notebook,<br />
            or a snowy field, or a cake at 8:59 in the morning.<br />
            <span className="text-muted-foreground/70">Log a day. Watch a square light up.</span>
          </p>
        </div>
      )}
    </div>
  );
}
