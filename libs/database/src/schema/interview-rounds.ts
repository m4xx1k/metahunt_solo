import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  index,
  unique,
} from "drizzle-orm/pg-core";

import { applications } from "./applications";

// One row per interview stage/round of an application. Ordered by `seq` within
// its application. Optional per-round media (recordings/transcripts) is a later
// child table — nothing here depends on it.

export const interviewRoundType = pgEnum("interview_round_type", [
  "recruiter_screen",
  "hr_case",
  "technical",
  "system_design",
  "final",
  "other",
]);

export const interviewRoundOutcome = pgEnum("interview_round_outcome", [
  "pending",
  "passed",
  "failed",
]);

export const interviewRounds = pgTable(
  "interview_rounds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(), // 1,2,3… ordering within the application
    type: interviewRoundType("type").notNull().default("other"),
    outcome: interviewRoundOutcome("outcome").notNull().default("pending"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    interviewers: jsonb("interviewers").$type<Array<{ name?: string; role?: string }>>(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("interview_rounds_app_idx").on(t.applicationId, t.seq),
    unique("interview_rounds_app_seq_key").on(t.applicationId, t.seq),
  ],
);

export type InterviewRound = typeof interviewRounds.$inferSelect;
export type NewInterviewRound = typeof interviewRounds.$inferInsert;
