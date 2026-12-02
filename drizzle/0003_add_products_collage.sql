ALTER TABLE "project_media" ADD COLUMN "show_in_products_collage" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "project_media" ADD COLUMN "products_sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "products_title" text DEFAULT 'Products we offer' NOT NULL;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "products_subtitle" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "products_cta_label" text DEFAULT 'Start a Project' NOT NULL;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "products_cta_href" text DEFAULT '#contact' NOT NULL;--> statement-breakpoint
CREATE INDEX "project_media_products_collage_idx" ON "project_media" USING btree ("show_in_products_collage","products_sort_order");--> statement-breakpoint
ALTER TABLE "project_media" ADD CONSTRAINT "project_media_products_sort_order_check" CHECK ("project_media"."products_sort_order" >= 0);--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_products_cta_href_check" CHECK ("site_settings"."products_cta_href" ~ '^(#|/|https://)');