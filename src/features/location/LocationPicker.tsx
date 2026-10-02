import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import * as Location from "expo-location";
import { Button } from "@/components/ui/Button";
import type { GeoPoint } from "@/domain/location";
/** Permission is requested only after tapping; manual address remains usable after denial. */
export function LocationPicker({
  point,
  onChange,
}: {
  point: GeoPoint | null;
  onChange: (point: GeoPoint | null) => void;
}) {
  const { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function locate() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!(await Location.hasServicesEnabledAsync()))
        throw new Error("Services disabled");
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!mounted.current) return;
      if (permission.status !== "granted") throw new Error("Denied");
      // GPS may never resolve indoors. Release the interface without adopting a stale result.
      const position = await Promise.race([
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("Location timeout")),
            15000,
          );
        }),
      ]);
      if (!mounted.current) return;
      onChange({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy ?? undefined,
        source: "gps",
      });
    } catch (cause) {
      if (mounted.current)
        setError(cause instanceof Error ? cause.message : "Unavailable");
    } finally {
      if (timer) clearTimeout(timer);
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <Button
        variant="secondary"
        label={ar ? "استخدم موقعي الحالي" : "Use my current location"}
        loading={busy}
        onPress={() => void locate()}
      />
      <Text style={{ fontSize: 13, lineHeight: 22, color: "#64748B" }}>
        {point
          ? ar
            ? "تم تحديد الموقع من الجهاز. أضف الحي وأقرب علامة مميزة في العنوان لتسهيل الوصول."
            : "Device location selected. Add a neighbourhood and landmark to help the provider arrive."
          : ar
            ? "الموقع اختياري. يمكنك كتابة عنوان واضح بدون منح الإذن."
            : "Location is optional. You can provide a written address without permission."}
      </Text>
      {point && (
        <Text selectable style={{ fontSize: 12, color: "#64748B" }}>
          {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
          {point.accuracy !== undefined
            ? ` · ±${Math.round(point.accuracy)} m`
            : ""}
        </Text>
      )}
      {point && (
        <Button
          variant="secondary"
          label={ar ? "إزالة الموقع" : "Remove location"}
          onPress={() => onChange(null)}
        />
      )}
      {error && (
        <Text accessibilityRole="alert" style={{ color: "#DC2626" }}>
          {error === "Services disabled"
            ? ar
              ? "فعّل خدمة الموقع في إعدادات الجهاز ثم حاول مجددًا، أو أكمل بالعنوان النصي."
              : "Enable device location services and try again, or use a written address."
            : error === "Denied"
              ? ar
                ? "إذن الموقع غير متاح. فعّله من إعدادات التطبيق أو أكمل بالعنوان النصي."
                : "Location permission is unavailable. Enable it in app settings or use a written address."
              : ar
                ? "تعذر تحديد الموقع. جرّب بمكان مفتوح أو أكمل بالعنوان النصي."
                : "Location unavailable. Try outdoors or use a written address."}
        </Text>
      )}
    </View>
  );
}
