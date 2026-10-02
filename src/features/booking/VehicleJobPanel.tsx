import { useAuth } from "@clerk/expo";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { apiFetch } from "@/lib/api-client";
import {
  VEHICLE_PHASES,
  vehicleLabels,
  type VehicleJob,
} from "@/domain/vehicle-job";
import { normalizeDigits } from "@/domain/local-digits";
import { formatPrice } from "@/config/market";

/** Both actors use the same progress view; the server independently determines the actor. */
export function VehicleJobPanel({
  bookingId,
  bookingStatus,
  onComplete,
}: {
  bookingId: string;
  bookingStatus: string;
  onComplete?: () => void;
}) {
  const { getToken, userId } = useAuth();
  const { i18n } = useTranslation();
  const ar = i18n.language.startsWith("ar");
  const owner = useRef(userId);
  owner.current = userId;
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const [job, setJob] = useState<
    (VehicleJob & { providerActor: boolean }) | null
  >(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const lock = useRef(false);
  const generation = useRef(0);
  const url = `/api/bookings/${bookingId}/vehicle`;
  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(false);
      setConfirm(false);
      try {
        const token = await tokenRef.current();
        const r = await apiFetch(url, {
          signal,
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!r.ok) throw new Error("Vehicle unavailable");
        const data = await r.json();
        if (!signal.aborted) setJob(data.vehicle);
      } catch {
        if (!signal.aborted) setError(true);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [url],
  );
  useEffect(() => {
    const abort = new AbortController();
    const scope = generation;
    ++scope.current;
    void load(abort.signal);
    return () => {
      abort.abort();
      ++scope.current;
    };
  }, [load, refresh, bookingStatus, userId]);
  async function change(action: string) {
    if (!job || lock.current) return;
    const version = generation.current;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      const token = await tokenRef.current();
      if (!token || owner.current !== userId || version !== generation.current)
        return;
      const r = await apiFetch(url, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action,
          version: job.version,
          ...(action === "quote"
            ? {
                quoteAgorot: Math.round(Number(normalizeDigits(amount)) * 100),
                quoteNote: note.trim(),
              }
            : {}),
        }),
      });
      if (!r.ok) throw new Error("Vehicle changed");
      const data = await r.json();
      if (version === generation.current) {
        setJob(data.vehicle);
        setConfirm(false);
      }
    } catch {
      if (version === generation.current) setError(true);
    } finally {
      lock.current = false;
      if (version === generation.current) setBusy(false);
    }
  }
  const button = (label: string, action: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy || loading}
      onPress={action}
      style={{
        backgroundColor: "#2563EB",
        minHeight: 48,
        borderRadius: 12,
        justifyContent: "center",
        alignItems: "center",
        marginTop: 12,
        opacity: disabled || busy || loading ? 0.5 : 1,
      }}
    >
      <Text style={{ color: "white", fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
  const text = {
    textAlign: ar ? ("right" as const) : ("left" as const),
    color: "#334155",
    lineHeight: 24,
  };
  const next = job
    ? (
        {
          awaiting_pickup: "picked_up",
          picked_up: "diagnosing",
          repairing: "returning",
          quote_declined: "returning",
          returning: "delivered",
        } as Record<string, string>
      )[job.status]
    : null;
  const numericAmount = Number(normalizeDigits(amount));
  const phases = VEHICLE_PHASES.filter((phase) =>
    job?.declinedAt
      ? phase !== "quote_pending" && phase !== "repairing"
      : phase !== "quote_declined",
  );
  return (
    <View
      style={{
        backgroundColor: "#EFF6FF",
        borderRadius: 20,
        padding: 18,
        marginTop: 18,
      }}
    >
      <Text style={{ ...text, fontWeight: "800", fontSize: 18 }}>
        {ar ? "رحلة سيارتك" : "Your vehicle journey"}
      </Text>
      {loading ? (
        <ActivityIndicator color="#2563EB" style={{ margin: 15 }} />
      ) : null}
      {job ? (
        <>
          <Text style={{ ...text, marginTop: 10 }}>
            {job.makeModel} · {job.plate}
          </Text>
          <Text style={text}>{job.problem}</Text>
          <Text style={text}>
            {ar ? "الإرجاع: " : "Return to: "}
            {job.returnAddress}
          </Text>
          {phases.map((phase, index) => (
            <Text
              key={phase}
              style={{
                ...text,
                marginTop: 8,
                color:
                  index <= phases.indexOf(job.status) ? "#1D4ED8" : "#64748B",
                fontWeight: phase === job.status ? "800" : "400",
              }}
            >
              {index + 1}. {vehicleLabels[phase][ar ? "ar" : "en"]}
            </Text>
          ))}
          {job.declinedAt ? (
            <Text style={{ ...text, color: "#B91C1C", marginTop: 12 }}>
              {ar
                ? "تم رفض عرض الإصلاح. ما في موافقة على تكلفة الإصلاح؛ يرجّع المزود السيارة، وتبقى أجور الاستلام والفحص المتفق عليها."
                : "Repair declined. The repair amount is not approved. The provider returns the vehicle; agreed pickup and diagnosis charges still apply."}
            </Text>
          ) : null}
          {job.quoteAgorot !== null ? (
            <View
              style={{
                backgroundColor: "white",
                borderRadius: 14,
                padding: 14,
                marginTop: 14,
              }}
            >
              <Text style={{ ...text, fontWeight: "800" }}>
                {ar ? "الإصلاح الإضافي: " : "Additional repair: "}
                {formatPrice(job.quoteAgorot, ar ? "ar" : "en")}
              </Text>
              <Text style={text}>{job.quoteNote}</Text>
              <Text style={text}>
                {job.approvedAt
                  ? ar
                    ? "تمت الموافقة على هذا العرض."
                    : "This quote was approved."
                  : ar
                    ? "هذا المبلغ إضافي لسعر الاستلام والفحص. ما بنبدأ الإصلاح بدون موافقتك."
                    : "This is additional to pickup and diagnosis. Repair starts after your approval."}
              </Text>
            </View>
          ) : null}
          {bookingStatus === "in_progress" &&
          !job.providerActor &&
          job.status === "quote_pending" ? (
            <>
              {confirm ? (
                <Text style={{ ...text, marginTop: 12 }}>
                  {ar
                    ? "بتأكيدك، توافق على الأعمال والمبلغ المعروضين أعلاه. إذا ما بدك الإصلاح، تواصل مع الدعم لترتيب الإرجاع."
                    : "Confirm to approve the work and amount above. Contact support to arrange return if you decline the repair."}
                </Text>
              ) : null}
              {button(
                confirm
                  ? ar
                    ? "تأكيد الموافقة على السعر"
                    : "Confirm quote approval"
                  : ar
                    ? "مراجعة والموافقة على العرض"
                    : "Review and approve quote",
                () =>
                  confirm ? void change("approve_quote") : setConfirm(true),
              )}
              <Pressable
                accessibilityRole="button"
                disabled={busy || loading}
                onPress={() => void change("decline_quote")}
                style={{
                  minHeight: 48,
                  justifyContent: "center",
                  alignItems: "center",
                  marginTop: 8,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "#CBD5E1",
                }}
              >
                <Text style={{ color: "#334155", fontWeight: "700" }}>
                  {ar
                    ? "رفض الإصلاح وطلب الإرجاع"
                    : "Decline repair and request return"}
                </Text>
              </Pressable>
            </>
          ) : null}
          {bookingStatus === "in_progress" &&
          job.providerActor &&
          ["diagnosing", "quote_pending"].includes(job.status) ? (
            <View style={{ marginTop: 14 }}>
              <Text style={text}>
                {ar
                  ? "مبلغ الإصلاح الإضافي بالشيكل"
                  : "Additional repair amount in ILS"}
              </Text>
              <TextInput
                accessibilityLabel={
                  ar ? "سعر الإصلاح بالشيكل" : "Repair price in ILS"
                }
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                maxLength={12}
                editable={!busy}
                style={{
                  backgroundColor: "white",
                  minHeight: 48,
                  padding: 12,
                  borderRadius: 12,
                }}
              />
              <Text style={{ ...text, marginTop: 10 }}>
                {ar
                  ? "الأعمال وقطع الغيار ومدة الإصلاح المتوقعة"
                  : "Work, parts and estimated repair duration"}
              </Text>
              <TextInput
                accessibilityLabel={
                  ar ? "تفاصيل عرض الإصلاح" : "Repair quote details"
                }
                value={note}
                onChangeText={setNote}
                maxLength={2000}
                multiline
                editable={!busy}
                style={{
                  ...text,
                  backgroundColor: "white",
                  minHeight: 96,
                  padding: 12,
                  borderRadius: 12,
                  textAlignVertical: "top",
                }}
              />
              {button(
                ar ? "إرسال عرض للموافقة" : "Send quote for approval",
                () => void change("quote"),
                !amount.trim() ||
                  !Number.isFinite(numericAmount) ||
                  numericAmount < 0 ||
                  numericAmount > 1000000 ||
                  !/^\d+(\.\d{1,2})?$/.test(normalizeDigits(amount)) ||
                  note.trim().length < 10,
              )}
            </View>
          ) : null}
          {bookingStatus === "in_progress" && job.providerActor && next
            ? button(
                ar
                  ? `تسجيل: ${vehicleLabels[next as keyof typeof vehicleLabels].ar}`
                  : `Record: ${vehicleLabels[next as keyof typeof vehicleLabels].en}`,
                () => void change(next),
              )
            : null}
          {bookingStatus === "in_progress" &&
          job.providerActor &&
          job.status === "delivered" &&
          onComplete
            ? button(
                ar
                  ? "إكمال الحجز بعد الإرجاع"
                  : "Complete booking after return",
                onComplete,
              )
            : null}
        </>
      ) : null}
      {busy ? (
        <ActivityIndicator color="#2563EB" style={{ marginTop: 12 }} />
      ) : null}
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{ ...text, color: "#B91C1C", marginTop: 12 }}
        >
          {ar
            ? "تعذر تحديث الحالة. حدّث البيانات وراجع آخر حالة قبل المحاولة."
            : "Unable to update. Refresh and review the latest status before retrying."}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        disabled={busy || loading}
        onPress={() => setRefresh((n) => n + 1)}
        style={{
          minHeight: 44,
          justifyContent: "center",
          alignItems: "center",
          marginTop: 8,
        }}
      >
        <Text style={{ color: "#1D4ED8", fontWeight: "700" }}>
          {ar ? "تحديث المتابعة" : "Refresh progress"}
        </Text>
      </Pressable>
    </View>
  );
}
