import type {
  ApplicationQaRecord,
  ApplicationRecord,
  ApplicationStatus,
  FollowUpEmailDraft,
} from "./types";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Request failed (${res.status})`
    );
  }
  return data as T;
}

export const api = {
  getProfile: () => requestJson<{ content: string }>("/api/profile"),
  saveProfile: (content: string) =>
    requestJson<{ content: string }>("/api/profile", {
      method: "PUT",
      body: JSON.stringify({ content }),
    }),

  listApplications: () =>
    requestJson<{ applications: ApplicationRecord[] }>("/api/applications"),

  analyzeJd: (rawJd: string) =>
    requestJson<{ application: ApplicationRecord }>(
      "/api/applications/analyze",
      {
        method: "POST",
        body: JSON.stringify({ rawJd }),
      }
    ),

  getApplication: (id: number) =>
    requestJson<{
      application: ApplicationRecord;
      qas: ApplicationQaRecord[];
    }>(`/api/applications/${id}`),

  updateApplication: (
    id: number,
    payload: {
      status?: ApplicationStatus;
      touchFollowUp?: boolean;
    }
  ) =>
    requestJson<{ application: ApplicationRecord }>(`/api/applications/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteApplication: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/applications/${id}`, {
      method: "DELETE",
    }),

  draftQa: (id: number, payload: { question: string; wordLimit?: number }) =>
    requestJson<{ qa: ApplicationQaRecord }>(`/api/applications/${id}/qas`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateQa: (qaId: number, finalAnswer: string) =>
    requestJson<{ qa: ApplicationQaRecord }>(`/api/qas/${qaId}`, {
      method: "PATCH",
      body: JSON.stringify({ finalAnswer }),
    }),

  deleteQa: (qaId: number) =>
    requestJson<{ ok: boolean }>(`/api/qas/${qaId}`, {
      method: "DELETE",
    }),

  draftFollowUp: (id: number, mode?: "check_in" | "post_interview") =>
    requestJson<FollowUpEmailDraft>(`/api/applications/${id}/follow-up`, {
      method: "POST",
      body: JSON.stringify({ mode }),
    }),
};
