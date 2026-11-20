"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Target,
  Edit2,
  X,
  Maximize2,
  EyeOff,
  Shield,
  CheckCircle2,
  Plus,
  ChevronDown,
  ListTodo,
  Clock,
  Sparkles,
  Flame,
} from "lucide-react";
import soundSynthesizer from "@/lib/soundSynthesizer";
import { MilestoneBanner } from "@/components/pomodoro/MilestoneBanner";
import { FocusModeOverlay } from "@/components/student/FocusModeOverlay";

export type TimerMode = "freeflow" | "pomodoro" | "flow50" | "target60";

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  timeSpentSeconds: number;
}

interface FocusTimerProps {
  onSessionLogged?: () => void;
  onActiveSecondsChange?: (seconds: number, isRunning: boolean, todayTotal: number) => void;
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

function formatThreeColumns(totalSeconds: number): { hours: string; minutes: string; seconds: string } {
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

export const FocusTimer: React.FC<FocusTimerProps> = ({
  onSessionLogged,
  onActiveSecondsChange,
  dailyGoalSeconds = 3 * 3600,
  onGoalChange,
  onToggleShieldDim,
}) => {
  // Timer Modes
  const [timerMode, setTimerMode] = useState<TimerMode>("freeflow");
  const [secondsElapsed, setSecondsElapsed] = useState<number>(0);
  const [accumulatedSeconds, setAccumulatedSeconds] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  // Countdown duration if in countdown modes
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

  // Task Queue state (persisted)
  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("focus_task_queue");
        if (saved) return JSON.parse(saved);
      } catch {}
    }
    return [
      { id: "1", title: "Complete videos", completed: false, timeSpentSeconds: 0 },
      { id: "2", title: "Review architectural specs", completed: false, timeSpentSeconds: 0 },
      { id: "3", title: "Optimize render pipelines", completed: false, timeSpentSeconds: 0 },
    ];
  });
  const [activeTaskId, setActiveTaskId] = useState<string>("1");
  const [isTaskQueueOpen, setIsTaskQueueOpen] = useState(false);
  const [newTaskInput, setNewTaskInput] = useState("");
  const [isEditingTaskInline, setIsEditingTaskInline] = useState(false);
  const [inlineTaskText, setInlineTaskText] = useState("");

  // Daily Metrics & Shield state
  const [todayFocusSeconds, setTodayFocusSeconds] = useState<number>(0);
  const [streakDays, setStreakDays] = useState<number>(1);
  const [isShieldActive, setIsShieldActive] = useState<boolean>(true);
  const [distractionsBlocked, setDistractionsBlocked] = useState<number>(0);
  const [isZenOpen, setIsZenOpen] = useState<boolean>(false);
  const [milestoneFired, setMilestoneFired] = useState<boolean>(false);
  const [showMilestoneBanner, setShowMilestoneBanner] = useState<boolean>(false);
  const [isGoalDropdownOpen, setIsGoalDropdownOpen] = useState(false);

  // Smart Idle Detection State (10 minutes = 600 seconds)
  const [isIdlePromptOpen, setIsIdlePromptOpen] = useState<boolean>(false);
  const lastActivityRef = useRef<number>(Date.now());
  const idleCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const startTimeRef = useRef<number | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const activeTask = tasks.find((t) => t.id === activeTaskId) || tasks[0] || {
    id: "default",
    title: "Deep Focus Session",
    completed: false,
    timeSpentSeconds: 0,
  };

  // Sync tasks to localStorage
  useEffect(() => {
    localStorage.setItem("focus_task_queue", JSON.stringify(tasks));
  }, [tasks]);

  // Load Daily Total
  const loadDailyTotal = useCallback(() => {
    try {
      const todayKey = getDailyStorageKey();
      const raw = localStorage.getItem(todayKey);
      const val = raw ? Number(raw) || 0 : 0;
      setTodayFocusSeconds(val);
      return val;
    } catch {
      return 0;
    }
  }, []);

  useEffect(() => {
    loadDailyTotal();
    const savedStreak = Number(localStorage.getItem("focus_streak_days") || 1);
    setStreakDays(savedStreak);

    const savedShield = localStorage.getItem("focus_shield_active");
    if (savedShield !== null) setIsShieldActive(savedShield === "true");

    const savedMilestone = localStorage.getItem("focus_milestone_fired_" + getLocalDateString());
    if (savedMilestone === "true") setMilestoneFired(true);
  }, [loadDailyTotal]);

  // Tab distraction monitoring
  useEffect(() => {
    if (!isRunning || !isShieldActive) return;
    const handleVisibility = () => {
      if (document.hidden) {
        setDistractionsBlocked((prev) => prev + 1);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [isRunning, isShieldActive]);

  // Smart Idle Detection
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

    // Check idle every 30 seconds
    idleCheckIntervalRef.current = setInterval(() => {
      // 10 minutes threshold = 600,000ms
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

  // Complete and Log Session
  const handleCompleteAndLog = useCallback(() => {
    const now = Date.now();
    const segment = isRunning && startTimeRef.current ? Math.max(0, Math.floor((now - startTimeRef.current) / 1000)) : 0;
    const finalSession = accumulatedSeconds + segment;
    if (finalSession <= 0) return;

    const todayKey = getDailyStorageKey();
    const updatedToday = todayFocusSeconds + finalSession;
    localStorage.setItem(todayKey, String(updatedToday));
    setTodayFocusSeconds(updatedToday);

    // Update active task logged duration
    setTasks((prev) =>
      prev.map((t) => (t.id === activeTask.id ? { ...t, timeSpentSeconds: t.timeSpentSeconds + finalSession } : t))
    );

    // Record session detail log for 30-day inspection
    try {
      const existingHistory = JSON.parse(localStorage.getItem("focus_session_logs") || "[]");
      existingHistory.unshift({
        id: Date.now().toString(),
        date: getLocalDateString(),
        taskTitle: activeTask.title,
        duration: finalSession,
        mode: timerMode,
      });
      localStorage.setItem("focus_session_logs", JSON.stringify(existingHistory.slice(0, 100)));
    } catch {}

    // Check Milestone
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
    onSessionLogged,
    onToggleShieldDim,
  ]);

  // Timer Tick
  useEffect(() => {
    const updateElapsed = () => {
      if (startTimeRef.current) {
        const now = Date.now();
        const segment = Math.max(0, Math.floor((now - startTimeRef.current) / 1000));
        const currentElapsed = accumulatedSeconds + segment;
        setSecondsElapsed(currentElapsed);

        // Auto-complete countdown if target reached
        if (timerMode !== "freeflow" && currentElapsed >= modeDuration) {
          handleCompleteAndLog();
        }
      }
    };

    if (isRunning) {
      intervalRef.current = setInterval(updateElapsed, 500);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, accumulatedSeconds, timerMode, modeDuration, handleCompleteAndLog]);

  // Notify parent of active tick
  useEffect(() => {
    onActiveSecondsChange?.(secondsElapsed, isRunning, todayFocusSeconds);
  }, [secondsElapsed, isRunning, todayFocusSeconds, onActiveSecondsChange]);

  // Start / Pause
  const toggleStartPause = useCallback(() => {
    const now = Date.now();
    if (!isRunning) {
      startTimeRef.current = now;
      setIsRunning(true);
      lastActivityRef.current = now;
      if (isShieldActive) onToggleShieldDim?.(true);
    } else {
      const segment = startTimeRef.current ? Math.max(0, Math.floor((now - startTimeRef.current) / 1000)) : 0;
      const total = accumulatedSeconds + segment;
      startTimeRef.current = null;
      setAccumulatedSeconds(total);
      setSecondsElapsed(total);
      setIsRunning(false);
      onToggleShieldDim?.(false);
    }
  }, [isRunning, accumulatedSeconds, isShieldActive, onToggleShieldDim]);

  const handleReset = () => {
    startTimeRef.current = null;
    setAccumulatedSeconds(0);
    setSecondsElapsed(0);
    setIsRunning(false);
    onToggleShieldDim?.(false);
  };

  const handleToggleShield = () => {
    const nextVal = !isShieldActive;
    setIsShieldActive(nextVal);
    localStorage.setItem("focus_shield_active", String(nextVal));
    if (isRunning) onToggleShieldDim?.(nextVal);
  };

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
      prev.map((t) => (t.id === activeTask.id ? { ...t, title: inlineTaskText.trim() } : t))
    );
    setIsEditingTaskInline(false);
  };

  // Keyboard navigation shortcuts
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
      } else if (e.key.toLowerCase() === "z" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setIsZenOpen((prev) => !prev);
      } else if (e.key.toLowerCase() === "t" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setInlineTaskText(activeTask.title);
        setIsEditingTaskInline((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleStartPause, handleCompleteAndLog, activeTask]);

  const { hours, minutes, seconds } = formatThreeColumns(displaySeconds);
  const totalCombinedSeconds = todayFocusSeconds + (isRunning ? secondsElapsed : 0);
  const todayHoursFormatted = (totalCombinedSeconds / 3600).toFixed(1);
  const goalHours = (dailyGoalSeconds / 3600).toFixed(0);
  const milestonePercent = Math.min(Math.round((totalCombinedSeconds / dailyGoalSeconds) * 100), 100);

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      {/* UNIFIED HERO COMMAND CENTER */}
      <div className="relative rounded-3xl bg-[#0C0C0E] border border-white/[0.08] p-6 sm:p-8 shadow-2xl backdrop-blur-xl overflow-hidden transition-all duration-300">
        
        {/* Ambient Radial Energy Glow behind digits when running */}
        {isRunning && (
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full blur-3xl pointer-events-none animate-pulse transition-opacity duration-700"
            style={{
              backgroundColor: "var(--accent-glow, rgba(66, 228, 37, 0.15))",
            }}
          />
        )}

        {/* 1. TOP HEADER ROW: Mode Switcher | Goal Calibration | Zen Button */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-white/[0.06]">
          {/* Segmented Mode Switcher */}
          <div className="flex items-center p-1 rounded-full bg-zinc-950/80 border border-white/[0.07] text-[11px] font-mono">
            {[
              { id: "freeflow", label: "Free Flow" },
              { id: "target60", label: "Target 60m" },
              { id: "pomodoro", label: "25/5 Pomo" },
              { id: "flow50", label: "50/10 Flow" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setTimerMode(m.id as TimerMode);
                  handleReset();
                }}
                className={`px-3 py-1 rounded-full transition-all duration-150 ${
                  timerMode === m.id
                    ? "bg-zinc-800 text-zinc-100 font-semibold shadow-sm"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Center Goal Calibration Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsGoalDropdownOpen(!isGoalDropdownOpen)}
              className="flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-950/80 hover:bg-zinc-900 border border-white/[0.07] text-xs font-mono text-zinc-400 hover:text-zinc-200 transition"
              title="Click to calibrate daily target"
            >
              <Target className="w-3.5 h-3.5 text-zinc-400" />
              <span>
                Today: <strong className="text-zinc-100">{todayHoursFormatted} hrs</strong> / {goalHours}h goal
              </span>
              <span className="text-[10px] text-zinc-500">({milestonePercent}%)</span>
              <ChevronDown className="w-3 h-3 text-zinc-500 ml-0.5" />
            </button>

            {/* Goal Calibration Dropdown */}
            {isGoalDropdownOpen && (
              <div className="absolute top-9 left-1/2 -translate-x-1/2 w-48 bg-zinc-950 border border-zinc-800 rounded-xl p-2 shadow-2xl z-30 space-y-1">
                <span className="text-[10px] font-mono text-zinc-500 px-2 py-1 block">
                  Select Daily Target:
                </span>
                {[2, 3, 4, 5, 6].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => {
                      onGoalChange?.(hrs * 3600);
                      setIsGoalDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-mono transition ${
                      dailyGoalSeconds === hrs * 3600
                        ? "bg-zinc-800 text-zinc-100 font-bold"
                        : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                    }`}
                  >
                    <span>{hrs} Hours / Day</span>
                    {dailyGoalSeconds === hrs * 3600 && (
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: "var(--accent-primary, #42e425)" }}
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Zen Fullscreen Button */}
          <button
            type="button"
            onClick={() => setIsZenOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-950/80 hover:bg-zinc-800 border border-white/[0.07] text-zinc-300 hover:text-zinc-100 text-xs font-mono transition active:scale-95"
            title="Toggle Fullscreen Zen Focus (Z)"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Zen</span>
          </button>
        </div>

        {/* 2. CENTER STAGE: Active Task Queue Selector & Countdown Display */}
        <div className="relative z-10 flex flex-col items-center justify-center my-6 space-y-6">
          
          {/* Active Task Selector Pill with inline Popover */}
          <div className="relative w-full max-w-md">
            {!isEditingTaskInline ? (
              <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-zinc-950/70 border border-white/[0.08] shadow-inner text-xs">
                <button
                  type="button"
                  onClick={() => setIsTaskQueueOpen(!isTaskQueueOpen)}
                  className="flex items-center gap-2.5 truncate text-left flex-1 hover:text-white transition group"
                  title="Click to view task queue"
                >
                  <span
                    className={`w-2 h-2 rounded-full flex-shrink-0 transition-all ${
                      isRunning ? "animate-pulse" : ""
                    }`}
                    style={{
                      backgroundColor: "var(--accent-primary, #42e425)",
                      boxShadow: isRunning ? "0 0 8px var(--accent-primary, #42e425)" : "none",
                    }}
                  />
                  <span className="truncate font-medium text-zinc-200 group-hover:text-white">
                    {activeTask.title}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-500 border border-zinc-800 flex-shrink-0">
                    {tasks.filter((t) => !t.completed).length} tasks
                  </span>
                </button>

                <div className="flex items-center gap-1 ml-2">
                  <button
                    type="button"
                    onClick={() => {
                      setInlineTaskText(activeTask.title);
                      setIsEditingTaskInline(true);
                    }}
                    className="p-1 text-zinc-500 hover:text-zinc-200 rounded transition"
                    title="Edit Task Title (T)"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsTaskQueueOpen(!isTaskQueueOpen)}
                    className="p-1 text-zinc-500 hover:text-zinc-200 rounded transition"
                    title="Expand Queue"
                  >
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isTaskQueueOpen ? "rotate-180" : ""}`} />
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveInlineEdit} className="w-full flex items-center gap-2">
                <input
                  type="text"
                  value={inlineTaskText}
                  onChange={(e) => setInlineTaskText(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-4 py-2 text-xs text-zinc-100 focus:outline-none focus:border-zinc-500"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-semibold"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingTaskInline(false)}
                  className="p-2 text-zinc-400 hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            )}

            {/* Task Queue Inline Popover Drawer */}
            {isTaskQueueOpen && (
              <div className="absolute top-12 left-0 right-0 bg-zinc-950 border border-zinc-800 rounded-2xl p-3 shadow-2xl z-40 space-y-2 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 px-1 pb-1 border-b border-zinc-800/80">
                  <span className="flex items-center gap-1.5">
                    <ListTodo className="w-3.5 h-3.5 text-zinc-500" />
                    Today's Task Queue
                  </span>
                  <span className="text-[10px] text-zinc-500">Checking off logs session</span>
                </div>

                <div className="max-h-48 overflow-y-auto space-y-1">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className={`flex items-center justify-between p-2 rounded-xl text-xs transition ${
                        task.id === activeTask.id
                          ? "bg-zinc-900 border border-zinc-700/80 text-zinc-100"
                          : "hover:bg-zinc-900/50 text-zinc-400"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleCheckOffTask(task.id)}
                        className="mr-2 text-zinc-600 hover:text-emerald-400 transition"
                        title="Check off task (Logs session)"
                      >
                        <CheckCircle2 className={`w-4 h-4 ${task.completed ? "text-emerald-400 fill-emerald-400/20" : ""}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveTaskId(task.id);
                          setIsTaskQueueOpen(false);
                        }}
                        className={`flex-1 text-left truncate font-medium ${
                          task.completed ? "line-through text-zinc-600" : ""
                        }`}
                      >
                        {task.title}
                      </button>

                      {task.timeSpentSeconds > 0 && (
                        <span className="text-[10px] font-mono text-zinc-500 ml-2">
                          {Math.round(task.timeSpentSeconds / 60)}m
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Add task input */}
                <form onSubmit={handleAddTask} className="flex items-center gap-1.5 pt-1 border-t border-zinc-800/80">
                  <input
                    type="text"
                    placeholder="Add a new task to queue..."
                    value={newTaskInput}
                    onChange={(e) => setNewTaskInput(e.target.value)}
                    className="flex-1 bg-zinc-900/90 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700"
                  />
                  <button
                    type="submit"
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                    title="Add Task"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Three-Column Count-Up Readout Display with Breathing Colon & Seconds Pulse */}
          <div className="w-full flex items-center justify-center gap-3 sm:gap-6 select-none my-1">
            {/* HOURS */}
            <div className="flex flex-col items-center">
              <div className="font-righteous text-6xl sm:text-7xl md:text-8xl text-white tracking-tight tabular-nums">
                {hours}
              </div>
              <span className="text-[10px] sm:text-xs font-mono tracking-widest text-zinc-500 uppercase mt-1 font-medium">
                HOURS
              </span>
            </div>

            {/* Separator Colon with Soft Breathing Pulse */}
            <div className="flex flex-col items-center justify-center gap-2 pb-4">
              <span
                className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full transition-all duration-700 ${
                  isRunning
                    ? "animate-pulse"
                    : "bg-zinc-700/80"
                }`}
                style={{
                  backgroundColor: isRunning ? "var(--accent-primary, #42e425)" : undefined,
                  boxShadow: isRunning ? "0 0 10px var(--accent-primary, #42e425)" : "none",
                }}
              />
              <span
                className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full transition-all duration-700 ${
                  isRunning
                    ? "animate-pulse"
                    : "bg-zinc-700/80"
                }`}
                style={{
                  backgroundColor: isRunning ? "var(--accent-primary, #42e425)" : undefined,
                  boxShadow: isRunning ? "0 0 10px var(--accent-primary, #42e425)" : "none",
                }}
              />
            </div>

            {/* MINUTES */}
            <div className="flex flex-col items-center">
              <div className="font-righteous text-6xl sm:text-7xl md:text-8xl text-white tracking-tight tabular-nums">
                {minutes}
              </div>
              <span className="text-[10px] sm:text-xs font-mono tracking-widest text-zinc-500 uppercase mt-1 font-medium">
                MINUTES
              </span>
            </div>

            {/* Separator Colon with Soft Breathing Pulse */}
            <div className="flex flex-col items-center justify-center gap-2 pb-4">
              <span
                className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full transition-all duration-700 ${
                  isRunning
                    ? "animate-pulse"
                    : "bg-zinc-700/80"
                }`}
                style={{
                  backgroundColor: isRunning ? "var(--accent-primary, #42e425)" : undefined,
                  boxShadow: isRunning ? "0 0 10px var(--accent-primary, #42e425)" : "none",
                }}
              />
              <span
                className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full transition-all duration-700 ${
                  isRunning
                    ? "animate-pulse"
                    : "bg-zinc-700/80"
                }`}
                style={{
                  backgroundColor: isRunning ? "var(--accent-primary, #42e425)" : undefined,
                  boxShadow: isRunning ? "0 0 10px var(--accent-primary, #42e425)" : "none",
                }}
              />
            </div>

            {/* SECONDS with subtle micro-physics tick transition */}
            <div className="flex flex-col items-center">
              <div
                key={seconds}
                className="font-righteous text-6xl sm:text-7xl md:text-8xl tracking-tight tabular-nums transition-all duration-200"
                style={{
                  color: isRunning ? "var(--accent-primary, #42e425)" : "#ffffff",
                  textShadow: isRunning ? "0 0 20px var(--accent-glow, rgba(66,228,37,0.3))" : "none",
                }}
              >
                {seconds}
              </div>
              <span className="text-[10px] sm:text-xs font-mono tracking-widest text-zinc-500 uppercase mt-1 font-medium">
                SECONDS
              </span>
            </div>
          </div>
        </div>

        {/* 3. UNIFIED CONTROL DOCK: Primary Action Button | Log Link | Shield Quick Toggle */}
        <div className="relative z-10 w-full rounded-2xl bg-zinc-950/80 border border-white/[0.08] p-2 flex flex-wrap items-center justify-between gap-3 shadow-inner">
          
          {/* Primary Action Button */}
          <button
            type="button"
            onClick={toggleStartPause}
            style={{
              backgroundColor: "var(--accent-primary, #42e425)",
              color: "var(--accent-btn-text, #050805)",
            }}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-7 py-2.5 rounded-xl hover:brightness-110 active:scale-[0.98] font-bold text-xs sm:text-sm transition-all shadow-lg"
            title="Start / Pause (Space)"
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4 fill-current" />
                <span>Pause Session</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>{secondsElapsed > 0 ? "Resume Focus" : "Get Started"}</span>
              </>
            )}
          </button>

          {/* Controls: Complete & Log + Reset */}
          <div className="flex items-center gap-3 text-xs font-mono">
            <button
              type="button"
              onClick={handleCompleteAndLog}
              disabled={secondsElapsed === 0}
              className={`font-medium flex items-center gap-1 transition ${
                secondsElapsed > 0
                  ? "text-zinc-200 hover:text-white cursor-pointer"
                  : "text-zinc-600 cursor-not-allowed"
              }`}
              title="Complete and log session (L)"
            >
              <span>Complete &amp; Log</span>
              <span
                style={{
                  color: secondsElapsed > 0 ? "var(--accent-primary, #42e425)" : undefined,
                }}
              >
                &rarr;
              </span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="text-zinc-500 hover:text-zinc-300 transition"
              title="Reset Timer"
            >
              Reset
            </button>
          </div>

          {/* Integrated Distraction Shield Quick-Toggle */}
          <div className="flex items-center gap-2 pl-2 border-l border-white/[0.08]">
            <button
              type="button"
              onClick={handleToggleShield}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono border transition ${
                isShieldActive
                  ? "bg-zinc-900 border-zinc-700 text-zinc-100 shadow-sm"
                  : "bg-zinc-950/60 border-zinc-800 text-zinc-500"
              }`}
              title="Toggle Distraction Shield"
            >
              <EyeOff className={`w-3.5 h-3.5 ${isShieldActive ? "text-emerald-400" : "text-zinc-500"}`} />
              <span className="hidden sm:inline">Shield</span>
              <span
                className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-bold ${
                  isShieldActive ? "bg-emerald-950 text-emerald-400" : "bg-zinc-800 text-zinc-500"
                }`}
              >
                {isShieldActive ? "ON" : "OFF"}
              </span>
            </button>

            {distractionsBlocked > 0 && (
              <span className="text-[10px] font-mono text-amber-400 bg-amber-950/60 border border-amber-800/60 px-2 py-0.5 rounded-full">
                Blocked {distractionsBlocked}
              </span>
            )}
          </div>
        </div>

        {/* Hotkey Navigation Hints Bar */}
        <div className="relative z-10 flex items-center justify-between text-[10px] font-mono text-zinc-500 pt-3 px-1">
          <span>Press <kbd className="px-1 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">Space</kbd> Start/Pause</span>
          <span><kbd className="px-1 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">L</kbd> Log</span>
          <span><kbd className="px-1 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">Z</kbd> Zen</span>
          <span><kbd className="px-1 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">T</kbd> Edit Task</span>
          <span><kbd className="px-1 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">Ctrl+K</kbd> Palette</span>
        </div>
      </div>

      {/* SMART IDLE DETECTION MODAL */}
      {isIdlePromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-sm bg-[#0C0C0E] border border-white/[0.1] rounded-2xl p-6 shadow-2xl text-center space-y-4">
            <Clock className="w-8 h-8 text-amber-400 mx-auto" />
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-zinc-100 font-sans">
                Still focusing, or did you step away?
              </h4>
              <p className="text-xs text-zinc-400">
                Zero mouse or keyboard movement detected for 10+ minutes.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  lastActivityRef.current = Date.now();
                  setIsIdlePromptOpen(false);
                }}
                className="flex-1 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 transition"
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
                className="flex-1 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition"
              >
                Trim 10m
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3-Hour Milestone Banner */}
      <MilestoneBanner
        isOpen={showMilestoneBanner}
        onDismiss={() => setShowMilestoneBanner(false)}
      />

      {/* Fullscreen Zen Mode Overlay */}
      <FocusModeOverlay
        isOpen={isZenOpen}
        onExit={() => setIsZenOpen(false)}
        taskObjective={activeTask.title}
        secondsElapsed={secondsElapsed}
        isRunning={isRunning}
        onToggleTimer={toggleStartPause}
      />
    </div>
  );
};

export default FocusTimer;
