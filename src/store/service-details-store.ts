import { reportError } from "@/lib/monitoring";
// Invalidate in-flight responses when a newer request or route/session reset takes ownership.
/** Feature state and API loading. Clear scoped data when its route or session changes. */
import { apiFetch } from "@/lib/api-client";
import { create } from "zustand";
let requestVersion = 0;

export type ServiceDetails = {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ServiceCategory = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
};

type ServiceDetailsResponse = {
  service: ServiceDetails;
  category: ServiceCategory;
};

type ServiceDetailsStore = {
  service: ServiceDetails | null;
  category: ServiceCategory | null;

  isLoading: boolean;
  error: string | null;

  loadService: (serviceId: string) => Promise<void>;
  clearService: () => void;
};

export const useServiceDetailsStore = create<ServiceDetailsStore>((set) => ({
  service: null,
  category: null,

  isLoading: false,
  error: null,

  loadService: async (serviceId) => {
    const version = ++requestVersion;
    set({
      isLoading: true,
      error: null,
    });

    try {
      const response = await apiFetch(`/api/services/${serviceId}`);

      const text = await response.text();

      if (!response.ok) {
        throw new Error(`Failed to load service (${response.status})`);
      }

      const data = JSON.parse(text) as ServiceDetailsResponse;
      if (version !== requestVersion) return;

      set({
        service: data.service,
        category: data.category,
      });
    } catch (error) {
      if (version !== requestVersion) return;
      reportError(error, "LOAD SERVICE DETAILS ERROR:");

      set({
        error: "Failed to load service details",
      });
    } finally {
      if (version === requestVersion) {
        set({
          isLoading: false,
        });
      }
    }
  },

  clearService: () => {
    ++requestVersion;
    set({
      isLoading: false,
      service: null,
      category: null,
      error: null,
    });
  },
}));
