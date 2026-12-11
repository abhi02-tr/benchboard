import fs from "node:fs";
import path from "node:path";

const PROFILE_PATH = path.resolve(process.cwd(), "data", "profile.md");

const DEFAULT_PROFILE = `# Master Profile

Add your real background below. Every job match score, gap analysis, and drafted answer uses only the facts, metrics, and experience written here.

## Target Role & Summary
- Target Role: Full-Stack Developer
- Experience: [e.g., 4 years building TypeScript, React, and Node.js applications]
- Location / Preferences: [e.g., Remote US or Hybrid]

## Core Technical Skills
- Frontend: [e.g., TypeScript, React, Next.js, Tailwind CSS]
- Backend: [e.g., Node.js, Express, REST/GraphQL APIs]
- Databases: [e.g., PostgreSQL, SQLite, Drizzle ORM, Redis]
- Testing & Infrastructure: [e.g., Vitest, Playwright, Docker, CI/CD]

## Experience
### [Role Title] — [Company Name] ([Start Year – End Year])
- [Key project or system you owned, including measurable impact]
- [Technical improvement, reliability fix, or performance result]

## Projects
### [Project Name]
- [What you built, stack used, and outcome]

## STAR Stories (Optional Evidence Bank)
### [Topic — e.g., Production Reliability / Performance / Tight Deadline]
- Situation: [Context]
- Task: [What needed to be solved]
- Action: [Technical steps you took]
- Result: [Concrete outcome or metric]
`;

export function readMasterProfile(): string {
  const dir = path.dirname(PROFILE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(PROFILE_PATH)) {
    fs.writeFileSync(PROFILE_PATH, DEFAULT_PROFILE, "utf-8");
    return DEFAULT_PROFILE;
  }
  return fs.readFileSync(PROFILE_PATH, "utf-8");
}

export function writeMasterProfile(content: string): void {
  const dir = path.dirname(PROFILE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(PROFILE_PATH, content, "utf-8");
}
