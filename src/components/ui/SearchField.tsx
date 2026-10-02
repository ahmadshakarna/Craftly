import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { theme } from "@/theme/tokens";

/** Accessible search input used by catalog pages; filtering stays with the owning feature. */
export function SearchField({
  value,
  onChange,
  placeholder,
  arabic = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  arabic?: boolean;
}) {
  return (
    <View
      style={[styles.field, { flexDirection: arabic ? "row-reverse" : "row" }]}
    >
      <Ionicons name="search-outline" size={22} color={theme.colors.muted} />
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.muted}
        returnKeyType="search"
        style={[styles.input, { textAlign: arabic ? "right" : "left" }]}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={arabic ? "مسح البحث" : "Clear search"}
          onPress={() => onChange("")}
          style={styles.clear}
        >
          <Ionicons name="close-circle" size={22} color={theme.colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  field: {
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.field,
    marginTop: 16,
    minHeight: 56,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    color: theme.colors.text,
    fontSize: 16,
  },
  clear: {
    minHeight: 48,
    minWidth: 36,
    justifyContent: "center",
    alignItems: "center",
  },
});
