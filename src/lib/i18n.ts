import en from "@/locales/en";
import ar from "@/locales/ar";
/* eslint-disable import/no-named-as-default-member */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";

import i18n from "i18next";
import { initReactI18next } from "react-i18next";

export type AppLanguage = "en" | "ar";

const LANGUAGE_KEY = "app_language";

// ========================================
// TRANSLATIONS
// ========================================

const resources = { en: { translation: en }, ar: { translation: ar } };

// ========================================
// DEFAULT LANGUAGE
// ========================================

const deviceLanguage = Localization.getLocales()[0]?.languageCode;

const defaultLanguage: AppLanguage = deviceLanguage === "ar" ? "ar" : "en";

// ========================================
// INIT
// ========================================

i18n.use(initReactI18next).init({
  resources,

  lng: defaultLanguage,

  fallbackLng: "en",

  interpolation: {
    escapeValue: false,
  },

  react: {
    useSuspense: false,
  },
});

// ========================================
// LOAD SAVED LANGUAGE
// ========================================

export const loadSavedLanguage = async () => {
  try {
    const saved = await AsyncStorage.getItem(LANGUAGE_KEY);

    if (saved === "ar" || saved === "en") {
      await i18n.changeLanguage(saved);

      return saved;
    }

    return defaultLanguage;
  } catch (error) {
    console.error("LOAD LANGUAGE ERROR:", error);

    return defaultLanguage;
  }
};

// ========================================
// CHANGE LANGUAGE
// ========================================

export const changeAppLanguage = async (language: AppLanguage) => {
  await AsyncStorage.setItem(LANGUAGE_KEY, language);

  await i18n.changeLanguage(language);
};

export const isArabic = () => i18n.language === "ar";

export default i18n;
