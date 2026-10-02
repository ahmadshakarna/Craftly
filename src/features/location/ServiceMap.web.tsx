import "./leaflet.css";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { ServiceMapProps } from "./map-types";
/** Browser-only Leaflet loads from local npm; no address or account is sent to tile requests. */
export function ServiceMap({ point, onChange }: ServiceMapProps) {
  const initialPoint = useRef(point);
  initialPoint.current = point;
  const host = useRef<HTMLDivElement>(null),
    map = useRef<import("leaflet").Map | null>(null),
    marker = useRef<import("leaflet").CircleMarker | null>(null),
    callback = useRef(onChange);
  callback.current = onChange;
  const [failed, setFailed] = useState(false);
  const { i18n } = useTranslation();
  useEffect(() => {
    let disposed = false;
    void import("leaflet")
      .then((L) => {
        if (disposed || !host.current) return;
        const m = L.map(host.current).setView(
          [
            initialPoint.current?.latitude ?? 31.9038,
            initialPoint.current?.longitude ?? 35.2034,
          ],
          12,
        );
        map.current = m;
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19,
        })
          .addTo(m)
          .on("tileerror", () => {
            if (!disposed) setFailed(true);
          });
        m.on("click", (e) =>
          callback.current?.({
            latitude: e.latlng.lat,
            longitude: e.latlng.lng,
            source: "pin",
          }),
        );
        if (initialPoint.current)
          marker.current = L.circleMarker(
            [initialPoint.current.latitude, initialPoint.current.longitude],
            { radius: 10, color: "#2563EB", fillOpacity: 0.8 },
          ).addTo(m);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);
  useEffect(() => {
    if (!map.current) return;
    if (!point) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    map.current.setView([point.latitude, point.longitude], 15);
    if (marker.current)
      marker.current.setLatLng([point.latitude, point.longitude]);
    else
      void import("leaflet").then((L) => {
        if (map.current)
          marker.current = L.circleMarker([point.latitude, point.longitude], {
            radius: 10,
            color: "#2563EB",
            fillOpacity: 0.8,
          }).addTo(map.current);
      });
  }, [point]);
  return (
    <View style={{ gap: 8 }}>
      <div
        ref={host}
        style={{
          height: 250,
          width: "100%",
          borderRadius: 18,
          overflow: "hidden",
        }}
      />
      {failed && (
        <Text>
          {i18n.language.startsWith("ar")
            ? "تعذر تحميل بعض أجزاء الخريطة. استخدم العنوان النصي."
            : "Map tiles unavailable. Use the written address."}
        </Text>
      )}
    </View>
  );
}
