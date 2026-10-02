import { useRef, useState } from "react";
import { useAuth } from "@clerk/expo";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { apiFetch } from "@/lib/api-client";
import { normalizeDigits } from "@/domain/local-digits";
/** Explicit confirmation requests a new appointment; the provider must accept it again. */
export function ReschedulePanel({
  id,
  status,
  revision,
  onSaved,
}: {
  id: string;
  status: string;
  revision: number;
  onSaved: () => void;
}) {
  const { getToken, userId } = useAuth(),
    { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar");
  const owner = useRef(userId);
  owner.current = userId;
  const [open, setOpen] = useState(false),
    [date, setDate] = useState(""),
    [time, setTime] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const lock = useRef(false);
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      const token = await getToken();
      if (owner.current !== userId) return;
      const r = await apiFetch(`/api/bookings/${id}/reschedule`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          date: normalizeDigits(date),
          time: normalizeDigits(time),
          revision,
        }),
      });
      if (!r.ok) throw new Error("Unavailable");
      if (owner.current === userId) {
        setOpen(false);
        onSaved();
      }
    } catch {
      if (owner.current === userId) setError(true);
    } finally {
      lock.current = false;
      if (owner.current === userId) setBusy(false);
    }
  }
  if (!["pending", "confirmed"].includes(status)) return null;
  return (
    <View style={{ gap: 10, marginTop: 16 }}>
      <Button
        variant="secondary"
        label={ar ? "طلب تغيير الموعد" : "Request a different appointment"}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <Text style={{ lineHeight: 24 }}>
            {ar
              ? "الموعد الجديد يحتاج تأكيد مقدم الخدمة. السعر الأساسي يبقى محفوظًا. اختر وقتًا ضمن أيام وساعات عمله."
              : "The new appointment needs provider confirmation. The base price stays unchanged. Choose within the provider’s working hours."}
          </Text>
          <TextInput
            accessibilityLabel={ar ? "التاريخ الجديد" : "New date"}
            placeholder="YYYY-MM-DD"
            value={date}
            onChangeText={setDate}
            maxLength={10}
            style={{ padding: 14, backgroundColor: "white", borderRadius: 14 }}
          />
          <TextInput
            accessibilityLabel={ar ? "الوقت الجديد" : "New time"}
            placeholder="HH:mm"
            value={time}
            onChangeText={setTime}
            maxLength={5}
            style={{ padding: 14, backgroundColor: "white", borderRadius: 14 }}
          />
          <Button
            label={
              ar
                ? "أؤكد طلب تغيير الموعد"
                : "Confirm appointment change request"
            }
            disabled={!date || !time}
            loading={busy}
            onPress={() => void submit()}
          />
          {error && (
            <Text style={{ color: "#DC2626" }}>
              {ar
                ? "الموعد غير متاح أو تغير الطلب. حدّث تفاصيل الحجز وراجع الوقت قبل إعادة الطلب."
                : "Time unavailable or booking changed. Refresh and check availability before retrying."}
            </Text>
          )}
        </>
      )}
    </View>
  );
}
