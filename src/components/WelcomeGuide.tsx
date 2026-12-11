import { Button } from "@/src/components/ui/button";
import { ArrowRight, Plus, UserCheck, X } from "lucide-react";

interface WelcomeGuideProps {
  onDismiss: () => void;
  onOpenProfile: () => void;
  onOpenAnalyze: () => void;
}

export function WelcomeGuide({
  onDismiss,
  onOpenProfile,
  onOpenAnalyze,
}: WelcomeGuideProps) {
  return (
    <section
      aria-label="Welcome guide"
      className="mt-6 rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-800">
        <div className="max-w-3xl">
          <h2 className="font-display text-lg font-semibold tracking-tight text-slate-900 text-balance dark:text-slate-100">
            Welcome to RoleBench — your calm, human-in-the-loop job application workspace
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Organize your job search in one private place. Paste job postings to
            measure realistic skill alignment, draft concise answers grounded in
            your actual background, and keep track of follow-ups—while you stay
            in full control of every review and submission.
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          aria-label="Dismiss welcome guide"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Main Features */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 border-b border-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4 dark:divide-slate-800 dark:border-slate-800">
        <div className="px-6 py-4">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Job Fit Analysis
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Extracts company, compensation, and key responsibilities, then
            scores real overlap and frames missing skills honestly.
          </p>
        </div>
        <div className="px-6 py-4">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Grounded Q&amp;A Drafting
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Drafts direct, buzzword-free application answers backed solely by
            your Master Profile—ready to edit and copy.
          </p>
        </div>
        <div className="px-6 py-4">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Pipeline &amp; Follow-Up Alerts
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Tracks roles from Saved to Offer and highlights applied or interview
            roles that have gone quiet.
          </p>
        </div>
        <div className="px-6 py-4">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Follow-Up Email Drafter
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Writes tailored check-in or post-interview thank-you notes so you
            never lose momentum on active roles.
          </p>
        </div>
      </div>

      {/* Where to Start */}
      <div className="flex flex-col gap-4 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:gap-8">
          <div className="text-xs">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              01. Add your Master Profile
            </p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-400">
              Paste your real resume, projects, and metrics so every draft stays
              factual.
            </p>
          </div>
          <div className="text-xs">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              02. Analyze a job posting
            </p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-400">
              Paste any job description to create a dedicated role workspace.
            </p>
          </div>
          <div className="text-xs">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              03. Draft, refine, and track
            </p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-400">
              Edit answers before copying them over, and update statuses as you
              apply.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button type="button" variant="outline" size="sm" onClick={onOpenProfile}>
            <UserCheck className="h-3.5 w-3.5" />
            Set Up Master Profile
          </Button>
          <Button type="button" size="sm" onClick={onOpenAnalyze}>
            <Plus className="h-3.5 w-3.5" />
            Analyze First Job
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </section>
  );
}
