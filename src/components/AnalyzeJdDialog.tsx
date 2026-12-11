import * as React from "react";
import { toast } from "sonner";
import { Dialog } from "@/src/components/ui/dialog";
import { Button } from "@/src/components/ui/button";
import { Textarea } from "@/src/components/ui/textarea";
import { api } from "@/src/lib/api";
import type { ApplicationRecord } from "@/src/lib/types";
import { Loader2 } from "lucide-react";

interface AnalyzeJdDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (application: ApplicationRecord) => void;
}

export function AnalyzeJdDialog({
  open,
  onOpenChange,
  onCreated,
}: AnalyzeJdDialogProps) {
  const [rawJd, setRawJd] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setError(null);
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rawJd.trim().length < 40) {
      setError("Paste at least 40 characters of the job description.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { application } = await api.analyzeJd(rawJd.trim());
      toast.success(
        `Analyzed ${application.roleTitle} at ${application.companyName}`
      );
      setRawJd("");
      onOpenChange(false);
      onCreated(application);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not analyze this job description.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Analyze Job Description"
      description="Paste a job posting below. RoleBench extracts key details, scores alignment against your Master Profile, and identifies transferable angles for gaps."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="raw-jd-input"
            className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Job Description
          </label>
          <Textarea
            id="raw-jd-input"
            value={rawJd}
            onChange={(e) => setRawJd(e.target.value)}
            rows={12}
            disabled={submitting}
            placeholder="Paste the full job posting (company, role title, responsibilities, requirements, and compensation if listed)..."
            className="min-h-[260px] text-sm"
          />
        </div>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Saved locally · Review before applying
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || rawJd.trim().length === 0}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                "Analyze & Save Role"
              )}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
