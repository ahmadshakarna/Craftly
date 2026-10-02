import { useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useProviderDetailsStore } from "@/store/provider-details-store";
import { CatalogPhoto } from "@/components/ui/CatalogPhoto";
import { Button } from "@/components/ui/Button";
import { formatPrice } from "@/config/market";

/** Compatibility entry for old provider links; every selection opens the unified booking journey. */
export function ProviderServiceChooser() {
  const { providerId } = useLocalSearchParams<{ providerId: string }>();
  const { provider, services, isLoading, error, loadProvider, clearProvider } =
    useProviderDetailsStore();
  const { t, i18n } = useTranslation();
  const ar = i18n.language.startsWith("ar");
  const text = { textAlign: ar ? ("right" as const) : ("left" as const) };
  useEffect(() => {
    void loadProvider(providerId);
    return clearProvider;
  }, [providerId, loadProvider, clearProvider]);
  useEffect(() => {
    if (
      !isLoading &&
      !error &&
      provider?.id === providerId &&
      services.length === 1
    )
      router.replace({
        pathname: "/service/[id]",
        params: { id: services[0].service.id, providerId },
      });
  }, [isLoading, error, provider, providerId, services]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFC" }}>
      <ScrollView
        contentContainerStyle={{
          width: "100%",
          maxWidth: 800,
          alignSelf: "center",
          padding: 24,
          gap: 16,
        }}
      >
        <Button
          label={ar ? "رجوع" : "Back"}
          variant="secondary"
          onPress={() => router.back()}
        />
        <Text
          style={{ ...text, fontSize: 25, fontWeight: "800", color: "#0F172A" }}
        >
          {ar ? "شو الخدمة اللي بدك إياها؟" : "What service do you need?"}
        </Text>
        <Text style={{ ...text, color: "#64748B" }}>{provider?.fullName}</Text>
        {isLoading ? (
          <ActivityIndicator color="#2563EB" />
        ) : error ? (
          <Button
            label={t("common.retry")}
            onPress={() => void loadProvider(providerId)}
          />
        ) : (
          services.map((item) => (
            <Pressable
              key={item.service.id}
              accessibilityRole="button"
              onPress={() =>
                router.replace({
                  pathname: "/service/[id]",
                  params: { id: item.service.id, providerId },
                })
              }
              style={{
                backgroundColor: "white",
                borderRadius: 18,
                padding: 14,
                flexDirection: ar ? "row-reverse" : "row",
                gap: 16,
                alignItems: "center",
              }}
            >
              <CatalogPhoto
                slug={item.service.slug}
                style={{ width: 76, height: 76, borderRadius: 14 }}
              />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={{ ...text, fontWeight: "700", color: "#0F172A" }}>
                  {t(`db.services.${item.service.slug}.name`, {
                    defaultValue: item.service.name,
                  })}
                </Text>
                <Text style={{ ...text, color: "#2563EB" }}>
                  {formatPrice(item.priceAgorot, ar ? "ar" : "en")}
                </Text>
              </View>
            </Pressable>
          ))
        )}
        {!isLoading && !error && services.length === 0 ? (
          <Text style={text}>
            {ar
              ? "ما في خدمات متاحة حاليًا."
              : "No services available right now."}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
