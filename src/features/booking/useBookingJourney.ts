import { useAuth, useUser } from "@clerk/expo";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiFetch } from "@/lib/api-client";
import {
  buildTimeSlots,
  isFutureSlot,
  marketClock,
  slotsOverlap,
} from "@/domain/booking-rules";
import type {
  ServiceDetails,
  ServiceCategory,
} from "@/store/service-details-store";
import type { ServiceProvider } from "@/store/provider-store";
import type { ProviderAvailability } from "@/store/provider-details-store";
import type { GeoPoint } from "@/domain/location";
import { normalizeDigits } from "@/domain/local-digits";

/** One route owns the complete request. Abort superseded loads; retry reads, never automatically repeat writes. */
export function useBookingJourney(
  serviceId: string,
  preferredProviderId?: string,
) {
  const { getToken, userId } = useAuth();
  const { user } = useUser();
  const { i18n } = useTranslation();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const owner = useRef(userId);
  owner.current = userId;
  const requestScope = useRef(0);
  const [service, setService] = useState<ServiceDetails | null>(null);
  const [category, setCategory] = useState<ServiceCategory | null>(null);
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [selected, setSelected] = useState<ServiceProvider | null>(null);
  const [schedule, setSchedule] = useState<ProviderAvailability[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleError, setScheduleError] = useState(false);
  const [date, setDateState] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [booked, setBooked] = useState<string[]>([]);
  const [slotLoading, setSlotLoading] = useState(false);
  const [slotError, setSlotError] = useState(false);
  const [slotRefresh, setSlotRefresh] = useState(0);
  const [location, setLocation] = useState<GeoPoint | null>(null);
  const [returnLocation, setReturnLocation] = useState<GeoPoint | null>(null);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState(
    user?.primaryPhoneNumber?.phoneNumber ?? "",
  );
  const [notes, setNotes] = useState("");
  const [makeModel, setMakeModel] = useState("");
  const [plate, setPlate] = useState("");
  const [problem, setProblem] = useState("");
  const [returnAddress, setReturnAddress] = useState("");
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const lock = useRef(false);
  const vehicle = service?.slug === "car-pickup-repair-return";
  useEffect(() => {
    const abort = new AbortController();
    const scope = requestScope;
    ++scope.current;
    setLoading(true);
    setError(false);
    setSelected(null);
    setDateState(null);
    setTime(null);
    setStep(0);
    void Promise.all([
      apiFetch(`/api/services/${serviceId}`, { signal: abort.signal }),
      apiFetch(`/api/services/${serviceId}/providers`, {
        signal: abort.signal,
      }),
    ])
      .then(async ([s, p]) => {
        if (!s.ok || !p.ok) throw new Error("Unavailable service");
        const [details, list] = await Promise.all([s.json(), p.json()]);
        if (abort.signal.aborted) return;
        setService(details.service);
        setCategory(details.category);
        setProviders(list.providers);
        const preferred = list.providers.find(
          (entry: ServiceProvider) => entry.provider.id === preferredProviderId,
        );
        if (preferred) {
          setSelected(preferred);
          setStep(1);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => {
      abort.abort();
      ++scope.current;
    };
  }, [serviceId, preferredProviderId, refresh, i18n.language]);
  useEffect(() => {
    if (!selected) return;
    const abort = new AbortController();
    setSchedule([]);
    setScheduleLoading(true);
    setScheduleError(false);
    void apiFetch(`/api/providers/${selected.provider.id}`, {
      signal: abort.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error("Unavailable provider");
        const data = await r.json();
        if (!abort.signal.aborted) setSchedule(data.availability);
      })
      .catch(() => {
        if (!abort.signal.aborted) setScheduleError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setScheduleLoading(false);
      });
    return () => abort.abort();
  }, [selected]);
  useEffect(() => {
    setBooked([]);
    if (!selected || !date) return;
    const abort = new AbortController();
    setSlotLoading(true);
    setSlotError(false);
    void (async () => {
      const token = await tokenRef.current();
      if (!token) throw new Error("Sign in required");
      const r = await apiFetch(
        `/api/bookings?providerId=${encodeURIComponent(selected.provider.id)}&bookingDate=${date}`,
        { signal: abort.signal, headers: { Authorization: `Bearer ${token}` } },
      );
      if (!r.ok) throw new Error("Availability unavailable");
      const data = await r.json();
      if (!abort.signal.aborted) {
        setBooked(data.bookedTimes);
        setTime((current) =>
          current &&
          data.bookedTimes.some((t: string) => slotsOverlap(t, current))
            ? null
            : current,
        );
      }
    })()
      .catch(() => {
        if (!abort.signal.aborted) setSlotError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setSlotLoading(false);
      });
    return () => abort.abort();
  }, [selected, date, slotRefresh, userId]);
  const days = useMemo(() => {
    const today = marketClock().date;
    return Array.from({ length: 14 }, (_, index) => {
      const d = new Date(`${today}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + index);
      const day = d.toISOString().slice(0, 10);
      const hours = schedule.find(
        (row) => row.dayOfWeek === d.getUTCDay() && row.isAvailable,
      );
      return {
        date: day,
        enabled: Boolean(
          hours?.startTime &&
          hours?.endTime &&
          buildTimeSlots(
            hours.startTime.slice(0, 5),
            hours.endTime.slice(0, 5),
          ).some((t) => isFutureSlot(day, t)),
        ),
        label: new Intl.DateTimeFormat(
          i18n.language.startsWith("ar") ? "ar-PS" : "en-GB",
          { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" },
        ).format(d),
      };
    });
  }, [schedule, i18n.language]);
  const slots = useMemo(() => {
    if (!date) return [];
    const day = new Date(`${date}T12:00:00Z`).getUTCDay();
    const hours = schedule.find(
      (row) => row.dayOfWeek === day && row.isAvailable,
    );
    return hours?.startTime && hours.endTime
      ? buildTimeSlots(
          hours.startTime.slice(0, 5),
          hours.endTime.slice(0, 5),
        ).filter((t) => isFutureSlot(date, t))
      : [];
  }, [date, schedule]);
  const normalizedPhone = normalizeDigits(phone).replace(/[\s()-]/g, "");
  const validDetails = Boolean(
    selected &&
    date &&
    time &&
    slots.includes(time) &&
    isFutureSlot(date, time) &&
    !booked.some((t) => slotsOverlap(t, time)) &&
    !slotLoading &&
    !slotError &&
    !scheduleLoading &&
    !scheduleError &&
    address.trim().length >= 5 &&
    /^\+[1-9]\d{7,14}$/.test(normalizedPhone) &&
    (!vehicle ||
      (makeModel.trim().length >= 2 &&
        plate.trim().length >= 2 &&
        problem.trim().length >= 10)),
  );
  function selectProvider(entry: ServiceProvider) {
    setSelected(entry);
    setDateState(null);
    setTime(null);
    setSubmitError(null);
  }
  function setDate(value: string) {
    setDateState(value);
    setTime(null);
    setSubmitError(null);
  }
  async function submit() {
    if (lock.current || !validDetails || !selected || !service || !userId)
      return;
    const scope = requestScope.current;
    lock.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const token = await tokenRef.current();
      if (owner.current !== userId || requestScope.current !== scope || !token)
        return;
      const r = await apiFetch("/api/bookings", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          providerId: selected.provider.id,
          serviceId: service.id,
          bookingDate: date,
          startTime: time,
          address: address.trim(),
          location,
          returnLocation: vehicle ? returnLocation : null,
          contactPhone: normalizedPhone,
          notes: notes.trim(),
          ...(vehicle
            ? {
                vehicle: {
                  makeModel: makeModel.trim(),
                  plate: normalizeDigits(plate).trim(),
                  problem: problem.trim(),
                  returnAddress: returnAddress.trim() || address.trim(),
                },
              }
            : {}),
        }),
      });
      const data = await r.json();
      if (owner.current !== userId || requestScope.current !== scope) return;
      if (!r.ok) {
        if (r.status === 409) {
          setTime(null);
          setSlotRefresh((n) => n + 1);
          setStep(1);
          setSubmitError(
            i18n.language.startsWith("ar")
              ? "الموعد انحجز للتو. اختار وقتًا آخر."
              : "That slot was just booked. Choose another time.",
          );
        } else
          setSubmitError(
            i18n.language.startsWith("ar")
              ? "تعذر إرسال الطلب. راجع المعلومات وحاول مجددًا."
              : "Unable to send the request. Review your details and try again.",
          );
        return;
      }
      setBookingId(data.booking.id);
    } catch {
      if (owner.current !== userId || requestScope.current !== scope) return;
      setSubmitError(
        i18n.language.startsWith("ar")
          ? "الاتصال انقطع. افحص حجوزاتي قبل إعادة الطلب لتجنب التكرار."
          : "Connection lost. Check My bookings before resubmitting to avoid duplicates.",
      );
    } finally {
      lock.current = false;
      if (requestScope.current === scope) setSubmitting(false);
    }
  }
  return {
    service,
    category,
    providers,
    selected,
    selectProvider,
    loading,
    error,
    retry: () => setRefresh((n) => n + 1),
    scheduleLoading,
    scheduleError,
    days,
    date,
    setDate,
    time,
    setTime,
    slots,
    booked,
    slotLoading,
    slotError,
    retrySlots: () => setSlotRefresh((n) => n + 1),
    address,
    setAddress,
    location,
    setLocation,
    returnLocation,
    setReturnLocation,
    phone,
    setPhone,
    notes,
    setNotes,
    makeModel,
    setMakeModel,
    plate,
    setPlate,
    problem,
    setProblem,
    returnAddress,
    setReturnAddress,
    vehicle,
    step,
    setStep,
    validDetails,
    submit,
    submitting,
    submitError,
    bookingId,
  };
}
