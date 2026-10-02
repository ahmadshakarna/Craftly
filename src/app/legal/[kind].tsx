import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { Brand } from "@/components/ui/Brand";
import { BRAND } from "@/config/brand";
import { legalDocuments } from "@/features/legal/documents";
import { theme } from "@/theme/tokens";

/** Public policy routes remain reachable before authentication and from profile. */
export default function LegalScreen() {
  const { kind } = useLocalSearchParams<{ kind: string }>();
  const { i18n } = useTranslation();
  const ar = i18n.language.startsWith("ar");
  const doc = kind === "privacy" ? "privacy" : "terms";
  const direction = { textAlign: ar ? ("right" as const) : ("left" as const) };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        contentContainerStyle={{
          padding: 24,
          gap: 24,
          width: "100%",
          maxWidth: 760,
          alignSelf: "center",
        }}
      >
        <Button
          variant="secondary"
          label={ar ? "رجوع" : "Back"}
          onPress={() => router.back()}
        />
        <Brand />
        <Text
          style={[
            { fontSize: 28, fontWeight: "800", color: theme.colors.text },
            direction,
          ]}
        >
          {doc === "privacy"
            ? ar
              ? "سياسة الخصوصية"
              : "Privacy Policy"
            : ar
              ? "شروط الاستخدام والأحكام"
              : "Terms of Use"}
        </Text>
        <Text style={[{ color: theme.colors.muted }, direction]}>
          {ar ? "النسخة السارية: " : "Current version: "}
          {BRAND.legalVersion}
        </Text>
        {legalDocuments[ar ? "ar" : "en"][doc].map((section) => (
          <View key={section.title} style={{ gap: 10 }}>
            <Text
              style={[
                { fontSize: 19, fontWeight: "700", color: theme.colors.text },
                direction,
              ]}
            >
              {section.title}
            </Text>
            <Text
              style={[
                { fontSize: 16, lineHeight: 29, color: theme.colors.muted },
                direction,
              ]}
            >
              {section.body}
            </Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
