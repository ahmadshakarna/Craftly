import { Text } from "react-native";
import { useTranslation } from "react-i18next";
export function PushSettings() {
  const { i18n } = useTranslation();
  return (
    <Text>
      {i18n.language.startsWith("ar")
        ? "إشعارات الجهاز متاحة في نسخة الهاتف."
        : "Device notifications are available in the mobile app."}
    </Text>
  );
}
