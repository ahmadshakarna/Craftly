import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAuth } from "@clerk/expo";
import { apiFetch } from "@/lib/api-client";
import { BRAND } from "@/config/brand";

type AccountState = {
  loading: boolean;
  error: boolean;
  onboarded: boolean;
  guideCompleted: boolean;
  reload: () => Promise<void>;
  complete: () => Promise<void>;
};
export const AccountContext = createContext<AccountState | null>(null);
export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error("Account context is required");
  return value;
}
/** Scope consent to its account even before the account-switch effect runs. */
export function useAccountStatus(): AccountState {
  const { userId, getToken } = useAuth();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const owner = useRef(userId);
  owner.current = userId;
  const generation = useRef(0);
  const [state, setState] = useState<{
    owner: typeof userId;
    loading: boolean;
    error: boolean;
    onboarded: boolean;
    guideCompleted: boolean;
  }>({
    owner: undefined,
    loading: true,
    error: false,
    onboarded: false,
    guideCompleted: false,
  });
  const reload = useCallback(async () => {
    const version = ++generation.current;
    const base = {
      owner: userId,
      onboarded: false,
      guideCompleted: false,
      error: false,
    };
    if (!userId) {
      setState({ ...base, loading: false });
      return;
    }
    setState({ ...base, loading: true });
    try {
      const token = await tokenRef.current();
      const r = await apiFetch("/api/account", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error("Account unavailable");
      const data = await r.json();
      if (version === generation.current && owner.current === userId)
        setState({
          ...base,
          loading: false,
          onboarded: data.onboarded === true,
          guideCompleted: data.guideCompleted === true,
        });
    } catch {
      if (version === generation.current && owner.current === userId)
        setState({ ...base, loading: false, error: true });
    }
  }, [userId]);
  useEffect(() => {
    const scope = generation;
    void reload();
    return () => {
      ++scope.current;
    };
  }, [reload]);
  const complete = useCallback(async () => {
    const version = generation.current;
    const token = await tokenRef.current();
    if (!userId || owner.current !== userId) throw new Error("Account changed");
    const r = await apiFetch("/api/account", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ accepted: true, version: BRAND.legalVersion }),
    });
    if (!r.ok || version !== generation.current || owner.current !== userId)
      throw new Error("Unable to save acceptance");
    await reload();
  }, [reload, userId]);
  const scoped =
    state.owner === userId
      ? state
      : {
          loading: true,
          error: false,
          onboarded: false,
          guideCompleted: false,
        };
  return {
    loading: scoped.loading,
    error: scoped.error,
    onboarded: scoped.onboarded,
    guideCompleted: scoped.guideCompleted,
    reload,
    complete,
  };
}
