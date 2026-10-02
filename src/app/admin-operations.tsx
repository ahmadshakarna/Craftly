import { useEffect, useState } from "react";
import { useAuth } from "@clerk/expo";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Button } from "@/components/ui/Button";
import { apiFetch } from "@/lib/api-client";
type State = {
  operations: {
    waiting: number;
    overdue: number;
    support: number;
    push_failed: number;
    applications: number;
  };
  integrations: {
    payments: boolean;
    assistant: boolean;
    pushWorker: boolean;
    appleRevocation: boolean;
  };
};
/** Administration uses real operational counts, not a fabricated launch-readiness percentage. */
export default function AdminOperations() {
  const { getToken, userId } = useAuth(),
    { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar");
  const [data, setData] = useState<State | null>(null),
    [error, setError] = useState(false),
    [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let disposed = false;
    setData(null);
    void (async () => {
      try {
        const token = await getToken();
        const r = await apiFetch("/api/admin/operations", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!r.ok) throw new Error("Forbidden");
        const value = await r.json();
        if (!disposed) {
          setData(value);
          setError(false);
        }
      } catch {
        if (!disposed) setError(true);
      }
    })();
    return () => {
      disposed = true;
    };
  }, [getToken, userId, refresh]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFC" }}>
      <ScrollView
        contentContainerStyle={{
          padding: 20,
          gap: 16,
          maxWidth: 700,
          width: "100%",
          alignSelf: "center",
        }}
      >
        <Button
          variant="secondary"
          label={ar ? "رجوع" : "Back"}
          onPress={() => router.back()}
        />
        <Text style={{ fontSize: 28, fontWeight: "800" }}>
          {ar ? "متابعة التشغيل" : "Operations"}
        </Text>
        <Button
          label={ar ? "تحديث" : "Refresh"}
          onPress={() => setRefresh((n) => n + 1)}
        />
        {error && (
          <Text>
            {ar
              ? "هذه الصفحة للإدارة فقط، أو تعذر تحميل بياناتها."
              : "Administrator access required, or data unavailable."}
          </Text>
        )}
        {data && (
          <>
            <View
              style={{
                padding: 18,
                gap: 12,
                backgroundColor: "white",
                borderRadius: 20,
              }}
            >
              <Text>
                {ar
                  ? `طلبات تنتظر أكثر من يوم: ${data.operations.waiting}`
                  : `Waiting over 24h: ${data.operations.waiting}`}
              </Text>
              <Text>
                {ar
                  ? `طلبات تجاوزت موعدها: ${data.operations.overdue}`
                  : `Overdue requests: ${data.operations.overdue}`}
              </Text>
              <Text>
                {ar
                  ? `دعم مفتوح: ${data.operations.support}`
                  : `Open support: ${data.operations.support}`}
              </Text>
              <Text>
                {ar
                  ? `طلبات مزوّدين للمراجعة: ${data.operations.applications}`
                  : `Provider applications: ${data.operations.applications}`}
              </Text>
              <Text>
                {ar
                  ? `إشعارات تحتاج مراجعة: ${data.operations.push_failed}`
                  : `Failed notifications: ${data.operations.push_failed}`}
              </Text>
            </View>
            <Text style={{ fontSize: 19, fontWeight: "700" }}>
              {ar ? "حالة إعداد التكاملات" : "Integration configuration"}
            </Text>
            {Object.entries(data.integrations).map(([key, value]) => (
              <Text key={key}>
                {key}:{" "}
                {value
                  ? ar
                    ? "معدّ للتفعيل؛ يحتاج تحقق فعلي"
                    : "Configured; live verification required"
                  : ar
                    ? "غير مفعّل"
                    : "Not enabled"}
              </Text>
            ))}
            <Button
              label={ar ? "طلبات الدعم" : "Support requests"}
              onPress={() => router.push("/admin-support")}
            />
            <Button
              variant="secondary"
              label={ar ? "مراجعة المزوّدين" : "Review providers"}
              onPress={() => router.push("/admin-providers")}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
