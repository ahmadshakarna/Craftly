import { vehicleLabels, type VehiclePhase } from "@/domain/vehicle-job";
import { useAuth } from "@clerk/expo";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { apiFetch } from "@/lib/api-client";
import { theme } from "@/theme/tokens";
import { useAuthenticatedResource } from "./useAuthenticatedResource";

type Entry = {
  id: string;
  bookingId?: string;
  customerBooking?: boolean;
  status: string;
  subject?: string;
  message?: string;
  resolution?: string;
  isRead?: boolean;
  createdAt: string;
};

/** Shared layout and request lifecycle keep inbox/support routes small and consistent. */
export function OperationsScreen({
  mode,
}: {
  mode: "notifications" | "support" | "admin";
}) {
  const { i18n } = useTranslation();
  const ar = i18n.language.startsWith("ar");
  const { getToken } = useAuth();
  const endpoint =
    mode === "notifications"
      ? "/api/notifications"
      : mode === "admin"
        ? "/api/admin/support"
        : "/api/support";
  const resource = useAuthenticatedResource<Entry>(
    endpoint,
    mode === "notifications" ? "notifications" : "requests",
  );
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [resolution, setResolution] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const labels: Record<string, string> = ar
    ? {
        rescheduled: "تم تغيير الموعد — بانتظار تأكيد مقدم الخدمة",
        pending: "بانتظار التأكيد",
        confirmed: "تم تأكيد الحجز",
        on_the_way: "مقدم الخدمة في الطريق",
        in_progress: "الخدمة قيد التنفيذ",
        completed: "اكتملت الخدمة",
        cancelled: "تم إلغاء الحجز",
        open: "قيد المراجعة",
        resolved: "تمت معالجة الطلب",
      }
    : {
        rescheduled: "Appointment changed — awaiting provider confirmation",
        pending: "Awaiting confirmation",
        confirmed: "Booking confirmed",
        on_the_way: "Provider on the way",
        in_progress: "Service in progress",
        completed: "Service completed",
        cancelled: "Booking cancelled",
        open: "Under review",
        resolved: "Resolved",
      };
  const title =
    mode === "notifications"
      ? ar
        ? "الإشعارات"
        : "Notifications"
      : mode === "admin"
        ? ar
          ? "إدارة طلبات الدعم"
          : "Manage support"
        : ar
          ? "الدعم والمساعدة"
          : "Support";
  const direction = {
    textAlign: ar ? ("right" as const) : ("left" as const),
    writingDirection: ar ? ("rtl" as const) : ("ltr" as const),
  };

  /** Lock synchronously before requesting to prevent repeated taps from duplicating writes. */
  async function submit(body?: Record<string, string>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const token = await getToken();
      if (!token) throw new Error("Sign in required");
      const response = await apiFetch(endpoint, {
        method: mode === "support" ? "POST" : "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (!response.ok) throw new Error("Request failed");
      setSubject("");
      setMessage("");
      setResolution("");
      setSelected(null);
      await resource.refresh();
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Button
          label={ar ? "رجوع" : "Back"}
          variant="secondary"
          onPress={() => router.back()}
        />
        <Text style={[styles.title, direction]}>{title}</Text>
        {mode === "support" && (
          <View style={styles.card}>
            <Text style={[styles.body, direction]}>
              {ar
                ? "صف المشكلة وسيتمكن فريق الإدارة من مراجعتها والرد داخل التطبيق."
                : "Describe the issue. Administrators can review it and respond in the app."}
            </Text>
            <TextInput
              accessibilityLabel={ar ? "عنوان الطلب" : "Subject"}
              placeholder={ar ? "عنوان الطلب" : "Subject"}
              value={subject}
              onChangeText={setSubject}
              maxLength={120}
              style={[styles.input, direction]}
            />
            <TextInput
              accessibilityLabel={ar ? "تفاصيل المشكلة" : "Issue details"}
              placeholder={
                ar
                  ? "تفاصيل المشكلة — 10 أحرف على الأقل"
                  : "Issue details — at least 10 characters"
              }
              value={message}
              onChangeText={setMessage}
              maxLength={3000}
              multiline
              style={[styles.input, { minHeight: 120 }, direction]}
            />
            <Button
              label={ar ? "إرسال الطلب" : "Send request"}
              loading={busy}
              disabled={!subject.trim() || message.trim().length < 10}
              onPress={() => void submit({ subject, message })}
            />
          </View>
        )}
        {mode === "notifications" &&
          resource.items.some((item) => !item.isRead) && (
            <Button
              label={ar ? "تحديد الكل كمقروء" : "Mark all read"}
              loading={busy}
              onPress={() => void submit()}
            />
          )}
        {(resource.error || failed) && (
          <View accessibilityRole="alert" style={styles.card}>
            <Text style={[styles.error, direction]}>
              {ar
                ? "تعذر إتمام الطلب. تحقق من الاتصال وحاول مرة أخرى."
                : "Unable to complete the request. Check your connection and try again."}
            </Text>
            <Button
              variant="secondary"
              label={ar ? "تحديث" : "Refresh"}
              onPress={() => void resource.refresh()}
            />
          </View>
        )}
        {resource.loading && <ActivityIndicator color={theme.colors.primary} />}
        {!resource.loading && !resource.error && !resource.items.length && (
          <Text style={[styles.body, direction]}>
            {ar ? "لا توجد عناصر لعرضها بعد." : "Nothing to show yet."}
          </Text>
        )}
        {resource.items.map((item) => (
          <View
            key={item.id}
            style={[styles.card, item.isRead === false && styles.unread]}
          >
            <Text style={[styles.heading, direction]}>
              {item.subject ??
                labels[item.status] ??
                (item.status.startsWith("reminder_")
                  ? ar
                    ? "تذكير: موعدك خلال ساعة"
                    : "Reminder: appointment within an hour"
                  : undefined) ??
                (item.status.startsWith("vehicle_")
                  ? vehicleLabels[item.status.slice(8) as VehiclePhase]?.[
                      ar ? "ar" : "en"
                    ]
                  : undefined) ??
                item.status}
            </Text>
            {item.subject && (
              <Text style={[styles.body, direction]}>
                {labels[item.status] ?? item.status}
              </Text>
            )}
            {item.message && (
              <Text style={[styles.body, direction]}>{item.message}</Text>
            )}
            {item.resolution && (
              <Text style={[styles.body, direction]}>
                {ar ? "رد الإدارة: " : "Response: "}
                {item.resolution}
              </Text>
            )}
            <Text style={[styles.date, direction]}>
              {new Intl.DateTimeFormat(ar ? "ar-PS" : "en-GB", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Hebron",
              }).format(new Date(item.createdAt))}
            </Text>
            {mode === "notifications" && item.bookingId && (
              <Button
                variant="secondary"
                label={ar ? "افتح الطلب" : "Open request"}
                onPress={() =>
                  item.customerBooking
                    ? router.push({
                        pathname: "/booking/details/[id]",
                        params: { id: item.bookingId! },
                      })
                    : router.push("/provider-dashboard")
                }
              />
            )}
            {mode === "admin" &&
              item.status === "open" &&
              (selected === item.id ? (
                <>
                  <TextInput
                    accessibilityLabel={ar ? "رد الإدارة" : "Resolution"}
                    placeholder={ar ? "اكتب الرد" : "Write a response"}
                    value={resolution}
                    onChangeText={setResolution}
                    maxLength={3000}
                    multiline
                    style={[styles.input, direction]}
                  />
                  <Button
                    label={ar ? "معالجة الطلب" : "Resolve request"}
                    loading={busy}
                    disabled={!resolution.trim()}
                    onPress={() => void submit({ id: item.id, resolution })}
                  />
                </>
              ) : (
                <Button
                  variant="secondary"
                  label={ar ? "الرد" : "Respond"}
                  onPress={() => {
                    setSelected(item.id);
                    setResolution("");
                  }}
                />
              ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    padding: 20,
    gap: 16,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  title: { fontSize: 28, fontWeight: "700", color: theme.colors.text },
  card: {
    padding: 20,
    gap: 12,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  unread: { borderColor: theme.colors.primary },
  heading: { fontSize: 18, fontWeight: "700", color: theme.colors.text },
  body: { fontSize: 15, lineHeight: 24, color: theme.colors.text },
  date: { fontSize: 12, color: theme.colors.muted },
  error: { color: theme.colors.danger, lineHeight: 24 },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.field,
    padding: 16,
    fontSize: 16,
    color: theme.colors.text,
    backgroundColor: theme.colors.background,
    textAlignVertical: "top",
  },
});
