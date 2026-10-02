import { BookingLocation } from "@/features/location/BookingLocation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Button } from "@/components/ui/Button";
import { CatalogPhoto } from "@/components/ui/CatalogPhoto";
import { VehicleJobPanel } from "@/features/booking/VehicleJobPanel";
import { formatPrice } from "@/config/market";
import { VEHICLE_SERVICE } from "@/domain/vehicle-job";
import { theme } from "@/theme/tokens";
import {
  groupProviderJobs,
  nextProviderAction,
  type ProviderJob,
} from "./dashboard-model";
import { useProviderDashboard } from "./useProviderDashboard";
/** Work-first dashboard with progressive detail and explicit consequential confirmations. */
export default function ProviderDashboardScreen() {
  const { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar"),
    d = useProviderDashboard();
  const [tab, setTab] = useState<"work" | "history" | "settings">("work"),
    [expanded, setExpanded] = useState<string | null>(null),
    [confirm, setConfirm] = useState<{
      id: string;
      action: "reject" | "complete";
    } | null>(null);
  const groups = groupProviderJobs(d.data?.bookings ?? []),
    align = { textAlign: ar ? ("right" as const) : ("left" as const) };
  const titles = ar
    ? {
        accept: "أقبل الطلب",
        on_the_way: "أنا بالطريق",
        start: "وصلت وبدأت الشغل",
        complete: "خلصت الشغل",
      }
    : {
        accept: "Accept request",
        on_the_way: "On my way",
        start: "Arrived — start work",
        complete: "Finish work",
      };
  function card(job: ProviderJob) {
    const { booking: b, service } = job,
      vehicle = service.slug === VEHICLE_SERVICE,
      action = nextProviderAction(b.status, vehicle),
      open = expanded === b.id;
    return (
      <View key={b.id} style={styles.card}>
        <View style={{ flexDirection: ar ? "row-reverse" : "row", gap: 12 }}>
          <CatalogPhoto
            slug={service.slug}
            style={{ width: 64, height: 64, borderRadius: 16 }}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.subtitle, align]}>
              {i18n.t(`db.services.${service.slug}.name`, {
                defaultValue: service.name,
              })}
            </Text>
            <Text style={[styles.body, align]}>
              {b.bookingDate} · {b.startTime.slice(0, 5)}
            </Text>
            <Text style={[styles.subtitle, align]}>
              {formatPrice(b.priceAgorot, i18n.language)}
            </Text>
          </View>
        </View>
        <Text style={[styles.body, align]}>{b.address}</Text>
        {action && (
          <Button
            label={titles[action as keyof typeof titles]}
            disabled={!!d.busy}
            loading={d.busy === b.id}
            onPress={() =>
              action === "complete"
                ? setConfirm({ id: b.id, action })
                : void d.act(b.id, action)
            }
          />
        )}
        {b.status === "pending" && (
          <Button
            variant="secondary"
            label={ar ? "ما بقدر أستلم الطلب" : "Decline request"}
            disabled={!!d.busy}
            onPress={() => setConfirm({ id: b.id, action: "reject" })}
          />
        )}
        <Button
          variant="secondary"
          label={
            open
              ? ar
                ? "أخفي التفاصيل"
                : "Hide details"
              : ar
                ? "التفاصيل والتواصل"
                : "Details & contact"
          }
          onPress={() => setExpanded(open ? null : b.id)}
        />
        {open && (
          <>
            <BookingLocation bookingId={b.id} />
            <Text style={[styles.body, align]}>
              {b.notes || (ar ? "ما في ملاحظات إضافية" : "No additional notes")}
            </Text>
            {b.contactPhone && (
              <Button
                variant="secondary"
                label={ar ? "اتصل بالعميل" : "Call customer"}
                onPress={() => void Linking.openURL(`tel:${b.contactPhone}`)}
              />
            )}
            <Button
              variant="secondary"
              label={ar ? "افتح الاتجاهات" : "Open directions"}
              onPress={() =>
                void Linking.openURL(
                  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.address)}`,
                )
              }
            />
            {vehicle && (
              <VehicleJobPanel
                bookingId={b.id}
                bookingStatus={b.status}
                onComplete={() => setConfirm({ id: b.id, action: "complete" })}
              />
            )}
          </>
        )}
        {vehicle && b.status === "in_progress" && !open && (
          <Button
            label={ar ? "تابع استلام وفحص السيارة" : "Vehicle progress"}
            onPress={() => setExpanded(b.id)}
          />
        )}
        {confirm?.id === b.id && (
          <View style={styles.notice}>
            <Text style={[styles.body, align]}>
              {confirm.action === "reject"
                ? ar
                  ? "تأكيد رفض هذا الطلب؟"
                  : "Confirm declining this request?"
                : ar
                  ? "تأكد إن الشغل اكتمل. في السيارات يجب إتمام التسليم أولًا."
                  : "Confirm work is complete. Vehicle delivery must be completed first."}
            </Text>
            <Button
              label={ar ? "أؤكد" : "Confirm"}
              loading={d.busy === b.id}
              onPress={() => {
                const value = confirm;
                setConfirm(null);
                void d.act(value.id, value.action);
              }}
            />
            <Button
              variant="secondary"
              label={ar ? "رجوع" : "Back"}
              onPress={() => setConfirm(null)}
            />
          </View>
        )}
      </View>
    );
  }
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={d.loading}
            onRefresh={() => void d.refresh()}
          />
        }
        contentContainerStyle={styles.content}
      >
        <Button
          variant="secondary"
          label={ar ? "رجوع للتطبيق" : "Back to app"}
          onPress={() => router.back()}
        />
        <Text style={[styles.title, align]}>
          {ar ? "شغلي اليوم" : "My work today"}
        </Text>
        <Text style={[styles.body, align]}>{d.data?.provider.fullName}</Text>
        <View style={{ flexDirection: ar ? "row-reverse" : "row", gap: 8 }}>
          {(["work", "history", "settings"] as const).map((value, index) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === value }}
              onPress={() => setTab(value)}
              style={[styles.tab, tab === value && styles.selected]}
            >
              <Text
                style={{
                  color: tab === value ? "white" : theme.colors.primary,
                  fontWeight: "700",
                }}
              >
                {
                  (ar
                    ? ["شغلي", "السجل", "خدماتي"]
                    : ["Work", "History", "Services"])[index]
                }
              </Text>
            </Pressable>
          ))}
        </View>
        {(d.error || d.actionError) && (
          <View style={styles.notice}>
            <Text style={[styles.body, align]}>
              {ar
                ? "تعذر التحديث. حدّث الطلب وتأكد من حالته قبل إعادة الإجراء."
                : "Update failed. Refresh and check the request before repeating the action."}
            </Text>
            <Button
              label={ar ? "تحديث" : "Refresh"}
              onPress={() => void d.refresh()}
            />
            {!d.data && (
              <Button
                variant="secondary"
                label={ar ? "راجع طلب انضمامي" : "Review my application"}
                onPress={() => router.push("/become-provider")}
              />
            )}
          </View>
        )}
        {tab === "work" && (
          <>
            <Text style={[styles.subtitle, align]}>
              {ar ? "المواعيد القادمة والشغل الجاري" : "Upcoming & active work"}
            </Text>
            {groups.active.length ? (
              groups.active.map(card)
            ) : (
              <Text style={[styles.body, align]}>
                {ar ? "ما عندك شغل مؤكد حاليًا." : "No active bookings yet."}
              </Text>
            )}
            <Text style={[styles.subtitle, align]}>
              {ar
                ? `طلبات جديدة (${groups.incoming.length})`
                : `New requests (${groups.incoming.length})`}
            </Text>
            {groups.incoming.map(card)}
          </>
        )}
        {tab === "history" && (
          <>
            <Text style={[styles.body, align]}>
              {ar
                ? "هذا سجل الأعمال والأسعار الأساسية، وليس رصيدًا قابلًا للسحب. التحصيل الإلكتروني غير مفعّل."
                : "Work history and base prices, not a withdrawable balance. Electronic collection is not enabled."}
            </Text>
            {groups.history.map(card)}
          </>
        )}
        {tab === "settings" && (
          <>
            <Text style={[styles.body, align]}>
              {ar
                ? "عدّل خدماتك وأسعارك وأيام عملك من ملف الخدمة."
                : "Manage your services, prices and working hours."}
            </Text>
            <Button
              label={
                ar ? "إدارة خدماتي وأوقات العمل" : "Manage services & hours"
              }
              onPress={() => router.push("/provider/work")}
            />
            <Button
              variant="secondary"
              label={ar ? "أحتاج مساعدة" : "I need help"}
              onPress={() => router.push("/support")}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    padding: 20,
    paddingBottom: 60,
    gap: 18,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  title: { fontSize: 30, fontWeight: "800", color: theme.colors.text },
  subtitle: { fontSize: 19, fontWeight: "700", color: theme.colors.text },
  body: { fontSize: 16, lineHeight: 26, color: theme.colors.muted },
  card: {
    backgroundColor: "white",
    padding: 18,
    borderRadius: 24,
    gap: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  tab: {
    flex: 1,
    minHeight: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.primarySoft,
  },
  selected: { backgroundColor: theme.colors.primary },
  notice: {
    padding: 16,
    gap: 12,
    borderRadius: 16,
    backgroundColor: theme.colors.primarySoft,
  },
});
