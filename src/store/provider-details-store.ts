import { reportError } from "@/lib/monitoring";
// Invalidate in-flight responses when a newer request or route/session reset takes ownership.
/** Feature state and API loading. Clear scoped data when its route or session changes. */
import { apiFetch } from "@/lib/api-client";
import { create } from "zustand";
let requestVersion = 0;

export type ProviderDetails = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  profileImage: string | null;
  bio: string | null;
  city: string | null;
  experienceYears: number;
  isVerified: boolean;
  isActive: boolean;
};

export type ProviderService = {
  providerServiceId: string;
  priceAgorot: number;

  service: {
    id: string;
    categoryId: string;
    name: string;
    slug: string;
    description: string | null;
    icon: string | null;
  };
};

type ProviderDetailsResponse = {
  provider: ProviderDetails;
  services: ProviderService[];
  availability: ProviderAvailability[];
};

type ProviderDetailsStore = {
  provider: ProviderDetails | null;
  services: ProviderService[];
  availability: ProviderAvailability[];

  isLoading: boolean;
  error: string | null;

  loadProvider: (providerId: string) => Promise<void>;

  clearProvider: () => void;
};

export type ProviderAvailability = {
  id: string;
  dayOfWeek: number;
  startTime: string | null;
  endTime: string | null;
  isAvailable: boolean;
};

export const useProviderDetailsStore = create<ProviderDetailsStore>((set) => ({
  provider: null,
  services: [],
  availability: [],

  isLoading: false,
  error: null,

  loadProvider: async (providerId) => {
    const version = ++requestVersion;
    set({
      isLoading: true,
      error: null,
    });

    try {
      const response = await apiFetch(`/api/providers/${providerId}`);

      if (!response.ok) {
        throw new Error(`Failed to load provider (${response.status})`);
      }

      const data = (await response.json()) as ProviderDetailsResponse;
      if (version !== requestVersion) return;

      set({
        provider: data.provider,
        services: data.services,
        availability: data.availability,
      });
    } catch (error) {
      if (version !== requestVersion) return;
      reportError(error, "LOAD PROVIDER ERROR:");

      set({
        provider: null,
        services: [],
        availability: [],
        error: "Failed to load provider details",
      });
    } finally {
      if (version === requestVersion) {
        set({
          isLoading: false,
        });
      }
    }
  },

  clearProvider: () => {
    ++requestVersion;
    set({
      isLoading: false,
      provider: null,
      services: [],
      availability: [],
      error: null,
    });
  },
}));
