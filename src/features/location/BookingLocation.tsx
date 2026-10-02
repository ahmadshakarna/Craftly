import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/expo";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import type { GeoPoint } from "@/domain/location";
/** Precise coordinates use a dedicated owner-scoped endpoint, not the public provider profile. */
export function BookingLocation({ bookingId }: { bookingId: string }) {
  const { userId, getToken } = useAuth(),
    { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar");
  const owner = useRef(userId);
  owner.current = userId;
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const [point, setPoint] = useState<GeoPoint | null>(null),
    [returnPoint, setReturnPoint] = useState<GeoPoint | null>(null),
    [open, setOpen] = useState(false),
    [returning, setReturning] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setPoint(null);
    setReturnPoint(null);
    void (async () => {
      try {
        const token = await tokenRef.current();
        const r = await apiFetch(`/api/bookings/${bookingId}/location`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!r.ok) return;
        const data = await r.json();
        if (!cancelled && owner.current === userId) {
          setPoint(data.location?.collection ?? null);
          setReturnPoint(data.location?.return_location ?? null);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [bookingId, userId]);
  if (!point) return null;
  const selected = returning && returnPoint ? returnPoint : point;
  return (
    <View style={{ gap: 10 }}>
      <Button
        variant="secondary"
        label={
          open
            ? ar
              ? "أخفي إحداثيات الطلب"
              : "Hide booking coordinates"
            : ar
              ? "اعرض إحداثيات موقع الطلب"
              : "Show booking coordinates"
        }
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <Text>
            {returning
              ? ar
                ? "موقع الإرجاع"
                : "Return location"
              : ar
                ? "موقع الوصول أو الاستلام"
                : "Arrival / collection location"}
          </Text>
          <Text selectable>
            {selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}
          </Text>
          {returnPoint && (
            <Button
              variant="secondary"
              label={
                returning
                  ? ar
                    ? "موقع الاستلام"
                    : "Collection location"
                  : ar
                    ? "موقع الإرجاع"
                    : "Return location"
              }
              onPress={() => setReturning(!returning)}
            />
          )}
        </>
      )}
    </View>
  );
}
