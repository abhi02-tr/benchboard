export const APPLICATION_STATUSES = [
  "saved",
  "applied",
  "interview",
  "offer",
  "rejected",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  saved: "Saved",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
};

export interface JobAnalysis {
  matchingSkills: string[];
  missingSkills: Array<{
    requirement: string;
    transferableAngle: string;
  }>;
  keyResponsibilities: string[];
  tailoringAngle: string;
}

export interface ApplicationRecord {
  id: number;
  companyName: string;
  roleTitle: string;
  locationOrRemote: string;
  salaryRange: string;
  status: ApplicationStatus;
  matchScore: number;
  rawJd: string;
  analysisJson: string;
  appliedAt: number | null;
  updatedAt: number;
  qaCount?: number;
}

export interface ApplicationQaRecord {
  id: number;
  applicationId: number;
  question: string;
  draftAnswer: string;
  finalAnswer: string;
  createdAt: number;
}

export interface FollowUpEmailDraft {
  subject: string;
  body: string;
  mode: "check_in" | "post_interview";
}

const DAY_MS = 1000 * 60 * 60 * 24;

export function getFollowUpState(app: ApplicationRecord): {
  needsFollowUp: boolean;
  daysStale: number;
  recommendedMode: "check_in" | "post_interview";
  reason: string | null;
} {
  const daysStale = Math.floor((Date.now() - app.updatedAt) / DAY_MS);
  if (app.status === "applied" && daysStale >= 7) {
    return {
      needsFollowUp: true,
      daysStale,
      recommendedMode: "check_in",
      reason: `Applied ${daysStale}d ago`,
    };
  }
  if (app.status === "interview" && daysStale >= 3) {
    return {
      needsFollowUp: true,
      daysStale,
      recommendedMode: "post_interview",
      reason: `Interview stage ${daysStale}d`,
    };
  }
  return {
    needsFollowUp: false,
    daysStale,
    recommendedMode: app.status === "interview" ? "post_interview" : "check_in",
    reason: null,
  };
}

export function parseJobAnalysis(analysisJson: string): JobAnalysis {
  try {
    const parsed = JSON.parse(analysisJson) as Partial<JobAnalysis>;
    return {
      matchingSkills: Array.isArray(parsed.matchingSkills)
        ? parsed.matchingSkills
        : [],
      missingSkills: Array.isArray(parsed.missingSkills)
        ? parsed.missingSkills
        : [],
      keyResponsibilities: Array.isArray(parsed.keyResponsibilities)
        ? parsed.keyResponsibilities
        : [],
      tailoringAngle:
        typeof parsed.tailoringAngle === "string"
          ? parsed.tailoringAngle
          : "",
    };
  } catch {
    return {
      matchingSkills: [],
      missingSkills: [],
      keyResponsibilities: [],
      tailoringAngle: "",
    };
  }
}

export function formatRelativeDate(timestampMs: number): string {
  const diffMs = Date.now() - timestampMs;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d ago`;
  return new Date(timestampMs).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
