import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/expo";
import { useTranslation } from "react-i18next";
import {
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
import { router, type Href } from "expo-router";
import { Button } from "@/components/ui/Button";
import { apiFetch } from "@/lib/api-client";
import { theme } from "@/theme/tokens";

type ChatMessage = {
  role: "user" | "model";
  text: string;
  source?: string;
  route?: string;
};
/** Conversation lives in memory. An account change invalidates pending replies and clears the thread. */
export default function AssistantScreen() {
  const { i18n } = useTranslation(),
    ar = i18n.language.startsWith("ar");
  const { userId, getToken } = useAuth();
  // Clerk may return a new token function each render; only account changes reset the conversation.
  const token = useRef(getToken);
  token.current = getToken;
  const owner = useRef(userId),
    scope = useRef(0),
    lock = useRef(false);
  owner.current = userId;
  const scroll = useRef<ScrollView>(null);
  const [enabled, setEnabled] = useState(false),
    [checking, setChecking] = useState(true);
  const [consent, setConsent] = useState(false),
    [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const requestScope = scope;
    const currentScope = ++requestScope.current;
    const abort = new AbortController();
    setMessages([]);
    setMessage("");
    setConsent(false);
    setEnabled(false);
    setBusy(false);
    setChecking(true);
    lock.current = false;
    void (async () => {
      try {
        const authToken = await token.current();
        if (!authToken) return;
        const response = await apiFetch("/api/assistant", {
          signal: abort.signal,
          headers: { Authorization: `Bearer ${authToken}` },
        });
        const data = await response.json();
        if (response.ok && scope.current === currentScope)
          setEnabled(data.enabled === true);
      } catch {
        /* Configuration failure leaves the local guide available. */
      } finally {
        if (scope.current === currentScope) setChecking(false);
      }
    })();
    return () => {
      abort.abort();
      ++requestScope.current;
    };
  }, [userId]);
  async function send() {
    const question = message.trim();
    if (
      lock.current ||
      !question ||
      checking ||
      !userId ||
      (enabled && !consent)
    )
      return;
    const requestedOwner = userId,
      requestedScope = scope.current;
    const current = () =>
      owner.current === requestedOwner && scope.current === requestedScope;
    lock.current = true;
    setBusy(true);
    setMessage("");
    // Only bounded recent context is transmitted; local guide answers do not become Gemini history.
    const history = messages
      .filter((entry) => entry.role === "user" || entry.source === "gemini")
      .slice(-10);
    // Keep UTF-8 JSON below the API body limit, including Arabic and emoji.
    while (
      history.reduce((length, entry) => length + entry.text.length, 0) > 6000
    )
      history.shift();
    setMessages((previous) => [...previous, { role: "user", text: question }]);
    try {
      const token = await getToken();
      if (!current()) return;
      if (!token) throw new Error("Sign in required");
      const response = await apiFetch("/api/assistant", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: question,
          history: history.map(({ role, text }) => ({ role, text })),
          language: ar ? "ar" : "en",
          externalConsent: consent,
          adultConfirmed: consent,
        }),
      });
      if (!response.ok)
        throw new Error(response.status === 429 ? "quota" : "unavailable");
      const reply = await response.json();
      if (typeof reply.answer !== "string") throw new Error("Invalid answer");
      if (current())
        setMessages((previous) => [
          ...previous,
          {
            role: "model",
            text: reply.answer,
            source: reply.source,
            route: reply.route,
          },
        ]);
    } catch (error) {
      if (current())
        setMessages((previous) => [
          ...previous,
          {
            role: "model",
            source: "error",
            text:
              error instanceof Error && error.message === "quota"
                ? ar
                  ? "وصلنا للحد المتاح للمحادثة. جرّب لاحقًا؛ ما رح نحولك لخدمة مدفوعة."
                  : "Chat limit reached. Try later; no paid fallback is used."
                : ar
                  ? "تعذر إرسال السؤال. جرّب مرة ثانية أو تواصل مع الدعم."
                  : "Unable to send. Try again or contact support.",
          },
        ]);
    } finally {
      if (current()) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  const align = { textAlign: ar ? ("right" as const) : ("left" as const) };
  return (
    <SafeAreaView style={styles.page}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Button
            variant="secondary"
            label={ar ? "رجوع" : "Back"}
            onPress={() => router.back()}
          />
          <Text style={[styles.title, align]}>
            {ar ? "مساعد Craftly ✦" : "Craftly assistant ✦"}
          </Text>
          <Text style={[styles.status, align]}>
            {checking
              ? ar
                ? "جاري الاتصال…"
                : "Connecting…"
              : enabled
                ? ar
                  ? "Gemini · اسألني عن الخدمات والحجز"
                  : "Gemini · Ask about services and booking"
                : ar
                  ? "دليل محلي · Gemini غير مفعّل بعد"
                  : "Local guide · Gemini is not enabled yet"}
          </Text>
        </View>
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.thread}
          onContentSizeChange={() =>
            scroll.current?.scrollToEnd({ animated: true })
          }
        >
          <View style={styles.bubble}>
            <Text style={[styles.answer, align]}>
              {ar
                ? "أهلًا! شو بتحب تعرف عن Craftly؟ اكتب سؤالك هون وبساعدك خطوة بخطوة."
                : "Hi! What would you like to know about Craftly? Ask below and I will help you step by step."}
            </Text>
          </View>
          {messages.map((entry, index) => (
            <View
              key={index}
              style={[
                styles.bubble,
                entry.role === "user" && styles.userBubble,
              ]}
            >
              <Text
                style={[
                  styles.author,
                  {
                    color:
                      entry.role === "user" ? "#DBEAFE" : theme.colors.muted,
                  },
                  align,
                ]}
              >
                {entry.role === "user"
                  ? ar
                    ? "أنت"
                    : "You"
                  : entry.source === "gemini"
                    ? "Craftly · Gemini"
                    : ar
                      ? "دليل Craftly"
                      : "Craftly guide"}
              </Text>
              <Text
                selectable
                style={[
                  styles.answer,
                  entry.role === "user" && { color: "white" },
                  align,
                ]}
              >
                {entry.text}
              </Text>
              {entry.route && (
                <Button
                  variant="secondary"
                  label={ar ? "افتح الصفحة" : "Open page"}
                  onPress={() => router.push(entry.route as Href)}
                />
              )}
            </View>
          ))}
          {busy && (
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.status, align]}
            >
              {ar ? "Craftly يكتب…" : "Craftly is typing…"}
            </Text>
          )}
        </ScrollView>
        <View style={styles.composer}>
          {enabled && !consent && (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: consent }}
              onPress={() => setConsent(true)}
              style={styles.disclosure}
            >
              <Text style={[styles.status, align]}>
                {ar
                  ? "☐ عمري 18+ وأوافق على إرسال المحادثة لـ Google، وقد تستخدمها لتحسين منتجاتها في الخطة المجانية. لا تكتب معلومات شخصية أو مالية. اضغط للموافقة."
                  : "☐ I am 18+ and agree to send this conversation to Google, which may use free-tier data to improve products. Do not include personal or financial details. Tap to agree."}
              </Text>
            </Pressable>
          )}
          <TextInput
            accessibilityLabel={ar ? "سؤالك" : "Your question"}
            placeholder={ar ? "اكتب سؤالك…" : "Type your question…"}
            placeholderTextColor={theme.colors.muted}
            multiline
            maxLength={1200}
            value={message}
            onChangeText={setMessage}
            style={[styles.input, align]}
          />
          <Button
            label={ar ? "إرسال" : "Send"}
            loading={busy}
            disabled={checking || !message.trim() || (enabled && !consent)}
            onPress={() => void send()}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    padding: 20,
    gap: 10,
    borderBottomWidth: 1,
    borderColor: theme.colors.border,
  },
  title: { fontSize: 25, fontWeight: "800", color: theme.colors.text },
  status: { fontSize: 13, lineHeight: 22, color: theme.colors.muted },
  thread: {
    padding: 20,
    gap: 14,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },
  bubble: {
    padding: 16,
    gap: 10,
    borderRadius: 20,
    backgroundColor: "white",
    width: "92%",
    alignSelf: "flex-start",
  },
  userBubble: { alignSelf: "flex-end", backgroundColor: theme.colors.primary },
  author: { fontSize: 12, fontWeight: "700" },
  answer: { fontSize: 16, lineHeight: 27, color: theme.colors.text },
  composer: {
    padding: 16,
    gap: 10,
    borderTopWidth: 1,
    borderColor: theme.colors.border,
  },
  disclosure: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.colors.primarySoft,
  },
  input: {
    minHeight: 52,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 16,
    padding: 14,
    color: theme.colors.text,
    backgroundColor: "white",
    fontSize: 16,
  },
});
