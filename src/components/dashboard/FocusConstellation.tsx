"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { subDays, format, isSameDay } from "date-fns";
import { Sparkles, Check, Flame, Clock, Calendar, ChevronRight } from "lucide-react";
import { formatDurationSummary } from "@/lib/utils";

export interface FocusConstellationProps {
  todayLiveSeconds?: number;
  todayPropSeconds?: number;
  dailyGoalSeconds?: number;
  className?: string;
  isDimmed?: boolean;
}

interface SessionLogEntry {
  id: string;
  date: string;
  taskTitle: string;
  duration: number;
  mode: string;
}

export const FocusConstellation: React.FC<FocusConstellationProps> = ({
  todayLiveSeconds = 0,
  todayPropSeconds,
  dailyGoalSeconds = 3 * 3600, // Dynamic daily target in seconds
  className = "",
  isDimmed = false,
}) => {
  const [persistedHistory, setPersistedHistory] = useState<Record<string, number>>({});
  const [sessionLogs, setSessionLogs] = useState<SessionLogEntry[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  // Load history & session logs from localStorage
  const loadHistory = useCallback(() => {
    try {
      const historyMap: Record<string, number> = {};

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith("focus_total_")) {
          const datePart = key.replace("focus_total_", "");
          const val = Number(localStorage.getItem(key)) || 0;
          if (val > 0) {
            historyMap[datePart] = Math.max(historyMap[datePart] || 0, val);
          }
        }
      }

      setPersistedHistory(historyMap);

      const logsRaw = localStorage.getItem("focus_session_logs");
      if (logsRaw) {
        setSessionLogs(JSON.parse(logsRaw));
      }
    } catch (e) {
      console.error("Failed to load constellation data", e);
    }
  }, []);

  useEffect(() => {
    loadHistory();
    const handleStorage = () => loadHistory();
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [loadHistory]);

  // Generate 30 days chronologically
  const days = useMemo(() => {
    return Array.from({ length: 30 }).map((_, i) => subDays(new Date(), 29 - i));
  }, []);

  // Filter sessions for currently inspected day
  const inspectedDateStr = selectedDate ? format(selectedDate, "yyyy-MM-dd") : null;
  const inspectedDaySessions = useMemo(() => {
    if (!inspectedDateStr) return [];
    return sessionLogs.filter((s) => s.date === inspectedDateStr);
  }, [inspectedDateStr, sessionLogs]);

  const inspectedTotalSeconds = inspectedDateStr
    ? isSameDay(selectedDate!, new Date())
      ? (typeof todayPropSeconds === "number" ? todayPropSeconds : (persistedHistory[inspectedDateStr] || 0) + todayLiveSeconds)
      : (persistedHistory[inspectedDateStr] || 0)
    : 0;

  return (
    <div
      className={`w-full bg-[#0C0C0E] border border-white/[0.08] rounded-3xl p-6 shadow-2xl backdrop-blur-xl space-y-5 transition-opacity duration-500 ${
        isDimmed ? "opacity-50" : "opacity-100"
      } ${className}`}
    >
      {/* 1. Header with Title & Dynamic Progress Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-zinc-100 tracking-tight font-sans">
              30-Day Focus Constellation
            </h3>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            Interactive activity heatmap calibrated to your {(dailyGoalSeconds / 3600).toFixed(0)}h daily target
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-3 text-[10px] font-mono text-zinc-400">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-zinc-950 border border-zinc-800" />
            0%
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-zinc-700/80 border border-zinc-600" />
            50%
          </span>
          <span className="flex items-center gap-1">
            <span
              className="w-2.5 h-2.5 rounded-sm"
              style={{ backgroundColor: "var(--accent-primary, #42e425)" }}
            />
            100% Met
          </span>
        </div>
      </div>

      {/* 2. 30-Day Grid (10 cols x 3 rows on sm+) */}
      <div className="grid grid-cols-6 sm:grid-cols-10 gap-2 sm:gap-2.5 pt-1">
        {days.map((date, idx) => {
          const isToday = isSameDay(date, new Date());
          const isSelected = selectedDate && isSameDay(date, selectedDate);
          const dateKey = format(date, "yyyy-MM-dd");

          let totalSeconds = persistedHistory[dateKey] || 0;
          if (isToday) {
            if (typeof todayPropSeconds === "number") {
              totalSeconds = Math.max(totalSeconds, todayPropSeconds);
            } else {
              totalSeconds += todayLiveSeconds;
            }
          }

          const fillPercent = Math.min(
            Math.round((totalSeconds / dailyGoalSeconds) * 100),
            100
          );
          const isGoalMet = fillPercent >= 100;
          const minutes = Math.floor(totalSeconds / 60);

          // Get day tasks summary
          const daySessions = sessionLogs.filter((s) => s.date === dateKey);

          return (
            <div
              key={idx}
              onClick={() => setSelectedDate(isSelected ? null : date)}
              className="flex flex-col items-center group relative cursor-pointer"
            >
              {/* Rich Glass Hover Tooltip */}
              <div className="absolute -top-20 left-1/2 -translate-x-1/2 hidden group-hover:flex flex-col items-center z-50 pointer-events-none transition-all duration-150">
                <div className="bg-[#0C0C0E]/95 border border-white/[0.15] text-zinc-100 text-[11px] p-2 rounded-xl shadow-2xl whitespace-nowrap font-sans flex flex-col gap-1 backdrop-blur-xl">
                  <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-1">
                    <span className="font-semibold text-zinc-200">
                      {format(date, "EEE, MMM d")}
                    </span>
                    <span
                      className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold ${
                        isGoalMet
                          ? "bg-emerald-950 text-emerald-400"
                          : fillPercent > 0
                          ? "bg-zinc-800 text-zinc-300"
                          : "text-zinc-500"
                      }`}
                    >
                      {isGoalMet ? "Goal Met" : `${fillPercent}% goal`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-400">
                    <Clock className="w-3 h-3 text-zinc-500" />
                    <span>Logged: <strong className="text-zinc-200">{formatDurationSummary(minutes)}</strong> / {(dailyGoalSeconds / 3600).toFixed(0)}h</span>
                  </div>
                  {daySessions.length > 0 && (
                    <span className="text-[10px] text-zinc-500 font-mono">
                      {daySessions.length} focus {daySessions.length === 1 ? "session" : "sessions"} logged
                    </span>
                  )}
                </div>
                <div className="w-2 h-2 bg-[#0C0C0E] border-r border-b border-white/[0.15] rotate-45 -mt-1" />
              </div>

              {/* Liquid Day Tile Container */}
              <div
                className={`w-full aspect-square max-w-[52px] rounded-xl relative overflow-hidden flex flex-col items-center justify-center transition-all duration-300 group-hover:scale-105 bg-zinc-950/80 border ${
                  isSelected
                    ? "ring-2 ring-emerald-400 border-emerald-400 shadow-[0_0_15px_rgba(66,228,37,0.3)]"
                    : isToday
                    ? "ring-1 ring-zinc-300 border-zinc-400"
                    : isGoalMet
                    ? "border-emerald-500/60 shadow-[0_0_12px_rgba(66,228,37,0.15)]"
                    : "border-zinc-800/80"
                }`}
              >
                {/* Fluid Liquid Fill Level */}
                <div
                  className="absolute bottom-0 left-0 right-0 z-0 overflow-hidden transition-[height] duration-700 ease-out pointer-events-none"
                  style={{
                    height: `${fillPercent}%`,
                    backgroundColor: isGoalMet
                      ? "var(--accent-primary, #42e425)"
                      : fillPercent >= 50
                      ? "rgba(82, 82, 91, 0.75)"
                      : fillPercent > 0
                      ? "rgba(39, 39, 42, 0.9)"
                      : "transparent",
                  }}
                />

                {/* Day Number */}
                <span
                  className={`text-xs font-mono font-medium relative z-10 select-none transition-colors duration-200 ${
                    isGoalMet
                      ? "text-zinc-950 font-bold"
                      : fillPercent >= 50
                      ? "text-zinc-100 font-semibold"
                      : "text-zinc-400"
                  }`}
                >
                  {format(date, "d")}
                </span>

                {isGoalMet && (
                  <Check className="w-2.5 h-2.5 text-zinc-950 font-bold relative z-10 -mt-0.5" />
                )}
              </div>

              {/* Day of Week Initial */}
              <span className="text-[9px] font-mono text-zinc-500 mt-1 uppercase select-none">
                {format(date, "EEEEE")}
              </span>
            </div>
          );
        })}
      </div>

      {/* 3. CLICK-TO-INSPECT DAY: Mini Session Breakdown Log */}
      {selectedDate && (
        <div className="pt-4 border-t border-white/[0.08] space-y-3 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-emerald-400" />
              <h4 className="text-xs font-semibold text-zinc-200 font-sans">
                Activity for {format(selectedDate, "EEEE, MMMM d, yyyy")}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="text-[11px] font-mono text-zinc-500 hover:text-zinc-300"
            >
              Close ✕
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
            <div className="p-2.5 rounded-xl bg-zinc-950/60 border border-white/[0.06]">
              <span className="text-[10px] text-zinc-500 block">Total Focus</span>
              <span className="text-zinc-100 font-semibold">
                {formatDurationSummary(Math.floor(inspectedTotalSeconds / 60))}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-950/60 border border-white/[0.06]">
              <span className="text-[10px] text-zinc-500 block">Goal Progress</span>
              <span className="text-zinc-100 font-semibold">
                {Math.min(100, Math.round((inspectedTotalSeconds / dailyGoalSeconds) * 100))}%
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] col-span-2 sm:col-span-1">
              <span className="text-[10px] text-zinc-500 block">Target Threshold</span>
              <span className="text-zinc-100 font-semibold">
                {(dailyGoalSeconds / 3600).toFixed(0)} Hours
              </span>
            </div>
          </div>

          {/* Session Logs list */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider block">
              Logged Work Sessions:
            </span>
            {inspectedDaySessions.length === 0 ? (
              <p className="text-xs text-zinc-500 font-sans italic py-1">
                No individual session breakdown records saved for this past date.
              </p>
            ) : (
              inspectedDaySessions.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between p-2 rounded-xl bg-zinc-950/40 border border-white/[0.04] text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span className="font-medium text-zinc-300">{session.taskTitle}</span>
                    <span className="text-[9px] font-mono uppercase px-1 rounded bg-zinc-900 text-zinc-500">
                      {session.mode}
                    </span>
                  </div>
                  <span className="font-mono text-zinc-400">
                    {Math.round(session.duration / 60)} min
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default FocusConstellation;
