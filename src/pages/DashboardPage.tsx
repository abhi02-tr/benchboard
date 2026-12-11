import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { FollowUpModal } from "@/src/components/FollowUpModal";
import { WelcomeGuide } from "@/src/components/WelcomeGuide";
import { api } from "@/src/lib/api";
import {
  APPLICATION_STATUSES,
  STATUS_LABELS,
  formatRelativeDate,
  getFollowUpState,
  parseJobAnalysis,
  type ApplicationRecord,
  type ApplicationStatus,
} from "@/src/lib/types";
import {
  ArrowUpRight,
  ClockAlert,
  Mail,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

interface DashboardPageProps {
  applications: ApplicationRecord[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOpenAnalyze: () => void;
  onOpenProfile: () => void;
  onApplicationUpdated: (updated: ApplicationRecord) => void;
  onApplicationDeleted: (id: number) => void;
}

const WELCOME_DISMISSED_KEY = "rolebench_welcome_dismissed";

export function DashboardPage({
  applications,
  loading,
  error,
  onRefresh,
  onOpenAnalyze,
  onOpenProfile,
  onApplicationUpdated,
  onApplicationDeleted,
}: DashboardPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | ApplicationStatus
  >("all");
  const [followUpOnly, setFollowUpOnly] = React.useState(
    searchParams.get("filter") === "follow-up"
  );
  const [query, setQuery] = React.useState("");
  const [followUpTarget, setFollowUpTarget] =
    React.useState<ApplicationRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<number | null>(
    null
  );
  const [welcomeDismissed, setWelcomeDismissed] = React.useState<boolean>(() => {
    try {
      return window.localStorage.getItem(WELCOME_DISMISSED_KEY) === "true";
    } catch {
      return false;
    }
  });

  function handleDismissWelcome() {
    setWelcomeDismissed(true);
    try {
      window.localStorage.setItem(WELCOME_DISMISSED_KEY, "true");
    } catch {
      // ignore storage errors
    }
  }

  function handleShowWelcome() {
    setWelcomeDismissed(false);
    try {
      window.localStorage.removeItem(WELCOME_DISMISSED_KEY);
    } catch {
      // ignore storage errors
    }
  }

  React.useEffect(() => {
    if (searchParams.get("filter") === "follow-up") {
      setFollowUpOnly(true);
    }
  }, [searchParams]);

  function toggleFollowUpOnly(next: boolean) {
    setFollowUpOnly(next);
    if (next) {
      setSearchParams({ filter: "follow-up" });
    } else {
      setSearchParams({});
    }
  }

  async function handleStatusChange(
    app: ApplicationRecord,
    nextStatus: ApplicationStatus
  ) {
    try {
      const { application: updated } = await api.updateApplication(app.id, {
        status: nextStatus,
      });
      onApplicationUpdated({ ...updated, qaCount: app.qaCount });
      toast.success(
        `${app.companyName} moved to ${STATUS_LABELS[nextStatus]}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update status."
      );
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteApplication(id);
      onApplicationDeleted(id);
      setConfirmDeleteId(null);
      toast.success("Application removed");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete application."
      );
    }
  }

  const totalCount = applications.length;
  const activeCount = applications.filter(
    (a) => a.status === "applied" || a.status === "interview"
  ).length;
  const avgMatch =
    totalCount > 0
      ? Math.round(
          applications.reduce((acc, a) => acc + a.matchScore, 0) / totalCount
        )
      : 0;
  const needsFollowUpCount = applications.filter(
    (a) => getFollowUpState(a).needsFollowUp
  ).length;

  const filtered = applications.filter((app) => {
    if (statusFilter !== "all" && app.status !== statusFilter) {
      return false;
    }
    if (followUpOnly && !getFollowUpState(app).needsFollowUp) {
      return false;
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const analysis = parseJobAnalysis(app.analysisJson);
      const haystack = [
        app.companyName,
        app.roleTitle,
        app.locationOrRemote,
        ...analysis.matchingSkills,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  function scoreColorClass(score: number): string {
    if (score >= 80) return "text-emerald-700 dark:text-emerald-400";
    if (score >= 60) return "text-amber-700 dark:text-amber-400";
    return "text-slate-600 dark:text-slate-400";
  }

  return (
    <main className="mx-auto max-w-[1440px] px-6 py-8">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Application Pipeline
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track applications, evaluate role fit against your Master Profile,
            and draft grounded answers.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {welcomeDismissed && (
            <button
              type="button"
              onClick={handleShowWelcome}
              className="whitespace-nowrap text-xs font-medium text-slate-500 underline underline-offset-4 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              Getting started guide
            </button>
          )}
          <Button type="button" onClick={onOpenAnalyze}>
            <Plus className="h-4 w-4" />
            Analyze Job Description
          </Button>
        </div>
      </div>

      {/* First-Time User Welcome Message */}
      {!welcomeDismissed && (
        <WelcomeGuide
          onDismiss={handleDismissWelcome}
          onOpenProfile={onOpenProfile}
          onOpenAnalyze={onOpenAnalyze}
        />
      )}

      {/* 4-Column Summary Strip */}
      <section
        aria-label="Pipeline Summary"
        className="mt-6 grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tracked Roles
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {totalCount}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active (Applied / Interview)
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {activeCount}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Average Match Score
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {totalCount > 0 ? `${avgMatch}%` : "—"}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Needs Follow-Up
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl font-semibold tabular-nums ${
                needsFollowUpCount > 0
                  ? "text-amber-700 dark:text-amber-400"
                  : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {needsFollowUpCount}
            </span>
            {needsFollowUpCount > 0 && (
              <button
                type="button"
                onClick={() => toggleFollowUpOnly(!followUpOnly)}
                className="text-xs font-medium text-amber-700 underline underline-offset-4 hover:text-amber-800 dark:text-amber-400"
              >
                {followUpOnly ? "Show all" : "Filter stale"}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === "all"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              }`}
            >
              All ({totalCount})
            </button>
            {APPLICATION_STATUSES.map((status) => {
              const count = applications.filter(
                (a) => a.status === status
              ).length;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === status
                      ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  }`}
                >
                  {STATUS_LABELS[status]} ({count})
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => toggleFollowUpOnly(!followUpOnly)}
            className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-xs font-medium transition-colors ${
              followUpOnly
                ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <ClockAlert className="h-3.5 w-3.5" />
            Needs Follow-Up ({needsFollowUpCount})
          </button>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by company, role, skill..."
            className="pl-9"
            aria-label="Filter applications"
          />
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="mt-6 flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={onRefresh}>
            Retry
          </Button>
        </div>
      )}

      {/* Main Pipeline Table */}
      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="flex h-16 items-center justify-between gap-6 px-5"
              >
                <div className="space-y-2">
                  <div className="h-4 w-56 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-40 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
                </div>
                <div className="h-4 w-20 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : totalCount === 0 ? (
          <div className="px-6 py-16 text-center">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              No job applications tracked yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Paste a job description to extract structured role details, score
              alignment against your Master Profile, and draft grounded answers.
            </p>
            <div className="mt-6">
              <Button type="button" onClick={onOpenAnalyze}>
                <Plus className="h-4 w-4" />
                Analyze First Job Description
              </Button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No roles match your current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter("all");
                setQuery("");
                toggleFollowUpOnly(false);
              }}
              className="mt-2 text-sm font-medium text-slate-900 underline underline-offset-4 dark:text-slate-100"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-5 py-3">Role & Company</th>
                  <th className="px-4 py-3">Location & Comp</th>
                  <th className="px-4 py-3 text-right">Match</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Activity & Follow-Up</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((app) => {
                  const followUp = getFollowUpState(app);
                  const isDeleting = confirmDeleteId === app.id;
                  return (
                    <tr
                      key={app.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5 align-middle">
                        <Link
                          to={`/jobs/${app.id}`}
                          className="group inline-flex items-center gap-1.5 font-medium text-slate-900 hover:underline dark:text-slate-100"
                        >
                          <span>{app.roleTitle}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-900 dark:group-hover:text-slate-100" />
                        </Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {app.companyName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {app.qaCount ?? 0} saved Q&amp;A
                            {(app.qaCount ?? 0) === 1 ? "" : "s"}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-middle text-xs text-slate-600 dark:text-slate-400">
                        <div className="text-slate-800 dark:text-slate-200">
                          {app.locationOrRemote}
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {app.salaryRange}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-middle">
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums ${scoreColorClass(
                            app.matchScore
                          )}`}
                        >
                          {app.matchScore}%
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <select
                          aria-label={`Status for ${app.roleTitle} at ${app.companyName}`}
                          value={app.status}
                          onChange={(e) =>
                            handleStatusChange(
                              app,
                              e.target.value as ApplicationStatus
                            )
                          }
                          className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        >
                          {APPLICATION_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        {followUp.needsFollowUp ? (
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                              <ClockAlert className="h-3.5 w-3.5 shrink-0" />
                              Needs follow-up ·{" "}
                              <span className="font-mono tabular-nums">
                                {followUp.daysStale}d
                              </span>
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            Updated {formatRelativeDate(app.updatedAt)}
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right align-middle">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            type="button"
                            variant={followUp.needsFollowUp ? "default" : "outline"}
                            size="sm"
                            onClick={() => setFollowUpTarget(app)}
                          >
                            <Mail className="h-3.5 w-3.5" />
                            Follow-Up
                          </Button>
                          <Link
                            to={`/jobs/${app.id}`}
                            className="inline-flex h-9 items-center rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          >
                            Workspace
                          </Link>
                          {isDeleting ? (
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => handleDelete(app.id)}
                              >
                                Confirm
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeleteId(app.id)}
                              aria-label={`Delete ${app.roleTitle} at ${app.companyName}`}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-slate-400 hover:text-red-600" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <FollowUpModal
        application={followUpTarget}
        onOpenChange={(open) => {
          if (!open) setFollowUpTarget(null);
        }}
        onApplicationUpdated={(updated) => {
          onApplicationUpdated(updated);
          setFollowUpTarget(null);
        }}
      />
    </main>
  );
}
