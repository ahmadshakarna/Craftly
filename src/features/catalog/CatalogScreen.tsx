import { useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Brand } from "@/components/ui/Brand";
import { Button } from "@/components/ui/Button";
import { CatalogPhoto } from "@/components/ui/CatalogPhoto";
import { SearchField } from "@/components/ui/SearchField";
import { useCategoryStore } from "@/store/category-store";
import { theme } from "@/theme/tokens";

/** Photo-led catalog surfaces share their loading/search behavior and category navigation. */
export function CatalogScreen({ home = false }: { home?: boolean }) {
  const { user } = useUser();
  const { t, i18n } = useTranslation();
  const ar = i18n.language.startsWith("ar");
  const { categories, isLoading, error, loadCategories } = useCategoryStore();
  const [query, setQuery] = useState("");
  const { width } = useWindowDimensions();
  const columns = width >= 980 ? 4 : width >= 650 ? 3 : 2;
  const text = { textAlign: ar ? ("right" as const) : ("left" as const) };
  const row = {
    flexDirection: ar ? ("row-reverse" as const) : ("row" as const),
  };
  useEffect(() => {
    void loadCategories();
  }, [loadCategories, i18n.language]);
  const name = (slug: string, fallback: string) =>
    t(`db.categories.${slug}.name`, { defaultValue: fallback });
  const results = useMemo(
    () =>
      categories.filter((item) =>
        t(`db.categories.${item.slug}.name`, { defaultValue: item.name })
          .toLocaleLowerCase()
          .includes(query.trim().toLocaleLowerCase()),
      ),
    [categories, query, t],
  );
  const automotive = categories.find((item) => item.slug === "automotive");
  const open = (id: string) =>
    router.push({ pathname: "/category/[id]", params: { id } });
  return (
    <SafeAreaView style={styles.page} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.header, row]}>
          <Brand />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={ar ? "الإشعارات" : "Notifications"}
            onPress={() => router.push("/notifications")}
            style={styles.bell}
          >
            <Ionicons
              name="notifications-outline"
              size={23}
              color={theme.colors.text}
            />
          </Pressable>
        </View>
        {home ? (
          <>
            <Text style={[styles.greeting, text]}>
              {ar
                ? `أهلًا ${user?.firstName ?? "فيك"} 👋`
                : `Hello ${user?.firstName ?? "there"} 👋`}
            </Text>
            <View style={styles.hero}>
              <CatalogPhoto
                slug="cleaning"
                style={StyleSheet.absoluteFillObject}
              />
              <LinearGradient
                colors={["rgba(15,23,42,0.03)", "rgba(15,23,42,.83)"]}
                style={StyleSheet.absoluteFillObject}
              />
              <View style={styles.heroCopy}>
                <Text style={[styles.eyebrow, text]}>
                  {ar ? "CRAFTLY • لحياة أريح" : "CRAFTLY • EVERYDAY, EASIER"}
                </Text>
                <Text style={[styles.heroTitle, text]}>
                  {ar
                    ? "يومك إلك.\nخلّي الشغل علينا."
                    : "Your day is yours.\nLet’s handle the work."}
                </Text>
                <Text style={[styles.heroDescription, text]}>
                  {ar
                    ? "خدمات البيت والسيارة، من أول طلب لآخر تفصيلة."
                    : "Care for your home and car, from the first request to the last detail."}
                </Text>
              </View>
            </View>
          </>
        ) : (
          <Text style={[styles.title, text]}>
            {ar ? "شو بدّك نساعدك فيه؟" : "What can we help with?"}
          </Text>
        )}
        <Button
          variant="secondary"
          label={ar ? "اسأل Craftly ✦" : "Ask Craftly ✦"}
          onPress={() => router.push("/assistant")}
        />
        <Button
          variant="secondary"
          label={ar ? "خدماتي المفضلة" : "Favorite services"}
          onPress={() => router.push("/favorites")}
        />
        <SearchField
          value={query}
          onChange={setQuery}
          arabic={ar}
          placeholder={
            ar
              ? "ابحث عن تنظيف، صيانة، سيارات…"
              : "Search cleaning, repairs, car care…"
          }
        />
        <View style={[styles.section, row]}>
          <Text style={[styles.heading, text]}>
            {query
              ? ar
                ? "نتائج البحث"
                : "Search results"
              : ar
                ? "كل شي بمكان واحد"
                : "Everything in one place"}
          </Text>
          <Text style={styles.small}>
            {ar ? "فلسطين · ₪" : "Palestine · ILS"}
          </Text>
        </View>
        {isLoading && !categories.length && (
          <ActivityIndicator color={theme.colors.primary} />
        )}
        {error && (
          <View style={styles.error}>
            <Text style={[styles.body, text]}>
              {ar
                ? "تعذر تحميل الخدمات. حاول مرة أخرى."
                : "Unable to load services. Please retry."}
            </Text>
            <Button
              label={ar ? "إعادة المحاولة" : "Retry"}
              onPress={() => void loadCategories()}
            />
          </View>
        )}
        <View style={[styles.grid, row]}>
          {results.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={name(item.slug, item.name)}
              onPress={() => open(item.id)}
              style={({ pressed }) => [
                styles.tile,
                {
                  width: `${100 / columns - 1.5}%`,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <CatalogPhoto
                slug={item.slug}
                label={name(item.slug, item.name)}
                style={styles.tilePhoto}
              />
              <View style={styles.tileCopy}>
                <Text numberOfLines={1} style={[styles.tileTitle, text]}>
                  {name(item.slug, item.name)}
                </Text>
                <Text style={[styles.small, text]}>
                  {t("home.servicesCount", { count: item.servicesCount })}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
        {!isLoading && !error && !results.length && (
          <Text style={[styles.body, text]}>
            {ar
              ? "ما لقينا نتائج. جرّب كلمة ثانية."
              : "No results. Try a different search."}
          </Text>
        )}
        {home && automotive && !query && (
          <Pressable
            accessibilityRole="button"
            onPress={() => open(automotive.id)}
            style={styles.carCard}
          >
            <CatalogPhoto slug="automotive" style={styles.carPhoto} />
            <View style={styles.carCopy}>
              <Text style={[styles.tag, text]}>
                {ar ? "جديد في Craftly" : "NEW IN CRAFTLY"}
              </Text>
              <Text style={[styles.heading, text]}>
                {ar
                  ? "سيارتك بتتعطل.\nيومك ما لازم يتعطّل."
                  : "Car trouble.\nWithout the day trouble."}
              </Text>
              <Text style={[styles.body, text]}>
                {ar
                  ? "استلام من باب بيتك، فحص وإصلاح بعد موافقتك، وإرجاع لحد عندك."
                  : "Pickup at your door, diagnosis and repairs with your approval, then delivery back."}
              </Text>
              <Text style={[styles.link, text]}>
                {ar ? "اكتشف خدمات السيارات ←" : "Explore car care →"}
              </Text>
            </View>
          </Pressable>
        )}
        <View style={styles.note}>
          <Text style={[styles.body, text]}>
            {ar
              ? "خدمة تبدأ بطلب واضح، وتنتهي بمتابعة مريحة. وإذا احتجت مساعدة، إحنا معك داخل التطبيق."
              : "A clear request. A simple way to follow progress. In-app support when you need it."}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    padding: 20,
    paddingBottom: 32,
    gap: 20,
    width: "100%",
    maxWidth: 1120,
    alignSelf: "center",
  },
  header: { alignItems: "center", justifyContent: "space-between" },
  bell: {
    width: 48,
    height: 48,
    backgroundColor: "white",
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  greeting: { fontSize: 16, color: theme.colors.muted },
  hero: {
    height: 360,
    borderRadius: 30,
    overflow: "hidden",
    backgroundColor: theme.colors.primarySoft,
  },
  heroCopy: { marginTop: "auto", padding: 26, gap: 10 },
  eyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.6,
    color: "#BFDBFE",
  },
  heroTitle: {
    fontSize: 34,
    lineHeight: 43,
    fontWeight: "800",
    color: "white",
  },
  heroDescription: {
    fontSize: 15,
    lineHeight: 24,
    color: "#E2E8F0",
    maxWidth: 520,
  },
  title: {
    fontSize: 30,
    lineHeight: 42,
    fontWeight: "800",
    color: theme.colors.text,
  },
  section: { justifyContent: "space-between", alignItems: "center", gap: 8 },
  heading: {
    fontSize: 23,
    fontWeight: "800",
    lineHeight: 32,
    color: theme.colors.text,
  },
  small: { fontSize: 12, color: theme.colors.muted, lineHeight: 20 },
  grid: { flexWrap: "wrap", justifyContent: "space-between", rowGap: 16 },
  tile: {
    backgroundColor: "white",
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  tilePhoto: { width: "100%", aspectRatio: 1.25 },
  tileCopy: { padding: 14, gap: 5 },
  tileTitle: { fontSize: 17, fontWeight: "700", color: theme.colors.text },
  error: { gap: 16, padding: 20, borderRadius: 24, backgroundColor: "white" },
  body: { fontSize: 15, lineHeight: 24, color: theme.colors.muted },
  carCard: { backgroundColor: "#EFF6FF", borderRadius: 28, overflow: "hidden" },
  carPhoto: { width: "100%", height: 240 },
  carCopy: { padding: 24, gap: 12 },
  tag: { fontSize: 12, fontWeight: "800", color: theme.colors.primary },
  link: { fontSize: 16, fontWeight: "800", color: theme.colors.primary },
  note: { padding: 22, borderRadius: 24, backgroundColor: "#F1F5F9" },
});
