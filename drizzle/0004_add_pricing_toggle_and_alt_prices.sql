ALTER TABLE "pricing_plans" ADD COLUMN "caption_text" text;--> statement-breakpoint
ALTER TABLE "pricing_plans" ADD COLUMN "price_amount" double precision;--> statement-breakpoint
ALTER TABLE "pricing_plans" ADD COLUMN "alt_price_text" text;--> statement-breakpoint
ALTER TABLE "pricing_plans" ADD COLUMN "alt_period_text" text;--> statement-breakpoint
ALTER TABLE "pricing_plans" ADD COLUMN "alt_caption_text" text;--> statement-breakpoint
ALTER TABLE "pricing_plans" ADD COLUMN "alt_price_amount" double precision;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "pricing_option_primary_label" text;--> statement-breakpoint
ALTER TABLE "site_settings" ADD COLUMN "pricing_option_alt_label" text;--> statement-breakpoint
ALTER TABLE "pricing_plans" ADD CONSTRAINT "pricing_plans_price_amount_check" CHECK ("pricing_plans"."price_amount" IS NULL OR "pricing_plans"."price_amount" >= 0);--> statement-breakpoint
ALTER TABLE "pricing_plans" ADD CONSTRAINT "pricing_plans_alt_price_amount_check" CHECK ("pricing_plans"."alt_price_amount" IS NULL OR "pricing_plans"."alt_price_amount" >= 0);