import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/expo";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, TextInput, View, Switch } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import { LocationPicker } from "@/features/location/LocationPicker";
import { normalizeDigits } from "@/domain/local-digits";
import { createDefaultSchedule, type WorkingDay } from "./application-model";
import type { GeoPoint } from "@/domain/location";
/** Small settings groups, with no changes to already accepted booking prices or dates. */
export default function ProviderWorkScreen() {
  const { getToken, userId } = useAuth(),
    { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar");
  const owner = useRef(userId);
  owner.current = userId;
  const [accepting, setAccepting] = useState(true),
    [center, setCenter] = useState<GeoPoint | null>(null),
    [radius, setRadius] = useState("10"),
    [daysOff, setDaysOff] = useState(""),
    [schedule, setSchedule] = useState<WorkingDay[]>(createDefaultSchedule()),
    [services, setServices] = useState<
      { serviceId: string; name: string; slug: string; price: string }[]
    >([]),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [saved, setSaved] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const token = await getToken();
        const r = await apiFetch("/api/provider/work-settings", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!r.ok) throw new Error("Unavailable");
        const { settings } = await r.json();
        if (cancelled) return;
        setAccepting(settings.acceptingRequests);
        setCenter(settings.coverageCenter);
        setRadius(String(settings.coverageRadiusKm ?? 10));
        setDaysOff(settings.daysOff.join("\n"));
        setServices(
          settings.services.map(
            (s: {
              serviceId: string;
              name: string;
              slug: string;
              priceAgorot: number;
            }) => ({ ...s, price: String(s.priceAgorot / 100) }),
          ),
        );
        setSchedule(
          createDefaultSchedule().map((day) => {
            const value = settings.availability.find(
              (d: WorkingDay) => d.dayOfWeek === day.dayOfWeek,
            );
            return value
              ? {
                  ...value,
                  startTime: value.startTime?.slice(0, 5) || "09:00",
                  endTime: value.endTime?.slice(0, 5) || "17:00",
                }
              : day;
          }),
        );
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getToken, userId]);
  function changeDay(index: number, patch: Partial<WorkingDay>) {
    setSchedule((s) => s.map((d, i) => (i === index ? { ...d, ...patch } : d)));
    setSaved(false);
  }
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    setSaved(false);
    try {
      const values = services.map((s) => {
        const raw = normalizeDigits(s.price).trim();
        if (!/^\d+(\.\d{1,2})?$/.test(raw)) throw new Error("Invalid price");
        return {
          serviceId: s.serviceId,
          priceAgorot: Math.round(Number(raw) * 100),
        };
      });
      const token = await getToken();
      if (owner.current !== userId) return;
      const r = await apiFetch("/api/provider/work-settings", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          acceptingRequests: accepting,
          coverageCenter: center,
          coverageRadiusKm: Number(normalizeDigits(radius)),
          daysOff: normalizeDigits(daysOff).split(/\s+/).filter(Boolean),
          services: values,
          availability: schedule,
        }),
      });
      if (!r.ok) throw new Error("Failed");
      if (owner.current === userId) setSaved(true);
    } catch {
      if (owner.current === userId) setError(true);
    } finally {
      lock.current = false;
      if (owner.current === userId) setBusy(false);
    }
  }
  const input = {
    backgroundColor: "white",
    padding: 14,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 14,
    fontSize: 16,
  };
  const dayNames = ar
    ? ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]
    : [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFC" }}>
      <ScrollView
        contentContainerStyle={{
          padding: 20,
          gap: 16,
          maxWidth: 700,
          width: "100%",
          alignSelf: "center",
          paddingBottom: 70,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Button
          variant="secondary"
          label={ar ? "رجوع لشغلي" : "Back to work"}
          onPress={() => router.back()}
        />
        <Text style={{ fontSize: 26, fontWeight: "800" }}>
          {ar ? "خدماتي وأوقات العمل" : "Services & hours"}
        </Text>
        {loading ? (
          <Text>{ar ? "جاري التحميل…" : "Loading…"}</Text>
        ) : (
          <>
            <View
              style={{
                gap: 10,
                padding: 18,
                backgroundColor: "white",
                borderRadius: 20,
              }}
            >
              <Text>{ar ? "أستقبل طلبات جديدة" : "Accept new requests"}</Text>
              <Switch value={accepting} onValueChange={setAccepting} />
              <Text>
                {ar
                  ? "إيقاف الطلبات الجديدة لا يلغي الحجوزات المقبولة."
                  : "Pausing new requests does not cancel accepted bookings."}
              </Text>
            </View>
            <Text style={{ fontSize: 20, fontWeight: "700" }}>
              {ar ? "أسعار خدماتي — شيكل" : "Service prices — ILS"}
            </Text>
            {services.map((s, index) => (
              <View key={s.serviceId} style={{ gap: 8 }}>
                <Text>
                  {i18n.t(`db.services.${s.slug}.name`, {
                    defaultValue: s.name,
                  })}
                </Text>
                <TextInput
                  accessibilityLabel={ar ? "سعر الخدمة" : "Service price"}
                  keyboardType="decimal-pad"
                  value={s.price}
                  onChangeText={(price) =>
                    setServices((v) =>
                      v.map((x, i) => (i === index ? { ...x, price } : x)),
                    )
                  }
                  style={input}
                />
              </View>
            ))}
            <Text>
              {ar
                ? "السعر الجديد ينطبق على الطلبات الجديدة فقط. إضافة خدمة جديدة تحتاج مراجعة الإدارة."
                : "New prices apply to new requests only. New services require administrator review."}
            </Text>
            <Text style={{ fontSize: 20, fontWeight: "700" }}>
              {ar ? "أيام وساعات العمل" : "Working days & hours"}
            </Text>
            {schedule.map((d, index) => (
              <View
                key={d.dayOfWeek}
                style={{
                  gap: 8,
                  padding: 14,
                  borderRadius: 16,
                  backgroundColor: "white",
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <Text>{dayNames[d.dayOfWeek]}</Text>
                  <Switch
                    value={d.isAvailable}
                    onValueChange={(isAvailable) =>
                      changeDay(index, { isAvailable })
                    }
                  />
                </View>
                {d.isAvailable && (
                  <>
                    <Text>
                      {ar
                        ? "من — إلى (مثل 09:00 و17:00)"
                        : "From — to (e.g. 09:00 and 17:00)"}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 12 }}>
                      <TextInput
                        accessibilityLabel={ar ? "بداية العمل" : "Work start"}
                        value={d.startTime}
                        onChangeText={(startTime) =>
                          changeDay(index, {
                            startTime: normalizeDigits(startTime),
                          })
                        }
                        maxLength={5}
                        style={[input, { flex: 1 }]}
                      />
                      <TextInput
                        accessibilityLabel={ar ? "نهاية العمل" : "Work end"}
                        value={d.endTime}
                        onChangeText={(endTime) =>
                          changeDay(index, {
                            endTime: normalizeDigits(endTime),
                          })
                        }
                        maxLength={5}
                        style={[input, { flex: 1 }]}
                      />
                    </View>
                    <Button
                      variant="secondary"
                      label={
                        ar
                          ? "انسخ هذه الساعات للأيام المفعلة"
                          : "Copy hours to enabled days"
                      }
                      onPress={() =>
                        setSchedule((v) =>
                          v.map((day) =>
                            day.isAvailable
                              ? {
                                  ...day,
                                  startTime: d.startTime,
                                  endTime: d.endTime,
                                }
                              : day,
                          ),
                        )
                      }
                    />
                  </>
                )}
              </View>
            ))}
            <Text style={{ fontSize: 20, fontWeight: "700" }}>
              {ar ? "إجازات" : "Days off"}
            </Text>
            <Text>
              {ar
                ? "كل تاريخ بسطر، مثل 2026-10-15. لا تلغي حجوزات سابقة."
                : "One date per line, e.g. 2026-10-15. Existing bookings remain."}
            </Text>
            <TextInput
              accessibilityLabel={ar ? "تواريخ الإجازات" : "Days off dates"}
              value={daysOff}
              onChangeText={setDaysOff}
              multiline
              style={input}
            />
            <Text style={{ fontSize: 20, fontWeight: "700" }}>
              {ar ? "منطقة الخدمة" : "Service area"}
            </Text>
            <LocationPicker point={center} onChange={setCenter} />
            {center && (
              <>
                <Text>
                  {ar
                    ? "نطاق الخدمة بالكيلومتر (1–100)"
                    : "Coverage radius in km (1–100)"}
                </Text>
                <TextInput
                  accessibilityLabel={ar ? "نطاق الخدمة" : "Coverage radius"}
                  value={radius}
                  onChangeText={setRadius}
                  keyboardType="number-pad"
                  style={input}
                />
              </>
            )}
            <Button
              label={ar ? "احفظ التعديلات" : "Save changes"}
              loading={busy}
              onPress={() => void save()}
            />
          </>
        )}
        {error && (
          <Text accessibilityRole="alert" style={{ color: "#DC2626" }}>
            {ar
              ? "تعذر الحفظ أو التحميل. راجع الأسعار والساعات والتواريخ ثم حاول مجددًا."
              : "Unable to load or save. Check prices, times and dates, then retry."}
          </Text>
        )}
        {saved && (
          <Text accessibilityRole="alert" style={{ color: "#15803D" }}>
            {ar ? "تم حفظ التعديلات." : "Changes saved."}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
