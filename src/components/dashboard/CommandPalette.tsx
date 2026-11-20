"use client";

import React, { useEffect, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Check,
  Maximize2,
  Headphones,
  EyeOff,
  Target,
  Edit2,
  Search,
  X,
  Keyboard,
} from "lucide-react";

interface CommandItem {
  id: string;
  title: string;
  shortcut: string;
  category: "Timer" | "Task" | "Goal" | "Audio" | "View";
  action: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onToggleTimer: () => void;
  isRunning: boolean;
  onCompleteAndLog: () => void;
  onResetTimer: () => void;
  onToggleZen: () => void;
  onToggleSoundscapes: () => void;
  onToggleShield: () => void;
  onSetMode: (mode: any) => void;
  onSetGoal: (hours: number) => void;
  onEditTask: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onToggleTimer,
  isRunning,
  onCompleteAndLog,
  onResetTimer,
  onToggleZen,
  onToggleSoundscapes,
  onToggleShield,
  onSetMode,
  onSetGoal,
  onEditTask,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const commands: CommandItem[] = [
    {
      id: "timer-toggle",
      title: isRunning ? "Pause Focus Session" : "Start Focus Session",
      shortcut: "Space",
      category: "Timer",
      action: onToggleTimer,
    },
    {
      id: "timer-log",
      title: "Complete & Log Session to Today",
      shortcut: "L",
      category: "Timer",
      action: onCompleteAndLog,
    },
    {
      id: "timer-reset",
      title: "Reset Timer to 00:00:00",
      shortcut: "R",
      category: "Timer",
      action: onResetTimer,
    },
    {
      id: "mode-freeflow",
      title: "Switch to Free Flow Stopwatch",
      shortcut: "1",
      category: "Timer",
      action: () => onSetMode("freeflow"),
    },
    {
      id: "mode-pomo",
      title: "Switch to Pomodoro (25/5 min)",
      shortcut: "2",
      category: "Timer",
      action: () => onSetMode("pomodoro"),
    },
    {
      id: "mode-flow50",
      title: "Switch to 50/10 Deep Flow",
      shortcut: "3",
      category: "Timer",
      action: () => onSetMode("flow50"),
    },
    {
      id: "mode-target60",
      title: "Switch to 60m Target Countdown",
      shortcut: "4",
      category: "Timer",
      action: () => onSetMode("target60"),
    },
    {
      id: "task-edit",
      title: "Quick Edit Active Task",
      shortcut: "T",
      category: "Task",
      action: onEditTask,
    },
    {
      id: "view-zen",
      title: "Toggle Fullscreen Zen Focus Mode",
      shortcut: "Z",
      category: "View",
      action: onToggleZen,
    },
    {
      id: "audio-soundscapes",
      title: "Toggle Soundscapes Ambient Drawer",
      shortcut: "S",
      category: "Audio",
      action: onToggleSoundscapes,
    },
    {
      id: "shield-toggle",
      title: "Toggle Distraction Shield",
      shortcut: "D",
      category: "View",
      action: onToggleShield,
    },
    {
      id: "goal-2h",
      title: "Set Daily Goal: 2 Hours",
      shortcut: "Alt+2",
      category: "Goal",
      action: () => onSetGoal(2),
    },
    {
      id: "goal-3h",
      title: "Set Daily Goal: 3 Hours",
      shortcut: "Alt+3",
      category: "Goal",
      action: () => onSetGoal(3),
    },
    {
      id: "goal-4h",
      title: "Set Daily Goal: 4 Hours",
      shortcut: "Alt+4",
      category: "Goal",
      action: () => onSetGoal(4),
    },
    {
      id: "goal-5h",
      title: "Set Daily Goal: 5 Hours",
      shortcut: "Alt+5",
      category: "Goal",
      action: () => onSetGoal(5),
    },
  ];

  const filtered = commands.filter(
    (c) =>
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.shortcut.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [searchQuery]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filtered.length) % Math.max(1, filtered.length));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (filtered[selectedIndex]) {
          filtered[selectedIndex].action();
          onClose();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, filtered, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-150">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-lg bg-[#0C0C0E] border border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden z-10 flex flex-col">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08] bg-zinc-950/60">
          <Search className="w-4 h-4 text-zinc-400 flex-shrink-0" />
          <input
            type="text"
            placeholder="Type a command or search actions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none font-sans"
            autoFocus
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-mono bg-zinc-800 text-zinc-400 border border-zinc-700">
            ESC
          </kbd>
        </div>

        {/* Commands List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-500 font-mono">
              No matching commands found.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left transition ${
                    isSelected
                      ? "bg-white/[0.08] text-white"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                      {item.category}
                    </span>
                    <span className="text-xs font-medium text-zinc-200">
                      {item.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <kbd className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-zinc-900 text-zinc-400 border border-zinc-800">
                      {item.shortcut}
                    </kbd>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hint */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-white/[0.06] bg-zinc-950/40 text-[10px] font-mono text-zinc-500">
          <div className="flex items-center gap-2">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
          </div>
          <span>FocusForge Command Center</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
