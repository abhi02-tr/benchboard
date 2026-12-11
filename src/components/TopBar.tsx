import { Link, useLocation } from "react-router-dom";
import { Button } from "@/src/components/ui/button";
import { Plus } from "lucide-react";

interface TopBarProps {
  followUpCount: number;
  onOpenAnalyze: () => void;
  onOpenProfile: () => void;
  onSelectFollowUpFilter?: () => void;
}

export function TopBar({
  followUpCount,
  onOpenAnalyze,
  onOpenProfile,
  onSelectFollowUpFilter,
}: TopBarProps) {
  const location = useLocation();
  const isDashboard = location.pathname === "/";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6">
        {/* Zone 1: Single text element wordmark */}
        <Link
          to="/"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
        >
          RoleBench
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400"
        >
          <Link
            to="/"
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-slate-100 ${
              isDashboard
                ? "text-slate-900 underline decoration-slate-900 underline-offset-8 dark:text-slate-100 dark:decoration-slate-100"
                : ""
            }`}
          >
            Pipeline
          </Link>
          {onSelectFollowUpFilter ? (
            <button
              type="button"
              onClick={onSelectFollowUpFilter}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-slate-100"
            >
              Follow-Ups{followUpCount > 0 ? ` (${followUpCount})` : ""}
            </button>
          ) : (
            <Link
              to="/?filter=follow-up"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-slate-100"
            >
              Follow-Ups{followUpCount > 0 ? ` (${followUpCount})` : ""}
            </Link>
          )}
          <button
            type="button"
            onClick={onOpenProfile}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-slate-100"
          >
            Master Profile
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <Button
            type="button"
            onClick={onOpenProfile}
            variant="ghost"
            size="sm"
            className="md:hidden"
          >
            Profile
          </Button>
          <Button type="button" onClick={onOpenAnalyze} size="sm">
            <Plus className="h-4 w-4" />
            Analyze JD
          </Button>
        </div>
      </div>
    </header>
  );
}
