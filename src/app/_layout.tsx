import {NotificationBridge} from '@/features/notifications/NotificationBridge';
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { reportError } from "@/lib/monitoring";
/** Route presentation and user interactions. Shared rules live in domain and feature modules. */
import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import "../../global.css";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SessionBoundary } from "@/components/SessionBoundary";
import { Button } from "@/components/ui/Button";
import { theme } from "@/theme/tokens";

import { loadSavedLanguage } from "@/lib/i18n";
import {
  AccountContext,
  useAccountStatus,
} from "@/features/onboarding/AccountContext";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!;

if (!publishableKey) {
  throw new Error("Add your Clerk Publishable Key to the .env file");
}
/** Authenticate every product route, including direct links outside the tab group. */
function AppNavigator() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const account = useAccountStatus();
  const reducedMotion = useReducedMotion();
  if (!isLoaded)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          backgroundColor: theme.colors.background,
        }}
      >
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  return (
    <AccountContext.Provider value={account}>
      <SessionBoundary />
      {account.onboarded&&<NotificationBridge/>}
      <Stack
        key={userId ?? "signed-out"}
        screenOptions={{
          headerShown: false,
          animation: reducedMotion ? "none" : "slide_from_right",
          animationDuration: 200,
          gestureEnabled: true,
        }}
      >
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={!!isSignedIn && !account.onboarded}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={!!isSignedIn && account.onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="category/[id]" />
          <Stack.Screen name="service/[id]" />
          <Stack.Screen name="provider/[id]" />
          <Stack.Screen name="booking/[providerId]" />
          <Stack.Screen name="booking/success" />
          <Stack.Screen name="booking/details/[id]" />
          <Stack.Screen name="become-provider" />
          <Stack.Screen name="provider-dashboard" />
          <Stack.Screen name="provider/work" />
          <Stack.Screen name="assistant" />
          <Stack.Screen name="favorites" />
          <Stack.Screen name="admin-providers" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="support" />
          <Stack.Screen name="admin-support" />
          <Stack.Screen name="admin-operations" />
          <Stack.Screen name="admin-provider/[id]" />
        </Stack.Protected>
        <Stack.Screen name="legal/[kind]" />
        <Stack.Protected guard={!!isSignedIn}>
          <Stack.Screen name="account/delete" />
        </Stack.Protected>
        <Stack.Screen name="sso-callback" />
      </Stack>
    </AccountContext.Provider>
  );
}

/** Initialize language before rendering copy, preventing a flash of the wrong language. */
export default function RootLayout() {
  const [languageReady, setLanguageReady] = useState(false);
  useEffect(() => {
    void loadSavedLanguage().finally(() => setLanguageReady(true));
  }, []);
  if (!languageReady)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          backgroundColor: theme.colors.background,
        }}
      >
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <AppNavigator />
    </ClerkProvider>
  );
}

/** Give users a recovery path without displaying raw stack traces or SDK errors. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  useEffect(() => reportError(error, "route_boundary"), [error]);
  return (
    <View
      style={{
        flex: 1,
        padding: 24,
        gap: 16,
        justifyContent: "center",
        backgroundColor: theme.colors.background,
      }}
    >
      <Text
        style={{ fontSize: 20, textAlign: "center", color: theme.colors.text }}
      >
        {t("common.error")}
      </Text>
      <Button
        label={t("common.retry")}
        onPress={() => {
          void retry();
        }}
      />
    </View>
  );
}
