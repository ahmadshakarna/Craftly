-- Fill unknown catalog entries using the legacy label before enforcing NOT NULL.
UPDATE categories SET name_en = COALESCE(name_en, name), name_ar = COALESCE(name_ar, name);--> statement-breakpoint
UPDATE services SET name_en = COALESCE(name_en, name), name_ar = COALESCE(name_ar, name);--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "name_en" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "name_ar" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ALTER COLUMN "name_en" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "services" ALTER COLUMN "name_ar" SET NOT NULL;