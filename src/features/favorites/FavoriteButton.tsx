import { useAuth } from "@clerk/expo";
import { useTranslation } from "react-i18next";
import { useRef, useState } from "react";
import { View, Text } from "react-native";
import { Button } from "@/components/ui/Button";
import { apiFetch } from "@/lib/api-client";
/** Explicit save: this does not create a booking or pin an outdated price. */
export function FavoriteButton({ serviceId }: { serviceId: string }) {
  const { getToken, userId } = useAuth(),
    { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar");
  const owner = useRef(userId);
  owner.current = userId;
  const [saved, setSaved] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const lock = useRef(false);
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      const token = await getToken();
      if (owner.current !== userId) return;
      const r = await apiFetch("/api/favorites", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ serviceId, favorite: !saved }),
      });
      if (!r.ok) throw new Error("Failed");
      if (owner.current === userId) setSaved(!saved);
    } catch {
      if (owner.current === userId) setError(true);
    } finally {
      lock.current = false;
      if (owner.current === userId) setBusy(false);
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <Button
        variant="secondary"
        label={
          saved
            ? ar
              ? "إزالة من المفضلة"
              : "Remove favorite"
            : ar
              ? "احفظ الخدمة بالمفضلة"
              : "Save favorite"
        }
        loading={busy}
        onPress={() => void save()}
      />
      {error && (
        <Text>
          {ar
            ? "قد تكون الخدمة محفوظة بالفعل. افتح المفضلة للتحقق."
            : "The service may already be saved. Check Favorites."}
        </Text>
      )}
    </View>
  );
}
