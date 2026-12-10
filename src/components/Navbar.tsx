"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { FlameIcon } from "@/components/FlameIcon";
import { Command, LogOut } from "lucide-react";

interface NavbarProps {
  user?: {
    id?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string;
  } | null;
  onOpenThemeModal?: () => void;
  onOpenCommandPalette?: () => void;
  isRunning?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  user: propUser,
  onOpenThemeModal,
  onOpenCommandPalette,
}) => {
  const [imageError, setImageError] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [activeDashboardTab, setActiveDashboardTab] = useState<"timer" | "analytics">("timer");
  const menuRef = useRef<HTMLDivElement>(null);

  const pathname = usePathname();
  const { data: session } = useSession();

  const user = propUser !== undefined ? propUser : session?.user;
  const userImage = user?.image || session?.user?.image || null;

  useEffect(() => {
    setImageError(false);
  }, [userImage]);

  const userInitial = user?.name
    ? user.name.trim()[0].toUpperCase()
    : user?.email
    ? user.email.trim()[0].toUpperCase()
    : "F";

  const usernameHandle = user?.name
    ? user.name.trim().toLowerCase().replace(/\s+/g, "")
    : user?.email
    ? user.email.split("@")[0]
    : "user";

  const isAdmin =
    user?.role === "ADMIN" ||
    user?.email?.toLowerCase().trim() === "vdevlekar81@gmail.com";

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsUserMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const triggerCommandPalette = () => {
    if (onOpenCommandPalette) {
      onOpenCommandPalette();
    } else {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true })
      );
    }
  };

  const handleTimerClick = (e: React.MouseEvent) => {
    if (pathname === "/dashboard") {
      e.preventDefault();
      setActiveDashboardTab("timer");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleAnalyticsClick = (e: React.MouseEvent) => {
    if (pathname === "/dashboard") {
      e.preventDefault();
      setActiveDashboardTab("analytics");
      document.getElementById("analytics-pane")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const isTimerActive = pathname === "/dashboard" && activeDashboardTab === "timer";
  const isAnalyticsActive = pathname === "/dashboard" && activeDashboardTab === "analytics";
  const isAdminActive = pathname === "/admin";

  return (
    <header className="w-full sticky top-0 z-40 h-12 border-b border-zinc-900 bg-[#09090b]/80 backdrop-blur-md">
      <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-3">
        {/* Left Side: Workspace Breadcrumb & Segmented Tabs */}
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/dashboard"
            onClick={handleTimerClick}
            className="flex items-center gap-1.5 group select-none flex-shrink-0"
          >
            <FlameIcon size="sm" containerVariant="none" />
            <span className="font-mono text-xs font-semibold text-zinc-100 tracking-tight group-hover:text-white transition-colors">
              focusforge
            </span>
          </Link>

          <span className="font-mono text-xs text-zinc-700 select-none">/</span>

          <nav className="flex items-center gap-1 font-mono text-xs overflow-x-auto no-scrollbar">
            <Link
              href="/dashboard"
              onClick={handleTimerClick}
              className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors flex-shrink-0 ${
                isTimerActive
                  ? "bg-zinc-900 text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {isTimerActive && (
                <span className="w-1 h-1 rounded-full bg-emerald-400 flex-shrink-0" />
              )}
              <span>Timer</span>
            </Link>

            <Link
              href="/dashboard#analytics-pane"
              onClick={handleAnalyticsClick}
              className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors flex-shrink-0 ${
                isAnalyticsActive
                  ? "bg-zinc-900 text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {isAnalyticsActive && (
                <span className="w-1 h-1 rounded-full bg-emerald-400 flex-shrink-0" />
              )}
              <span>Analytics</span>
            </Link>

            <button
              type="button"
              onClick={onOpenThemeModal}
              className="flex items-center gap-1.5 px-2 py-1 rounded text-zinc-500 hover:text-zinc-300 transition-colors flex-shrink-0"
            >
              <span>Themes</span>
            </button>

            {isAdmin && (
              <Link
                href="/admin"
                className={`hidden sm:flex items-center gap-1.5 px-2 py-1 rounded transition-colors flex-shrink-0 ${
                  isAdminActive
                    ? "bg-zinc-900 text-zinc-100"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {isAdminActive && (
                  <span className="w-1 h-1 rounded-full bg-emerald-400 flex-shrink-0" />
                )}
                <span>Admin</span>
              </Link>
            )}
          </nav>
        </div>

        {/* Right Side: Command Trigger & User Avatar Menu */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={triggerCommandPalette}
            className="bg-zinc-900/70 hover:bg-zinc-800 text-[11px] font-mono text-zinc-500 hover:text-zinc-300 px-2 py-1 rounded transition-colors"
            title="Open Command Palette (⌘K)"
          >
            &#8984;K
          </button>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen((prev) => !prev)}
                className="flex items-center justify-center w-6 h-6 rounded-full ring-1 ring-zinc-800 hover:ring-zinc-600 transition-all overflow-hidden"
                title={`@${usernameHandle}`}
              >
                {!imageError && userImage ? (
                  <img
                    src={userImage}
                    alt={user.name || "User"}
                    referrerPolicy="no-referrer"
                    onError={() => setImageError(true)}
                    className="w-6 h-6 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full font-mono font-semibold text-[10px] flex items-center justify-center bg-zinc-900 text-zinc-300">
                    {userInitial}
                  </div>
                )}
              </button>

              {isUserMenuOpen && (
                <div className="absolute right-0 top-8 w-44 bg-[#0c0c0e] border border-zinc-800 rounded-lg p-1.5 z-50 font-mono text-xs space-y-0.5">
                  <div className="px-2 py-1.5 text-[11px] text-zinc-400 border-b border-zinc-800/80 mb-1 truncate">
                    @{usernameHandle}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      triggerCommandPalette();
                    }}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100 transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <Command className="w-3 h-3 text-zinc-500" />
                      <span>Commands</span>
                    </span>
                    <span className="text-[10px] text-zinc-500">&#8984;K</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: "/login" })}
                    className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 transition-colors"
                  >
                    <LogOut className="w-3 h-3 text-zinc-500" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="text-xs font-mono text-zinc-300 hover:text-white transition-colors"
            >
              Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
