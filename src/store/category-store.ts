import i18n from "@/lib/i18n";
import { reportError } from "@/lib/monitoring";
/** Feature state and API loading. Clear scoped data when its route or session changes. */
import { apiFetch } from "@/lib/api-client";
import { create } from "zustand";

export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  servicesCount: number;
  createdAt: string;
  updatedAt: string;
};

type CategoriesResponse = {
  categories: Category[];
};

type CategoryStore = {
  categories: Category[];
  isLoading: boolean;
  error: string | null;

  loadCategories: () => Promise<void>;
};

let requestVersion = 0;
let loadedLanguage = "";
let loadedAt = 0;
let pending: { language: string; promise: Promise<void> } | null = null;

/** Share catalog reads between tabs and invalidate the cache when language changes. */
export const useCategoryStore = create<CategoryStore>((set) => ({
  categories: [],
  isLoading: false,
  error: null,

  loadCategories: () => {
    const language = i18n.resolvedLanguage || i18n.language;
    if (loadedLanguage === language && Date.now() - loadedAt < 300000)
      return Promise.resolve();
    if (pending?.language === language) return pending.promise;
    const version = ++requestVersion;
    const promise = (async () => {
      set({
        isLoading: true,
        error: null,
      });

      try {
        const response = await apiFetch("/api/categories");

        const text = await response.text();

        if (!response.ok) {
          throw new Error(`Failed to load categories (${response.status})`);
        }

        const data = JSON.parse(text) as CategoriesResponse;
        if (version !== requestVersion) return;
        loadedLanguage = language;
        loadedAt = Date.now();

        set({
          categories: data.categories,
        });
      } catch (error) {
        if (version !== requestVersion) return;
        reportError(error, "LOAD CATEGORIES ERROR:");

        set({
          error: "Failed to load categories",
        });
      } finally {
        if (version !== requestVersion) return;
        pending = null;
        set({
          isLoading: false,
        });
      }
    })();
    pending = { language, promise };
    return promise;
  },
}));
