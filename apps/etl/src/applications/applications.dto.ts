import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

import {
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from "class-validator";

import {
  APPLICATION_CHANNEL_VALUES,
  APPLICATION_EVENT_TYPE_VALUES,
  APPLICATION_ORIGIN_VALUES,
  APPLICATION_STATUS_VALUES,
  CURRENCY_VALUES,
  INTERVIEW_ROUND_OUTCOME_VALUES,
  INTERVIEW_ROUND_TYPE_VALUES,
  type ApplicationChannel,
  type ApplicationEventType,
  type ApplicationOrigin,
  type ApplicationStatus,
  type Currency,
  type Interviewer,
  type InterviewRoundOutcome,
  type InterviewRoundType,
} from "./applications.contract";

export const APPLICATION_EVENT_EXAMPLE = {
  id: "4f3d8f21-9d6d-4f4f-a693-7a4c8bb1f38d",
  applicationId: "6ffa04d7-7404-4fee-8928-299c2b73061e",
  type: "STATUS_CHANGE",
  payload: { from: "saved", to: "applied", note: "Applied via company site" },
  occurredAt: "2026-07-17T20:52:29.638Z",
};

export const INTERVIEW_ROUND_EXAMPLE = {
  id: "ae2dd30a-f51b-4aad-ba46-018541b5c991",
  applicationId: "6ffa04d7-7404-4fee-8928-299c2b73061e",
  seq: 1,
  type: "recruiter_screen",
  outcome: "pending",
  scheduledAt: "2026-07-20T13:00:00.000Z",
  completedAt: null,
  interviewers: [{ name: "Anna", role: "Recruiter" }],
  notes: "First intro call.",
  createdAt: "2026-07-17T20:52:29.654Z",
  updatedAt: "2026-07-17T20:52:29.654Z",
};

export const APPLICATION_EXAMPLE = {
  id: "6ffa04d7-7404-4fee-8928-299c2b73061e",
  origin: "EXTERNAL",
  channel: "MANUAL",
  vacancyId: null,
  companyName: "Swagger Test Co",
  roleTitle: "Backend Engineer",
  jobUrl: "https://example.com/jobs/backend",
  sourceCode: "manual",
  status: "applied",
  appliedAt: "2026-07-17T20:52:29.612Z",
  nextAction: "Follow up with recruiter",
  nextActionAt: "2026-07-22T09:00:00.000Z",
  reminderAt: "2026-07-22T08:30:00.000Z",
  recruiterName: "Anna",
  recruiterContact: "anna@example.com",
  salaryExpectation: 5000,
  salaryOffered: null,
  salaryCurrency: "USD",
  rejectionReason: null,
  notes: "Manual tracker entry.",
  createdAt: "2026-07-17T20:52:29.612Z",
  updatedAt: "2026-07-17T20:52:29.638Z",
};

export const APPLICATION_DETAIL_EXAMPLE = {
  ...APPLICATION_EXAMPLE,
  rounds: [INTERVIEW_ROUND_EXAMPLE],
  events: [APPLICATION_EVENT_EXAMPLE],
};

export class InterviewerDto {
  @ApiPropertyOptional({ description: "Interviewer name if known.", example: "Anna" })
  name?: string;

  @ApiPropertyOptional({
    description: "Interviewer role/title if known.",
    example: "Engineering Manager",
  })
  role?: string;
}

export class ApplicationEventResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ format: "uuid" })
  applicationId!: string;

  @ApiProperty({ enum: APPLICATION_EVENT_TYPE_VALUES })
  type!: ApplicationEventType;

  @ApiProperty({
    nullable: true,
    type: "object",
    additionalProperties: true,
    description:
      "Event-specific metadata. STATUS_CHANGE stores from/to/note; STAGE stores round metadata.",
  })
  payload!: Record<string, unknown> | null;

  @ApiProperty({ format: "date-time" })
  occurredAt!: string;
}

export class InterviewRoundResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ format: "uuid" })
  applicationId!: string;

  @ApiProperty({ description: "Round order inside the application pipeline.", example: 1 })
  seq!: number;

  @ApiProperty({ enum: INTERVIEW_ROUND_TYPE_VALUES })
  type!: InterviewRoundType;

  @ApiProperty({ enum: INTERVIEW_ROUND_OUTCOME_VALUES })
  outcome!: InterviewRoundOutcome;

  @ApiProperty({ nullable: true, format: "date-time" })
  scheduledAt!: string | null;

  @ApiProperty({ nullable: true, format: "date-time" })
  completedAt!: string | null;

  @ApiProperty({ nullable: true, type: [InterviewerDto] })
  interviewers!: InterviewerDto[] | null;

  @ApiProperty({ nullable: true })
  notes!: string | null;

  @ApiProperty({ format: "date-time" })
  createdAt!: string;

  @ApiProperty({ format: "date-time" })
  updatedAt!: string;
}

export class ApplicationResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({
    enum: APPLICATION_ORIGIN_VALUES,
    description:
      "INTERNAL means the application came from a Metahunt vacancy. EXTERNAL means it was added manually or from outside Metahunt.",
  })
  origin!: ApplicationOrigin;

  @ApiProperty({
    enum: APPLICATION_CHANNEL_VALUES,
    description: "How the application entered the tracker.",
  })
  channel!: ApplicationChannel;

  @ApiProperty({
    nullable: true,
    format: "uuid",
    description: "Metahunt vacancy id when origin is INTERNAL.",
  })
  vacancyId!: string | null;

  @ApiProperty({ example: "Acme AI" })
  companyName!: string;

  @ApiProperty({ example: "Senior Full Stack Engineer" })
  roleTitle!: string;

  @ApiProperty({ nullable: true, example: "https://example.com/jobs/123" })
  jobUrl!: string | null;

  @ApiProperty({
    nullable: true,
    description: "Free-form source label, e.g. linkedin, djinni, referral.",
  })
  sourceCode!: string | null;

  @ApiProperty({ enum: APPLICATION_STATUS_VALUES })
  status!: ApplicationStatus;

  @ApiProperty({
    format: "date-time",
    description: "When the application entered the tracker or was applied.",
  })
  appliedAt!: string;

  @ApiProperty({ nullable: true, example: "Follow up with recruiter" })
  nextAction!: string | null;

  @ApiProperty({
    nullable: true,
    format: "date-time",
    description: "When the next action should happen.",
  })
  nextActionAt!: string | null;

  @ApiProperty({
    nullable: true,
    format: "date-time",
    description: "When Metahunt should remind the user. Scheduler is not implemented yet.",
  })
  reminderAt!: string | null;

  @ApiProperty({ nullable: true })
  recruiterName!: string | null;

  @ApiProperty({ nullable: true, description: "Email, Telegram, LinkedIn, or any contact note." })
  recruiterContact!: string | null;

  @ApiProperty({
    nullable: true,
    description: "Expected monthly compensation in salaryCurrency minor-free units.",
  })
  salaryExpectation!: number | null;

  @ApiProperty({
    nullable: true,
    description: "Offered monthly compensation in salaryCurrency minor-free units.",
  })
  salaryOffered!: number | null;

  @ApiProperty({ nullable: true, enum: CURRENCY_VALUES })
  salaryCurrency!: Currency | null;

  @ApiProperty({ nullable: true })
  rejectionReason!: string | null;

  @ApiProperty({ nullable: true })
  notes!: string | null;

  @ApiProperty({ format: "date-time" })
  createdAt!: string;

  @ApiProperty({ format: "date-time" })
  updatedAt!: string;
}

export class ApplicationDetailResponseDto extends ApplicationResponseDto {
  @ApiProperty({ type: [InterviewRoundResponseDto] })
  rounds!: InterviewRoundResponseDto[];

  @ApiProperty({ type: [ApplicationEventResponseDto] })
  events!: ApplicationEventResponseDto[];
}

export class ListApplicationsQueryDto {
  @ApiPropertyOptional({
    enum: APPLICATION_STATUS_VALUES,
    description: "Filter by one pipeline status. Omit to return all applications.",
  })
  @IsOptional()
  @IsIn([...APPLICATION_STATUS_VALUES])
  status?: ApplicationStatus;
}

// Create an application. origin + the display snapshot (companyName, roleTitle)
// are the only required fields; everything else defaults or is optional.
export class CreateApplicationDto {
  @ApiProperty({
    enum: APPLICATION_ORIGIN_VALUES,
    description:
      "Use INTERNAL for a Metahunt vacancy and EXTERNAL for jobs added from outside Metahunt.",
  })
  @IsIn([...APPLICATION_ORIGIN_VALUES])
  origin!: ApplicationOrigin;

  @ApiPropertyOptional({
    enum: APPLICATION_CHANNEL_VALUES,
    description: "Defaults to MANUAL. Use METAHUNT_FEED when created from a Metahunt vacancy.",
  })
  @IsOptional()
  @IsIn([...APPLICATION_CHANNEL_VALUES])
  channel?: ApplicationChannel;

  @ApiPropertyOptional({
    format: "uuid",
    description:
      "Required later for deep Metahunt vacancy linking; optional for manual tracker entries.",
  })
  @IsOptional()
  @IsUUID()
  vacancyId?: string;

  @ApiProperty({ example: "Acme AI" })
  @IsString()
  @MaxLength(500)
  companyName!: string;

  @ApiProperty({ example: "Senior Full Stack Engineer" })
  @IsString()
  @MaxLength(500)
  roleTitle!: string;

  @ApiPropertyOptional({ example: "https://example.com/jobs/123" })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  jobUrl?: string;

  @ApiPropertyOptional({
    example: "linkedin",
    description: "Human/source label: linkedin, djinni, referral, company-site, etc.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  sourceCode?: string;

  @ApiPropertyOptional({ enum: APPLICATION_STATUS_VALUES, description: "Defaults to saved." })
  @IsOptional()
  @IsIn([...APPLICATION_STATUS_VALUES])
  status?: ApplicationStatus;

  @ApiPropertyOptional({ format: "date-time" })
  @IsOptional()
  @IsISO8601()
  appliedAt?: string;

  @ApiPropertyOptional({
    example: "Follow up with recruiter",
    description: "Short next action visible in the tracker.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  nextAction?: string;

  @ApiPropertyOptional({ format: "date-time", description: "When the next action should happen." })
  @IsOptional()
  @IsISO8601()
  nextActionAt?: string;

  @ApiPropertyOptional({
    format: "date-time",
    description: "Reminder timestamp. Reminder delivery is not implemented yet.",
  })
  @IsOptional()
  @IsISO8601()
  reminderAt?: string;

  @ApiPropertyOptional({ description: "Recruiter or hiring manager name." })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  recruiterName?: string;

  @ApiPropertyOptional({ description: "Email, Telegram, LinkedIn, or any contact note." })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  recruiterContact?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  salaryExpectation?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  salaryOffered?: number;

  @ApiPropertyOptional({
    enum: CURRENCY_VALUES,
    description: "Currency for salaryExpectation and salaryOffered.",
  })
  @IsOptional()
  @IsIn([...CURRENCY_VALUES])
  salaryCurrency?: Currency;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  rejectionReason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  notes?: string;
}

// Patch an application. Every field optional. Status is deliberately absent —
// status changes go through POST /:id/status so each one writes a timeline event.
export class UpdateApplicationDto {
  @ApiPropertyOptional({
    enum: APPLICATION_CHANNEL_VALUES,
    description: "How the application entered the tracker.",
  })
  @IsOptional()
  @IsIn([...APPLICATION_CHANNEL_VALUES])
  channel?: ApplicationChannel;

  @ApiPropertyOptional({ format: "uuid", description: "Metahunt vacancy id when linked." })
  @IsOptional()
  @IsUUID()
  vacancyId?: string;

  @ApiPropertyOptional({
    description: "Human/source label: linkedin, djinni, referral, company-site, etc.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  companyName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  roleTitle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  jobUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  sourceCode?: string;

  @ApiPropertyOptional({ format: "date-time" })
  @IsOptional()
  @IsISO8601()
  appliedAt?: string;

  @ApiPropertyOptional({ description: "Short next action visible in the tracker." })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  nextAction?: string;

  @ApiPropertyOptional({ format: "date-time", description: "When the next action should happen." })
  @IsOptional()
  @IsISO8601()
  nextActionAt?: string;

  @ApiPropertyOptional({
    format: "date-time",
    description: "Reminder timestamp. Reminder delivery is not implemented yet.",
  })
  @IsOptional()
  @IsISO8601()
  reminderAt?: string;

  @ApiPropertyOptional({ description: "Recruiter or hiring manager name." })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  recruiterName?: string;

  @ApiPropertyOptional({ description: "Email, Telegram, LinkedIn, or any contact note." })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  recruiterContact?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  salaryExpectation?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  salaryOffered?: number;

  @ApiPropertyOptional({
    enum: CURRENCY_VALUES,
    description: "Currency for salaryExpectation and salaryOffered.",
  })
  @IsOptional()
  @IsIn([...CURRENCY_VALUES])
  salaryCurrency?: Currency;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  rejectionReason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  notes?: string;
}

export class ChangeStatusDto {
  @ApiProperty({ enum: APPLICATION_STATUS_VALUES, description: "New pipeline status." })
  @IsIn([...APPLICATION_STATUS_VALUES])
  status!: ApplicationStatus;

  @ApiPropertyOptional({ description: "Optional note stored on the status-change timeline event." })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class CreateRoundDto {
  @ApiPropertyOptional({ description: "Omit to append after the current last round." })
  @IsOptional()
  @IsInt()
  seq?: number; // omitted → service assigns max(seq)+1

  @ApiPropertyOptional({ enum: INTERVIEW_ROUND_TYPE_VALUES, description: "Defaults to other." })
  @IsOptional()
  @IsIn([...INTERVIEW_ROUND_TYPE_VALUES])
  type?: InterviewRoundType;

  @ApiPropertyOptional({
    enum: INTERVIEW_ROUND_OUTCOME_VALUES,
    description: "Defaults to pending.",
  })
  @IsOptional()
  @IsIn([...INTERVIEW_ROUND_OUTCOME_VALUES])
  outcome?: InterviewRoundOutcome;

  @ApiPropertyOptional({ format: "date-time" })
  @IsOptional()
  @IsISO8601()
  scheduledAt?: string;

  @ApiPropertyOptional({ format: "date-time" })
  @IsOptional()
  @IsISO8601()
  completedAt?: string;

  @ApiPropertyOptional({ type: [InterviewerDto] })
  @IsOptional()
  @IsArray()
  interviewers?: Interviewer[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  notes?: string;
}

export class UpdateRoundDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  seq?: number;

  @ApiPropertyOptional({ enum: INTERVIEW_ROUND_TYPE_VALUES })
  @IsOptional()
  @IsIn([...INTERVIEW_ROUND_TYPE_VALUES])
  type?: InterviewRoundType;

  @ApiPropertyOptional({ enum: INTERVIEW_ROUND_OUTCOME_VALUES })
  @IsOptional()
  @IsIn([...INTERVIEW_ROUND_OUTCOME_VALUES])
  outcome?: InterviewRoundOutcome;

  @ApiPropertyOptional({ format: "date-time" })
  @IsOptional()
  @IsISO8601()
  scheduledAt?: string;

  @ApiPropertyOptional({ format: "date-time" })
  @IsOptional()
  @IsISO8601()
  completedAt?: string;

  @ApiPropertyOptional({ type: [InterviewerDto] })
  @IsOptional()
  @IsArray()
  interviewers?: Interviewer[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  notes?: string;
}

export class CreateEventDto {
  @ApiProperty({
    enum: APPLICATION_EVENT_TYPE_VALUES,
    description:
      "Use NOTE for user-written tracker notes; other types can mirror external activity.",
  })
  @IsIn([...APPLICATION_EVENT_TYPE_VALUES])
  type!: ApplicationEventType;

  @ApiPropertyOptional({
    type: "object",
    additionalProperties: true,
    description: "Free-form event metadata.",
  })
  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;

  @ApiPropertyOptional({ format: "date-time" })
  @IsOptional()
  @IsISO8601()
  occurredAt?: string;
}
