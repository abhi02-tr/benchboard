import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { readMasterProfile } from "./profile.ts";
import type { ApplicationRow, JobAnalysis } from "../db/schema.ts";

const MODEL_NAME = "gemini-4-hydrogen";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

export const JdExtractionSchema = z.object({
  companyName: z
    .string()
    .min(1)
    .describe("Hiring company name. Use 'Unknown Company' if not stated."),
  roleTitle: z.string().min(1).describe("Exact job title from the posting."),
  locationOrRemote: z
    .string()
    .min(1)
    .describe("City/state, hybrid policy, or 'Remote'."),
  salaryRange: z
    .string()
    .min(1)
    .describe(
      "Compensation range if stated in the JD, otherwise 'Not specified'."
    ),
  matchScore: z
    .number()
    .int()
    .min(1)
    .max(100)
    .describe(
      "Realistic 1-100 alignment score comparing the JD strictly against data/profile.md."
    ),
  matchingSkills: z
    .array(z.string())
    .describe(
      "Skills, technologies, or experience explicitly evidenced in BOTH the JD and data/profile.md."
    ),
  missingSkills: z
    .array(
      z.object({
        requirement: z
          .string()
          .describe("Requirement from the JD not directly present in profile.md."),
        transferableAngle: z
          .string()
          .describe(
            "Honest transferable skill or adjacent experience from profile.md without fabricating direct experience."
          ),
      })
    )
    .describe("Gaps between JD requirements and profile.md."),
  keyResponsibilities: z
    .array(z.string())
    .max(6)
    .describe("Concise bullet summary of the core role responsibilities."),
  tailoringAngle: z
    .string()
    .describe(
      "Exactly 2 sentences explaining how to position the candidate's verified profile.md experience for this role."
    ),
});

export type JdExtractionResult = z.infer<typeof JdExtractionSchema>;

export const FollowUpEmailSchema = z.object({
  subject: z.string().min(1).describe("Concise, direct email subject line."),
  body: z
    .string()
    .min(1)
    .describe("Plain-text email body ready to copy and send."),
});

export type FollowUpEmailResult = z.infer<typeof FollowUpEmailSchema>;

const BANNED_BUZZWORDS_LIST = [
  "thrilled",
  "passionate",
  "testament",
  "delve",
  "dynamic",
  "synergy",
  "tapestry",
  "leverage",
  "excited to",
  "eager to",
  "hit the ground running",
  "rockstar",
  "ninja",
  "guru",
  "deeply committed",
];

export async function analyzeJobDescription(
  rawJd: string
): Promise<JdExtractionResult> {
  const ai = getGeminiClient();
  const profileMd = readMasterProfile();
  const jsonSchema = z.toJSONSchema(JdExtractionSchema);

  const systemInstruction = `You are a technical hiring analyst evaluating a job description against a single software engineer's master profile.

STRICT ANTI-HALLUCINATION RULES:
1. Only credit skills, frameworks, domains, years of experience, or metrics that explicitly appear in the provided Master Profile.
2. Never inflate the matchScore. A 90+ score means near-complete stack and seniority alignment. A 60-75 score means solid core overlap with some gaps. Below 50 means major stack or domain mismatch.
3. For every missing requirement, frame the transferableAngle honestly using adjacent verified experience from the Master Profile. Never claim the candidate has used a tool if it is not in the Master Profile.
4. Keep tailoringAngle to exactly 2 clear, grounded sentences with zero corporate buzzwords.`;

  const prompt = `### MASTER PROFILE (GROUND TRUTH)
${profileMd}

---

### RAW JOB DESCRIPTION
${rawJd}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseJsonSchema: jsonSchema,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const text = (response.text ?? "").trim();
  if (!text) {
    throw new Error("Gemini returned an empty analysis response.");
  }

  const parsed = JSON.parse(text);
  return JdExtractionSchema.parse(parsed);
}

export async function draftApplicationAnswer(params: {
  application: ApplicationRow;
  question: string;
  wordLimit?: number;
}): Promise<string> {
  const ai = getGeminiClient();
  const profileMd = readMasterProfile();
  let analysis: JobAnalysis | null = null;
  try {
    analysis = JSON.parse(params.application.analysisJson) as JobAnalysis;
  } catch {
    analysis = null;
  }

  const wordLimitInstruction =
    params.wordLimit && params.wordLimit > 0
      ? `Target length: strictly <= ${params.wordLimit} words.`
      : "Target length: concise, typically 90 to 160 words unless the question warrants a brief STAR story.";

  const systemInstruction = `You draft job application answers on behalf of a Full-Stack Developer.

STRICT ANTI-HALLUCINATION RULES:
1. Base EVERY technical claim, project reference, company name, timeframe, and metric strictly on the Master Profile below.
2. NEVER invent skills, tools, job titles, years of experience, or numbers not present in the Master Profile.
3. If the question asks about a skill or requirement missing from the Master Profile, do NOT pretend to have it. Acknowledge the gap briefly or pivot honestly to the closest transferable engineering work in the Master Profile.

NATURAL ENGINEERING VOICE:
1. Write in a concise, direct, first-person engineering voice ("I built...", "At LedgerFlow, I reduced...").
2. Back claims with concrete metrics from the Master Profile where relevant.
3. STRICTLY FORBIDDEN WORDS & PHRASES (never use any of these): ${BANNED_BUZZWORDS_LIST.join(", ")}.
4. Do not add greetings, sign-offs, markdown headings, or meta commentary. Output only the copy-paste ready answer text.
5. ${wordLimitInstruction}`;

  const contextBlock = analysis
    ? `Role: ${params.application.roleTitle} at ${params.application.companyName}
Tailoring Angle: ${analysis.tailoringAngle}
Matching Skills: ${analysis.matchingSkills.join(", ")}
Missing Skills / Transferable Framing: ${analysis.missingSkills
        .map((m) => `${m.requirement} -> ${m.transferableAngle}`)
        .join(" | ")}`
    : `Role: ${params.application.roleTitle} at ${params.application.companyName}`;

  const prompt = `### MASTER PROFILE (GROUND TRUTH)
${profileMd}

---

### TARGET APPLICATION CONTEXT
${contextBlock}

### RAW JOB DESCRIPTION EXCERPT
${params.application.rawJd.slice(0, 3500)}

---

### APPLICATION QUESTION
${params.question}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const draft = (response.text ?? "").trim();
  if (!draft) {
    throw new Error("Gemini returned an empty draft answer.");
  }
  return draft;
}

export async function draftFollowUpEmail(params: {
  application: ApplicationRow;
  mode: "check_in" | "post_interview";
}): Promise<FollowUpEmailResult> {
  const ai = getGeminiClient();
  const profileMd = readMasterProfile();
  const jsonSchema = z.toJSONSchema(FollowUpEmailSchema);

  let analysis: JobAnalysis | null = null;
  try {
    analysis = JSON.parse(params.application.analysisJson) as JobAnalysis;
  } catch {
    analysis = null;
  }

  const daysSinceUpdate = Math.max(
    1,
    Math.floor((Date.now() - params.application.updatedAt) / (1000 * 60 * 60 * 24))
  );

  const stageDirective =
    params.mode === "post_interview"
      ? "Write a crisp post-interview thank-you and follow-up email referencing one relevant technical strength from the Master Profile that connects to the role's responsibilities."
      : `Write a brief, polite application check-in email (applied ${daysSinceUpdate} days ago) reiterating fit with one concrete technical proof point from the Master Profile.`;

  const systemInstruction = `You write concise, natural follow-up emails for a Full-Stack Developer.

STRICT RULES:
1. Only reference projects, metrics, and skills present in the Master Profile. Never fabricate interview details or skills.
2. Use a direct, peer-to-peer engineering tone. Keep the email body under 110 words.
3. STRICTLY FORBIDDEN WORDS: ${BANNED_BUZZWORDS_LIST.join(", ")}.
4. Use placeholders like [Hiring Manager / Recruiter Name] and [Your Name] only where contact names are unknown.`;

  const prompt = `### MASTER PROFILE
${profileMd}

---

### ROLE CONTEXT
Company: ${params.application.companyName}
Role: ${params.application.roleTitle}
Current Status: ${params.application.status}
Tailoring Angle: ${analysis?.tailoringAngle ?? "N/A"}

### TASK
${stageDirective}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseJsonSchema: jsonSchema,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const text = (response.text ?? "").trim();
  if (!text) {
    throw new Error("Gemini returned an empty email response.");
  }
  return FollowUpEmailSchema.parse(JSON.parse(text));
}
