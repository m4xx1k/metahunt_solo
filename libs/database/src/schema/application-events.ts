import { pgTable, pgEnum, uuid, text, jsonb, timestamp, index } from "drizzle-orm/pg-core";

import { applications } from "./applications";

// Append-only timeline for an application — the analytics substrate. Status
// changes, notes, scheduled/completed stages and comms all land here in order,
// so funnel + time-to-response metrics read from history, not scalar columns.
// The specifics of each event (e.g. from/to status) live in `payload` jsonb so
// the table stays stable as event kinds grow.
export const applicationEventType = pgEnum("application_event_type", [
  "STATUS_CHANGE",
  "NOTE",
  "STAGE",
  "EMAIL",
  "CALL",
  "OTHER",
]);

export const applicationEvents = pgTable(
  "application_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    type: applicationEventType("type").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("application_events_app_idx").on(t.applicationId, t.occurredAt)],
);

export type ApplicationEvent = typeof applicationEvents.$inferSelect;
export type NewApplicationEvent = typeof applicationEvents.$inferInsert;
