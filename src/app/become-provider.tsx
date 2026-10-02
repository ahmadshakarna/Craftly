/** Short application steps delegate validation and persistence to the existing feature hook. */
import { useState } from "react";
import { Text, TextInput, View, ScrollView, Switch } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Button } from "@/components/ui/Button";
import { useProviderApplication } from "@/features/providers/useProviderApplication";
import { normalizeDigits } from "@/domain/local-digits";
export default function BecomeProviderScreen() {
  const a = useProviderApplication(),
    [step, setStep] = useState(0),
    [extra, setExtra] = useState(false),
    [category, setCategory] = useState<string | null>(null);
  const ar = a.isArabic;
  const field = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    phone = false,
  ) => (
    <View style={{ gap: 7 }}>
      <Text style={[styles.label, a.textDirection]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        keyboardType={phone ? "phone-pad" : "default"}
        style={[styles.input, a.textDirection]}
      />
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFC" }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 20,
          gap: 18,
          maxWidth: 700,
          width: "100%",
          alignSelf: "center",
          paddingBottom: 70,
        }}
      >
        <Button
          variant="secondary"
          label={ar ? "رجوع" : "Back"}
          onPress={() => router.back()}
        />
        <Text style={[styles.title, a.textDirection]}>
          {ar ? "خلّينا نجهّز شغلك" : "Let’s set up your work"}
        </Text>
        {a.isLoading ? (
          <Text>{ar ? "جاري تحميل المعلومات…" : "Loading…"}</Text>
        ) : a.application?.approvalStatus === "approved" ? (
          <>
            <Text>
              {ar
                ? "حسابك معتمد. تقدر تعدّل أسعارك وأوقات العمل من خدماتي."
                : "Your account is approved. Manage prices and hours in Services."}
            </Text>
            <Button
              label={ar ? "خدماتي وأوقات العمل" : "Services & hours"}
              onPress={() => router.replace("/provider/work")}
            />
          </>
        ) : a.application?.approvalStatus === "pending" ? (
          <>
            <Text>
              {ar
                ? "طلبك قيد المراجعة. رح يظهر القرار بحسابك."
                : "Your application is under review. The decision will appear in your account."}
            </Text>
            <Button
              variant="secondary"
              label={ar ? "تواصل مع الدعم" : "Contact support"}
              onPress={() => router.push("/support")}
            />
          </>
        ) : (
          <>
            <Text style={[styles.label, a.textDirection]}>
              {
                (ar
                  ? [
                      "1 من 4 — معلومات التواصل",
                      "2 من 4 — خدماتك وأسعارك",
                      "3 من 4 — أيام العمل",
                      "4 من 4 — مراجعة الطلب",
                    ]
                  : [
                      "1 of 4 — Contact details",
                      "2 of 4 — Services & prices",
                      "3 of 4 — Working days",
                      "4 of 4 — Review",
                    ])[step]
              }
            </Text>
            {a.application?.rejectionReason && (
              <Text style={{ color: "#DC2626" }}>
                {a.application.rejectionReason}
              </Text>
            )}
            {step === 0 && (
              <>
                {field(
                  ar ? "اسمك الكامل" : "Full name",
                  a.fullName,
                  a.setFullName,
                )}
                {field(
                  ar
                    ? "رقم التواصل مع رمز الدولة، مثل +970…"
                    : "Phone with country code, e.g. +970…",
                  a.phone,
                  a.setPhone,
                  true,
                )}
                {field(
                  ar ? "المدينة والحي" : "City & neighbourhood",
                  a.city,
                  a.setCity,
                )}
                <Button
                  variant="secondary"
                  label={ar ? "معلومات إضافية" : "Additional details"}
                  onPress={() => setExtra(!extra)}
                />
                {extra && (
                  <>
                    {field(
                      ar ? "البريد — اختياري" : "Email — optional",
                      a.email,
                      a.setEmail,
                    )}
                    {field(
                      ar ? "سنوات الخبرة" : "Years of experience",
                      a.experienceYears,
                      a.setExperienceYears,
                    )}
                    {field(
                      ar
                        ? "نبذة عن شغلك — اختياري"
                        : "About your work — optional",
                      a.bio,
                      a.setBio,
                    )}
                  </>
                )}
                <Button
                  label={ar ? "احفظ معلوماتي" : "Save my details"}
                  loading={a.isSaving}
                  onPress={() => void a.handleSavePersonalInfo()}
                />
                <Button
                  label={ar ? "التالي: خدماتي" : "Next: services"}
                  disabled={!a.personalSaved}
                  onPress={() => setStep(1)}
                />
              </>
            )}
            {step === 1 && (
              <>
                <Text style={styles.body}>
                  {ar
                    ? "اختار التصنيف ثم فعّل خدماتك واكتب السعر الأساسي بالشيكل. وضّح للعميل أي أعمال إضافية قبل التنفيذ."
                    : "Choose a category, enable services and enter the base price in ILS. Disclose extras before work."}
                </Text>
                {a.categoryGroups.map((c) => (
                  <Button
                    key={c.slug}
                    variant="secondary"
                    label={a.getCategoryName(c.slug, c.name)}
                    onPress={() =>
                      setCategory(category === c.slug ? null : c.slug)
                    }
                  />
                ))}
                {a.availableServices
                  .filter((s) => s.categorySlug === category)
                  .map((s) => (
                    <View key={s.serviceId} style={styles.card}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                        }}
                      >
                        <Text style={{ flex: 1, fontSize: 17 }}>
                          {a.getServiceName(s)}
                        </Text>
                        <Switch
                          value={!!a.selectedServices[s.serviceId]?.selected}
                          onValueChange={() => a.toggleService(s.serviceId)}
                        />
                      </View>
                      {a.selectedServices[s.serviceId]?.selected &&
                        field(
                          ar ? "السعر — شيكل" : "Price — ILS",
                          a.selectedServices[s.serviceId]?.price ?? "",
                          (value) =>
                            a.changeServicePrice(
                              s.serviceId,
                              normalizeDigits(value),
                            ),
                        )}
                    </View>
                  ))}
                <Button
                  label={ar ? "احفظ الخدمات" : "Save services"}
                  loading={a.servicesSaving}
                  disabled={!a.servicesLoaded}
                  onPress={() => void a.handleSaveServices()}
                />
                <Button
                  label={ar ? "التالي: أيام العمل" : "Next: work days"}
                  disabled={!a.servicesSaved}
                  onPress={() => setStep(2)}
                />
              </>
            )}
            {step === 2 && (
              <>
                <Text style={styles.body}>
                  {ar
                    ? "فعّل الأيام المناسبة وحدد البداية والنهاية، مثل 09:00 و17:00."
                    : "Enable working days and set start/end, e.g. 09:00 and 17:00."}
                </Text>
                {a.workingHours.map((day) => (
                  <View key={day.dayOfWeek} style={styles.card}>
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                      }}
                    >
                      <Text style={styles.label}>
                        {a.getDayName(day.dayOfWeek)}
                      </Text>
                      <Switch
                        value={day.isAvailable}
                        onValueChange={() => a.toggleWorkingDay(day.dayOfWeek)}
                      />
                    </View>
                    {day.isAvailable && (
                      <>
                        {field(ar ? "من" : "From", day.startTime, (value) =>
                          a.changeWorkingTime(
                            day.dayOfWeek,
                            "startTime",
                            normalizeDigits(value),
                          ),
                        )}
                        {field(ar ? "إلى" : "To", day.endTime, (value) =>
                          a.changeWorkingTime(
                            day.dayOfWeek,
                            "endTime",
                            normalizeDigits(value),
                          ),
                        )}
                      </>
                    )}
                  </View>
                ))}
                <Button
                  label={ar ? "احفظ أوقات العمل" : "Save working hours"}
                  loading={a.availabilitySaving}
                  disabled={!a.availabilityLoaded}
                  onPress={() => void a.handleSaveAvailability()}
                />
                <Button
                  label={ar ? "التالي: مراجعة" : "Next: review"}
                  disabled={!a.availabilitySaved}
                  onPress={() => setStep(3)}
                />
              </>
            )}
            {step === 3 && (
              <>
                <View style={styles.card}>
                  <Text style={styles.label}>{a.fullName}</Text>
                  <Text>
                    {a.phone} · {a.city}
                  </Text>
                  {a.availableServices
                    .filter((s) => a.selectedServices[s.serviceId]?.selected)
                    .map((s) => (
                      <Text key={s.serviceId}>
                        {a.getServiceName(s)} ·{" "}
                        {a.selectedServices[s.serviceId].price} ₪
                      </Text>
                    ))}
                  {a.workingHours
                    .filter((d) => d.isAvailable)
                    .map((d) => (
                      <Text key={d.dayOfWeek}>
                        {a.getDayName(d.dayOfWeek)} {d.startTime}–{d.endTime}
                      </Text>
                    ))}
                </View>
                <Text style={styles.body}>
                  {ar
                    ? "راجع معلوماتك. بعد الإرسال تراجع الإدارة الطلب قبل اعتماد خدماتك."
                    : "Review your details. Administrators review the application before approval."}
                </Text>
                <Button
                  label={ar ? "أرسل للمراجعة" : "Submit for review"}
                  loading={a.isSubmitting}
                  disabled={
                    !a.personalSaved || !a.servicesSaved || !a.availabilitySaved
                  }
                  onPress={() => void a.handleSubmitApplication()}
                />
              </>
            )}
            {step > 0 && (
              <Button
                variant="secondary"
                label={ar ? "الخطوة السابقة" : "Previous step"}
                onPress={() => setStep(step - 1)}
              />
            )}
            {a.error && (
              <Text accessibilityRole="alert" style={{ color: "#DC2626" }}>
                {a.error}
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = {
  title: { fontSize: 28, fontWeight: "800" as const },
  label: { fontSize: 17, fontWeight: "700" as const },
  body: { fontSize: 16, lineHeight: 26, color: "#64748B" },
  input: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 14,
    padding: 14,
    fontSize: 17,
  },
  card: { padding: 18, gap: 12, borderRadius: 20, backgroundColor: "white" },
};
