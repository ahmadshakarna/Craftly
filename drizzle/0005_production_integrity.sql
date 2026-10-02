-- Apply on staging after a backup. Existing invalid or overlapping rows deliberately
-- fail this migration: investigate them instead of silently changing reservations.
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE categories ALTER COLUMN name_en SET DEFAULT '';--> statement-breakpoint
ALTER TABLE categories ALTER COLUMN name_ar SET DEFAULT '';--> statement-breakpoint
ALTER TABLE services ALTER COLUMN name_en SET DEFAULT '';--> statement-breakpoint
ALTER TABLE services ALTER COLUMN name_ar SET DEFAULT '';--> statement-breakpoint

-- Compatibility for existing importers: missing translations fall back to the legacy
-- label. Explicit translations are preserved; UI can use its translated catalog fallback.
CREATE FUNCTION fill_catalog_language_defaults() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.name_en := COALESCE(NULLIF(NEW.name_en, ''), NEW.name);
  NEW.name_ar := COALESCE(NULLIF(NEW.name_ar, ''), NEW.name);
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER categories_language_defaults BEFORE INSERT OR UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION fill_catalog_language_defaults();--> statement-breakpoint
CREATE TRIGGER services_language_defaults BEFORE INSERT OR UPDATE ON services
  FOR EACH ROW EXECUTE FUNCTION fill_catalog_language_defaults();--> statement-breakpoint

ALTER TABLE bookings ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('pending', 'confirmed', 'on_the_way', 'in_progress', 'completed', 'cancelled'));--> statement-breakpoint
ALTER TABLE bookings ADD CONSTRAINT bookings_price_check CHECK (price_agorot >= 0);--> statement-breakpoint
ALTER TABLE reviews ADD CONSTRAINT reviews_rating_check CHECK (rating BETWEEN 1 AND 5);--> statement-breakpoint
ALTER TABLE provider_services ADD CONSTRAINT provider_services_price_check CHECK (price_agorot >= 0);--> statement-breakpoint
ALTER TABLE provider_availability ADD CONSTRAINT provider_availability_day_check CHECK (day_of_week BETWEEN 0 AND 6);--> statement-breakpoint
ALTER TABLE provider_availability ADD CONSTRAINT provider_availability_hours_check
  CHECK (NOT is_available OR (start_time IS NOT NULL AND end_time IS NOT NULL AND start_time < end_time));--> statement-breakpoint
ALTER TABLE service_providers ADD CONSTRAINT service_providers_approval_check
  CHECK (approval_status IN ('draft', 'pending', 'approved', 'rejected'));--> statement-breakpoint

-- One-hour policy is shared with src/config/market.ts. A range constraint protects
-- shifted availability grids and concurrent INSERTs, unlike equal-start uniqueness.
ALTER TABLE bookings ADD CONSTRAINT bookings_provider_interval_exclusion
  EXCLUDE USING gist (
    provider_id WITH =,
    booking_date WITH =,
    int4range(EXTRACT(EPOCH FROM start_time)::integer, EXTRACT(EPOCH FROM start_time)::integer + 3600, '[)') WITH &&
  ) WHERE (status <> 'cancelled');--> statement-breakpoint
CREATE INDEX bookings_customer_created_idx ON bookings(customer_id, created_at DESC);--> statement-breakpoint
CREATE INDEX bookings_provider_created_idx ON bookings(provider_id, created_at DESC);--> statement-breakpoint
CREATE INDEX reviews_provider_idx ON reviews(provider_id);--> statement-breakpoint

-- Audit entries commit with the booking write, so failed/racing writes leave no event.
CREATE TABLE booking_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  previous_status text,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);--> statement-breakpoint
CREATE INDEX booking_events_booking_created_idx ON booking_events(booking_id, created_at);--> statement-breakpoint
CREATE FUNCTION record_booking_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO booking_events(booking_id, status) VALUES(NEW.id, NEW.status);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO booking_events(booking_id, previous_status, status) VALUES(NEW.id, OLD.status, NEW.status);
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER booking_status_audit AFTER INSERT OR UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION record_booking_status();
