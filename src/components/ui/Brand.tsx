import { Image } from "expo-image";
import { Text, View } from "react-native";
import { theme } from "@/theme/tokens";

/** The Craftly mark is shared with the native launcher and splash assets. */
export function Brand({
  light = false,
  size = 36,
}: {
  light?: boolean;
  size?: number;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Image
        source={require("../../../assets/branding/mark.png")}
        style={{ width: size, height: size }}
        contentFit="contain"
      />
      <Text
        style={{
          fontSize: size * 0.72,
          fontWeight: "800",
          letterSpacing: -1,
          color: light ? "white" : theme.colors.text,
        }}
      >
        craftly
        <Text style={{ color: light ? "#93C5FD" : theme.colors.primary }}>
          .
        </Text>
      </Text>
    </View>
  );
}
