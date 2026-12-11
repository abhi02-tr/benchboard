import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";

export const APPLICATION_STATUSES = [
  "saved",
  "applied",
  "interview",
  "offer",
  "rejected",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface JobAnalysis {
  matchingSkills: string[];
  missingSkills: Array<{
    requirement: string;
    transferableAngle: string;
  }>;
  keyResponsibilities: string[];
  tailoringAngle: string;
}

export const applications = sqliteTable("applications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyName: text("company_name").notNull(),
  roleTitle: text("role_title").notNull(),
  locationOrRemote: text("location_or_remote").notNull(),
  salaryRange: text("salary_range").notNull().default("Not specified"),
  status: text("status").$type<ApplicationStatus>().notNull().default("saved"),
  matchScore: integer("match_score").notNull(),
  rawJd: text("raw_jd").notNull(),
  analysisJson: text("analysis_json").$type<string>().notNull(),
  appliedAt: integer("applied_at"),
  updatedAt: integer("updated_at").notNull(),
});

export const applicationQas = sqliteTable("application_qas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  applicationId: integer("application_id")
    .notNull()
    .references(() => applications.id, { onDelete: "cascade" }),
  question: text("question").notNull(),
  draftAnswer: text("draft_answer").notNull(),
  finalAnswer: text("final_answer").notNull(),
  createdAt: integer("created_at").notNull(),
});

export type ApplicationRow = typeof applications.$inferSelect;
export type NewApplicationRow = typeof applications.$inferInsert;
export type ApplicationQaRow = typeof applicationQas.$inferSelect;
export type NewApplicationQaRow = typeof applicationQas.$inferInsert;
