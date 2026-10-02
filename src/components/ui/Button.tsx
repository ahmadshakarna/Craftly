import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { theme } from "@/theme/tokens";
import { useState } from "react";

type ButtonProps = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger";
};

/** Accessible action with a consistent touch target and a single busy/disabled policy. */
export function Button({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
}: ButtonProps) {
  const [pressed, setPressed] = useState(false);
  const blocked = disabled || loading;
  const primary = variant !== "secondary";
  const color =
    variant === "danger" ? theme.colors.danger : theme.colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: blocked, busy: loading }}
      disabled={blocked}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      // NativeWind's Pressable interop must receive concrete styles on Android.
      style={[
        styles.button,
        {
          backgroundColor: primary ? color : theme.colors.surface,
          opacity: blocked ? 0.5 : pressed ? 0.75 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? "white" : theme.colors.primary} />
      ) : (
        <Text
          style={[
            styles.label,
            { color: primary ? "white" : theme.colors.primary },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radius.field,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  label: { fontSize: 16, fontWeight: "700", textAlign: "center" },
});
