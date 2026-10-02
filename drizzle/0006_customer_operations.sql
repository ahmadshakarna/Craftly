-- In-app notifications and support are first-party data, scoped to Clerk identities.
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  booking_id uuid REFERENCES bookings(id) ON DELETE CASCADE,
  status text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);--> statement-breakpoint
CREATE INDEX notifications_user_created_idx ON notifications(user_id, created_at DESC);--> statement-breakpoint
CREATE TABLE support_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id text NOT NULL,
  booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  resolution text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);--> statement-breakpoint
CREATE INDEX support_customer_created_idx ON support_requests(customer_id, created_at DESC);--> statement-breakpoint
CREATE INDEX support_status_created_idx ON support_requests(status, created_at DESC);--> statement-breakpoint

-- Serialize submissions per customer so simultaneous requests cannot bypass the hourly limit.
CREATE FUNCTION limit_support_submissions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.customer_id, 0));
  IF (SELECT count(*) FROM support_requests WHERE customer_id=NEW.customer_id AND created_at > now() - interval '1 hour') >= 5 THEN
    RAISE EXCEPTION 'Support submission limit reached' USING ERRCODE='P0001';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER support_submission_limit BEFORE INSERT ON support_requests FOR EACH ROW EXECUTE FUNCTION limit_support_submissions();--> statement-breakpoint

-- Preserve audit behavior while adding inbox entries in the same booking transaction.
CREATE OR REPLACE FUNCTION record_booking_status() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE provider_user text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO booking_events(booking_id, status) VALUES(NEW.id, NEW.status);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO booking_events(booking_id, previous_status, status) VALUES(NEW.id, OLD.status, NEW.status);
  ELSE
    RETURN NEW;
  END IF;
  INSERT INTO notifications(user_id, booking_id, status) VALUES(NEW.customer_id, NEW.id, NEW.status);
  SELECT clerk_user_id INTO provider_user FROM service_providers WHERE id = NEW.provider_id;
  IF provider_user IS NOT NULL AND provider_user <> NEW.customer_id THEN
    INSERT INTO notifications(user_id, booking_id, status) VALUES(provider_user, NEW.id, NEW.status);
  END IF;
  RETURN NEW;
END;
$$;
