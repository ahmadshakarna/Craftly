import { reportError } from "@/lib/monitoring";
// Invalidate in-flight responses when a newer request or route/session reset takes ownership.
/** Feature state and API loading. Clear scoped data when its route or session changes. */
import { apiFetch } from "@/lib/api-client";
import { create } from "zustand";
let requestVersion = 0;

export type Provider = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  profileImage: string | null;
  bio: string | null;
  city: string | null;
  experienceYears: number;
  isVerified: boolean;
};

export type ServiceProvider = {
  providerServiceId: string;
  priceAgorot: number;
  provider: Provider;
};

type ProvidersResponse = {
  providers: ServiceProvider[];
};

type ProviderStore = {
  providers: ServiceProvider[];

  isLoading: boolean;
  error: string | null;

  loadProviders: (serviceId: string) => Promise<void>;

  clearProviders: () => void;
};

export const useProviderStore = create<ProviderStore>((set) => ({
  providers: [],

  isLoading: false,
  error: null,

  loadProviders: async (serviceId) => {
    const version = ++requestVersion;
    set({
      isLoading: true,
      error: null,
    });

    try {
      const response = await apiFetch(`/api/services/${serviceId}/providers`);

      if (!response.ok) {
        throw new Error(`Failed to load providers (${response.status})`);
      }

      const data = (await response.json()) as ProvidersResponse;
      if (version !== requestVersion) return;

      set({
        providers: data.providers,
      });
    } catch (error) {
      if (version !== requestVersion) return;
      reportError(error, "LOAD PROVIDERS ERROR:");

      set({
        providers: [],
        error: "Failed to load service providers",
      });
    } finally {
      if (version === requestVersion) {
        set({
          isLoading: false,
        });
      }
    }
  },

  clearProviders: () => {
    ++requestVersion;
    set({
      isLoading: false,
      providers: [],
      error: null,
    });
  },
}));
