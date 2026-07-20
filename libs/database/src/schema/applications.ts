import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

import { users } from "./users";
import { vacancies } from "./vacancies";
// Reuse the existing money enum — do NOT redeclare (drizzle would try to
// recreate the pg type). Declared in vacancies.ts.
import { currency } from "./vacancies";

// The durable, structured application record — the analytics-grade asset the
// tracker is built around. Heavy/optional media (recordings/transcripts) is a
// later, separate concern; this table stays lean and reverts with a DROP TABLE.
// See .scratch/interview-tracker-DESIGN.md (§a, Option A2).

// Coarse current-state of an application. The full ordered history lives in
// application_events; this is the denormalized "where is it now" for fast lists.
export const applicationStatus = pgEnum("application_status", [
  "saved",
  "applied",
  "screening",
  "interviewing",
  "offer",
  "accepted",
  "rejected",
  "ghosted",
  "withdrawn",
]);

// Whether the application points at a scraped vacancies row (INTERNAL) or was
// captured off-corpus with no scraped vacancy (EXTERNAL). Powers response-rate
// breakdowns by origin.
export const applicationOrigin = pgEnum("application_origin", ["INTERNAL", "EXTERNAL"]);

// How the application was captured. METAHUNT_FEED = created via the /go apply
// seam; EXTENSION = the browser extension; MANUAL = typed in by hand.
export const applicationChannel = pgEnum("application_channel", [
  "EXTENSION",
  "MANUAL",
  "METAHUNT_FEED",
]);

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    origin: applicationOrigin("origin").notNull(),
    channel: applicationChannel("channel").notNull().default("MANUAL"),

    // INTERNAL → set; EXTERNAL → null. SET NULL so a dedup/cleanup on vacancies
    // never deletes the application (mirrors vacancies.unique_vacancy_id policy).
    vacancyId: uuid("vacancy_id").references(() => vacancies.id, { onDelete: "set null" }),

    // --- snapshot (source of truth for display, both origins) --- kept on the
    // row so scraped-table churn (dedup/unlink) can never blank an application.
    companyName: text("company_name").notNull(),
    roleTitle: text("role_title").notNull(),
    jobUrl: text("job_url"),
    sourceCode: text("source_code"), // "djinni" | "dou" | free host for external

    status: applicationStatus("status").notNull().default("saved"),
    appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),

    // Daily-driver fields.
    nextAction: text("next_action"),
    nextActionAt: timestamp("next_action_at", { withTimezone: true }),
    reminderAt: timestamp("reminder_at", { withTimezone: true }),
    recruiterName: text("recruiter_name"),
    recruiterContact: text("recruiter_contact"), // email / telegram / linkedin — free text
    salaryExpectation: integer("salary_expectation"),
    salaryOffered: integer("salary_offered"),
    salaryCurrency: currency("salary_currency"), // reused enum
    rejectionReason: text("rejection_reason"),
    notes: text("notes"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("applications_user_id_idx").on(t.userId),
    index("applications_user_status_idx").on(t.userId, t.status),
    index("applications_next_action_at_idx").on(t.nextActionAt),
  ],
);

export type Application = typeof applications.$inferSelect;
export type NewApplication = typeof applications.$inferInsert;
