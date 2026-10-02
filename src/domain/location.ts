export type GeoPoint = {
  latitude: number;
  longitude: number;
  accuracy?: number;
  source: "gps" | "pin";
};
/** Never coerce arbitrary input into a coordinate or silently substitute a default address. */
export function parseGeoPoint(value: unknown): GeoPoint | null {
  if (value == null) return null;
  if (typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid location");
  const p = value as Record<string, unknown>;
  if (
    typeof p.latitude !== "number" ||
    !Number.isFinite(p.latitude) ||
    Math.abs(p.latitude) > 90 ||
    typeof p.longitude !== "number" ||
    !Number.isFinite(p.longitude) ||
    Math.abs(p.longitude) > 180 ||
    !["gps", "pin"].includes(String(p.source))
  )
    throw new Error("Invalid location");
  if (
    p.accuracy != null &&
    (typeof p.accuracy !== "number" ||
      !Number.isFinite(p.accuracy) ||
      p.accuracy < 0 ||
      p.accuracy > 100000)
  )
    throw new Error("Invalid location accuracy");
  return {
    latitude: p.latitude,
    longitude: p.longitude,
    source: p.source as GeoPoint["source"],
    ...(typeof p.accuracy === "number" ? { accuracy: p.accuracy } : {}),
  };
}
/** Radius matching uses spherical distance, not latitude/longitude differences as kilometres. */
export function distanceKm(a: GeoPoint, b: GeoPoint) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = radians(b.latitude - a.latitude),
    dLon = radians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) *
      Math.cos(radians(b.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
