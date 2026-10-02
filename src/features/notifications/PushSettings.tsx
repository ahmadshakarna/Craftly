import { useRef, useState } from "react";
import { useAuth } from "@clerk/expo";
import { useTranslation } from "react-i18next";
import { Platform, Text, View } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Button } from "@/components/ui/Button";
import { apiFetch } from "@/lib/api-client";
/** Opt-in registration only, so permission is never requested on application launch. */
export function PushSettings() {
  const { getToken, userId } = useAuth(),
    { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar");
  const owner = useRef(userId);
  owner.current = userId;
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [token, setToken] = useState<string | null>(null);
  async function update(enabled: boolean) {
    setBusy(true);
    setError(false);
    try {
      if (!Device.isDevice) throw new Error("Physical device required");
      if (enabled && Platform.OS === "android")
        await Notifications.setNotificationChannelAsync("default", {
          name: "Craftly",
          importance: Notifications.AndroidImportance.HIGH,
        });
      let deviceToken = token;
      if (enabled) {
        const permission = await Notifications.requestPermissionsAsync();
        if (permission.status !== "granted") throw new Error("Denied");
        const projectId = Constants.expoConfig?.extra?.eas?.projectId;
        if (!projectId) throw new Error("Project required");
        deviceToken = (await Notifications.getExpoPushTokenAsync({ projectId }))
          .data;
      }
      if (!deviceToken || owner.current !== userId) return;
      const auth = await getToken();
      const r = await apiFetch("/api/push-device", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token: deviceToken, enabled }),
      });
      if (!r.ok) throw new Error("Unavailable");
      if (owner.current === userId) setToken(enabled ? deviceToken : null);
    } catch {
      if (owner.current === userId) setError(true);
    } finally {
      if (owner.current === userId) setBusy(false);
    }
  }
  if (Platform.OS === "web")
    return (
      <Text>
        {ar
          ? "إشعارات الجهاز متاحة في نسخة الهاتف."
          : "Device notifications are available in the mobile app."}
      </Text>
    );
  return (
    <View style={{ gap: 10 }}>
      <Button
        variant="secondary"
        label={
          token
            ? ar
              ? "إيقاف إشعارات هذا الجهاز"
              : "Disable device notifications"
            : ar
              ? "تفعيل إشعارات الجهاز"
              : "Enable device notifications"
        }
        loading={busy}
        onPress={() => void update(!token)}
      />
      {error && (
        <Text style={{ color: "#DC2626" }}>
          {ar
            ? "تعذر التفعيل. تحتاج نسخة هاتف موقّعة وإذن إشعارات؛ تحديثاتك تبقى داخل الحساب."
            : "Unable to enable. A signed device build and permission are required; updates remain in your inbox."}
        </Text>
      )}
    </View>
  );
}
