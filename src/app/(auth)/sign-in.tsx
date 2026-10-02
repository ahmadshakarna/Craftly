import { useState } from "react";
import { router } from "expo-router";
import { Brand } from "@/components/ui/Brand";
import { AppleSignIn } from "@/features/auth/AppleSignIn";
import { normalizeDigits } from "@/domain/local-digits";
/** Route presentation and user interactions. Shared rules live in domain and feature modules. */
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { authCopy } from "@/features/auth/copy";
import { usePhoneSignIn } from "@/features/auth/usePhoneSignIn";
import useSocialAuth from "@/hooks/useSocialAuth";
import { changeAppLanguage } from "@/lib/i18n";
import { theme } from "@/theme/tokens";

/** Presentation is separate from session logic; layout supports keyboard and large text. */
export default function SignInScreen() {
  const { i18n } = useTranslation();
  const arabic = i18n.language.startsWith("ar");
  const copy = authCopy[arabic ? "ar" : "en"];
  const phone = usePhoneSignIn(copy);
  const { handleSocialAuth, loadingStrategy } = useSocialAuth();
  const [accepted, setAccepted] = useState(false);
  const [appleBusy, setAppleBusy] = useState(false);
  const busy = phone.loading || loadingStrategy !== null || appleBusy;
  const direction = {
    textAlign: arabic ? ("right" as const) : ("left" as const),
  };
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              arabic ? "Switch to English" : "التبديل للعربية"
            }
            onPress={() => {
              void changeAppLanguage(arabic ? "en" : "ar");
            }}
            style={styles.language}
          >
            <Text style={styles.languageLabel}>
              {arabic ? "English" : "العربية"}
            </Text>
          </Pressable>
          <View style={styles.brand}>
            <Brand size={64} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            {phone.verificationStep ? copy.verifyTitle : copy.welcome}
          </Text>
          <Text style={styles.description}>
            {phone.verificationStep
              ? `${copy.sent} ${phone.phone}`
              : copy.description}
          </Text>
          <View style={styles.card}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: accepted, disabled: busy }}
              disabled={busy}
              onPress={() => setAccepted((value) => !value)}
              style={{
                flexDirection: arabic ? "row-reverse" : "row",
                alignItems: "center",
                gap: 12,
                minHeight: 48,
              }}
            >
              <Ionicons
                name={accepted ? "checkbox" : "square-outline"}
                size={25}
                color={theme.colors.primary}
              />
              <Text
                style={{
                  flex: 1,
                  color: theme.colors.text,
                  lineHeight: 24,
                  textAlign: arabic ? "right" : "left",
                }}
              >
                {arabic
                  ? "قرأت وأوافق على شروط الاستخدام وسياسة الخصوصية"
                  : "I have read and agree to the Terms and Privacy Policy"}
              </Text>
            </Pressable>
            <View
              style={{ flexDirection: arabic ? "row-reverse" : "row", gap: 20 }}
            >
              <Text
                accessibilityRole="link"
                onPress={() =>
                  router.push({
                    pathname: "/legal/[kind]",
                    params: { kind: "terms" },
                  })
                }
                style={{ color: theme.colors.primary, paddingVertical: 10 }}
              >
                {arabic ? "شروط الاستخدام" : "Terms of Use"}
              </Text>
              <Text
                accessibilityRole="link"
                onPress={() =>
                  router.push({
                    pathname: "/legal/[kind]",
                    params: { kind: "privacy" },
                  })
                }
                style={{ color: theme.colors.primary, paddingVertical: 10 }}
              >
                {arabic ? "سياسة الخصوصية" : "Privacy Policy"}
              </Text>
            </View>
            <Text style={[styles.label, direction]}>
              {phone.verificationStep ? copy.code : copy.phone}
            </Text>
            {phone.verificationStep ? (
              <TextInput
                accessibilityLabel={copy.code}
                editable={!busy}
                value={phone.code}
                onChangeText={(value) =>
                  phone.setCode(normalizeDigits(value).replace(/\D/g, ""))
                }
                keyboardType="number-pad"
                autoComplete="sms-otp"
                textContentType="oneTimeCode"
                maxLength={6}
                placeholder={copy.codePlaceholder}
                placeholderTextColor={theme.colors.muted}
                style={[styles.input, styles.code]}
              />
            ) : (
              <TextInput
                accessibilityLabel={copy.phone}
                editable={!busy}
                value={phone.phone}
                onChangeText={phone.setPhone}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                maxLength={20}
                placeholder={copy.phonePlaceholder}
                placeholderTextColor={theme.colors.muted}
                style={styles.input}
              />
            )}
            {phone.error ? (
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[styles.error, direction]}
              >
                {phone.error}
              </Text>
            ) : null}
            <Button
              label={phone.verificationStep ? copy.verify : copy.continue}
              loading={phone.loading}
              disabled={!accepted || loadingStrategy !== null || appleBusy}
              onPress={() => {
                void (phone.verificationStep
                  ? phone.verifyCode()
                  : phone.sendCode());
              }}
            />
            {phone.verificationStep ? (
              <>
                <Button
                  variant="secondary"
                  label={
                    phone.resendSeconds > 0
                      ? `${copy.wait} ${phone.resendSeconds} ${copy.seconds}`
                      : copy.resend
                  }
                  disabled={busy || phone.resendSeconds > 0}
                  onPress={() => {
                    void phone.sendCode(true);
                  }}
                />
                <Button
                  variant="secondary"
                  label={copy.change}
                  disabled={busy || !accepted}
                  onPress={phone.reset}
                />
              </>
            ) : (
              <>
                <Text style={styles.divider}>{copy.divider}</Text>
                <Button
                  variant="secondary"
                  label={copy.google}
                  loading={loadingStrategy === "oauth_google"}
                  disabled={busy || !accepted}
                  onPress={() => {
                    void handleSocialAuth("oauth_google");
                  }}
                />
                <AppleSignIn
                  disabled={busy || !accepted}
                  onBusyChange={setAppleBusy}
                />
              </>
            )}
          </View>
          <Text style={styles.security}>{copy.security}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Semantic tokens keep spacing and colors consistent as the product evolves.
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    flexGrow: 1,
    padding: 24,
    gap: 16,
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
  },
  language: {
    alignSelf: "flex-end",
    minHeight: theme.minimumTouchSize,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  languageLabel: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: "600",
  },
  brand: { alignItems: "center", gap: 12, marginTop: 12, marginBottom: 12 },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: theme.colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  brandName: { color: theme.colors.primary, fontSize: 22, fontWeight: "800" },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: theme.colors.text,
    textAlign: "center",
  },
  description: {
    fontSize: 16,
    lineHeight: 26,
    color: theme.colors.muted,
    textAlign: "center",
  },
  card: {
    borderRadius: theme.radius.card,
    padding: 20,
    gap: 14,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginTop: 12,
  },
  label: { fontSize: 14, fontWeight: "600", color: theme.colors.text },
  input: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.field,
    fontSize: 17,
    color: theme.colors.text,
    writingDirection: "ltr",
    textAlign: "left",
  },
  code: { textAlign: "center", letterSpacing: 4 },
  error: { color: theme.colors.danger, fontSize: 14, lineHeight: 22 },
  divider: {
    color: theme.colors.muted,
    textAlign: "center",
    paddingVertical: 8,
  },
  security: {
    fontSize: 12,
    lineHeight: 20,
    color: theme.colors.muted,
    textAlign: "center",
    marginTop: "auto",
    paddingTop: 16,
  },
});
