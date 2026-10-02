import { useAuth } from "@clerk/expo";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { ProviderBookingAction } from "@/domain/booking-status";
import type { ProviderJob } from "./dashboard-model";
type Dashboard = {
  provider: { fullName: string; city: string | null };
  bookings: ProviderJob[];
};
/** Scope requests and mutation responses to their signed-in account. Never retry writes automatically. */
export function useProviderDashboard() {
  const { userId, getToken } = useAuth();
  const owner = useRef(userId);
  owner.current = userId;
  const tokens = useRef(getToken);
  tokens.current = getToken;
  const generation = useRef(0),
    lock = useRef(false);
  const [state, setState] = useState<{
    owner: typeof userId;
    data: Dashboard | null;
    loading: boolean;
    error: boolean;
  }>({ owner: userId, data: null, loading: true, error: false });
  const [busy, setBusy] = useState<string | null>(null),
    [actionError, setActionError] = useState(false);
  const refresh = useCallback(async () => {
    const version = ++generation.current;
    setState((s) => ({
      owner: userId,
      data: s.owner === userId ? s.data : null,
      loading: true,
      error: false,
    }));
    try {
      const token = await tokens.current();
      if (!token || owner.current !== userId)
        throw new Error("Account changed");
      const r = await apiFetch("/api/provider/dashboard", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error("Unavailable");
      const data = await r.json();
      if (version === generation.current && owner.current === userId)
        setState({ owner: userId, data, loading: false, error: false });
    } catch {
      if (version === generation.current && owner.current === userId)
        setState((s) => ({ ...s, loading: false, error: true }));
    }
  }, [userId]);
  useFocusEffect(
    useCallback(() => {
      void refresh();
      return () => {
        ++generation.current;
      };
    }, [refresh]),
  );
  async function act(id: string, action: ProviderBookingAction) {
    if (lock.current) return;
    lock.current = true;
    setBusy(id);
    setActionError(false);
    try {
      const token = await tokens.current();
      if (!token || owner.current !== userId) return;
      const r = await apiFetch("/api/provider/dashboard", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ bookingId: id, action }),
      });
      if (!r.ok) throw new Error("Failed");
      if (owner.current === userId) await refresh();
    } catch {
      if (owner.current === userId) {
        setActionError(true);
        await refresh();
      }
    } finally {
      lock.current = false;
      if (owner.current === userId) setBusy(null);
    }
  }
  return {
    data: state.owner === userId ? state.data : null,
    loading: state.owner !== userId || state.loading,
    error: state.owner === userId && state.error,
    busy,
    actionError,
    refresh,
    act,
  };
}
