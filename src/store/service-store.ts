import { reportError } from "@/lib/monitoring";
// Invalidate in-flight responses when a newer request or route/session reset takes ownership.
/** Feature state and API loading. Clear scoped data when its route or session changes. */
import { apiFetch } from "@/lib/api-client";
import { create } from "zustand";
let requestVersion = 0;

export type Service = {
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
  description: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type CategoryServicesResponse = {
  category: ServiceCategory;
  services: Service[];
};

type ServiceStore = {
  category: ServiceCategory | null;
  services: Service[];
  isLoading: boolean;
  error: string | null;

  loadCategoryServices: (categoryId: string) => Promise<void>;

  clearCategoryServices: () => void;
};

export const useServiceStore = create<ServiceStore>((set) => ({
  category: null,
  services: [],
  isLoading: false,
  error: null,

  loadCategoryServices: async (categoryId) => {
    const version = ++requestVersion;
    set({
      isLoading: true,
      error: null,
    });

    try {
      const response = await apiFetch(`/api/categories/${categoryId}/services`);

      const text = await response.text();

      if (!response.ok) {
        throw new Error(`Failed to load services (${response.status})`);
      }

      const data = JSON.parse(text) as CategoryServicesResponse;
      if (version !== requestVersion) return;

      set({
        category: data.category,
        services: data.services,
      });
    } catch (error) {
      if (version !== requestVersion) return;
      reportError(error, "LOAD CATEGORY SERVICES ERROR:");

      set({
        error: "Failed to load services",
      });
    } finally {
      if (version === requestVersion) {
        set({
          isLoading: false,
        });
      }
    }
  },

  clearCategoryServices: () => {
    ++requestVersion;
    set({
      isLoading: false,
      category: null,
      services: [],
      error: null,
    });
  },
}));
