ALTER TABLE "statements" ADD COLUMN "moderation" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "statements" ADD COLUMN "moderation_reasons" jsonb;--> statement-breakpoint
ALTER TABLE "statements" ADD COLUMN "moderated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "themes" ADD COLUMN "moderation" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "themes" ADD COLUMN "moderation_reasons" jsonb;--> statement-breakpoint
ALTER TABLE "themes" ADD COLUMN "moderated_at" timestamp with time zone;