import { reportError } from "@/lib/monitoring";
/** Provider onboarding state, validation, and persistence; presentation stays in the route. */
import { apiFetch } from "@/lib/api-client";
import { useAuth, useUser } from "@clerk/expo";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  createDefaultSchedule,
  WEEK_DAYS,
  type ProviderApplication,
  type AvailableService,
  type SelectedServiceMap,
  type WorkingDay,
} from "./application-model";

export function useProviderApplication() {
  const { user } = useUser();

  const { getToken, isLoaded } = useAuth();

  const { t, i18n } = useTranslation();

  // ========================================
  // LANGUAGE
  // ========================================

  const isArabic = (i18n.resolvedLanguage || i18n.language).startsWith("ar");

  const textDirection = {
    textAlign: isArabic ? ("right" as const) : ("left" as const),
  };

  const rowDirection = {
    flexDirection: isArabic ? ("row-reverse" as const) : ("row" as const),
  };

  // ========================================
  // LOAD GUARD
  // ========================================

  const loadedForUser = useRef<string | null>(null);

  // ========================================
  // STATES
  // ========================================

  const [isSubmitting, setIsSubmitting] = useState(false);

  // PERSONAL INFORMATION

  const [fullName, setFullName] = useState("");

  const [phone, setPhone] = useState("");

  const [email, setEmail] = useState("");

  const [city, setCity] = useState("");

  const [experienceYears, setExperienceYears] = useState("");

  const [bio, setBio] = useState("");

  // APPLICATION

  const [application, setApplication] = useState<ProviderApplication | null>(
    null,
  );

  const [isLoading, setIsLoading] = useState(true);

  const [isSaving, setIsSaving] = useState(false);

  const [personalSaved, setPersonalSaved] = useState(false);

  // SERVICES

  const [availableServices, setAvailableServices] = useState<
    AvailableService[]
  >([]);

  const [selectedServices, setSelectedServices] = useState<SelectedServiceMap>(
    {},
  );

  const [servicesLoaded, setServicesLoaded] = useState(false);

  const [servicesSaving, setServicesSaving] = useState(false);

  const [servicesSaved, setServicesSaved] = useState(false);

  // WORKING HOURS

  const [workingHours, setWorkingHours] = useState<WorkingDay[]>(() =>
    createDefaultSchedule(),
  );

  const [availabilityLoaded, setAvailabilityLoaded] = useState(false);

  const [availabilitySaving, setAvailabilitySaving] = useState(false);

  const [availabilitySaved, setAvailabilitySaved] = useState(false);

  // ERROR

  const [error, setError] = useState<string | null>(null);

  // ========================================
  // TRANSLATION HELPERS
  // ========================================

  const getServiceName = (item: AvailableService) =>
    t(`db.services.${item.serviceSlug}.name`, {
      defaultValue: item.serviceName,
    });

  const getServiceDescription = (item: AvailableService) => {
    if (!item.serviceDescription) {
      return null;
    }

    return t(`db.services.${item.serviceSlug}.description`, {
      defaultValue: item.serviceDescription,
    });
  };

  const getCategoryName = (slug: string, name: string) =>
    t(`db.categories.${slug}.name`, {
      defaultValue: name,
    });

  const getDayKey = (dayOfWeek: number) => {
    const keys = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];

    return keys[dayOfWeek];
  };

  const getDayName = (dayOfWeek: number) =>
    t(`weekdays.${getDayKey(dayOfWeek)}`);

  const localizeServerError = useCallback(
    (message: string | null | undefined, fallbackKey: string) => {
      if (!message) {
        return t(fallbackKey);
      }

      const normalized = message.trim().toLowerCase();

      const map: Record<string, string> = {
        "authentication required":
          "becomeProvider.errors.authenticationRequired",

        unauthorized: "becomeProvider.errors.authenticationRequired",

        "full name is required": "becomeProvider.errors.fullNameRequired",

        "full name is required.": "becomeProvider.errors.fullNameRequired",

        "phone number is required": "becomeProvider.errors.phoneRequired",

        "phone number is required.": "becomeProvider.errors.phoneRequired",

        "city is required": "becomeProvider.errors.cityRequired",

        "city is required.": "becomeProvider.errors.cityRequired",

        "invalid experience years": "becomeProvider.errors.invalidExperience",

        "please enter valid years of experience.":
          "becomeProvider.errors.invalidExperience",

        "select at least one service": "becomeProvider.errors.selectService",

        "select at least one service.": "becomeProvider.errors.selectService",

        "enter a valid price for every service":
          "becomeProvider.errors.invalidPrice",

        "enter a valid price for every selected service.":
          "becomeProvider.errors.invalidPrice",

        "select at least one working day":
          "becomeProvider.errors.selectWorkingDay",

        "select at least one working day.":
          "becomeProvider.errors.selectWorkingDay",

        "save your services first.": "becomeProvider.errors.saveServicesFirst",

        "save your working hours first.":
          "becomeProvider.errors.saveHoursFirst",

        "save your personal information first":
          "becomeProvider.errors.savePersonalFirst",

        "application is already under review":
          "becomeProvider.errors.alreadyPending",

        "provider is already approved": "becomeProvider.errors.alreadyApproved",

        "provider account is already approved":
          "becomeProvider.errors.alreadyApproved",

        "provider application not found":
          "becomeProvider.errors.applicationNotFound",

        "complete your working hours": "becomeProvider.errors.completeHours",

        "all services must have a valid price":
          "becomeProvider.errors.invalidPrice",

        "one or more services are invalid":
          "becomeProvider.errors.invalidService",
      };

      const key = map[normalized];

      if (key) {
        return t(key);
      }

      if (normalized.includes("end time must be after start time")) {
        return t("becomeProvider.errors.endAfterStart");
      }

      if (
        normalized.includes("valid time") ||
        normalized.includes("invalid working time")
      ) {
        return t("becomeProvider.errors.invalidTime");
      }

      return t(fallbackKey);
    },
    [t],
  );

  // ========================================
  // LOAD SERVICES
  // ========================================

  const loadServices = useCallback(async () => {
    try {
      const token = await getToken();

      if (!token) {
        throw new Error("Authentication required");
      }

      const response = await apiFetch("/api/provider-application/services", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load services");
      }

      const servicesData = Array.isArray(data.availableServices)
        ? data.availableServices
        : [];

      const selectedData = Array.isArray(data.selectedServices)
        ? data.selectedServices
        : [];

      setAvailableServices(servicesData);

      const initial: SelectedServiceMap = {};

      for (const service of servicesData) {
        initial[service.serviceId] = {
          selected: false,

          price: "",
        };
      }

      for (const service of selectedData) {
        initial[service.serviceId] = {
          selected: true,

          price: String(service.priceAgorot / 100),
        };
      }

      setSelectedServices(initial);

      setServicesLoaded(true);

      setServicesSaved(selectedData.length > 0);
    } catch (err) {
      reportError(err, "LOAD SERVICES ERROR:");

      const message = err instanceof Error ? err.message : null;

      setError(
        localizeServerError(message, "becomeProvider.errors.loadServices"),
      );
    }
  }, [getToken, localizeServerError]);

  // ========================================
  // LOAD WORKING HOURS
  // ========================================

  const loadAvailability = useCallback(async () => {
    try {
      const token = await getToken();

      if (!token) {
        throw new Error("Authentication required");
      }

      const response = await apiFetch(
        "/api/provider-application/availability",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load working hours");
      }

      const rows = Array.isArray(data.availability) ? data.availability : [];

      const schedule = WEEK_DAYS.map((day) => {
        const existing = rows.find(
          (row: any) => Number(row.dayOfWeek) === day.dayOfWeek,
        );

        return {
          dayOfWeek: day.dayOfWeek,

          isAvailable: existing ? Boolean(existing.isAvailable) : false,

          startTime: existing?.startTime
            ? String(existing.startTime).slice(0, 5)
            : "09:00",

          endTime: existing?.endTime
            ? String(existing.endTime).slice(0, 5)
            : "17:00",
        };
      });

      setWorkingHours(schedule);

      setAvailabilityLoaded(true);

      setAvailabilitySaved(rows.length > 0);
    } catch (err) {
      reportError(err, "LOAD AVAILABILITY ERROR:");

      const message = err instanceof Error ? err.message : null;

      setError(localizeServerError(message, "becomeProvider.errors.loadHours"));
    }
  }, [getToken, localizeServerError]);

  // ========================================
  // LOAD APPLICATION
  // ========================================

  useEffect(() => {
    if (!isLoaded || !user?.id) {
      return;
    }

    if (loadedForUser.current === user.id) {
      return;
    }

    loadedForUser.current = user.id;

    const loadApplication = async () => {
      try {
        setIsLoading(true);

        setError(null);

        const token = await getToken();

        if (!token) {
          throw new Error("Authentication required");
        }

        const response = await apiFetch("/api/provider-application", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to load application");
        }

        const existing = data.application as ProviderApplication | null;

        setApplication(existing);

        if (existing) {
          setFullName(existing.fullName || "");

          setPhone(existing.phone || "");

          setEmail(existing.email || "");

          setCity(existing.city || "");

          setBio(existing.bio || "");

          setExperienceYears(String(existing.experienceYears ?? 0));

          if (
            existing.approvalStatus === "draft" ||
            existing.approvalStatus === "rejected"
          ) {
            await loadServices();

            await loadAvailability();
          }

          return;
        }

        setFullName(user.fullName || "");

        setEmail(user.primaryEmailAddress?.emailAddress || "");
      } catch (err) {
        reportError(err, "LOAD PROVIDER APPLICATION ERROR:");

        const message = err instanceof Error ? err.message : null;

        setError(
          localizeServerError(message, "becomeProvider.errors.loadApplication"),
        );

        loadedForUser.current = null;
      } finally {
        setIsLoading(false);
      }
    };

    loadApplication();
  }, [
    isLoaded,
    user?.id,
    user?.fullName,
    user?.primaryEmailAddress?.emailAddress,
    getToken,
    loadServices,
    loadAvailability,
    localizeServerError,
  ]);

  // ========================================
  // SAVE PERSONAL INFO
  // ========================================

  const handleSavePersonalInfo = async () => {
    if (!fullName.trim()) {
      setError(t("becomeProvider.errors.fullNameRequired"));

      return;
    }

    if (!phone.trim()) {
      setError(t("becomeProvider.errors.phoneRequired"));

      return;
    }

    if (!city.trim()) {
      setError(t("becomeProvider.errors.cityRequired"));

      return;
    }

    const years = Number(experienceYears || 0);

    if (!Number.isInteger(years) || years < 0 || years > 60) {
      setError(t("becomeProvider.errors.invalidExperience"));

      return;
    }

    try {
      setIsSaving(true);

      setPersonalSaved(false);

      setError(null);

      const token = await getToken();

      if (!token) {
        throw new Error("Authentication required");
      }

      const response = await apiFetch("/api/provider-application", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",

          Authorization: `Bearer ${token}`,
        },

        body: JSON.stringify({
          fullName,
          phone,
          email,
          city,
          bio,
          experienceYears: years,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to save application");
      }

      setApplication(data.application);

      setPersonalSaved(true);

      await loadServices();
    } catch (err) {
      reportError(err, "SAVE PROVIDER APPLICATION ERROR:");

      const message = err instanceof Error ? err.message : null;

      setError(
        localizeServerError(message, "becomeProvider.errors.saveApplication"),
      );
    } finally {
      setIsSaving(false);
    }
  };

  // ========================================
  // TOGGLE SERVICE
  // ========================================

  const toggleService = (serviceId: string) => {
    setServicesSaved(false);

    setSelectedServices((current) => ({
      ...current,

      [serviceId]: {
        selected: !current[serviceId]?.selected,

        price: current[serviceId]?.price || "",
      },
    }));
  };

  // ========================================
  // CHANGE PRICE
  // ========================================

  const changeServicePrice = (serviceId: string, value: string) => {
    const cleaned = value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");

    setServicesSaved(false);

    setSelectedServices((current) => ({
      ...current,

      [serviceId]: {
        selected: true,

        price: cleaned,
      },
    }));
  };

  // ========================================
  // SAVE SERVICES
  // ========================================

  const handleSaveServices = async () => {
    try {
      setError(null);

      setServicesSaved(false);

      const selections = availableServices
        .filter((service) => selectedServices[service.serviceId]?.selected)
        .map((service) => {
          const price = Number(selectedServices[service.serviceId]?.price);

          return {
            serviceId: service.serviceId,

            priceAgorot: Math.round(price * 100),
          };
        });

      if (selections.length === 0) {
        throw new Error("Select at least one service.");
      }

      const invalid = selections.some(
        (item) => !Number.isInteger(item.priceAgorot) || item.priceAgorot <= 0,
      );

      if (invalid) {
        throw new Error("Enter a valid price for every selected service.");
      }

      setServicesSaving(true);

      const token = await getToken();

      if (!token) {
        throw new Error("Authentication required");
      }

      const response = await apiFetch("/api/provider-application/services", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",

          Authorization: `Bearer ${token}`,
        },

        body: JSON.stringify({
          services: selections,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to save services");
      }

      setServicesSaved(true);

      await loadAvailability();
    } catch (err) {
      reportError(err, "SAVE PROVIDER SERVICES ERROR:");

      const message = err instanceof Error ? err.message : null;

      setError(
        localizeServerError(message, "becomeProvider.errors.saveServices"),
      );
    } finally {
      setServicesSaving(false);
    }
  };

  // ========================================
  // TOGGLE WORKING DAY
  // ========================================

  const toggleWorkingDay = (dayOfWeek: number) => {
    setAvailabilitySaved(false);

    setWorkingHours((current) =>
      current.map((day) =>
        day.dayOfWeek === dayOfWeek
          ? {
              ...day,

              isAvailable: !day.isAvailable,
            }
          : day,
      ),
    );
  };

  // ========================================
  // CHANGE WORKING TIME
  // ========================================

  const changeWorkingTime = (
    dayOfWeek: number,

    field: "startTime" | "endTime",

    value: string,
  ) => {
    const cleaned = value.replace(/[^0-9:]/g, "").slice(0, 5);

    setAvailabilitySaved(false);

    setWorkingHours((current) =>
      current.map((day) =>
        day.dayOfWeek === dayOfWeek
          ? {
              ...day,

              [field]: cleaned,
            }
          : day,
      ),
    );
  };

  // ========================================
  // SAVE WORKING HOURS
  // ========================================

  const handleSaveAvailability = async () => {
    try {
      setError(null);

      setAvailabilitySaved(false);

      const availableDays = workingHours.filter((day) => day.isAvailable);

      if (availableDays.length === 0) {
        throw new Error("Select at least one working day.");
      }

      const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

      for (const day of availableDays) {
        if (!timeRegex.test(day.startTime) || !timeRegex.test(day.endTime)) {
          setError(
            t("becomeProvider.errors.invalidTimeForDay", {
              day: getDayName(day.dayOfWeek),
            }),
          );

          return;
        }

        if (day.startTime >= day.endTime) {
          setError(
            t("becomeProvider.errors.endAfterStartForDay", {
              day: getDayName(day.dayOfWeek),
            }),
          );

          return;
        }
      }

      setAvailabilitySaving(true);

      const token = await getToken();

      if (!token) {
        throw new Error("Authentication required");
      }

      const response = await apiFetch(
        "/api/provider-application/availability",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",

            Authorization: `Bearer ${token}`,
          },

          body: JSON.stringify({
            schedule: workingHours.map((day) => ({
              dayOfWeek: day.dayOfWeek,

              isAvailable: day.isAvailable,

              startTime: day.isAvailable ? day.startTime : null,

              endTime: day.isAvailable ? day.endTime : null,
            })),
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to save working hours");
      }

      setAvailabilitySaved(true);
    } catch (err) {
      reportError(err, "SAVE PROVIDER AVAILABILITY ERROR:");

      const message = err instanceof Error ? err.message : null;

      setError(localizeServerError(message, "becomeProvider.errors.saveHours"));
    } finally {
      setAvailabilitySaving(false);
    }
  };

  // ========================================
  // SUBMIT APPLICATION
  // ========================================

  const handleSubmitApplication = async () => {
    try {
      setError(null);

      if (!servicesSaved) {
        throw new Error("Save your services first.");
      }

      if (!availabilitySaved) {
        throw new Error("Save your working hours first.");
      }

      setIsSubmitting(true);

      const token = await getToken();

      if (!token) {
        throw new Error("Authentication required");
      }

      const response = await apiFetch("/api/provider-application/submit", {
        method: "POST",

        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to submit application");
      }

      setApplication(data.application);
    } catch (err) {
      reportError(err, "SUBMIT APPLICATION ERROR:");

      const message = err instanceof Error ? err.message : null;

      setError(
        localizeServerError(message, "becomeProvider.errors.submitApplication"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // ========================================
  // CATEGORY GROUPS
  // ========================================

  const categoryGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        slug: string;
        name: string;
      }
    >();

    for (const item of availableServices) {
      map.set(item.categorySlug, {
        slug: item.categorySlug,

        name: item.categoryName,
      });
    }

    return Array.from(map.values());
  }, [availableServices]);

  return {
    t,
    isArabic,
    textDirection,
    rowDirection,
    isSubmitting,
    fullName,
    setFullName: (value: string) => {
      setFullName(value);
      setPersonalSaved(false);
    },
    phone,
    setPhone: (value: string) => {
      setPhone(value);
      setPersonalSaved(false);
    },
    email,
    setEmail: (value: string) => {
      setEmail(value);
      setPersonalSaved(false);
    },
    city,
    setCity: (value: string) => {
      setCity(value);
      setPersonalSaved(false);
    },
    experienceYears,
    setExperienceYears: (value: string) => {
      setExperienceYears(value);
      setPersonalSaved(false);
    },
    bio,
    setBio: (value: string) => {
      setBio(value);
      setPersonalSaved(false);
    },
    application,
    isLoading,
    isSaving,
    personalSaved,
    availableServices,
    selectedServices,
    servicesLoaded,
    servicesSaving,
    servicesSaved,
    workingHours,
    availabilityLoaded,
    availabilitySaving,
    availabilitySaved,
    error,
    getServiceName,
    getServiceDescription,
    getCategoryName,
    getDayName,
    handleSavePersonalInfo,
    toggleService,
    changeServicePrice,
    handleSaveServices,
    toggleWorkingDay,
    changeWorkingTime,
    handleSaveAvailability,
    handleSubmitApplication,
    categoryGroups,
  };
}
