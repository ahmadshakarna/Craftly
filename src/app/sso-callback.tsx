import { useAccount } from "@/features/onboarding/AccountContext";
/** Route presentation and user interactions. Shared rules live in domain and feature modules. */
import { useAuth } from "@clerk/expo";

import { router } from "expo-router";

import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";

import { ActivityIndicator, Text, View } from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

export default function SSOCallbackScreen() {
  const { isLoaded, isSignedIn } = useAuth();
  const account = useAccount();
  const { i18n } = useTranslation();
  const [timedOut, setTimedOut] = useState(false);
  const ar = i18n.language.startsWith("ar");
  // A interrupted OAuth callback must offer recovery instead of spinning forever.
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 20000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    if (isSignedIn && !account.loading) {
      router.replace(account.onboarded ? "/" : "/welcome");
    }
  }, [isLoaded, isSignedIn, account.loading, account.onboarded]);

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]">
      <View className="flex-1 items-center justify-center">
        {!timedOut && <ActivityIndicator size="large" color="#2563EB" />}

        <Text className="mt-4 text-sm text-[#64748B]">
          {timedOut
            ? ar
              ? "لم يكتمل تسجيل الدخول. حاول مرة أخرى."
              : "Sign-in did not complete. Please try again."
            : ar
              ? "جاري تسجيل الدخول..."
              : "Signing in..."}
        </Text>
        {timedOut && (
          <Button
            label={ar ? "العودة لتسجيل الدخول" : "Return to sign in"}
            onPress={() => router.replace("/(auth)/sign-in")}
          />
        )}
      </View>
    </SafeAreaView>
  );
}
