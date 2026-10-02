import { useEffect, useRef } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import { useTranslation } from "react-i18next";
import MapView, { Marker } from "react-native-maps";
import type { ServiceMapProps } from "./map-types";
/** Native map uses platform services; location never starts in the background. */
export function ServiceMap({ point, onChange }: ServiceMapProps) {
  const { i18n } = useTranslation();
  const map = useRef<MapView>(null);
  const center = point ?? { latitude: 31.9038, longitude: 35.2034 };
  useEffect(() => {
    if (point)
      map.current?.animateToRegion(
        { ...point, latitudeDelta: 0.015, longitudeDelta: 0.015 },
        200,
      );
  }, [point]);
  // Expo Go has its own key. A signed Android build needs the operator's restricted key.
  if (
    Platform.OS === "android" &&
    Constants.appOwnership !== "expo" &&
    !Constants.expoConfig?.extra?.androidMapsConfigured
  )
    return (
      <Text>
        {i18n.language.startsWith("ar")
          ? "الخريطة غير مفعّلة في هذه النسخة. استخدم الموقع الحالي والعنوان النصي."
          : "Maps are not enabled in this build. Use current location and a written address."}
      </Text>
    );
  return (
    <View style={styles.box}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...center, latitudeDelta: 0.1, longitudeDelta: 0.1 }}
        onPress={
          onChange
            ? (e) => onChange({ ...e.nativeEvent.coordinate, source: "pin" })
            : undefined
        }
      >
        {point && (
          <Marker
            coordinate={point}
            draggable={!!onChange}
            onDragEnd={
              onChange
                ? (e) =>
                    onChange({ ...e.nativeEvent.coordinate, source: "pin" })
                : undefined
            }
          />
        )}
      </MapView>
    </View>
  );
}
const styles = StyleSheet.create({
  box: { height: 250, overflow: "hidden", borderRadius: 18 },
});
