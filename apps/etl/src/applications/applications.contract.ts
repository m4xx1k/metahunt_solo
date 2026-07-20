import { schema } from "@metahunt/database";

// Enum value tuples reused from the drizzle schema so the API's validation and
// the DB can never drift. class-validator @IsIn consumes these (spread into a
// mutable array); the union types below type the wire shapes.
export const APPLICATION_STATUS_VALUES = schema.applicationStatus.enumValues;
export const APPLICATION_ORIGIN_VALUES = schema.applicationOrigin.enumValues;
export const APPLICATION_CHANNEL_VALUES = schema.applicationChannel.enumValues;
export const INTERVIEW_ROUND_TYPE_VALUES = schema.interviewRoundType.enumValues;
export const INTERVIEW_ROUND_OUTCOME_VALUES = schema.interviewRoundOutcome.enumValues;
export const APPLICATION_EVENT_TYPE_VALUES = schema.applicationEventType.enumValues;
export const CURRENCY_VALUES = schema.currency.enumValues;

export type ApplicationStatus = (typeof APPLICATION_STATUS_VALUES)[number];
export type ApplicationOrigin = (typeof APPLICATION_ORIGIN_VALUES)[number];
export type ApplicationChannel = (typeof APPLICATION_CHANNEL_VALUES)[number];
export type InterviewRoundType = (typeof INTERVIEW_ROUND_TYPE_VALUES)[number];
export type InterviewRoundOutcome = (typeof INTERVIEW_ROUND_OUTCOME_VALUES)[number];
export type ApplicationEventType = (typeof APPLICATION_EVENT_TYPE_VALUES)[number];
export type Currency = (typeof CURRENCY_VALUES)[number];

export interface Interviewer {
  name?: string;
  role?: string;
}

// Full application record for the wire. Dates are ISO strings (matching the
// rest of the /me surface); the client never sees Date objects or the user id.
export interface ApplicationView {
  id: string;
  origin: ApplicationOrigin;
  channel: ApplicationChannel;
  vacancyId: string | null;
  companyName: string;
  roleTitle: string;
  jobUrl: string | null;
  sourceCode: string | null;
  status: ApplicationStatus;
  appliedAt: string;
  nextAction: string | null;
  nextActionAt: string | null;
  reminderAt: string | null;
  recruiterName: string | null;
  recruiterContact: string | null;
  salaryExpectation: number | null;
  salaryOffered: number | null;
  salaryCurrency: Currency | null;
  rejectionReason: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InterviewRoundView {
  id: string;
  applicationId: string;
  seq: number;
  type: InterviewRoundType;
  outcome: InterviewRoundOutcome;
  scheduledAt: string | null;
  completedAt: string | null;
  interviewers: Interviewer[] | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationEventView {
  id: string;
  applicationId: string;
  type: ApplicationEventType;
  payload: Record<string, unknown> | null;
  occurredAt: string;
}

// Detail view = the record plus its ordered rounds and event timeline.
export interface ApplicationDetail extends ApplicationView {
  rounds: InterviewRoundView[];
  events: ApplicationEventView[];
}
