"use client";

import React, { useEffect, useState } from "react";
import { Terminal } from "lucide-react";
import type { TimerMode } from "@/components/dashboard/FocusTimer";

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
  onSetMode: (mode: TimerMode) => void;
  onSetGoal: (hours: number) => void;
  onEditTask: () => void;
  onStartTaskCommand?: (rawTask: string) => void;
  onStandupCommand?: () => void;
  onPlayUrlCommand?: (url: string) => void;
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
  onStartTaskCommand,
  onStandupCommand,
  onPlayUrlCommand,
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
      title: "Commit & Log Session to Today",
      shortcut: "L",
      category: "Timer",
      action: onCompleteAndLog,
    },
    {
      id: "standup-copy",
      title: "Copy Daily Standup Markdown (standup)",
      shortcut: "standup",
      category: "Task",
      action: () => onStandupCommand?.(),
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
      id: "mode-target60",
      title: "Switch to 60m Target Countdown",
      shortcut: "2",
      category: "Timer",
      action: () => onSetMode("target60"),
    },
    {
      id: "mode-pomo",
      title: "Switch to Pomodoro (25/5 min)",
      shortcut: "3",
      category: "Timer",
      action: () => onSetMode("pomodoro"),
    },
    {
      id: "mode-flow50",
      title: "Switch to 50/10 Deep Flow",
      shortcut: "4",
      category: "Timer",
      action: () => onSetMode("flow50"),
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
      title: "Toggle Fullscreen Zen Mode",
      shortcut: "Z",
      category: "View",
      action: onToggleZen,
    },
    {
      id: "audio-soundscapes",
      title: "Toggle Audio Drawer",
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
      shortcut: "goal 2",
      category: "Goal",
      action: () => onSetGoal(2),
    },
    {
      id: "goal-3h",
      title: "Set Daily Goal: 3 Hours",
      shortcut: "goal 3",
      category: "Goal",
      action: () => onSetGoal(3),
    },
    {
      id: "goal-4h",
      title: "Set Daily Goal: 4 Hours",
      shortcut: "goal 4",
      category: "Goal",
      action: () => onSetGoal(4),
    },
    {
      id: "goal-5h",
      title: "Set Daily Goal: 5 Hours",
      shortcut: "goal 5",
      category: "Goal",
      action: () => onSetGoal(5),
    },
  ];

  // Parse CLI commands
  const trimmed = searchQuery.trim();
  const lower = trimmed.toLowerCase();

  const parsedCliCommand = (() => {
    if (!trimmed) return null;

    if (lower.startsWith("start ") && trimmed.slice(6).trim().length > 0) {
      const taskArg = trimmed.slice(6).trim();
      return {
        label: `Start task: "${taskArg}"`,
        badge: "CLI: START",
        execute: () => onStartTaskCommand?.(taskArg),
      };
    }

    if (lower === "log" || lower === "commit") {
      return {
        label: "Commit current elapsed block to git log",
        badge: "CLI: COMMIT",
        execute: () => onCompleteAndLog(),
      };
    }

    if (lower === "standup") {
      return {
        label: "Generate & copy Markdown standup summary",
        badge: "CLI: STANDUP",
        execute: () => onStandupCommand?.(),
      };
    }

    if (lower.startsWith("play ") && trimmed.slice(5).trim().length > 0) {
      const urlArg = trimmed.slice(5).trim();
      return {
        label: `Load & play stream: ${urlArg}`,
        badge: "CLI: AUDIO",
        execute: () => onPlayUrlCommand?.(urlArg),
      };
    }

    const goalMatch = lower.match(/^goal\s+(\d+(?:\.\d+)?)\s*h?$/);
    if (goalMatch) {
      const hrs = Math.max(0.5, Math.min(16, parseFloat(goalMatch[1])));
      return {
        label: `Set daily target to ${hrs}h & recalibrate grid`,
        badge: "CLI: GOAL",
        execute: () => onSetGoal(hrs),
      };
    }

    return null;
  })();

  const filtered = commands.filter((c) => {
    if (!trimmed) return true;
    const tokens = lower.split(/\s+/);
    const haystack = `${c.title} ${c.category} ${c.shortcut}`.toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  });

  useEffect(() => {
    setSelectedIndex(0);
  }, [searchQuery]);

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery("");
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (filtered.length > 0) {
          setSelectedIndex((prev) => (prev + 1) % filtered.length);
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (filtered.length > 0) {
          setSelectedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (parsedCliCommand) {
          parsedCliCommand.execute();
          onClose();
        } else if (filtered[selectedIndex]) {
          filtered[selectedIndex].action();
          onClose();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, filtered, selectedIndex, parsedCliCommand, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/70 backdrop-blur-sm font-mono">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative w-full max-w-lg bg-[#0c0c0e]/95 border border-zinc-800 backdrop-blur-xl rounded-lg overflow-hidden z-10 flex flex-col">
        {/* Command Prompt Input */}
        <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-zinc-800/80">
          <Terminal className="w-3.5 h-3.5 text-[#10b981] flex-shrink-0" />
          <input
            type="text"
            placeholder="start <task> #tag | log | standup | play <url> | goal 4"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none font-mono"
            autoFocus
          />
          <kbd className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-900 text-zinc-500 border border-zinc-800 flex-shrink-0">
            ESC
          </kbd>
        </div>

        {/* Active CLI Command Execution Row */}
        {parsedCliCommand && (
          <div className="p-1.5 border-b border-zinc-800/80 bg-zinc-900/40">
            <button
              type="button"
              onClick={() => {
                parsedCliCommand.execute();
                onClose();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-md bg-zinc-900 text-left text-xs text-zinc-100 hover:bg-zinc-800 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950 text-[#10b981] border border-[#10b981]/30 flex-shrink-0">
                  {parsedCliCommand.badge}
                </span>
                <span className="truncate">{parsedCliCommand.label}</span>
              </div>
              <span className="text-[10px] text-zinc-400 flex-shrink-0">
                &#9166; Run
              </span>
            </button>
          </div>
        )}

        {/* Commands / Fuzzy Search List */}
        <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
          {filtered.length === 0 && !parsedCliCommand ? (
            <div className="py-6 text-center text-xs text-zinc-500">
              No matching commands. Try <span className="text-zinc-300">start ...</span>,{" "}
              <span className="text-zinc-300">standup</span>, or{" "}
              <span className="text-zinc-300">goal 4</span>.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = !parsedCliCommand && idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-left transition-colors ${
                    isSelected
                      ? "bg-zinc-900 text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/50"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[10px] uppercase text-zinc-500 w-12 flex-shrink-0">
                      {item.category}
                    </span>
                    <span className="text-xs truncate">{item.title}</span>
                  </div>

                  <kbd className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-950 text-zinc-500 border border-zinc-800 flex-shrink-0">
                    {item.shortcut}
                  </kbd>
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-3.5 py-2 border-t border-zinc-800/80 text-[10px] text-zinc-500">
          <span>&#8593;&#8595; navigate &bull; &#9166; execute</span>
          <span>` or &#8984;K to toggle</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
