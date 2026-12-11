import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "./src/db/index.ts";
import {
  applications,
  applicationQas,
  APPLICATION_STATUSES,
} from "./src/db/schema.ts";
import { readMasterProfile, writeMasterProfile } from "./src/server/profile.ts";
import {
  analyzeJobDescription,
  draftApplicationAnswer,
  draftFollowUpEmail,
} from "./src/server/ai.ts";

const app = express();
app.use(express.json({ limit: "2mb" }));

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// Master profile endpoints
app.get("/api/profile", (_req, res) => {
  try {
    const content = readMasterProfile();
    res.json({ content });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to read profile.md";
    res.status(500).json({ error: message });
  }
});

app.put("/api/profile", (req, res) => {
  const schema = z.object({ content: z.string().min(1) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Profile content cannot be empty." });
    return;
  }
  try {
    writeMasterProfile(parsed.data.content);
    res.json({ content: parsed.data.content });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save profile.md";
    res.status(500).json({ error: message });
  }
});

// List applications with Q&A counts
app.get("/api/applications", (_req, res) => {
  try {
    const rows = db
      .select({
        id: applications.id,
        companyName: applications.companyName,
        roleTitle: applications.roleTitle,
        locationOrRemote: applications.locationOrRemote,
        salaryRange: applications.salaryRange,
        status: applications.status,
        matchScore: applications.matchScore,
        rawJd: applications.rawJd,
        analysisJson: applications.analysisJson,
        appliedAt: applications.appliedAt,
        updatedAt: applications.updatedAt,
        qaCount: sql<number>`(SELECT count(*) FROM application_qas WHERE application_qas.application_id = ${applications.id})`,
      })
      .from(applications)
      .orderBy(desc(applications.updatedAt))
      .all();

    res.json({ applications: rows });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load applications";
    res.status(500).json({ error: message });
  }
});

// Analyze raw JD via Gemini + save to SQLite
app.post("/api/applications/analyze", async (req, res) => {
  const schema = z.object({
    rawJd: z.string().min(40, "Please paste at least 40 characters of the job description."),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid job description input.",
    });
    return;
  }

  try {
    const extraction = await analyzeJobDescription(parsed.data.rawJd);
    const now = Date.now();
    const analysisPayload = {
      matchingSkills: extraction.matchingSkills,
      missingSkills: extraction.missingSkills,
      keyResponsibilities: extraction.keyResponsibilities,
      tailoringAngle: extraction.tailoringAngle,
    };

    const inserted = db
      .insert(applications)
      .values({
        companyName: extraction.companyName,
        roleTitle: extraction.roleTitle,
        locationOrRemote: extraction.locationOrRemote,
        salaryRange: extraction.salaryRange,
        status: "saved",
        matchScore: extraction.matchScore,
        rawJd: parsed.data.rawJd,
        analysisJson: JSON.stringify(analysisPayload),
        appliedAt: null,
        updatedAt: now,
      })
      .returning()
      .get();

    res.status(201).json({ application: inserted });
  } catch (err) {
    const raw = err instanceof Error ? err.message : "";
    const message = raw.includes("GEMINI_API_KEY")
      ? raw
      : "Could not analyze this job description right now. Please check your connection and try again.";
    res.status(502).json({ error: message });
  }
});

// Get single application + its Q&As
app.get("/api/applications/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid application ID." });
    return;
  }

  const application = db
    .select()
    .from(applications)
    .where(eq(applications.id, id))
    .get();

  if (!application) {
    res.status(404).json({ error: "Application not found." });
    return;
  }

  const qas = db
    .select()
    .from(applicationQas)
    .where(eq(applicationQas.applicationId, id))
    .orderBy(desc(applicationQas.createdAt))
    .all();

  res.json({ application, qas });
});

// Update application status or fields
app.patch("/api/applications/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid application ID." });
    return;
  }

  const existing = db
    .select()
    .from(applications)
    .where(eq(applications.id, id))
    .get();

  if (!existing) {
    res.status(404).json({ error: "Application not found." });
    return;
  }

  const schema = z.object({
    status: z.enum(APPLICATION_STATUSES).optional(),
    companyName: z.string().min(1).optional(),
    roleTitle: z.string().min(1).optional(),
    locationOrRemote: z.string().min(1).optional(),
    salaryRange: z.string().min(1).optional(),
    touchFollowUp: z.boolean().optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid update payload." });
    return;
  }

  const now = Date.now();
  const nextStatus = parsed.data.status ?? existing.status;
  const nextAppliedAt =
    nextStatus === "applied" && !existing.appliedAt
      ? now
      : existing.appliedAt;

  const updated = db
    .update(applications)
    .set({
      status: nextStatus,
      companyName: parsed.data.companyName ?? existing.companyName,
      roleTitle: parsed.data.roleTitle ?? existing.roleTitle,
      locationOrRemote:
        parsed.data.locationOrRemote ?? existing.locationOrRemote,
      salaryRange: parsed.data.salaryRange ?? existing.salaryRange,
      appliedAt: nextAppliedAt,
      updatedAt: now,
    })
    .where(eq(applications.id, id))
    .returning()
    .get();

  res.json({ application: updated });
});

// Delete application
app.delete("/api/applications/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid application ID." });
    return;
  }

  db.delete(applications).where(eq(applications.id, id)).run();
  res.json({ ok: true });
});

// Draft & store Q&A answer
app.post("/api/applications/:id/qas", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid application ID." });
    return;
  }

  const application = db
    .select()
    .from(applications)
    .where(eq(applications.id, id))
    .get();

  if (!application) {
    res.status(404).json({ error: "Application not found." });
    return;
  }

  const schema = z.object({
    question: z.string().min(3, "Please enter an application question."),
    wordLimit: z.number().int().min(20).max(1500).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid question input.",
    });
    return;
  }

  try {
    const draftAnswer = await draftApplicationAnswer({
      application,
      question: parsed.data.question,
      wordLimit: parsed.data.wordLimit,
    });

    const created = db
      .insert(applicationQas)
      .values({
        applicationId: id,
        question: parsed.data.question,
        draftAnswer,
        finalAnswer: draftAnswer,
        createdAt: Date.now(),
      })
      .returning()
      .get();

    res.status(201).json({ qa: created });
  } catch (err) {
    const raw = err instanceof Error ? err.message : "";
    const message = raw.includes("GEMINI_API_KEY")
      ? raw
      : "Could not generate a draft right now. Please try again.";
    res.status(502).json({ error: message });
  }
});

// Update edited finalAnswer
app.patch("/api/qas/:qaId", (req, res) => {
  const qaId = Number(req.params.qaId);
  if (!Number.isInteger(qaId) || qaId <= 0) {
    res.status(400).json({ error: "Invalid Q&A ID." });
    return;
  }

  const schema = z.object({
    finalAnswer: z.string().min(1, "Answer cannot be empty."),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Final answer cannot be empty." });
    return;
  }

  const updated = db
    .update(applicationQas)
    .set({ finalAnswer: parsed.data.finalAnswer })
    .where(eq(applicationQas.id, qaId))
    .returning()
    .get();

  if (!updated) {
    res.status(404).json({ error: "Q&A record not found." });
    return;
  }

  res.json({ qa: updated });
});

// Delete Q&A
app.delete("/api/qas/:qaId", (req, res) => {
  const qaId = Number(req.params.qaId);
  if (!Number.isInteger(qaId) || qaId <= 0) {
    res.status(400).json({ error: "Invalid Q&A ID." });
    return;
  }
  db.delete(applicationQas).where(eq(applicationQas.id, qaId)).run();
  res.json({ ok: true });
});

// Draft follow-up email
app.post("/api/applications/:id/follow-up", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid application ID." });
    return;
  }

  const application = db
    .select()
    .from(applications)
    .where(eq(applications.id, id))
    .get();

  if (!application) {
    res.status(404).json({ error: "Application not found." });
    return;
  }

  const schema = z.object({
    mode: z.enum(["check_in", "post_interview"]).optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  const mode =
    parsed.success && parsed.data.mode
      ? parsed.data.mode
      : application.status === "interview"
        ? "post_interview"
        : "check_in";

  try {
    const email = await draftFollowUpEmail({ application, mode });
    res.json({ ...email, mode });
  } catch (err) {
    const raw = err instanceof Error ? err.message : "";
    const message = raw.includes("GEMINI_API_KEY")
      ? raw
      : "Could not draft the follow-up email right now. Please try again.";
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`RoleBench server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
