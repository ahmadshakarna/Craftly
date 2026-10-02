import { useRef } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Platform, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import useSocialAuth from "@/hooks/useSocialAuth";

/** Web uses Apple's OAuth flow; iOS resolves the native implementation in the sibling file. */
export function AppleSignIn({
  disabled,
  onBusyChange,
}: {
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const { handleSocialAuth } = useSocialAuth();
  const lock = useRef(false);
  const { i18n } = useTranslation();
  if (Platform.OS !== "web") return null;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        if (disabled || lock.current) return;
        lock.current = true;
        onBusyChange(true);
        void handleSocialAuth("oauth_apple").finally(() => {
          lock.current = false;
          onBusyChange(false);
        });
      }}
      style={{
        minHeight: 56,
        borderRadius: 16,
        backgroundColor: "#000",
        opacity: disabled ? 0.5 : 1,
        justifyContent: "center",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
        }}
      >
        <Ionicons name="logo-apple" size={23} color="white" />
        <Text style={{ color: "white", fontWeight: "700", fontSize: 16 }}>
          {i18n.language.startsWith("ar")
            ? "المتابعة مع Apple"
            : "Continue with Apple"}
        </Text>
      </View>
    </Pressable>
  );
}
