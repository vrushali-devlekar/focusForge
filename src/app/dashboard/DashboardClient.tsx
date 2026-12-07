"use client";

import React, { useState, useEffect } from "react";
import { Navbar } from "@/components/Navbar";
import { FocusTimer, type TimerMode } from "@/components/dashboard/FocusTimer";
import { FocusConstellation } from "@/components/dashboard/FocusConstellation";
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
  const [streakDays, setStreakDays] = useState<number>(1);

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

  const handleGoalChange = (newGoalSeconds: number) => {
    setDailyGoalSeconds(newGoalSeconds);
    localStorage.setItem("focus_daily_goal_seconds", String(newGoalSeconds));
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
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
          onActiveSecondsChange={(secs, running, dailyTotal, mode, streak) => {
            setLiveSeconds(secs);
            setIsTimerRunning(running);
            setTodayDailyTotal(dailyTotal);
            setTimerMode(mode);
            setStreakDays(streak);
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

      <AudioDock
        isTimerRunning={isTimerRunning}
        isOpenExternal={isSoundscapesOpen}
        onToggleExternal={(open) => setIsSoundscapesOpen(open)}
        timerMode={timerMode}
        todaySeconds={combinedTodaySeconds}
        dailyGoalSeconds={dailyGoalSeconds}
        streakDays={streakDays}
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
        onSetMode={() => {}}
        onSetGoal={(hrs) => handleGoalChange(hrs * 3600)}
        onEditTask={() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "t" }));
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
