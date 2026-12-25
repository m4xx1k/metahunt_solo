ALTER TABLE "sources" ADD COLUMN "use_proxy" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- DOU sits behind Cloudflare, which blocks datacenter IPs (Railway).
UPDATE "sources" SET "use_proxy" = true WHERE "code" = 'dou';
