import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Textarea } from "@/src/components/ui/textarea";
import { FollowUpModal } from "@/src/components/FollowUpModal";
import { api } from "@/src/lib/api";
import {
  APPLICATION_STATUSES,
  STATUS_LABELS,
  countWords,
  formatRelativeDate,
  getFollowUpState,
  parseJobAnalysis,
  type ApplicationQaRecord,
  type ApplicationRecord,
  type ApplicationStatus,
} from "@/src/lib/types";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  ClockAlert,
  Copy,
  Loader2,
  Mail,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";

const QUICK_QUESTIONS = [
  "Why are you interested in this role and company?",
  "Describe a production performance or reliability issue you resolved and its impact.",
  "Tell us about a time you shipped a pragmatic solution under a tight deadline.",
];

interface JobWorkspacePageProps {
  onApplicationUpdated: (updated: ApplicationRecord) => void;
}

export function JobWorkspacePage({
  onApplicationUpdated,
}: JobWorkspacePageProps) {
  const { id } = useParams();
  const appId = Number(id);

  const [application, setApplication] =
    React.useState<ApplicationRecord | null>(null);
  const [qas, setQas] = React.useState<ApplicationQaRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [showRawJd, setShowRawJd] = React.useState(false);
  const [followUpOpen, setFollowUpOpen] = React.useState(false);

  // Q&A Generator form state
  const [question, setQuestion] = React.useState("");
  const [wordLimit, setWordLimit] = React.useState("");
  const [drafting, setDrafting] = React.useState(false);

  // Per-Q&A editable state
  const [editedAnswers, setEditedAnswers] = React.useState<
    Record<number, string>
  >({});
  const [savingQaId, setSavingQaId] = React.useState<number | null>(null);
  const [copiedQaId, setCopiedQaId] = React.useState<number | null>(null);
  const [confirmDeleteQaId, setConfirmDeleteQaId] = React.useState<
    number | null
  >(null);

  const loadWorkspace = React.useCallback(async () => {
    if (!Number.isInteger(appId) || appId <= 0) {
      setError("Invalid application ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.getApplication(appId);
      setApplication(data.application);
      setQas(data.qas);
      const initialEdits: Record<number, string> = {};
      for (const qa of data.qas) {
        initialEdits[qa.id] = qa.finalAnswer;
      }
      setEditedAnswers(initialEdits);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load application."
      );
    } finally {
      setLoading(false);
    }
  }, [appId]);

  React.useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  async function handleStatusChange(nextStatus: ApplicationStatus) {
    if (!application) return;
    try {
      const { application: updated } = await api.updateApplication(
        application.id,
        { status: nextStatus }
      );
      setApplication(updated);
      onApplicationUpdated(updated);
      toast.success(`Status updated to ${STATUS_LABELS[nextStatus]}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update status."
      );
    }
  }

  async function handleMarkFollowedUp() {
    if (!application) return;
    try {
      const { application: updated } = await api.updateApplication(
        application.id,
        { touchFollowUp: true }
      );
      setApplication(updated);
      onApplicationUpdated(updated);
      toast.success("Follow-up timestamp logged");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update timestamp."
      );
    }
  }

  async function handleDraftAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!application) return;
    if (question.trim().length < 3) {
      toast.error("Enter an application question first.");
      return;
    }

    const parsedLimit = wordLimit.trim() ? Number(wordLimit.trim()) : undefined;
    if (
      parsedLimit !== undefined &&
      (!Number.isInteger(parsedLimit) || parsedLimit < 20 || parsedLimit > 1500)
    ) {
      toast.error("Word limit must be between 20 and 1500.");
      return;
    }

    setDrafting(true);
    try {
      const { qa } = await api.draftQa(application.id, {
        question: question.trim(),
        wordLimit: parsedLimit,
      });
      setQas((prev) => [qa, ...prev]);
      setEditedAnswers((prev) => ({ ...prev, [qa.id]: qa.finalAnswer }));
      setQuestion("");
      toast.success("Grounded draft generated and saved");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to draft answer."
      );
    } finally {
      setDrafting(false);
    }
  }

  async function handleSaveQa(qa: ApplicationQaRecord) {
    const nextText = (editedAnswers[qa.id] ?? qa.finalAnswer).trim();
    if (!nextText) {
      toast.error("Answer cannot be empty.");
      return;
    }
    setSavingQaId(qa.id);
    try {
      const { qa: updated } = await api.updateQa(qa.id, nextText);
      setQas((prev) => prev.map((item) => (item.id === qa.id ? updated : item)));
      setEditedAnswers((prev) => ({ ...prev, [qa.id]: updated.finalAnswer }));
      toast.success("Saved edits");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save edits."
      );
    } finally {
      setSavingQaId(null);
    }
  }

  async function handleDeleteQa(qaId: number) {
    try {
      await api.deleteQa(qaId);
      setQas((prev) => prev.filter((item) => item.id !== qaId));
      setConfirmDeleteQaId(null);
      toast.success("Q&A removed");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete Q&A."
      );
    }
  }

  async function handleCopyAnswer(qaId: number, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedQaId(qaId);
    toast.success("Copied answer to clipboard");
    setTimeout(() => {
      setCopiedQaId((curr) => (curr === qaId ? null : curr));
    }, 1800);
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-[1440px] px-6 py-8">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading application workspace...
        </div>
      </main>
    );
  }

  if (error || !application) {
    return (
      <main className="mx-auto max-w-[1440px] px-6 py-8">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Pipeline
        </Link>
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error ?? "Application not found."}
        </div>
      </main>
    );
  }

  const analysis = parseJobAnalysis(application.analysisJson);
  const followUp = getFollowUpState(application);

  return (
    <main className="mx-auto max-w-[1440px] px-6 py-8">
      {/* Breadcrumb & Workspace Header */}
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Pipeline / {application.companyName}
        </Link>

        <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 text-balance dark:text-slate-100">
              {application.roleTitle}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
              <span className="font-medium text-slate-900 dark:text-slate-200">
                {application.companyName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{application.locationOrRemote}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs tabular-nums">
                {application.salaryRange}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs tabular-nums">
                Updated {formatRelativeDate(application.updatedAt)}
              </span>
              {application.appliedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-xs tabular-nums">
                    Applied{" "}
                    {new Date(application.appliedAt).toLocaleDateString(
                      "en-US",
                      { month: "short", day: "numeric" }
                    )}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 border-r border-slate-200 pr-3 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Match
              </span>
              <span
                className={`font-mono text-lg font-bold tabular-nums ${
                  application.matchScore >= 80
                    ? "text-emerald-700 dark:text-emerald-400"
                    : application.matchScore >= 60
                      ? "text-amber-700 dark:text-amber-400"
                      : "text-slate-700 dark:text-slate-300"
                }`}
              >
                {application.matchScore}%
              </span>
            </div>

            <select
              aria-label="Application status"
              value={application.status}
              onChange={(e) =>
                handleStatusChange(e.target.value as ApplicationStatus)
              }
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>

            {followUp.needsFollowUp && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleMarkFollowedUp}
              >
                <ClockAlert className="h-3.5 w-3.5 text-amber-600" />
                Log Follow-Up ({followUp.daysStale}d stale)
              </Button>
            )}

            <Button
              type="button"
              variant={followUp.needsFollowUp ? "default" : "outline"}
              size="sm"
              onClick={() => setFollowUpOpen(true)}
            >
              <Mail className="h-3.5 w-3.5" />
              Draft Follow-Up Email
            </Button>
          </div>
        </div>
      </div>

      {/* Split-View Workspace */}
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Pane: Parsed JD Summary, Alignment & Raw Toggle */}
        <section
          aria-label="Job Description Analysis"
          className="space-y-6 lg:col-span-5"
        >
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {/* Tailoring Angle */}
            <div className="p-5">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Tailoring Angle
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {analysis.tailoringAngle ||
                  "No tailoring angle generated for this role."}
              </p>
            </div>

            {/* Matching Skills */}
            <div className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Verified Profile Matches
                </h2>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {analysis.matchingSkills.length} matched
                </span>
              </div>
              {analysis.matchingSkills.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No direct matches listed.
                </p>
              ) : (
                <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {analysis.matchingSkills.map((skill, idx) => (
                    <li
                      key={`${skill}-${idx}`}
                      className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                    >
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                      <span>{skill}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Missing Skills & Transferable Framing */}
            <div className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Skill Gaps &amp; Transferable Framing
                </h2>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {analysis.missingSkills.length} gaps
                </span>
              </div>
              {analysis.missingSkills.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No major gaps flagged against your profile.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {analysis.missingSkills.map((gap, idx) => (
                    <li
                      key={`${gap.requirement}-${idx}`}
                      className="py-2.5 first:pt-0 last:pb-0"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {gap.requirement}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {gap.transferableAngle}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Key Responsibilities */}
            <div className="p-5">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Key Responsibilities
              </h2>
              {analysis.keyResponsibilities.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No responsibilities extracted.
                </p>
              ) : (
                <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {analysis.keyResponsibilities.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </div>

            {/* Raw JD Toggle */}
            <div className="p-5">
              <button
                type="button"
                onClick={() => setShowRawJd((prev) => !prev)}
                className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-900 hover:text-slate-700 dark:text-slate-100 dark:hover:text-slate-300"
              >
                <span>Raw Job Description</span>
                {showRawJd ? (
                  <ChevronUp className="h-4 w-4 text-slate-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                )}
              </button>
              {showRawJd && (
                <pre className="mt-3 max-h-96 overflow-y-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  {application.rawJd}
                </pre>
              )}
            </div>
          </div>
        </section>

        {/* Right Pane: Application Q&A Generator & Saved Answers */}
        <section
          aria-label="Application Q&A Workspace"
          className="space-y-6 lg:col-span-7"
        >
          {/* Generator Card */}
          <form
            onSubmit={handleDraftAnswer}
            className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Draft Application Answer
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Grounded in your Master Profile · Zero invented facts
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_QUESTIONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuestion(preset)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-xs text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="qa-question"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Application Question
                </label>
                <Textarea
                  id="qa-question"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  rows={3}
                  disabled={drafting}
                  placeholder="Paste the exact question from the application form..."
                />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="w-full sm:w-44">
                  <label
                    htmlFor="qa-word-limit"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Word Limit (optional)
                  </label>
                  <Input
                    id="qa-word-limit"
                    type="number"
                    min={20}
                    max={1500}
                    value={wordLimit}
                    onChange={(e) => setWordLimit(e.target.value)}
                    disabled={drafting}
                    placeholder="e.g. 150"
                    className="font-mono tabular-nums"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={drafting || question.trim().length < 3}
                >
                  {drafting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Drafting Answer...
                    </>
                  ) : (
                    "Draft Grounded Answer"
                  )}
                </Button>
              </div>
            </div>
          </form>

          {/* Saved Q&A List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Saved Responses ({qas.length})
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Review, edit, and copy manually before submitting
              </span>
            </div>

            {qas.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No answers drafted for this role yet. Enter a question above
                  or pick one of the common prompts to generate your first
                  grounded draft.
                </p>
              </div>
            ) : (
              qas.map((qa) => {
                const currentText = editedAnswers[qa.id] ?? qa.finalAnswer;
                const isDirty = currentText !== qa.finalAnswer;
                const differsFromDraft = currentText !== qa.draftAnswer;
                const words = countWords(currentText);
                const isSaving = savingQaId === qa.id;
                const isCopied = copiedQaId === qa.id;
                const isDeleting = confirmDeleteQaId === qa.id;

                return (
                  <article
                    key={qa.id}
                    className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {qa.question}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            {words} words
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatRelativeDate(qa.createdAt)}
                          </span>
                          {isDirty && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-amber-700 dark:text-amber-400">
                                Unsaved edits
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopyAnswer(qa.id, currentText)}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Answer
                          </>
                        )}
                      </Button>
                    </div>

                    <Textarea
                      value={currentText}
                      onChange={(e) =>
                        setEditedAnswers((prev) => ({
                          ...prev,
                          [qa.id]: e.target.value,
                        }))
                      }
                      rows={6}
                      className="mt-3 min-h-[140px] text-sm leading-relaxed"
                      aria-label={`Answer for ${qa.question}`}
                    />

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {differsFromDraft && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setEditedAnswers((prev) => ({
                                ...prev,
                                [qa.id]: qa.draftAnswer,
                              }))
                            }
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reset to AI Draft
                          </Button>
                        )}
                        {isDeleting ? (
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => handleDeleteQa(qa.id)}
                            >
                              Confirm Delete
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeleteQaId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteQaId(qa.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-slate-400" />
                            Delete
                          </Button>
                        )}
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        disabled={!isDirty || isSaving}
                        onClick={() => handleSaveQa(qa)}
                      >
                        {isSaving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        Save Edits
                      </Button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>

      <FollowUpModal
        application={followUpOpen ? application : null}
        onOpenChange={setFollowUpOpen}
        onApplicationUpdated={(updated) => {
          setApplication(updated);
          onApplicationUpdated(updated);
        }}
      />
    </main>
  );
}
