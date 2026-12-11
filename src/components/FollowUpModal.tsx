import * as React from "react";
import { toast } from "sonner";
import { Dialog } from "@/src/components/ui/dialog";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Textarea } from "@/src/components/ui/textarea";
import { api } from "@/src/lib/api";
import type { ApplicationRecord } from "@/src/lib/types";
import { Check, Copy, Loader2, RefreshCw } from "lucide-react";

interface FollowUpModalProps {
  application: ApplicationRecord | null;
  onOpenChange: (open: boolean) => void;
  onApplicationUpdated: (updated: ApplicationRecord) => void;
}

export function FollowUpModal({
  application,
  onOpenChange,
  onApplicationUpdated,
}: FollowUpModalProps) {
  const [mode, setMode] = React.useState<"check_in" | "post_interview">(
    "check_in"
  );
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [marking, setMarking] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const generateDraft = React.useCallback(
    async (targetApp: ApplicationRecord, targetMode: "check_in" | "post_interview") => {
      setLoading(true);
      setError(null);
      try {
        const result = await api.draftFollowUp(targetApp.id, targetMode);
        setSubject(result.subject);
        setBody(result.body);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to draft follow-up email.";
        setError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  React.useEffect(() => {
    if (!application) return;
    const defaultMode =
      application.status === "interview" ? "post_interview" : "check_in";
    setMode(defaultMode);
    setSubject("");
    setBody("");
    setCopied(false);
    generateDraft(application, defaultMode);
  }, [application, generateDraft]);

  function handleSwitchMode(nextMode: "check_in" | "post_interview") {
    if (!application || nextMode === mode) return;
    setMode(nextMode);
    generateDraft(application, nextMode);
  }

  async function handleCopyAll() {
    const full = `Subject: ${subject}\n\n${body}`;
    await navigator.clipboard.writeText(full);
    setCopied(true);
    toast.success("Copied subject and email body");
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleMarkFollowedUp() {
    if (!application) return;
    setMarking(true);
    try {
      const { application: updated } = await api.updateApplication(
        application.id,
        { touchFollowUp: true }
      );
      onApplicationUpdated(updated);
      toast.success("Follow-up timestamp updated");
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update application."
      );
    } finally {
      setMarking(false);
    }
  }

  return (
    <Dialog
      open={Boolean(application)}
      onOpenChange={onOpenChange}
      title={
        application
          ? `Follow-Up Draft — ${application.companyName}`
          : "Follow-Up Draft"
      }
      description={
        application
          ? `${application.roleTitle} · Grounded in your Master Profile`
          : undefined
      }
    >
      {application && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleSwitchMode("check_in")}
                disabled={loading}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === "check_in"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                Application Check-In
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode("post_interview")}
                disabled={loading}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === "post_interview"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                Post-Interview Thank You
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => generateDraft(application, mode)}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Regenerate
            </Button>
          </div>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          {loading && !body ? (
            <div className="flex items-center gap-2 py-12 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Drafting concise follow-up email...
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="follow-up-subject"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Subject Line
                </label>
                <Input
                  id="follow-up-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div>
                <label
                  htmlFor="follow-up-body"
                  className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Email Body
                </label>
                <Textarea
                  id="follow-up-body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={9}
                  disabled={loading}
                  className="min-h-[200px]"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={handleMarkFollowedUp}
              disabled={marking || loading}
            >
              {marking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Mark as Followed Up
            </Button>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
              <Button
                type="button"
                onClick={handleCopyAll}
                disabled={loading || !body}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Full Email
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
