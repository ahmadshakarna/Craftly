import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { CatalogPhoto } from "@/components/ui/CatalogPhoto";
import { useServiceStore } from "@/store/service-store";
import { theme } from "@/theme/tokens";

/** Selecting a service opens the complete booking journey directly, bypassing extra profile pages. */
export function CategoryServicesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    category,
    services,
    isLoading,
    error,
    loadCategoryServices,
    clearCategoryServices,
  } = useServiceStore();
  const { t, i18n } = useTranslation();
  const ar = i18n.language.startsWith("ar");
  const direction = { textAlign: ar ? ("right" as const) : ("left" as const) };
  const row = {
    flexDirection: ar ? ("row-reverse" as const) : ("row" as const),
  };
  useEffect(() => {
    if (id) void loadCategoryServices(id);
    return clearCategoryServices;
  }, [id, loadCategoryServices, clearCategoryServices, i18n.language]);
  const title = category
    ? t(`db.categories.${category.slug}.name`, { defaultValue: category.name })
    : ar
      ? "الخدمات"
      : "Services";
  return (
    <SafeAreaView style={styles.page} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Button
          variant="secondary"
          label={ar ? "رجوع" : "Back"}
          onPress={() => router.back()}
        />
        {category && (
          <CatalogPhoto
            slug={category.slug}
            label={title}
            style={styles.hero}
          />
        )}
        <Text style={[styles.title, direction]}>{title}</Text>
        <Text style={[styles.body, direction]}>
          {ar
            ? "اختار الخدمة، والباقي بنرتّبه معك بنفس الشاشة."
            : "Choose a service. We’ll arrange the rest on one screen."}
        </Text>
        {isLoading && <ActivityIndicator color={theme.colors.primary} />}
        {error && (
          <Button
            label={t("common.retry")}
            onPress={() => void loadCategoryServices(id)}
          />
        )}
        {services.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/service/[id]",
                params: { id: item.id },
              })
            }
            style={({ pressed }) => [
              styles.card,
              row,
              { opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <CatalogPhoto
              slug={item.slug}
              categorySlug={category?.slug}
              style={styles.photo}
            />
            <View style={styles.copy}>
              <Text style={[styles.heading, direction]}>
                {t(`db.services.${item.slug}.name`, {
                  defaultValue: item.name,
                })}
              </Text>
              <Text numberOfLines={2} style={[styles.body, direction]}>
                {t(`db.services.${item.slug}.description`, {
                  defaultValue: item.description ?? "",
                })}
              </Text>
              <Text style={[styles.link, direction]}>
                {ar ? "احجز الخدمة" : "Book this service"}
              </Text>
            </View>
            <Ionicons
              name={ar ? "chevron-back" : "chevron-forward"}
              size={20}
              color={theme.colors.primary}
            />
          </Pressable>
        ))}
        {!isLoading && !error && !services.length && (
          <Text style={[styles.body, direction]}>
            {ar
              ? "الخدمات غير متاحة حاليًا. تابعنا لاحقًا."
              : "No services available yet. Check back later."}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    padding: 20,
    gap: 16,
    width: "100%",
    maxWidth: 840,
    alignSelf: "center",
    paddingBottom: 40,
  },
  hero: { height: 260, borderRadius: 28 },
  title: { fontSize: 32, fontWeight: "800", color: theme.colors.text },
  body: { fontSize: 14, lineHeight: 23, color: theme.colors.muted },
  card: {
    alignItems: "center",
    padding: 12,
    gap: 12,
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  photo: { width: 92, height: 115, borderRadius: 16 },
  copy: { flex: 1, gap: 6 },
  heading: { fontSize: 18, fontWeight: "700", color: theme.colors.text },
  link: { color: theme.colors.primary, fontWeight: "700", fontSize: 14 },
});
