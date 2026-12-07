"use client";

import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { FlameIcon } from "@/components/FlameIcon";
import { ThemeProvider } from "@/context/ThemeContext";

function LoginContent() {
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    try {
      await signIn("google", { callbackUrl: "/dashboard" });
    } catch (err) {
      console.error(err);
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen grid lg:grid-cols-12 bg-[#09090b] text-zinc-100 font-mono select-none">
      {/* 1. Left Column (60% / 7 cols — Visual Panel) */}
      <section className="hidden lg:flex lg:col-span-7 relative flex-col justify-between p-10 xl:p-14 overflow-hidden bg-[#09090b]">
        {/* Atmospheric Coding / Workspace Photography */}
        <img
          src="https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1800&q=80"
          alt="Dark coding workspace"
          className="absolute inset-0 w-full h-full object-cover opacity-50 grayscale contrast-110 pointer-events-none"
        />

        {/* Light Obsidian Vignette Gradients (blends edges cleanly into #09090b) */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/25 to-[#09090b]/45 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090b]/30 via-transparent to-[#09090b] pointer-events-none" />

        {/* Top-Left Brand Mark (no background, no border) */}
        <div className="relative z-10 flex items-center gap-2.5">
          <FlameIcon size="sm" containerVariant="none" />
          <span className="font-semibold text-base tracking-tight text-zinc-100">
            FocusForge
          </span>
        </div>

        {/* Bottom-Left Editorial Copy */}
        <div className="relative z-10 max-w-xl space-y-3">
          <h2 className="text-3xl xl:text-4xl font-bold tracking-tight text-white leading-[1.15]">
            Engineered for uninterrupted deep work.
          </h2>
          <p className="text-sm text-zinc-400 leading-relaxed max-w-md">
            Wall-clock accurate session tracking, GitHub-style consistency heatmaps, and zero-distraction soundscapes built for high-output engineering.
          </p>
        </div>
      </section>

      {/* 2. Right Column (40% / 5 cols — Clean Login Pane) */}
      <section className="lg:col-span-5 bg-[#09090b] flex flex-col justify-between p-6 sm:p-10 min-h-screen">
        {/* Mobile-only Brand Header */}
        <div className="flex lg:hidden items-center gap-2">
          <FlameIcon size="sm" containerVariant="none" />
          <span className="font-semibold text-sm tracking-tight text-zinc-100">
            FocusForge
          </span>
        </div>
        <div className="hidden lg:block" />

        {/* Centered Borderless Form Container */}
        <div className="w-full max-w-[360px] mx-auto my-auto py-10">
          {/* Animated Emerald Flame Emblem (no bg, no border) */}
          <div className="mb-6 inline-flex items-center justify-center">
            <FlameIcon size="lg" containerVariant="none" />
          </div>

          {/* Heading & Subtitle */}
          <h1 className="text-2xl font-bold text-white tracking-tight mb-2">
            Enter FocusForge
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed mb-8">
            Sign in to sync your deep work sessions, streak history, and workspace preferences.
          </p>

          {/* Crisp Rectangular Google Button with Tactile Click Animation */}
          <motion.button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: "spring", stiffness: 500, damping: 26 }}
            className="w-full flex items-center justify-center gap-3 py-3 px-5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-semibold text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {isLoading ? (
              <span className="flex items-center gap-2 text-xs font-mono">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Connecting...</span>
              </span>
            ) : (
              <>
                <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </motion.button>
        </div>

        {/* Clean Monospace Footer */}
        <footer className="text-center font-mono text-[11px] text-zinc-500">
          FocusForge &bull; Dedicated to uninterrupted flow
        </footer>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <ThemeProvider>
      <LoginContent />
    </ThemeProvider>
  );
}
