import { useAuth } from "@clerk/expo";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Button } from "@/components/ui/Button";
import { CatalogPhoto } from "@/components/ui/CatalogPhoto";
import { useAuthenticatedResource } from "@/features/operations/useAuthenticatedResource";
import { apiFetch } from "@/lib/api-client";
import { useRef, useState } from "react";
/** Returning to a favorite always reloads current provider pricing and availability. */
export default function FavoritesScreen() {
  const { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar"),
    { getToken, userId } = useAuth();
  const owner = useRef(userId),
    lock = useRef(false);
  owner.current = userId;
  const openService = (id: string) =>
    router.push({ pathname: "/service/[id]", params: { id } });
  const items = useAuthenticatedResource<{
      id: string;
      slug: string;
      name: string;
    }>("/api/favorites", "items"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  async function remove(id: string) {
    if (lock.current || !userId) return;
    const requestedOwner = userId;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      const token = await getToken();
      if (!token || owner.current !== requestedOwner) return;
      const r = await apiFetch("/api/favorites", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ serviceId: id, favorite: false }),
      });
      if (!r.ok) throw new Error("Favorite update unavailable");
      if (owner.current === requestedOwner) await items.refresh();
    } catch {
      if (owner.current === requestedOwner) setError(true);
    } finally {
      lock.current = false;
      if (owner.current === requestedOwner) setBusy(false);
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFC" }}>
      <ScrollView
        contentContainerStyle={{
          padding: 20,
          gap: 16,
          maxWidth: 700,
          width: "100%",
          alignSelf: "center",
        }}
      >
        <Button
          variant="secondary"
          label={ar ? "رجوع" : "Back"}
          onPress={() => router.back()}
        />
        <Text style={{ fontSize: 28, fontWeight: "800" }}>
          {ar ? "خدماتي المفضلة" : "Favorite services"}
        </Text>
        {error && (
          <Text accessibilityRole="alert">
            {ar
              ? "تعذر حفظ التغيير. حدّث القائمة قبل المحاولة مجددًا."
              : "Unable to save. Refresh the list before trying again."}
          </Text>
        )}
        {items.error && (
          <Button
            label={ar ? "إعادة التحميل" : "Retry"}
            onPress={() => void items.refresh()}
          />
        )}
        {!items.loading && !items.items.length && (
          <Text>
            {ar
              ? "احفظ خدماتك من شاشة الحجز لتوصلها بسهولة."
              : "Save services from the booking screen for quick access."}
          </Text>
        )}
        {items.items.map((item) => (
          <View
            key={item.id}
            style={{
              padding: 16,
              gap: 12,
              borderRadius: 20,
              backgroundColor: "white",
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                ar ? `احجز ${item.name}` : `Book ${item.name}`
              }
              onPress={() => openService(item.id)}
              style={{ gap: 12 }}
            >
              <CatalogPhoto
                slug={item.slug}
                style={{ height: 140, width: "100%", borderRadius: 16 }}
              />
              <Text
                style={{
                  fontSize: 19,
                  fontWeight: "700",
                  color: "#0F172A",
                  textAlign: ar ? "right" : "left",
                }}
              >
                {i18n.t(`db.services.${item.slug}.name`, {
                  defaultValue: item.name,
                })}
              </Text>
            </Pressable>
            <Button
              label={ar ? "احجز الخدمة" : "Book this service"}
              onPress={() => openService(item.id)}
            />
            <Button
              variant="secondary"
              label={ar ? "إزالة من المفضلة" : "Remove favorite"}
              disabled={busy}
              onPress={() => void remove(item.id)}
            />
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
