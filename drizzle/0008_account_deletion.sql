-- Keep a one-way deletion fingerprint to reject still-valid, stale session tokens.
CREATE TABLE account_deletions (
  user_key text PRIMARY KEY CHECK(length(user_key)=64),
  anonymous_id text NOT NULL,
  status text NOT NULL DEFAULT 'prepared' CHECK(status IN ('prepared','complete')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
--> statement-breakpoint
-- Serialize new personal records against deletion, including bookings assigned to a deleting provider.
CREATE FUNCTION guard_deleted_customer() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE provider_user text; lock_key bigint;
BEGIN
  IF TG_TABLE_NAME='bookings' THEN
    SELECT clerk_user_id INTO provider_user FROM service_providers WHERE id=NEW.provider_id;
  END IF;
  FOR lock_key IN SELECT DISTINCT hashtextextended(value,0) FROM unnest(ARRAY[NEW.customer_id,provider_user]) AS value WHERE value IS NOT NULL ORDER BY 1 LOOP
    PERFORM pg_advisory_xact_lock(lock_key);
  END LOOP;
  IF TG_TABLE_NAME='bookings' THEN
    IF NOT EXISTS(SELECT 1 FROM service_providers WHERE id=NEW.provider_id AND is_active) THEN
      RAISE EXCEPTION 'Provider no longer available' USING ERRCODE='23514';
    END IF;
  END IF;
  IF EXISTS(SELECT 1 FROM account_deletions WHERE user_key=encode(sha256(convert_to(NEW.customer_id,'UTF8')),'hex') OR (provider_user IS NOT NULL AND user_key=encode(sha256(convert_to(provider_user,'UTF8')),'hex'))) THEN
    RAISE EXCEPTION 'Account deletion in progress' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER bookings_deleted_account BEFORE INSERT ON bookings FOR EACH ROW EXECUTE FUNCTION guard_deleted_customer();
--> statement-breakpoint
CREATE TRIGGER reviews_deleted_account BEFORE INSERT ON reviews FOR EACH ROW EXECUTE FUNCTION guard_deleted_customer();
--> statement-breakpoint
CREATE TRIGGER support_deleted_account BEFORE INSERT ON support_requests FOR EACH ROW EXECUTE FUNCTION guard_deleted_customer();
--> statement-breakpoint
CREATE FUNCTION guard_deleted_provider() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.clerk_user_id IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.clerk_user_id,0));
    IF EXISTS(SELECT 1 FROM account_deletions WHERE user_key=encode(sha256(convert_to(NEW.clerk_user_id,'UTF8')),'hex')) THEN
      RAISE EXCEPTION 'Account deletion in progress' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER providers_deleted_account BEFORE INSERT OR UPDATE OF clerk_user_id ON service_providers FOR EACH ROW EXECUTE FUNCTION guard_deleted_provider();
