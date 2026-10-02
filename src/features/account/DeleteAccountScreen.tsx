import { useAuth, useClerk } from "@clerk/expo";
import { useRef, useState } from "react";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { Brand } from "@/components/ui/Brand";
import { apiFetch } from "@/lib/api-client";
/** Irreversible deletion has its own confirmation. Reading this page never changes account data. */
export function DeleteAccountScreen() {
  const { getToken, userId } = useAuth();
  const { signOut } = useClerk();
  const { i18n } = useTranslation();
  const ar = i18n.language.startsWith("ar");
  const [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const owner = useRef(userId);
  owner.current = userId;
  const text = {
    textAlign: ar ? ("right" as const) : ("left" as const),
    color: "#334155",
    lineHeight: 26,
    fontSize: 16,
  };
  async function remove() {
    if (!confirmed || lock.current || !userId) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      if (owner.current !== userId || !token) return;
      const r = await apiFetch("/api/account/delete", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ confirm: true }),
      });
      if (!r.ok) {
        const message =
          r.status === 409
            ? ar
              ? "عندك خدمة بالطريق أو قيد التنفيذ. أكملها أو رتّب إغلاقها أولًا، وبعدها أعد الحذف."
              : "A service is on the way or in progress. Finish or arrange its closure before deleting."
            : ar
              ? "تعذر إكمال الحذف. أعد المحاولة من هذه الصفحة؛ ما بنعرض نجاح قبل إغلاق الحساب بالكامل."
              : "Deletion could not finish. Retry from this page; success is shown only after your account is fully closed.";
        setError(message);
        return;
      }
      await signOut();
    } catch {
      setError(
        ar
          ? "الاتصال انقطع. ارجع لهذه الصفحة لإكمال الحذف إذا حسابك لسه مفتوح."
          : "Connection lost. Return here to finish deletion if your account is still open.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFC" }}>
      <ScrollView
        contentContainerStyle={{
          padding: 24,
          gap: 22,
          width: "100%",
          maxWidth: 620,
          alignSelf: "center",
        }}
      >
        <Brand />
        <Button
          label={ar ? "رجوع" : "Back"}
          variant="secondary"
          disabled={busy}
          onPress={() => router.back()}
        />
        <Text
          style={{
            ...text,
            fontSize: 27,
            lineHeight: 38,
            fontWeight: "800",
            color: "#0F172A",
          }}
        >
          {ar ? "حذف حساب Craftly" : "Delete your Craftly account"}
        </Text>
        <Text style={text}>
          {ar
            ? "الحذف نهائي: نحذف حساب تسجيل الدخول والتقييمات وطلبات الدعم، ونزيل بيانات الاتصال والعناوين وتفاصيل السيارة والملف الشخصي من سجلاتنا. نحتفظ بسجلات الطلبات والأسعار بدون بيانات شخصية."
            : "Deletion is permanent. Your sign-in account, reviews and support requests are deleted. Contact details, addresses, vehicle details and profile information are removed. Order and price records remain without personal information."}
        </Text>
        <Text style={text}>
          {ar
            ? "تُلغى الطلبات التي لم يبدأ الانتقال لتنفيذها. لا يبدأ الحذف إذا عندك خدمة بالطريق أو سيارة قيد التنفيذ. بعد إزالة البيانات، قد تحتاج إعادة المحاولة إذا تعذر إغلاق حساب تسجيل الدخول؛ تظل البيانات محمية من الاستخدام."
            : "Requests that have not started travelling are cancelled. Deletion cannot begin while a service or vehicle job is in progress. If closing your sign-in account fails after data removal, retry here; access remains blocked."}
        </Text>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: confirmed, disabled: busy }}
          disabled={busy}
          onPress={() => setConfirmed((value) => !value)}
          style={{
            minHeight: 60,
            flexDirection: ar ? "row-reverse" : "row",
            alignItems: "center",
            gap: 14,
            backgroundColor: "white",
            padding: 16,
            borderRadius: 16,
          }}
        >
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 6,
              borderWidth: 2,
              borderColor: "#2563EB",
              backgroundColor: confirmed ? "#2563EB" : "white",
            }}
          />
          <Text style={{ ...text, flex: 1 }}>
            {ar
              ? "أفهم أن الحذف نهائي وأريد حذف حسابي وبياناتي."
              : "I understand this is permanent and want my account and personal data deleted."}
          </Text>
        </Pressable>
        <Button
          label={ar ? "حذف الحساب نهائيًا" : "Permanently delete account"}
          variant="danger"
          loading={busy}
          disabled={!confirmed}
          onPress={() => void remove()}
        />
        {error ? (
          <Text accessibilityRole="alert" style={{ ...text, color: "#B91C1C" }}>
            {error}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
