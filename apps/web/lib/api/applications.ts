// Web-side wire types + fetchers for the interview/application tracker.
// Source of truth: apps/etl/src/applications/applications.contract.ts. All calls
// carry the Bearer token via lib/api/client.ts and run client-side.

import { apiDelete, apiGet, apiPatch, apiPost, buildQs } from "./client";

export const APPLICATION_STATUS_VALUES = [
  "saved",
  "applied",
  "screening",
  "interviewing",
  "offer",
  "accepted",
  "rejected",
  "ghosted",
  "withdrawn",
] as const;
export const APPLICATION_ORIGIN_VALUES = ["INTERNAL", "EXTERNAL"] as const;
export const APPLICATION_CHANNEL_VALUES = ["EXTENSION", "MANUAL", "METAHUNT_FEED"] as const;
export const INTERVIEW_ROUND_TYPE_VALUES = [
  "recruiter_screen",
  "hr_case",
  "technical",
  "system_design",
  "final",
  "other",
] as const;
export const INTERVIEW_ROUND_OUTCOME_VALUES = ["pending", "passed", "failed"] as const;
export const APPLICATION_EVENT_TYPE_VALUES = [
  "STATUS_CHANGE",
  "NOTE",
  "STAGE",
  "EMAIL",
  "CALL",
  "OTHER",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUS_VALUES)[number];
export type ApplicationOrigin = (typeof APPLICATION_ORIGIN_VALUES)[number];
export type ApplicationChannel = (typeof APPLICATION_CHANNEL_VALUES)[number];
export type InterviewRoundType = (typeof INTERVIEW_ROUND_TYPE_VALUES)[number];
export type InterviewRoundOutcome = (typeof INTERVIEW_ROUND_OUTCOME_VALUES)[number];
export type ApplicationEventType = (typeof APPLICATION_EVENT_TYPE_VALUES)[number];

export interface Interviewer {
  name?: string;
  role?: string;
}

export interface Application {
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
  salaryCurrency: string | null;
  rejectionReason: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InterviewRound {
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

export interface ApplicationEvent {
  id: string;
  applicationId: string;
  type: ApplicationEventType;
  payload: Record<string, unknown> | null;
  occurredAt: string;
}

export interface ApplicationDetail extends Application {
  rounds: InterviewRound[];
  events: ApplicationEvent[];
}

export interface CreateApplicationInput {
  origin: ApplicationOrigin;
  channel?: ApplicationChannel;
  companyName: string;
  roleTitle: string;
  jobUrl?: string;
  sourceCode?: string;
  status?: ApplicationStatus;
  notes?: string;
}

export interface UpdateApplicationInput {
  companyName?: string;
  roleTitle?: string;
  jobUrl?: string;
  nextAction?: string;
  nextActionAt?: string;
  reminderAt?: string;
  recruiterName?: string;
  recruiterContact?: string;
  salaryExpectation?: number;
  salaryOffered?: number;
  salaryCurrency?: string;
  rejectionReason?: string;
  notes?: string;
}

export interface CreateRoundInput {
  type?: InterviewRoundType;
  outcome?: InterviewRoundOutcome;
  scheduledAt?: string;
  notes?: string;
}

export const applicationsApi = {
  list: (status?: ApplicationStatus) =>
    apiGet<Application[]>(`/applications${buildQs({ status })}`),
  get: (id: string) => apiGet<ApplicationDetail>(`/applications/${id}`),
  create: (body: CreateApplicationInput) => apiPost<Application>("/applications", body),
  update: (id: string, body: UpdateApplicationInput) =>
    apiPatch<Application>(`/applications/${id}`, body),
  remove: (id: string) => apiDelete<{ ok: true }>(`/applications/${id}`),
  changeStatus: (id: string, status: ApplicationStatus, note?: string) =>
    apiPost<Application>(`/applications/${id}/status`, { status, note }),
  listRounds: (id: string) => apiGet<InterviewRound[]>(`/applications/${id}/rounds`),
  addRound: (id: string, body: CreateRoundInput) =>
    apiPost<InterviewRound>(`/applications/${id}/rounds`, body),
  updateRound: (id: string, roundId: string, body: Partial<CreateRoundInput>) =>
    apiPatch<InterviewRound>(`/applications/${id}/rounds/${roundId}`, body),
  listEvents: (id: string) => apiGet<ApplicationEvent[]>(`/applications/${id}/events`),
};
