"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Headphones,
  Radio,
  Youtube,
  ChevronDown,
  Volume2,
  VolumeX,
  Play,
  Pause,
  SkipForward,
  Sparkles,
  ExternalLink,
  Check,
  Disc,
} from "lucide-react";
import soundSynthesizer from "@/lib/soundSynthesizer";

export interface AudioDockProps {
  isTimerRunning?: boolean;
  onAudioSyncChange?: (enabled: boolean) => void;
  className?: string;
  isOpenExternal?: boolean;
  onToggleExternal?: (open: boolean) => void;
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
    tag: "Native Audio",
    noiseType: "brown",
  },
  {
    id: "rain-thunder",
    name: "Rain & Thunder",
    category: "ambient",
    tag: "Nature Flow",
    noiseType: "rain",
  },
  {
    id: "binaural-gamma",
    name: "Binaural Beats 40Hz",
    category: "ambient",
    tag: "Gamma Focus",
    noiseType: "binaural",
  },
  {
    id: "lofi-beats",
    name: "Lo-Fi Coding Beats",
    category: "spotify",
    tag: "Spotify Flow",
    embedUrl: "https://open.spotify.com/embed/playlist/37i9dQZF1DXdLEN7aqioXM?utm_source=generator&theme=0",
    externalUrl: "https://open.spotify.com/playlist/37i9dQZF1DXdLEN7aqioXM",
  },
  {
    id: "synthwave",
    name: "Synthwave / Cyber Chill",
    category: "spotify",
    tag: "Retro Electronic",
    embedUrl: "https://open.spotify.com/embed/playlist/37i9dQZF1DXd9rSD9Q66tB?utm_source=generator&theme=0",
    externalUrl: "https://open.spotify.com/playlist/37i9dQZF1DXd9rSD9Q66tB",
  },
  {
    id: "lofi-girl-yt",
    name: "Lofi Girl Live",
    category: "youtube",
    tag: "YouTube Live",
    embedUrl: "https://www.youtube.com/embed/jfKfPfyJRdk",
    externalUrl: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
  },
];

export const AudioDock: React.FC<AudioDockProps> = ({
  isTimerRunning = false,
  onAudioSyncChange,
  className = "",
  isOpenExternal,
  onToggleExternal,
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

  const activeStation = STATIONS.find((s) => s.id === activeStationId) || STATIONS[0];
  const prevRunningRef = useRef<boolean>(isTimerRunning);

  // Auto-sync with timer running state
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

  // Keyboard shortcut: Press S to toggle soundscapes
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

  return (
    <div
      className={`fixed bottom-6 right-6 z-40 flex flex-col items-end pointer-events-none ${className}`}
    >
      <div className="pointer-events-auto relative">
        <AnimatePresence mode="wait">
          {!isOpen ? (
            /* COMPACT FLOATING VINYL / WAVEFORM PILL */
            <motion.button
              key="collapsed-dock"
              layoutId="soundscapes-dock"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              onClick={() => setIsOpen(true)}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#0C0C0E]/90 hover:bg-zinc-900 border border-white/[0.1] backdrop-blur-xl shadow-2xl text-zinc-200 transition-all active:scale-95 group"
              title="Expand Soundscapes (S)"
            >
              {/* Vinyl Icon with Rotating Animation when Playing */}
              <Disc
                className={`w-4 h-4 text-emerald-400 ${
                  isPlaying ? "animate-spin" : ""
                }`}
                style={{ animationDuration: "3s" }}
              />

              {/* Animated Waveform Equalizer Bars */}
              {isPlaying ? (
                <div className="flex items-center gap-0.5 h-3">
                  <span className="w-0.5 h-2 bg-emerald-400 animate-pulse rounded-full" />
                  <span className="w-0.5 h-3 bg-emerald-400 animate-pulse rounded-full delay-75" />
                  <span className="w-0.5 h-1.5 bg-emerald-400 animate-pulse rounded-full delay-150" />
                  <span className="w-0.5 h-2.5 bg-emerald-400 animate-pulse rounded-full delay-100" />
                </div>
              ) : null}

              <span className="text-xs font-semibold font-sans">
                Soundscapes
              </span>

              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                {activeStation.name.split(" ")[0]}
              </span>
            </motion.button>
          ) : (
            /* EXPANDABLE COMPACT GLASSMORPHIC MINI-PLAYER DRAWER */
            <motion.div
              key="expanded-dock"
              layoutId="soundscapes-dock"
              initial={{ y: 20, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 20, opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="w-80 sm:w-96 bg-[#0C0C0E]/95 border border-white/[0.12] rounded-3xl p-4 shadow-2xl backdrop-blur-2xl flex flex-col gap-3.5 text-zinc-100"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <Disc
                    className={`w-4 h-4 text-emerald-400 ${isPlaying ? "animate-spin" : ""}`}
                    style={{ animationDuration: "3s" }}
                  />
                  <span className="text-xs font-semibold font-sans text-zinc-100">
                    Focus Soundscapes
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !autoSync;
                      setAutoSync(next);
                      onAudioSyncChange?.(next);
                    }}
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border transition ${
                      autoSync
                        ? "bg-zinc-800 border-zinc-700 text-zinc-200"
                        : "bg-zinc-950 text-zinc-500 border-zinc-800"
                    }`}
                    title="Auto-sync audio with timer play/pause"
                  >
                    Sync
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Active Station Display & Embed Frame (if Spotify/YouTube) */}
              {activeStation.category === "ambient" ? (
                <div className="p-3 rounded-2xl bg-zinc-950/80 border border-white/[0.06] flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-zinc-200 block">
                      {activeStation.name}
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400">
                      Native Web Audio Engine (Zero Ads)
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={togglePlayPause}
                    className="w-9 h-9 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 flex items-center justify-center font-bold shadow-md transition active:scale-95"
                  >
                    {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl overflow-hidden border border-zinc-800/80 bg-black">
                  {activeStation.category === "spotify" ? (
                    <iframe
                      src={activeStation.embedUrl}
                      width="100%"
                      height="80"
                      frameBorder="0"
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      loading="lazy"
                      title="Spotify Player"
                      className="w-full rounded-2xl"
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
                      className="w-full rounded-2xl"
                    />
                  )}
                </div>
              )}

              {/* Station Presets Grid */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono uppercase text-zinc-500 px-1 block">
                  Quick Focus Stations:
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {STATIONS.map((station) => {
                    const isSelected = activeStationId === station.id;
                    return (
                      <button
                        key={station.id}
                        type="button"
                        onClick={() => handleSelectStation(station)}
                        className={`flex flex-col text-left p-2 rounded-xl border transition ${
                          isSelected
                            ? "bg-zinc-800 border-zinc-600 text-zinc-100"
                            : "bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-xs font-medium truncate">
                            {station.name}
                          </span>
                          {isSelected && <Check className="w-3 h-3 text-emerald-400 flex-shrink-0" />}
                        </div>
                        <span className="text-[9px] font-mono text-zinc-500 truncate">
                          {station.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Slim Volume Slider & Controls */}
              <div className="flex items-center gap-3 pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => handleVolumeChange(volume === 0 ? 0.5 : 0)}
                  className="text-zinc-400 hover:text-zinc-200"
                >
                  {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                  className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                />

                <button
                  type="button"
                  onClick={handleNextStation}
                  className="p-1 rounded text-zinc-400 hover:text-zinc-200"
                  title="Next Station"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AudioDock;
