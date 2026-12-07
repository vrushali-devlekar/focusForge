"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { FlameIcon } from "@/components/FlameIcon";
import { LogOut, LogIn } from "lucide-react";

interface NavbarProps {
  user?: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string;
  } | null;
  onOpenThemeModal?: () => void;
  isRunning?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  user: propUser,
  onOpenThemeModal,
  isRunning = false,
}) => {
  const [imageError, setImageError] = useState(false);
  const pathname = usePathname();
  const { data: session } = useSession();

  const user = propUser !== undefined ? propUser : session?.user;

  const userInitial = user?.name
    ? user.name.trim()[0].toUpperCase()
    : user?.email
    ? user.email.trim()[0].toUpperCase()
    : "F";

  const isAdmin =
    user?.role === "ADMIN" ||
    user?.email?.toLowerCase().trim() === "vdevlekar81@gmail.com";

  const scrollToAnalytics = (e: React.MouseEvent) => {
    if (pathname === "/dashboard") {
      e.preventDefault();
      document.getElementById("analytics-pane")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <header className="w-full sticky top-0 z-40 h-12 border-b border-zinc-800 bg-[#09090b]/95 backdrop-blur-md">
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4 font-mono text-xs">
        {/* Left: Brand + Live Status Indicator */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 group select-none"
          >
            <FlameIcon size="sm" containerVariant="none" />
            <span className="font-semibold text-zinc-100 tracking-tight group-hover:text-white transition-colors">
              FocusForge
            </span>
          </Link>

          <span className="text-zinc-800 hidden sm:inline">|</span>

          <div
            className={`hidden sm:flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded border border-zinc-800 bg-[#0c0c0e] ${
              isRunning ? "text-[#10b981]" : "text-zinc-500"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isRunning ? "bg-[#10b981] animate-pulse" : "bg-zinc-600"
              }`}
            />
            <span>{isRunning ? "RUNNING" : "IDLE"}</span>
          </div>
        </div>

        {/* Center: Numbered IDE Tabs */}
        <nav className="flex items-center gap-1 sm:gap-3 text-zinc-400">
          <Link
            href="/dashboard"
            className={`px-2 py-1 rounded transition-colors ${
              pathname === "/dashboard"
                ? "text-zinc-100 bg-zinc-900/80"
                : "hover:text-zinc-200"
            }`}
          >
            <span className="text-zinc-600 mr-1">[1]</span>Timer
          </Link>

          <Link
            href="/dashboard#analytics-pane"
            onClick={scrollToAnalytics}
            className="px-2 py-1 rounded hover:text-zinc-200 transition-colors"
          >
            <span className="text-zinc-600 mr-1">[2]</span>Analytics
          </Link>

          <button
            type="button"
            onClick={onOpenThemeModal}
            className="px-2 py-1 rounded hover:text-zinc-200 transition-colors"
            title="Theme Settings"
          >
            <span className="text-zinc-600 mr-1">[3]</span>Themes
          </button>

          {isAdmin && (
            <Link
              href="/admin"
              className={`hidden md:inline-block px-2 py-1 rounded transition-colors ${
                pathname === "/admin"
                  ? "text-zinc-100 bg-zinc-900/80"
                  : "hover:text-zinc-200"
              }`}
            >
              <span className="text-zinc-600 mr-1">[4]</span>Admin
            </Link>
          )}
        </nav>

        {/* Right: User Profile & Sign Out */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={onOpenThemeModal}
                className="hidden sm:flex items-center justify-center rounded-md hover:ring-1 hover:ring-zinc-700 transition"
                title={user.name || user.email || "User Profile"}
              >
                {!imageError && user.image ? (
                  <img
                    src={user.image}
                    alt={user.name || "User"}
                    onError={() => setImageError(true)}
                    className="w-6 h-6 rounded-md object-cover border border-zinc-800"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-md font-semibold text-[10px] flex items-center justify-center bg-[#0c0c0e] text-zinc-300 border border-zinc-800">
                    {userInitial}
                  </div>
                )}
              </button>

              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="text-zinc-400 hover:text-zinc-100 px-2 py-1 rounded border border-transparent hover:border-zinc-800 flex items-center gap-1.5 transition-colors"
                title="Sign out"
              >
                <span className="hidden sm:inline">Sign out</span>
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="bg-zinc-100 hover:bg-white text-zinc-950 rounded-md px-3 py-1 font-semibold flex items-center gap-1.5 transition"
            >
              <span>Login</span>
              <LogIn className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
