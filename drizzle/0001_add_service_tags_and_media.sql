CREATE TABLE "service_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"service_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	"alt_text" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "service_media_service_media_unique" UNIQUE("service_id","media_id"),
	CONSTRAINT "service_media_sort_order_check" CHECK ("service_media"."sort_order" >= 0)
);
--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "tags" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "service_media" ADD CONSTRAINT "service_media_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_media" ADD CONSTRAINT "service_media_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "service_media_service_idx" ON "service_media" USING btree ("service_id","sort_order");--> statement-breakpoint
CREATE INDEX "service_media_media_idx" ON "service_media" USING btree ("media_id");--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_tags_count_check" CHECK (cardinality("services"."tags") <= 8);