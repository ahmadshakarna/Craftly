-- Contact details remain private to the customer and assigned provider.
ALTER TABLE bookings ADD COLUMN contact_phone text;
--> statement-breakpoint
CREATE TABLE vehicle_jobs (
  booking_id uuid PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE,
  make_model text NOT NULL,
  plate text NOT NULL,
  problem text NOT NULL,
  return_address text NOT NULL,
  status text NOT NULL DEFAULT 'awaiting_pickup' CHECK(status IN ('awaiting_pickup','picked_up','diagnosing','quote_pending','quote_declined','repairing','returning','delivered')),
  version integer NOT NULL DEFAULT 0 CHECK(version >= 0),
  quote_agorot integer CHECK(quote_agorot >= 0 AND quote_agorot <= 100000000),
  quote_note text,
  approved_at timestamptz,
  declined_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vehicle_jobs_consent_check CHECK((status <> 'repairing' OR (approved_at IS NOT NULL AND quote_agorot IS NOT NULL)) AND (status NOT IN ('returning','delivered') OR approved_at IS NOT NULL OR declined_at IS NOT NULL)),
  CHECK(approved_at IS NULL OR declined_at IS NULL)
);
--> statement-breakpoint
CREATE TABLE vehicle_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES vehicle_jobs(booking_id) ON DELETE CASCADE,
  status text NOT NULL,
  version integer NOT NULL,
  quote_agorot integer,
  approved_at timestamptz,
  declined_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX vehicle_events_booking_idx ON vehicle_events(booking_id,created_at);
--> statement-breakpoint
-- Audit and notify both parties atomically with every vehicle transition.
CREATE FUNCTION record_vehicle_status() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE customer_user text; provider_user text;
BEGIN
  INSERT INTO vehicle_events(booking_id,status,version,quote_agorot,approved_at,declined_at)
    VALUES(NEW.booking_id,NEW.status,NEW.version,NEW.quote_agorot,NEW.approved_at,NEW.declined_at);
  SELECT b.customer_id,p.clerk_user_id INTO customer_user,provider_user
    FROM bookings b JOIN service_providers p ON p.id=b.provider_id WHERE b.id=NEW.booking_id;
  INSERT INTO notifications(user_id,booking_id,status) VALUES(customer_user,NEW.booking_id,'vehicle_' || NEW.status);
  IF provider_user IS NOT NULL AND provider_user <> customer_user THEN
    INSERT INTO notifications(user_id,booking_id,status) VALUES(provider_user,NEW.booking_id,'vehicle_' || NEW.status);
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER vehicle_status_audit AFTER INSERT OR UPDATE ON vehicle_jobs FOR EACH ROW EXECUTE FUNCTION record_vehicle_status();
--> statement-breakpoint
-- The existing generic completion action must not bypass vehicle delivery.
CREATE FUNCTION require_vehicle_delivery() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status='completed' AND EXISTS(SELECT 1 FROM vehicle_jobs WHERE booking_id=NEW.id AND status <> 'delivered') THEN
    RAISE EXCEPTION 'Return the vehicle before completing the booking' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER booking_vehicle_delivery BEFORE UPDATE OF status ON bookings FOR EACH ROW EXECUTE FUNCTION require_vehicle_delivery();
--> statement-breakpoint
-- Catalog records do not invent providers or advertise a guaranteed repair price.
INSERT INTO categories(id,name,name_en,name_ar,slug,description,description_en,description_ar,icon,sort_order)
VALUES('caaf7100-0000-4000-8000-000000000001','Vehicle care','Vehicle care','العناية بالسيارات','automotive','Care for your car, from your doorstep','Care for your car, from your doorstep','عناية بسيارتك من باب دارك','car-outline',8)
ON CONFLICT(slug) DO NOTHING;
--> statement-breakpoint
INSERT INTO services(id,category_id,name,name_en,name_ar,slug,description,description_en,description_ar,icon,sort_order)
SELECT v.id::uuid,c.id,v.en,v.en,v.ar,v.slug,v.description_en,v.description_en,v.description_ar,'car-outline',v.sort_order
FROM categories c CROSS JOIN (VALUES
 ('caaf7200-0000-4000-8000-000000000001','Pickup, repair & return','استلام السيارة وإصلاحها وإرجاعها','car-pickup-repair-return','Pickup and diagnosis, an approved repair quote, then return to your door. The appointment is for pickup; repair time depends on diagnosis.','استلام وفحص السيارة، عرض إصلاح توافق عليه، ثم إرجاعها لباب دارك. الموعد للاستلام ومدة الإصلاح حسب التشخيص.',1),
 ('caaf7200-0000-4000-8000-000000000002','Mobile car diagnosis','فحص السيارة عندك','mobile-car-diagnostics','A provider diagnoses the fault at your location. Additional work requires agreement.','مقدم الخدمة يفحص العطل عندك. أي شغل إضافي يحتاج اتفاق مسبق.',2),
 ('caaf7200-0000-4000-8000-000000000003','Battery assistance','مساعدة بطارية السيارة','car-battery-assistance','Battery testing and starting assistance. Replacement parts require agreement.','فحص البطارية والمساعدة بتشغيل السيارة. قطع الغيار حسب اتفاق مسبق.',3)
) AS v(id,en,ar,slug,description_en,description_ar,sort_order)
WHERE c.slug='automotive' ON CONFLICT(slug) DO NOTHING;
