"use client";

import React, { useState, useEffect } from "react";
import { Navbar } from "@/components/Navbar";
import { FocusTimer } from "@/components/dashboard/FocusTimer";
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

  // Dynamic Goal Calibration state (default 3 hours = 10,800s)
  const [dailyGoalSeconds, setDailyGoalSeconds] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("focus_daily_goal_seconds");
      if (saved) return Number(saved) || 3 * 3600;
    }
    return 3 * 3600;
  });

  // Distraction Shield Dimming state (subtly dims non-essential UI for deep immersion)
  const [isShieldDimmed, setIsShieldDimmed] = useState<boolean>(false);

  // Command Palette & Soundscapes state
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isSoundscapesOpen, setIsSoundscapesOpen] = useState<boolean>(false);

  const handleGoalChange = (newGoalSeconds: number) => {
    setDailyGoalSeconds(newGoalSeconds);
    localStorage.setItem("focus_daily_goal_seconds", String(newGoalSeconds));
  };

  // Keyboard shortcut: Cmd/Ctrl + K to open Command Palette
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

  return (
    <div className="min-h-screen bg-[#070809] text-zinc-100 flex flex-col justify-between font-sans relative pb-32">
      {/* Top Navbar with gentle shield dimming */}
      <div className={`transition-opacity duration-500 ${isShieldDimmed ? "opacity-60" : "opacity-100"}`}>
        <Navbar
          user={{
            ...user,
            image: userAvatar,
          }}
          onOpenThemeModal={() => setIsThemeModalOpen(true)}
        />
      </div>

      {/* Main Focus Workspace */}
      <main className="flex-1 max-w-2xl sm:max-w-3xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-12 space-y-6">
        {/* Unified Command Center (Hero Stage) */}
        <FocusTimer
          onActiveSecondsChange={(secs, running, dailyTotal) => {
            setLiveSeconds(secs);
            setIsTimerRunning(running);
            setTodayDailyTotal(dailyTotal);
          }}
          dailyGoalSeconds={dailyGoalSeconds}
          onGoalChange={handleGoalChange}
          onToggleShieldDim={(dim) => setIsShieldDimmed(dim)}
        />

        {/* 30-Day Activity Heatmap (Below the Fold) */}
        <FocusConstellation
          todayLiveSeconds={isTimerRunning ? liveSeconds : 0}
          todayPropSeconds={todayDailyTotal + (isTimerRunning ? liveSeconds : 0)}
          dailyGoalSeconds={dailyGoalSeconds}
          isDimmed={isShieldDimmed}
        />
      </main>

      {/* Compact Floating Soundscapes Mini-Player (Anchored cleanly to Bottom-Right Corner) */}
      <AudioDock
        isTimerRunning={isTimerRunning}
        isOpenExternal={isSoundscapesOpen}
        onToggleExternal={(open) => setIsSoundscapesOpen(open)}
      />

      {/* Keyboard Command Palette (Cmd/Ctrl + K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onToggleTimer={() => {
          // Triggers timer spacebar
          window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
        }}
        isRunning={isTimerRunning}
        onCompleteAndLog={() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "l" }));
        }}
        onResetTimer={() => {}}
        onToggleZen={() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "z" }));
        }}
        onToggleSoundscapes={() => {
          setIsSoundscapesOpen((prev) => !prev);
        }}
        onToggleShield={() => {}}
        onSetMode={() => {}}
        onSetGoal={(hrs) => handleGoalChange(hrs * 3600)}
        onEditTask={() => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "t" }));
        }}
      />

      {/* Profile / Theme Settings Modal */}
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
