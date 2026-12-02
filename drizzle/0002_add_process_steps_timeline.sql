CREATE TABLE "process_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"phase_label" text NOT NULL,
	"week_start" integer NOT NULL,
	"week_end" integer NOT NULL,
	"icon" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "process_steps_status_check" CHECK ("process_steps"."status" IN ('draft', 'published')),
	CONSTRAINT "process_steps_sort_order_check" CHECK ("process_steps"."sort_order" >= 0),
	CONSTRAINT "process_steps_week_start_check" CHECK ("process_steps"."week_start" >= 1),
	CONSTRAINT "process_steps_week_end_check" CHECK ("process_steps"."week_end" <= 12),
	CONSTRAINT "process_steps_week_range_check" CHECK ("process_steps"."week_start" <= "process_steps"."week_end")
);
--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "process_title" text DEFAULT 'How the work gets done' NOT NULL;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "process_subtitle" text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX "process_steps_status_sort_idx" ON "process_steps" USING btree ("status","sort_order");