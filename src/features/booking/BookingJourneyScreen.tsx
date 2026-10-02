import { FavoriteButton } from "@/features/favorites/FavoriteButton";
import { SavedAddresses } from "@/features/location/SavedAddresses";
import { LocationPicker } from "@/features/location/LocationPicker";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { CatalogPhoto } from "@/components/ui/CatalogPhoto";
import { formatPrice } from "@/config/market";
import { slotsOverlap } from "@/domain/booking-rules";
import { theme } from "@/theme/tokens";
import { useBookingJourney } from "./useBookingJourney";
import { useEffect, useRef } from "react";

/** Provider, appointment and confirmation stay in one route and preserve the draft when moving back. */
export function BookingJourneyScreen() {
  const { id, providerId } = useLocalSearchParams<{
    id: string;
    providerId?: string;
  }>();
  const journey = useBookingJourney(id, providerId);
  const scroll = useRef<ScrollView>(null);
  // A new step starts at its heading rather than keeping the provider-list scroll offset.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: true });
  }, [journey.step]);
  const { t, i18n } = useTranslation();
  const ar = i18n.language.startsWith("ar");
  const direction = { textAlign: ar ? ("right" as const) : ("left" as const) };
  const row = {
    flexDirection: ar ? ("row-reverse" as const) : ("row" as const),
  };
  const steps = ar
    ? ["مقدم الخدمة", "الموعد والتفاصيل", "المراجعة"]
    : ["Provider", "Date & details", "Review"];
  const serviceName = journey.service
    ? t(`db.services.${journey.service.slug}.name`, {
        defaultValue: journey.service.name,
      })
    : ar
      ? "حجز خدمة"
      : "Book a service";
  const field = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    maxLength: number,
    multiline = false,
  ) => (
    <View style={{ gap: 8 }}>
      <Text style={[styles.label, direction]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        maxLength={maxLength}
        multiline={multiline}
        editable={!journey.submitting}
        style={[
          styles.input,
          direction,
          multiline && { minHeight: 100, textAlignVertical: "top" },
        ]}
        placeholderTextColor={theme.colors.muted}
      />
    </View>
  );
  return (
    <SafeAreaView style={styles.page} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Button
            label={ar ? "رجوع" : "Back"}
            variant="secondary"
            disabled={journey.submitting}
            onPress={() => {
              if (journey.bookingId) router.replace("/bookings");
              else if (journey.step > 0) journey.setStep(journey.step - 1);
              else router.back();
            }}
          />
          {journey.bookingId ? (
            <View style={styles.success}>
              <Ionicons
                name="checkmark-circle"
                size={64}
                color={theme.colors.primary}
              />
              <Text style={styles.title}>
                {ar ? "طلبك صار عندنا." : "Your request is in."}
              </Text>
              <Text style={styles.body}>
                {ar
                  ? "بانتظار تأكيد مقدم الخدمة. تابع كل التحديثات من حجوزاتي."
                  : "Awaiting provider confirmation. Follow every update in My bookings."}
              </Text>
              <Button
                label={ar ? "متابعة الطلب" : "Follow your booking"}
                onPress={() =>
                  router.replace({
                    pathname: "/booking/details/[id]",
                    params: { id: journey.bookingId! },
                  })
                }
              />
              <Button
                variant="secondary"
                label={ar ? "العودة للرئيسية" : "Back home"}
                onPress={() => router.replace("/")}
              />
            </View>
          ) : (
            <>
              {journey.loading ? (
                <ActivityIndicator color={theme.colors.primary} />
              ) : journey.error ? (
                <Button label={t("common.retry")} onPress={journey.retry} />
              ) : (
                <>
                  <View style={[styles.service, row]}>
                    <CatalogPhoto
                      slug={journey.service?.slug ?? "cleaning"}
                      categorySlug={journey.category?.slug}
                      style={styles.servicePhoto}
                    />
                    <View style={{ flex: 1, gap: 6 }}>
                      <Text style={[styles.title, direction]}>
                        {serviceName}
                      </Text>
                      <Text numberOfLines={3} style={[styles.body, direction]}>
                        {journey.service
                          ? t(
                              `db.services.${journey.service.slug}.description`,
                              {
                                defaultValue: journey.service.description ?? "",
                              },
                            )
                          : ""}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.steps, row]}>
                    {steps.map((label, index) => (
                      <Pressable
                        key={label}
                        disabled={index > journey.step || journey.submitting}
                        onPress={() => journey.setStep(index)}
                        accessibilityRole="button"
                        accessibilityState={{
                          selected: index === journey.step,
                        }}
                        style={[
                          styles.step,
                          index === journey.step && styles.stepActive,
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "700",
                            color:
                              index === journey.step
                                ? "white"
                                : theme.colors.muted,
                          }}
                        >
                          {index + 1} · {label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  {journey.service && (
                    <FavoriteButton
                      key={journey.service.id}
                      serviceId={journey.service.id}
                    />
                  )}
                  {journey.step === 0 && (
                    <>
                      <Text style={[styles.heading, direction]}>
                        {ar ? "مين يناسبك؟" : "Who works for you?"}
                      </Text>
                      {!journey.providers.length && (
                        <Text style={[styles.body, direction]}>
                          {ar
                            ? "ما في مقدمي خدمة متاحين حاليًا. جرّب خدمة ثانية أو تابعنا لاحقًا."
                            : "No providers available yet. Try another service or check back later."}
                        </Text>
                      )}
                      {journey.providers.map((entry) => (
                        <Pressable
                          key={entry.provider.id}
                          accessibilityRole="radio"
                          accessibilityState={{
                            selected:
                              journey.selected?.provider.id ===
                              entry.provider.id,
                          }}
                          onPress={() => journey.selectProvider(entry)}
                          style={[
                            styles.card,
                            row,
                            journey.selected?.provider.id ===
                              entry.provider.id && styles.selected,
                          ]}
                        >
                          <View style={styles.avatar}>
                            <Text
                              style={{
                                fontSize: 24,
                                fontWeight: "800",
                                color: theme.colors.primary,
                              }}
                            >
                              {entry.provider.fullName[0]}
                            </Text>
                          </View>
                          <View style={{ flex: 1, gap: 5 }}>
                            <Text style={[styles.heading, direction]}>
                              {entry.provider.fullName}
                            </Text>
                            <Text style={[styles.body, direction]}>
                              {entry.provider.city}
                              {entry.provider.experienceYears > 0
                                ? ` · ${entry.provider.experienceYears} ${ar ? "سنوات خبرة" : "years experience"}`
                                : ""}
                            </Text>
                            <Text style={[styles.price, direction]}>
                              {formatPrice(entry.priceAgorot, i18n.language)}
                            </Text>
                            <Text style={[styles.small, direction]}>
                              {journey.vehicle
                                ? ar
                                  ? "رسوم الاستلام والفحص؛ الإصلاح بعرض منفصل"
                                  : "Collection/diagnosis; repair quoted separately"
                                : ar
                                  ? "السعر الأساسي للخدمة"
                                  : "Base service price"}
                            </Text>
                          </View>
                          <Ionicons
                            name={
                              journey.selected?.provider.id ===
                              entry.provider.id
                                ? "radio-button-on"
                                : "radio-button-off"
                            }
                            size={25}
                            color={theme.colors.primary}
                          />
                        </Pressable>
                      ))}
                      <Button
                        label={ar ? "حدد الموعد" : "Choose a date"}
                        disabled={!journey.selected}
                        onPress={() => journey.setStep(1)}
                      />
                    </>
                  )}
                  {journey.step === 1 && (
                    <>
                      <Text style={[styles.heading, direction]}>
                        {journey.vehicle
                          ? ar
                            ? "متى نستلم السيارة؟"
                            : "When should we collect the car?"
                          : ar
                            ? "متى يناسبك؟"
                            : "What time works?"}
                      </Text>
                      {journey.scheduleLoading && (
                        <ActivityIndicator color={theme.colors.primary} />
                      )}
                      {journey.scheduleError && (
                        <Button
                          label={t("common.retry")}
                          onPress={() =>
                            journey.selected &&
                            journey.selectProvider({ ...journey.selected })
                          }
                        />
                      )}
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={[{ gap: 10 }, row]}
                      >
                        {journey.days.map((day) => (
                          <Pressable
                            key={day.date}
                            disabled={!day.enabled || journey.scheduleLoading}
                            onPress={() => journey.setDate(day.date)}
                            style={[
                              styles.chip,
                              journey.date === day.date && styles.selected,
                              { opacity: day.enabled ? 1 : 0.35 },
                            ]}
                          >
                            <Text
                              style={{
                                color: theme.colors.text,
                                fontWeight: "600",
                              }}
                            >
                              {day.label}
                            </Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                      {journey.slotLoading && (
                        <ActivityIndicator color={theme.colors.primary} />
                      )}
                      {journey.slotError && (
                        <View style={{ gap: 10 }}>
                          <Text style={[styles.body, direction]}>
                            {ar
                              ? "تعذر التحقق من الأوقات."
                              : "Unable to check time slots."}
                          </Text>
                          <Button
                            label={t("common.retry")}
                            onPress={journey.retrySlots}
                          />
                        </View>
                      )}
                      <View style={[styles.slotGrid, row]}>
                        {journey.slots.map((time) => {
                          const blocked = journey.booked.some((t) =>
                            slotsOverlap(t, time),
                          );
                          return (
                            <Pressable
                              key={time}
                              disabled={
                                blocked ||
                                journey.slotLoading ||
                                journey.slotError
                              }
                              onPress={() => journey.setTime(time)}
                              accessibilityRole="button"
                              accessibilityState={{
                                selected: journey.time === time,
                                disabled: blocked,
                              }}
                              style={[
                                styles.chip,
                                journey.time === time && styles.selected,
                                { opacity: blocked ? 0.3 : 1 },
                              ]}
                            >
                              <Text
                                style={{
                                  color: theme.colors.text,
                                  fontWeight: "600",
                                  writingDirection: "ltr",
                                }}
                              >
                                {time}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      {field(
                        journey.vehicle
                          ? ar
                            ? "عنوان استلام السيارة"
                            : "Collection address"
                          : ar
                            ? "العنوان وتفاصيل الوصول"
                            : "Address and access details",
                        journey.address,
                        journey.setAddress,
                        500,
                        true,
                      )}
                      <SavedAddresses
                        address={journey.address}
                        point={journey.location}
                        onSelect={(address, point) => {
                          journey.setAddress(address);
                          journey.setLocation(point);
                        }}
                      />
                      <LocationPicker
                        point={journey.location}
                        onChange={(point) => {
                          journey.setLocation(point);
                          if (!point) journey.setReturnLocation(null);
                        }}
                      />
                      {journey.vehicle && journey.location && (
                        <View style={{ gap: 8 }}>
                          <Text style={styles.label}>
                            {ar
                              ? "موقع إرجاع السيارة — اختياري"
                              : "Return location — optional"}
                          </Text>
                          <Button
                            variant="secondary"
                            label={
                              ar ? "نفس موقع الاستلام" : "Same as collection"
                            }
                            onPress={() => {
                              journey.setReturnLocation(journey.location);
                              journey.setReturnAddress(journey.address);
                            }}
                          />
                          <LocationPicker
                            point={journey.returnLocation}
                            onChange={journey.setReturnLocation}
                          />
                        </View>
                      )}
                      <View style={{ gap: 8 }}>
                        <Text style={[styles.label, direction]}>
                          {ar
                            ? "رقم التواصل مع رمز الدولة"
                            : "Contact phone with country code"}
                        </Text>
                        <TextInput
                          accessibilityLabel={
                            ar ? "رقم التواصل" : "Contact phone"
                          }
                          value={journey.phone}
                          onChangeText={journey.setPhone}
                          keyboardType="phone-pad"
                          placeholder="+970599000000"
                          maxLength={20}
                          style={[styles.input, { writingDirection: "ltr" }]}
                        />
                      </View>
                      {journey.vehicle && (
                        <View style={styles.vehicle}>
                          <Text style={[styles.heading, direction]}>
                            {ar
                              ? "احكيلنا عن السيارة"
                              : "Tell us about the car"}
                          </Text>
                          {field(
                            ar ? "الماركة والموديل" : "Make and model",
                            journey.makeModel,
                            journey.setMakeModel,
                            80,
                          )}
                          {field(
                            ar ? "رقم اللوحة" : "Registration plate",
                            journey.plate,
                            journey.setPlate,
                            24,
                          )}
                          {field(
                            ar
                              ? "وصف العطل — 10 أحرف على الأقل"
                              : "Describe the fault — at least 10 characters",
                            journey.problem,
                            journey.setProblem,
                            1500,
                            true,
                          )}
                          {field(
                            ar
                              ? "عنوان الإرجاع — اتركه فارغًا لنفس العنوان"
                              : "Return address — leave blank for same address",
                            journey.returnAddress,
                            journey.setReturnAddress,
                            500,
                            true,
                          )}
                          <Text style={[styles.body, direction]}>
                            {ar
                              ? "الاستلام ← الفحص ← عرض الإصلاح وموافقتك ← الإصلاح ← الإرجاع. ما بنبدأ الإصلاح قبل موافقتك على العرض."
                              : "Collection → diagnosis → quotation and your approval → repair → return. Repairs do not start before you approve the quote."}
                          </Text>
                        </View>
                      )}
                      {field(
                        ar
                          ? "ملاحظات إضافية — اختياري"
                          : "Additional notes — optional",
                        journey.notes,
                        journey.setNotes,
                        2000,
                        true,
                      )}
                      <Button
                        label={ar ? "راجع الطلب" : "Review request"}
                        disabled={!journey.validDetails}
                        onPress={() => journey.setStep(2)}
                      />
                    </>
                  )}
                  {journey.step === 2 && (
                    <View style={styles.review}>
                      <Text style={[styles.heading, direction]}>
                        {ar
                          ? "كل التفاصيل، قدّامك."
                          : "All the details, together."}
                      </Text>
                      <Text style={[styles.body, direction]}>
                        {journey.selected?.provider.fullName}
                      </Text>
                      <Text style={[styles.body, direction]}>
                        {journey.date} · {journey.time}
                      </Text>
                      <Text style={[styles.body, direction]}>
                        {journey.address}
                      </Text>
                      <Text style={[styles.body, direction]}>
                        {journey.phone}
                      </Text>
                      {journey.vehicle && (
                        <>
                          <Text style={[styles.body, direction]}>
                            {journey.makeModel} · {journey.plate}
                          </Text>
                          <Text style={[styles.body, direction]}>
                            {journey.problem}
                          </Text>
                          <Text style={[styles.body, direction]}>
                            {ar ? "عنوان الإرجاع: " : "Return to: "}
                            {journey.returnAddress || journey.address}
                          </Text>
                        </>
                      )}
                      <Text style={[styles.price, direction]}>
                        {formatPrice(
                          journey.selected?.priceAgorot ?? 0,
                          i18n.language,
                        )}
                      </Text>
                      <Text style={[styles.small, direction]}>
                        {journey.vehicle
                          ? ar
                            ? "رسوم الاستلام والفحص فقط. تكلفة الإصلاح تحتاج عرضًا وموافقتك لاحقًا."
                            : "Collection and diagnosis only. Repair cost requires a separate quote and approval."
                          : ar
                            ? "بانتظار تأكيد مقدم الخدمة. أي عمل إضافي يحتاج موافقتك."
                            : "Awaiting provider confirmation. Additional work requires your approval."}
                      </Text>
                      <Button
                        label={ar ? "إرسال طلب الحجز" : "Send booking request"}
                        loading={journey.submitting}
                        disabled={!journey.validDetails}
                        onPress={() => void journey.submit()}
                      />
                    </View>
                  )}
                  {journey.submitError && (
                    <Text
                      accessibilityRole="alert"
                      style={[
                        { color: theme.colors.danger, lineHeight: 24 },
                        direction,
                      ]}
                    >
                      {journey.submitError}
                    </Text>
                  )}
                </>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.background },
  content: {
    padding: 20,
    gap: 20,
    paddingBottom: 32,
    width: "100%",
    maxWidth: 840,
    alignSelf: "center",
  },
  service: { gap: 16, alignItems: "center" },
  servicePhoto: { width: 105, height: 130, borderRadius: 24 },
  title: {
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 35,
    color: theme.colors.text,
  },
  body: { fontSize: 15, lineHeight: 24, color: theme.colors.muted },
  small: { fontSize: 12, lineHeight: 20, color: theme.colors.muted },
  heading: {
    fontSize: 20,
    fontWeight: "700",
    color: theme.colors.text,
    lineHeight: 29,
  },
  steps: { gap: 8 },
  step: {
    flex: 1,
    minHeight: 48,
    padding: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E2E8F0",
    borderRadius: 16,
  },
  stepActive: { backgroundColor: theme.colors.primary },
  card: {
    gap: 12,
    padding: 18,
    borderRadius: 24,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: "center",
  },
  selected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primarySoft,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: theme.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  price: { fontSize: 22, fontWeight: "800", color: theme.colors.primary },
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: "white",
  },
  slotGrid: { flexWrap: "wrap", gap: 10 },
  label: { fontSize: 15, fontWeight: "700", color: theme.colors.text },
  input: {
    minHeight: 56,
    padding: 16,
    fontSize: 16,
    lineHeight: 24,
    color: theme.colors.text,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 16,
  },
  vehicle: {
    gap: 16,
    padding: 20,
    backgroundColor: theme.colors.primarySoft,
    borderRadius: 24,
  },
  review: {
    gap: 16,
    padding: 24,
    borderRadius: 28,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  success: { gap: 20, paddingVertical: 40, alignItems: "center" },
});
