import { useSignInWithApple } from "@clerk/expo/apple";
import * as AppleAuthentication from "expo-apple-authentication";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, View } from "react-native";
import { reportError } from "@/lib/monitoring";

/** Native Apple token exchange is performed by Clerk; cancellation is a normal user outcome. */
export function AppleSignIn({
  disabled,
  onBusyChange,
}: {
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const { startAppleAuthenticationFlow } = useSignInWithApple();
  const { i18n } = useTranslation();
  const ar = i18n.language.startsWith("ar");
  const [available, setAvailable] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    let active = true;
    void AppleAuthentication.isAvailableAsync()
      .then((value) => {
        if (active) setAvailable(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  if (!available) return null;
  async function signIn() {
    if (disabled || lock.current) return;
    lock.current = true;
    onBusyChange(true);
    try {
      const { createdSessionId, setActive } =
        await startAppleAuthenticationFlow();
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        // Protected navigation chooses onboarding or home after the session updates.
      } else
        Alert.alert(
          ar ? "تعذر إكمال الدخول" : "Sign-in incomplete",
          ar
            ? "حسابك يحتاج خطوة تحقق إضافية."
            : "Your account needs another verification step.",
        );
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "ERR_REQUEST_CANCELED"
      )
        return;
      reportError(error, "apple_sign_in");
      Alert.alert(
        ar ? "تعذر الدخول" : "Sign-in failed",
        ar
          ? "حاول مرة أخرى بعد التحقق من الاتصال."
          : "Check your connection and try again.",
      );
    } finally {
      lock.current = false;
      onBusyChange(false);
    }
  }
  return (
    <View style={{ opacity: disabled ? 0.5 : 1 }}>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={16}
        style={{ width: "100%", height: 56 }}
        accessibilityState={{ disabled }}
        onPress={() => void signIn()}
      />
    </View>
  );
}
