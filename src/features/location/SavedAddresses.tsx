import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/expo";
import { useTranslation } from "react-i18next";
import { Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { apiFetch } from "@/lib/api-client";
import type { GeoPoint } from "@/domain/location";
type Address = {
  id: string;
  label: string;
  address: string;
  point: GeoPoint | null;
};
/** Saved home coordinates are loaded only for their owner and cleared on account changes. */
export function SavedAddresses({
  address,
  point,
  onSelect,
}: {
  address: string;
  point: GeoPoint | null;
  onSelect: (address: string, point: GeoPoint | null) => void;
}) {
  const { getToken, userId } = useAuth(),
    { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar");
  const owner = useRef(userId);
  owner.current = userId;
  // Authentication callbacks are not resource identities; avoid reloading on every render.
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const [items, setItems] = useState<Address[]>([]),
    [label, setLabel] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [open, setOpen] = useState(false),
    [refresh, setRefresh] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    let cancelled = false;
    setItems([]);
    void (async () => {
      try {
        const token = await tokenRef.current();
        const r = await apiFetch("/api/addresses", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!r.ok) return;
        const data = await r.json();
        if (!cancelled) setItems(data.addresses);
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, refresh]);
  async function write(id?: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      const token = await getToken();
      if (owner.current !== userId) return;
      const r = await apiFetch("/api/addresses", {
        method: id ? "DELETE" : "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(id ? { id } : { label, address, point }),
      });
      if (!r.ok) throw new Error("Failed");
      if (owner.current === userId) {
        setLabel("");
        setRefresh((n) => n + 1);
      }
    } catch {
      if (owner.current === userId) setError(true);
    } finally {
      lock.current = false;
      if (owner.current === userId) setBusy(false);
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <Button
        variant="secondary"
        label={ar ? "عناويني المحفوظة" : "Saved addresses"}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          {items.map((item) => (
            <View
              key={item.id}
              style={{
                padding: 12,
                gap: 8,
                backgroundColor: "white",
                borderRadius: 16,
              }}
            >
              <Button
                variant="secondary"
                label={`${item.label} — ${item.address}`}
                onPress={() => onSelect(item.address, item.point)}
              />
              <Button
                variant="secondary"
                label={ar ? "إزالة العنوان المحفوظ" : "Remove saved address"}
                disabled={busy}
                onPress={() => void write(item.id)}
              />
            </View>
          ))}
          <Text>
            {ar
              ? "احفظ العنوان المكتوب والموقع الحالي باسم واضح مثل البيت."
              : "Save the current address and pin with a label such as Home."}
          </Text>
          <TextInput
            accessibilityLabel={ar ? "اسم العنوان" : "Address label"}
            value={label}
            onChangeText={setLabel}
            maxLength={40}
            placeholder={ar ? "البيت أو العمل" : "Home or Work"}
            style={{
              padding: 14,
              borderRadius: 14,
              backgroundColor: "white",
              borderWidth: 1,
              borderColor: "#CBD5E1",
            }}
          />
          <Button
            label={ar ? "احفظ هذا العنوان" : "Save this address"}
            disabled={address.trim().length < 5 || !label.trim()}
            loading={busy}
            onPress={() => void write()}
          />
          {error && (
            <Text style={{ color: "#DC2626" }}>
              {ar
                ? "تعذر تحديث العناوين. حاول مجددًا."
                : "Unable to update saved addresses. Retry."}
            </Text>
          )}
        </>
      )}
    </View>
  );
}
