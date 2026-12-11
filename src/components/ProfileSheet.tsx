import * as React from "react";
import { toast } from "sonner";
import { Sheet } from "@/src/components/ui/sheet";
import { Button } from "@/src/components/ui/button";
import { Textarea } from "@/src/components/ui/textarea";
import { api } from "@/src/lib/api";
import { countWords } from "@/src/lib/types";
import { Loader2, RotateCcw, Save } from "lucide-react";

interface ProfileSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProfileSheet({ open, onOpenChange }: ProfileSheetProps) {
  const [content, setContent] = React.useState("");
  const [savedContent, setSavedContent] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getProfile()
      .then((res) => {
        if (!cancelled) {
          setContent(res.content);
          setSavedContent(res.content);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load profile.md"
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const isDirty = content !== savedContent;
  const wordCount = countWords(content);

  async function handleSave() {
    if (!content.trim()) {
      setError("Profile content cannot be empty.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await api.saveProfile(content);
      setSavedContent(res.content);
      toast.success("Saved Master Profile");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not save your profile.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Master Profile"
      description="Your resume, projects, and STAR stories. Every job analysis and drafted answer relies solely on what you include here."
    >
      {loading ? (
        <div className="flex items-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your profile...
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">
              {wordCount} words · {content.length} chars
            </span>
            <span>{isDirty ? "Unsaved changes" : "Saved"}</span>
          </div>

          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={22}
            className="min-h-[480px] font-mono text-xs leading-relaxed"
            placeholder="Add your real experience, skills, projects, and measurable outcomes..."
          />

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setContent(savedContent)}
              disabled={!isDirty || saving}
            >
              <RotateCcw className="h-4 w-4" />
              Revert
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={!isDirty || saving}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Profile
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
