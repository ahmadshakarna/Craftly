import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useClerk } from "@clerk/expo";
import { useAccount } from "@/features/onboarding/AccountContext";
import { Brand } from "@/components/ui/Brand";
import { Button } from "@/components/ui/Button";
import { CatalogPhoto } from "@/components/ui/CatalogPhoto";
import { theme } from "@/theme/tokens";

/** Three short, skippable teaching cards appear once per account; final acceptance is persisted server-side. */
export default function WelcomeScreen() {
  const account = useAccount();
  const { height } = useWindowDimensions();
  const { signOut } = useClerk();
  const { i18n } = useTranslation();
  const ar = i18n.language.startsWith("ar");
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (account.guideCompleted) setStep(2);
  }, [account.guideCompleted]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const direction = { textAlign: ar ? ("right" as const) : ("left" as const) };
  const cards = ar
    ? [
        {
          image: "cleaning",
          title: "كل خدمة إلها ناسها.",
          body: "اختار الخدمة المناسبة وشوف مقدميها وأسعارهم، بدون دوخة.",
        },
        {
          image: "carpentry",
          title: "حجزك، على كيفك.",
          body: "حدد مقدم الخدمة والموعد والعنوان، وراجع طلبك بنفس الشاشة.",
        },
        {
          image: "automotive",
          title: "إنت بالصورة، خطوة بخطوة.",
          body: "تابع طلبك من حجوزاتي. وفي طلبات السيارات، وافق على عرض الإصلاح قبل بدء العمل.",
        },
      ]
    : [
        {
          image: "cleaning",
          title: "The right care for every job.",
          body: "Choose a service, then compare its providers and prices.",
        },
        {
          image: "carpentry",
          title: "Your booking. Your way.",
          body: "Choose a provider, date and address, then review everything on one screen.",
        },
        {
          image: "automotive",
          title: "Know what happens next.",
          body: "Follow progress in My bookings. For car repairs, approve the quotation before work starts.",
        },
      ];
  async function finish() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await account.complete();
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        contentContainerStyle={{
          padding: 24,
          gap: 16,
          width: "100%",
          maxWidth: 620,
          alignSelf: "center",
        }}
      >
        <Brand />
        {account.loading ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : account.error ? (
          <>
            <Text style={direction}>
              {ar
                ? "تعذر تحميل حسابك. حاول مجددًا."
                : "Unable to load your account. Please retry."}
            </Text>
            <Button
              label={ar ? "إعادة المحاولة" : "Retry"}
              onPress={() => void account.reload()}
            />
            <Button
              variant="secondary"
              label={ar ? "إكمال حذف الحساب" : "Finish account deletion"}
              onPress={() => router.push("/account/delete")}
            />
            <Button
              variant="secondary"
              label={ar ? "تسجيل الخروج" : "Sign out"}
              onPress={() => void signOut()}
            />
          </>
        ) : (
          <>
            <CatalogPhoto
              slug={cards[step].image}
              style={{
                width: "100%",
                height: Math.min(260, Math.max(160, height * 0.28)),
                borderRadius: 26,
              }}
            />
            <View
              style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}
            >
              {cards.map((_, index) => (
                <View
                  key={index}
                  style={{
                    height: 6,
                    width: index === step ? 30 : 8,
                    borderRadius: 4,
                    backgroundColor:
                      index === step
                        ? theme.colors.primary
                        : theme.colors.border,
                  }}
                />
              ))}
            </View>
            <Text
              accessibilityRole="header"
              style={[
                {
                  fontSize: 28,
                  lineHeight: 38,
                  fontWeight: "800",
                  color: theme.colors.text,
                },
                direction,
              ]}
            >
              {cards[step].title}
            </Text>
            <Text
              style={[
                { fontSize: 17, lineHeight: 28, color: theme.colors.muted },
                direction,
              ]}
            >
              {cards[step].body}
            </Text>
            {step < 2 ? (
              <>
                <Button
                  label={ar ? "التالي" : "Next"}
                  onPress={() => setStep((value) => value + 1)}
                />
                <Button
                  variant="secondary"
                  label={
                    ar ? "أنا جاهز — تخطّي الشرح" : "I’m ready — skip the guide"
                  }
                  onPress={() => setStep(2)}
                />
              </>
            ) : (
              <>
                <Text
                  style={[
                    { fontSize: 14, lineHeight: 23, color: theme.colors.muted },
                    direction,
                  ]}
                >
                  {ar
                    ? "بالضغط على «أوافق وابدأ»، توافق على شروط الاستخدام وسياسة الخصوصية."
                    : "By tapping Agree & start, you accept the Terms of Use and Privacy Policy."}
                </Text>
                <View
                  style={{ flexDirection: ar ? "row-reverse" : "row", gap: 20 }}
                >
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/legal/[kind]",
                        params: { kind: "terms" },
                      })
                    }
                  >
                    <Text
                      style={{
                        color: theme.colors.primary,
                        paddingVertical: 12,
                      }}
                    >
                      {ar ? "الشروط والأحكام" : "Terms"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/legal/[kind]",
                        params: { kind: "privacy" },
                      })
                    }
                  >
                    <Text
                      style={{
                        color: theme.colors.primary,
                        paddingVertical: 12,
                      }}
                    >
                      {ar ? "الخصوصية" : "Privacy"}
                    </Text>
                  </Pressable>
                </View>
                <Button
                  label={ar ? "أوافق وابدأ" : "Agree & start"}
                  loading={busy}
                  onPress={() => void finish()}
                />
                {failed && (
                  <Text
                    accessibilityRole="alert"
                    style={{ color: theme.colors.danger }}
                  >
                    {ar
                      ? "تعذر حفظ الموافقة. حاول مرة أخرى."
                      : "Unable to save acceptance. Please retry."}
                  </Text>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
