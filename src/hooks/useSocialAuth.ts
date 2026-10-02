import { useTranslation } from "react-i18next";
import { useSSO } from "@clerk/expo";

import * as AuthSession from "expo-auth-session";

import * as WebBrowser from "expo-web-browser";

import { useEffect, useRef, useState } from "react";

import { Alert, Platform } from "react-native";

type SocialStrategy = "oauth_google" | "oauth_github" | "oauth_apple";

WebBrowser.maybeCompleteAuthSession();

const useSocialAuth = () => {
  const { i18n } = useTranslation();
  const arabic = i18n.language.startsWith("ar");
  const [loadingStrategy, setLoadingStrategy] = useState<SocialStrategy | null>(
    null,
  );

  const { startSSOFlow } = useSSO();
  const lock = useRef(false);

  // ========================================
  // WARM UP BROWSER - ANDROID
  // ========================================

  useEffect(() => {
    if (Platform.OS !== "android") {
      return;
    }

    void WebBrowser.warmUpAsync();

    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);

  // ========================================
  // SOCIAL AUTH
  // ========================================

  const handleSocialAuth = async (strategy: SocialStrategy) => {
    if (lock.current) {
      return;
    }

    lock.current = true;
    setLoadingStrategy(strategy);

    try {
      const redirectUrl = AuthSession.makeRedirectUri({
        scheme: "craftly",

        path: "sso-callback",
      });

      const { createdSessionId, setActive } = await startSSOFlow({
        strategy,
        redirectUrl,
      });

      // =====================================
      // SUCCESS
      // =====================================

      if (createdSessionId && setActive) {
        await setActive({
          session: createdSessionId,
        });

        // Protected navigation chooses onboarding or home after the session updates.

        return;
      }

      // =====================================
      // NOT COMPLETE
      // =====================================

      Alert.alert(
        arabic ? "تعذّر إكمال الدخول" : "Sign-in incomplete",
        arabic
          ? "حسابك يحتاج خطوة تحقق إضافية. جرّب طريقة أخرى أو تواصل مع الدعم."
          : "Your account needs another verification step. Try another method or contact support.",
      );
    } catch {
      Alert.alert(
        arabic ? "تعذّر الدخول" : "Error",
        arabic
          ? "تحقق من اتصالك وحاول مجددًا."
          : "Failed to sign in. Please try again.",
      );
    } finally {
      lock.current = false;
      setLoadingStrategy(null);
    }
  };

  return {
    handleSocialAuth,
    loadingStrategy,
  };
};

export default useSocialAuth;
