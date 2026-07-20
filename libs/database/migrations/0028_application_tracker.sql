CREATE TYPE "public"."application_channel" AS ENUM('EXTENSION', 'MANUAL', 'METAHUNT_FEED');--> statement-breakpoint
CREATE TYPE "public"."application_origin" AS ENUM('INTERNAL', 'EXTERNAL');--> statement-breakpoint
CREATE TYPE "public"."application_status" AS ENUM('saved', 'applied', 'screening', 'interviewing', 'offer', 'accepted', 'rejected', 'ghosted', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."interview_round_outcome" AS ENUM('pending', 'passed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."interview_round_type" AS ENUM('recruiter_screen', 'hr_case', 'technical', 'system_design', 'final', 'other');--> statement-breakpoint
CREATE TYPE "public"."application_event_type" AS ENUM('STATUS_CHANGE', 'NOTE', 'STAGE', 'EMAIL', 'CALL', 'OTHER');--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"origin" "application_origin" NOT NULL,
	"channel" "application_channel" DEFAULT 'MANUAL' NOT NULL,
	"vacancy_id" uuid,
	"company_name" text NOT NULL,
	"role_title" text NOT NULL,
	"job_url" text,
	"source_code" text,
	"status" "application_status" DEFAULT 'saved' NOT NULL,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL,
	"next_action" text,
	"next_action_at" timestamp with time zone,
	"reminder_at" timestamp with time zone,
	"recruiter_name" text,
	"recruiter_contact" text,
	"salary_expectation" integer,
	"salary_offered" integer,
	"salary_currency" "currency",
	"rejection_reason" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interview_rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"type" "interview_round_type" DEFAULT 'other' NOT NULL,
	"outcome" "interview_round_outcome" DEFAULT 'pending' NOT NULL,
	"scheduled_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"interviewers" jsonb,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "interview_rounds_app_seq_key" UNIQUE("application_id","seq")
);
--> statement-breakpoint
CREATE TABLE "application_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"type" "application_event_type" NOT NULL,
	"payload" jsonb,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_vacancy_id_vacancies_id_fk" FOREIGN KEY ("vacancy_id") REFERENCES "public"."vacancies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview_rounds" ADD CONSTRAINT "interview_rounds_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_events" ADD CONSTRAINT "application_events_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "applications_user_id_idx" ON "applications" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "applications_user_status_idx" ON "applications" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "applications_next_action_at_idx" ON "applications" USING btree ("next_action_at");--> statement-breakpoint
CREATE INDEX "interview_rounds_app_idx" ON "interview_rounds" USING btree ("application_id","seq");--> statement-breakpoint
CREATE INDEX "application_events_app_idx" ON "application_events" USING btree ("application_id","occurred_at");
