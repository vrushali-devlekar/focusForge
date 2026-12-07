"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  Volume2,
  VolumeX,
  Play,
  Pause,
  SkipForward,
  Check,
  Music,
} from "lucide-react";
import soundSynthesizer from "@/lib/soundSynthesizer";
import type { TimerMode } from "@/components/dashboard/FocusTimer";

export interface AudioDockProps {
  isTimerRunning?: boolean;
  onAudioSyncChange?: (enabled: boolean) => void;
  className?: string;
  isOpenExternal?: boolean;
  onToggleExternal?: (open: boolean) => void;
  timerMode?: TimerMode;
  todaySeconds?: number;
  dailyGoalSeconds?: number;
  streakDays?: number;
}

interface StationPreset {
  id: string;
  name: string;
  category: "ambient" | "spotify" | "youtube";
  tag: string;
  noiseType?: "brown" | "rain" | "pink" | "binaural";
  embedUrl?: string;
  externalUrl?: string;
}

const STATIONS: StationPreset[] = [
  {
    id: "brown-noise",
    name: "Deep Brown Noise",
    category: "ambient",
    tag: "Web Audio",
    noiseType: "brown",
  },
  {
    id: "rain-thunder",
    name: "Rain & Thunder",
    category: "ambient",
    tag: "Web Audio",
    noiseType: "rain",
  },
  {
    id: "binaural-gamma",
    name: "Binaural 40Hz",
    category: "ambient",
    tag: "Web Audio",
    noiseType: "binaural",
  },
  {
    id: "lofi-beats",
    name: "Lo-Fi Coding Beats",
    category: "spotify",
    tag: "Spotify",
    embedUrl:
      "https://open.spotify.com/embed/playlist/37i9dQZF1DXdLEN7aqioXM?utm_source=generator&theme=0",
    externalUrl: "https://open.spotify.com/playlist/37i9dQZF1DXdLEN7aqioXM",
  },
  {
    id: "synthwave",
    name: "Synthwave / Chill",
    category: "spotify",
    tag: "Spotify",
    embedUrl:
      "https://open.spotify.com/embed/playlist/37i9dQZF1DXd9rSD9Q66tB?utm_source=generator&theme=0",
    externalUrl: "https://open.spotify.com/playlist/37i9dQZF1DXd9rSD9Q66tB",
  },
  {
    id: "lofi-girl-yt",
    name: "Lofi Girl Live",
    category: "youtube",
    tag: "YouTube",
    embedUrl: "https://www.youtube.com/embed/jfKfPfyJRdk",
    externalUrl: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
  },
];

const MODE_LABELS: Record<TimerMode, string> = {
  freeflow: "FREE_FLOW",
  target60: "TARGET_60M",
  pomodoro: "POMO_25_5",
  flow50: "FLOW_50_10",
};

export const AudioDock: React.FC<AudioDockProps> = ({
  isTimerRunning = false,
  onAudioSyncChange,
  isOpenExternal,
  onToggleExternal,
  timerMode = "freeflow",
  todaySeconds = 0,
  dailyGoalSeconds = 10800,
  streakDays = 1,
}) => {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = isOpenExternal !== undefined ? isOpenExternal : internalIsOpen;
  const setIsOpen = (val: boolean) => {
    setInternalIsOpen(val);
    onToggleExternal?.(val);
  };

  const [activeStationId, setActiveStationId] = useState<string>("brown-noise");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.5);
  const [autoSync, setAutoSync] = useState<boolean>(true);

  const activeStation =
    STATIONS.find((s) => s.id === activeStationId) || STATIONS[0];
  const prevRunningRef = useRef<boolean>(isTimerRunning);

  useEffect(() => {
    if (autoSync) {
      if (isTimerRunning && !prevRunningRef.current) {
        startPlayback();
      } else if (!isTimerRunning && prevRunningRef.current) {
        stopPlayback();
      }
    }
    prevRunningRef.current = isTimerRunning;
  }, [isTimerRunning, autoSync]);

  const startPlayback = () => {
    setIsPlaying(true);
    if (activeStation.category === "ambient" && activeStation.noiseType) {
      soundSynthesizer.startAmbientNoise(activeStation.noiseType, volume);
    }
  };

  const stopPlayback = () => {
    setIsPlaying(false);
    soundSynthesizer.stopAmbientNoise();
  };

  const togglePlayPause = () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback();
    }
  };

  const handleSelectStation = (station: StationPreset) => {
    setActiveStationId(station.id);
    if (station.category === "ambient" && station.noiseType) {
      if (isPlaying) {
        soundSynthesizer.startAmbientNoise(station.noiseType, volume);
      }
    } else {
      soundSynthesizer.stopAmbientNoise();
      setIsPlaying(true);
    }
  };

  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    soundSynthesizer.setNoiseVolume(newVol);
  };

  const handleNextStation = () => {
    const currentIndex = STATIONS.findIndex((s) => s.id === activeStationId);
    const nextStation = STATIONS[(currentIndex + 1) % STATIONS.length];
    handleSelectStation(nextStation);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key.toLowerCase() === "s" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setIsOpen(!isOpen);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const todayFormatted = (todaySeconds / 3600).toFixed(1);
  const goalFormatted = (dailyGoalSeconds / 3600).toFixed(1);
  const audioActive = isPlaying || activeStation.category !== "ambient";

  return (
    <>
      {/* Expandable Audio Popover anchored right above the 32px tmux status bar */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 10, opacity: 0 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
            className="fixed bottom-10 right-3 z-50 w-80 sm:w-96 bg-[#0c0c0e] border border-zinc-800 rounded-lg p-4 flex flex-col gap-3 text-zinc-100 font-mono"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
              <div className="flex items-center gap-2 text-xs">
                <Music
                  className={`w-3.5 h-3.5 ${
                    isPlaying ? "text-[#10b981]" : "text-zinc-400"
                  }`}
                />
                <span className="font-semibold text-zinc-100">AUDIO_ENGINE</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !autoSync;
                    setAutoSync(next);
                    onAudioSyncChange?.(next);
                  }}
                  className={`text-[10px] px-2 py-0.5 rounded border transition-colors ${
                    autoSync
                      ? "bg-zinc-900 border-zinc-700 text-zinc-200"
                      : "bg-transparent text-zinc-500 border-zinc-800"
                  }`}
                  title="Auto-sync audio with timer"
                >
                  SYNC:{autoSync ? "ON" : "OFF"}
                </button>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition-colors"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Active Station */}
            {activeStation.category === "ambient" ? (
              <div className="p-3 rounded-md bg-[#09090b] border border-zinc-800 flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-xs font-medium text-zinc-200 block">
                    {activeStation.name}
                  </span>
                  <span className="text-[10px] text-[#10b981]">
                    Web Audio Synth
                  </span>
                </div>

                <button
                  type="button"
                  onClick={togglePlayPause}
                  className="w-8 h-8 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 flex items-center justify-center transition active:scale-95"
                >
                  {isPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  )}
                </button>
              </div>
            ) : (
              <div className="rounded-md overflow-hidden border border-zinc-800 bg-black">
                {activeStation.category === "spotify" ? (
                  <iframe
                    src={activeStation.embedUrl}
                    width="100%"
                    height="80"
                    frameBorder="0"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                    title="Spotify Player"
                    className="w-full"
                  />
                ) : (
                  <iframe
                    src={`${activeStation.embedUrl}?autoplay=1&enablejsapi=1`}
                    width="100%"
                    height="120"
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    title="YouTube Player"
                    className="w-full"
                  />
                )}
              </div>
            )}

            {/* Presets */}
            <div className="grid grid-cols-2 gap-1.5">
              {STATIONS.map((station) => {
                const isSelected = activeStationId === station.id;
                return (
                  <button
                    key={station.id}
                    type="button"
                    onClick={() => handleSelectStation(station)}
                    className={`flex flex-col text-left p-2 rounded-md border transition-colors ${
                      isSelected
                        ? "bg-zinc-900 border-zinc-700 text-zinc-100"
                        : "bg-[#09090b] border-zinc-800/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/50"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-[11px] font-medium truncate">
                        {station.name}
                      </span>
                      {isSelected && (
                        <Check className="w-3 h-3 text-[#10b981] flex-shrink-0" />
                      )}
                    </div>
                    <span className="text-[10px] text-zinc-500 truncate">
                      {station.tag}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Volume & Next */}
            <div className="flex items-center gap-3 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => handleVolumeChange(volume === 0 ? 0.5 : 0)}
                className="text-zinc-400 hover:text-zinc-200"
              >
                {volume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>

              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                className="w-full h-1 bg-zinc-800 rounded appearance-none cursor-pointer accent-zinc-200"
              />

              <button
                type="button"
                onClick={handleNextStation}
                className="p-1 rounded text-zinc-400 hover:text-zinc-200"
                title="Next Station"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed 32px tmux-Style Bottom Status Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-40 h-8 border-t border-zinc-800 bg-[#09090b] font-mono text-xs px-3 sm:px-5 flex items-center justify-between gap-3 select-none">
        {/* Left: Mode | Today | Streak */}
        <div className="flex items-center gap-2 sm:gap-3 text-zinc-400 truncate">
          <span className="text-zinc-200">
            MODE: <span className="text-[#10b981]">{MODE_LABELS[timerMode]}</span>
          </span>
          <span className="text-zinc-700">|</span>
          <span>
            TODAY: <span className="text-zinc-200">{todayFormatted}h</span> /{" "}
            {goalFormatted}h
          </span>
          <span className="text-zinc-700 hidden sm:inline">|</span>
          <span className="hidden sm:inline">
            STREAK: <span className="text-zinc-200">{streakDays}d</span>
          </span>
        </div>

        {/* Center: Quick Shortcut Hints */}
        <div className="hidden lg:flex items-center gap-2 text-[11px] text-zinc-500">
          <span>
            <span className="text-zinc-300">Space</span> toggle
          </span>
          <span className="text-zinc-700">&bull;</span>
          <span>
            <span className="text-zinc-300">L</span> commit
          </span>
          <span className="text-zinc-700">&bull;</span>
          <span>
            <span className="text-zinc-300">Z</span> zen
          </span>
          <span className="text-zinc-700">&bull;</span>
          <span>
            <span className="text-zinc-300">&#8984;K</span> palette
          </span>
        </div>

        {/* Right: Interactive Audio Drawer Trigger */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={`flex items-center gap-1.5 px-2 py-0.5 rounded border transition-colors flex-shrink-0 ${
            isOpen || audioActive
              ? "border-[#10b981]/50 text-[#10b981] bg-[#0c0c0e]"
              : "border-zinc-800 text-zinc-400 hover:text-zinc-200 bg-[#0c0c0e]"
          }`}
          title="Toggle Audio Drawer (S)"
        >
          <span>&#9835; Audio: {isPlaying ? "ON" : "OFF"}</span>
        </button>
      </footer>
    </>
  );
};

export default AudioDock;
