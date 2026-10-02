import { useAuth } from "@clerk/expo";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api-client";

/** Focus refresh and cancellation live in one hook, so screens do not copy networking lifecycle code. */
export function useAuthenticatedResource<T>(endpoint: string, field: string) {
  const { getToken, userId } = useAuth();
  const tokenRef = useRef(getToken);
  const generation = useRef(0);
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    tokenRef.current = getToken;
  }, [getToken]);
  const refresh = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true);
    setError(false);
    try {
      const token = await tokenRef.current();
      if (!token || !userId) throw new Error("Authentication required");
      const response = await apiFetch(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data[field]))
        throw new Error("Unable to load data");
      if (version === generation.current) setItems(data[field]);
    } catch {
      if (version === generation.current) setError(true);
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, [endpoint, field, userId]);
  useFocusEffect(
    useCallback(() => {
      setItems([]);
      void refresh();
      return () => {
        ++generation.current;
      };
    }, [refresh]),
  );
  return { items, loading, error, refresh };
}
