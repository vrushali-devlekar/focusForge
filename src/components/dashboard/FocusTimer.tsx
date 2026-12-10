"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Play,
  Pause,
  X,
  CheckCircle2,
  Plus,
  Clock,
  ChevronRight,
} from "lucide-react";
import soundSynthesizer from "@/lib/soundSynthesizer";
import { MilestoneBanner } from "@/components/pomodoro/MilestoneBanner";
import { FocusModeOverlay } from "@/components/student/FocusModeOverlay";

export type TimerMode = "freeflow" | "target60" | "pomodoro" | "flow50";

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  timeSpentSeconds: number;
}

interface FocusTimerProps {
  onSessionLogged?: () => void;
  onActiveSecondsChange?: (
    seconds: number,
    isRunning: boolean,
    todayTotal: number,
    mode: TimerMode,
    streakDays: number,
    flowScore: number
  ) => void;
  dailyGoalSeconds?: number;
  onGoalChange?: (seconds: number) => void;
  onToggleShieldDim?: (isDimmed: boolean) => void;
}

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDailyStorageKey(date: Date = new Date()): string {
  return `focus_total_${getLocalDateString(date)}`;
}

function formatThreeColumns(totalSeconds: number): {
  hours: string;
  minutes: string;
  seconds: string;
} {
  const s = Math.max(0, totalSeconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return {
    hours: String(hrs).padStart(2, "0"),
    minutes: String(mins).padStart(2, "0"),
    seconds: String(secs).padStart(2, "0"),
  };
}

export function parseTaskTitleAndTags(raw: string): {
  cleanTitle: string;
  tags: string[];
} {
  const tags = raw.match(/#[a-zA-Z0-9_-]+/g) || [];
  const cleanTitle = raw.replace(/#[a-zA-Z0-9_-]+/g, "").replace(/\s+/g, " ").trim();
  return {
    cleanTitle: cleanTitle || raw.trim(),
    tags: Array.from(new Set(tags)),
  };
}

function generateShortHash(seed: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(7, "0").slice(0, 7);
}

const DEFAULT_PAGE_TITLE = "FocusForge | Deep Work & Flow State Forge";
const RUNNING_FAVICON_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='12' cy='12' r='10' fill='%2309090b' stroke='%2310b981' stroke-width='2'/%3E%3Ccircle cx='12' cy='12' r='4.5' fill='%2310b981'/%3E%3C/svg%3E";

export const FocusTimer: React.FC<FocusTimerProps> = ({
  onSessionLogged,
  onActiveSecondsChange,
  dailyGoalSeconds = 3 * 3600,
  onGoalChange,
  onToggleShieldDim,
}) => {
  const [timerMode, setTimerMode] = useState<TimerMode>("freeflow");
  const [secondsElapsed, setSecondsElapsed] = useState<number>(0);
  const [accumulatedSeconds, setAccumulatedSeconds] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  const modeDuration =
    timerMode === "pomodoro"
      ? 25 * 60
      : timerMode === "flow50"
      ? 50 * 60
      : timerMode === "target60"
      ? 60 * 60
      : 0;

  const displaySeconds =
    timerMode === "freeflow"
      ? secondsElapsed
      : Math.max(0, modeDuration - secondsElapsed);

  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("focus_task_queue");
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    return [
      { id: "1", title: "Complete videos", completed: false, timeSpentSeconds: 0 },
      { id: "2", title: "implement socket.io auth #backend", completed: false, timeSpentSeconds: 0 },
      { id: "3", title: "optimize render pipeline #perf", completed: false, timeSpentSeconds: 0 },
    ];
  });
  const [activeTaskId, setActiveTaskId] = useState<string>("1");
  const [isTaskQueueOpen, setIsTaskQueueOpen] = useState(false);
  const [newTaskInput, setNewTaskInput] = useState("");
  const [isEditingTaskInline, setIsEditingTaskInline] = useState(false);
  const [inlineTaskText, setInlineTaskText] = useState("");

  const [todayFocusSeconds, setTodayFocusSeconds] = useState<number>(0);
  const [streakDays, setStreakDays] = useState<number>(1);
  const [isShieldActive, setIsShieldActive] = useState<boolean>(true);
  const [distractionsBlocked, setDistractionsBlocked] = useState<number>(0);
  const [awaySeconds, setAwaySeconds] = useState<number>(0);
  const [isZenOpen, setIsZenOpen] = useState<boolean>(false);
  const [milestoneFired, setMilestoneFired] = useState<boolean>(false);
  const [showMilestoneBanner, setShowMilestoneBanner] = useState<boolean>(false);
  const [isGoalDropdownOpen, setIsGoalDropdownOpen] = useState(false);

  const [isIdlePromptOpen, setIsIdlePromptOpen] = useState<boolean>(false);
  const lastActivityRef = useRef<number>(Date.now());
  const idleCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const hiddenAtRef = useRef<number | null>(null);

  const startTimeRef = useRef<number | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const activeTask = tasks.find((t) => t.id === activeTaskId) || tasks[0] || {
    id: "default",
    title: "Deep Focus Session",
    completed: false,
    timeSpentSeconds: 0,
  };

  useEffect(() => {
    try {
      localStorage.setItem("focus_task_queue", JSON.stringify(tasks));
    } catch {}
  }, [tasks]);

  const loadDailyTotal = useCallback(() => {
    try {
      const todayKey = getDailyStorageKey();
      const rawDaily = localStorage.getItem(todayKey);
      let total = 0;

      if (rawDaily !== null) {
        total = Number(rawDaily) || 0;
      } else {
        const legacy = localStorage.getItem("focusforge_stopwatch_v1");
        if (legacy) {
          const parsed = JSON.parse(legacy);
          if (
            parsed.lastSavedDate === getLocalDateString() &&
            typeof parsed.todayFocusSeconds === "number"
          ) {
            total = parsed.todayFocusSeconds;
            localStorage.setItem(todayKey, String(total));
          }
        }
      }

      setTodayFocusSeconds(total);
      return total;
    } catch {
      return 0;
    }
  }, []);

  useEffect(() => {
    try {
      const dailyTotal = loadDailyTotal();

      const savedStreak = Number(localStorage.getItem("focus_streak_days") || 1);
      if (savedStreak) setStreakDays(savedStreak);

      const savedShield = localStorage.getItem("focus_shield_active");
      if (savedShield !== null) setIsShieldActive(savedShield === "true");

      const savedMilestone = localStorage.getItem(
        "focus_milestone_fired_" + getLocalDateString()
      );
      if (savedMilestone === "true") {
        setMilestoneFired(true);
      } else if (dailyTotal >= dailyGoalSeconds) {
        setMilestoneFired(true);
      }

      const savedMode = localStorage.getItem("focus_timer_mode") as TimerMode | null;
      if (
        savedMode === "freeflow" ||
        savedMode === "target60" ||
        savedMode === "pomodoro" ||
        savedMode === "flow50"
      ) {
        setTimerMode(savedMode);
      }

      const savedStart = localStorage.getItem("focus_active_start");
      const savedAccumulated = Number(
        localStorage.getItem("focus_active_accumulated") || 0
      );
      setAccumulatedSeconds(savedAccumulated);

      if (savedStart) {
        const startTimestamp = Number(savedStart);
        if (!isNaN(startTimestamp) && startTimestamp > 0) {
          startTimeRef.current = startTimestamp;
          const currentElapsed =
            savedAccumulated +
            Math.max(0, Math.floor((Date.now() - startTimestamp) / 1000));
          setSecondsElapsed(currentElapsed);
          setIsRunning(true);
        }
      } else {
        startTimeRef.current = null;
        setSecondsElapsed(savedAccumulated);
        setIsRunning(false);
      }
    } catch (e) {
      console.error("Failed to restore timer state", e);
    }
  }, [loadDailyTotal, dailyGoalSeconds]);

  useEffect(() => {
    const syncFromStorage = () => {
      if (document.visibilityState === "visible" || document.hasFocus()) {
        const savedStart = localStorage.getItem("focus_active_start");
        const savedAccumulated = Number(
          localStorage.getItem("focus_active_accumulated") || 0
        );
        setAccumulatedSeconds(savedAccumulated);
        loadDailyTotal();

        if (savedStart) {
          const startTimestamp = Number(savedStart);
          startTimeRef.current = startTimestamp;
          const currentElapsed =
            savedAccumulated +
            Math.max(0, Math.floor((Date.now() - startTimestamp) / 1000));
          setSecondsElapsed(currentElapsed);
          setIsRunning(true);
        } else {
          startTimeRef.current = null;
          setSecondsElapsed(savedAccumulated);
          setIsRunning(false);
        }
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === "focus_active_start" ||
        e.key === "focus_active_accumulated" ||
        e.key?.startsWith("focus_total_")
      ) {
        syncFromStorage();
      }
    };

    document.addEventListener("visibilitychange", syncFromStorage);
    window.addEventListener("focus", syncFromStorage);
    window.addEventListener("storage", handleStorage);

    return () => {
      document.removeEventListener("visibilitychange", syncFromStorage);
      window.removeEventListener("focus", syncFromStorage);
      window.removeEventListener("storage", handleStorage);
    };
  }, [loadDailyTotal]);

  // Shield: track tab visibility & away seconds for real Flow Integrity Score
  useEffect(() => {
    if (!isRunning || !isShieldActive) {
      hiddenAtRef.current = null;
      return;
    }

    const handleVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
        setDistractionsBlocked((prev) => prev + 1);
      } else if (hiddenAtRef.current !== null) {
        const delta = Math.max(0, Math.round((Date.now() - hiddenAtRef.current) / 1000));
        setAwaySeconds((prev) => prev + delta);
        hiddenAtRef.current = null;
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [isRunning, isShieldActive]);

  useEffect(() => {
    if (!isRunning) {
      if (idleCheckIntervalRef.current) clearInterval(idleCheckIntervalRef.current);
      return;
    }

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    window.addEventListener("mousemove", markActive);
    window.addEventListener("keydown", markActive);
    window.addEventListener("scroll", markActive);
    window.addEventListener("click", markActive);

    idleCheckIntervalRef.current = setInterval(() => {
      if (Date.now() - lastActivityRef.current > 600000 && !isIdlePromptOpen) {
        setIsIdlePromptOpen(true);
      }
    }, 30000);

    return () => {
      window.removeEventListener("mousemove", markActive);
      window.removeEventListener("keydown", markActive);
      window.removeEventListener("scroll", markActive);
      window.removeEventListener("click", markActive);
      if (idleCheckIntervalRef.current) clearInterval(idleCheckIntervalRef.current);
    };
  }, [isRunning, isIdlePromptOpen]);

  const handleCompleteAndLog = useCallback(() => {
    const now = Date.now();
    const segment =
      isRunning && startTimeRef.current
        ? Math.max(0, Math.floor((now - startTimeRef.current) / 1000))
        : 0;
    const finalSession = accumulatedSeconds + segment;
    if (finalSession <= 0) return;

    const todayKey = getDailyStorageKey();
    const currentToday = Number(localStorage.getItem(todayKey) || todayFocusSeconds || 0);
    const updatedToday = currentToday + finalSession;
    localStorage.setItem(todayKey, String(updatedToday));
    setTodayFocusSeconds(updatedToday);

    setTasks((prev) =>
      prev.map((t) =>
        t.id === activeTask.id
          ? { ...t, timeSpentSeconds: t.timeSpentSeconds + finalSession }
          : t
      )
    );

    try {
      const { cleanTitle, tags } = parseTaskTitleAndTags(activeTask.title);
      const existingHistory = JSON.parse(localStorage.getItem("focus_session_logs") || "[]");
      const entryId = String(now);
      existingHistory.unshift({
        id: entryId,
        hash: generateShortHash(`${entryId}-${cleanTitle}`),
        timestamp: now,
        date: getLocalDateString(),
        taskTitle: cleanTitle,
        rawTitle: activeTask.title,
        tags,
        duration: finalSession,
        mode: timerMode,
      });
      localStorage.setItem(
        "focus_session_logs",
        JSON.stringify(existingHistory.slice(0, 150))
      );
      window.dispatchEvent(new Event("focus_logs_updated"));
    } catch {}

    const newStreak = Math.max(streakDays, 1);
    setStreakDays(newStreak);
    localStorage.setItem("focus_streak_days", String(newStreak));

    if (updatedToday >= dailyGoalSeconds && !milestoneFired) {
      setMilestoneFired(true);
      setShowMilestoneBanner(true);
      localStorage.setItem("focus_milestone_fired_" + getLocalDateString(), "true");
      soundSynthesizer.playChime("milestone");
    } else {
      soundSynthesizer.playChime("complete");
    }

    startTimeRef.current = null;
    setAccumulatedSeconds(0);
    setSecondsElapsed(0);
    setIsRunning(false);
    localStorage.removeItem("focus_active_start");
    localStorage.removeItem("focus_active_accumulated");
    onToggleShieldDim?.(false);
    onSessionLogged?.();
  }, [
    isRunning,
    accumulatedSeconds,
    todayFocusSeconds,
    activeTask,
    timerMode,
    dailyGoalSeconds,
    milestoneFired,
    streakDays,
    onSessionLogged,
    onToggleShieldDim,
  ]);

  useEffect(() => {
    const updateElapsed = () => {
      if (startTimeRef.current) {
        const now = Date.now();
        const segment = Math.max(0, Math.floor((now - startTimeRef.current) / 1000));
        const currentElapsed = accumulatedSeconds + segment;
        setSecondsElapsed(currentElapsed);

        if (timerMode !== "freeflow" && currentElapsed >= modeDuration) {
          handleCompleteAndLog();
        }
      }
    };

    if (isRunning) {
      updateElapsed();
      intervalRef.current = setInterval(updateElapsed, 500);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, accumulatedSeconds, timerMode, modeDuration, handleCompleteAndLog]);

  // Live Browser Tab Title & Favicon Sync
  useEffect(() => {
    if (typeof document === "undefined") return;
    const iconLink = document.querySelector<HTMLLinkElement>("link[rel*='icon']");

    if (isRunning) {
      const { hours, minutes, seconds } = formatThreeColumns(displaySeconds);
      document.title = `[${hours}:${minutes}:${seconds}] focusforge`;
      if (iconLink) {
        iconLink.href = RUNNING_FAVICON_DATA_URI;
      }
    } else {
      document.title = DEFAULT_PAGE_TITLE;
      if (iconLink) {
        iconLink.href = "/icon.svg";
      }
    }

    return () => {
      document.title = DEFAULT_PAGE_TITLE;
      if (iconLink) {
        iconLink.href = "/icon.svg";
      }
    };
  }, [isRunning, displaySeconds]);

  // Compute Flow Integrity Score (0 - 100%)
  const totalFocusPool = Math.max(60, todayFocusSeconds + secondsElapsed);
  const flowScore =
    distractionsBlocked === 0
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            Math.round(
              100 -
                distractionsBlocked * 3 -
                (awaySeconds / totalFocusPool) * 40
            )
          )
        );

  useEffect(() => {
    onActiveSecondsChange?.(
      secondsElapsed,
      isRunning,
      todayFocusSeconds,
      timerMode,
      streakDays,
      flowScore
    );
  }, [
    secondsElapsed,
    isRunning,
    todayFocusSeconds,
    timerMode,
    streakDays,
    flowScore,
    onActiveSecondsChange,
  ]);

  const toggleStartPause = useCallback(() => {
    const now = Date.now();
    if (!isRunning) {
      startTimeRef.current = now;
      localStorage.setItem("focus_active_start", String(now));
      localStorage.setItem("focus_active_accumulated", String(accumulatedSeconds));
      setIsRunning(true);
      lastActivityRef.current = now;
      if (isShieldActive) onToggleShieldDim?.(true);
    } else {
      const segment = startTimeRef.current
        ? Math.max(0, Math.floor((now - startTimeRef.current) / 1000))
        : 0;
      const total = accumulatedSeconds + segment;
      startTimeRef.current = null;
      setAccumulatedSeconds(total);
      setSecondsElapsed(total);
      setIsRunning(false);
      localStorage.removeItem("focus_active_start");
      localStorage.setItem("focus_active_accumulated", String(total));
      onToggleShieldDim?.(false);
    }
  }, [isRunning, accumulatedSeconds, isShieldActive, onToggleShieldDim]);

  const handleReset = useCallback(() => {
    startTimeRef.current = null;
    setAccumulatedSeconds(0);
    setSecondsElapsed(0);
    setIsRunning(false);
    localStorage.removeItem("focus_active_start");
    localStorage.removeItem("focus_active_accumulated");
    onToggleShieldDim?.(false);
  }, [onToggleShieldDim]);

  const handleToggleShield = useCallback(() => {
    setIsShieldActive((prev) => {
      const nextVal = !prev;
      localStorage.setItem("focus_shield_active", String(nextVal));
      if (isRunning) onToggleShieldDim?.(nextVal);
      return nextVal;
    });
  }, [isRunning, onToggleShieldDim]);

  const handleModeChange = useCallback(
    (mode: TimerMode) => {
      setTimerMode(mode);
      localStorage.setItem("focus_timer_mode", mode);
      handleReset();
    },
    [handleReset]
  );

  // Listen for CLI commands from Dev Command Terminal
  useEffect(() => {
    const onCmdStartTask = (e: Event) => {
      const custom = e as CustomEvent<{ title?: string }>;
      const rawTitle = custom.detail?.title?.trim();
      if (!rawTitle) return;

      const newTask: TaskItem = {
        id: String(Date.now()),
        title: rawTitle,
        completed: false,
        timeSpentSeconds: 0,
      };
      setTasks((prev) => [newTask, ...prev]);
      setActiveTaskId(newTask.id);
      setIsEditingTaskInline(false);

      if (!isRunning) {
        const now = Date.now();
        startTimeRef.current = now;
        localStorage.setItem("focus_active_start", String(now));
        localStorage.setItem("focus_active_accumulated", String(accumulatedSeconds));
        setIsRunning(true);
        lastActivityRef.current = now;
        if (isShieldActive) onToggleShieldDim?.(true);
      }
    };

    const onCmdSetMode = (e: Event) => {
      const custom = e as CustomEvent<{ mode?: TimerMode }>;
      if (custom.detail?.mode) {
        handleModeChange(custom.detail.mode);
      }
    };

    window.addEventListener("focus_cmd_start_task", onCmdStartTask);
    window.addEventListener("focus_cmd_set_mode", onCmdSetMode);
    return () => {
      window.removeEventListener("focus_cmd_start_task", onCmdStartTask);
      window.removeEventListener("focus_cmd_set_mode", onCmdSetMode);
    };
  }, [isRunning, accumulatedSeconds, isShieldActive, onToggleShieldDim, handleModeChange]);

  const handleCheckOffTask = (taskId: string) => {
    handleCompleteAndLog();
    setTasks((prev) => {
      const updated = prev.map((t) => (t.id === taskId ? { ...t, completed: true } : t));
      const nextPending = updated.find((t) => !t.completed);
      if (nextPending) setActiveTaskId(nextPending.id);
      return updated;
    });
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskInput.trim()) return;
    const newTask: TaskItem = {
      id: Date.now().toString(),
      title: newTaskInput.trim(),
      completed: false,
      timeSpentSeconds: 0,
    };
    setTasks((prev) => [...prev, newTask]);
    setActiveTaskId(newTask.id);
    setNewTaskInput("");
    setIsTaskQueueOpen(false);
  };

  const handleSaveInlineEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineTaskText.trim()) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === activeTask.id ? { ...t, title: inlineTaskText.trim() } : t
      )
    );
    setIsEditingTaskInline(false);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.code === "Space") {
        e.preventDefault();
        toggleStartPause();
      } else if (e.key.toLowerCase() === "l" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleCompleteAndLog();
      } else if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleReset();
      } else if (e.key.toLowerCase() === "z" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setIsZenOpen((prev) => !prev);
      } else if (e.key.toLowerCase() === "t" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setInlineTaskText(activeTask.title);
        setIsEditingTaskInline((prev) => !prev);
      } else if (e.key.toLowerCase() === "d" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleToggleShield();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleStartPause, handleCompleteAndLog, handleReset, handleToggleShield, activeTask]);

  const { hours, minutes, seconds } = formatThreeColumns(displaySeconds);
  const totalCombinedSeconds = todayFocusSeconds + (isRunning ? secondsElapsed : 0);
  const todayHoursFormatted = (totalCombinedSeconds / 3600).toFixed(1);
  const goalHours = (dailyGoalSeconds / 3600).toFixed(0);
  const pendingCount = tasks.filter((t) => !t.completed).length;
  const { cleanTitle, tags } = parseTaskTitleAndTags(activeTask.title);

  return (
    <section className="w-full">
      {/* 1. Slim Single-Line Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-zinc-500 pb-6">
        <div className="flex items-center gap-4">
          {[
            { id: "freeflow", label: "Free Flow" },
            { id: "target60", label: "60m" },
            { id: "pomodoro", label: "25/5" },
            { id: "flow50", label: "50/10" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleModeChange(m.id as TimerMode)}
              className={`transition-colors ${
                timerMode === m.id
                  ? "text-zinc-100 font-medium"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsGoalDropdownOpen(!isGoalDropdownOpen)}
              className="hover:text-zinc-300 transition-colors"
              title="Calibrate daily target"
            >
              <span className="text-zinc-300">{todayHoursFormatted}h</span> / {goalHours}h
            </button>

            {isGoalDropdownOpen && (
              <div className="absolute right-0 top-6 w-32 bg-[#0c0c0e] border border-zinc-800 rounded-md p-1 z-30 space-y-0.5">
                {[2, 3, 4, 5, 6].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => {
                      onGoalChange?.(hrs * 3600);
                      setIsGoalDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1 rounded text-xs transition-colors ${
                      dailyGoalSeconds === hrs * 3600
                        ? "bg-zinc-900 text-zinc-100"
                        : "text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200"
                    }`}
                  >
                    <span>{hrs}h</span>
                    {dailyGoalSeconds === hrs * 3600 && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <span className="text-zinc-700">&bull;</span>

          <button
            type="button"
            onClick={() => setIsZenOpen(true)}
            className="hover:text-zinc-200 transition-colors"
            title="Fullscreen Zen Focus (Z)"
          >
            Zen [Z]
          </button>
        </div>
      </div>

      {/* 2. Center Stage */}
      <div className="flex flex-col items-center justify-center py-4 space-y-5">
        <div className="relative w-full flex flex-col items-center">
          {!isEditingTaskInline ? (
            <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs sm:text-sm">
              <span className="text-[#10b981] font-bold select-none">&#10095;</span>
              <button
                type="button"
                onClick={() => {
                  setInlineTaskText(activeTask.title);
                  setIsEditingTaskInline(true);
                }}
                className="text-zinc-200 hover:text-white transition-colors"
                title="Click to edit task & #tags (T)"
              >
                {cleanTitle}
              </button>

              {tags.map((tag) => (
                <span key={tag} className="text-[11px] text-zinc-500 font-mono">
                  {tag}
                </span>
              ))}

              <button
                type="button"
                onClick={() => setIsTaskQueueOpen(!isTaskQueueOpen)}
                className="text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors ml-1"
                title="Open task queue"
              >
                {pendingCount} queued
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSaveInlineEdit}
              className="w-full max-w-sm flex items-center gap-2 font-mono text-xs sm:text-sm"
            >
              <span className="text-[#10b981] font-bold">&#10095;</span>
              <input
                type="text"
                value={inlineTaskText}
                onChange={(e) => setInlineTaskText(e.target.value)}
                onBlur={() => setIsEditingTaskInline(false)}
                placeholder="build webhook inspector #rust #tauri"
                className="flex-1 bg-transparent border-b border-zinc-800 py-0.5 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-500"
                autoFocus
              />
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setIsEditingTaskInline(false);
                }}
                className="text-zinc-500 hover:text-zinc-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          {isTaskQueueOpen && (
            <div className="absolute top-8 w-full max-w-sm bg-[#0c0c0e] border border-zinc-800 rounded-lg p-3 z-30 space-y-2 font-mono">
              <div className="flex items-center justify-between text-[11px] text-zinc-500 pb-1.5 border-b border-zinc-800/80">
                <span>Task Queue</span>
                <button
                  type="button"
                  onClick={() => setIsTaskQueueOpen(false)}
                  className="hover:text-zinc-300"
                >
                  esc
                </button>
              </div>

              <div className="max-h-44 overflow-y-auto space-y-1">
                {tasks.map((task) => {
                  const parsed = parseTaskTitleAndTags(task.title);
                  return (
                    <div
                      key={task.id}
                      className={`flex items-center justify-between px-2 py-1.5 rounded text-xs transition-colors ${
                        task.id === activeTask.id
                          ? "bg-zinc-900 text-zinc-100"
                          : "text-zinc-400 hover:bg-zinc-900/50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleCheckOffTask(task.id)}
                        className="mr-2 text-zinc-600 hover:text-[#10b981] transition-colors flex-shrink-0"
                        title="Complete task & commit session"
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 ${
                            task.completed ? "text-[#10b981]" : ""
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveTaskId(task.id);
                          setIsTaskQueueOpen(false);
                        }}
                        className={`flex-1 text-left truncate flex items-center gap-1.5 ${
                          task.completed ? "line-through text-zinc-600" : ""
                        }`}
                      >
                        <span className="truncate">{parsed.cleanTitle}</span>
                        {parsed.tags.map((t) => (
                          <span
                            key={t}
                            className="text-[10px] text-zinc-500 flex-shrink-0"
                          >
                            {t}
                          </span>
                        ))}
                      </button>

                      {task.timeSpentSeconds > 0 && (
                        <span className="text-[10px] text-zinc-500 ml-2 flex-shrink-0">
                          {Math.round(task.timeSpentSeconds / 60)}m
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleAddTask}
                className="flex items-center gap-1.5 pt-1.5 border-t border-zinc-800/80"
              >
                <ChevronRight className="w-3.5 h-3.5 text-[#10b981]" />
                <input
                  type="text"
                  placeholder="add task #tag..."
                  value={newTaskInput}
                  onChange={(e) => setNewTaskInput(e.target.value)}
                  className="flex-1 bg-transparent text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200"
                  title="Add Task"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Clock Readout */}
        <div className="flex items-center justify-center gap-2 sm:gap-3 select-none">
          <span className="font-righteous text-5xl sm:text-6xl text-zinc-100 tracking-tight tabular-nums leading-none">
            {hours}
          </span>

          <span
            className={`font-mono text-3xl sm:text-4xl leading-none pb-1 transition-colors duration-300 ${
              isRunning ? "text-[#10b981] animate-pulse" : "text-zinc-700"
            }`}
          >
            :
          </span>

          <span className="font-righteous text-5xl sm:text-6xl text-zinc-100 tracking-tight tabular-nums leading-none">
            {minutes}
          </span>

          <span
            className={`font-mono text-3xl sm:text-4xl leading-none pb-1 transition-colors duration-300 ${
              isRunning ? "text-[#10b981] animate-pulse" : "text-zinc-700"
            }`}
          >
            :
          </span>

          <span
            className={`font-righteous text-5xl sm:text-6xl tracking-tight tabular-nums leading-none transition-colors duration-200 ${
              isRunning ? "text-[#10b981]" : "text-zinc-100"
            }`}
          >
            {seconds}
          </span>
        </div>

        {/* Ghost Action Row */}
        <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs pt-1">
          <button
            type="button"
            onClick={toggleStartPause}
            className="bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold px-4 py-1.5 rounded-md flex items-center gap-1.5 transition active:scale-[0.98]"
            title="Start / Pause (Space)"
          >
            {isRunning ? (
              <>
                <Pause className="w-3 h-3 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>{secondsElapsed > 0 ? "Resume" : "Start"}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCompleteAndLog}
            disabled={secondsElapsed === 0}
            className={`px-2.5 py-1.5 rounded-md transition-colors ${
              secondsElapsed > 0
                ? "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 cursor-pointer"
                : "text-zinc-600 cursor-not-allowed"
            }`}
            title="Complete & Log Session (L)"
          >
            Log [L]
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900 px-2.5 py-1.5 rounded-md transition-colors"
            title="Reset Timer (R)"
          >
            Reset [R]
          </button>

          <button
            type="button"
            onClick={handleToggleShield}
            className={`px-2.5 py-1.5 rounded-md hover:bg-zinc-900 transition-colors ${
              isShieldActive
                ? "text-[#10b981]"
                : "text-zinc-500 hover:text-zinc-200"
            }`}
            title="Toggle Distraction Shield (D)"
          >
            Shield: {isShieldActive ? "ON" : "OFF"}
            {distractionsBlocked > 0 ? ` (${distractionsBlocked})` : ""}
          </button>
        </div>
      </div>

      {/* Smart Idle Detection Modal */}
      {isIdlePromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm font-mono">
          <div className="w-full max-w-sm bg-[#0c0c0e] border border-zinc-800 rounded-lg p-6 text-center space-y-4">
            <Clock className="w-5 h-5 text-[#10b981] mx-auto" />
            <div className="space-y-1">
              <h4 className="text-xs font-semibold text-zinc-100">
                Still focusing, or did you step away?
              </h4>
              <p className="text-[11px] text-zinc-400">
                No activity detected for 10+ minutes.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  lastActivityRef.current = Date.now();
                  setIsIdlePromptOpen(false);
                }}
                className="flex-1 px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-200 transition"
              >
                Keep Time
              </button>
              <button
                type="button"
                onClick={() => {
                  setSecondsElapsed((prev) => Math.max(0, prev - 600));
                  setAccumulatedSeconds((prev) => Math.max(0, prev - 600));
                  lastActivityRef.current = Date.now();
                  setIsIdlePromptOpen(false);
                }}
                className="flex-1 px-3 py-1.5 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition"
              >
                Trim 10m
              </button>
            </div>
          </div>
        </div>
      )}

      <MilestoneBanner
        isOpen={showMilestoneBanner}
        onDismiss={() => setShowMilestoneBanner(false)}
      />

      <FocusModeOverlay
        isOpen={isZenOpen}
        onExit={() => setIsZenOpen(false)}
        taskObjective={activeTask.title}
        secondsElapsed={secondsElapsed}
        isRunning={isRunning}
        onToggleTimer={toggleStartPause}
      />
    </section>
  );
};

export default FocusTimer;
