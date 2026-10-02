-- Private extensions live apart from historical bookings; legacy rows remain valid.
CREATE TABLE booking_locations (
 booking_id uuid PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE,
 collection jsonb NOT NULL,
 return_location jsonb,
 CONSTRAINT location_collection_check CHECK(jsonb_typeof(collection)='object' AND collection ?& ARRAY['latitude','longitude','source'] AND (collection->>'latitude')::numeric BETWEEN -90 AND 90 AND (collection->>'longitude')::numeric BETWEEN -180 AND 180)
);
--> statement-breakpoint

CREATE TABLE saved_addresses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id text NOT NULL, label text NOT NULL CHECK(length(label) BETWEEN 1 AND 40),
 address text NOT NULL CHECK(length(address) BETWEEN 5 AND 500), point jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE INDEX saved_addresses_owner ON saved_addresses(user_id);
--> statement-breakpoint

CREATE TABLE provider_work_settings (
 provider_id uuid PRIMARY KEY REFERENCES service_providers(id) ON DELETE CASCADE,
 accepting_requests boolean NOT NULL DEFAULT true,
 coverage_center jsonb, coverage_radius_km integer CHECK(coverage_radius_km BETWEEN 1 AND 100),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK((coverage_center IS NULL)=(coverage_radius_km IS NULL))
);
--> statement-breakpoint

CREATE TABLE provider_days_off (
 provider_id uuid NOT NULL REFERENCES service_providers(id) ON DELETE CASCADE,
 day date NOT NULL, PRIMARY KEY(provider_id,day)
);
--> statement-breakpoint

CREATE TABLE api_usage (
 user_id text NOT NULL, bucket text NOT NULL, window_start timestamptz NOT NULL, count integer NOT NULL DEFAULT 1 CHECK(count>0),
 PRIMARY KEY(user_id,bucket,window_start)
);
--> statement-breakpoint

CREATE TABLE push_devices (
 token text PRIMARY KEY, user_id text NOT NULL, enabled boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE INDEX push_devices_owner ON push_devices(user_id);
--> statement-breakpoint

CREATE TABLE push_outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), notification_id uuid NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
 user_id text NOT NULL, state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','sent','failed')),
 attempts integer NOT NULL DEFAULT 0, lease_until timestamptz, ticket_ids jsonb,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(notification_id)
);
--> statement-breakpoint

CREATE INDEX push_outbox_pending ON push_outbox(state,created_at);
--> statement-breakpoint

CREATE FUNCTION craftly_queue_push() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 INSERT INTO push_outbox(notification_id,user_id) VALUES(NEW.id,NEW.user_id); RETURN NEW; END $$;
--> statement-breakpoint

CREATE TRIGGER notifications_push AFTER INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION craftly_queue_push();
--> statement-breakpoint

-- Every booking write rechecks operational settings under the provider lock, closing stale availability races.
CREATE FUNCTION craftly_check_provider_work() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 PERFORM 1 FROM service_providers WHERE id=NEW.provider_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM provider_work_settings WHERE provider_id=NEW.provider_id AND accepting_requests=false) OR EXISTS(SELECT 1 FROM provider_days_off WHERE provider_id=NEW.provider_id AND day=NEW.booking_date::date) THEN
 RAISE EXCEPTION 'Provider unavailable' USING ERRCODE='23514'; END IF; RETURN NEW; END $$;
--> statement-breakpoint

CREATE TRIGGER bookings_work_guard BEFORE INSERT OR UPDATE OF provider_id,booking_date ON bookings FOR EACH ROW EXECUTE FUNCTION craftly_check_provider_work();
--> statement-breakpoint

-- Deleted identities cannot recreate new extensions through a concurrent or stale session.
CREATE FUNCTION craftly_guard_extension_owner() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id,0));
 IF EXISTS(SELECT 1 FROM account_deletions WHERE user_key=encode(sha256(convert_to(NEW.user_id,'UTF8')),'hex')) THEN RAISE EXCEPTION 'Account deleted' USING ERRCODE='23514'; END IF; RETURN NEW; END $$;
--> statement-breakpoint

CREATE TRIGGER saved_addresses_owner_guard BEFORE INSERT OR UPDATE ON saved_addresses FOR EACH ROW EXECUTE FUNCTION craftly_guard_extension_owner();
--> statement-breakpoint

CREATE TRIGGER push_devices_owner_guard BEFORE INSERT OR UPDATE ON push_devices FOR EACH ROW EXECUTE FUNCTION craftly_guard_extension_owner();
--> statement-breakpoint

CREATE TRIGGER api_usage_owner_guard BEFORE INSERT OR UPDATE ON api_usage FOR EACH ROW EXECUTE FUNCTION craftly_guard_extension_owner();
--> statement-breakpoint

-- Future bank integration ledger. No checkout is available until an audited adapter exists.
CREATE TABLE payment_intents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),booking_id uuid NOT NULL REFERENCES bookings(id),
 purpose text NOT NULL CHECK(purpose IN ('base','repair')), quote_version integer,
 amount_agorot integer NOT NULL CHECK(amount_agorot>0 AND amount_agorot<=100000000),
 currency text NOT NULL DEFAULT 'ILS' CHECK(currency='ILS'),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','processing','succeeded','failed','cancelled','partially_refunded','refunded')),
 idempotency_key uuid NOT NULL UNIQUE,external_id text UNIQUE, refunded_agorot integer NOT NULL DEFAULT 0 CHECK(refunded_agorot>=0 AND refunded_agorot<=amount_agorot),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(), CHECK((purpose='base' AND quote_version IS NULL) OR(purpose='repair' AND quote_version IS NOT NULL))
);
--> statement-breakpoint

CREATE TABLE payment_events (
 gateway_event_id text PRIMARY KEY, payment_id uuid NOT NULL REFERENCES payment_intents(id),
 event_type text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE TABLE payment_refunds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),payment_id uuid NOT NULL REFERENCES payment_intents(id),
 amount_agorot integer NOT NULL CHECK(amount_agorot>0),idempotency_key uuid NOT NULL UNIQUE,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','processing','succeeded','failed')),
 external_id text UNIQUE,created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

-- Deferred coverage check observes the coordinates inserted in the same booking transaction.
CREATE FUNCTION craftly_check_booking_coverage() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE settings provider_work_settings%ROWTYPE; loc jsonb; return_point jsonb; d double precision;
BEGIN
 IF TG_OP='UPDATE' AND (NEW.provider_id,NEW.booking_date,NEW.start_time) IS NOT DISTINCT FROM (OLD.provider_id,OLD.booking_date,OLD.start_time) THEN RETURN NEW; END IF;
 SELECT * INTO settings FROM provider_work_settings WHERE provider_id=NEW.provider_id;
 IF settings.coverage_center IS NULL THEN RETURN NEW; END IF;
 SELECT collection,return_location INTO loc,return_point FROM booking_locations WHERE booking_id=NEW.id;
 IF loc IS NULL THEN RAISE EXCEPTION 'Location required for coverage' USING ERRCODE='23514'; END IF;
 d:=6371*acos(least(1.0,greatest(-1.0,sin(radians((loc->>'latitude')::double precision))*sin(radians((settings.coverage_center->>'latitude')::double precision))+cos(radians((loc->>'latitude')::double precision))*cos(radians((settings.coverage_center->>'latitude')::double precision))*cos(radians((loc->>'longitude')::double precision-(settings.coverage_center->>'longitude')::double precision)))));
 IF d>settings.coverage_radius_km THEN RAISE EXCEPTION 'Outside provider coverage' USING ERRCODE='23514'; END IF;
 IF return_point IS NOT NULL THEN
 d:=6371*acos(least(1.0,greatest(-1.0,sin(radians((return_point->>'latitude')::double precision))*sin(radians((settings.coverage_center->>'latitude')::double precision))+cos(radians((return_point->>'latitude')::double precision))*cos(radians((settings.coverage_center->>'latitude')::double precision))*cos(radians((return_point->>'longitude')::double precision-(settings.coverage_center->>'longitude')::double precision)))));
 IF d>settings.coverage_radius_km THEN RAISE EXCEPTION 'Return outside provider coverage' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint

CREATE CONSTRAINT TRIGGER bookings_coverage_guard AFTER INSERT OR UPDATE ON bookings DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION craftly_check_booking_coverage();
--> statement-breakpoint

ALTER TABLE bookings ADD COLUMN revision integer NOT NULL DEFAULT 0;
--> statement-breakpoint

CREATE FUNCTION craftly_booking_revision() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.revision:=OLD.revision+1; RETURN NEW; END $$;
--> statement-breakpoint

CREATE TRIGGER bookings_revision BEFORE UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION craftly_booking_revision();
--> statement-breakpoint

CREATE TABLE booking_reschedules (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
 old_date text NOT NULL,old_time time NOT NULL,new_date text NOT NULL,new_time time NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE FUNCTION craftly_record_reschedule() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE provider_user text;
BEGIN
 IF (NEW.booking_date,NEW.start_time) IS DISTINCT FROM (OLD.booking_date,OLD.start_time) THEN
  INSERT INTO booking_reschedules(booking_id,old_date,old_time,new_date,new_time) VALUES(NEW.id,OLD.booking_date,OLD.start_time,NEW.booking_date,NEW.start_time);
  INSERT INTO notifications(user_id,booking_id,status) VALUES(NEW.customer_id,NEW.id,'rescheduled');
  SELECT clerk_user_id INTO provider_user FROM service_providers WHERE id=NEW.provider_id;
  IF provider_user IS NOT NULL THEN INSERT INTO notifications(user_id,booking_id,status) VALUES(provider_user,NEW.id,'rescheduled'); END IF;
 END IF; RETURN NEW;
END $$;
--> statement-breakpoint

CREATE TRIGGER bookings_reschedule_audit AFTER UPDATE OF booking_date,start_time ON bookings FOR EACH ROW EXECUTE FUNCTION craftly_record_reschedule();
--> statement-breakpoint

CREATE TABLE favorite_services (user_id text NOT NULL,service_id uuid NOT NULL REFERENCES services(id) ON DELETE CASCADE,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,service_id));
--> statement-breakpoint

CREATE TRIGGER favorites_owner_guard BEFORE INSERT OR UPDATE ON favorite_services FOR EACH ROW EXECUTE FUNCTION craftly_guard_extension_owner();
--> statement-breakpoint


