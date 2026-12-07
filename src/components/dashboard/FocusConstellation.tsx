"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { subDays, format, isSameDay } from "date-fns";
import { Copy, Check, GitCommit } from "lucide-react";
import { formatDurationSummary } from "@/lib/utils";
import { parseTaskTitleAndTags } from "@/components/dashboard/FocusTimer";

export interface FocusConstellationProps {
  todayLiveSeconds?: number;
  todayPropSeconds?: number;
  dailyGoalSeconds?: number;
  className?: string;
  isDimmed?: boolean;
}

interface SessionLogEntry {
  id: string;
  hash?: string;
  date: string;
  taskTitle: string;
  rawTitle?: string;
  tags?: string[];
  duration: number;
  mode: string;
}

function deriveHash(id: string, title: string): string {
  const seed = `${id}-${title}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(7, "0").slice(0, 7);
}

function formatCompactDuration(totalSeconds: number): string {
  const mins = Math.max(1, Math.round(totalSeconds / 60));
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs > 0 && rem > 0) return `${hrs}h ${rem}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export const FocusConstellation: React.FC<FocusConstellationProps> = ({
  todayLiveSeconds = 0,
  todayPropSeconds,
  dailyGoalSeconds = 3 * 3600,
  className = "",
  isDimmed = false,
}) => {
  const [persistedHistory, setPersistedHistory] = useState<Record<string, number>>({});
  const [sessionLogs, setSessionLogs] = useState<SessionLogEntry[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [copiedStandup, setCopiedStandup] = useState(false);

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
    window.addEventListener("focus_logs_updated", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus_logs_updated", handleStorage);
    };
  }, [loadHistory]);

  const days = useMemo(() => {
    return Array.from({ length: 30 }).map((_, i) => subDays(new Date(), 29 - i));
  }, []);

  const activeLogDate = selectedDate || new Date();
  const activeDateStr = format(activeLogDate, "yyyy-MM-dd");
  const isViewingToday = isSameDay(activeLogDate, new Date());

  const activeDaySessions = useMemo(() => {
    return sessionLogs.filter((s) => s.date === activeDateStr);
  }, [activeDateStr, sessionLogs]);

  const handleCopyStandup = async () => {
    const header = `### FocusForge Standup — ${format(activeLogDate, "yyyy-MM-dd")}`;
    const lines =
      activeDaySessions.length > 0
        ? activeDaySessions.map((s) => {
            const parsed = parseTaskTitleAndTags(s.rawTitle || s.taskTitle);
            const tags = s.tags && s.tags.length > 0 ? s.tags : parsed.tags;
            const tagSuffix =
              tags.length > 0 ? ` (${tags.map((t) => `\`${t}\``).join(" ")})` : "";
            return `- **${parsed.cleanTitle}**${tagSuffix} — ${formatCompactDuration(
              s.duration
            )}`;
          })
        : ["- No focus sessions logged yet."];

    const markdown = `${header}\n${lines.join("\n")}`;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedStandup(true);
      setTimeout(() => setCopiedStandup(false), 2000);
    } catch {}
  };

  return (
    <div
      id="analytics-pane"
      className={`w-full bg-[#0c0c0e] border border-zinc-800 rounded-lg p-5 sm:p-6 space-y-5 transition-opacity duration-500 ${
        isDimmed ? "opacity-50" : "opacity-100"
      } ${className}`}
    >
      {/* 1. Compact 30-Day Activity Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800 font-mono text-xs">
        <div className="flex items-center gap-2">
          <span className="text-zinc-100 font-semibold">30D_ACTIVITY</span>
          <span className="text-zinc-500">
            // {(dailyGoalSeconds / 3600).toFixed(0)}h daily target
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] text-zinc-500">
          <span>Less</span>
          <span className="w-2.5 h-2.5 rounded-[3px] bg-zinc-900 border border-zinc-800" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-950" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-700" />
          <span className="w-2.5 h-2.5 rounded-[3px] bg-emerald-500" />
          <span>More</span>
        </div>
      </div>

      {/* 2. GitHub-Style 30-Day Contribution Grid with Liquid Fill */}
      <div className="grid grid-cols-10 gap-1.5 max-w-md mx-auto">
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
          const hoursText = (totalSeconds / 3600).toFixed(1);

          const liquidFillClass = isGoalMet
            ? "bg-emerald-500"
            : fillPercent >= 50
            ? "bg-emerald-700"
            : fillPercent > 0
            ? "bg-emerald-950"
            : "bg-transparent";

          return (
            <div
              key={idx}
              onClick={() => setSelectedDate(isSelected ? null : date)}
              className="flex flex-col items-center group relative cursor-pointer"
            >
              {/* Hover Tooltip */}
              <div className="absolute -top-11 left-1/2 -translate-x-1/2 hidden group-hover:flex flex-col items-center z-50 pointer-events-none">
                <div className="bg-[#09090b] border border-zinc-800 text-zinc-100 text-[11px] px-2.5 py-1 rounded-md whitespace-nowrap font-mono">
                  <span className="text-zinc-300">{format(date, "MMM d")}</span>
                  <span className="text-zinc-600 mx-1.5">|</span>
                  <span className={isGoalMet ? "text-[#10b981]" : "text-zinc-200"}>
                    {hoursText}h ({formatDurationSummary(minutes)})
                  </span>
                </div>
              </div>

              {/* Cell */}
              <div
                className={`w-full aspect-square max-w-[36px] rounded-[4px] relative overflow-hidden flex items-center justify-center bg-zinc-900 transition-colors ${
                  isSelected
                    ? "ring-1 ring-[#10b981]"
                    : isToday
                    ? "ring-1 ring-zinc-100"
                    : "border border-zinc-800/80 group-hover:border-zinc-700"
                }`}
              >
                <div
                  className={`absolute bottom-0 left-0 right-0 z-0 transition-[height] duration-700 ease-out pointer-events-none ${liquidFillClass}`}
                  style={{ height: `${fillPercent}%` }}
                />

                <span
                  className={`text-[10px] font-mono relative z-10 select-none ${
                    isGoalMet
                      ? "text-zinc-950 font-semibold"
                      : fillPercent >= 50
                      ? "text-zinc-100"
                      : "text-zinc-500"
                  }`}
                >
                  {format(date, "d")}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. Git-Style Session Commit Log */}
      <div className="pt-4 border-t border-zinc-800 space-y-2.5 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-zinc-400">
            <GitCommit className="w-3.5 h-3.5 text-[#10b981]" />
            <span className="text-zinc-200">
              git log --oneline{" "}
              <span className="text-zinc-500">
                ({isViewingToday ? "today" : format(activeLogDate, "MMM d")})
              </span>
            </span>
            {!isViewingToday && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="text-[11px] text-zinc-500 hover:text-zinc-300 underline"
              >
                reset
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopyStandup}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-zinc-800 bg-[#09090b] hover:bg-zinc-900 text-[11px] text-zinc-300 hover:text-white transition-colors"
          >
            {copiedStandup ? (
              <>
                <Check className="w-3 h-3 text-[#10b981]" />
                <span className="text-[#10b981]">Copied MD</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-zinc-500" />
                <span>Copy Standup MD</span>
              </>
            )}
          </button>
        </div>

        <div className="space-y-1">
          {activeDaySessions.length === 0 ? (
            <div className="px-3 py-2.5 rounded border border-zinc-800/60 bg-[#09090b] text-[11px] text-zinc-500">
              No commits logged {isViewingToday ? "today" : `on ${format(activeLogDate, "MMM d")}`}. Complete a session with <span className="text-zinc-300">[L]</span> to record a commit.
            </div>
          ) : (
            activeDaySessions.map((session) => {
              const hash = session.hash || deriveHash(session.id, session.taskTitle);
              const parsed = parseTaskTitleAndTags(session.rawTitle || session.taskTitle);
              const tags = session.tags && session.tags.length > 0 ? session.tags : parsed.tags;

              return (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 px-3 py-1.5 rounded border border-zinc-800/70 bg-[#09090b] text-xs hover:border-zinc-700/80 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[#10b981] flex-shrink-0">{hash}</span>
                    <span className="text-zinc-200 truncate">{parsed.cleanTitle}</span>
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="hidden sm:inline-block px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-800 text-[10px] text-zinc-400 flex-shrink-0"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <span className="text-zinc-400 flex-shrink-0 text-[11px]">
                    {formatCompactDuration(session.duration)}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default FocusConstellation;
