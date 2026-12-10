"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Navbar } from "@/components/Navbar";
import {
  FocusTimer,
  type TimerMode,
  getLocalDateString,
} from "@/components/dashboard/FocusTimer";
import {
  FocusConstellation,
  buildStandupMarkdown,
} from "@/components/dashboard/FocusConstellation";
import { AudioDock } from "@/components/dashboard/AudioDock";
import { ThemeSettingsModal } from "@/components/profile/ThemeSettingsModal";
import { CommandPalette } from "@/components/dashboard/CommandPalette";
import { ThemeProvider } from "@/context/ThemeContext";

interface DashboardClientProps {
  user: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: "USER" | "ADMIN";
    isBlocked?: boolean;
    blockedReason?: string | null;
  };
}

function DashboardContent({ user }: DashboardClientProps) {
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [userAvatar, setUserAvatar] = useState<string | null>(user.image || null);
  const [liveSeconds, setLiveSeconds] = useState<number>(0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [todayDailyTotal, setTodayDailyTotal] = useState<number>(0);
  const [timerMode, setTimerMode] = useState<TimerMode>("freeflow");
  const [flowScore, setFlowScore] = useState<number>(100);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [dailyGoalSeconds, setDailyGoalSeconds] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("focus_daily_goal_seconds");
      if (saved) return Number(saved) || 3 * 3600;
    }
    return 3 * 3600;
  });

  const [isShieldDimmed, setIsShieldDimmed] = useState<boolean>(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isSoundscapesOpen, setIsSoundscapesOpen] = useState<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const handleGoalChange = useCallback(
    (newGoalSeconds: number) => {
      setDailyGoalSeconds(newGoalSeconds);
      localStorage.setItem("focus_daily_goal_seconds", String(newGoalSeconds));
      showToast(`Target updated: ${(newGoalSeconds / 3600).toFixed(1).replace(/\.0$/, "")}h`);
    },
    [showToast]
  );

  const handleStandupCommand = useCallback(async () => {
    try {
      const raw = localStorage.getItem("focus_session_logs");
      const allLogs = raw ? JSON.parse(raw) : [];
      const todayKey = getLocalDateString();
      const todayLogs = allLogs.filter((s: { date: string }) => s.date === todayKey);
      const md = buildStandupMarkdown(new Date(), todayLogs);
      await navigator.clipboard.writeText(md);
      showToast("Copied standup.md");
    } catch {
      showToast("Clipboard unavailable");
    }
  }, [showToast]);

  // Toggle Dev Command Terminal with ` / ~ or Cmd/Ctrl + K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (!isTyping && (e.key === "`" || e.key === "~")) {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const combinedTodaySeconds =
    todayDailyTotal + (isTimerRunning ? liveSeconds : 0);

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col font-sans relative pb-12">
      <div
        className={`transition-opacity duration-500 ${
          isShieldDimmed ? "opacity-50" : "opacity-100"
        }`}
      >
        <Navbar
          user={{
            ...user,
            image: userAvatar,
          }}
          onOpenThemeModal={() => setIsThemeModalOpen(true)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          isRunning={isTimerRunning}
        />
      </div>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-8">
        <FocusTimer
          onActiveSecondsChange={(secs, running, dailyTotal, mode, _streak, flow) => {
            setLiveSeconds(secs);
            setIsTimerRunning(running);
            setTodayDailyTotal(dailyTotal);
            setTimerMode(mode);
            setFlowScore(flow);
          }}
          dailyGoalSeconds={dailyGoalSeconds}
          onGoalChange={handleGoalChange}
          onToggleShieldDim={(dim) => setIsShieldDimmed(dim)}
        />

        <FocusConstellation
          todayLiveSeconds={isTimerRunning ? liveSeconds : 0}
          todayPropSeconds={combinedTodaySeconds}
          dailyGoalSeconds={dailyGoalSeconds}
          isDimmed={isShieldDimmed}
        />
      </main>

      {/* Monospace CLI Toast */}
      {toastMessage && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 bg-[#0c0c0e] border border-zinc-800 text-[#10b981] font-mono text-xs px-3 py-1.5 rounded-md">
          {toastMessage}
        </div>
      )}

      <AudioDock
        isTimerRunning={isTimerRunning}
        isOpenExternal={isSoundscapesOpen}
        onToggleExternal={(open) => setIsSoundscapesOpen(open)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        timerMode={timerMode}
        todaySeconds={combinedTodaySeconds}
        dailyGoalSeconds={dailyGoalSeconds}
        flowScore={flowScore}
      />

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onToggleTimer={() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
        }}
        isRunning={isTimerRunning}
        onCompleteAndLog={() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "l" }));
          showToast("Committed focus block");
        }}
        onResetTimer={() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "r" }));
        }}
        onToggleZen={() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "z" }));
        }}
        onToggleSoundscapes={() => {
          setIsSoundscapesOpen((prev) => !prev);
        }}
        onToggleShield={() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "d" }));
        }}
        onSetMode={(mode) => {
          window.dispatchEvent(
            new CustomEvent("focus_cmd_set_mode", { detail: { mode } })
          );
        }}
        onSetGoal={(hrs) => handleGoalChange(hrs * 3600)}
        onEditTask={() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "t" }));
        }}
        onStartTaskCommand={(rawTask) => {
          window.dispatchEvent(
            new CustomEvent("focus_cmd_start_task", { detail: { title: rawTask } })
          );
          showToast(`Started: ${rawTask}`);
        }}
        onStandupCommand={handleStandupCommand}
        onPlayUrlCommand={(url) => {
          window.dispatchEvent(
            new CustomEvent("focus_cmd_play_url", { detail: { url } })
          );
          showToast("Audio stream loaded");
        }}
      />

      <ThemeSettingsModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        user={{
          ...user,
          image: userAvatar,
        }}
        onAvatarUpdated={(newImg) => {
          setUserAvatar(newImg);
        }}
      />
    </div>
  );
}

export function DashboardClient({ user }: DashboardClientProps) {
  return (
    <ThemeProvider>
      <DashboardContent user={user} />
    </ThemeProvider>
  );
}

export default DashboardClient;
